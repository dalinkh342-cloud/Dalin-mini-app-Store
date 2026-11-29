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
  body.classList.add('store-list-page');
  const hero=element('header',undefined,'store-list-heading');
  const copy=element('div');copy.append(element('h1',t('premiumDiscover')),element('p',t('premiumTagline')));
  const art=element('img');art.src='dalin-family.webp';art.alt='';hero.append(copy,art);body.append(hero);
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
  const advanced=element('details',undefined,'compact-filter-details');advanced.append(element('summary',t('compactFilters')),platformFilter);advanced.open=platform!=='all';
  const filterButton=button('compactFilters',()=>{advanced.open=!advanced.open;filterButton.setAttribute('aria-expanded',String(advanced.open));});filterButton.classList.add('store-filter-button');filterButton.setAttribute('aria-expanded',String(advanced.open));
  const reset=searchLine.lastElementChild;advanced.append(reset);searchLine.append(filterButton);
  advanced.querySelector('summary').hidden=true;
  controls.append(searchLine,filter,advanced);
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
      [p.name, p.id, p.km, p.en, categoryName(p.category)].some(s => String(s || '').toLocaleLowerCase().includes(needle))).sort((a,b)=>Number(b.featured)-Number(a.featured));
    count.textContent = String(products.length);
    grid.replaceChildren();
    if (!products.length) grid.append(element('p', t('marketNoResults'), 'shop-note'));
    for (const product of products) {
      const card = element('article', undefined, 'shop-product');
      card.dataset.product = product.id;
      const tags = platformOptions.filter(([key]) => product[key]).map(([,label]) => t(label));
      const info=button('details',()=>productDetail(product));info.className='store-app-info';info.setAttribute('aria-label',t('details')+' · '+product.name);
      // Keep the clickable app label and logo separate from the Open action.
      const copy=element('span',undefined,'store-app-copy');
      copy.append(element('strong',product.name),element('span',categoryName(product.category),'market-category'),element('span',product[state.lang],'store-app-description'));
      if(product.featured)copy.append(element('span',t('presentationFeaturedLabel'),'presentation-featured'));
      if(tags.length)copy.append(element('span',tags.join(' · '),'market-platform-label'));
      if(product.developerName)copy.append(element('span',t('developerPublisher')+': '+product.developerName,'store-app-description'));
      if(product.stars)copy.append(element('span',product.stars+' '+t('stars'),'shop-money'));
      info.replaceChildren(productImage(product),copy);
      const open=button('marketOpen',()=>openProduct(product),true);open.classList.add('store-open');
      card.append(info,open);grid.append(card);
    }
  }
  search.addEventListener('input', () => { query = search.value; draw(); });

  platforms.addEventListener('change', () => { platform = platforms.value; draw(); });
  body.append(controls, title, grid, element('p', t('marketOpenHintV3'), 'shop-muted')); draw();
}
function mediaImage(src,cls,alt=''){
  const img=element('img',undefined,cls);img.src=src;img.alt=alt;img.loading='lazy';img.referrerPolicy='no-referrer';img.onerror=()=>img.hidden=true;return img;
}
function shareProduct(p){
  const panel=sheet('presentationShare'),link=element('input');link.readOnly=true;link.value=p.shareUrl;link.setAttribute('aria-label',t('presentationShareLink'));
  panel.append(element('h3',p.name),link,button('presentationCopy',async()=>{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(link.value);show('presentationCopied');}else{link.select();}}),button('details',()=>productDetail(p)));
  if(tg?.openTelegramLink)panel.append(button('presentationShare',()=>tg.openTelegramLink('https://t.me/share/url?url='+encodeURIComponent(p.shareUrl)+'&text='+encodeURIComponent(p.name)),true));
}
function productDetail(p) {
  const panel = sheet('details');
  const heading = element('div', undefined, 'shop-detail');
  const description = element('div');
  description.append(element('h3', p.name), element('p', categoryName(p.category), 'market-category'), element('p', p[state.lang], 'shop-muted'));
  heading.append(productImage(p), description);
  panel.classList.add('presentation-page');
  if(p.coverUrl)panel.append(mediaImage(p.coverUrl,'presentation-cover',p.name));
  panel.append(heading);
  if(p.featured)panel.append(element('small',t('presentationFeaturedLabel'),'presentation-featured'));
  if(p.externalListing){
    panel.append(element('p',t('developerPublisher')+': '+p.developerName,'shop-muted'),element('p',t('developerNoCheckout'),'shop-note'));
  }
  const gallery=element('div',undefined,'presentation-gallery');
  for(const [i,src] of (p.screenshots||[]).entries())gallery.append(mediaImage(src,'presentation-shot',p.name+' · '+(i+1)));
  if(gallery.childElementCount)panel.append(element('h3',t('presentationScreensTitle'),'shop-section-title'),gallery);
  if(p.demoUrl){
    panel.append(element('h3',t('presentationDemoTitle'),'shop-section-title'));
    if(/\.mp4$/i.test(new URL(p.demoUrl).pathname)){const video=element('video',undefined,'presentation-video');video.src=p.demoUrl;video.controls=true;video.playsInline=true;video.preload='none';panel.append(video);}
    panel.append(button('presentationWatch',()=>{if(tg?.openLink)tg.openLink(p.demoUrl);else location.assign(p.demoUrl);}));
  }
  const links = platformActions(p);
  if (links.childElementCount) panel.append(element('h3', t('platformTitle'), 'shop-section-title'), links);
  if(!p.stars&&!p.externalListing)panel.append(element('p',t('setupNoPrice'),'shop-note'));
  if(p.stars)panel.append(element('p',t('setupActivation')+' '+t('setupPriceNotice'),'shop-note'));
  if (p.stars && !p.promotionEnds) panel.append(element('h3',t('presentationPrice'),'shop-section-title'),element('p', p.stars + ' ' + t('stars'), 'shop-money'));
  if (p.promotionEnds) panel.append(element('div',
    t('sale') + ' · ' + p.regularStars + ' → ' + p.stars + ' Stars\n' + dateFormat(p.promotionEnds), 'shop-promo'));
  const controls = element('div', undefined, 'shop-actions shop-detail-actions');
  if (p.stars) controls.append(button('buy', () => invoiceForm(p), true));
  if(p.manualTrialDays)controls.append(button('trialRequest',()=>trialRequest(p),true));
  else if(!p.externalListing)controls.append(button('presentationTrial',gotoBot(p)));
  controls.append(button('contact', () => openSales(p)));
  if(p.shareUrl)controls.append(button('presentationShare',()=>shareProduct(p)));
  if (p.updatesUrl) controls.append(button('manageUpdates', () => {
    if (typeof tg.openTelegramLink === 'function') tg.openTelegramLink(p.updatesUrl);
    else location.assign(p.updatesUrl);
  }));
  controls.append(button('reviewsTitle', () => reviewsPage(p)));
  panel.append(controls);
  if(p.releases?.length){panel.append(element('h3',t('presentationHistory'),'shop-section-title'));for(const r of p.releases){const card=element('article',undefined,'shop-row');card.append(element('strong',r.version),element('small',dateFormat(r.date),'shop-muted'));if(r[state.lang])card.append(element('p',r[state.lang]));panel.append(card);}}
}
function trialRequest(p){
  const panel=sheet('trialRequest'),form=element('form');
  panel.append(element('h3',p.name),element('p',t('trialDuration')+': '+p.manualTrialDays),element('p',t('trialDisclaimer'),'shop-note'));
  form.append(field('company','company',{required:true,maxLength:80}));
  formButton(form,'trialRequest',async data=>{await api('shop-trial-request',{product:p.id,company:data.company},true);await (await import('./view-orders.js')).trialCenter();});
  panel.append(form);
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
