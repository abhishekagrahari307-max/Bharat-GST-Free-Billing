export const CONNECT_CLOSED_KEY = 'bharatgst_connect_group_closed';
export const CONNECT_HIDDEN_KEY = 'bharatgst_connect_group_hidden';
export const CONNECT_SLOT_KEY = 'bharatgst_connect_group_slot';
export const CONNECT_PREFS_EVENT = 'fgsb:connect-group-changed';

export function readConnectPrefs() {
  try {
    const slotRaw = Number(localStorage.getItem(CONNECT_SLOT_KEY));
    return {
      closed: localStorage.getItem(CONNECT_CLOSED_KEY) === '1',
      hidden: localStorage.getItem(CONNECT_HIDDEN_KEY) === '1',
      slot: Number.isFinite(slotRaw) && localStorage.getItem(CONNECT_SLOT_KEY) !== null ? slotRaw : -1,
    };
  } catch {
    return { closed: false, hidden: false, slot: -1 };
  }
}

export function writeConnectPrefs(patch = {}) {
  const cur = readConnectPrefs();
  const next = { ...cur, ...patch };
  try {
    localStorage.setItem(CONNECT_CLOSED_KEY, next.closed ? '1' : '0');
    localStorage.setItem(CONNECT_HIDDEN_KEY, next.hidden ? '1' : '0');
    if (next.slot === -1 || next.slot == null) localStorage.removeItem(CONNECT_SLOT_KEY);
    else localStorage.setItem(CONNECT_SLOT_KEY, String(next.slot));
    window.dispatchEvent(new CustomEvent(CONNECT_PREFS_EVENT, { detail: next }));
  } catch { /* ignore */ }
  return next;
}

