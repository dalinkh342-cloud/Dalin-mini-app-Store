import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createBot } from '../src/bot.js';
import { openStore } from '../src/store.js';
import { runJob } from '../src/runtime.js';
import { payway, runKhqrJob } from '../src/khqr.js';

function setup(t) {
  let time = Date.parse('2026-04-01T04:00:00Z');
  const now = () => time;
  const move = value => { time += value; };
  const store = openStore(':memory:');
  t.after(() => store.close());
  const config = { owners: new Set(['1']), sellers: new Set(['2']), salesChat: '-10',
    promotionsChat: '@DalinStoreTest', botUsername: 'DalinStoreTestBot', botId: 9, stars: true,
    starsAmount: 500, catalogOrigin: 'https://sales.example.com', trialDays: 14 };
  const bot = createBot(store, config, now);
  const shop = bot.shop;
  const call = (user, action, fields = {}) => shop.api(user, { action, requestId: randomUUID(), ...fields });
  return { store, config, bot, shop, call, now, move };
}

test('owner edits durable shared catalog and hidden products keep existing sales conversations', t => {
  const { store, shop, call } = setup(t);
  const product = { id: 'workday', name: 'Workday', km: 'កម្មវិធី', en: 'Work app',
    trialUrl: '', imageUrl: '', stars: 600, cents: 1200, status: 'live' };
  assert.equal(call('3', 'shop-product-save', product).status, 403);
  assert.equal(call('1', 'shop-product-save', product).status, 200);
  assert.equal(call('3', 'shop-session').body.products.length, 5);
  const thread = call('3', 'shop-open-thread', { product: product.id, text: 'Can I get a demo?' }).body;
  const current = shop.product(product.id);
  const hide = { ...current, editing: true, status: 'hidden' };
  assert.equal(call('1', 'shop-product-save', hide).status, 200);
  assert.equal(call('1', 'shop-product-save', hide).status, 409);
  assert.equal(call('3', 'shop-session').body.products.length, 4);
  assert.equal(call('3', 'shop-buy', { product: product.id, company: 'Acme' }).status, 409);
  assert.equal(call('4', 'shop-thread', { id: thread.id }).status, 404);
  const message = { id: thread.id, text: 'Yes, please let me know your availability.', requestId: randomUUID() };
  assert.equal(call('2', 'shop-message', message).status, 200);
  assert.equal(call('2', 'shop-message', message).status, 200);
  assert.equal(call('3', 'shop-thread', { id: thread.id }).body.messages.length, 2);
  assert.equal(store.get('shop_products', product.id).status, 'hidden');
});

