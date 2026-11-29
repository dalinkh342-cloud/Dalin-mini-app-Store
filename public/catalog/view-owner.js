import { marketCategories, state, root, t, msg, api, element, button, sheet, badge, field, formButton, dialog, show, dateFormat, navigate, confirmAction, pageHeading } from './ui-core.js';
import {mediaPage,mediaPicker} from './view-media.js';
import { mountOwnerDashboard } from './owner-dashboard.js';
const updateCenter = async products => (await import('./view-studio.js')).updateCenter(products);
function ownerPage(body, data) {
  body.append(pageHeading('owner', 'ownerDescription'));
  const dashboard = element('section', undefined, 'owner-dashboard');

  mountOwnerDashboard(dashboard, {
    lang: state.lang, api, navigate: (page, filter) => {
      navigate(page, filter).catch(error => show(error.message));
      root.scrollIntoView({ block: 'start' });
    },
  });
  const overview=element('section',undefined,'compact-owner-overview'),management=element('section',undefined,'compact-owner-management');
  const switcher=element('div',undefined,'compact-owner-switch');
  const overviewBtn=button('compactOverview',()=>choose(false)),manageBtn=button('compactManage',()=>choose(true));
  function choose(manage){overview.hidden=manage;management.hidden=!manage;overviewBtn.setAttribute('aria-pressed',String(!manage));manageBtn.setAttribute('aria-pressed',String(manage));}
  switcher.append(overviewBtn,manageBtn);body.append(switcher,overview,management);overview.append(dashboard);choose(false);
  const shortcut=button('compactManage',()=>choose(true),true);overview.prepend(shortcut);
  const tools=element('div',undefined,'premium-owner-tools');
  function section(title,actions){
    const box=element('section',undefined,'premium-tool-card');box.append(element('h3',t(title)));
    const group=element('div',undefined,'shop-actions');group.append(...actions);box.append(group);tools.append(box);
  }
  section('premiumCatalog',[button('compactProducts',()=>productList(data)),button('add',()=>editProduct(),true),button('mediaLibrary',mediaPage)]);
  section('premiumMarketing',[button('botUpdates',()=>updateCenter(data.products),true),button('promos',()=>promotionsPage(data))]);
  section('premiumGovernance',[button('developerManage',async()=> (await import('./view-developer.js')).developerAdmin()),button('reviewManage',()=>reviewManagement())]);
  section('premiumFinance',[button('financeTitle',async()=> (await import('./view-finance.js')).financePage(true)),button('reportTitle',async()=> (await import('./view-reports.js')).reportPage(true))]);
  section('monitorTitle',[button('monitorTitle',async()=> (await import('./view-monitor.js')).monitorPage())]);
  management.append(tools);
}
function productList(data){
  const body=sheet('compactProducts');body.append(button('add',()=>editProduct(),true));
  for (const p of data.products) {
    const card = element('article', undefined, 'shop-row shop-record compact-owner-product');
    const heading = element('div', undefined, 'shop-row-heading');
    const logo=element('span',p.name[0],'shop-logo');const img=element('img',undefined,'compact-product-icon');img.alt='';img.src=p.imageUrl||p.image||'';img.onerror=()=>img.replaceWith(logo);
    heading.append(p.imageUrl||p.image?img:logo,element('h3', p.name), badge(p.status));
    card.append(heading, element('p', (marketCategories.find(c => c[0] === p.category) || marketCategories.at(-1))[state.lang === 'en' ? 2 : 1], 'shop-muted'));
    const row = element('div', undefined, 'shop-actions');
    row.append(button('edit', () => editProduct(p)));
    row.append(button(p.status === 'live' ? 'hide' : 'restore', async () => {
      await api('shop-product-save', { ...p, presentation:undefined, editing: true, imageUrl: p.imageUrl || '',
        status: p.status === 'live' ? 'hidden' : 'live' }, true);
      await navigate('owner');dialog.close();productList(await api('shop-admin'));
    }));
    card.append(row);
    body.append(card);
  }
}
function promotionsPage(data){
  const body=sheet('promos');
  body.append(element('p', data.channel || msg('channel_unconfigured'), 'shop-muted'));
  if (data.stars) body.append(button('promoAdd', () => promotionForm(data.products), true));
  for (const p of data.promotions) {
    const card = element('article', undefined, 'shop-row shop-record');
    const heading = element('div', undefined, 'shop-row-heading');
    heading.append(element('h3', p.name), badge(p.state));
    card.append(heading, element('p', p.stars + ' Stars · ' + dateFormat(p.expires), 'shop-muted'));
    card.append(button('preview', () => promoPreview(p)));
    body.append(card);
  }
}
async function reviewManagement() {
  const rows=await api('shop-review-admin');
  const panel=sheet('reviewManage');
  if(!rows.length)panel.append(element('p',t('empty'),'shop-note'));
  for(const r of rows){
    const card=element('article',undefined,'shop-row review-card');
    card.append(element('h3',r.name),element('strong','★'.repeat(r.rating)+' '+r.rating+'/5','review-stars'),badge('review_'+r.state));
    if(r.comment)card.append(element('p',r.comment));
    card.append(element('small',dateFormat(r.updated),'shop-muted'));
    const actions=element('div',undefined,'shop-actions');
    const moderate=(state,label)=>button(label,async()=>{
      if(!await confirmAction(t(label)+' · '+r.name+'?'))return;
      await api('shop-review-moderate',{id:r.id,state,revision:r.revision},true);await reviewManagement();
    });
    if(r.eligible && r.state!=='approved')actions.append(moderate('approved','reviewApprove'));
    if(r.state!=='hidden')actions.append(moderate('hidden','reviewHide'));
    card.append(actions);panel.append(card);
  }
  panel.append(button('refresh',reviewManagement));
}
function editProduct(p) {
  const panel = sheet(p ? 'edit' : 'add'), form = element('form');
  form.append(
    field('key', 'id', { value: p?.id, readOnly: Boolean(p), required: true, pattern: '[a-z][a-z0-9\\-]{1,23}', maxLength: 24 }),
    field('name', 'name', { value: p?.name, required: true, maxLength: 65 }),
    field('km', 'km', { tag: 'textarea', value: p?.km, required: true, maxLength: 240 }),
    field('en', 'en', { tag: 'textarea', value: p?.en, required: true, maxLength: 240 }),
    field('image', 'imageUrl', { type: 'url', value: p?.imageUrl, maxLength: 700 }),
    field('trial', 'trialUrl', { type: 'url', value: p?.trialUrl, maxLength: 700 })
  );
  const categoryLabel = element('label', t('marketCategory')), category = element('select');
  category.name = 'category';
  for (const [key, km, en] of marketCategories) {
    const option = element('option', state.lang === 'en' ? en : km);
    option.value = key; category.append(option);
  }
  category.value = p?.category || 'other';
  categoryLabel.append(category); form.append(categoryLabel);
  form.append(element('h3', t('platformTitle')), element('p', t('platformHelp'), 'shop-muted'),
    field('platformTelegramUrl', 'telegramUrl', { type:'url', maxLength:700, value:p?.telegramUrl }),
    field('platformAndroidUrl', 'androidUrl', { type:'url', maxLength:700, value:p?.androidUrl }),
    field('platformWebUrl', 'webUrl', { type:'url', maxLength:700, value:p?.webUrl }));
  const media=p?.presentation||{},latest=media.releases?.[0];
  const featuredLabel=element('label'),featured=element('input');featured.type='checkbox';featured.checked=media.featured===true;featuredLabel.className='developer-agreement';featuredLabel.append(featured,element('span',t('presentationFeatured')));
  form.append(element('h3',t('presentationTitle')),field('presentationCover','coverUrl',{type:'url',maxLength:700,value:media.coverUrl}),field('presentationScreens','screenshots',{tag:'textarea',maxLength:3504,value:media.screenshots?.join('\n')}),field('presentationDemo','demoUrl',{type:'url',maxLength:700,value:media.demoUrl}),featuredLabel,field('presentationVersion','version',{maxLength:32,value:latest?.version}),field('presentationNotesKm','notesKm',{tag:'textarea',maxLength:500,value:latest?.km}),field('presentationNotesEn','notesEn',{tag:'textarea',maxLength:500,value:latest?.en}));
  for(const [name,kind,multiple] of [['imageUrl','image',false],['coverUrl','image',false],['screenshots','image',true],['demoUrl','video',false]]){
    const input=form.elements.namedItem(name);input.closest('label').after(mediaPicker(input,kind,multiple));
  }
  const prices = element('div', undefined, 'shop-form-grid');
  prices.append(field('starsPrice', 'stars', { type: 'number', min: 1, max: 10000, value: p?.stars, disabled:Boolean(p?.developerId) }),
    field('webPrice', 'usd', { type: 'number', min: 0.01, max: 10000, step: '0.01', disabled:Boolean(p?.developerId), value: p?.cents ? (p.cents / 100).toFixed(2) : '' }));
  form.append(prices);
  const label = element('label', t('state')), select = element('select');
  select.name = 'status';
  for (const key of ['draft', 'live', 'hidden']) {
    const option = element('option', t(key));
    option.value = key;
    select.append(option);
  }
  select.value = p?.status || 'draft';
  label.append(select);
  form.append(label);
  formButton(form, 'save', async data => {
    await api('shop-product-save', { ...data, presentation:{coverUrl:data.coverUrl,screenshots:data.screenshots.split('\n').map(x=>x.trim()).filter(Boolean),demoUrl:data.demoUrl,featured:featured.checked,version:data.version,notesKm:data.notesKm,notesEn:data.notesEn}, editing: Boolean(p), revision: p?.revision,
      stars: data.stars ? Number(data.stars) : null, cents: data.usd ? Math.round(Number(data.usd) * 100) : null }, true);
    dialog.close();
    await navigate('owner');
    show('saved');
  });
  panel.append(form);
}
function promotionForm(products) {
  const panel = sheet('promoAdd'), form = element('form');
  const product = element('label', t('products')), choices = element('select');
  choices.name = 'product';
  choices.required = true;
  for (const p of products.filter(p => p.status === 'live' && p.stars > 1)) {
    const option = element('option', p.name + ' · ' + p.stars + ' Stars');
    option.value = p.id;
    choices.append(option);
  }
  if (!choices.options.length) { panel.append(element('p', msg('promo_invalid'))); return; }
  product.append(choices);
  form.append(product, field('promoPrice', 'stars', { type: 'number', min: 1, max: 9999, required: true }),
    field('promoDate', 'date', { type: 'date', required: true }), field('promoVideo', 'video', { type: 'url', maxLength: 700 }),
    field('promoNote', 'note', { tag: 'textarea', maxLength: 400 }));
  formButton(form, 'preview', async data => promoPreview(await api('shop-promo-save', { ...data, stars: Number(data.stars) }, true)));
  panel.append(form);
}
function promoPreview(p) {
  const panel = sheet('preview');
  panel.append(element('pre', p.preview, 'shop-pre'), badge(p.state));
  if (p.video) panel.append(element('p', p.video, 'shop-muted'));
  if (['queued', 'published'].includes(p.state) && p.expires > Date.now()) {
    panel.append(button('endPromo', async () => {
      if (!await confirmAction(t('confirmEnd'))) return;
      await api('shop-promo-end', { id: p.id }, true);
      dialog.close();
      await navigate('owner');
    }));
  }
  if (['draft', 'failed'].includes(p.state) && p.expires > Date.now()) {
    panel.append(button('publish', async () => {
      if (!await confirmAction(t('studioConfirm') + ' ' + t('updateChannel'))) return;
      await api('shop-promo-publish', { id: p.id }, true);
      dialog.close();
      await navigate('owner');
      show('queued');
    }, true));
  }
}
export { ownerPage };
