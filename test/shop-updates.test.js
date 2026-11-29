import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { openStore } from '../src/store.js';
import { createBot } from '../src/bot.js';
import { processUpdate, runJob } from '../src/runtime.js';

function setup(t) {
  const store = openStore(':memory:');
  t.after(() => store.close());
  const config = { owners: new Set(['1']), sellers: new Set(['2']),
    salesChat: '-10', botUsername: 'SampleBot', trialDays: 14 };
  let time = Date.parse('2026-11-29T00:00:00Z'), updateId = 0;
  const now = () => time;
  const bot = createBot(store, config, now);
  return {
    store, bot, config, now, advance(ms) { time += ms; },
    call(user, action, fields) {
      return bot.shop.api(String(user), { action, requestId: randomUUID(), ...fields });
    },
    chat(user, { text, data, type = 'private' }) {
      const from = { id: user };
      const chat = { id: type === 'private' ? user : -10, type };
      const event = data ? { callback_query: { from, message: { chat }, data } } : { message: { from, chat, text } };
      processUpdate(store, bot, { update_id: ++updateId, ...event }, time);
    },
  };
}
const message = { product: 'fleetday', text: 'New booking calendar' };

test('only Owner queues an update; only eligible subscribers receive it once', async t => {
  const e = setup(t);
  e.chat(3, { text: '/start updates_fleetday' });
  assert.equal(e.call(1, 'shop-update-save', message).body.audience, 0);
  assert.equal(e.call(2, 'shop-update-save', message).status, 403);
  assert.equal(e.call(2, 'shop-updates').status, 403);
  e.chat(3, { data: 'upd-on:fleetday' });
  e.chat(4, { data: 'upd-on:luyvio' });
  e.chat(5, { data: 'upd-on:fleetday' });
  e.chat(6, { data: 'upd-on:fleetday', type: 'group' });
  const draft = e.call(1, 'shop-update-save', message).body;
  assert.equal(draft.audience, 2);
  assert.equal(e.call(1, 'shop-update-send', { id: draft.id, expected: 1 }).status, 409);
  assert.equal(e.call(2, 'shop-update-send', { id: draft.id, expected: 2 }).status, 403);
  e.call(1, 'shop-update-send', { id: draft.id, expected: 2 });
  e.call(1, 'shop-update-send', { id: draft.id, expected: 2 });
  e.chat(5, { text: '/stopupdates' });
  const deliveries = [];
  const telegram = async (_, body) => deliveries.push(body);
  while (await runJob({ ...e, telegram }, 'shop-update')) {}
  assert.deepEqual(deliveries.map(row => row.chat_id), ['3']);
  assert.match(deliveries[0].text, /FleetDay\n\nNew booking calendar/);
  assert.equal(deliveries[0].reply_markup.inline_keyboard[1][0].callback_data, 'upd-off:fleetday');
  const campaign = e.call(1, 'shop-updates').body.find(row => row.id === draft.id);
  assert.deepEqual([campaign.state, campaign.sent, campaign.skipped, campaign.remaining], ['done', 1, 1, 0]);
});

test('rate limiting pauses the queue and uncertain delivery is not repeated', async t => {
  const e = setup(t);
  e.chat(3, { data: 'upd-on:fleetday' });
  const draft = e.call(1, 'shop-update-save', message).body;
  e.call(1, 'shop-update-send', { id: draft.id, expected: 1 });
  let attempts = 0;
  const telegram = async () => {
    attempts++;
    if (attempts === 1) throw Object.assign(new Error('rate limit'), { status: 429, retryAfter: 2 });
    throw new Error('network result unknown');
  };
  assert.equal(await runJob({ ...e, telegram }, 'shop-update'), true);
  assert.equal(await runJob({ ...e, telegram }, 'shop-update'), false);
  e.advance(2000);
  assert.equal(await runJob({ ...e, telegram }, 'shop-update'), true);
  assert.equal(await runJob({ ...e, telegram }, 'shop-update'), false);
  assert.equal(attempts, 2);
  assert.equal(e.call(1, 'shop-updates').body[0].uncertain, 1);
});

