// Smart Update Notification, "Remind Me Later" Snooze & Scheduled Safe Auto-Update Engine
// Pure module (no ../store.js or ../components/* imports) so both Browser PWA, Desktop Server,
// and Node.js automated test suites can import and verify every state transition cleanly.

export const AUTO_UPDATE_KEY = 'bharat_auto_update_enabled';
export const SNOOZE_MINS_KEY = 'bharat_update_snooze_mins';
export const SNOOZE_UNTIL_KEY = 'bharat_update_snooze_until';
export const SNOOZE_VERSION_KEY = 'bharat_update_snooze_version';
export const FIRST_SEEN_AT_KEY = 'bharat_update_first_seen_at';
export const FIRST_SEEN_VER_KEY = 'bharat_update_first_seen_ver';
export const DISMISSED_UPDATE_KEY = 'freegstbill_dismissedUpdate';
export const SMART_UPDATE_EVENT = 'fgsb:smart-update-changed';

export const SNOOZE_DURATION_OPTIONS = [
  { mins: 15, label: '15 minutes' },
  { mins: 30, label: '30 minutes (Recommended)' },
  { mins: 60, label: '1 hour' },
  { mins: 120, label: '2 hours' },
];

function readStorage(key) {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    if (value === null || value === undefined) {
      globalThis.localStorage?.removeItem(key);
    } else {
      globalThis.localStorage?.setItem(key, String(value));
    }
  } catch { /* ignore private mode */ }
}

function emitSmartUpdateChanged(detail = {}) {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(new CustomEvent(SMART_UPDATE_EVENT, { detail }));
    } catch { /* ignore */ }
  }
}

export function isAutoUpdateEnabled() {
  const raw = readStorage(AUTO_UPDATE_KEY);
  return raw === null ? true : raw !== '0' && raw !== 'false';
}

export function setAutoUpdateEnabled(enabled) {
  const on = Boolean(enabled);
  writeStorage(AUTO_UPDATE_KEY, on ? '1' : '0');
  emitSmartUpdateChanged({ autoUpdateEnabled: on });
  return on;
}

export function getUpdateSnoozeMinutes() {
  const raw = Number(readStorage(SNOOZE_MINS_KEY));
  if ([15, 30, 60, 120].includes(raw)) return raw;
  return 30;
}

export function setUpdateSnoozeMinutes(mins) {
  const clean = [15, 30, 60, 120].includes(Number(mins)) ? Number(mins) : 30;
  writeStorage(SNOOZE_MINS_KEY, clean);
  emitSmartUpdateChanged({ snoozeMinutes: clean });
  return clean;
}

export function recordUpdateFirstSeen(version, now = Date.now()) {
  const ver = String(version || 'sw-ready');
  const existingVer = readStorage(FIRST_SEEN_VER_KEY);
  const existingAt = Number(readStorage(FIRST_SEEN_AT_KEY));
  if (existingVer === ver && Number.isFinite(existingAt) && existingAt > 0) {
    return existingAt;
  }
  writeStorage(FIRST_SEEN_VER_KEY, ver);
  writeStorage(FIRST_SEEN_AT_KEY, now);
  return now;
}

export function snoozeUpdateNotification(version, customMinutes, now = Date.now()) {
  const ver = String(version || 'sw-ready');
  const minutes = customMinutes != null
    ? Math.max(1, Number(customMinutes) || getUpdateSnoozeMinutes())
    : getUpdateSnoozeMinutes();
  const snoozeUntil = now + minutes * 60 * 1000;
  writeStorage(SNOOZE_VERSION_KEY, ver);
  writeStorage(SNOOZE_UNTIL_KEY, snoozeUntil);
  emitSmartUpdateChanged({ snoozedVersion: ver, snoozeUntil, minutes });
  return { version: ver, snoozeUntil, minutes };
}

export function clearUpdateSnooze() {
  writeStorage(SNOOZE_VERSION_KEY, null);
  writeStorage(SNOOZE_UNTIL_KEY, null);
  writeStorage(FIRST_SEEN_VER_KEY, null);
  writeStorage(FIRST_SEEN_AT_KEY, null);
  emitSmartUpdateChanged({ cleared: true });
}

export function getUpdateSnoozeState(version, now = Date.now()) {
  const ver = String(version || 'sw-ready');
  const snoozedVer = readStorage(SNOOZE_VERSION_KEY);
  const snoozeUntil = Number(readStorage(SNOOZE_UNTIL_KEY) || 0);
  if (!snoozedVer || snoozedVer !== ver || !Number.isFinite(snoozeUntil) || snoozeUntil <= 0) {
    return {
      hasSnoozeRecord: false,
      isSnoozed: false,
      snoozeExpired: false,
      snoozeUntil: 0,
      remainingMs: 0,
      remainingMinutes: 0,
    };
  }
  const remainingMs = Math.max(0, snoozeUntil - now);
  return {
    hasSnoozeRecord: true,
    isSnoozed: remainingMs > 0,
    snoozeExpired: remainingMs === 0,
    snoozeUntil,
    remainingMs,
    remainingMinutes: Math.ceil(remainingMs / 60000),
  };
}

export function shouldShowUpdatePrompt({ updateAvailable, latest, now = Date.now() } = {}) {
  if (!updateAvailable) return false;
  const ver = String(latest || 'sw-ready');
  if (readStorage(DISMISSED_UPDATE_KEY) === ver) return false;
  const snooze = getUpdateSnoozeState(ver, now);
  return !snooze.isSnoozed;
}

export function shouldTriggerScheduledAutoUpdate({
  updateAvailable,
  latest,
  hasUnsaved = false,
  now = Date.now(),
} = {}) {
  if (!updateAvailable || hasUnsaved) return false;
  if (!isAutoUpdateEnabled()) return false;
  const ver = String(latest || 'sw-ready');
  if (readStorage(DISMISSED_UPDATE_KEY) === ver) return false;

  const snooze = getUpdateSnoozeState(ver, now);
  if (snooze.isSnoozed) return false;
  // Case 1: User clicked "Remind Me Later" and the snooze window has now elapsed -> auto-update safely!
  if (snooze.snoozeExpired) return true;

  // Case 2: Update notification sat unanswered past the configured grace period -> auto-update safely when idle!
  const firstSeenAt = recordUpdateFirstSeen(ver, now);
  const graceMs = getUpdateSnoozeMinutes() * 60 * 1000;
  return now - firstSeenAt >= graceMs;
}
