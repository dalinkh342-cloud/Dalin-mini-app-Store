import { tg, t, msg, api, element, button, sheet, badge, field, formButton, dialog, dateFormat, confirmAction } from './ui-core.js';
import {navIcon} from './premium-nav.js';
import {mediaPicker} from './view-media.js';
async function updateCenter(products) {
  const rows = await api('shop-updates');
  const panel = sheet('botUpdates');
  panel.classList.add('studio', 'studio-home');
  panel.append(element('p', t('updateHelp'), 'shop-muted'),
    button('updateCompose', () => updateForm(products), true),
    element('h3', t('updateHistory')),
    button('refresh', () => updateCenter(products)));

  const filter = element('select'); filter.setAttribute('aria-label', t('studioRecipient'));
  for (const [key,label] of [['all','studioAllHistory'],['channel','updateChannel'],['group','studioMarketingGroup'],['subscribers','updateSubscribers'],['test','updateTest'],['draft','studioDrafts']]) {
    const option = element('option', t(label)); option.value=key; filter.append(option);
  }
  const history=element('div'); panel.append(filter,history);
  function drawHistory() {
    history.replaceChildren();
    const shown=rows.filter(row=>filter.value==='all'||(filter.value==='draft'?row.state==='draft':(row.destination||'subscribers')===filter.value));
    if(!shown.length) history.append(element('p',t('studioHistoryEmpty'),'shop-note'));
    for (const row of shown) {
    const item = element('article', undefined, 'shop-row');
    const message = row.text.length > 130 ? row.text.slice(0, 130) + '…' : row.text;
    item.append(element('h3', row.name), element('p', message),
      element('small', studioRoute(row), 'shop-muted'),
      element('small', dateFormat(row.created), 'shop-muted'));
    if (row.state === 'draft') item.append(badge('draft'), button('preview', async () =>
      updatePreview(await api('shop-update-preview', { id: row.id }), products)));
    else {
      item.append(badge(row.state === 'done' ? 'updateComplete' : 'updateRemaining'),
        element('small', updateSummary(row), 'shop-muted'),
        button('preview', () => updatePreview(row, products)));
    }
    history.append(item);
    }
  }
  filter.onchange=drawHistory; drawHistory();
}
function updateSummary(row) {
  return ['updateSent', 'updateFailed', 'updateSkipped', 'updateUncertain', 'updateRemaining']
    .map((key, i) => t(key) + ' ' + [row.sent, row.failed, row.skipped, row.uncertain, row.remaining][i]).join(' · ');
}
function studioSection(key) {
  const card = element('section', undefined, 'studio-card');
  card.append(element('h3', t(key)));
  return card;
}

function studioRoute(row) {
  if (row.destination === 'test') return t('updateTest');
  if (row.destination === 'channel') return t('updateChannel') + (row.channel ? ' · ' + row.channel : '');
  if (row.destination === 'group') return t('studioMarketingGroup') + ' · ' + (row.group || row.groupTarget || '');
  return t('updateSubscribers') + ' · ' + row.audience;
}

