export const MODE_KEY = 'bharatgst_ui_mode'; // 'SHOP' | 'PRO'

export const SHOP_POS_ALLOWED_IDS = ['dashboard', 'new', 'inventory', 'clients', 'gst-calculator', 'connect-sync', 'p2psync', 'newfeatures'];

export function getSavedWorkspaceMode() {
  try {
    const v = globalThis.localStorage?.getItem(MODE_KEY);
    // A first-time owner lands in the focused workspace; existing PRO choices stay respected.
    return v === 'PRO' ? 'PRO' : 'SHOP';
  } catch {
    return 'PRO';
  }
}