test('published promo sets checkout price exactly once and stale promo invoices expire', async t => {
  const { store, config, shop, bot, call, now, move } = setup(t);
  assert.equal(call('1', 'shop-product-save', { ...shop.product('fleetday'), imageUrl: '',
    editing: true, stars: 600 }).status, 200);
  const promo = call('1', 'shop-promo-save', { product: 'fleetday', stars: 480, date: '2026-04-01' }).body;
  assert.equal(shop.starsQuote('fleetday').amount, 600);
  assert.equal(call('1', 'shop-promo-publish', { id: promo.id }).status, 200);
  assert.equal(call('1', 'shop-promo-publish', { id: promo.id }).status, 200);
  const sent = [];
  const telegram = async (method, data) => {
    if (method === 'getChat') return { type: 'channel' };
    sent.push({ method, data });
    return { message_id: 501 };
  };
  assert.equal(await runJob({ store, shop, bot, config, telegram, now }, 'shop-promo'), true);
  assert.equal(await runJob({ store, shop, bot, config, telegram, now }, 'shop-promo'), false);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].data.chat_id, config.promotionsChat);
  assert.match(sent[0].data.reply_markup.inline_keyboard[0][0].url, /start=promo_/);
  assert.equal(shop.starsQuote('fleetday').amount, 480);
  const orderId = call('3', 'shop-buy', { product: 'fleetday', company: 'Acme' }).body.id;
  const order = store.get('shop_orders', orderId);
  const query = { id: 'pc-1', from: { id: 3 }, invoice_payload: order.payload, currency: 'XTR', total_amount: 480 };
  assert.equal(bot.precheckout({ ...query, from: { id: 4 } }).ok, false);
  assert.equal(bot.precheckout(query).ok, true);
  const staleId = call('4', 'shop-buy', { product: 'fleetday', company: 'Another' }).body.id;
  const stale = store.get('shop_orders', staleId);
  move(24 * 60 * 60_000);
  assert.equal(shop.starsQuote('fleetday').amount, 600);
  assert.equal(bot.precheckout({ ...query, id: 'pc-2', from: { id: 4 }, invoice_payload: stale.payload }).ok, false);
  const payment = { invoice_payload: order.payload, currency: 'XTR', total_amount: 480, telegram_payment_charge_id: 'charge-1' };
  shop.recordPayment('3', payment);
  shop.recordPayment('3', payment);
  assert.equal(store.get('shop_orders', orderId).status, 'paid');
  assert.equal(call('4', 'shop-orders').body.some(row => row.id === orderId), false);
  assert.equal(call('2', 'shop-fulfill', { id: orderId }).status, 403);
  assert.equal(call('1', 'shop-fulfill', { id: orderId }).body.status, 'delivered');
});

test('PayWay verification checks reference, amount, currency and approval before fulfillment', async t => {
  const { store, shop, config, now } = setup(t);
  const order = store.save('shop_orders', { id: 'DS-0101', method: 'khqr', currency: 'USD', tranId: 'order-123',
    status: 'pending', amount: 1200, name: 'FleetDay', company: 'Acme', contact: 'acme@example.com', expires: now() + 60_000 }, now());
  let bank = { status: { code: '00', tran_id: order.tranId }, data: {
    payment_status: 'APPROVED', payment_status_code: 0, payment_currency: 'USD', payment_amount: 13, original_amount: 12 } };
  const provider = payway({ mode: 'sandbox', merchantId: 'test', apiKey: 'test' }, async (url, options) => {
    assert.match(url, /checkout-sandbox\.payway\.com\.kh.+check-transaction-2$/);
    const body = JSON.parse(options.body);
    assert.equal(body.tran_id, order.tranId);
    return { ok: true, json: async () => bank };
  }, now);
  assert.equal(await provider.verify(order), 'review');
  bank = { ...bank, data: { ...bank.data, payment_amount: 12 } };
  assert.equal(await provider.verify(order), 'paid');
  store.queue('shop-qr', 'shop-qr:' + order.id, { id: order.id }, now());
  await runKhqrJob({ store, config, shop, provider, now }, store.due('shop-qr', now()));
  assert.equal(store.get('shop_orders', order.id).status, 'paid');
  assert.equal(store.hasJob('shop-paid-sales:' + order.id), true);
});

test('marketplace category defaults, validation and persisted owner edits', t => {
  const { call, shop } = setup(t);
  const session = () => call('3', 'shop-session').body.products;
  assert.equal(session().find(p => p.id === 'staffday').category, 'hr');
  assert.equal(session().find(p => p.id === 'inventra').category, 'inventory');
  const input = { id:'learnapp', name:'LearnApp', km:'កម្មវិធី', en:'Learning app', trialUrl:'', imageUrl:'', stars:null, cents:null, status:'live', category:'education' };
  assert.equal(call('3','shop-product-save',input).status,403);
  assert.equal(call('1','shop-product-save',{...input, category:'invalid'}).status,400);
  assert.equal(call('1','shop-product-save',input).status,200);
  assert.equal(session().find(p => p.id === 'learnapp').category,'education');
  const { category, ...old } = shop.product('learnapp');
  assert.equal(call('1','shop-product-save',{...old, editing:true, name:'Learn App'}).status,200);
  assert.equal(session().find(p => p.id === 'learnapp').category,'education');
});

