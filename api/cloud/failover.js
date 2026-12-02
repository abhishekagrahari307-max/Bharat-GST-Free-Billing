// Vercel Serverless Function: GET /api/cloud/failover
import { handleVercelApi } from '../index.js';
export default function handler(req, res) {
  return handleVercelApi(req, res, { routeOverride: '/api/cloud/failover' });
}
