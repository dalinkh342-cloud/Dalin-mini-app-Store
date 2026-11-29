import { state, t, api, element, button, badge, navigate, confirmAction } from './ui-core.js';
function ordersPage(body, rows) {
  if (state.currentFilter) body.append(button('allRecords', () => navigate('orders')));
  body.append(element('h1', t('orders')), button('refresh', () => navigate('orders', state.currentFilter)));
  if (!rows.length) body.append(element('p', t('empty'), 'shop-note'));
  for (const row of rows) {
    const card = element('article', undefined, 'shop-row');
    const amount = row.method === 'stars' ? row.amount + ' Stars' : '$' + (row.amount / 100).toFixed(2) + ' KHQR';
    card.append(element('h3', row.name + ' · ' + row.id), element('p', row.company + ' · ' + amount, 'shop-muted'), badge(row.status));
    if (row.contact) card.append(element('p', row.contact, 'shop-muted'));
    if (state.session.owner) {
      const options = element('div', undefined, 'shop-actions');
      const action = (key, confirmText, verb, primary = false) => button(key, async () => {
        if (!await confirmAction(t(confirmText))) return;
        await api(verb, { id: row.id }, true);
        await navigate('orders');
      }, primary);
      if (row.status === 'paid') options.append(action('fulfill', 'confirmFulfill', 'shop-fulfill', true));
      if (row.method === 'stars' && ['paid', 'review', 'delivered', 'refund_failed'].includes(row.status)) {
        options.append(action('refund', 'confirmRefund', 'shop-refund'));
      }
      card.append(options);
    }
    body.append(card);
  }
}
export { ordersPage };
