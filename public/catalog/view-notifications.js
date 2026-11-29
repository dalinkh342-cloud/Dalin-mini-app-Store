import {state,t,api,element,button,sheet,dialog,navigate,dateFormat} from './ui-core.js';
const copy=key=>t('notif_'+key);
export async function notificationPage(){
 const workspace=state.workspace;
 const data=await api('shop-notifications',{workspace});
 if(workspace!==state.workspace)return;
 const panel=sheet('notif_notificationTitle');
 panel.append(element('p',copy('notificationHint'),'shop-note'),element('p',copy('notificationUnread')+': '+data.unread,'shop-muted'));
 const controls=element('div',undefined,'shop-actions');
 controls.append(button('refresh',notificationPage));
 if(data.unread)controls.append(button('notif_notificationAll',async()=>{await api('shop-notification-read',{workspace,ids:data.items.filter(r=>!r.read).map(r=>r.id)},true);await notificationPage();}));
 panel.append(controls);
 if(workspace==='customer'){
  const label=element('label'),input=element('input');input.type='checkbox';input.checked=data.reminders;label.className='developer-agreement';label.append(input,element('span',copy('notificationReminder')));
  input.onchange=async()=>{input.disabled=true;try{await api('shop-notification-settings',{workspace,reminders:input.checked},true);await notificationPage();}catch(e){input.checked=!input.checked;const {show}=await import('./ui-core.js');show(e.message);}finally{input.disabled=false;}};
  panel.append(label);
 }
 if(data.truncated)panel.append(element('p',copy('notificationLimit'),'shop-muted'));
 if(!data.items.length)panel.append(element('p',copy('notificationEmpty'),'shop-note'));
 for(const r of data.items){
  const card=element('article',undefined,'shop-row notification-card');
  card.dataset.read=String(r.read);card.append(element('strong',copy(r.kind)),element('p',r.name,'shop-muted'));
  if(r.date)card.append(element('small',dateFormat(r.date),'shop-muted'));
  const actions=element('div',undefined,'shop-actions');
  const mark=()=>api('shop-notification-read',{workspace,ids:[r.id]},true);
  if(!r.read)actions.append(button('notif_notificationRead',async()=>{await mark();await notificationPage();}));
  actions.append(button('notif_notificationOpen',async()=>{if(!r.read)await mark();dialog.close();await navigate(r.route);if(r.kind.startsWith('trial_')){if(workspace==='owner')await (await import('./view-owner.js')).trialAdmin();else if(workspace==='customer')await (await import('./view-orders.js')).trialCenter();}},true));card.append(actions);panel.append(card);
 }
}