test('my apps exposes only own confirmed purchases and owner-recorded dates', t => {
  const { store, call, now, move } = setup(t);
  const save = (id, buyer, status) => store.save('shop_orders', {id, buyer, status, product:'fleetday', name:'FleetDay', company:'Acme', method:'stars', amount:500, created:now(), updated:now()}, now());
  save('DS-1001','3','delivered'); save('DS-1002','3','paid'); save('DS-1003','3','pending'); save('DS-1004','4','delivered'); save('DS-1005','3','refunded');
  const own = () => call('3','shop-my-apps').body;
  assert.deepEqual(own().map(x=>x.id).sort(), ['DS-1001','DS-1002']);
  assert.equal(call('1','shop-my-apps').body.length,0);
  assert.equal(own().find(x=>x.id==='DS-1001').status,'date_unknown');
  assert.equal(call('3','shop-subscription-date',{id:'DS-1001',date:'2026-04-30'}).status,403);
  assert.equal(call('1','shop-subscription-date',{id:'DS-1002',date:'2026-04-30'}).status,409);
  assert.equal(call('1','shop-subscription-date',{id:'DS-1001',date:'2026-02-31'}).status,400);
  assert.equal(call('1','shop-subscription-date',{id:'DS-1001',date:'2026-04-30'}).status,200);
  assert.equal(own().find(x=>x.id==='DS-1001').status,'subscription_current');
  move(31*86400000);
  assert.equal(own().find(x=>x.id==='DS-1001').status,'subscription_expired');
  assert.equal(own().find(x=>x.id==='DS-1001').appUrl,null);
  assert.equal(own().find(x=>x.id==='DS-1002').status,'paid');
});

test('platform links are owner-managed, validated and never expose legacy trial links', t => {
  const {call,shop}=setup(t);
  const input={id:'platformapp',name:'Platform App',km:'កម្មវិធី',en:'App',trialUrl:'https://example.com/private-invite',imageUrl:'',stars:null,cents:null,status:'live',telegramUrl:'https://t.me/ExampleBot/demo',androidUrl:'https://play.google.com/store/apps/details?id=com.example.app',webUrl:'https://example.com/app'};
  assert.equal(call('3','shop-product-save',input).status,403);
  for(const bad of [{telegramUrl:'https://t.me.evil.example/ExampleBot'},{androidUrl:'https://example.com/store/apps/details?id=com.example.app'},{webUrl:'javascript:alert(1)'},{webUrl:'https://user:password@example.com'},{webUrl:null}]){
    assert.equal(call('1','shop-product-save',{...input,...bad}).status,400);
  }
  assert.equal(call('1','shop-product-save',input).status,200);
  const listing=()=>call('3','shop-session').body.products.find(p=>p.id===input.id);
  assert.equal(listing().telegramUrl,input.telegramUrl);
  assert.equal(listing().androidUrl,input.androidUrl);
  assert.equal(listing().webUrl,input.webUrl);
  assert.equal(listing().trialUrl,undefined);
  const {telegramUrl,androidUrl,webUrl,...old}=shop.product(input.id);
  assert.equal(call('1','shop-product-save',{...old,editing:true,name:'Updated App'}).status,200);
  assert.equal(listing().androidUrl,input.androidUrl);
  assert.equal(call('1','shop-product-save',{...shop.product(input.id),editing:true,androidUrl:''}).status,200);
  assert.equal(listing().androidUrl,'');
  assert.equal(listing().webUrl,input.webUrl);
});