test('a zero-recipient draft provides its subscription link and refreshes after product opt-in', t => {
  const e = setup(t);
  const draft = e.call(1, 'shop-update-save', message).body;
  assert.equal(draft.audience, 0);
  assert.equal(draft.subscribeUrl, 'https://t.me/SampleBot?start=updates_fleetday');
  assert.equal(e.call(2, 'shop-update-preview', { id: draft.id }).status, 403);
  assert.equal(e.call(1, 'shop-update-send', { id: draft.id, expected: 0 }).status, 409);
  e.chat(1, { text: '/start updates_fleetday' });
  assert.equal(e.call(1, 'shop-update-preview', { id: draft.id }).body.audience, 0);
  e.chat(1, { data: 'upd-on:fleetday' });
  assert.equal(e.call(1, 'shop-update-preview', { id: draft.id }).body.audience, 1);
  assert.equal(e.store.due('shop-update', e.now()), undefined);
});

test('marketing group requires explicit target and checks Telegram chat type', async t=>{
  const e=setup(t);
  const fields={...message,destination:'group',publishGroup:'https://t.me/ExampleGroup'};
  assert.equal(e.call(2,'shop-update-save',fields).status,403);
  assert.equal(e.call(1,'shop-update-save',{...fields,publishGroup:'-10'}).status,400);
  assert.equal(e.call(1,'shop-update-save',{...fields,publishGroup:''}).status,400);
  const draft=e.call(1,'shop-update-save',fields).body;
  assert.equal(draft.group,'@ExampleGroup');
  assert.equal(draft.audience,null);
  assert.equal(e.call(1,'shop-update-send',{id:draft.id,expected:null}).status,409);
  assert.equal(e.call(1,'shop-update-send',{id:draft.id,expected:null,expectedChannel:'@WrongGroup'}).status,409);
  assert.equal(e.call(1,'shop-update-send',{id:draft.id,expected:null,expectedChannel:draft.group}).status,200);
  const sent=[];
  const telegram=async(method,body)=>{if(method==='getChat')return {type:'supergroup',id:-100123};sent.push({method,body});};
  while(await runJob({...e,telegram},'shop-update')){}
  assert.equal(sent.length,1);
  assert.equal(sent[0].body.chat_id,'@ExampleGroup');
  const wrong=e.call(1,'shop-update-save',fields).body;
  e.call(1,'shop-update-send',{id:wrong.id,expected:null,expectedChannel:wrong.group});
  while(await runJob({...e,telegram:async(method)=>{assert.equal(method,'getChat');return {type:'channel'};}},'shop-update')){}
  assert.equal(e.call(1,'shop-update-preview',{id:wrong.id}).body.failed,1);
});
test('custom poster validation and owner-only test delivery',async t=>{
  const e=setup(t);
  const fields={...message,destination:'group',publishGroup:'-100123',media:'poster',posterUrl:'https://example.com/poster.png'};
  assert.equal(e.call(1,'shop-update-save',{...fields,posterUrl:'http://example.com/poster.png'}).status,400);
  assert.equal(e.call(1,'shop-update-save',{...fields,posterUrl:'https://example.com/video.mp4'}).status,400);
  const draft=e.call(1,'shop-update-save',fields).body;
  assert.equal(draft.photo,fields.posterUrl);
  assert.equal(e.call(1,'shop-update-test',{id:draft.id}).status,200);
  const sent=[];
  while(await runJob({...e,telegram:async(method,body)=>sent.push({method,body})},'shop-update')){}
  assert.equal(sent.length,1);
  assert.equal(sent[0].method,'sendPhoto');
  assert.equal(sent[0].body.chat_id,'1');
  assert.equal(sent[0].body.photo,fields.posterUrl);
});
