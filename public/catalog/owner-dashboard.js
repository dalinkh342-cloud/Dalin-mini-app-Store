const labels = {
  title: ['ទិដ្ឋភាពហាង', 'Shop overview'],
  today: ['ថ្ងៃនេះ', 'Today'], week: ['៧ ថ្ងៃ', '7 days'],
  visitors: ['អ្នកចូលមើល', 'Unique visitors'],
  sales: ['ប្រាក់លក់បាន', 'Sales received'],
  paid: ['បានបង់ប្រាក់', 'Paid orders'],
  conversion: ['អត្រាអ្នកទិញ', 'Buyer conversion'],
  basis: ['អ្នកទិញក្នុង Telegram ÷ អ្នកចូលមើល', 'Telegram buyers ÷ visitors'],
  trend: ['និន្នាការហាង', 'Shop trend'],
  actions: ['ត្រូវតាមដាន', 'Needs attention'],
  activation: ['បានបង់ · រង់ចាំបើកសិទ្ធិ', 'Paid · awaiting access'],
  unanswered: ['សារមិនទាន់ឆ្លើយ', 'Messages to answer'],
  pending: ['រង់ចាំទូទាត់', 'Awaiting payment'],
  products: ['ផលិតផលលក់ដាច់', 'Top products'],
  none: ['មិនទាន់មានការលក់ក្នុងរយៈពេលនេះ។', 'No paid orders in this period.'],
  loading: ['កំពុងទាញទិន្នន័យ…', 'Loading dashboard…'],
  error: ['មិនអាចទាញទិន្នន័យបាន។', 'Could not load the dashboard.'],
  refresh: ['ទាញម្ដងទៀត', 'Refresh'],
  tz: ['ម៉ោងកម្ពុជា', 'Cambodia time'],
  visitorsNote: ['រាប់ម្នាក់ម្តងក្នុងរយៈពេលនេះ', 'Counted once per period'],
  refundNote: ['ការលក់ក្រោយដកប្រាក់សងដែលបានកត់ត្រា', 'Excludes recorded refunds'],
  countNote: ['ការទូទាត់ដែលបានបញ្ជាក់', 'Confirmed payments'],
  unavailable: ['—', '—'],
};
let period = 'today';
let metric = 'visits';