test('customer profiles and moderated verified reviews isolate personal data',t=>{
  const {store,call,now,shop}=setup(t);
  const order={id:'DS-2101',buyer:'3',status:'delivered',product:'fleetday',name:'FleetDay',company:'Acme',method:'stars',amount:500,created:now(),updated:now()};
  store.save('shop_orders',order,now());
  const profile=shop.api('3',{action:'shop-profile'},{first_name:'Demo',last_name:'User'}).body;
  assert.equal(profile.name,'Demo User');assert.equal(profile.apps,1);assert.equal(call('4','shop-profile').body.orders,0);
  const input={product:'fleetday',rating:4,comment:'Helpful',revision:0};
  assert.equal(call('4','shop-review-save',input).status,403);
  assert.equal(call('3','shop-review-save',{...input,rating:6}).status,400);
  assert.equal(call('3','shop-review-save',input).status,200);
  assert.equal(call('3','shop-review-save',input).status,409);
  assert.equal(call('4','shop-reviews',{product:'fleetday'}).body.count,0);
  assert.equal(call('4','shop-review-admin').status,403);
  const r=call('1','shop-review-admin').body[0];
  assert.equal(call('3','shop-review-moderate',{id:r.id,state:'approved',revision:r.revision}).status,403);
  assert.equal(call('1','shop-review-moderate',{id:r.id,state:'approved',revision:r.revision}).status,200);
  const publicView=call('4','shop-reviews',{product:'fleetday'}).body;
  assert.equal(publicView.average,4);assert.equal(publicView.count,1);
  assert.deepEqual(Object.keys(publicView.reviews[0]).sort(),['comment','rating','updated']);
  const own=call('3','shop-reviews',{product:'fleetday'}).body.own;
  assert.equal(call('3','shop-review-save',{...input,rating:5,revision:own.revision}).status,200);
  assert.equal(call('4','shop-reviews',{product:'fleetday'}).body.count,0);
  const edited=call('1','shop-review-admin').body[0];
  assert.equal(call('1','shop-review-moderate',{id:edited.id,state:'approved',revision:edited.revision}).status,200);
  store.save('shop_orders',{...order,status:'refunded'},now());
  assert.equal(call('4','shop-reviews',{product:'fleetday'}).body.count,0);
});

test('developer submissions require approval and cannot enable checkout',t=>{
 const {call,shop}=setup(t);
 const registration={name:'Demo Developer',accepted:true};
 assert.equal(call('3','shop-developer-register',registration).status,200);
 const info=call('3','shop-developer').body.profile;
 const app={name:'Demo App',km:'កម្មវិធី',en:'Demo',category:'tools',telegramUrl:'https://t.me/ExampleBot/demo',androidUrl:'',webUrl:'',imageUrl:'',demoUrl:'',screenshots:[],proposedStars:300,state:'pending'};
 assert.equal(call('3','shop-submission-save',app).status,403);
 assert.equal(call('3','shop-developer-moderate',{id:'3',state:'approved',revision:info.revision}).status,403);
 assert.equal(call('1','shop-developer-moderate',{id:'3',state:'approved',revision:info.revision}).status,200);
 assert.equal(call('3','shop-submission-save',app).status,400);
 const submitted=call('3','shop-submission-save',{...app,category:'utilities'}).body;
 assert.equal(submitted.state,'pending');
 assert.equal(call('4','shop-developer').body.submissions.length,0);
 assert.equal(call('4','shop-developer-admin').status,403);
 assert.equal(call('4','shop-submission-save',{...app,id:submitted.id,category:'utilities'}).status,403);
 assert.equal(shop.product(submitted.id),undefined);
 assert.equal(call('3','shop-submission-moderate',{id:submitted.id,state:'approved',revision:submitted.revision}).status,403);
 assert.equal(call('1','shop-submission-moderate',{id:submitted.id,state:'approved',revision:submitted.revision}).status,200);
 const listing=call('4','shop-session').body.products.find(p=>p.id===submitted.id);
 assert.equal(listing.developerName,'Demo Developer');assert.equal(listing.developerId,undefined);assert.equal(listing.stars,null);
 assert.equal(call('4','shop-buy',{product:submitted.id,company:'Acme'}).status,409);
 assert.equal(call('1','shop-product-save',{...shop.product(submitted.id),editing:true,stars:300}).status,409);
 assert.equal(call('1','shop-product-save',{...shop.product(submitted.id),editing:true,status:'hidden'}).status,200);
 assert.equal(shop.product(submitted.id).developerId,'3');
});

