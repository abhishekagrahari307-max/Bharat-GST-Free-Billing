export const BROWSER_CLIENTS_KEY = 'bharat_gst_browser_clients_v1';

const cleanString = (value) => (typeof value === 'string' ? value.trim() : value);
const clientNameKey = (name) => String(name || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase();

export function createBrowserClientStore(storage, { now = () => new Date().toISOString(), makeId } = {}) {
  const idFactory = makeId || (() => globalThis.crypto?.randomUUID?.() || `cli_local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  const read = () => {
    try {
      const parsed = JSON.parse(storage?.getItem(BROWSER_CLIENTS_KEY) || '[]');
      return Array.isArray(parsed) ? parsed.filter((row) => row && typeof row === 'object' && String(row.name || '').trim()) : [];
    } catch {
      return [];
    }
  };
  const write = (rows) => {
    try {
      if (!storage?.setItem) throw new Error('Browser storage is unavailable.');
      storage.setItem(BROWSER_CLIENTS_KEY, JSON.stringify(rows));
    } catch (error) {
      throw new Error(`Could not save this client on this device: ${error?.message || 'browser storage is full or blocked'}`);
    }
  };

  return {
    list: () => read().sort((a, b) => String(a.name).localeCompare(String(b.name))),
    save(client) {
      const name = cleanString(client?.name);
      if (!name) throw new Error('Client name is required.');
      const rows = read();
      const existing = rows.find((row) => client.id && row.id === client.id);
      const saved = {
        ...(existing || {}),
        ...client,
        name,
        id: client.id || existing?.id || idFactory(),
        localOnly: true,
        localUpdatedAt: now(),
      };
      const next = existing
        ? rows.map((row) => row.id === existing.id ? saved : row)
        : [...rows, saved];
      write(next);
      return saved;
    },
    remove(id) {
      const rows = read();
      write(rows.filter((row) => row.id !== id));
      return rows.length !== read().length;
    },
  };
}

export function mergeBrowserAndServerClients(serverClients = [], browserClients = []) {
  const result = Array.isArray(serverClients) ? serverClients.map((client) => ({ ...client })) : [];
  for (const local of Array.isArray(browserClients) ? browserClients : []) {
    const match = result.find((client) => (local.id && client.id === local.id)
      || clientNameKey(client.name) === clientNameKey(local.name));
    if (!match) result.push({ ...local });
    else {
      // The durable server copy is authoritative where filled; preserve only
      // missing fields from a browser-draft copy.
      for (const [key, value] of Object.entries(local)) {
        if ((match[key] === undefined || match[key] === null || match[key] === '') && value !== '') match[key] = value;
      }
    }
  }
  return result.sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
}

export function isClientApiUnavailable(error) {
  return error instanceof TypeError
    || error instanceof SyntaxError
    || [404, 405].includes(Number(error?.status))
    || /failed to fetch|networkerror|network request failed|unknown api endpoint/i.test(String(error?.message || ''));
}
