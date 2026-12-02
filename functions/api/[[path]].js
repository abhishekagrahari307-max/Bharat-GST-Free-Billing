// Cloudflare Pages Functions catch-all adapter (`/api/*`)
// Allows GitHub -> Cloudflare Pages auto-deployments to use the exact same
// D1, R2, and Free AI Gateway logic as standalone Cloudflare Workers (`wrangler.toml`).
import { handleApiRequest } from '../../cloudflare/worker.js';

export async function onRequest(context) {
  return handleApiRequest(context.request, context.env);
}
