import { randomBytes } from 'node:crypto';
import { readUploadReceipt } from './publishing-video.js';

const PRODUCT = /^[a-z][a-z0-9-]{1,23}$/;
const ID = /^[a-f0-9]{16}$/;
const subscription = (product, user) => product + ':' + user;
const productIds = row => row.products || [row.product];
const heading = row => productIds(row).length === 1 ? row.name : 'Dalin Mini Apps';
const channelLinkPattern = /^https:\/\/t\.me\/(@?[a-z][a-z0-9_]{4,31}|\+[a-z0-9_-]+|joinchat\/[a-z0-9_-]+)\/?$/i;
// Telegram service routes can look like public usernames.
const serviceRoutes = new Set(['share', 'proxy', 'login', 'addstickers', 'addemoji', 'addtheme', 'boost', 'giftcode', 'invoice', 'setlanguage']);
export function parseChannelLink(value) {
  const path = value.length <= 160 && channelLinkPattern.exec(value)?.[1];
  if (!path || serviceRoutes.has(path.replace(/^@/, '').toLowerCase())) return null;
  const invite = path.startsWith('+') || path.includes('/');
  const handle = path.replace(/^@/, '');
  return { url: 'https://t.me/' + (handle.includes('/') ? 'joinchat/' + handle.split('/')[1] : handle), target: invite ? '' : '@' + handle };
}

