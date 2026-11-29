export const telegram = window.Telegram?.WebApp;

function supported(version) {
  return Boolean(telegram) &&
    (typeof telegram.isVersionAtLeast !== 'function' || telegram.isVersionAtLeast(version));
}

export function haptic() {
  if (!supported('6.1')) return;
  try { telegram.HapticFeedback?.impactOccurred?.('light'); }
  catch { /* Haptics are optional. */ }
}

export async function confirmAction(message) {
  if (supported('6.2') && typeof telegram.showConfirm === 'function') {
    try {
      return await new Promise(resolve => telegram.showConfirm(message, resolve));
    } catch { /* The browser dialog covers unsupported clients. */ }
  }
  return window.confirm(message);
}

export async function openInvoice(url) {
  if (!supported('6.1') || typeof telegram.openInvoice !== 'function') return null;
  try {
    return await new Promise(resolve => telegram.openInvoice(url, resolve));
  } catch {
    return null;
  }
}

export function bindDialog(dialog) {
  if (!dialog) return;
  const close = () => { if (dialog.open) dialog.close(); };
  if (supported('6.1') && telegram.BackButton) {
    let registered = false;
    dialog.addEventListener('shop:opened', () => {
      if (!registered) telegram.BackButton.onClick?.(close);
      registered = true;
      telegram.BackButton.show?.();
    });
    dialog.addEventListener('close', () => {
      if (dialog.open) return;
      telegram.BackButton.offClick?.(close);
      registered = false;
      telegram.BackButton.hide?.();
    });
  }
  let outside = false;
  const onBackdrop = event => {
    if (event.target !== dialog) return false;
    const bounds = dialog.getBoundingClientRect();
    return event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom;
  };
  dialog.addEventListener('pointerdown', event => { outside = onBackdrop(event); });
  dialog.addEventListener('click', event => {
    if (outside && onBackdrop(event)) close();
    outside = false;
  });
}

export function syncTheme() {
  const scheme = window.matchMedia('(prefers-color-scheme: dark)');
  const apply = () => {
    const active = telegram?.initData || Object.keys(telegram?.themeParams || {}).length;
    document.documentElement.dataset.theme = active && telegram.colorScheme
      ? telegram.colorScheme : scheme.matches ? 'dark' : 'light';
  };
  apply();
  telegram?.onEvent?.('themeChanged', apply);
  scheme.addEventListener?.('change', apply);
}
