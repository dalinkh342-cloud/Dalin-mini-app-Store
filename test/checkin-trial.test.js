import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../src/store.js';
import { createBot } from '../src/bot.js';
import { runJob, processUpdate } from '../src/runtime.js';
import { checkinTrialClient } from '../src/clients.js';

function fixture(t) {
  const store = openStore(':memory:');
  t.after(() => store.close());
  let now = Date.now(), sequence = 0;
  const config = { salesChat: '-100', owners: new Set(['90']), sellers: new Set(['91']),
    trialDays: 14, checkinTrialDays:14,checkinTrialApi: {}, checkinUrl: 'https://t.me/CheckinTestBot', botUsername: 'SalesBot' };
  store.save('shop_products',{id:'staffday-checkin',name:'StaffDay Checkin',km:'Attendance',en:'Attendance',status:'live',manualTrialDays:15},now);
  const bot = createBot(store, config, () => now);
  const sent = [];
  const context = { store, bot, config, now: () => now, telegram: async(method, body) => sent.push({method,...body}), logger:{warn(){}} };
  const update = (user, text, data, group = false) => processUpdate(store, bot, {
    update_id: ++sequence,
    [data ? 'callback_query' : 'message']: {
      from: { id: user, first_name: 'Admin' }, text, data,
      ...(data ? { message: { chat: {type:group?'supergroup':'private',id:group?-100:user} } } :
        { chat: {type:group?'supergroup':'private',id:group?-100:user} }),
    },
  }, now);
  const click = (user, data, group) => update(user, '', data, group);
  const message = (user, text) => update(user, text);
  const request = () => {
    message(55, '/start staffday-checkin_ad');
    click(55, 'sc-trial');
    message(55, 'Lotus Checkin');
    click(55, 'sc-confirm:' + store.get('drafts', '55').nonce);
    return store.all('leads')[0];
  };
  return { ...context, sent, click, message, request,
    advance: ms => { now += ms; },
    drain: async () => { while (await runJob(context, 'telegram')) {} },
  };
}

test('StaffDay Checkin request and approval uses confirmed Telegram identity and retries the same provisioning request', async t => {
  const f = fixture(t), lead = f.request();
  f.click(55, 'sc-confirm:' + f.store.get('drafts', '55').nonce);
  assert.equal(f.store.all('leads').length, 1);
  f.click(66, 'sc-self:' + lead.id);
  assert.equal(f.store.get('leads', lead.id).adminId, undefined);
  f.click(55, 'sc-self:' + lead.id);
  assert.equal(f.store.get('leads', lead.id).adminId, '55');
  f.click(90, 'approve-sc:' + lead.id);
  assert.equal(f.store.get('leads', lead.id).checkinRequestId, undefined);
  f.click(91, 'approve-sc:' + lead.id, true);
  assert.equal(f.store.get('leads', lead.id).checkinRequestId, undefined);
  f.click(90, 'approve-sc:' + lead.id, true);
  const requestId = f.store.get('leads', lead.id).checkinRequestId;
  f.click(90, 'approve-sc:' + lead.id, true);
  const attempts = [];
  const result = {requestId,companyCode:'checkin-7',companyId:'7',trialStart:f.now(),trialEnd:f.now()+14*86_400_000};
  const checkinTrial = async body => {
    attempts.push(body);
    if (attempts.length === 1) throw new Error('Lost acknowledgement');
    return result;
  };
  await runJob({...f, checkinTrial}, 'staffday-checkin');
  f.advance(4000);
  await runJob({...f, checkinTrial}, 'staffday-checkin');
  assert.equal(f.store.get('leads', lead.id).stage, 'trial');
  assert.deepEqual(attempts[0], attempts[1]);
  assert.equal(attempts[1].adminId, '55');
  assert.equal(await runJob({...f, checkinTrial}, 'staffday-checkin'), false);
  await f.drain();
  assert.equal(f.sent.filter(s=>s.chat_id==='55'&&s.reply_markup?.inline_keyboard?.[0]?.[0]?.url===f.config.checkinUrl).length, 1);
});

