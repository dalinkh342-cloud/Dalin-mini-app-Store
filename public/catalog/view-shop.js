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
  const hero = element('header', undefined, 'shop-hero');
  const copy = element('div', undefined, 'shop-hero-copy');
  copy.append(element('h1', t('title')), element('p', t('shopDescription')));
  const art = element('img', undefined, 'shop-hero-art');
  art.src = 'dalin-family.webp';
  art.alt = '';
  art.width = 420;
  art.height = 420;
  hero.append(copy, art);
  body.append(hero, element('h2', t('catalogTitle'), 'shop-section-title'));

  const grid = element('div', undefined, 'shop-grid');
  if (!state.session.products.length) grid.append(element('p', t('empty'), 'shop-note'));
  for (const product of state.session.products) {
    const card = element('article', undefined, 'shop-product');
    card.dataset.product = product.id;
    const details = element('div', undefined, 'shop-product-copy');
    details.append(element('h3', product.name), element('p', product[state.lang], 'shop-muted'));
    if (product.stars) details.append(element('div', product.stars + ' ' + t('stars'), product.promotionEnds ? 'shop-promo' : 'shop-money'));
    const action = button('details', () => productDetail(product));
    action.classList.add('shop-product-action');
    card.append(productImage(product), details, action);
    grid.append(card);
  }
  const buttons = element('div', undefined, 'shop-actions shop-help-actions');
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
