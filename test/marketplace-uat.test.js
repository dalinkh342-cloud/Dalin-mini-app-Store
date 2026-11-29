import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {openStore} from '../src/store.js';
import {createBot} from '../src/bot.js';
function setup(t){
 const store=openStore(':memory:');t.after(()=>store.close());
 let time=Date.parse('2026-11-01T04:00:00Z');
 const config={owners:new Set(['1']),sellers:new Set(['2']),salesChat:'-10',botUsername:'DalinTestBot',stars:true,trialDays:14,catalogOrigin:'https://example.com'};
 const bot=createBot(store,config,()=>time),shop=bot.shop;
 const call=(u,action,fields={})=>shop.api(u,{action,requestId:randomUUID(),...fields});
 const ok=(u,a,f)=>{const r=call(u,a,f);assert.equal(r.status,200,a+': '+JSON.stringify(r.body));return r.body;};
 return {store,bot,shop,call,ok,advance:n=>time+=n};
}
test('UAT customer purchase, manual activation, review, expiry and recorded refund',t=>{
 const {store,bot,shop,call,ok,advance}=setup(t);
 ok('1','shop-product-save',{...shop.product('fleetday'),editing:true,imageUrl:'',trialUrl:'https://example.com/private-access',stars:500});
 const listing=ok('3','shop-session').products.find(p=>p.id==='fleetday');
 assert.equal(listing.trialUrl,undefined);
 const id=ok('3','shop-buy',{product:'fleetday',company:'UAT Company'}).id;
 const order=store.get('shop_orders',id);
 assert.equal(ok('3','shop-my-apps').length,0);
 const query={id:'uat-check',from:{id:3},invoice_payload:order.payload,currency:'XTR',total_amount:500};
 assert.equal(bot.precheckout({...query,total_amount:499}).ok,false);
 assert.equal(bot.precheckout(query).ok,true);
 const payment={invoice_payload:order.payload,currency:'XTR',total_amount:500,telegram_payment_charge_id:'uat-charge'};
 shop.recordPayment('3',payment);shop.recordPayment('3',payment);
 assert.equal(ok('3','shop-my-apps')[0].status,'paid');
 assert.equal(call('2','shop-fulfill',{id}).status,403);
 ok('1','shop-fulfill',{id});ok('1','shop-subscription-date',{id,date:'2026-11-30'});
 assert.equal(ok('3','shop-my-apps')[0].appUrl,'https://example.com/private-access');
 assert.equal(ok('4','shop-my-apps').length,0);
 ok('3','shop-review-save',{product:'fleetday',rating:5,comment:'UAT review',revision:0});
 const review=ok('1','shop-review-admin')[0];
 ok('1','shop-review-moderate',{id:review.id,revision:review.revision,state:'approved'});
 assert.equal(ok('4','shop-reviews',{product:'fleetday'}).count,1);
 advance(31*86400000);
 assert.equal(ok('3','shop-my-apps')[0].status,'subscription_expired');
 assert.equal(ok('3','shop-my-apps')[0].appUrl,null);
 ok('1','shop-refund',{id});
 assert.equal(store.get('shop_orders',id).status,'refund_pending');
 assert.equal(shop.recordRefund('uat-charge','3'),true);
 assert.equal(ok('3','shop-my-apps').length,0);
 assert.equal(ok('4','shop-reviews',{product:'fleetday'}).count,0);
});
test('UAT developer registration, listing approval, settlement and payout',t=>{
 const {call,ok}=setup(t);
 const dev=ok('5','shop-developer-register',{name:'UAT Developer',accepted:true});
 ok('1','shop-developer-moderate',{id:'5',revision:dev.revision,state:'approved'});
 const app=ok('5','shop-submission-save',{name:'UAT App',km:'កម្មវិធី',en:'Test app',category:'utilities',telegramUrl:'https://t.me/ExampleBot/demo',androidUrl:'',webUrl:'',imageUrl:'',demoUrl:'',screenshots:[],proposedStars:300,state:'pending'});
 assert.ok(!ok('3','shop-session').products.some(p=>p.id===app.id));
 ok('1','shop-submission-moderate',{id:app.id,revision:app.revision,state:'approved'});
 assert.ok(ok('3','shop-session').products.some(p=>p.id===app.id));
 assert.equal(call('3','shop-buy',{product:app.id,company:'UAT'}).status,409);
 ok('1','shop-finance-record',{product:app.id,gross:10000,bps:1500,reference:'UAT-SETTLEMENT',confirmed:true});
 const payout=ok('5','shop-payout-request',{amount:5000});
 assert.equal(ok('5','shop-finance').totals.available,3500);
 ok('1','shop-payout-resolve',{id:payout.id,state:'paid',reference:'UAT-PAYOUT',confirmed:true});
 assert.equal(ok('5','shop-finance').totals.paid,5000);
 assert.equal(ok('5','shop-report',{workspace:'developer',month:'2026-11'}).totals.earnings,8500);
 assert.equal(call('3','shop-finance').status,403);
});
test('UAT sales support inbox, reply, privacy and close',t=>{
 const {call,ok}=setup(t);
 const thread=ok('3','shop-open-thread',{product:'fleetday',text:'UAT question'});
 assert.equal(call('4','shop-thread',{id:thread.id}).status,404);
 assert.equal(ok('2','shop-thread',{id:thread.id,scope:'staff'}).messages.length,1);
 ok('2','shop-message',{id:thread.id,text:'UAT reply',scope:'staff'});
 assert.equal(ok('3','shop-thread',{id:thread.id,scope:'own'}).messages.length,2);
 assert.equal(call('3','shop-close-thread',{id:thread.id,scope:'own'}).status,403);
 ok('2','shop-close-thread',{id:thread.id,scope:'staff'});
 assert.equal(call('3','shop-message',{id:thread.id,text:'Closed thread'}).status,409);
});

