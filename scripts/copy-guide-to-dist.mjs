#!/usr/bin/env node
// Copies the generated 35-page User Guide (`docs-site/out/docs`) into `dist/user-guide`
// during `npm run build` so Vercel, Cloudflare Pages, Netlify, and Docker deployments
// all serve `/user-guide/` natively alongside GitHub Pages!
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DOCS_OUT = path.join(ROOT, 'docs-site', 'out', 'docs');
const FALLBACK_GUIDE = path.join(ROOT, 'user-guide');
const DIST_GUIDE = path.join(ROOT, 'dist', 'user-guide');

const src = fs.existsSync(DOCS_OUT) ? DOCS_OUT : (fs.existsSync(FALLBACK_GUIDE) ? FALLBACK_GUIDE : null);
if (src && fs.existsSync(path.join(ROOT, 'dist'))) {
  fs.rmSync(DIST_GUIDE, { recursive: true, force: true });
  fs.cpSync(src, DIST_GUIDE, { recursive: true });
  console.log(`✓ Copied User Guide -> dist/user-guide (${fs.readdirSync(DIST_GUIDE).length} entries)`);
}
