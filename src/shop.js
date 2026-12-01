import { systemSnapshot } from './shop-monitor.js';
import { monthlyReport } from './shop-reports.js';
import { createNotifications } from './shop-notifications.js';
import { createFinance } from './shop-finance.js';
import { createShopUpdates, parseChannelLink } from './shop-updates.js';
import { cambodiaDayStart, shopOrderNeedsPayment, summarizeShop, unansweredThreadIds } from './shop-dashboard.js';
import { randomBytes, randomUUID } from 'node:crypto';
import { localDateEnd, formattedDate } from './config.js';

const keyPattern = /^[a-z][a-z0-9-]{1,23}$/;
const threadPattern = /^CH-\d{4,12}$/;
const orderPattern = /^DS-\d{4,12}$/;
const imageNames = new Set(['staffday.webp', 'inventra.webp', 'luyvio.webp', 'fleetday.webp']);
const day = 86_400_000;
const hold = 10 * 60_000;
const categoryIds = new Set(["business","hr","finance","inventory","productivity","shopping","ai","education","transport","creator","games","utilities","other"]);
const defaultCategories = {"staffday":"hr","hrday":"hr","inventra":"inventory","stockday":"inventory","luyvio":"finance","invoiceday":"finance","ledgerday":"finance","fleetday":"transport"};
const categoryFor = row => categoryIds.has(row?.category) ? row.category : (Object.hasOwn(defaultCategories, row?.id) ? defaultCategories[row.id] : 'other');
const statuses = new Set(['draft', 'live', 'hidden']);
const compact = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const number = (value, max) => Number.isInteger(value) && value > 0 && value <= max ? value : null;
export const result = (body, status = 200) => ({ body, status });
const failure = (error, status = 400) => result({ error }, status);
const inline = (text, callback_data) => ({ text, callback_data });
const urlButton = (text, url) => ({ text, url });
const markup = button => ({ inline_keyboard: [[button]] });
const productName = p => p?.name || 'Dalin Mini Apps';

function https(value) {
  if (!value) return '';
  const url = URL.parse(value);
  return url?.protocol === 'https:' && !url.username && !url.password && value.length <= 700 ? url.href : null;
}

const platformKeys = ['telegramUrl', 'androidUrl', 'webUrl'];
function platformUrl(key, input) {
  if (typeof input !== 'string' || input.trim().length > 700) return null;
  const value = https(input.trim());
  if (!value) return value;
  const u = new URL(value);
  if (key === 'telegramUrl' && (u.hostname !== 't.me' || u.port ||
      !/^\/[A-Za-z][A-Za-z0-9_]{4,31}(?:\/[A-Za-z0-9_]{1,64})?\/?$/.test(u.pathname))) return null;
  if (key === 'androidUrl' && (u.hostname !== 'play.google.com' || u.port ||
      u.pathname !== '/store/apps/details' || !/^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*)+$/.test(u.searchParams.get('id') || ''))) return null;
  return value;
}
function platformLinks(row) {
  return Object.fromEntries(platformKeys.map(key => [key, platformUrl(key, row?.[key] || '') || '']));
}

function presentationFor(row) {
  const p=row?.presentation||{};
  return {coverUrl:p.coverUrl||'',screenshots:p.screenshots??row?.screenshots??[],demoUrl:p.demoUrl??row?.demoUrl??'',featured:p.featured===true,releases:p.releases||[]};
}
function editPresentation(input,old,time){
  const previous=presentationFor(old);
  if(input===undefined)return previous;
  if(!input||typeof input!=='object'||Array.isArray(input))return null;
  if(input.version===undefined&&Array.isArray(input.releases)){
    if(JSON.stringify(input)===JSON.stringify(previous))return previous;
    return null;
  }
  const media=(value)=>typeof value==='string'?https(value.trim()):null;
  const coverUrl=media(input.coverUrl),demoUrl=media(input.demoUrl);
  const screenshots=Array.isArray(input.screenshots)&&input.screenshots.length<=5?input.screenshots.map(media):[null];
  if(coverUrl===null||demoUrl===null||screenshots.some(x=>!x)||typeof input.featured!=='boolean')return null;
  if(typeof input.version!=='string'||typeof input.notesKm!=='string'||typeof input.notesEn!=='string')return null;
  const version=input.version.trim(),notesKm=input.notesKm.trim(),notesEn=input.notesEn.trim();
  if((version&&!/^[A-Za-z0-9][A-Za-z0-9.+_-]{0,31}$/.test(version))||notesKm.length>500||notesEn.length>500||(!version&&(notesKm||notesEn)))return null;
  let releases=previous.releases;
  if(version){
    const latest=releases[0];
    if(latest?.version===version){
      if(notesKm!==latest.km||notesEn!==latest.en)releases=[{...latest,km:notesKm,en:notesEn},...releases.slice(1)];
    }else{
      if(releases.some(r=>r.version===version))return null;
      releases=[{version,km:notesKm,en:notesEn,date:time},...releases].slice(0,10);
    }
  }
  return {coverUrl,screenshots,demoUrl,featured:input.featured,releases};
}

