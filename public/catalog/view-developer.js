import {state,t,api,element,button,sheet,badge,field,formButton,dialog,navigate,confirmAction,pageHeading,marketCategories} from './ui-core.js';
const status=r=>badge('developer_'+r.state);
function developerPage(body,data){
  body.classList.add('compact-developer');body.append(pageHeading('compactDeveloperHome','developerDescription',button('refresh',()=>navigate('developer'))),element('p',t('developerNoCheckout'),'shop-note'));
  const p=data.profile;
  if(p){const card=element('section',undefined,'shop-row');card.append(element('h2',p.name),status(p));body.append(card);}
  if(!p||p.state==='rejected'){
    const form=element('form');
    const agreement=element('label'),check=element('input');check.type='checkbox';check.required=true;
    agreement.className='developer-agreement';agreement.append(check,element('span',t('developerAgreement')));
    form.append(field('developerName','name',{required:true,maxLength:65,value:p?.name}),agreement);
    formButton(form,'developerRegister',async values=>{await api('shop-developer-register',{name:values.name,accepted:check.checked},true);await navigate('developer');});body.append(form);
  }
  if(p?.state!=='approved')return;
  const grid=element('div',undefined,'profile-stats premium-developer-stats');
  for(const [key,value] of [['premiumListed',data.submissions.length],['premiumPublished',data.submissions.filter(r=>r.listingStatus==='live').length],['premiumPending',data.submissions.filter(r=>r.state==='pending').length],['premiumDraft',data.submissions.filter(r=>r.state==='draft').length]]){
    const card=element('div',undefined,'shop-note');card.append(element('strong',String(value)),element('small',t(key)));grid.append(card);
  }
  const actions=element('div',undefined,'shop-actions premium-developer-actions');actions.append(button('add',()=>submissionForm(),true),button('financeTitle',async()=> (await import('./view-finance.js')).financePage(false)));
  actions.append(button('reportTitle',async()=> (await import('./view-reports.js')).reportPage(false)));
  body.append(grid,actions,element('h2',t('developerApps'),'shop-section-title'));
  for(const r of data.submissions){
    const card=element('article',undefined,'shop-row');card.append(element('h3',r.name),status(r),element('p',r[state.lang],'shop-muted'));
    if(r.listingStatus)card.append(badge(r.listingStatus));
    if(['draft','rejected'].includes(r.state))card.append(button('edit',()=>submissionForm(r)));
    body.append(card);
  }
}
function submissionForm(r){
  const panel=sheet('developerSubmit'),form=element('form');
  form.append(field('name','name',{required:true,maxLength:65,value:r?.name}),field('km','km',{tag:'textarea',required:true,maxLength:240,value:r?.km}),field('en','en',{tag:'textarea',required:true,maxLength:240,value:r?.en}));
  const label=element('label',t('marketCategory')),select=element('select');select.name='category';
  for(const [key,km,en] of marketCategories){const option=element('option',state.lang==='en'?en:km);option.value=key;select.append(option);}
  select.value=r?.category||'other';label.append(select);form.append(label);
  for(const [key,name] of [['platformTelegramUrl','telegramUrl'],['platformAndroidUrl','androidUrl'],['platformWebUrl','webUrl'],['image','imageUrl'],['developerDemo','demoUrl']])form.append(field(key,name,{type:'url',maxLength:700,value:r?.[name]}));
  form.append(field('developerScreenshots','screenshots',{tag:'textarea',maxLength:2103,value:r?.screenshots?.join('\n')}),field('developerPrice','proposedStars',{type:'number',min:1,max:10000,value:r?.proposedStars}),element('p',t('platformHelp'),'shop-muted'));
  const stage=element('label',t('state')),choice=element('select');choice.name='state';
  for(const [key,title] of [['draft','developerSaveDraft'],['pending','developerSubmit']]){const item=element('option',t(title));item.value=key;choice.append(item);}
  stage.append(choice);form.append(stage);
  formButton(form,'save',async values=>{await api('shop-submission-save',{...values,id:r?.id,revision:r?.revision,screenshots:values.screenshots.split('\n').map(x=>x.trim()).filter(Boolean),proposedStars:values.proposedStars?Number(values.proposedStars):null},true);dialog.close();await navigate('developer');});
  panel.append(form);
}
async function developerAdmin(){
  const data=await api('shop-developer-admin'),panel=sheet('developerManage');
  const action=(r,verb,next,key)=>button(key,async()=>{if(!await confirmAction(t(key)+' · '+r.name+'?'))return;await api(verb,{id:r.id,revision:r.revision,state:next},true);await developerAdmin();});
  panel.append(element('h3',t('developer')));
  for(const r of data.developers){
    const card=element('article',undefined,'shop-row');card.append(element('h3',r.name),status(r));
    if(r.state==='pending')card.append(action(r,'shop-developer-moderate','approved','reviewApprove'),action(r,'shop-developer-moderate','rejected','developerReject'));
    panel.append(card);
  }
  panel.append(element('h3',t('developerApps')));
  for(const r of data.submissions){
    const card=element('article',undefined,'shop-row');card.append(element('h3',r.name),status(r),element('p',r.developerName,'shop-muted'),element('p',r.km),element('p',r.en),element('p',t('developerPrice')+': '+(r.proposedStars??'—'),'shop-muted'));
    for(const url of [r.telegramUrl,r.androidUrl,r.webUrl,r.imageUrl,r.demoUrl,...r.screenshots].filter(Boolean)){const link=element('a',url);link.href=url;link.target='_blank';link.rel='noopener noreferrer';card.append(link);}
    if(r.state==='pending')card.append(action(r,'shop-submission-moderate','approved','reviewApprove'),action(r,'shop-submission-moderate','rejected','developerReject'));
    panel.append(card);
  }
}
export {developerPage,developerAdmin};
