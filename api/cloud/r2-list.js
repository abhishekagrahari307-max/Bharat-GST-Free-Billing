// Vercel Serverless Function: GET /api/cloud/r2-list
import { handleVercelApi } from '../index.js';
export default function handler(req, res) {
  return handleVercelApi(req, res, { routeOverride: '/api/cloud/r2-list' });
}