export function createShop({ store, config, clock = Date.now, products = {} }) {
  const defaults = Object.entries(products).map(([id, item]) => ({
    id, name: item.name, km: item.details, en: item.en, status: 'live',
    image: id + '.webp', trialUrl: '', stars: null, cents: null,
  }));
  const now = () => clock();
  const owner = id => config.owners?.has(id) === true;
  const seller = id => owner(id) || config.sellers?.has(id) === true;
  const language = id => store.get('preferences', id)?.language === 'en' ? 'en' : 'km';
  const tr = (id, km, en) => language(id) === 'en' ? en : km;
  const send = (id, chat, text, reply_markup) => store.queue('telegram', id, {
    method: 'sendMessage', body: { chat_id: chat, text, reply_markup, link_preview_options: { is_disabled: true } },
  }, now());
  const deepLink = payload => config.botUsername ? 'https://t.me/' + config.botUsername + '?start=' + payload : '';
  const product = id => typeof id === 'string' && keyPattern.test(id) ? (store.get('shop_products', id) || defaults.find(row => row.id === id)) : undefined;
  const productsList = () => {
    const rows = new Map(defaults.map(row => [row.id, row]));
    for (const row of store.all('shop_products')) rows.set(row.id, row);
    return [...rows.values()];
  };
  const isLive = id => product(id)?.status === 'live';
  const promos = () => store.all('shop_promos');
  const activePromo = (id, time = now()) => promos().filter(p =>
    p.product === id && p.state === 'published' && p.expires > time
  ).sort((a, b) => b.created - a.created)[0];
  const starsQuote = (id, time = now(), regular = product(id)?.stars) => {
    const promo = activePromo(id, time);
    return promo ? { amount: promo.stars, expires: promo.expires, promo: promo.id } :
      { amount: regular, expires: null, promo: null };
  };
  const updates = createShopUpdates({ store, product, productsList, language, owner, deepLink, now, catalogOrigin: config.catalogOrigin, channel: config.promotionsChat, salesChat: config.salesChat, token: config.token });
  const trialDaysFor=row=>!(row.id==='staffday-checkin'&&config.checkinTrialApi)&&!row.developerId&&Number.isInteger(row.manualTrialDays)&&row.manualTrialDays>=1&&row.manualTrialDays<=90?row.manualTrialDays:0;
  const publicItem = row => ({
    manualTrialDays:trialDaysFor(row),
    updatesUrl: updates.url(row.id),
    ...(row.developerId ? { developerName:row.developerName, externalListing:true } : {}),
    ...presentationFor(row),shareUrl:deepLink(row.id+'_share'),
    ...platformLinks(row),
    id: row.id, name: row.name, km: row.km, en: row.en, image: row.image, imageUrl: row.imageUrl, category: categoryFor(row),
    stars: config.stars && !row.developerId ? starsQuote(row.id).amount : null,
    regularStars: config.stars ? row.stars : null,
    promotionEnds: config.stars ? starsQuote(row.id).expires : null,
  });

  function saveProduct(body, user) {
    const id = compact(body.id, 30), name = compact(body.name, 65);
    const km = compact(body.km, 240), en = compact(body.en, 240);
    const old = product(id), trialUrl = https(compact(body.trialUrl, 701));
    const imageUrl = https(compact(body.imageUrl, 701));
    const links = Object.fromEntries(platformKeys.map(key => [key, platformUrl(key, body[key] === undefined ? (old?.[key] || '') : body[key])]));
    if (Object.values(links).includes(null)) return failure('platform_link_invalid');
    const manualTrialDays=body.manualTrialDays===undefined?(old?.manualTrialDays||0):body.manualTrialDays;
    if(!Number.isInteger(manualTrialDays)||manualTrialDays<0||manualTrialDays>90||(manualTrialDays&&(old?.developerId||['staffday','luyvio','fleetday'].includes(id))))return failure('trial_invalid');
    const presentation=editPresentation(body.presentation,old,now());
    if(!presentation)return failure('presentation_invalid');
    const category = body.category === undefined ? categoryFor(old || { id }) : body.category;
    if (!categoryIds.has(category)) return failure('product_invalid');
    const stars = body.stars === null ? null : number(body.stars, 10000);
    const cents = body.cents === null ? null : number(body.cents, 1_000_000);
    if (!keyPattern.test(id) || !name || !km || !en || !statuses.has(body.status) ||
        typeof body.trialUrl !== 'string' || typeof body.imageUrl !== 'string' ||
        trialUrl === null || imageUrl === null || (body.stars !== null && !stars) || (body.cents !== null && !cents)) {
      return failure('product_invalid');
    }
    if (old?.developerId && (stars !== null || cents !== null)) return failure('developer_checkout_disabled',409);
    if (old && !body.editing) return failure('product_key_exists', 409);
    if (!old && body.editing) return failure('product_conflict', 409);
    if (old && old.revision !== body.revision) return failure('product_conflict', 409);
    const pendingPromo = promos().some(p => p.product === id && p.expires > now() &&
      ['queued', 'sending', 'published'].includes(p.state));
    const publishing = promos().some(p => p.product === id && p.state === 'sending');
    if ((publishing && body.status !== 'live') ||
        (pendingPromo && body.status === 'live' && (name !== old?.name || stars !== old?.stars))) {
      return failure('promo_active', 409);
    }
    if (body.status !== 'live') {
      for (const p of promos().filter(p => p.product === id && p.expires > now() && ['queued', 'published'].includes(p.state))) endPromo(p.id);
    }
    const row = store.save('shop_products', {
      id, name, km, en, trialUrl, imageUrl, stars, cents, category, ...links, presentation, manualTrialDays, status: body.status,
      ...(old?.developerId ? {developerId:old.developerId,developerName:old.developerName,screenshots:old.screenshots,demoUrl:old.demoUrl,submissionId:old.submissionId} : {}),
      image: imageNames.has(old?.image) ? old.image : '', updated: now(), updatedBy: user,
      revision: (old?.revision || 0) + 1,
    }, now());
    return result(row);
  }

  function promoText(p) {
    return [
      '🎉 ' + p.name,
      p.regular + ' → ' + p.stars + ' Stars',
      'មានសុពលភាពដល់ ' + formattedDate(p.expires),
      p.note,
    ].filter(Boolean).join('\n');
  }

  function makePromo(body, user) {
    const row = product(body.product), stars = number(body.stars, 10000);
    const expires = localDateEnd(body.date), video = https(compact(body.video, 701));
    if (!config.stars || row?.status !== 'live' || !row.stars || !stars || stars >= row.stars ||
        !expires || expires <= now() || expires > now() + 90 * day || video === null) {
      return failure('promo_invalid');
    }
    const p = store.save('shop_promos', {
      id: randomBytes(8).toString('hex'), product: row.id, name: row.name, regular: row.stars,
      stars, expires, video, note: compact(body.note, 400), state: 'draft', created: now(), owner: user,
    }, now());
    return result({ ...p, preview: promoText(p) });
  }

  function publishPromo(id) {
    const p = store.get('shop_promos', id);
    if (!p) return failure('not_found', 404);
    if (['queued', 'sending', 'published'].includes(p.state)) return result(p);
    if (!config.promotionsChat || !config.botUsername) return failure('channel_unconfigured', 409);
    if (!['draft', 'failed'].includes(p.state) || p.expires <= now()) return failure('promo_invalid', 409);
    const row = product(p.product);
    if (row?.status !== 'live' || row.stars !== p.regular || row.name !== p.name ||
        promos().some(other => other.id !== id && other.product === p.product && other.expires > now() &&
          ['queued', 'sending', 'published'].includes(other.state))) return failure('promo_stale', 409);
    const attempt = (p.attempt || 0) + 1;
    store.queue('shop-promo', 'shop-promo:' + id + ':' + attempt, { id, attempt }, now());
    return result(store.save('shop_promos', { ...p, attempt, state: 'queued', channel: config.promotionsChat }, now()));
  }

  function endPromo(id) {
    const p = store.get('shop_promos', id);
    if (!p || !['queued', 'published'].includes(p.state) || p.expires <= now()) return failure('promo_invalid', 409);
    if (p.messageId && p.channel) {
      const note = promoText(p) + '\nប្រូម៉ូសិននេះបានបញ្ចប់។';
      store.queue('telegram', 'shop-end:' + p.id, {
        method: p.video ? 'editMessageCaption' : 'editMessageText',
        body: { chat_id: p.channel, message_id: p.messageId,
          [p.video ? 'caption' : 'text']: note, reply_markup: { inline_keyboard: [] } },
      }, now());
    }
    return result(store.save('shop_promos', { ...p, state: 'ended', ended: now() }, now()));
  }

  function thread(id, user, scope) {
    if (!threadPattern.test(id || '')) return null;
    const current = store.get('shop_threads', id);
    return current && (current.buyer === user || (scope !== 'own' && seller(user))) ? current : null;
  }

  function createThread(user, body) {
    const id = body.product || 'general';
    if (id !== 'general' && !isLive(id)) return failure('not_found', 404);
    const text = compact(body.text, 1600);
    if (!text) return failure('message_empty');
    const existing = store.all('shop_threads').find(row => row.buyer === user && row.product === id && row.status === 'open');
    const current = existing || store.save('shop_threads', {
      id: store.serial('shop_threads', 'CH'), buyer: user, product: id, name: productName(product(id)),
      status: 'open', updated: now(), created: now(),
    }, now());
    return writeThread(current, user, text);
  }

  function writeThread(current, user, text) {
    if (current.status !== 'open') return failure('thread_closed', 409);
    if (!text) return failure('message_empty');
    const fromBuyer = user === current.buyer;
    const id = store.serial('shop_messages', 'MSG');
    store.save('shop_messages', { id, thread: current.id, fromBuyer, text, created: now() }, now());
    const next = store.save('shop_threads', { ...current, updated: now() }, now());
    const label = current.name + ' · ' + current.id + '\n' + text;
    if (fromBuyer) {
      send('shop-message:' + id, config.salesChat, label, markup(inline('ឆ្លើយតប', 'shop-r:' + current.id)));
    } else {
      send('shop-message:' + id, current.buyer, label,
        markup(inline(tr(current.buyer, 'ឆ្លើយតប', 'Reply'), 'shop-m:' + current.id)));
    }
    return result(next);
  }

  const normalizeCompany=value=>String(value||'').normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
  function invoice(user, id, company) {
    const row = product(id), quote = starsQuote(id);
    if (!config.stars || row?.status !== 'live' || row.developerId || !quote.amount) return failure('checkout_disabled', 409);
    if (!company) return failure('company_required');
    // Existing paid orders for the same company must be fulfilled before a renewal.
    const candidates = store.all('shop_orders').filter(o => o.method === 'stars' && o.buyer === user &&
      o.product === id && normalizeCompany(o.company) === normalizeCompany(company));
    if (candidates.some(o => ['paid', 'refund_pending', 'refund_failed', 'review'].includes(o.status))) return failure('order_pending', 409);
    const pending = candidates.find(o => o.status === 'pending' &&
      (o.checkedAt > now() - hold || (o.amount === quote.amount && o.promo === quote.promo && o.created > now() - day)));
    if (pending) return result({ id: pending.id, status: pending.status });
    const activeLegacy = id === 'staffday' && store.all('orders').some(order => {
      const lead = store.get('leads', order.leadId);
      return order.buyer === user && ['pending', 'paid', 'refund_pending', 'payment_review'].includes(order.status) &&
        normalizeCompany(lead?.company) === normalizeCompany(company);
    });
    if (activeLegacy) return failure('order_pending', 409);
    const order = store.save('shop_orders', {
      id: store.serial('shop_orders', 'DS'), product: id, name: row.name, buyer: user, company,
      amount: quote.amount, currency: 'XTR', method: 'stars', promo: quote.promo, status: 'pending',
      created: now(), updated: now(), payload: 'ds:' + randomUUID(),
    }, now());
    store.queue('telegram', 'shop-invoice:' + order.id, { method: 'sendInvoice', body: {
      chat_id: user, title: row.name + ' · 1 month',
      description: tr(user, 'សិទ្ធិប្រើ ១ ខែ · ', 'One month of access · ') + company,
      payload: order.payload, provider_token: '', currency: 'XTR', start_parameter: id,
      prices: [{ label: row.name, amount: order.amount }],
    } }, now());
    return result({ id: order.id, status: order.status });
  }

  function verifyCheckout(query) {
    const order = store.all('shop_orders').find(o => o.payload === query.invoice_payload);
    const time = now();
    const quote = order && starsQuote(order.product, time);
    const matches = Boolean(config.stars && order &&
      order.method === 'stars' && order.currency === 'XTR' && order.status === 'pending' && String(query.from.id) === order.buyer &&
      query.currency === 'XTR' && query.total_amount === order.amount);
    const competing=order&&store.all('shop_orders').some(o=>o.id!==order.id&&o.method==='stars'&&o.buyer===order.buyer&&o.product===order.product&&normalizeCompany(o.company)===normalizeCompany(order.company)&&(['paid','review','refund_pending','refund_failed'].includes(o.status)||(o.status==='pending'&&o.checkedAt>time-hold)));
    const same = matches && order.checkId === query.id && order.checkedAt > time - hold;
    const newCheck = matches && !competing && isLive(order.product) && time - order.created < day &&
      !(order.checkedAt > time - hold) && quote.amount === order.amount && quote.promo === order.promo;
    if (newCheck) store.save('shop_orders', { ...order, checkId: query.id, checkedAt: time, updated: time }, time);
    const ok = Boolean(same || newCheck);
    return { pre_checkout_query_id: query.id, ok, ...(ok ? {} : {
      error_message: tr(String(query.from.id), 'តម្លៃ ឬស្ថានភាពបញ្ជាទិញបានផ្លាស់ប្តូរ។ សូមបើកហាងឡើងវិញ។',
        'The order or price has changed. Reopen the shop to try again.'),
    }) };
  }

  function recordPayment(user, payment) {
    const orders = store.all('shop_orders');
    const charge = payment.telegram_payment_charge_id;
    if (charge && orders.some(o => o.charge === charge)) return;
    const order = orders.find(o => o.payload === payment.invoice_payload);
    if (!order) return;
    if (order.method !== 'stars' || order.currency !== 'XTR' || order.buyer !== user || order.amount !== payment.total_amount || payment.currency !== 'XTR' ||
        !charge || order.status !== 'pending' || !order.checkId) {
      send('shop-payment-review:' + (charge || order.id), config.salesChat,
        'ត្រូវពិនិត្យការទូទាត់ Stars · ' + order.id);
      if (order.buyer === user && charge && order.status === 'pending') {
        store.save('shop_orders', { ...order, charge, status: 'review', updated: now() }, now());
      }
      return;
    }
    const paid = store.save('shop_orders', { ...order, charge, status: 'paid', paidAt: now(), updated: now() }, now());
    notifyPaid(paid);
  }

  function notifyPaid(order) {
    send('shop-paid-sales:' + order.id, config.salesChat, 'បានទទួលប្រាក់ · ' + order.name + ' · ' + order.id +
      '\n' + order.company + (order.contact ? '\n' + order.contact : '') + '\nOwner · Orders');
    if (order.buyer) send('shop-paid-buyer:' + order.id, order.buyer,
      tr(order.buyer, 'បានទទួលប្រាក់។ ក្រុមលក់នឹងបើកសិទ្ធិជូន · ', 'Payment received. Sales will activate your access · ') + order.id);
  }

  function orderAction(user, body) {
    if (!orderPattern.test(body.id || '')) return failure('not_found', 404);
    const order = store.get('shop_orders', body.id);
    if (!order) return failure('not_found', 404);
    if (body.action === 'shop-fulfill' && order.status === 'paid') {
      if(order.paymentMode==='sandbox')return failure('sandbox_fulfillment_disabled',409);
      const current = store.save('shop_orders', { ...order, status: 'delivered', deliveredBy: user, activatedAt: now(), updated: now() }, now());
      if (order.buyer) {
        const app = product(order.product);
        const keyboard = app?.trialUrl ? markup(urlButton(tr(order.buyer, 'បើកកម្មវិធី', 'Open app'), app.trialUrl)) : undefined;
        send('shop-delivered:' + order.id, order.buyer,
          tr(order.buyer, 'បានបើកសិទ្ធិ · ', 'Access activated · ') + order.name + ' · ' + order.id, keyboard);
      }
      return result(current);
    }
    if (body.action === 'shop-subscription-date' && order.status === 'delivered') {
      const end = localDateEnd(body.date);
      if (!end || end < Date.UTC(2000, 0, 1) || end > now() + 3660 * day) return failure('subscription_date_invalid');
      if (Number.isFinite(order.activatedAt) && end < order.activatedAt) return failure('subscription_date_invalid');
      return result(store.save('shop_orders', { ...order, subscriptionEnds: end, subscriptionUpdatedBy: user, updated: now() }, now()));
    }
    if (body.action === 'shop-refund' && order.method === 'stars' && order.charge &&
        ['paid', 'delivered', 'review', 'refund_failed'].includes(order.status)) {
      const attempt = (order.refundAttempt || 0) + 1;
      store.queue('shop-refund', 'shop-refund:' + order.id + ':' + attempt, { id: order.id, attempt }, now());
      return result(store.save('shop_orders', { ...order, status: 'refund_pending', refundAttempt: attempt, updated: now() }, now()));
    }
    return failure('order_state', 409);
  }

  function recordRefund(charge, buyer) {
    const order = store.all('shop_orders').find(row => row.charge === charge && row.buyer === buyer);
    if (!order) return false;
    if (order.status === 'refunded') return true;
    store.save('shop_orders', { ...order, status: 'refunded', updated: now() }, now());
    send('shop-refund-sales:' + order.id, config.salesChat, 'បានសង Stars · ' + order.id + '\nOwner · ពិនិត្យការដកសិទ្ធិ');
    send('shop-refund-buyer:' + order.id, buyer, tr(buyer, 'បានសង Stars · ', 'Stars refunded · ') + order.id);
    return true;
  }

  const reviewId = (user, key) => key + ':' + user;
  const verified = (user, key, orders = store.all('shop_orders')) => orders.some(o => o.buyer === user && o.product === key && o.status === 'delivered');
  const safeReview = r => ({ rating: r.rating, comment: r.comment, updated: r.updated });
  function reviewPage(user, key) {
    if (!keyPattern.test(key || '') || !isLive(key)) return failure('not_found', 404);
    const orders = store.all('shop_orders');
    const own = store.get('shop_reviews', reviewId(user,key));
    const rows = store.all('shop_reviews').filter(r => r.product === key && r.state === 'approved' && verified(r.user,key,orders));
    return result({ count: rows.length, average: rows.length ? Math.round(rows.reduce((n,r)=>n+r.rating,0)/rows.length*10)/10 : null,
      reviews: rows.sort((a,b)=>b.updated-a.updated).slice(0,50).map(safeReview),
      eligible: verified(user,key,orders), own: own ? {...safeReview(own), state: own.state, revision:own.revision} : null });
  }
  function saveReview(user, body) {
    const key = body.product;
    if (!keyPattern.test(key || '') || !isLive(key) || !verified(user,key)) return failure('review_not_eligible',403);
    if (!Number.isInteger(body.rating) || body.rating < 1 || body.rating > 5 || typeof body.comment !== 'string' || body.comment.trim().length > 500) return failure('review_invalid');
    const id = reviewId(user,key), old = store.get('shop_reviews',id);
    if ((old?.revision || 0) !== body.revision) return failure('review_conflict',409);
    const row = store.save('shop_reviews',{id, user, product:key, rating:body.rating, comment:body.comment.trim(), state:'pending', created:old?.created || now(), updated:now(), revision:(old?.revision || 0)+1},now());
    return result({...safeReview(row),state:row.state,revision:row.revision});
  }
  function moderateReview(user, body) {
    if (typeof body.id !== 'string' || !['approved','hidden'].includes(body.state)) return failure('review_invalid');
    const row = store.get('shop_reviews',body.id);
    if (!row) return failure('not_found',404);
    if (row.revision !== body.revision || (body.state === 'approved' && (!isLive(row.product) || !verified(row.user,row.product)))) return failure('review_conflict',409);
    const saved = store.save('shop_reviews',{...row,state:body.state,moderatedBy:user,moderatedAt:now(),revision:row.revision+1},now());
    return result({state:saved.state,revision:saved.revision});
  }
  const developer = user => store.get('shop_developers',user);
  const submissionView = r => ({...r, listingStatus:r.state==='approved' ? product(r.id)?.status || 'hidden' : null});
  function registerDeveloper(user,body) {
    const old=developer(user);
    if(old && old.state!=='rejected')return failure('developer_conflict',409);
    const name=compact(body.name,65);
    if(!name || typeof body.name!=='string' || body.name.trim().length>65 || body.accepted!==true)return failure('developer_invalid');
    return result(store.save('shop_developers',{id:user,name,state:'pending',created:old?.created||now(),updated:now(),revision:(old?.revision||0)+1},now()));
  }
  function moderateDeveloper(user,body) {
    const row=typeof body.id==='string' && developer(body.id);
    if(!row || row.state!=='pending' || row.revision!==body.revision || !['approved','rejected'].includes(body.state))return failure('developer_conflict',409);
    return result(store.save('shop_developers',{...row,state:body.state,updated:now(),moderatedBy:user,revision:row.revision+1},now()));
  }
  function submitApp(user,body) {
    const dev=developer(user);
    if(dev?.state!=='approved')return failure('developer_not_approved',403);
    const old=body.id ? store.get('shop_submissions',body.id) : null;
    if(body.id && (!old || old.developerId!==user || !['draft','rejected'].includes(old.state) || old.revision!==body.revision))return failure('developer_conflict',409);
    const name=compact(body.name,65),km=compact(body.km,240),en=compact(body.en,240);
    const links=Object.fromEntries(platformKeys.map(key=>[key,platformUrl(key,body[key]??'')]));
    const imageUrl=typeof body.imageUrl==='string' ? https(body.imageUrl.trim()) : null;
    const demoUrl=typeof body.demoUrl==='string' ? https(body.demoUrl.trim()) : null;
    const screenshots=Array.isArray(body.screenshots)&&body.screenshots.length<=3 ? body.screenshots.map(x=>typeof x==='string'?https(x.trim()):null):[null];
    if(!name||!km||!en||!categoryIds.has(body.category)||Object.values(links).includes(null)||!Object.values(links).some(Boolean)||imageUrl===null||demoUrl===null||screenshots.some(x=>!x)||!['draft','pending'].includes(body.state))return failure('developer_invalid');
    const proposedStars=body.proposedStars==null ? null : number(body.proposedStars,10000);
    if(body.proposedStars!=null && !proposedStars)return failure('developer_invalid');
    if(!old && store.all('shop_submissions').filter(r=>r.developerId===user).length>=50)return failure('developer_invalid');
    const id=old?.id||'ext-'+randomBytes(8).toString('hex');
    const row=store.save('shop_submissions',{id,developerId:user,developerName:dev.name,name,km,en,category:body.category,...links,imageUrl,demoUrl,screenshots,proposedStars,state:body.state,created:old?.created||now(),updated:now(),revision:(old?.revision||0)+1},now());
    return result(submissionView(row));
  }
  function moderateSubmission(user,body) {
    const row=typeof body.id==='string'&&store.get('shop_submissions',body.id);
    if(!row || row.state!=='pending'||row.revision!==body.revision||!['approved','rejected'].includes(body.state))return failure('developer_conflict',409);
    if(body.state==='approved'){
      if(developer(row.developerId)?.state!=='approved'||product(row.id))return failure('developer_conflict',409);
      const {id,name,km,en,category,telegramUrl,androidUrl,webUrl,imageUrl,demoUrl,screenshots,developerId,developerName}=row;
      store.save('shop_products',{id,name,km,en,category,telegramUrl,androidUrl,webUrl,imageUrl,demoUrl,screenshots,developerId,developerName,submissionId:id,trialUrl:'',image:'',stars:null,cents:null,status:'live',updated:now(),updatedBy:user,revision:1},now());
    }
    return result(submissionView(store.save('shop_submissions',{...row,state:body.state,updated:now(),moderatedBy:user,revision:row.revision+1},now())));
  }
  const finance = createFinance({store, product, productsList, developer, owner, now});
  const notifications=createNotifications({store,owner,seller,product,now,unanswered:unansweredThreadIds});
  const launchKeys=['ios','android','desktop','provider','backup','entitlement','legal','signoff'];
  function launchStatus(){
    const row=store.get('shop_launch_checks','v4.5.0')||{revision:0,checks:{}};
    const checks=launchKeys.map(key=>({key,done:row.checks?.[key]?.done===true,note:row.checks?.[key]?.note||'',updated:row.checks?.[key]?.updated||null}));
    return {revision:row.revision,checks,completed:checks.filter(r=>r.done).length,total:checks.length};
  }
  function api(user, body, profile = {}) {
    if(body.action==='shop-launch-status')return owner(user)?result(launchStatus()):failure('forbidden',403);
    if(body.action==='shop-system-health')return owner(user)?result(systemSnapshot({store,config,time:now()})):failure('forbidden',403);
    if(body.action==='shop-report'){
      const admin=body.workspace==='owner';
      if(admin?!owner(user):body.workspace!=='developer'||developer(user)?.state!=='approved')return failure('forbidden',403);
      return monthlyReport({store,product,now,user,admin,month:body.month});
    }
    if(body.action==='shop-notifications')return notifications.read(user,body.workspace);
    if(body.action==='shop-finance')return finance.read(user,false);
    if(body.action==='shop-finance-admin')return finance.read(user,true);
    if(body.action==='shop-developer')return result({profile:developer(user),submissions:store.all('shop_submissions').filter(r=>r.developerId===user).sort((a,b)=>b.updated-a.updated).map(submissionView)});
    if(body.action==='shop-developer-admin'){
      if(!owner(user))return failure('forbidden',403);
      return result({developers:store.all('shop_developers').sort((a,b)=>b.updated-a.updated).slice(0,100),submissions:store.all('shop_submissions').filter(r=>r.state!=='draft').sort((a,b)=>b.updated-a.updated).slice(0,100).map(submissionView)});
    }
    if (body.action === 'shop-profile') {
      const orders = store.all('shop_orders').filter(o=>o.buyer===user);
      const reviews = store.all('shop_reviews').filter(r=>r.user===user);
      return result({name:[profile.first_name,profile.last_name].filter(x=>typeof x==='string').join(' ').slice(0,128),
        language:language(user), orders:orders.length, apps:new Set(orders.filter(o=>o.status==='delivered').map(o=>o.product)).size,
        awaiting:orders.filter(o=>o.status==='paid').length, reviews:reviews.length});
    }
    if (body.action === 'shop-reviews') return reviewPage(user,body.product);
    if (body.action === 'shop-review-admin') {
      if (!owner(user)) return failure('forbidden',403);
      const orders = store.all('shop_orders');
      return result(store.all('shop_reviews').sort((a,b)=>(Number(b.state==='pending')-Number(a.state==='pending'))||b.updated-a.updated).slice(0,100)
        .map(r=>({...safeReview(r),id:r.id,product:r.product,name:productName(product(r.product)),state:r.state,revision:r.revision,eligible:isLive(r.product)&&verified(r.user,r.product,orders)})));
    }
    if (body.action === 'shop-session') {
      if (!seller(user)) {
        const time = now();
        store.recordShopVisit(user, cambodiaDayStart(time), time);
      }
      return result({ owner: owner(user), seller: seller(user), language: language(user),
        products: productsList().filter(p => p.status === 'live').map(publicItem) });
    }
    if (body.action === 'shop-dashboard') {
      if (!owner(user)) return failure('forbidden', 403);
      if (!['today', 'week'].includes(body.period)) return failure('period_invalid');
      return result(summarizeShop(store, { time: now(), period: body.period, productName: id => product(id)?.name }));
    }
    if (body.action === 'shop-update-preview') {
      if (!owner(user)) return failure('forbidden', 403);
      const row = updates.preview(body.id);
      return row ? result(row) : failure('not_found', 404);
    }
    if (body.action === 'shop-saved-destinations') {
      return owner(user) ? result(store.all('shop_saved_destinations').filter(r=>r.owner===user&&!r.deleted).sort((a,b)=>b.updated-a.updated)) : failure('forbidden',403);
    }
    if (body.action === 'shop-updates') {
      return owner(user) ? result(updates.history(user)) : failure('forbidden', 403);
    }
    if (body.action === 'shop-admin') {
      if (!owner(user)) return failure('forbidden', 403);
      return result({ products: productsList().map(p => ({ ...p, ...platformLinks(p), presentation:presentationFor(p), category: categoryFor(p) })), promotions: promos().slice(-50).reverse().map(p => ({
        ...p, preview: promoText(p),
      })), channel: config.promotionsChat || '', stars: !!config.stars });
    }
    if (body.action === 'shop-threads') {
      const unanswered = body.scope !== 'own' && body.filter === 'unanswered' && seller(user) ? unansweredThreadIds(store) : null;
      return result(store.all('shop_threads').filter(t => (t.buyer === user || (body.scope !== 'own' && seller(user))) &&
        (!unanswered || unanswered.has(t.id)))
        .sort((a, b) => b.updated - a.updated).slice(0, 100));
    }
    if (body.action === 'shop-thread') {
      const current = thread(body.id, user, body.scope);
      if (!current) return failure('not_found', 404);
      return result({ thread: current, messages: store.all('shop_messages').filter(m => m.thread === current.id).slice(-100) });
    }
    if(body.action==='shop-trials'){
      const admin=body.scope==='staff';
      if(admin&&!owner(user))return failure('forbidden',403);
      return result(store.all('shop_trials').filter(r=>admin||r.buyer===user).sort((a,b)=>b.created-a.created).slice(0,100).map(r=>{
        const app=product(r.product);
        const status=r.status==='active'&&r.ends<=now()?'expired':r.status;
        return {id:r.id,product:r.product,name:r.name,company:r.company,days:r.days,status,created:r.created,starts:r.starts||null,ends:r.ends||null,app:!admin&&app?.status==='live'?publicItem(app):null};
      }));
    }
    if (body.action === 'shop-my-apps') {
      const time = now();
      const own = store.all('shop_orders').filter(o => o.buyer === user &&
        ['paid', 'delivered', 'refund_pending', 'refund_failed', 'review'].includes(o.status));
      return result(own.sort((a, b) => b.created - a.created).map(o => {
        const app = product(o.product);
        const ends = Number.isFinite(o.subscriptionEnds) ? o.subscriptionEnds : null;
        const status = o.status === 'delivered' ? (ends === null ? 'date_unknown' : ends < time ? 'subscription_expired' : 'subscription_current') : o.status;
        const link = o.status === 'delivered' && status !== 'subscription_expired' ? https(app?.trialUrl || '') : '';
        return { id: o.id, product: o.product, name: o.name, company: o.company, status,
          subscriptionEnds: ends, activatedAt: o.activatedAt || null,
          app: app?.status === 'live' ? publicItem(app) : null,
          appUrl: link || null };
      }));
    }
    if (body.action === 'shop-orders') {
      const time = now();
      const own = store.all('shop_orders').filter(o => ((body.scope !== 'own' && owner(user)) || o.buyer === user) &&
        (body.filter !== 'activation' || o.status === 'paid') &&
        (body.filter !== 'pending' || shopOrderNeedsPayment(o, time)));
      return result(own.sort((a, b) => b.created - a.created).slice(0, 100).map(o => ({
        id: o.id, name: o.name, method: o.method, amount: o.amount, status: o.status,
        company: o.company, created: o.created, paidAt:o.paidAt||null,paymentMode:o.paymentMode||null, activatedAt: o.activatedAt || null,
        subscriptionEnds: o.subscriptionEnds || null, contact: owner(user) && body.scope !== 'own' ? o.contact : undefined,
      })));
    }
    const privileged = ['shop-launch-save','shop-trial-resolve','shop-product-save', 'shop-promo-save', 'shop-promo-publish', 'shop-promo-end', 'shop-fulfill', 'shop-refund', 'shop-subscription-date', 'shop-review-moderate', 'shop-developer-moderate', 'shop-submission-moderate', 'shop-finance-record', 'shop-finance-void', 'shop-payout-resolve', 'shop-update-save', 'shop-update-send', 'shop-update-test', 'shop-destination-save', 'shop-destination-remove'];
    if (privileged.includes(body.action) && !owner(user)) return failure('forbidden', 403);
    return store.transaction(() => {
      const requestId = body.requestId;
      if (typeof requestId !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(requestId)) return failure('request_invalid');
      const receiptKey = user + ':' + requestId;
      const previous = store.get('shop_requests', receiptKey);
      if (previous) return previous.action === body.action ? previous.response : failure('request_invalid', 409);
      let response;
      switch (body.action) {
        case 'shop-launch-save': {
          const current=store.get('shop_launch_checks','v4.5.0')||{id:'v4.5.0',revision:0,checks:{}};
          const key=body.key,note=typeof body.note==='string'?body.note.trim():'';
          if(!launchKeys.includes(key)||typeof body.done!=='boolean'||note.length>500||(body.done&&!note)){response=failure('launch_invalid');break;}
          if(body.revision!==current.revision){response=failure('launch_conflict',409);break;}
          const checks={...current.checks,[key]:{done:body.done,note,updated:now(),by:user}};
          if(key!=='signoff'&&current.checks.signoff?.done)checks.signoff={done:false,note:'',updated:now(),by:user};
          if(key==='signoff'&&body.done&&!launchKeys.filter(k=>k!=='signoff').every(k=>checks[k]?.done===true)){response=failure('launch_prerequisites',409);break;}
          store.save('shop_launch_checks',{...current,checks,revision:current.revision+1},now());
          response=result(launchStatus());break;
        }
        case 'shop-notification-read': case 'shop-notification-settings': response=notifications.write(user,body);break;
        case 'shop-finance-record': case 'shop-finance-void': case 'shop-payout-request': case 'shop-payout-resolve': response=finance.write(user,body);break;
        case 'shop-developer-register': response=registerDeveloper(user,body);break;
        case 'shop-developer-moderate': response=moderateDeveloper(user,body);break;
        case 'shop-submission-save': response=submitApp(user,body);break;
        case 'shop-submission-moderate': response=moderateSubmission(user,body);break;
        case 'shop-review-save': response = saveReview(user,body); break;
        case 'shop-review-moderate': response = moderateReview(user,body); break;
        case 'shop-trial-request': {
          const app=product(body.product),company=compact(body.company,80);
          if(!app||app.status!=='live'||!trialDaysFor(app)||!company){response=failure('trial_invalid');break;}
          const normalized=company.normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
          if(store.all('shop_trials').some(r=>r.product===app.id&&(r.buyer===user||r.normalized===normalized))||store.all('leads').some(r=>r.product===app.id&&r.buyer===user)||store.all('shop_orders').some(r=>r.product===app.id&&r.buyer===user&&['paid','delivered'].includes(r.status))){response=failure('trial_duplicate',409);break;}
          const row=store.save('shop_trials',{id:randomUUID(),buyer:user,product:app.id,name:app.name,company,normalized,days:trialDaysFor(app),status:'pending',created:now()},now());
          response=result({id:row.id,status:row.status});break;
        }
        case 'shop-trial-resolve': {
          const row=typeof body.id==='string'&&store.get('shop_trials',body.id);
          if(!row||row.status!=='pending'||!['active','rejected'].includes(body.status)){response=failure('trial_invalid',409);break;}
          if(body.status==='active'&&body.confirmed!==true){response=failure('trial_invalid');break;}
          const starts=now();
          store.save('shop_trials',{...row,status:body.status,starts:body.status==='active'?starts:null,ends:body.status==='active'?starts+row.days*day:null,resolvedBy:user,updated:starts},starts);
          response=result({id:row.id,status:body.status});break;
        }
        case 'shop-product-save': response = saveProduct(body, user); break;
        case 'shop-promo-save': response = makePromo(body, user); break;
        case 'shop-promo-publish': response = publishPromo(body.id); break;
        case 'shop-promo-end': response = endPromo(body.id); break;
        case 'shop-destination-save': {
          const kind=body.kind, name=compact(body.name,65), raw=typeof body.link==='string'?body.link.trim():'';
          const info=parseChannelLink(raw);
          const link=kind==='group'&&/^-\d{1,20}$/.test(raw)?raw:info?.target?info.url:'';
          if(!['channel','group'].includes(kind)||!link||!name||link===String(config.salesChat||'')||info?.target===String(config.salesChat||'')){response=failure('destination_invalid');break;}
          const id=user+':'+kind+':'+link.toLowerCase();
          const old=store.get('shop_saved_destinations',id);
          const count=store.all('shop_saved_destinations').filter(r=>r.owner===user&&!r.deleted).length;
          if((!old||old.deleted)&&count>=50){response=failure('destination_limit',409);break;}
          response=result(store.save('shop_saved_destinations',{id,owner:user,kind,name,link,deleted:false,updated:now()},now()));break;
        }
        case 'shop-destination-remove': {
          const row=typeof body.id==='string'&&store.get('shop_saved_destinations',body.id);
          if(!row||row.owner!==user||row.deleted){response=failure('not_found',404);break;}
          response=result(store.save('shop_saved_destinations',{...row,deleted:true,updated:now()},now()));break;
        }
        case 'shop-update-save': {
          const draft = updates.saveDraft(body, user);
          response = draft ? result(draft) : failure('update_invalid');
          break;
        }
        case 'shop-update-test':
        case 'shop-update-send': {
          const [error, value] = body.action === 'shop-update-test' ? updates.queueTest(body.id, user) :
            updates.queue(body.id, body.expected, body.expectedChannel);
          response = error ? failure(error, value) : result(value);
          break;
        }
        case 'shop-open-thread': response = createThread(user, body); break;
        case 'shop-message': {
          const current = thread(body.id, user, body.scope);
          response = current ? writeThread(current, user, compact(body.text, 1600)) : failure('not_found', 404);
          break;
        }
        case 'shop-close-thread': {
          const current = thread(body.id, user, body.scope);
          response = body.scope !== 'own' && seller(user) && current ? result(store.save('shop_threads', { ...current, status: 'closed', updated: now() }, now())) : failure('forbidden', 403);
          break;
        }
        case 'shop-buy': response = invoice(user, body.product, compact(body.company, 80)); break;
        case 'shop-fulfill':
        case 'shop-subscription-date':
        case 'shop-refund': response = orderAction(user, body); break;
        default: return failure('action_invalid');
      }
      if (response.status === 200) store.save('shop_requests', { id: receiptKey, action: body.action, response }, now());
      return response;
    });
  }

  function customerReply({ user, input, data, reply, say }) {
    if (data?.startsWith('shop-m:')) {
      const id = data.slice(7);
      const current = thread(id, user);
      if (!current || current.buyer !== user || current.status !== 'open') {
        say(tr(user, 'ការសន្ទនានេះបានបិទ។', 'This conversation is closed.'));
      } else {
        store.queue('telegram', 'shop-prompt:' + randomUUID(), { method: 'sendMessage', body: {
          chat_id: user, text: 'សូមឆ្លើយតបសារនេះ · ' + id + ' · ' + user,
          reply_markup: { force_reply: true, selective: false },
        } }, now());
      }
      return true;
    }
    const prompt = reply?.from?.id === config.botId &&
      /^សូមឆ្លើយតបសារនេះ · (CH-\d{4,12}) · (\d+)$/.exec(reply?.text || '');
    if (!input || !prompt || prompt[2] !== user) return false;
    const current = thread(prompt[1], user);
    if (!current) return false;
    const sent = writeThread(current, user, compact(input, 1600));
    say(sent.status === 200 ? tr(user, 'បានផ្ញើ។', 'Sent.') : tr(user, 'ការសន្ទនានេះបានបិទ។', 'This conversation is closed.'));
    return true;
  }

  function sellerReply({ user, input, data, reply, say }) {
    if (!seller(user)) return false;
    if (data?.startsWith('shop-r:')) {
      const id = data.slice(7);
      const current = thread(id, user);
      if (!current || current.status !== 'open') say('ការសន្ទនានេះបានបិទ។');
      else store.queue('telegram', 'shop-prompt:' + randomUUID(), { method: 'sendMessage', body: {
        chat_id: config.salesChat, text: 'សូមឆ្លើយតបសារនេះ · ' + id + ' · ' + user,
        reply_markup: { force_reply: true, selective: false },
      } }, now());
      return true;
    }
    return customerReply({ user, input, data: undefined, reply, say });
  }

  return { api, updates, product, productsList, publicItem, isLive, activePromo, starsQuote, promoText, deepLink,
    verifyCheckout, recordPayment, recordRefund, notifyPaid, customerReply, sellerReply };
}

