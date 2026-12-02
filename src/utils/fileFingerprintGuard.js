// File Fingerprint Deduplication Guard (v6.2.0)
// Prevents accidental double-import of GSTR-2B JSON, Bank Statement CSVs,
// Tally XML / Vyapar Excel sheets, AIS/26AS JSON, and .bharatca packages.

export const IMPORT_FINGERPRINTS_KEY = 'bharatgst_import_fingerprints_v1';
const MAX_STORED_FINGERPRINTS = 120;

export function fastContentHash(sample = '') {
  const str = String(sample || '');
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/**
 * Builds a deterministic file fingerprint (`scope::name:size:lastModified` + optional content hash).
 */
export async function readFileContentSample(file, sampleBytes = 2048) {
  if (!file || typeof file.slice !== 'function' || typeof TextDecoder === 'undefined') return '';
  const size = Math.max(0, Number(file.size) || 0);
  try {
    const decode = async (blob) => new TextDecoder().decode(await blob.arrayBuffer());
    if (size <= sampleBytes * 2) return decode(file.slice(0, size));
    const [head, tail] = await Promise.all([
      decode(file.slice(0, sampleBytes)),
      decode(file.slice(Math.max(0, size - sampleBytes), size)),
    ]);
    return `${head}|${tail}`;
  } catch {
    return '';
  }
}

export function computeFileFingerprint(file, { scope = 'general', contentSample = '' } = {}) {
  const name = String(file?.name || 'unnamed').trim();
  const size = Number(file?.size ?? String(contentSample || '').length) || 0;
  const lastModified = Number(file?.lastModified || 0) || 0;
  const base = `${scope}::${name}:${size}:${lastModified}`;
  if (contentSample) {
    const headTail = contentSample.length > 4096
      ? `${contentSample.slice(0, 2048)}|${contentSample.slice(-2048)}`
      : contentSample;
    return `${base}:${fastContentHash(headTail)}`;
  }
  return base;
}

/**
 * Filters a batch of incoming files against already-selected files (dedupe batch).
 */
export function dedupeIncomingFiles(existingFiles = [], incomingFiles = [], scope = 'general') {
  const seen = new Set(existingFiles.map((f) => computeFileFingerprint(f, { scope })));
  const unique = [];
  const duplicates = [];
  for (const file of incomingFiles) {
    const fp = computeFileFingerprint(file, { scope });
    if (seen.has(fp)) {
      duplicates.push(file);
    } else {
      seen.add(fp);
      unique.push(file);
    }
  }
  return { unique, duplicates };
}

export function readImportHistory() {
  try {
    const raw = JSON.parse(globalThis.localStorage?.getItem(IMPORT_FINGERPRINTS_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function checkDuplicateFileImport(file, { scope = 'general', contentSample = '' } = {}) {
  const fingerprint = computeFileFingerprint(file, { scope, contentSample });
  const history = readImportHistory();
  // Match either exact fingerprint OR same scope + content hash + file size (even if renamed)
  const parts = fingerprint.split(':');
  const contentSig = contentSample ? parts[parts.length - 1] : '';
  const size = Number(file?.size ?? String(contentSample || '').length) || 0;

  const previous = history.find((entry) => {
    if (entry.fingerprint === fingerprint) return true;
    if (contentSig && entry.scope === scope && entry.size === size && entry.contentSig === contentSig) {
      return true;
    }
    return false;
  });

  return {
    isDuplicate: Boolean(previous),
    fingerprint,
    previous: previous || null,
  };
}

export function recordFileImport(file, { scope = 'general', contentSample = '', summary = '' } = {}) {
  const fingerprint = computeFileFingerprint(file, { scope, contentSample });
  const parts = fingerprint.split(':');
  const contentSig = contentSample ? parts[parts.length - 1] : '';
  const entry = {
    fingerprint,
    scope,
    fileName: String(file?.name || 'file'),
    size: Number(file?.size ?? String(contentSample || '').length) || 0,
    contentSig,
    summary: String(summary || '').slice(0, 140),
    importedAt: new Date().toISOString(),
  };

  const filtered = readImportHistory().filter((x) => x.fingerprint !== fingerprint);
  const next = [entry, ...filtered].slice(0, MAX_STORED_FINGERPRINTS);
  try {
    globalThis.localStorage?.setItem(IMPORT_FINGERPRINTS_KEY, JSON.stringify(next));
  } catch { /* ignore */ }
  return entry;
}

export function clearImportFingerprintHistory(scope = '') {
  try {
    if (!scope) {
      globalThis.localStorage?.removeItem(IMPORT_FINGERPRINTS_KEY);
      return;
    }
    const kept = readImportHistory().filter((x) => x.scope !== scope);
    globalThis.localStorage?.setItem(IMPORT_FINGERPRINTS_KEY, JSON.stringify(kept));
  } catch { /* ignore */ }
}