async function uploadStudioVideo(file) {
  if (!/\.mp4$/i.test(file.name) || !file.size) throw new Error('update_video_invalid');
  if (file.size > 20 * 1024 * 1024) throw new Error('update_video_size');
  const response = await fetch('publishing-video', {
    method: 'POST', headers: { 'Content-Type': 'video/mp4', 'X-Telegram-Init-Data': tg.initData },
    body: file, signal: AbortSignal.timeout(85_000),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.receipt) throw new Error(
    response.status === 401 ? 'expired' : result.error || 'update_video_upload');
  return result.receipt;
}

async function updateForm(products) {
  let saved=await api('shop-saved-destinations');
  const panel = sheet('studioCreatePost');
  panel.classList.add('studio','studio-compose-new');
  const available = products.filter(item => item.status === 'live');
  if (!available.length) { panel.append(element('p', t('empty'))); return; }

  const form = element('form', undefined, 'studio-flow');
  const destinations = studioSection('studioStepDestination');
  const routes = element('fieldset', undefined, 'studio-routes');
  routes.setAttribute('aria-label', t('studioRecipient'));
  const options = [
    ['channel', 'compactRouteChannel', 'studioChannelDesc'],
    ['group', 'compactRouteGroup', 'studioGroupDesc'],
    ['subscribers', 'compactRouteSubscribers', 'studioSubsDesc'],
    ['test', 'compactRouteTest', 'studioTestDesc'],
  ];
  for (const [value, title, description] of options) {
    const label = element('label', undefined, 'studio-route');
    label.dataset.destination = value;
    const radio = element('input');
    radio.type = 'radio';
    radio.name = 'destination';
    radio.value = value;
    radio.checked = value === 'test';
    const copy = element('span');
    copy.append(navIcon(({channel:'marketing',group:'group',subscribers:'profile',test:'test'})[value]),element('strong',t(title)));label.title=t(description);
    label.append(radio, copy);
    routes.append(label);
  }
  const routeHelp=element('p',undefined,'studio-route-help shop-muted');
  const target = field('studioChannelTarget', 'publishChannel', {
    type: 'url', placeholder: 'https://t.me/…', maxLength: 160, autocomplete: 'off',
  });
  target.append(element('small', t('studioChannelDefault'), 'shop-muted'));
  const cta = field('studioCTA', 'channelLink', {
    type: 'url', placeholder: 'https://t.me/…', maxLength: 160, autocomplete: 'off',
  });
  const groupTarget = field('studioGroupTarget','publishGroup',{type:'text',maxLength:160,placeholder:'https://t.me/… / -100…',autocomplete:'off'});
  groupTarget.append(element('small',t('studioGroupHint'),'shop-muted'));
  function savedControl(kind,fieldNode){
    const wrap=element('div',undefined,'studio-saved-target'),input=fieldNode.querySelector('input');
    const select=element('select');select.setAttribute('aria-label',t('savedChoose'));
    const name=field('savedName','savedName',{maxLength:65}).querySelector('input');name.removeAttribute('name');name.placeholder=t('savedName');name.setAttribute('aria-label',t('savedName'));
    function draw(){
      select.replaceChildren();const empty=element('option',t('savedChoose'));empty.value='';select.append(empty);
      for(const row of saved.filter(r=>r.kind===kind)){const option=element('option',row.name+' · '+row.link);option.value=row.id;select.append(option);}
    }
    select.onchange=()=>{const row=saved.find(r=>r.id===select.value);if(row){input.value=row.link;name.value=row.name;input.dispatchEvent(new Event('change',{bubbles:true}));}};
    const actions=element('div',undefined,'shop-actions');
    actions.append(button('savedSave',async()=>{const row=await api('shop-destination-save',{kind,name:name.value,link:input.value},true);saved=[...saved.filter(r=>r.id!==row.id),row];draw();select.value=row.id;}),button('savedRemove',async()=>{if(!select.value||!await confirmAction(t('savedConfirm')))return;const id=select.value;await api('shop-destination-remove',{id},true);saved=saved.filter(r=>r.id!==id);input.value='';name.value='';draw();}));
    const details=element('details',undefined,'compact-saved-details');details.append(element('summary',t('compactSaved')),select,name,actions,element('small',t('savedHint'),'shop-muted'));wrap.append(details);draw();return wrap;
  }
  const channelSaved=savedControl('channel',target),groupSaved=savedControl('group',groupTarget);
  destinations.append(routes,routeHelp, target,channelSaved,groupTarget,groupSaved, element('small', t('studioGroup'), 'studio-note'));

  const content = studioSection('studioStepContent');
  const formats = element('fieldset', undefined, 'studio-formats');
  formats.setAttribute('aria-label', t('updateFormat'));
  for (const [value, title] of [['text', 'studioShortText'], ['banner', 'studioShortBanner'], ['poster','studioShortPoster'], ['video', 'studioVideo']]) {
    const option = element('label');
    const radio = element('input');
    radio.type = 'radio';
    radio.name = 'media';
    radio.value = value;
    radio.checked = value === 'text';
    option.append(radio, element('span', t(title)));
    formats.append(option);
  }
  const videoFields = element('div', undefined, 'studio-video-fields');
  const upload = field('studioVideoFile', 'videoFile', { type: 'file', accept: 'video/mp4,.mp4' });
  const fileInput = upload.querySelector('input');
  const videoUrl = field('studioVideoURL', 'videoUrl', { type: 'url', maxLength: 700, placeholder: 'https://…/demo.mp4' });
  const urlInput = videoUrl.querySelector('input');
  urlInput.addEventListener('change',()=>{if(urlInput.value)fileInput.value='';});
  const addVideo=button('studioAddVideo',()=>fileInput.click());addVideo.className='studio-upload-tile';addVideo.replaceChildren(navIcon('video'),element('strong',t('studioAddVideo')),element('small',t('studioAddMediaHint')));
  const filename=element('p',undefined,'shop-muted');filename.setAttribute('role','status');
  fileInput.addEventListener('change',()=>{filename.textContent=fileInput.files[0]?.name||'';if(fileInput.files.length)urlInput.value='';});
  upload.classList.add('studio-file-control');
  const videoOptions=element('details',undefined,'studio-extra');videoOptions.append(element('summary',t('studioMediaOptions')),videoUrl,mediaPicker(urlInput,'video'),element('small',t('studioVideoNote'),'shop-muted'));
  videoFields.append(addVideo,upload,filename,videoOptions);
  const posterField = field('studioPosterUrl','posterUrl',{type:'url',maxLength:700,placeholder:'https://…/poster.jpg'});
  posterField.append(element('small',t('studioPosterHint'),'shop-muted'));
  const posterPicker=mediaPicker(posterField.querySelector('input'),'image');
  const message = field('chatText', 'text', { tag: 'textarea', maxLength: 2400, required: true });
  const labelText = message.firstChild;
  inputPlaceholder(message.querySelector('textarea'));
  function inputPlaceholder(el){el.placeholder=t('studioCaptionPlaceholder');el.rows=3;}
  const input = message.querySelector('textarea');
  const hint = element('small', t('studioMediaLimit'), 'shop-muted');
  const counter = element('small', undefined, 'studio-counter');
  const choices = element('fieldset', undefined, 'shop-update-products');
  choices.append(element('legend', t('products')));
  function checkbox(title, value) {
    const label = element('label');
    const control = element('input');
    control.type = 'checkbox';
    control.value = value;
    label.append(control, document.createTextNode(title));
    choices.append(label);
    return control;
  }
  const all = checkbox(t('updateAllProducts'), '');
  const checks = available.map(item => checkbox(item.name, item.id));
  all.checked = true;
  checks.forEach(control => { control.checked = true; });
  all.onchange = () => checks.forEach(control => { control.checked = all.checked; });
  choices.addEventListener('change', event => {
    if (event.target === all) return;
    all.checked = checks.every(control => control.checked);
    all.indeterminate = !all.checked && checks.some(control => control.checked);
  });

  function sync() {
    const { destination, media } = Object.fromEntries(new FormData(form));
    const isVideo = media === 'video';routeHelp.textContent=t(options.find(r=>r[0]===destination)?.[2]||'studioTestDesc');
    target.hidden = destination !== 'channel';channelSaved.hidden=target.hidden;
    target.querySelector('input').disabled = target.hidden;
    groupTarget.hidden = destination !== 'group';groupSaved.hidden=groupTarget.hidden;
    groupTarget.querySelector('input').disabled = groupTarget.hidden;
    groupTarget.querySelector('input').required = !groupTarget.hidden;
    posterField.hidden = media !== 'poster';posterPicker.hidden=posterField.hidden;
    posterField.querySelector('input').disabled = posterField.hidden;
    posterField.querySelector('input').required = !posterField.hidden;
    cta.hidden = destination === 'channel' || destination === 'group';
    cta.querySelector('input').disabled = cta.hidden;
    videoFields.hidden = !isVideo;
    fileInput.disabled = !isVideo;
    urlInput.disabled = !isVideo || Boolean(fileInput.files.length);
    labelText.textContent = t('studioStepCaption');
    input.required = !isVideo;
    input.maxLength = media === 'text' ? 2400 : 950;
    hint.hidden = media === 'text';counter.hidden=false;
    counter.textContent = input.value.length + ' / ' + input.maxLength;
    input.setCustomValidity(input.value.trim().length > input.maxLength ? t('studioMediaLimit') : '');
  }

  const extras=element('details',undefined,'studio-extra');extras.append(element('summary',t('studioPostOptions')),choices,cta);
  content.append(formats,videoFields,posterField,posterPicker,message,hint,counter,extras);
  form.append(destinations, content);
  form.addEventListener('change', sync);
  input.addEventListener('input', sync);
  let lastFile, receipt;
  formButton(form, 'studioPreviewPost', async data => {
    const selected = checks.filter(control => control.checked).map(control => control.value);
    if (!selected.length) throw new Error('updateChooseProducts');
    delete data.videoFile;
    const file = data.media === 'video' ? fileInput.files[0] : null;
    if (file && (file !== lastFile || !receipt)) {
      receipt = await uploadStudioVideo(file);
      lastFile = file;
    }
    if (data.media === 'video' && !file && !data.videoUrl) throw new Error('update_video_invalid');
    const row = await api('shop-update-save', {
      ...data, publishChannel: data.publishChannel || '', products: selected, videoReceipt: file ? receipt : '',
    }, true);
    updatePreview(row, products, file);
  }, data => data.media === 'video' && fileInput.files[0] && (fileInput.files[0] !== lastFile || !receipt)
    ? 'studioUploading' : 'busy');
  panel.append(form);
  sync();
}
function updatePreview(row, products, localFile) {
  const panel = sheet('studioNext');
  panel.classList.add('studio');
  const isChannel = row.destination === 'channel';
  const isGroup = row.destination === 'group';
  const isBroadcast = isChannel || isGroup;
  const isTest = row.destination === 'test';
  const route = studioSection('studioRecipient');
  route.classList.add('studio-destination-review');
  route.append(element('strong', studioRoute(row)));
  if (row.name) route.append(element('small', row.name, 'shop-muted'));
  panel.append(route);
  if (row.videoUrl || localFile) {
    const video = element('video', undefined, 'studio-media');
    video.controls = true;
    video.playsInline = true;
    video.preload = 'none';
    if (localFile) {
      const url = URL.createObjectURL(localFile);
      video.src = url;
      const revoke = () => { URL.revokeObjectURL(url); dialog.removeEventListener('close', revoke); };
      dialog.addEventListener('close', revoke, { once: true });
      const observer = new MutationObserver(() => {
        observer.disconnect();
        revoke();
      });
      observer.observe(dialog, { childList: true });
    } else video.src = row.videoUrl;
    panel.append(video);
  } else if (row.videoFileId) {
    panel.append(element('p', t('studioVideoAttached'), 'shop-note'));
  }
  if (row.photo) {
    const image = element('img');
    const source = new URL(row.photo, location.href);
    if (source.origin === location.origin && source.pathname === '/catalog/welcome.jpg') {
      source.pathname = '/catalog/welcome.webp';
      image.onerror = () => { image.onerror = null; image.src = row.photo; };
    }
    image.src = source.href;
    image.alt = t('updateBanner');
    image.className = 'studio-media';
    panel.append(image);
  }
  panel.append(element('pre', (row.heading || row.name) + '\n\n' + row.text, 'shop-pre'));
  if (row.products?.length > 1) panel.append(element('p', t('products') + ' · ' + row.name, 'shop-muted'));
  if (row.channelLink) {
    const link = element('a', t('updateOpenChannel'));
    link.href = row.channelLink;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    if (typeof tg?.openTelegramLink === 'function') link.onclick = event => {
      event.preventDefault();
      tg.openTelegramLink(row.channelLink);
    };
    panel.append(element('p', row.channelLink, 'shop-note'), link);
  }
  panel.append(button('backToStudio', () => updateCenter(products)));
  if (row.state !== 'draft') {
    const totals = element('dl', undefined, 'studio-totals');
    for (const [label, count] of [
      ['updateSent', row.sent], ['updateFailed', row.failed], ['updateSkipped', row.skipped],
      ['updateRemaining', row.remaining], ['updateUncertain', row.uncertain],
    ]) {
      const stat = element('div');
      stat.append(element('dt', t(label)), element('dd', String(count ?? 0)));
      totals.append(stat);
    }
    panel.append(totals, button('refresh', async () =>
      updatePreview(await api('shop-update-preview', { id: row.id }), products, localFile)));

    return;
  }
  if (row.testStatus) {
    const statuses = { queued: 'updateRemaining', sending: 'busy', sent: 'updateSent', failed: 'updateFailed',
      skipped: 'updateSkipped', uncertain: 'updateUncertain' };
    panel.append(element('p', t('updateTestStatus') + ' · ' + t(statuses[row.testStatus]), 'shop-note'),
      button('refresh', async () => updatePreview(await api('shop-update-preview', { id: row.id }), products, localFile)));
  } else {
    const test = element('form');
    test.append(element('p', t('updateTestHelp'), 'shop-muted'));
    formButton(test, 'updateTest', async () => {
      if (!await confirmAction(t('studioTestOnly'))) return;
      const queued = await api('shop-update-test', { id: row.id }, true);
      updatePreview(queued, products, localFile);
    });
    panel.append(test);
  }
  if (isTest) return;
  if (!isBroadcast && row.subscribeUrl) {
    const tools = element('div', undefined, 'shop-actions');
    const refresh = button('updateCount', async () => {
      try {
        updatePreview(await api('shop-update-preview', { id: row.id }), products, localFile);
      } catch (error) {
        feedback.textContent = msg(error.message);
      }
    });
    const feedback = element('p', undefined, 'shop-muted');
    feedback.setAttribute('role', 'status');
    tools.append(button('updateSubscribeLink', () => {
      if (typeof tg.openTelegramLink === 'function') tg.openTelegramLink(row.subscribeUrl);
      else location.assign(row.subscribeUrl);
    }), button('updateCopyInvite', async () => {
      try {
        await navigator.clipboard.writeText(row.subscribeUrl);
        feedback.textContent = t('updateInviteCopied');
      } catch {
        clip.hidden = false;
        clip.focus();
        clip.select();
      }
    }), refresh);
    const clip = element('input');
    clip.value = row.subscribeUrl;
    clip.readOnly = true;
    clip.hidden = true;
    clip.setAttribute('aria-label', t('updateCopyInvite'));
    panel.append(element('p', t('updateSubscribeHint'), 'shop-muted'), tools, clip, feedback);
  }
  if ((isChannel && !row.channel) || (isGroup && !row.group) || (!isBroadcast && !row.audience)) {
    panel.append(element('p', msg(isBroadcast ? 'channel_unconfigured' : 'update_no_audience'), 'shop-note'));
    return;
  }
  const form = element('form');
  formButton(form, isChannel ? 'publish' : 'sendUpdate', async () => {
    if (!await confirmAction(t('studioConfirm') + ' ' + studioRoute(row))) return;
    const queued = await api('shop-update-send', { id: row.id, expected: row.audience, expectedChannel: isChannel ? row.channel : isGroup ? row.group : undefined }, true);
    updatePreview(queued, products, localFile);
    dialog.querySelector('.shop-sheet').append(element('p', t('updateQueued'), 'shop-note'));
  });
  panel.append(form);
}
export { updateCenter };