test('StaffDay Checkin invitation binds the first other admin and rejects expired, reused or replaced invitations', t => {
  const f = fixture(t), lead = f.request();
  f.click(55, 'sc-other:' + lead.id);
  const original = f.store.get('leads', lead.id).adminInvite;
  f.click(55, 'sc-other:' + lead.id);
  const token = f.store.get('leads', lead.id).adminInvite;
  f.message(66, '/start scadmin_' + original);
  f.message(55, '/start scadmin_' + token);
  assert.equal(f.store.get('leads', lead.id).adminConfirmed, undefined);
  f.message(66, '/start scadmin_' + token);
  f.message(77, '/start scadmin_' + token);
  assert.equal(f.store.get('leads', lead.id).adminId, '66');
  const other = fixture(t), second = other.request();
  other.click(55, 'sc-other:' + second.id);
  const expired = other.store.get('leads', second.id).adminInvite;
  other.advance(86_400_001);
  other.message(66, '/start scadmin_' + expired);
  assert.equal(other.store.get('leads', second.id).adminConfirmed, undefined);
});

test('StaffDay Checkin client checks provisioning response before granting a successful trial', async () => {
  const requestId = 'a'.repeat(32), payload = {requestId};
  const invalid = checkinTrialClient({origin:'https://example.com',secret:'b'.repeat(64)},
    async () => new Response(JSON.stringify({requestId:'wrong'})));
  await assert.rejects(invalid(payload), /invalid_response/);
  const valid = checkinTrialClient({origin:'https://example.com',secret:'b'.repeat(64)}, async(url, init) => {
    assert.equal(url.pathname, '/internal/sales/checkin-trials');
    assert.equal(init.headers.Authorization, 'Bearer ' + 'b'.repeat(64));
    return new Response(JSON.stringify({requestId,companyCode:'checkin-7',
      companyId:'7',trialStart:1,trialEnd:2}));
  });
  assert.equal((await valid(payload)).requestId, requestId);
});

test('StaffDay Checkin rejected requests do not provision, only owner may reject',async t=>{
 const f=fixture(t),lead=f.request();
 f.click(55,'sc-self:'+lead.id);
 f.click(91,'reject-sc:'+lead.id,true);
 assert.equal(f.store.get('leads',lead.id).stage,'ready');
 f.click(90,'reject-sc:'+lead.id,true);
 assert.equal(f.store.get('leads',lead.id).stage,'closed');
 f.click(90,'approve-sc:'+lead.id,true);
 assert.equal(f.store.get('leads',lead.id).checkinRequestId,undefined);
 assert.equal(await runJob({...f,checkinTrial:async()=>{throw Error('must not provision');}},'staffday-checkin'),false);
 await f.drain();assert.ok(f.sent.some(s=>s.chat_id==='55'&&s.text.includes('Request declined')));
});

test('legacy manual trial remains unchanged and blocks a new automatic trial',t=>{
 const f=fixture(t);
 const prior={id:'legacy',product:'staffday-checkin',buyer:'55',normalized:'lotus checkin',status:'pending'};
 f.store.save('shop_trials',prior,f.now());
 f.request();
 assert.equal(f.store.all('leads').length,0);
 assert.deepEqual(f.store.get('shop_trials','legacy'),prior);
 assert.equal(f.bot.shop.publicItem(f.bot.shop.product('staffday-checkin')).manualTrialDays,0);
 assert.notEqual(f.bot.shop.product('staffday-checkin').manualTrialDays,0);
});
test('unpublished listing cannot approve stale request',t=>{
 const f=fixture(t),lead=f.request();
 f.click(55,'sc-self:'+lead.id);
 f.store.save('shop_products',{...f.bot.shop.product('staffday-checkin'),status:'draft'},f.now());
 f.click(90,'approve-sc:'+lead.id,true);
 assert.equal(f.store.get('leads',lead.id).checkinRequestId,undefined);
});