test('UAT trial notifications, reminder preference and sandbox isolation',t=>{
 const {store,ok,advance}=setup(t);
 ok('1','shop-product-save',{id:'uatapp',name:'UAT App',km:'កម្មវិធី',en:'Synthetic app',status:'live',imageUrl:'',trialUrl:'',stars:300,cents:null,manualTrialDays:3});
 const req=ok('3','shop-trial-request',{product:'uatapp',company:'Synthetic company'});
 assert.ok(ok('1','shop-notifications',{workspace:'owner'}).items.some(r=>r.kind==='trial_pending'));
 ok('1','shop-trial-resolve',{id:req.id,status:'active',confirmed:true});
 assert.ok(ok('3','shop-notifications',{workspace:'customer'}).items.some(r=>r.kind==='trial_active'));
 advance(2*86400000);
 assert.ok(ok('3','shop-notifications',{workspace:'customer'}).items.some(r=>r.kind==='trial_due'));
 ok('3','shop-notification-settings',{workspace:'customer',reminders:false});
 assert.ok(!ok('3','shop-notifications',{workspace:'customer'}).items.some(r=>r.kind==='trial_due'));
 assert.ok(!ok('4','shop-notifications',{workspace:'customer'}).items.some(r=>r.kind.startsWith('trial_')));
 store.save('shop_orders',{id:'DS-7777',name:'Sandbox app',status:'paid',paymentMode:'sandbox'},1);
 assert.ok(!ok('1','shop-notifications',{workspace:'owner'}).items.some(r=>r.name==='Sandbox app'));
});

test('launch readiness is owner-only, evidence required and signoff invalidated by changes',t=>{
 const {call,ok}=setup(t);
 assert.equal(call('3','shop-launch-status').status,403);
 assert.equal(call('2','shop-launch-save',{key:'ios',done:true,note:'test',revision:0}).status,403);
 assert.equal(ok('1','shop-launch-status').completed,0);
 assert.equal(call('1','shop-launch-save',{key:'ios',done:true,note:'',revision:0}).status,400);
 assert.equal(call('1','shop-launch-save',{key:'signoff',done:true,note:'synthetic',revision:0}).status,409);
 let revision=0;
 for(const key of ['ios','android','desktop','provider','backup','entitlement','legal','signoff']){
  const r=ok('1','shop-launch-save',{key,done:true,note:'Synthetic test evidence',revision});revision=r.revision;
 }
 assert.equal(ok('1','shop-launch-status').completed,8);
 assert.equal(call('1','shop-launch-save',{key:'ios',done:false,note:'',revision:0}).status,409);
 assert.equal(ok('1','shop-launch-save',{key:'ios',done:false,note:'',revision}).completed,6);
});