test('manual USD settlements reserve payouts, reject duplicates, and isolate developer data',t=>{
 const {call,store,now}=setup(t);
 store.save('shop_developers',{id:'3',name:'Dev A',state:'approved'},now());
 store.save('shop_developers',{id:'4',name:'Dev B',state:'approved'},now());
 store.save('shop_products',{id:'ext-finance',name:'Demo',developerId:'3',developerName:'Dev A',status:'live',stars:null,cents:null},now());
 const sale={product:'ext-finance',gross:10001,bps:1500,reference:'BANK-001',confirmed:true};
 assert.equal(call('3','shop-finance-record',sale).status,403);
 assert.equal(call('1','shop-finance-record',{...sale,confirmed:false}).status,400);
 const row=call('1','shop-finance-record',sale).body;
 assert.equal(call('1','shop-finance-record',{...sale,reference:'bank-001'}).status,409);
 const own=()=>call('3','shop-finance').body;
 assert.deepEqual(own().totals,{gross:10001,commission:1500,earnings:8501,pending:0,paid:0,available:8501});
 assert.equal(call('4','shop-finance').body.sales.length,0);
 assert.equal(call('3','shop-finance-admin').status,403);
 assert.equal(call('3','shop-payout-request',{amount:8502}).status,409);
 const payout=call('3','shop-payout-request',{amount:5000}).body;
 assert.equal(own().totals.available,3501);
 assert.equal(call('3','shop-payout-request',{amount:3502}).status,409);
 assert.equal(call('1','shop-finance-void',{id:row.id,reason:'correction'}).status,409);
 assert.equal(call('3','shop-payout-resolve',{id:payout.id,state:'paid',reference:'P-001',confirmed:true}).status,403);
 assert.equal(call('1','shop-payout-resolve',{id:payout.id,state:'paid',reference:'P-001'}).status,400);
 assert.equal(call('1','shop-payout-resolve',{id:payout.id,state:'paid',reference:'P-001',confirmed:true}).status,200);
 assert.equal(call('1','shop-payout-resolve',{id:payout.id,state:'paid',reference:'P-002',confirmed:true}).status,409);
 assert.equal(own().totals.paid,5000);
 const p2=call('3','shop-payout-request',{amount:3501}).body;
 assert.equal(call('1','shop-payout-resolve',{id:p2.id,state:'rejected'}).status,200);
 assert.equal(own().totals.available,3501);
 assert.equal(call('1','shop-finance-admin').body.audit.length,5);
 assert.equal(call('4','shop-buy',{product:'ext-finance',company:'Acme'}).status,409);
});

test('owner customer scope does not mix customer orders or threads with staff records',t=>{
 const {call,store,now}=setup(t);
 store.save('shop_orders',{id:'DS-9991',buyer:'3',status:'paid',name:'FleetDay',product:'fleetday',created:now(),amount:500,method:'stars'},now());
 store.save('shop_orders',{id:'DS-9992',buyer:'1',status:'paid',name:'FleetDay',product:'fleetday',created:now(),amount:500,method:'stars'},now());
 const own=call('1','shop-orders',{scope:'own'}).body;
 assert.deepEqual(own.map(r=>r.id),['DS-9992']);
 assert.equal(call('1','shop-orders',{scope:'staff'}).body.length,2);
 assert.equal(call('4','shop-orders',{scope:'staff'}).body.length,0);
 const thread=call('3','shop-open-thread',{product:'fleetday',text:'hello'}).body;
 assert.equal(call('1','shop-threads',{scope:'own'}).body.length,0);
 assert.equal(call('1','shop-thread',{id:thread.id,scope:'own'}).status,404);
 assert.equal(call('1','shop-message',{id:thread.id,text:'hello',scope:'own'}).status,404);
 assert.equal(call('1','shop-thread',{id:thread.id,scope:'staff'}).status,200);
 assert.equal(call('4','shop-thread',{id:thread.id,scope:'staff'}).status,404);
 assert.equal(call('1','shop-close-thread',{id:thread.id,scope:'own'}).status,403);
});

