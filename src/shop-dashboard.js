const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const OFFSET = 7 * HOUR;
const PAID_STATES = new Set(['paid', 'delivered', 'refund_pending', 'refund_failed']);

export function cambodiaDayStart(time) {
  return Math.floor((time + OFFSET) / DAY) * DAY - OFFSET;
}

export function shopOrderNeedsPayment(order, time) {
  if (order.status !== 'pending') return false;
  if (order.method === 'khqr') return order.expires > time;
  return order.method === 'stars' && (order.created > time - DAY || order.checkedAt > time - 10 * 60_000);
}

export function unansweredThreadIds(store) {
  const latest = new Map();
  for (const message of store.all('shop_messages')) {
    const ordinal = Number(message.id.split('-').at(-1));
    const previous = latest.get(message.thread);
    if (!previous || message.created > previous.created ||
        (message.created === previous.created && ordinal > previous.ordinal)) {
      latest.set(message.thread, { ...message, ordinal });
    }
  }
  return new Set(store.all('shop_threads').filter(thread =>
    thread.status === 'open' && latest.get(thread.id)?.fromBuyer).map(thread => thread.id));
}

export function summarizeShop(store, { time, period, productName }) {
  const today = cambodiaDayStart(time);
  const week = period === 'week';
  const width = week ? DAY : 4 * HOUR;
  const start = week ? today - 6 * DAY : today;
  const visits = store.shopVisitsSince(start, time);
  const orders = store.all('shop_orders');
  const visitsByUser = new Set(visits.map(visit => visit.visitor));
  const buyers = new Set();
  const ranking = new Map();
  const bins = Array.from({ length: week ? 7 : 6 }, (_, index) => ({
    start: start + index * width, visits: 0, orders: 0,
  }));
  const totals = { cents: 0, stars: 0, paid: 0 };
  const actions = { activation: 0, unanswered: unansweredThreadIds(store).size, pending: 0 };
  for (const visit of visits) bins[Math.floor((visit.firstAt - start) / width)].visits++;
  for (const order of orders) {
    if(order.paymentMode==='sandbox')continue;
    if (order.status === 'paid') actions.activation++;
    if (shopOrderNeedsPayment(order, time)) actions.pending++;
    if (!PAID_STATES.has(order.status) || !Number.isSafeInteger(order.paidAt) ||
        order.paidAt < start || order.paidAt > time || !Number.isSafeInteger(order.amount) || order.amount <= 0) continue;
    if (order.method === 'khqr' && order.currency === 'USD') totals.cents += order.amount;
    else if (order.method === 'stars' && order.currency === 'XTR') {
      totals.stars += order.amount;
      if (visitsByUser.has(order.buyer)) buyers.add(order.buyer);
    } else continue;
    totals.paid++;
    bins[Math.floor((order.paidAt - start) / width)].orders++;
    const row = ranking.get(order.product) || {
      id: order.product, name: productName(order.product) || order.name, count: 0,
    };
    row.count++;
    ranking.set(row.id, row);
  }
  return { period, start, time, totals, visitors: visitsByUser.size, buyers: buyers.size, bins, actions,
    ranking: [...ranking.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, 5) };
}
