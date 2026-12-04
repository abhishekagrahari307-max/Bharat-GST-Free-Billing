import { createBrowserClientStore, isClientApiUnavailable, mergeBrowserAndServerClients } from './browserClientStore.js';

export function createClientPersistence({ apiFetch, storage }) {
  const browserClients = createBrowserClientStore(storage);
  return {
    async saveClient(client) {
      try {
        const response = await apiFetch('/api/clients', { method: 'POST', body: JSON.stringify(client) });
        if (response?.id) client.id = response.id;
        return client;
      } catch (error) {
        if (!isClientApiUnavailable(error)) throw error;
        return browserClients.save(client);
      }
    },
    async getAllClients() {
      try {
        const serverClients = await apiFetch('/api/clients');
        return mergeBrowserAndServerClients(serverClients, browserClients.list());
      } catch (error) {
        if (!isClientApiUnavailable(error)) throw error;
        return browserClients.list();
      }
    },
    async deleteClient(id) {
      try {
        const response = await apiFetch(`/api/clients/${encodeURIComponent(id)}`, { method: 'DELETE' });
        browserClients.remove(id);
        return response;
      } catch (error) {
        if (!isClientApiUnavailable(error)) throw error;
        return browserClients.remove(id);
      }
    },
  };
}
