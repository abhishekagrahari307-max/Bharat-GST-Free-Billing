// Vercel Serverless Function: GET/POST /api/cloud/sync
import { handleVercelApi } from '../index.js';
export default function handler(req, res) {
  return handleVercelApi(req, res, { routeOverride: '/api/cloud/sync' });
}
