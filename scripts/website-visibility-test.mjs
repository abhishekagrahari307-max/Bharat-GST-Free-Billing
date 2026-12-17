import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://abhishekagrahari307-max.github.io/Bharat-GST-Free-Billing';
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const ok = (condition, message) => assert.ok(condition, message);

for (const htmlPath of ['index.html', 'src/index.html']) {
  const html = read(htmlPath);
  ok(/<title>Bharat GST Free Billing — GST Billing, Inventory &amp; Business Accounting<\/title>/.test(html), `${htmlPath}: clear page title`);
  ok(/<meta name="description" content="Free, offline-first GST billing/.test(html), `${htmlPath}: human-readable description`);
  ok(html.includes(`<link rel="canonical" href="${SITE}/"`), `${htmlPath}: canonical URL`);
  ok(html.includes('<link rel="sitemap" type="application/xml" href="./sitemap.xml"'), `${htmlPath}: sitemap discoverability link`);
  ok(html.includes('<link rel="alternate" type="text/plain" href="./llms.txt"'), `${htmlPath}: llms.txt alternate link`);
  for (const tag of [
    'property="og:type"', 'property="og:title"', 'property="og:description"',
    'property="og:image"', 'property="og:image:alt"', 'property="og:url"',
    'name="twitter:card"', 'name="twitter:title"', 'name="twitter:description"',
    'name="twitter:image"', 'name="twitter:image:alt"',
  ]) ok(html.includes(tag), `${htmlPath}: ${tag}`);
  ok(html.includes(`${SITE}/og-banner.png`), `${htmlPath}: canonical social image URL`);
  ok(fs.existsSync(path.join(ROOT, 'public', 'og-banner.png')), 'social image exists in public assets');
  const jsonLd = html.match(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/);
  ok(jsonLd, `${htmlPath}: SoftwareApplication structured data exists`);
  assert.equal(JSON.parse(jsonLd[1])['@type'], 'SoftwareApplication', `${htmlPath}: valid SoftwareApplication JSON-LD`);
}

const robots = read('robots.txt');
assert.equal(robots, read('public/robots.txt'), 'published and public robots files stay in sync');
ok(robots.includes('Allow: /'), 'public pages remain crawlable');
ok(robots.includes('Disallow: /api/'), 'API paths are excluded from crawler discovery (not treated as an access-control layer)');
ok(robots.includes(`Sitemap: ${SITE}/sitemap.xml`), 'robots.txt points to the canonical sitemap');

const sitemap = read('sitemap.xml');
assert.equal(sitemap, read('public/sitemap.xml'), 'published and public sitemaps stay in sync');
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
assert.ok(urls.length > 5, 'sitemap contains the app, policy and guide pages');
assert.equal(new Set(urls).size, urls.length, 'sitemap has no duplicate URLs');
assert.ok(!urls.some((url) => url.endsWith('/llms.txt')), 'llms.txt is linked separately, not submitted as an indexable HTML page');
for (const url of urls) {
  ok(url.startsWith(`${SITE}/`), `sitemap URL uses canonical origin: ${url}`);
  const pathname = new URL(url).pathname.replace('/Bharat-GST-Free-Billing/', '');
  const localPath = pathname.endsWith('/') ? `${pathname}index.html` : pathname;
  const existsInRoot = fs.existsSync(path.join(ROOT, localPath));
  const existsInPublic = fs.existsSync(path.join(ROOT, 'public', localPath));
  ok(existsInRoot || existsInPublic, `sitemap URL resolves to a published file: ${url}`);
}

const seoLanding = read('public/gst-billing-software.html');
ok(seoLanding.includes('<title>Free GST Billing Software for India | Bharat GST Free Billing</title>'), 'dedicated GST software landing page has a search-focused title');
ok(seoLanding.includes('rel="canonical" href="https://abhishekagrahari307-max.github.io/Bharat-GST-Free-Billing/gst-billing-software.html"'), 'dedicated GST software page has a canonical URL');
ok(seoLanding.includes('Free app kholein') && seoLanding.includes('./?view=new'), 'animated landing page CTA opens the real billing app');
ok(seoLanding.includes('Actual app') && seoLanding.includes('illustrative—not tax advice'), 'page distinguishes live app workflows from illustrative website visuals');
const seoSchemas = [...seoLanding.matchAll(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/g)].map((match) => JSON.parse(match[1]));
assert.ok(seoSchemas.some((schema) => schema['@type'] === 'SoftwareApplication'), 'landing page has SoftwareApplication structured data');
assert.ok(seoSchemas.some((schema) => schema['@type'] === 'FAQPage'), 'landing page has FAQ structured data');
ok(urls.includes(`${SITE}/gst-billing-software.html`), 'dedicated GST landing page is included in sitemap');

const llms = read('llms.txt');
assert.equal(llms, read('public/llms.txt'), 'root and public llms.txt stay in sync');
for (const url of [`${SITE}/`, `${SITE}/gst-billing-software.html`, `${SITE}/user-guide/`, 'https://github.com/abhishekagrahari307-max/Bharat-GST-Free-Billing']) {
  ok(llms.includes(url), `llms.txt links to ${url}`);
}

const publisher = read('scripts/publish-static-pages.mjs');
ok(publisher.includes("const marketingPages = ['gst-billing-software.html']"), 'static publisher adds the marketing page to generated sitemaps');
ok(publisher.includes('Disallow: /api/'), 'static publisher emits the API crawl rule');
assert.ok(!publisher.includes('`  <url><loc>${SITE_ORIGIN}/llms.txt'), 'static publisher does not add llms.txt to the sitemap');

console.log('Website visibility tests passed (metadata, JSON-LD, Open Graph, sitemap, robots, llms.txt)');