export function mountOwnerDashboard(host, { lang, api, navigate }) {
  const t = key => labels[key][lang === 'en' ? 1 : 0];
  const number = n => new Intl.NumberFormat(lang).format(n);
  const usd = n => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n / 100);
  const date = (stamp, options) => new Intl.DateTimeFormat(lang, { timeZone: 'Asia/Phnom_Penh', ...options }).format(stamp);
  const node = (tag, text, className) => {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (className) el.className = className;
    return el;
  };
  const button = (label, action, pressed) => {
    const el = node('button', label);
    el.type = 'button';
    el.onclick = action;
    if (pressed !== undefined) el.setAttribute('aria-pressed', String(pressed));
    return el;
  };
  let version = 0;
  function count(el, value, format) {
    el.setAttribute('aria-label', format(value));
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.textContent = format(value);
      return;
    }
    const start = performance.now();
    const draw = time => {
      if (!el.isConnected) return;
      const progress = Math.min(1, (time - start) / 520);
      el.textContent = format(value * (1 - (1 - progress) ** 3));
      if (progress < 1) requestAnimationFrame(draw);
    };
    el.textContent = format(0);
    requestAnimationFrame(draw);
  }
  function card(key, value, format, note, second) {
    const item = node('article', undefined, 'owner-metric');
    const amount = node('div', undefined, 'owner-value');
    item.append(node('h3', t(key)), amount);
    if (second !== undefined) item.append(node('div', second, 'owner-secondary'));
    item.append(node('small', t(note), 'shop-muted'));
    if (value === null) amount.textContent = t('unavailable');
    else count(amount, value, format);
    return item;
  }
  function chart(data) {
    const panel = node('section', undefined, 'owner-box');
    const head = node('div', undefined, 'owner-head');
    const modes = node('div', undefined, 'owner-switch');
    head.append(node('h3', t('trend')), modes);
    const plot = node('div', undefined, 'owner-plot');
    const selected = node('small', undefined, 'owner-secondary');
    selected.setAttribute('role', 'status');
    let focus = data.bins.findLastIndex(bin => bin.start <= data.time);
    function draw() {
      const list = data.bins.map(bin => bin[metric]);
      const max = Math.max(1, ...list);
      modes.replaceChildren(...[['visits', 'visitors'], ['orders', 'paid']].map(([key, label], i) =>
        button(t(label), () => { metric = key; draw(); modes.children[i].focus(); }, metric === key)));
      const describe = (i, value) => value + ' · ' + number(list[i]) + ' ' + t(metric === 'visits' ? 'visitors' : 'paid');
      function select(i, label) {
        focus = i;
        selected.textContent = describe(i, label);
        [...plot.children].forEach((child, index) => child.setAttribute('aria-pressed', String(index === i)));
      }
      plot.replaceChildren(...data.bins.map((bin, i) => {
        const short = data.period === 'week' ? date(bin.start, { day: 'numeric' }) :
          date(bin.start, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
        const el = button(undefined, () => select(i, short), focus === i);
        el.className = 'owner-bar-button';
        el.setAttribute('aria-label', describe(i, short));
        const track = node('span', undefined, 'owner-bar-track');
        const bar = node('span', undefined, 'owner-bar');
        bar.style.height = (list[i] ? Math.max(4, list[i] / max * 100) : 0) + '%';
        bar.style.animationDelay = (i * 35) + 'ms';
        track.append(bar);
        el.append(track, node('small', short));
        if (focus === i) selected.textContent = describe(i, short);
        return el;
      }));
    }
    draw();
    panel.append(head, plot, selected);
    return panel;
  }
  function paint(data, body) {
    const summary = node('div', undefined, 'owner-metrics');
    const integer = n => number(Math.round(n));
    const rate = data.visitors ? data.buyers * 100 / data.visitors : null;
    summary.append(
      card('visitors', data.visitors, integer, 'visitorsNote'),
      card('sales', data.totals.cents, n => usd(n) + ' KHQR', 'refundNote', number(data.totals.stars) + ' Telegram Stars'),
      card('paid', data.totals.paid, integer, 'countNote'),
      card('conversion', rate, n => number(Number(n.toFixed(1))) + '%', 'basis'),
    );
    const grid = node('div', undefined, 'owner-body');
    const tasks = node('section', undefined, 'owner-box');
    tasks.append(node('h3', t('actions')));
    for (const [key, page] of [['activation', 'orders'], ['unanswered', 'messages'], ['pending', 'orders']]) {
      const el = button(undefined, () => navigate(page, key));
      el.className = 'owner-task';
      el.append(node('span', t(key)), node('strong', number(data.actions[key]), 'owner-pill'), node('span', '›'));
      tasks.append(el);
    }
    grid.append(chart(data), tasks);
    const rank = node('section', undefined, 'owner-box');
    rank.append(node('h3', t('products')));
    if (!data.ranking.length) rank.append(node('p', t('none'), 'shop-muted'));
    for (const entry of data.ranking) {
      const row = node('div', undefined, 'owner-rank');
      const track = node('span', undefined, 'owner-meter');
      const bar = node('span');
      bar.style.width = (entry.count / data.ranking[0].count * 100) + '%';
      track.setAttribute('aria-hidden', 'true');
      track.append(bar);
      row.append(node('strong', entry.name), track, node('span', number(entry.count), 'owner-pill'));
      rank.append(row);
    }
    const dateLabel = date(data.start, { month: 'short', day: 'numeric' });
    const lastDay = date(data.time, { month: 'short', day: 'numeric' });
    body.replaceChildren(node('p', (data.period === 'today' ? lastDay : dateLabel + ' – ' + lastDay) + ' · ' + t('tz'), 'shop-muted'), summary, grid, rank);
  }
  async function draw(focusKey) {
    const request = ++version;
    const top = node('div', undefined, 'owner-head owner-hero');
    const choices = node('div', undefined, 'owner-switch');
    top.append(node('h2', t('title')), choices);
    for (const key of ['today', 'week']) choices.append(button(t(key), () => draw(key), period === key));
    if (focusKey) period = focusKey;
    [...choices.children].forEach((item, i) => item.setAttribute('aria-pressed', String(['today', 'week'][i] === period)));
    const body = node('div', undefined, 'owner-data');
    const loading = node('p', t('loading'), 'shop-muted');
    loading.setAttribute('role', 'status');
    body.append(loading);
    host.replaceChildren(top, body);
    if (focusKey) choices.children[period === 'today' ? 0 : 1].focus();
    try {
      const data = await api('shop-dashboard', { period });
      if (request === version && host.isConnected) paint(data, body);
    } catch {
      if (request === version && host.isConnected) body.replaceChildren(node('p', t('error'), 'shop-muted'), button(t('refresh'), () => draw()));
    }
  }
  void draw();
}
