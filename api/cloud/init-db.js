// Vercel Serverless Function: POST /api/cloud/init-db
import { handleVercelApi } from '../index.js';
export default function handler(req, res) {
  return handleVercelApi(req, res, { routeOverride: '/api/cloud/init-db' });
}
