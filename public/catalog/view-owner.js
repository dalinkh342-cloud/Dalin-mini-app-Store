import { marketCategories, state, root, t, msg, api, element, button, sheet, badge, field, formButton, dialog, show, dateFormat, navigate, confirmAction, pageHeading } from './ui-core.js';
import {mediaPage,mediaPicker,logoUpload} from './view-media.js';
import {navIcon} from './premium-nav.js';
import { mountOwnerDashboard } from './owner-dashboard.js';
const updateCenter = async products => (await import('./view-studio.js')).updateCenter(products);
let ownerManageSelected=false;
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
  function choose(manage){ownerManageSelected=manage;overview.hidden=manage;management.hidden=!manage;overviewBtn.setAttribute('aria-pressed',String(!manage));manageBtn.setAttribute('aria-pressed',String(manage));}
  switcher.append(overviewBtn,manageBtn);body.append(switcher,overview,management);overview.append(dashboard);choose(ownerManageSelected);
  const tools=element('div',undefined,'store-management-grid');
  const tile=(label,icon,action)=>{const item=button(label,action);item.className='store-management-tile';item.replaceChildren(navIcon(icon),element('span',t(label)));tools.append(item);};
  tile('compactProducts','myApps',()=>productList(data));
  tile('add','plus',()=>editProduct());
  tile('mediaLibrary','media',mediaPage);
  tile('botUpdates','marketing',()=>updateCenter(data.products));
  tile('promos','tag',()=>promotionsPage(data));
  tile('developerManage','developer',async()=> (await import('./view-developer.js')).developerAdmin());
  tile('reviewManage','star',()=>reviewManagement());
  tile('financeTitle','wallet',async()=> (await import('./view-finance.js')).financePage(true));
  tile('reportTitle','chart',async()=> (await import('./view-reports.js')).reportPage(true));
  tile('monitorTitle','activity',async()=> (await import('./view-monitor.js')).monitorPage());
  tile('trialCenter','profile',()=>trialAdmin());
  tile('launchTitle','activity',launchPage);
  management.append(tools);
}
async function launchPage(){
  const data=await api('shop-launch-status'),panel=sheet('launchTitle');
  panel.append(element('p',t('launchNotice'),'shop-note'));
  const progress=element('progress');progress.max=data.total;progress.value=data.completed;progress.setAttribute('aria-label',t('launchTitle'));
  panel.append(element('strong',data.completed+'/'+data.total),progress);
  for(const r of data.checks){
    const card=element('article',undefined,'shop-row launch-check');
    card.append(element('h3',t('launch_'+r.key)),element('small',t(r.done?'launchDone':'launchPending'),'shop-muted'));
    if(r.updated)card.append(element('small',dateFormat(r.updated),'shop-muted'));
    const form=element('form'),label=element('label'),check=element('input');check.type='checkbox';check.checked=r.done;label.className='developer-agreement';label.append(check,element('span',t('launchDone')));
    form.append(label,field('launchEvidence','note',{tag:'textarea',maxLength:500,value:r.note}));
    formButton(form,'save',async values=>{await api('shop-launch-save',{key:r.key,done:check.checked,note:values.note,revision:data.revision},true);await launchPage();});
    card.append(form);panel.append(card);
  }
  panel.append(element('h3',t('launchDraft')),element('p',t('launchDraftText')),button('refresh',launchPage));
}
async function trialAdmin(){
  const rows=await api('shop-trials',{scope:'staff'}),panel=sheet('trialCenter');
  panel.append(element('p',t('trialDisclaimer'),'shop-note'));
  if(!rows.length)panel.append(element('p',t('empty')));
  for(const r of rows){
    const card=element('article',undefined,'shop-row');card.append(element('h3',r.name),element('p',r.company),badge('trial_'+r.status),element('small',t('trialDuration')+': '+r.days));
    if(r.ends)card.append(element('p',dateFormat(r.starts)+' — '+dateFormat(r.ends)));
    if(r.status==='pending'){card.append(button('trialApprove',async()=>{if(!await confirmAction(t('trialConfirm')))return;await api('shop-trial-resolve',{id:r.id,status:'active',confirmed:true},true);await trialAdmin();},true),button('trialReject',async()=>{if(!await confirmAction(t('trialReject')+'?'))return;await api('shop-trial-resolve',{id:r.id,status:'rejected'},true);await trialAdmin();}));}
    panel.append(card);
  }
}
function productList(data){
  const body=sheet('setupTitle');body.append(element('p',t('setupCheckNotice'),'shop-note'),button('add',()=>editProduct(),true));
  for (const p of data.products) {
    const card = element('article', undefined, 'shop-row shop-record compact-owner-product');
    const heading = element('div', undefined, 'shop-row-heading');
    const logo=element('span',p.name[0],'shop-logo');const img=element('img',undefined,'compact-product-icon');img.alt='';img.src=p.imageUrl||p.image||'';img.onerror=()=>img.replaceWith(logo);
    heading.append(p.imageUrl||p.image?img:logo,element('h3', p.name), badge(p.status));
    card.append(heading, element('p', (marketCategories.find(c => c[0] === p.category) || marketCategories.at(-1))[state.lang === 'en' ? 2 : 1], 'shop-muted'));
    const media=p.presentation||{};
    const checks=[['setupLogo',p.imageUrl||p.image],['setupDescription',p.km&&p.en],['setupCover',media.coverUrl],['setupScreens',media.screenshots?.length||p.screenshots?.length],['setupDemo',media.demoUrl||p.demoUrl],['setupLinks',p.telegramUrl||p.androidUrl||p.webUrl]];
    if(!p.developerId)checks.push(['setupPrice',p.stars||p.cents],['setupTrialLink',p.trialUrl]);
    const count=checks.filter(([,value])=>Boolean(value)).length;
    const progress=element('progress');progress.max=checks.length;progress.value=count;progress.setAttribute('aria-label',t('setupReadiness'));
    card.append(element('small',t('setupReadiness')+' '+count+'/'+checks.length,'shop-muted'),progress);
    const missing=checks.filter(([,value])=>!value).map(([key])=>t(key));
    if(missing.length)card.append(element('p',t('setupMissing')+': '+missing.join(' · '),'shop-muted'));
    const price=[p.stars?p.stars+' '+t('stars'):'',p.cents?'USD '+(p.cents/100).toFixed(2)+' · Web':''].filter(Boolean).join(' | ');
    card.append(element('strong',p.developerId?t('setupExternal'):price||t('setupPriceUnset'),'shop-money'));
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
  const panel = sheet(p ? 'edit' : 'add'), form = element('form');form.classList.add('setup-form');
  form.append(element('h3',t('setupBasic')));
  form.append(
    field('key', 'id', { value: p?.id, readOnly: Boolean(p), required: true, maxLength: 24, autocapitalize:'none', spellcheck:false }),
    field('name', 'name', { value: p?.name, required: true, maxLength: 65 }),
    field('km', 'km', { tag: 'textarea', value: p?.km, required: true, maxLength: 240 }),
    field('en', 'en', { tag: 'textarea', value: p?.en, required: true, maxLength: 240 }),
    field('image', 'imageUrl', { type: 'url', value: p?.imageUrl, maxLength: 700 }),
    field('setupTrialLink', 'trialUrl', { type: 'url', value: p?.trialUrl, maxLength: 700 })
  );
  form.elements.namedItem('id').closest('label').after(element('p',t('productKeyHint'),'shop-muted'));
  form.append(element('p',t('setupTrialNotice'),'shop-muted'));
  const categoryLabel = element('label', t('marketCategory')), category = element('select');
  category.name = 'category';
  for (const [key, km, en] of marketCategories) {
    const option = element('option', state.lang === 'en' ? en : km);
    option.value = key; category.append(option);
  }
  category.value = p?.category || 'other';
  categoryLabel.append(category); form.append(categoryLabel);
  form.append(element('h3', t('setupLinks')), element('p', t('platformHelp'), 'shop-muted'),
    field('platformTelegramUrl', 'telegramUrl', { type:'url', maxLength:700, value:p?.telegramUrl }),
    field('platformAndroidUrl', 'androidUrl', { type:'url', maxLength:700, value:p?.androidUrl }),
    field('platformWebUrl', 'webUrl', { type:'url', maxLength:700, value:p?.webUrl }));
  const media=p?.presentation||{},latest=media.releases?.[0];
  const featuredLabel=element('label'),featured=element('input');featured.type='checkbox';featured.checked=media.featured===true;featuredLabel.className='developer-agreement';featuredLabel.append(featured,element('span',t('presentationFeatured')));
  form.append(element('h3',t('setupMedia')),field('presentationCover','coverUrl',{type:'url',maxLength:700,value:media.coverUrl}),field('presentationScreens','screenshots',{tag:'textarea',maxLength:3504,value:media.screenshots?.join('\n')}),field('presentationDemo','demoUrl',{type:'url',maxLength:700,value:media.demoUrl}),featuredLabel,element('h3',t('setupVersion')),field('presentationVersion','version',{maxLength:32,value:latest?.version}),field('presentationNotesKm','notesKm',{tag:'textarea',maxLength:500,value:latest?.km}),field('presentationNotesEn','notesEn',{tag:'textarea',maxLength:500,value:latest?.en}));
  for(const [name,kind,multiple] of [['imageUrl','image',false],['coverUrl','image',false],['screenshots','image',true],['demoUrl','video',false]]){
    const input=form.elements.namedItem(name);input.closest('label').after(mediaPicker(input,kind,multiple));
  }
  form.elements.namedItem('imageUrl').closest('label').after(logoUpload(form.elements.namedItem('imageUrl')));
  const prices = element('div', undefined, 'shop-form-grid');
  prices.append(field('starsPrice', 'stars', { type: 'number', min: 1, max: 10000, value: p?.stars, disabled:Boolean(p?.developerId) }),
    field('webPrice', 'usd', { type: 'number', min: 0.01, max: 10000, step: '0.01', disabled:Boolean(p?.developerId), value: p?.cents ? (p.cents / 100).toFixed(2) : '' }));
  form.append(element('h3',t('setupPricing')),element('p',t(p?.developerId?'setupExternal':'setupPriceNotice'),'shop-note'),prices);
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
  if(!p?.developerId&&!['staffday','luyvio','fleetday'].includes(p?.id)){form.append(field('trialManualDays','manualTrialDays',{type:'number',min:0,max:90,step:1,value:p?.manualTrialDays||0}),element('p',t('trialManualHint'),'shop-muted'));}
  formButton(form, 'save', async data => {
    data.id=data.id.trim();
    if(!/^[a-z][a-z0-9-]{1,23}$/.test(data.id))throw new Error('product_key_invalid');
    await api('shop-product-save', { ...data, presentation:{coverUrl:data.coverUrl,screenshots:data.screenshots.split('\n').map(x=>x.trim()).filter(Boolean),demoUrl:data.demoUrl,featured:featured.checked,version:data.version,notesKm:data.notesKm,notesEn:data.notesEn}, editing: Boolean(p), revision: p?.revision, manualTrialDays:data.manualTrialDays===undefined?undefined:Number(data.manualTrialDays),
      stars: data.stars ? Number(data.stars) : null, cents: data.usd ? Math.round(Number(data.usd) * 100) : null }, true);
    dialog.close();
    await navigate('owner');
    productList(await api('shop-admin'));show('saved');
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
export { ownerPage, trialAdmin };
