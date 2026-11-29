import { state, t, api, element, button, badge, navigate, confirmAction, pageHeading, emptyState } from './ui-core.js';
function ordersPage(body, rows) {
  body.append(pageHeading('orders', 'ordersDescription', button('refresh', () => navigate('orders', state.currentFilter))));
  if (state.currentFilter) body.append(button('allRecords', () => navigate('orders')));
  if (!rows.length) {
    body.append(emptyState('noOrdersTitle', 'noOrdersHelp', button('browseApps', () => navigate('shop'), true)));
    return;
  }
  for (const row of rows) {
    const card = element('article', undefined, 'shop-row shop-record shop-order-row');
    const amount = row.method === 'stars' ? row.amount + ' Stars' : '$' + (row.amount / 100).toFixed(2) + ' KHQR';
    const heading = element('div', undefined, 'shop-row-heading');
    heading.append(element('h3', row.name), badge(row.status));
    const summary = element('div', undefined, 'shop-order-summary');
    summary.append(element('small', row.id, 'shop-record-ref'), element('strong', amount, 'shop-money'));
    card.append(heading, element('p', row.company, 'shop-muted'), summary);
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