export async function runShopJob({ store, bot, telegram, config, now = Date.now }, job) {
  const { id, attempt } = job.payload;
  if (job.type === 'shop-refund') {
    const order = store.get('shop_orders', id);
    if (!order || order.status !== 'refund_pending' || order.refundAttempt !== attempt) {
      store.finish(job, 'done', now());
      return;
    }
    try {
      await telegram('refundStarPayment', { user_id: Number(order.buyer), telegram_payment_charge_id: order.charge });
    } catch (error) {
      if (error.code !== 'already_refunded' && (error.status === 429 || !error.status || error.status >= 500) && job.attempts < 6) {
        store.finish(job, 'pending', now() + Math.max(3000 * 2 ** job.attempts, (error.retryAfter || 0) * 1000), 'Refund request will retry');
        return;
      }
      if (error.code !== 'already_refunded') {
        store.transaction(() => {
          const current = store.get('shop_orders', id);
          if (current?.status === 'refund_pending') store.save('shop_orders', { ...current, status: 'refund_failed', updated: now() }, now());
          store.finish(job, 'failed', now(), 'Use the Owner Orders tab to review and retry the refund');
        });
        return;
      }
    }
    store.transaction(() => {
      bot.shop.recordRefund(order.charge, order.buyer);
      store.finish(job, 'done', now());
    });
    return;
  }
  const promo = store.get('shop_promos', id);
  if (!promo || promo.attempt !== attempt || !['queued', 'sending'].includes(promo.state)) {
    store.finish(job, 'done', now());
    return;
  }
  const update = (state, fields = {}) => {
    const current = store.get('shop_promos', id);
    if (current?.attempt === attempt) store.save('shop_promos', { ...current, ...fields, state }, now());
  };
  if (promo.state === 'sending' || promo.expires <= now() || promo.channel !== config.promotionsChat ||
      !config.botUsername || !config.stars) {
    store.transaction(() => {
      update(promo.state === 'sending' ? 'uncertain' : 'failed');
      store.finish(job, 'done', now());
    });
    return;
  }
  try {
    const channel = await telegram('getChat', { chat_id: promo.channel });
    if (channel?.type !== 'channel') {
      store.transaction(() => { update('failed'); store.finish(job, 'done', now()); });
      return;
    }
  } catch (error) {
    store.transaction(() => {
      if ((!error.status || error.status === 429 || error.status >= 500) && job.attempts < 6) {
        store.finish(job, 'pending', now() + Math.max(3000 * 2 ** job.attempts, (error.retryAfter || 0) * 1000));
      } else {
        update('failed');
        store.finish(job, 'done', now());
      }
    });
    return;
  }
  const sendAllowed = store.transaction(() => {
    const current = store.get('shop_promos', id);
    if (current?.state !== 'queued' || current.attempt !== attempt) {
      store.finish(job, 'done', now());
      return false;
    }
    update('sending');
    return true;
  });
  if (!sendAllowed) return;
  const text = bot.shop.promoText(promo);
  const reply_markup = markup(urlButton('មើលប្រូម៉ូសិន', bot.shop.deepLink('promo_' + id)));
  try {
    const response = promo.video ? await telegram('sendVideo', { chat_id: promo.channel, video: promo.video,
      caption: text, reply_markup }) : await telegram('sendMessage', { chat_id: promo.channel, text,
      reply_markup, link_preview_options: { is_disabled: true } });
    store.transaction(() => {
      update(Number.isSafeInteger(response?.message_id) ? 'published' : 'uncertain', { messageId: response?.message_id });
      store.finish(job, 'done', now());
    });
  } catch (error) {
    if (error.status === 429 && job.attempts < 6) {
      store.transaction(() => {
        update('queued');
        store.finish(job, 'pending', now() + Math.max(3000 * 2 ** job.attempts, (error.retryAfter || 0) * 1000));
      });
    } else {
      store.transaction(() => {
        update(error.status >= 400 && error.status < 500 ? 'failed' : 'uncertain');
        store.finish(job, 'done', now());
      });
    }
  }
}
