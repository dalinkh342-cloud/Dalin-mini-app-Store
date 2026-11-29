import { state, t, api, element, button, sheet, badge, field, formButton, navigate, confirmAction, pageHeading, emptyState } from './ui-core.js';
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
  const staff=['owner','sales'].includes(state.workspace);
  body.append(pageHeading(staff?'workspaceAllMessages':'workspacePersonalMessages', 'messagesDescription', staff?button('refresh',()=>navigate('messages',state.currentFilter)):button('contact', () => startChat(), true)));
  const tools = element('div', undefined, 'shop-actions shop-page-tools');
  if (state.currentFilter) tools.append(button('allRecords', () => navigate('messages')));
  if(!staff)tools.append(button('refresh', () => navigate('messages', state.currentFilter)));
  if(tools.childElementCount)body.append(tools);
  if (!rows.length) {
    body.append(staff?emptyState('noChatsTitle','compactNoMessagesStaff',button('refresh',()=>navigate('messages',state.currentFilter))):emptyState('noChatsTitle', 'noChatsHelp', button('browseApps', () => navigate('shop'))));
    return;
  }
  for (const row of rows) {
    const card = element('article', undefined, 'shop-row shop-record shop-thread-row');
    const heading = element('div', undefined, 'shop-row-heading');
    heading.append(element('h3', row.name), badge(row.status === 'open' ? 'open' : 'closed'));
    card.append(heading, element('small', row.id, 'shop-record-ref'), button('openChat', () => openThread(row.id)));
    body.append(card);
  }
}
async function openThread(id) {
  const data = await api('shop-thread', { id });
  const panel = sheet('messages');
  const heading = element('div', undefined, 'shop-row-heading shop-thread-heading');
  heading.append(element('h3', data.thread.name + ' · ' + id), badge(data.thread.status === 'open' ? 'open' : 'closed'));
  panel.append(heading);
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
  if (state.session.seller && ['owner','sales'].includes(state.workspace) && data.thread.status === 'open') actions.append(button('closeThread', async () => {
    if (!await confirmAction(t('confirmCloseThread'))) return;
    await api('shop-close-thread', { id }, true);
    await openThread(id);
  }));
  panel.append(actions);
}
export { startChat, threadList };