test('owner presentation metadata stays separate from private trial links and preserves release history',t=>{
 const {call,shop,move}=setup(t);
 const app={id:'brandapp',name:'Brand App',km:'កម្មវិធី',en:'App',trialUrl:'https://example.com/private',imageUrl:'',stars:500,cents:null,status:'live'};
 const presentation={coverUrl:'https://example.com/cover.jpg',screenshots:['https://example.com/screen.png'],demoUrl:'https://example.com/demo.mp4',featured:true,version:'1.0',notesKm:'ថ្មី',notesEn:'First release'};
 assert.equal(call('3','shop-product-save',{...app,presentation}).status,403);
 assert.equal(call('1','shop-product-save',{...app,presentation:{...presentation,coverUrl:'javascript:alert(1)'}}).status,400);
 assert.equal(call('1','shop-product-save',{...app,presentation:{...presentation,screenshots:Array(6).fill('https://example.com/s.png')}}).status,400);
 assert.equal(call('1','shop-product-save',{...app,presentation}).status,200);
 const listing=()=>call('3','shop-session').body.products.find(p=>p.id===app.id);
 assert.equal(listing().featured,true);assert.equal(listing().coverUrl,presentation.coverUrl);
 assert.equal(listing().trialUrl,undefined);assert.equal(listing().shareUrl,'https://t.me/DalinStoreTestBot?start=brandapp_share');
 assert.equal(listing().releases.length,1);
 move(1000);
 assert.equal(call('1','shop-product-save',{...shop.product(app.id),editing:true,presentation:{...presentation,version:'1.1',notesEn:'Update'}}).status,200);
 assert.deepEqual(listing().releases.map(r=>r.version),['1.1','1.0']);
 assert.equal(call('1','shop-product-save',{...shop.product(app.id),editing:true,presentation:{...presentation,version:'1.0'}}).status,400);
 const {presentation:ignored,...old}=shop.product(app.id);
 assert.equal(call('1','shop-product-save',{...old,editing:true,name:'Brand App New'}).status,200);
 assert.equal(listing().releases.length,2);
 assert.equal(listing().stars,500);
});

test('notification snapshots isolate workspaces, persist reads and derive subscription reminders',t=>{
 const {store,call,now,move}=setup(t);
 const save=(kind,row)=>store.save(kind,row,now());
 save('shop_orders',{id:'DS-9901',buyer:'3',product:'fleetday',name:'FleetDay',status:'paid',created:now(),updated:now()});
 save('shop_orders',{id:'DS-9902',buyer:'4',product:'staffday',name:'StaffDay',status:'delivered',subscriptionEnds:now()+6*86400000,created:now(),updated:now()});
 const read=(u,workspace)=>call(u,'shop-notifications',{workspace});
 assert.equal(read('3','owner').status,403);
 assert.equal(read('3','sales').status,403);
 assert.equal(read('3','customer').body.items.length,1);
 assert.equal(read('1','owner').body.items[0].kind,'owner_paid');
 assert.equal(read('1','customer').body.items.length,0);
 const other=read('4','customer').body.items.find(r=>r.kind==='subscription_due');
 assert.ok(other);
 assert.equal(call('3','shop-notification-read',{workspace:'customer',ids:[other.id]}).status,400);
 const own=read('3','customer').body.items[0];
 assert.equal(call('3','shop-notification-read',{workspace:'customer',ids:[own.id]}).body.unread,0);
 assert.equal(read('3','customer').body.items[0].read,true);
 assert.equal(call('4','shop-notification-settings',{workspace:'customer',reminders:false}).body.items.some(r=>r.kind==='subscription_due'),false);
 call('4','shop-notification-settings',{workspace:'customer',reminders:true});
 move(7*86400000);
 assert.ok(read('4','customer').body.items.some(r=>r.kind==='subscription_expired'&&!r.read));
 save('shop_developers',{id:'3',name:'Example',state:'pending',updated:now(),revision:1});
 assert.ok(read('1','owner').body.items.some(r=>r.kind==='developer_pending'));
 assert.equal(read('4','developer').body.items.length,0);
 assert.equal(read('3','developer').body.items[0].kind,'developer_pending');
});

