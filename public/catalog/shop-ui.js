import { state, tg, root, language, t, api, element, button, show, installNavigation } from './ui-core.js';
import { haptic, syncTheme } from './telegram-ui.js';
import { shopPage, productDetail } from './view-shop.js';

import { workspaceRoutes, workspaceFor, availableWorkspaces } from './workspace-nav.js';
let current = 'shop', screenVersion = 0;
const routes = {
  developer: {load:()=>import('./view-developer.js'),view:'developerPage',action:'shop-developer'},
  profile: { load: () => import('./view-orders.js'), view:'profilePage', action:'shop-profile' },
  myApps: { load: () => import('./view-orders.js'), view: 'myAppsPage', action: 'shop-my-apps' },
  messages: { load: () => import('./view-chat.js'), view: 'threadList', action: 'shop-threads' },
  owner: { load: () => import('./view-owner.js'), view: 'ownerPage', action: 'shop-admin' },
  orders: { load: () => import('./view-orders.js'), view: 'ordersPage', action: 'shop-orders' },
};
root.classList.add('shop-surface');

async function render(next = current, filter, refreshShop = true) {
  state.workspace = workspaceFor(next,state.workspace,state.session);
  if (!workspaceRoutes[state.workspace].includes(next)) next=workspaceRoutes[state.workspace][0];
  state.currentFilter = filter;
  current = next;
  const version = ++screenVersion;
  const tabs = element('nav', undefined, 'shop-tabs');
  tabs.setAttribute('aria-label', t('mainNavigation'));
  const switcher=element('label',t('workspace'),'workspace-switch');
  const select=element('select');
  for(const key of availableWorkspaces(state.session)){
    const option=element('option',t('workspace'+key[0].toUpperCase()+key.slice(1)));option.value=key;select.append(option);
  }
  select.value=state.workspace;switcher.append(select);
  select.onchange=()=>{state.workspace=select.value;render(workspaceRoutes[state.workspace][0]).catch(e=>show(e.message));};
  for (const key of workspaceRoutes[state.workspace]) {
    const item = button(key, () => { haptic(); return render(key); });
    item.setAttribute('aria-pressed', String(next === key));
    tabs.append(item);
  }
  const body = element('div', undefined, 'shop-flow');
  body.dataset.view = next;
  root.replaceChildren(switcher,tabs, body);
  const active = tabs.querySelector('[aria-pressed="true"]');
  if (active && active.getBoundingClientRect().right > tabs.getBoundingClientRect().right) {
    tabs.scrollLeft = tabs.scrollWidth - tabs.clientWidth;
  }
  show('');
  if (next === 'shop' && Array.isArray(state.session.products) && !refreshShop) {
    shopPage(body);
    return;
  }
  const loading = element('p', t('loading'), 'shop-note');
  loading.setAttribute('role', 'status');
  body.append(loading);
  try {
    if (next === 'shop') {
      const latest = await api('shop-session');
      if (version !== screenVersion) return;
      state.session = latest;
      body.replaceChildren();
      shopPage(body);
    } else {
      const route = routes[next];
      const [module, data] = await Promise.all([route.load(), api(route.action, next === 'owner' ? {} : { filter })]);
      if (version !== screenVersion) return;
      body.replaceChildren();
      module[route.view](body, data);
    }
  } catch (error) {
    if (version !== screenVersion) return;
    body.replaceChildren(button('refresh', () => render(next, filter)));
    show(error.message);
  }
}
installNavigation(render);
syncTheme();
language.addEventListener('change', async () => {
  const next = language.value;
  if (!state.session) return;
  try {
    await api('language', { language: next });
    state.lang = next;
    document.documentElement.lang = state.lang;
    await render(current, state.currentFilter);
  } catch (error) { language.value = state.lang; show(error.message); }
});
tg?.ready?.();
tg?.expand?.();
if (!tg?.initData) {
  root.querySelectorAll('button').forEach(item => { item.disabled = true; });
  show('openBot');
} else {
  root.querySelectorAll('button').forEach(item => { item.disabled = true; });
  root.replaceChildren(element('p', t('loading'), 'shop-note'));
  api('shop-session').then(async data => {
    state.session = data;
    state.lang = data.language;
    language.value = state.lang;
    document.documentElement.lang = state.lang;
    await render('shop', undefined, false);
    const target = new URLSearchParams(location.search).get('product');
    const item = state.session.products.find(p => p.id === target);
    if (item) productDetail(item);
  }).catch(error => { root.replaceChildren(); show(error.message); });
}
