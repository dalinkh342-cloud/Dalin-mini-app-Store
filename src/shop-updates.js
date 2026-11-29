import { randomBytes } from 'node:crypto';

const PRODUCT = /^[a-z][a-z0-9-]{1,23}$/;
const ID = /^[a-f0-9]{16}$/;
const subscription = (product, user) => product + ':' + user;

export function createShopUpdates({ store, product, productsList, language, owner, deepLink, now }) {
  const audience = key => store.all('shop_update_subs').filter(row => row.product === key && row.enabled);
  const url = key => deepLink('updates_' + key);
  const view = row => ({
    ...row,
    audience: row.state === 'draft' ? audience(row.product).length : row.total,
    subscribeUrl: product(row.product)?.status === 'live' ? url(row.product) : '',
  });

  function saveDraft(body) {
    const selected = typeof body.product === 'string' && PRODUCT.test(body.product) && product(body.product);
    const message = typeof body.text === 'string' ? body.text.trim() : '';
    if (!selected || selected.status !== 'live' || !message || message.length > 2400) return null;
    return view(store.save('shop_updates', {
      id: randomBytes(8).toString('hex'), product: selected.id, name: selected.name,
      text: message, state: 'draft', created: now(),
    }, now()));
  }

  function queue(id, expected) {
    const draft = typeof id === 'string' && ID.test(id) && store.get('shop_updates', id);
    if (!draft) return ['not_found', 404];
    if (draft.state !== 'draft') return [null, view(draft)];
    const selected = product(draft.product);
    if (selected?.status !== 'live' || selected.name !== draft.name) return ['update_unavailable', 409];
    const recipients = audience(draft.product);
    if (!recipients.length) return ['update_no_audience', 409];
    if (expected !== recipients.length) return ['update_audience_changed', 409];
    const time = now();
    const current = store.save('shop_updates', {
      ...draft, state: 'queued', total: recipients.length, remaining: recipients.length,
      sent: 0, failed: 0, skipped: 0, uncertain: 0, queuedAt: time,
    }, time);
    for (const row of recipients) {
      const target = id + ':' + row.user;
      store.save('shop_update_deliveries', { id: target, campaign: id, user: row.user, state: 'queued' }, time);
      store.queue('shop-update', 'shop-update:' + target, { id: target }, time);
    }
    return [null, view(current)];
  }

  function handle({ user, input, data, say }) {
    const english = language(user) === 'en';
    const tr = (km, en) => english ? en : km;
    const matches = /^\/start(?:@\w+)?\s+updates_([a-z][a-z0-9-]{1,23})$/.exec(input);
    const changed = /^upd-(on|off):([a-z][a-z0-9-]{1,23})$/.exec(data || '');
    const list = /^\/updates(?:@\w+)?$/.test(input);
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
    handle, saveDraft, queue,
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
    const remaining = current.remaining - 1;
    store.save('shop_update_deliveries', { ...delivery, state }, now());
    store.save('shop_updates', { ...current, [state]: current[state] + 1,
      remaining, state: remaining === 0 ? 'done' : 'queued' }, now());
    store.finish(job, 'done', now());
  });

  // A crash after the request left the process can leave a message already delivered.
  if (delivery.state === 'sending') return finish('uncertain');
  if (!bot.shop.isLive(update.product) || !bot.shop.updates.isSubscribed(update.product, delivery.user)) return finish('skipped');

  store.save('shop_update_deliveries', { ...delivery, state: 'sending' }, now());
  const english = store.get('preferences', delivery.user)?.language === 'en';
  const link = bot.shop.deepLink(update.product);
  const buttons = link ? [[{ text: english ? 'View product' : 'មើលផលិតផល', url: link }]] : [];
  buttons.push([{ text: english ? 'Stop these updates' : 'ឈប់ទទួលដំណឹង', callback_data: 'upd-off:' + update.product }]);
  try {
    await telegram('sendMessage', {
      chat_id: delivery.user, text: update.name + '\n\n' + update.text,
      link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard: buttons },
    }, { timeout: 8000 });
  } catch (error) {
    if (error.status === 429 && job.attempts < 5) {
      store.transaction(() => {
        store.save('shop_update_deliveries', { ...delivery, state: 'queued' }, now());
        const retryAt = now() + Math.max(1000, (error.retryAfter || 5) * 1000);
        store.setCounter('shop-update-pause-until', retryAt);
        store.finish(job, 'pending', retryAt);
      });
      return;
    }
    return finish(error.status >= 400 && error.status < 500 ? 'failed' : 'uncertain');
  }
  return finish('sent');
}