test('monthly reports use Cambodia boundaries, separate currency and restrict developer scope',t=>{
 const {store,call,now}=setup(t);
 const save=(kind,row)=>store.save(kind,row,now());
 const at=Date.parse('2026-03-31T17:00:00Z');
 save('shop_orders',{id:'DS-9801',product:'fleetday',name:'FleetDay',buyer:'3',method:'stars',currency:'XTR',status:'delivered',paidAt:at,amount:500});
 save('shop_orders',{id:'DS-9802',product:'fleetday',name:'FleetDay',method:'khqr',currency:'USD',status:'paid',paidAt:at,amount:1200});
 save('shop_orders',{id:'DS-9803',product:'fleetday',name:'FleetDay',buyer:'4',method:'stars',currency:'XTR',status:'refunded',paidAt:at,amount:300});
 save('shop_orders',{id:'DS-9804',product:'fleetday',name:'FleetDay',buyer:'3',method:'stars',currency:'XTR',status:'paid',paidAt:at-1,amount:100});
 save('shop_developers',{id:'3',name:'A',state:'approved'});
 save('shop_settlements',{id:'s1',developerId:'3',product:'fleetday',gross:1000,commission:150,earnings:850,state:'recorded',created:at});
 save('shop_settlements',{id:'s2',developerId:'4',product:'fleetday',gross:2000,commission:300,earnings:1700,state:'recorded',created:at});
 const owner=call('1','shop-report',{workspace:'owner',month:'2026-04'}).body;
 assert.equal(owner.totals.orders,2);assert.equal(owner.totals.stars,500);assert.equal(owner.totals.khqrCents,1200);assert.equal(owner.totals.refundedStars,300);assert.equal(owner.totals.newBuyers,0);assert.equal(owner.daily[0].orders,2);
 assert.equal(owner.totals.earnings,2550);
 assert.equal(call('3','shop-report',{workspace:'owner',month:'2026-04'}).status,403);
 const dev=call('3','shop-report',{workspace:'developer',month:'2026-04'}).body;
 assert.equal(dev.totals.earnings,850);assert.equal(dev.totals.stars,0);assert.equal(dev.marketing,null);
 assert.equal(call('4','shop-report',{workspace:'developer',month:'2026-04'}).status,403);
 assert.equal(call('1','shop-report',{workspace:'owner',month:'2026-05'}).status,400);
});

test('owner monitoring returns aggregate health without private payloads or retry side effects',t=>{
 const {store,config,call,now}=setup(t);
 config.monitor={lastPollAt:now()-1000,pollFailures:0};
 store.queue('telegram','private-job',{secret:'private-data'},now());
 const job=store.due('telegram',now());store.finish(job,'failed',now(),'private-error');
 store.queue('notion','next-job',{secret:'private-data'},now());
 assert.equal(call('3','shop-system-health').status,403);
 assert.equal(call('2','shop-system-health').status,403);
 const res=call('1','shop-system-health');
 assert.equal(res.status,200);assert.equal(res.body.database.status,'reachable');assert.equal(res.body.bot.status,'recent');
 assert.equal(res.body.totals.failed,1);assert.equal(res.body.totals.due,1);assert.equal(res.body.backup,'unverified');
 assert.ok(!JSON.stringify(res).includes('private-'));assert.equal(store.failed(),1);
 config.monitor.pollFailures=1;assert.equal(call('1','shop-system-health').body.bot.status,'poll_error');
});

