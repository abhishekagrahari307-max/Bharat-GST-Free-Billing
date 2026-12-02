// Vercel Serverless Function: GET/PUT/POST /api/cloud/r2/[key]
import { handleVercelApi } from '../../index.js';
export default function handler(req, res) {
  const key = req.query?.key || '';
  return handleVercelApi(req, res, { routeOverride: `/api/cloud/r2/${encodeURIComponent(String(key))}` });
}
