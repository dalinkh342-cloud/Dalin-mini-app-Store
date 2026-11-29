import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../src/store.js';
import { createShop } from '../src/shop.js';
import { cambodiaDayStart } from '../src/shop-dashboard.js';

test('owner dashboard counts unique visits across Phnom Penh midnight and reports confirmed payments by currency', t => {
  const store = openStore(':memory:');
  t.after(() => store.close());
  let time = Date.parse('2026-11-28T16:59:00Z');
  const shop = createShop({ store, config: { owners: new Set(['1']), sellers: new Set(['2']) },
    clock: () => time, products: { fleetday: { name: 'FleetDay' } } });
  const call = (user, action, body) => shop.api(user, { action, ...body });
  const report = (period = 'today') => call('1', 'shop-dashboard', { period }).body;
  for (const user of ['1', '2', '3', '3', '4']) call(user, 'shop-session');
  assert.equal(report().visitors, 2);
  time += 120_000;
  for (const user of ['3', '3', '5']) call(user, 'shop-session');
  assert.equal(cambodiaDayStart(time), Date.parse('2026-11-28T17:00:00Z'));
  assert.equal(report().visitors, 2);
  assert.equal(report('week').visitors, 3);
  assert.equal(call('2', 'shop-dashboard', { period: 'today' }).status, 403);
  assert.equal(call('3', 'shop-dashboard', { period: 'today' }).status, 403);
  assert.equal(call('1', 'shop-dashboard', { period: 'year' }).status, 400);

  const saveOrder = (id, fields) => store.save('shop_orders', {
    id, product: 'fleetday', status: 'paid', method: 'stars', currency: 'XTR',
    amount: 300, paidAt: time, buyer: '3', ...fields,
  }, time);
  saveOrder('DS-01', { status: 'delivered', updated: time + 1000 });
  saveOrder('DS-02', { method: 'khqr', currency: 'USD', amount: 1500 });
  saveOrder('DS-03', { status: 'refunded' });
  saveOrder('DS-04', { status: 'paid', paidAt: undefined });
  saveOrder('DS-05', { status: 'pending', paidAt: undefined, created: time });
  saveOrder('DS-06', { status: 'pending', method: 'khqr', expires: time - 10 });
  const state = report();
  assert.deepEqual(state.totals, { stars: 300, cents: 1500, paid: 2 });
  assert.equal(state.buyers, 1);
  assert.equal(state.bins[0].orders, 2);
  assert.deepEqual(state.ranking, [{ id: 'fleetday', name: 'FleetDay', count: 2 }]);
  assert.equal(state.actions.pending, 1);
  assert.deepEqual(call('1', 'shop-orders', { filter: 'pending' }).body.map(o => o.id), ['DS-05']);
});

test('unanswered shortcut shows open threads where the customer sent the latest message', t => {
  const store = openStore(':memory:');
  t.after(() => store.close());
  const fields = { created: 5000 };
  const shop = createShop({ store, config: { owners: new Set(['1']) }, clock: () => 5000 });
  for (const [id, status] of [['CH-1', 'open'], ['CH-2', 'open'], ['CH-3', 'closed']]) {
    store.save('shop_threads', { id, status, updated: 5000 }, 5000);
  }
  for (const [id, thread, fromBuyer] of [['MSG-1', 'CH-1', true], ['MSG-2', 'CH-2', true],
    ['MSG-3', 'CH-2', false], ['MSG-4', 'CH-3', true]]) {
    store.save('shop_messages', { id, thread, fromBuyer, ...fields }, 5000);
  }
  assert.equal(shop.api('1', { action: 'shop-dashboard', period: 'today' }).body.actions.unanswered, 1);
  assert.deepEqual(shop.api('1', { action: 'shop-threads', filter: 'unanswered' }).body.map(x => x.id), ['CH-1']);
});
