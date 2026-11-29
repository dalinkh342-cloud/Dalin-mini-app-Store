import { state, t, api, element, button, sheet, badge, field, formButton, navigate, confirmAction } from './ui-core.js';
function startChat(p) {
  const panel = sheet('contact'), form = element('form');
  if (p) panel.append(element('h3', p.name));
  form.append(field('chatText', 'text', { tag: 'textarea', required: true, maxLength: 1600 }));
  formButton(form, 'send', async data => {
    const thread = await api('shop-open-thread', { ...data, product: p?.id || 'general' }, true);
    await navigate('messages');
    await openThread(thread.id);
  });
  panel.append(form);
}
function threadList(body, rows) {
  if (state.currentFilter) body.append(button('allRecords', () => navigate('messages')));
  body.append(element('h1', t('messages')), button('refresh', () => navigate('messages', state.currentFilter)));
  if (!rows.length) body.append(element('p', t('empty'), 'shop-note'));
  for (const row of rows) {
    const card = element('article', undefined, 'shop-row');
    const heading = element('div', undefined, 'shop-row-heading');
    heading.append(element('h3', row.name + ' · ' + row.id), badge(row.status === 'open' ? 'open' : 'closed'));
    card.append(heading, button('openChat', () => openThread(row.id)));
    body.append(card);
  }
}
async function openThread(id) {
  const data = await api('shop-thread', { id });
  const panel = sheet('messages');
  panel.append(element('h3', data.thread.name + ' · ' + id));
  const log = element('div', undefined, 'shop-chat');
  log.setAttribute('role', 'log');
  for (const m of data.messages) log.append(element('div', m.text, 'shop-bubble' + (m.fromBuyer ? ' buyer' : '')));
  panel.append(log);
  log.scrollTop = log.scrollHeight;
  requestAnimationFrame(() => { log.scrollTop = log.scrollHeight; });
  if (data.thread.status === 'open') {
    const form = element('form');
    form.append(field('chatText', 'text', { tag: 'textarea', required: true, maxLength: 1600 }));
    formButton(form, 'send', async draft => { await api('shop-message', { id, ...draft }, true); await openThread(id); });
    panel.append(form);
  }
  const actions = element('div', undefined, 'shop-actions');
  actions.append(button('refresh', () => openThread(id)));
  if (state.session.seller && data.thread.status === 'open') actions.append(button('closeThread', async () => {
    if (!await confirmAction(t('confirmCloseThread'))) return;
    await api('shop-close-thread', { id }, true);
    await openThread(id);
  }));
  panel.append(actions);
}
export { startChat, threadList };
