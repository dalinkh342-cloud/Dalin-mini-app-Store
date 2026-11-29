import {createHash} from 'node:crypto';
const DAY=86400000, LIMIT=100;
const ok=body=>({status:200,body}),fail=(error,status=400)=>({status,body:{error}});
export function createNotifications({store,owner,seller,product,now,unanswered}){
 function allowed(user,scope){return ['customer','developer'].includes(scope)||(scope==='owner'&&owner(user))||(scope==='sales'&&seller(user));}
 function collect(user,scope){
  const time=now(),rows=[];
  const add=(kind,r,route,date,extra='',name=r.name||'',priority=0)=>{
   const id=createHash('sha256').update(JSON.stringify([kind,r.id,extra])).digest('hex').slice(0,32);
   rows.push({id,kind,name,date:Number.isFinite(date)?date:0,route,priority});
  };
  if(scope==='customer'){
   for(const r of store.all('shop_trials').filter(r=>r.buyer===user)){
    if(r.status==='active'){if(r.ends<=time)add('trial_expired',r,'profile',r.ends,r.ends,undefined,2);else if(r.ends-time<=2*DAY)add('trial_due',r,'profile',r.ends,r.ends,undefined,2);else add('trial_active',r,'profile',r.starts,r.starts);}
    if(r.status==='rejected')add('trial_rejected',r,'profile',r.updated,r.status);
   }
   for(const r of store.all('shop_orders').filter(r=>r.buyer===user)){
    if(['paid','delivered','refunded','refund_failed','refund_pending','review'].includes(r.status))add('order_'+r.status,r,'orders',r.updated||r.created,r.status);
    if(r.status==='delivered'&&Number.isFinite(r.subscriptionEnds)){
     const end=r.subscriptionEnds;
     if(end<time)add('subscription_expired',r,'myApps',end,end,undefined,2);
     else if(end-time<=7*DAY)add('subscription_due',r,'myApps',end,end,undefined,2);
    }
   }
   for(const r of store.all('shop_reviews').filter(r=>r.user===user&&['approved','hidden'].includes(r.state)))add('review_'+r.state,r,'profile',r.moderatedAt||r.updated,r.revision,product(r.product)?.name||'');
  }
  if(scope==='owner'){
   for(const r of store.all('shop_trials').filter(r=>r.status==='pending'))add('trial_pending',r,'owner',r.created,r.status,undefined,2);
   for(const r of store.all('shop_orders').filter(r=>r.paymentMode!=='sandbox'&&['paid','review','refund_failed'].includes(r.status)))add('owner_'+r.status,r,'orders',r.updated||r.created,r.status,undefined,2);
   for(const r of store.all('shop_reviews').filter(r=>r.state==='pending'))add('review_pending',r,'owner',r.updated,r.revision,product(r.product)?.name||'',1);
   for(const r of store.all('shop_developers').filter(r=>r.state==='pending'))add('developer_pending',r,'owner',r.updated,r.revision,undefined,1);
   for(const r of store.all('shop_submissions').filter(r=>r.state==='pending'))add('submission_pending',r,'owner',r.updated,r.revision,undefined,1);
   for(const r of store.all('shop_payouts').filter(r=>r.state==='requested'))add('payout_requested',r,'owner',r.created,r.state,r.developerName,1);
  }
  if(scope==='developer'){
   const dev=store.get('shop_developers',user);
   if(dev&&['approved','rejected','pending'].includes(dev.state))add('developer_'+dev.state,dev,'developer',dev.updated,dev.revision);
   for(const r of store.all('shop_submissions').filter(r=>r.developerId===user&&['pending','approved','rejected'].includes(r.state)))add('submission_'+r.state,r,'developer',r.updated,r.revision);
   for(const r of store.all('shop_payouts').filter(r=>r.developerId===user))add('payout_'+r.state,r,'developer',r.resolvedAt||r.created,r.state,r.developerName);
  }
  if(scope==='sales'||scope==='owner'){
   const ids=unanswered(store);
   for(const r of store.all('shop_threads').filter(r=>ids.has(r.id)))add('message_pending',r,'messages',r.updated,r.updated,product(r.product)?.name||'',1);
  }
  const unique=[...new Map(rows.map(r=>[r.id,r])).values()];
  return unique.sort((a,b)=>b.priority-a.priority||b.date-a.date||a.id.localeCompare(b.id));
 }
 function read(user,scope){
  if(!allowed(user,scope))return fail('forbidden',403);
  const prefs=store.get('shop_notification_state',user+':'+scope)||{};
  const all=collect(user,scope).filter(r=>prefs.reminders!==false||(!r.kind.startsWith('subscription_')&&!['trial_due','trial_expired'].includes(r.kind)));
  const seen=new Set(prefs.seen||[]);
  const items=all.slice(0,LIMIT).map(r=>({...r,read:seen.has(r.id)}));
  return ok({items,unread:items.filter(r=>!r.read).length,truncated:all.length>LIMIT,reminders:prefs.reminders!==false});
 }
 function write(user,body){
  const scope=body.workspace;
  if(!allowed(user,scope))return fail('forbidden',403);
  const id=user+':'+scope,old=store.get('shop_notification_state',id)||{id,seen:[],reminders:true};
  const current=read(user,scope).body;
  if(body.action==='shop-notification-settings'){
   if(scope!=='customer'||typeof body.reminders!=='boolean')return fail('notification_invalid');
   store.save('shop_notification_state',{...old,reminders:body.reminders},now());
  }else{
   if(!Array.isArray(body.ids)||body.ids.length<1||body.ids.length>LIMIT||body.ids.some(x=>typeof x!=='string'||!current.items.some(r=>r.id===x)))return fail('notification_invalid');
   const active=new Set(collect(user,scope).map(r=>r.id));
   const seen=[...new Set([...(old.seen||[]).filter(x=>active.has(x)),...body.ids])].slice(-500);
   store.save('shop_notification_state',{...old,seen},now());
  }
  return read(user,scope);
 }
 return {read,write};
}
