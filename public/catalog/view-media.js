import {tg,t,element,button,field,sheet,show,formButton,dateFormat} from './ui-core.js';
const mb=n=>(n/1048576).toFixed(2)+' MB';
async function request(path,file){
 const headers={'x-telegram-init-data':tg.initData};
 if(file){headers['Content-Type']=file.type||(/\.mp4$/i.test(file.name)?'video/mp4':/\.png$/i.test(file.name)?'image/png':'image/jpeg');headers['x-media-public']='yes';}
 const response=await fetch(path,{method:'POST',headers,body:file,signal:AbortSignal.timeout(file?90000:12000)});
 const result=await response.json();if(!response.ok)throw new Error(response.status===401?'expired':result.error||'failed');return result;
}
function preview(row){
 const item=element(row.type==='video/mp4'?'video':'img',undefined,'media-preview');item.src=row.url;
 if(row.type==='video/mp4'){item.controls=true;item.playsInline=true;item.preload='none';}else{item.alt='';item.loading='lazy';}
 return item;
}
export async function mediaPage(){
 const data=await request('media-list'),panel=sheet('mediaLibrary');
 panel.append(element('p',t('mediaLimits'),'shop-note'),element('p',mb(data.used)+' / '+mb(data.quota)+' · '+data.files.length+'/'+data.maxFiles,'shop-muted'));
 const form=element('form'),fileField=field('mediaFile','file',{type:'file',accept:'image/jpeg,image/png,video/mp4,.jpg,.jpeg,.png,.mp4',required:true}),input=fileField.querySelector('input');
 const label=element('label'),consent=element('input');consent.type='checkbox';consent.required=true;label.className='developer-agreement';label.append(consent,element('span',t('mediaPublic')));form.append(fileField,label);
 formButton(form,'mediaUpload',async()=>{if(!consent.checked||!input.files[0])throw new Error('media_public_required');const result=await request('media-upload',input.files[0]);await mediaPage();show(result.duplicate?'mediaDuplicate':'mediaUploaded');},'studioUploading');
 panel.append(form);
 const grid=element('div',undefined,'media-library-grid');
 for(const row of data.files){const card=element('article',undefined,'shop-row');card.append(preview(row),element('small',mb(row.size)+' · '+dateFormat(row.created),'shop-muted'));const link=element('input');link.value=row.url;link.readOnly=true;link.setAttribute('aria-label',t('mediaCopy'));card.append(link,button('mediaCopy',async()=>{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(row.url);show('presentationCopied');}else link.select();}));grid.append(card);}
 if(!data.files.length)grid.append(element('p',t('mediaEmpty'),'shop-note'));panel.append(grid);
}
export function mediaPicker(input,kind,multiple=false){
 const wrap=element('div',undefined,'media-picker');
 wrap.append(button('mediaChoose',async()=>{
  const data=await request('media-list');
  const choices=data.files.filter(r=>kind==='video'?r.type==='video/mp4':r.type.startsWith('image/'));
  const select=element('select');select.setAttribute('aria-label',t('mediaChoose'));
  const empty=element('option',t('mediaChoose'));empty.value='';select.append(empty);
  for(const row of choices){const option=element('option',(row.type==='video/mp4'?'MP4':row.type==='image/png'?'PNG':'JPG')+' · '+mb(row.size)+' · '+row.id.slice(0,10));option.value=row.url;select.append(option);}
  const sample=element('div',undefined,'media-picker-preview');
  select.onchange=()=>{sample.replaceChildren();const row=choices.find(r=>r.url===select.value);if(row)sample.append(preview(row));};
  const use=button('mediaUse',()=>{if(!select.value)return;if(multiple){const lines=input.value.split('\n').map(x=>x.trim()).filter(Boolean);if(lines.includes(select.value))return;if(lines.length>=5)throw new Error('presentation_invalid');input.value=[...lines,select.value].join('\n');}else input.value=select.value;input.dispatchEvent(new Event('change',{bubbles:true}));wrap.replaceChildren(mediaPicker(input,kind,multiple));});
  wrap.replaceChildren(select,sample,use);
  if(!choices.length)sample.append(element('p',t('mediaEmpty'),'shop-muted'));
 }));
 return wrap;
}

// Direct upload stays inside the product editor; it never submits the product form.
export function logoUpload(input){
 const wrap=element('section',undefined,'shop-row logo-upload');
 const sample=element('div',undefined,'media-picker-preview'),status=element('small',undefined,'shop-muted');
 status.setAttribute('role','status');
 function draw(){
  sample.replaceChildren();
  const value=input.value.trim();
  if(!value)return;
  let url;try{url=new URL(value);}catch{sample.append(element('p',t('logoPreviewFailed'),'shop-muted'));return;}
  if(url.protocol!=='https:')return;
  const img=element('img',undefined,'media-preview');img.alt=t('logoPreview');img.referrerPolicy='no-referrer';
  img.onload=()=>{status.textContent=t('logoPreviewReady');};
  img.onerror=()=>{if(img.isConnected){sample.replaceChildren(element('p',t('logoPreviewFailed'),'shop-muted'));}};
  img.src=url.href;sample.append(img);
 }
 input.addEventListener('change',draw);draw();
 const file=element('input');file.type='file';file.accept='image/jpeg,image/png,.jpg,.jpeg,.png';file.setAttribute('aria-label',t('logoChooseFile'));
 const label=element('label'),consent=element('input');consent.type='checkbox';label.className='developer-agreement';label.append(consent,element('span',t('mediaPublic')));
 const upload=button('logoUpload',async()=>{
  if(!file.files[0]||!consent.checked){status.textContent=t('logoConsent');return;}
  if(file.files[0].size>5*1048576){status.textContent=t('media_size');return;}
  upload.disabled=true;status.textContent=t('studioUploading');
  try{
   const result=await request('media-upload',file.files[0]);
   input.value=result.url;input.dispatchEvent(new Event('change',{bubbles:true}));
   status.textContent=t('logoSaveHint');
  }catch(e){const {msg}=await import('./ui-core.js');status.textContent=msg(e.message);}
  finally{upload.disabled=false;}
 });
 wrap.append(sample,file,label,upload,status,element('p',t('logoSaveHint'),'shop-muted'));
 return wrap;
}