export function createShopUpdates({ store, product, productsList, language, owner, deepLink, now, catalogOrigin, channel, salesChat, token }) {
  const audience = draft => {
    const selected = new Set(productIds(draft).filter(key => product(key)?.status === 'live'));
    return [...new Set(store.all('shop_update_subs')
      .filter(row => row.enabled && selected.has(row.product))
      .map(row => row.user))];
  };
  const canSend = draft => productIds(draft).every(key => product(key)?.status === 'live') &&
    (productIds(draft).length > 1 || product(draft.product)?.name === draft.name);
  const channelFor = row => row.channelTarget || channel || '';
  const videoURL = value => {
    try {
      if (typeof value !== 'string' || value.length > 700) return '';
      const url = new URL(value);
      return url.protocol === 'https:' && !url.username && !url.password && /\.mp4$/i.test(url.pathname) ? url.href : '';
    } catch { return ''; }
  };
  const groupTarget = value => {
    if (typeof value !== 'string') return '';
    const clean = value.trim();
    const target = /^-\d{1,20}$/.test(clean) ? clean : parseChannelLink(clean)?.target;
    return target && target !== String(salesChat || '') ? target : '';
  };
  const posterURL = value => {
    try {
      if (typeof value !== 'string' || value.length > 700) return '';
      const u = new URL(value);
      return u.protocol === 'https:' && !u.username && !u.password && /\.(jpe?g|png)$/i.test(u.pathname) ? u.href : '';
    } catch { return ''; }
  };
  const url = key => deepLink('updates_' + key);
  const banner = catalogOrigin ? catalogOrigin + '/catalog/welcome.jpg' : '';
  const view = row => ({
    ...row,
    audience: row.destination !== 'subscribers' && row.destination ? null : row.state === 'draft' ? audience(row).length : row.total,
    channel: row.destination === 'channel' ? row.postedChannel || channelFor(row) : undefined,
    group: row.destination === 'group' ? row.groupTarget : undefined,
    heading: heading(row),
    testStatus: row.testDelivery ? store.get('shop_update_deliveries', row.testDelivery)?.state : undefined,
    subscribeUrl: row.destination && row.destination !== 'subscribers' ? '' :
      productIds(row).length > 1 ? deepLink('updates-all') : product(row.product)?.status === 'live' ? url(row.product) : '',
  });

  function saveDraft(body, user) {
    const keys = body.products ?? [body.product];
    if (!Array.isArray(keys) || !keys.length || keys.some(key => typeof key !== 'string' || !PRODUCT.test(key))) return null;
    const selected = [...new Set(keys)].map(product);
    if (selected.some(item => item?.status !== 'live')) return null;
    const channelLink = typeof body.channelLink === 'string' ? body.channelLink.trim() : '';
    const channelInfo = channelLink ? parseChannelLink(channelLink) : null;
    if (channelLink && !channelInfo) return null;
    const message = typeof body.text === 'string' ? body.text.trim() : '';
    const destination = body.destination ?? 'subscribers';
    const media = body.media ?? 'text';
    if ((!message && media !== 'video') || message.length > 2400 ||
        !['subscribers', 'channel', 'group', 'test'].includes(destination) || !['text', 'banner', 'poster', 'video'].includes(media)) return null;
    const publishLink = typeof body.publishChannel === 'string' ? body.publishChannel.trim() : '';
    const publishInfo = publishLink ? parseChannelLink(publishLink) : null;
    if (publishLink && !publishInfo?.target) return null;
    const group = destination === 'group' ? groupTarget(body.publishGroup) : '';
    if (destination === 'group' && !group) return null;
    const poster = media === 'poster' ? posterURL(body.posterUrl) : '';
    if (media === 'poster' && !poster) return null;
    const uploadedVideo = media === 'video' && body.videoReceipt ? readUploadReceipt(body.videoReceipt, user, token, now()) : '';
    const linkedVideo = media === 'video' ? videoURL(body.videoUrl) : '';
    if (media === 'video' && !uploadedVideo && !linkedVideo) return null;
    const draft = {
      id: randomBytes(8).toString('hex'), product: selected[0].id, products: selected.map(item => item.id),
      name: selected.map(item => item.name).join(', '), text: message, destination,
      channelLink: channelInfo?.url || '',
      channelTarget: destination === 'channel' ? (Object.hasOwn(body, 'publishChannel') ? publishInfo?.target : channelInfo?.target) || '' : '',
      ...(uploadedVideo ? { videoFileId: uploadedVideo } : linkedVideo ? { videoUrl: linkedVideo } : {}),
      ...(group ? { groupTarget: group } : {}),
      photo: media === 'banner' ? banner : poster, state: 'draft', created: now(),
    };
    if (media === 'banner' && !banner) return null;
    if (media !== 'text' && heading(draft).length + 2 + message.length > 1024) return null;
    return view(store.save('shop_updates', draft, now()));
  }

  function queue(id, expected, expectedChannel) {
    const draft = typeof id === 'string' && ID.test(id) && store.get('shop_updates', id);
    if (!draft) return ['not_found', 404];
    if (draft.state !== 'draft') return [null, view(draft)];
    if (draft.destination === 'test' || !canSend(draft)) return ['update_unavailable', 409];
    const isChannel = draft.destination === 'channel';
    const isGroup = draft.destination === 'group';
    const isBroadcast = isChannel || isGroup;
    const targetChannel = isChannel ? channelFor(draft) : isGroup ? groupTarget(draft.groupTarget.startsWith('@') ? 'https://t.me/' + draft.groupTarget.slice(1) : draft.groupTarget) : '';
    if (isChannel && !targetChannel) return ['channel_unconfigured', 409];
    if (isChannel && expectedChannel !== undefined && expectedChannel !== targetChannel) return ['update_channel_changed', 409];
    if (isGroup && (!targetChannel || expectedChannel !== targetChannel)) return ['update_channel_changed', 409];
    const recipients = isBroadcast ? [targetChannel] : audience(draft);
    if (!recipients.length) return ['update_no_audience', 409];
    if (expected !== (isBroadcast ? null : recipients.length)) return ['update_audience_changed', 409];
    const time = now();
    const current = store.save('shop_updates', {
      ...draft, ...(isChannel ? { postedChannel: targetChannel } : {}), state: 'queued', total: recipients.length, remaining: recipients.length,
      sent: 0, failed: 0, skipped: 0, uncertain: 0, queuedAt: time,
    }, time);
    for (const user of recipients) {
      const target = id + ':' + user;
      store.save('shop_update_deliveries', { id: target, campaign: id, user, ...(isBroadcast ? { channel: targetChannel } : {}), state: 'queued' }, time);
      store.queue('shop-update', 'shop-update:' + target, { id: target }, time);
    }
    return [null, view(current)];
  }

  function queueTest(id, user) {
    const draft = typeof id === 'string' && ID.test(id) && store.get('shop_updates', id);
    if (!draft) return ['not_found', 404];
    if (draft.state !== 'draft' || !canSend(draft)) return ['update_unavailable', 409];
    if (draft.testDelivery) return [null, view(draft)];
    const time = now();
    const target = id + ':test';
    store.save('shop_update_deliveries', { id: target, campaign: id, user, test: true, state: 'queued' }, time);
    store.queue('shop-update', 'shop-update:' + target, { id: target }, time);
    return [null, view(store.save('shop_updates', { ...draft, testDelivery: target }, time))];
  }

  function handle({ user, input, data, say }) {
    const english = language(user) === 'en';
    const tr = (km, en) => english ? en : km;
    const matches = /^\/start(?:@\w+)?\s+updates_([a-z][a-z0-9-]{1,23})$/.exec(input);
    const changed = /^upd-(on|off):([a-z][a-z0-9-]{1,23})$/.exec(data || '');
    const list = /^(?:\/updates(?:@\w+)?|\/start(?:@\w+)?\s+updates-all)$/.test(input);
    const stop = /^\/stopupdates(?:@\w+)?$/.test(input);
    if (!matches && !changed && !list && !stop) return false;
    if (stop) {
      for (const row of store.all('shop_update_subs').filter(s => s.user === user && s.enabled)) {
        store.save('shop_update_subs', { ...row, enabled: false, updated: now() }, now());
      }
      say(tr('អ្នកបានបិទការទទួលដំណឹងផលិតផលទាំងអស់។', 'All product updates have been turned off.'));
      return true;
    }
    const key = matches?.[1] || changed?.[2];
    const selected = key && product(key);
    function prompt(item) {
      const enabled = store.get('shop_update_subs', subscription(item.id, user))?.enabled === true;
      return { text: item.name + ' · ' + (enabled ? tr('កំពុងទទួល', 'Subscribed') : tr('ទទួលដំណឹង', 'Subscribe')),
        callback_data: 'upd-' + (enabled ? 'off' : 'on') + ':' + item.id };
    }
    if (list) {
      const rows = productsList().filter(item => item.status === 'live' ||
        store.get('shop_update_subs', subscription(item.id, user))?.enabled).slice(0, 40);
      say(tr('ជ្រើសផលិតផលដែលអ្នកចង់ទទួលដំណឹងអំពីមុខងារថ្មី និងប្រូម៉ូសិន។',
        'Choose which products can send you release and promotion updates.'), rows.map(item => [prompt(item)]));
      return true;
    }
    if (changed?.[1] === 'off') {
      store.save('shop_update_subs', { id: subscription(key, user), product: key, user, enabled: false, updated: now() }, now());
      say(tr('បានបិទការទទួលដំណឹង។', 'Product updates turned off.'));
    } else if (!selected || selected.status !== 'live') {
      say(tr('ផលិតផលនេះមិនអាចទទួលដំណឹងបានទេ។', 'Updates are unavailable for this product.'));
    } else if (changed) {
      store.save('shop_update_subs', { id: subscription(key, user), product: key, user, enabled: true, updated: now() }, now());
      say(tr('បានបើកដំណឹងសម្រាប់ ', 'Subscribed to updates for ') + selected.name + '.', [[prompt(selected)]]);
    } else {
      say(selected.name + '\n' + tr('ទទួលដំណឹងមុខងារថ្មី និងប្រូម៉ូសិនក្នុង Bot Chat។',
        'Receive release and promotion updates in this bot chat.'), [[prompt(selected)]]);
    }
    return true;
  }

  return {
    handle, saveDraft, queue, queueTest, channel, salesChat,
    url,
    preview(id) {
      const row = typeof id === 'string' && ID.test(id) && store.get('shop_updates', id);
      return row ? view(row) : null;
    },
    history: user => owner(user) ? store.all('shop_updates')
      .sort((a, b) => b.created - a.created).slice(0, 20).map(view) : null,
    isSubscribed: (key, user) => store.get('shop_update_subs', subscription(key, user))?.enabled === true,
  };
}

