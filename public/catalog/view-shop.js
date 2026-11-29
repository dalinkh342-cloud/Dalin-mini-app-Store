import { marketCategories, state, tg, t, api, element, button, sheet, field, formButton, dialog, show, dateFormat, navigate } from './ui-core.js';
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
const platformOptions = [
  ['telegramUrl','platformTelegram','platformOpenTelegram'],
  ['androidUrl','platformAndroid','platformInstall'],
  ['webUrl','platformWeb','platformOpenWeb']
];
function openPlatform(key,value){
  const url=new URL(value);
  if(url.protocol!=='https:')return;
  if(key==='telegramUrl'&&url.hostname==='t.me'&&tg?.openTelegramLink)tg.openTelegramLink(url.href);
  else if(tg?.openLink)tg.openLink(url.href);
  else location.assign(url.href);
}
function openProduct(p){
  const links=platformOptions.filter(([key])=>p[key]);
  if(!links.length)return gotoBot(p)();
  if(links.length===1)return openPlatform(links[0][0],p[links[0][0]]);
  const panel=sheet('platformChoose');panel.append(element('h3',p.name),platformActions(p));
}
function platformActions(p) {
  const group = element('div', undefined, 'platform-actions');
  for (const [key, label, action] of platformOptions) {
    if(p[key])group.append(button(action,()=>openPlatform(key,p[key])));
  }
  return group;
}
let query = '', selected = 'all', platform = 'all';
const categoryName = key => {
  const category = marketCategories.find(c => c[0] === key) || marketCategories.at(-1);
  return category[state.lang === 'en' ? 2 : 1];
};
function shopPage(body) {
  const hero = element('header', undefined, 'shop-hero');
  const copy = element('div', undefined, 'shop-hero-copy');
  copy.append(element('small','DALIN MARKETPLACE','premium-eyebrow'),element('h1', t('premiumDiscover')), element('p', t('premiumTagline')));
  const art = element('img', undefined, 'shop-hero-art');
  art.src = 'dalin-family.webp'; art.alt = ''; art.width = 420; art.height = 420;
  hero.append(copy, art); body.append(hero);
  const search = element('input', undefined, 'market-search');
  search.type = 'search'; search.placeholder = t('marketSearch'); search.setAttribute('aria-label', t('marketSearch')); search.value = query;
  const filter=element('div',undefined,'premium-category-filter');
  filter.append(element('h2',t('marketCategory'),'premium-filter-title'));
  const chips=element('div',undefined,'premium-chips');chips.setAttribute('role','group');chips.setAttribute('aria-label',t('marketCategory'));
  for(const [key,label] of [['all',t('marketAll')],...marketCategories.map(c=>[c[0],categoryName(c[0])])]){
    const chip=element('button',label,'premium-chip');chip.type='button';chip.dataset.category=key;chip.setAttribute('aria-pressed',String(key===selected));
    chip.onclick=()=>{selected=key;syncFilters();draw();};chips.append(chip);
  }
  filter.append(chips);
  const platformFilter = element('label', t('platformTitle'), 'market-filter');
  const platforms = element('select');
  for (const [key, label] of [['all','platformAll'], ...platformOptions]) {
    const option = element('option', t(label)); option.value = key; platforms.append(option);
  }
  platforms.value = platform; platformFilter.append(platforms);
  const controls = element('div', undefined, 'market-controls platform-controls premium-controls');
  const searchLine=element('div',undefined,'premium-search-line');searchLine.append(search,button('premiumReset',()=>{query='';selected=platform='all';search.value='';platforms.value='all';syncFilters();draw();}));
  controls.append(searchLine,filter,platformFilter);
  function syncFilters(){for(const chip of chips.children)chip.setAttribute('aria-pressed',String(chip.dataset.category===selected));}
  const heading = element('h2', t('premiumAllApps'), 'shop-section-title');
  const count = element('span', undefined, 'market-count'); count.setAttribute('aria-live', 'polite');
  const title = element('div', undefined, 'market-heading'); title.append(heading, count);
  const grid = element('div', undefined, 'shop-grid market-grid');
  function draw() {
    const needle = query.trim().toLocaleLowerCase();
    const products = state.session.products.filter(p =>
      (selected === 'all' || (p.category || 'other') === selected) &&
      (platform === 'all' || Boolean(p[platform])) &&
      [p.name, p.id, p.km, p.en, categoryName(p.category)].some(s => String(s || '').toLocaleLowerCase().includes(needle)));
    count.textContent = String(products.length);
    grid.replaceChildren();
    if (!products.length) grid.append(element('p', t('marketNoResults'), 'shop-note'));
    for (const product of products) {
      const card = element('article', undefined, 'shop-product');
      card.dataset.product = product.id;
      const details = element('div', undefined, 'shop-product-copy');
      details.append(element('h3', product.name), element('p', categoryName(product.category), 'market-category'), element('p', product[state.lang], 'shop-muted'));
      const tags = platformOptions.filter(([key]) => product[key]).map(([,label]) => t(label));
      if (tags.length) details.append(element('p', tags.join(' · '), 'market-platform-label'));
      if(product.developerName)details.append(element('p',t('developerPublisher')+': '+product.developerName,'shop-muted'));
      if (product.stars) details.append(element('div', product.stars + ' ' + t('stars'), product.promotionEnds ? 'shop-promo' : 'shop-money'));
      const actions = element('div', undefined, 'market-card-actions');
      actions.append(button('details', () => productDetail(product)), button('marketOpen', () => openProduct(product), true));
      card.append(productImage(product), details, actions); grid.append(card);
    }
  }
  search.addEventListener('input', () => { query = search.value; draw(); });

  platforms.addEventListener('change', () => { platform = platforms.value; draw(); });
  const buttons = element('div', undefined, 'shop-actions shop-help-actions');
  buttons.append(button('requests', gotoBot()));
  body.append(controls, title, grid, element('p', t('marketOpenHintV3'), 'shop-muted'), buttons); draw();
}
function productDetail(p) {
  const panel = sheet('details');
  const heading = element('div', undefined, 'shop-detail');
  const description = element('div');
  description.append(element('h3', p.name), element('p', categoryName(p.category), 'market-category'), element('p', p[state.lang], 'shop-muted'));
  heading.append(productImage(p), description);
  panel.append(heading);
  if(p.externalListing){
    panel.append(element('p',t('developerPublisher')+': '+p.developerName,'shop-muted'),element('p',t('developerNoCheckout'),'shop-note'));
    for(const src of p.screenshots||[]){const img=element('img',undefined,'developer-screenshot');img.src=src;img.alt=p.name;img.loading='lazy';img.referrerPolicy='no-referrer';panel.append(img);}
    if(p.demoUrl)panel.append(button('developerDemo',()=>{if(tg?.openLink)tg.openLink(p.demoUrl);else location.assign(p.demoUrl);}));
  }
  const links = platformActions(p);
  if (links.childElementCount) panel.append(element('h3', t('platformTitle'), 'shop-section-title'), links);
  if (p.stars && !p.promotionEnds) panel.append(element('p', p.stars + ' ' + t('stars'), 'shop-money'));
  if (p.promotionEnds) panel.append(element('div',
    t('sale') + ' · ' + p.regularStars + ' → ' + p.stars + ' Stars\n' + dateFormat(p.promotionEnds), 'shop-promo'));
  const controls = element('div', undefined, 'shop-actions shop-detail-actions');
  if (p.stars) controls.append(button('buy', () => invoiceForm(p), true));
  controls.append(button('marketOpenBot', gotoBot(p)), button('contact', () => openSales(p)));
  if (p.updatesUrl) controls.append(button('manageUpdates', () => {
    if (typeof tg.openTelegramLink === 'function') tg.openTelegramLink(p.updatesUrl);
    else location.assign(p.updatesUrl);
  }));
  controls.append(button('reviewsTitle', () => reviewsPage(p)));
  panel.append(controls);
}
async function reviewsPage(p) {
  const data=await api('shop-reviews',{product:p.id});
  const panel=sheet('reviewsTitle');
  panel.append(element('h3',p.name),element('p',data.count ? '★ '+data.average.toFixed(1)+' / 5 · '+data.count : t('reviewEmpty'),'shop-note'));
  if(data.own) panel.append(element('p',t('reviewWrite')+' · '+t('review_'+data.own.state),'shop-muted'));
  if(data.eligible) {
    const form=element('form'), label=element('label',t('reviewRating')), select=element('select');
    select.name='rating';select.required=true;
    for(let i=5;i>=1;i--){const option=element('option','★'.repeat(i)+' '+i+'/5');option.value=String(i);select.append(option);}
    select.value=String(data.own?.rating || 5);label.append(select);
    form.append(label,field('reviewComment','comment',{tag:'textarea',maxLength:500,value:data.own?.comment||''}),element('p',t('reviewNotice'),'shop-muted'));
    formButton(form,'save',async values=>{
      await api('shop-review-save',{product:p.id,rating:Number(values.rating),comment:values.comment,revision:data.own?.revision||0},true);
      await reviewsPage(p);show('reviewSubmitted');
    });
    panel.append(form);
  } else panel.append(element('p',t('reviewIneligible'),'shop-muted'));
  for(const row of data.reviews) {
    const card=element('article',undefined,'shop-row review-card');
    card.append(element('strong','★'.repeat(row.rating)+' '+row.rating+'/5','review-stars'),element('small',t('reviewVerified'),'shop-muted'));
    if(row.comment)card.append(element('p',row.comment));
    card.append(element('small',dateFormat(row.updated),'shop-muted'));panel.append(card);
  }
  panel.append(button('details',()=>productDetail(p)));
}
function invoiceForm(p, company = '') {
  const panel = sheet('buy'), form = element('form');
  panel.append(element('h3', p.name), element('p', p.stars + ' ' + t('stars'), 'shop-money'));
  form.append(field('company', 'company', { required: true, maxLength: 80, value: company }));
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
export { shopPage, productDetail, invoiceForm, platformActions, openProduct };
