import { state, tg, t, api, element, button, sheet, field, formButton, dialog, show, dateFormat, navigate } from './ui-core.js';
import { openInvoice } from './telegram-ui.js';
const openSales = async product => (await import('./view-chat.js')).startChat(product);
function gotoBot(p) {
  return async () => {
    await api(p ? 'shop-open-bot' : 'mine', p ? { product: p.id } : {}, true);
    tg.close();
  };
}
function productImage(p) {
  if (!p.image && !p.imageUrl) return element('span', p.name[0], 'shop-logo');
  const image = element('img');
  image.src = p.imageUrl || p.image;
  image.alt = '';
  image.referrerPolicy = 'no-referrer';
  image.loading = 'lazy';
  image.onerror = () => image.replaceWith(element('span', p.name[0], 'shop-logo'));
  return image;
}
function shopPage(body) {
  body.append(element('h1', t('title')), element('p', t('intro'), 'shop-muted'));
  const grid = element('div', undefined, 'shop-grid');
  for (const p of state.session.products) {
    const card = element('article', undefined, 'shop-product');
    const details = element('div');
    details.append(element('h3', p.name), element('p', p[state.lang], 'shop-muted'));
    if (p.stars) details.append(element('div', p.stars + ' ' + t('stars'), p.promotionEnds ? 'shop-promo' : 'shop-money'));
    const actions = element('div', undefined, 'shop-actions');
    actions.append(button('details', () => productDetail(p)));
    card.append(productImage(p), details, actions);
    grid.append(card);
  }
  const buttons = element('div', undefined, 'shop-actions');
  buttons.append(button('requests', gotoBot()), button('contact', openSales));
  body.append(grid, buttons);
}
function productDetail(p) {
  const panel = sheet('details');
  const heading = element('div', undefined, 'shop-detail');
  const description = element('div');
  description.append(element('h3', p.name), element('p', p[state.lang], 'shop-muted'));
  heading.append(productImage(p), description);
  panel.append(heading);
  if (p.stars && !p.promotionEnds) panel.append(element('p', p.stars + ' ' + t('stars'), 'shop-money'));
  if (p.promotionEnds) panel.append(element('div',
    t('sale') + ' · ' + p.regularStars + ' → ' + p.stars + ' Stars\n' + dateFormat(p.promotionEnds), 'shop-promo'));
  const controls = element('div', undefined, 'shop-actions shop-detail-actions');
  if (p.stars) controls.append(button('buy', () => invoiceForm(p), true));
  controls.append(button('openTrial', gotoBot(p)), button('contact', () => openSales(p)));
  if (p.updatesUrl) controls.append(button('manageUpdates', () => {
    if (typeof tg.openTelegramLink === 'function') tg.openTelegramLink(p.updatesUrl);
    else location.assign(p.updatesUrl);
  }));
  panel.append(controls);
}
function invoiceForm(p) {
  const panel = sheet('buy'), form = element('form');
  panel.append(element('h3', p.name), element('p', p.stars + ' ' + t('stars'), 'shop-money'));
  form.append(field('company', 'company', { required: true, maxLength: 80 }));
  formButton(form, 'sendInvoice', async data => {
    const order = await api('shop-buy', { ...data, product: p.id }, true);
    dialog.close();
    const payment = order.invoiceUrl ? await openInvoice(order.invoiceUrl) : null;
    await navigate('orders');
    if (payment) {
      show({ paid: 'invoicePaid', pending: 'invoicePending', cancelled: 'invoiceCancelled', failed: 'failed' }[payment] || 'failed');
      return;
    }
    show('sentInvoice');
    document.querySelector('#status')?.scrollIntoView({ block: 'nearest' });
    await new Promise(resolve => setTimeout(resolve, 1500));
    tg?.close?.();
  });
  panel.append(form);
}
export { shopPage, productDetail };
