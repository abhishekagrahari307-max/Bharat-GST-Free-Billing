// Vercel Serverless Function: POST /api/ai/chat
import { handleVercelApi } from '../index.js';
export default function handler(req, res) {
  return handleVercelApi(req, res, { routeOverride: '/api/ai/chat' });
}
