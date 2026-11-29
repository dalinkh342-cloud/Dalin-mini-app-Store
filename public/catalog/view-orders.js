import { state, tg, t, api, element, button, badge, navigate, confirmAction, pageHeading, emptyState, dateFormat, sheet, field, formButton, dialog, show } from './ui-core.js';
function ordersPage(body, rows) {
  body.append(pageHeading(state.workspace==='owner'?'workspaceAllOrders':'workspacePersonalOrders', 'ordersDescription', button('refresh', () => navigate('orders', state.currentFilter))));
  if (state.currentFilter) body.append(button('allRecords', () => navigate('orders')));
  if (!rows.length) {
    body.append(state.workspace==='owner'?emptyState('compactNoOrders','compactNoOrdersStaff'):emptyState('noOrdersTitle', 'noOrdersHelp', button('browseApps', () => navigate('shop'), true)));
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
    if(row.created)card.append(element('small',t('paymentCreatedAt')+': '+dateFormat(row.created),'shop-muted'));
    if(row.paidAt)card.append(element('small',t('paymentPaidAt')+': '+dateFormat(row.paidAt),'shop-muted'));
    if(row.paymentMode==='sandbox')card.append(element('p',t('paymentSandbox'),'shop-note'));
    else if(row.method==='khqr'&&!row.paymentMode)card.append(element('p',t('paymentLegacy'),'shop-muted'));
    if (row.subscriptionEnds) card.append(element('p', t('subscriptionEnd') + ': ' + dateFormat(row.subscriptionEnds), 'shop-muted'));
    if (row.contact) card.append(element('p', row.contact, 'shop-muted'));
    if (state.session.owner && state.workspace==='owner') {
      const options = element('div', undefined, 'shop-actions');
      const action = (key, confirmText, verb, primary = false) => button(key, async () => {
        if (!await confirmAction(t(confirmText))) return;
        await api(verb, { id: row.id }, true);
        await navigate('orders');
      }, primary);
      if (row.status === 'delivered') options.append(button('subscriptionDateEdit', () => subscriptionDateForm(row)));
      if (row.status === 'paid'&&row.paymentMode!=='sandbox') options.append(action('fulfill', 'confirmFulfill', 'shop-fulfill', true));
      if (row.method === 'stars' && ['paid', 'review', 'delivered', 'refund_failed'].includes(row.status)) {
        options.append(action('refund', 'confirmRefund', 'shop-refund'));
      }
      card.append(options);
    }
    body.append(card);
  }
}
function subscriptionDateForm(row) {
  const panel = sheet('subscriptionDateEdit'), form = element('form');
  panel.append(element('h3', row.name), element('p', row.company, 'shop-muted'));
  const value = row.subscriptionEnds ? new Date(row.subscriptionEnds + 7 * 3600000).toISOString().slice(0, 10) : '';
  form.append(field('subscriptionEnd', 'date', { type: 'date', required: true, value }));
  formButton(form, 'save', async data => {
    await api('shop-subscription-date', { id: row.id, date: data.date }, true);
    dialog.close(); await navigate('orders', state.currentFilter); show('saved');
  });
  panel.append(form, element('p', t('subscriptionDisclaimer'), 'shop-muted'));
}
function openAppLink(url) {
  const target = new URL(url);
  if (target.protocol !== 'https:') return;
  if (target.hostname === 't.me' && tg?.openTelegramLink) tg.openTelegramLink(target.href);
  else if (tg?.openLink) tg.openLink(target.href);
  else location.assign(target.href);
}
function myAppsPage(body, rows) {
  body.append(pageHeading('myApps', 'myAppsDescription', button('refresh', () => navigate('myApps'))));
  if (!rows.length) {
    body.append(emptyState('myAppsEmpty', 'myAppsEmptyHelp', button('browseApps', () => navigate('shop'), true)));
    return;
  }
  body.append(element('p', t('subscriptionDisclaimer'), 'shop-note'));
  const grid = element('div', undefined, 'shop-grid my-apps-grid');
  for (const row of rows) {
    const card = element('article', undefined, 'shop-row shop-record');
    const heading = element('div', undefined, 'shop-row-heading');
    heading.append(element('h3', row.name), badge(row.status));
    card.append(heading, element('p', row.company, 'shop-muted'), element('small', row.id, 'shop-record-ref'));
    if (row.activatedAt) card.append(element('p', t('activatedDate') + ': ' + dateFormat(row.activatedAt), 'shop-muted'));
    if (row.subscriptionEnds) card.append(element('p', t('subscriptionEnd') + ': ' + dateFormat(row.subscriptionEnds), 'shop-muted'));
    const options = element('div', undefined, 'shop-actions');
    const active=['date_unknown','subscription_current'].includes(row.status);
    const hasPlatform=row.app&&['telegramUrl','androidUrl','webUrl'].some(key=>row.app[key]);
    if (row.appUrl) options.append(button('subscriptionAppLink', () => openAppLink(row.appUrl), true));
    else if (active&&hasPlatform) options.append(button('marketOpen',async()=> (await import('./view-shop.js')).openProduct(row.app),true));
    else if (active) card.append(element('p',t('subscriptionNoLink'),'shop-muted'));
    if (row.app?.stars && ['date_unknown', 'subscription_current', 'subscription_expired'].includes(row.status)) {
      options.append(button('subscriptionRenew', async () => (await import('./view-shop.js')).invoiceForm(row.app, row.company)));
    }
    options.append(button('contact', async () => (await import('./view-chat.js')).startChat(row.app || undefined)));
    card.append(options); grid.append(card);
  }
  body.append(grid);
}
export async function trialCenter(){
  const rows=await api('shop-trials'),panel=sheet('trialCenter');
  panel.append(element('p',t('trialDisclaimer'),'shop-note'));
  for(const r of rows){
    const card=element('article',undefined,'shop-row');card.append(element('h3',r.name),element('p',r.company),badge('trial_'+r.status));
    if(r.ends)card.append(element('p',dateFormat(r.starts)+' — '+dateFormat(r.ends)));
    if(r.app?.stars&&['active','expired'].includes(r.status))card.append(button('trialUpgrade',async()=> (await import('./view-shop.js')).invoiceForm(r.app,r.company),true));
    card.append(button('contact',async()=> (await import('./view-chat.js')).startChat(r.app||undefined)));panel.append(card);
  }
  if(!rows.length)panel.append(element('p',t('empty')));
  panel.append(button('trialLegacy',async()=>{await api('mine',{},true);tg.close();}));
}
function profilePage(body,data){
  body.append(pageHeading('profile','profileDescription',button('refresh',()=>navigate('profile'))));
  const card=element('section',undefined,'shop-row');
  card.append(element('h2',data.name||t('profile')),element('p',t('profileLanguage')+': '+(data.language==='en'?'English':'ខ្មែរ'),'shop-muted'));
  const stats=element('div',undefined,'profile-stats');
  for(const [key,value] of [['profileOrders',data.orders],['profileApps',data.apps],['profileAwaiting',data.awaiting],['profileReviews',data.reviews]]){
    const item=element('div',undefined,'shop-note');item.append(element('strong',String(value)),element('small',t(key)));stats.append(item);
  }
  const actions=element('div',undefined,'shop-actions');
  // The persistent bottom navigation already provides My Apps, Orders and Messages.
  actions.append(button('helpCenter',async()=> (await import('./view-help.js')).helpPage(),true),button('trialCenter',trialCenter));
  card.append(stats,actions);body.append(card);
}
export { ordersPage, myAppsPage, profilePage };