export async function runShopUpdate({ store, bot, telegram, now }, job) {
  const delivery = store.get('shop_update_deliveries', job.payload.id);
  if (!delivery || !['queued', 'sending'].includes(delivery.state)) {
    store.finish(job, 'done', now());
    return;
  }
  const update = store.get('shop_updates', delivery.campaign);
  if (!update) {
    store.finish(job, 'done', now());
    return;
  }
  const finish = state => store.transaction(() => {
    const current = store.get('shop_updates', update.id);
    store.save('shop_update_deliveries', { ...delivery, state }, now());
    if (!delivery.test) {
      const remaining = current.remaining - 1;
      store.save('shop_updates', { ...current, [state]: current[state] + 1,
        remaining, state: remaining === 0 ? 'done' : 'queued' }, now());
    }
    store.finish(job, 'done', now());
  });

  // A crash after the request left the process can leave a message already delivered.
  if (delivery.state === 'sending') return finish('uncertain');
  const keys = productIds(update);
  const allLive = () => keys.every(key => bot.shop.isLive(key));
  if (!allLive() || (!delivery.test && !delivery.channel &&
      !keys.some(key => bot.shop.updates.isSubscribed(key, delivery.user)))) return finish('skipped');

  const channelLayout = !delivery.test && ['channel','group'].includes(update.destination);
  const english = !channelLayout && store.get('preferences', delivery.user)?.language === 'en';
  const multiple = keys.length > 1;
  const link = bot.shop.deepLink(multiple ? 'catalog' : update.product);
  const buttons = link ? [[{ text: 'Open', url: link }]] : [];
  if (update.channelLink) buttons.push([{ text: channelLayout || english ? 'Open channel' : 'បើក Channel', url: update.channelLink }]);
  if (!channelLayout) {
    const manage = bot.shop.deepLink('updates-all');
    if (multiple && manage) buttons.push([{ text: english ? 'Manage updates' : 'គ្រប់គ្រងការទទួលដំណឹង', url: manage }]);
    if (!multiple) buttons.push([{ text: english ? 'Stop these updates' : 'ឈប់ទទួលដំណឹង', callback_data: 'upd-off:' + update.product }]);
  }
  const retry = error => {
    store.transaction(() => {
      store.save('shop_update_deliveries', { ...delivery, state: 'queued' }, now());
      const retryAt = now() + Math.max(1000, (error.retryAfter || 5) * 1000);
      store.setCounter('shop-update-pause-until', retryAt);
      store.finish(job, 'pending', retryAt);
    });
  };
  if (delivery.channel) {
    const isGroup = update.destination === 'group';
    if (delivery.channel !== (isGroup ? update.groupTarget : (update.channelTarget || bot.shop.updates.channel))) return finish('skipped');
    try {
      const chat = await telegram('getChat', { chat_id: delivery.channel }, { timeout: 8000 });
      if (isGroup ? !['group','supergroup'].includes(chat?.type) : chat?.type !== 'channel') return finish('failed');
      if (isGroup && String(chat?.id) === String(bot.shop.updates.salesChat || '')) return finish('failed');
    } catch (error) {
      if ((!error.status || error.status >= 500 || error.status === 429) && job.attempts < 5) return retry(error);
      return finish('failed');
    }
    if (!allLive()) return finish('skipped');
  }
  store.save('shop_update_deliveries', { ...delivery, state: 'sending' }, now());
  const text = [heading(update), update.text].filter(Boolean).join('\n\n');
  const video = update.videoFileId || update.videoUrl;
  const message = video ? { video, caption: text, supports_streaming: true } :
    update.photo ? { photo: update.photo, caption: text } :
    { text, link_preview_options: { is_disabled: true } };
  try {
    await telegram(video ? 'sendVideo' : update.photo ? 'sendPhoto' : 'sendMessage', {
      chat_id: delivery.user, ...message, reply_markup: { inline_keyboard: buttons },
    }, { timeout: 8000 });
  } catch (error) {
    if (error.status === 429 && job.attempts < 5) return retry(error);
    return finish(error.status >= 400 && error.status < 500 ? 'failed' : 'uncertain');
  }
  return finish('sent');
}
