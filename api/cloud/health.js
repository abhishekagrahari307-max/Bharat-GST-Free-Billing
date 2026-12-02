// Vercel Serverless Function: GET /api/cloud/health
import { handleVercelApi } from '../index.js';
export default function handler(req, res) {
  return handleVercelApi(req, res, { routeOverride: '/api/cloud/health' });
}