test('saved marketing destinations are private, durable, typed and do not publish',t=>{
 const {call,store}=setup(t);
 const a={kind:'channel',name:'Public channel',link:'https://t.me/DalinNews'};
 assert.equal(call('3','shop-destination-save',a).status,403);
 assert.equal(call('2','shop-saved-destinations').status,403);
 assert.equal(call('1','shop-destination-save',{...a,link:'https://t.me/+private'}).status,400);
 const row=call('1','shop-destination-save',a).body;
 assert.equal(row.link,a.link);
 assert.equal(call('1','shop-destination-save',{...a,name:'Updated'}).status,200);
 assert.equal(call('1','shop-saved-destinations').body.length,1);
 assert.equal(call('1','shop-destination-save',{kind:'group',name:'Internal',link:'-10'}).status,400);
 assert.equal(call('1','shop-destination-save',{kind:'group',name:'Marketing',link:'-100123'}).status,200);
 assert.equal(call('1','shop-saved-destinations').body.length,2);
 assert.equal(store.all('shop_updates').length,0);
 assert.equal(call('3','shop-destination-remove',{id:row.id}).status,403);
 assert.equal(call('1','shop-destination-remove',{id:row.id}).status,200);
 assert.equal(call('1','shop-saved-destinations').body.length,1);
});

test('manual trial is opt-in, owner-confirmed, duplicate protected and expires without granting a link',t=>{const {call,move}=setup(t);const p={id:'workday',name:'Workday',km:'កម្មវិធី',en:'Work app',trialUrl:'https://example.com/private',imageUrl:'',stars:500,cents:null,status:'live',manualTrialDays:14};assert.equal(call('1','shop-product-save',p).status,200);const request=call('3','shop-trial-request',{product:'workday',company:'Acme'});assert.equal(request.status,200);assert.equal(call('4','shop-trial-request',{product:'workday',company:' acme '}).status,409);assert.equal(call('3','shop-trial-request',{product:'workday',company:'Other'}).status,409);assert.equal(call('4','shop-trials').body.length,0);assert.equal(call('3','shop-trials',{scope:'staff'}).status,403);assert.equal(call('3','shop-trial-resolve',{id:request.body.id,status:'active',confirmed:true}).status,403);assert.equal(call('1','shop-trial-resolve',{id:request.body.id,status:'active',confirmed:true}).status,200);assert.equal(call('3','shop-trials').body[0].status,'active');assert.ok(!JSON.stringify(call('3','shop-trials').body).includes('example.com/private'));move(15*86400000);assert.equal(call('3','shop-trials').body[0].status,'expired');});

test('payment guard normalizes company, blocks concurrent checkout and separates sandbox revenue',t=>{const {store,shop,bot,call,now}=setup(t);assert.equal(call('1','shop-product-save',{...shop.product('fleetday'),editing:true,imageUrl:'',stars:500}).status,200);const first=call('3','shop-buy',{product:'fleetday',company:'Acme Team'}).body.id;assert.equal(call('3','shop-buy',{product:'fleetday',company:' ACME  TEAM '}).body.id,first);const order=store.get('shop_orders',first);const second=store.save('shop_orders',{...order,id:'DS-9999',payload:'ds:second'},now());const query={id:'check-1',from:{id:3},invoice_payload:order.payload,currency:'XTR',total_amount:500};assert.equal(bot.precheckout(query).ok,true);assert.equal(bot.precheckout({...query,id:'check-2',invoice_payload:second.payload}).ok,false);store.save('shop_orders',{id:'DS-9998',product:'fleetday',name:'FleetDay',company:'Sandbox',method:'khqr',currency:'USD',paymentMode:'sandbox',amount:1200,status:'paid',paidAt:now(),created:now()},now());assert.equal(call('1','shop-fulfill',{id:'DS-9998'}).status,409);assert.equal(call('1','shop-report',{workspace:'owner',month:'2026-04'}).body.totals.khqrCents,0);});
