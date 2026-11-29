import {t,api,element,button,sheet,badge,field,formButton,confirmAction,dateFormat} from './ui-core.js';
const usd=n=>'$'+(n/100).toFixed(2);
const cents=s=>/^\d+(?:\.\d{1,2})?$/.test(s)?Math.round(Number(s)*100):null;
const check=(form,key)=>{const label=element('label'),input=element('input');input.type='checkbox';input.required=true;label.className='developer-agreement';label.append(input,element('span',t(key)));form.append(label);return input;};
function financePage(admin){return load(admin);}
async function load(admin){
 const data=await api(admin?'shop-finance-admin':'shop-finance'),panel=sheet('financeTitle');
 panel.append(element('p',t('financeNotice'),'shop-note'));
 const grid=element('div',undefined,'profile-stats');
 for(const [label,key] of [['financeGross','gross'],['financeCommission','commission'],['financeEarnings','earnings'],['financeAvailable','available'],['financePending','pending'],['financePaid','paid']]){
  const item=element('div',undefined,'shop-note');item.append(element('strong',usd(data.totals[key])),element('small',t(label)));grid.append(item);
 }
 panel.append(grid);
 if(admin&&data.apps.length)panel.append(button('financeRecord',()=>recordForm(data.apps),true));
 if(!admin&&data.totals.available>0)panel.append(button('financePayout',requestForm,true));
 if(data.truncated)panel.append(element('p',t('financeRecent'),'shop-muted'));
 panel.append(element('h3',t('financeSales')));
 for(const r of data.sales){
  const card=element('article',undefined,'shop-row');
  card.append(element('h3',r.name),badge('finance_'+r.state),element('p',usd(r.gross)+' · '+(r.bps/100).toFixed(2)+'%'),element('p',t('financeCommission')+': '+usd(r.commission)+' · '+t('financeEarnings')+': '+usd(r.earnings)),element('small',r.reference+' · '+dateFormat(r.created),'shop-muted'));
  if(admin)card.append(element('p',r.developerName,'shop-muted'));
  if(r.reason)card.append(element('p',r.reason,'shop-muted'));
  if(admin&&r.state==='recorded')card.append(button('financeVoid',()=>voidForm(r)));
  panel.append(card);
 }
 panel.append(element('h3',t('financePayouts')));
 for(const r of data.payouts){
  const card=element('article',undefined,'shop-row');
  card.append(element('strong',usd(r.amount)),badge('finance_'+r.state),element('small',dateFormat(r.created),'shop-muted'));
  if(admin)card.append(element('p',r.developerName,'shop-muted'));
  if(r.reference)card.append(element('p',r.reference,'shop-muted'));
  if(admin&&r.state==='requested')card.append(button('financeMarkPaid',()=>paidForm(r)),button('developerReject',async()=>{if(!await confirmAction(t('developerReject')+' '+usd(r.amount)+'?'))return;await api('shop-payout-resolve',{id:r.id,state:'rejected'},true);await load(true);}));
  panel.append(card);
 }
 if(admin){panel.append(element('h3',t('financeAudit')));for(const r of data.audit){const line=element('p',r.action+' · '+r.target+' · '+dateFormat(r.created),'shop-muted');panel.append(line);}}
 panel.append(button('refresh',()=>load(admin)));
}
function recordForm(apps){
 const panel=sheet('financeRecord'),form=element('form'),label=element('label',t('products')),select=element('select');select.name='product';
 for(const app of apps){const option=element('option',app.name+' · '+app.developerName);option.value=app.id;select.append(option);}
 label.append(select);form.append(label,field('financeAmount','gross',{type:'number',required:true,min:0.01,max:1000000,step:0.01}),field('financeRate','rate',{type:'number',required:true,min:0,max:100,step:0.01}),field('financeReference','reference',{required:true,maxLength:80}));
 const verified=check(form,'financeConfirm');
 formButton(form,'save',async v=>{await api('shop-finance-record',{product:v.product,gross:cents(v.gross),bps:cents(v.rate)??(Number(v.rate)===0?0:null),reference:v.reference,confirmed:verified.checked},true);await load(true);});panel.append(form);
}
function requestForm(){
 const panel=sheet('financePayout'),form=element('form');
 form.append(field('financeAmount','amount',{type:'number',required:true,min:0.01,max:1000000,step:0.01}),element('p',t('financeNotice'),'shop-muted'));
 formButton(form,'financePayout',async v=>{await api('shop-payout-request',{amount:cents(v.amount)},true);await load(false);});panel.append(form);
}
function voidForm(r){const panel=sheet('financeVoid'),form=element('form');form.append(element('p',r.name+' · '+usd(r.gross)),field('financeReason','reason',{required:true,maxLength:240}));formButton(form,'financeVoid',async v=>{await api('shop-finance-void',{id:r.id,reason:v.reason},true);await load(true);});panel.append(form);}
function paidForm(r){const panel=sheet('financeMarkPaid'),form=element('form');form.append(element('p',r.developerName+' · '+usd(r.amount)),field('financeReference','reference',{required:true,maxLength:80}));const verified=check(form,'financePaidConfirm');formButton(form,'save',async v=>{await api('shop-payout-resolve',{id:r.id,state:'paid',reference:v.reference,confirmed:verified.checked},true);await load(true);});panel.append(form);}
export {financePage};
