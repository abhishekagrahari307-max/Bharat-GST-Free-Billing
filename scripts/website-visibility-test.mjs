import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://abhishekagrahari307-max.github.io/Bharat-GST-Free-Billing';
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const ok = (condition, message) => assert.ok(condition, message);

for (const htmlPath of ['index.html', 'src/index.html']) {
  const html = read(htmlPath);
  ok(/<title>Free GST Billing Software India \| Bharat GST Free Billing<\/title>/.test(html), `${htmlPath}: concise, branded search title`);
  const description = html.match(/<meta name="description" content="([^"]+)"/)?.[1] || '';
  ok(description.startsWith('Create GST invoices, manage stock'), `${htmlPath}: useful search description`);
  ok(description.length >= 120 && description.length <= 160, `${htmlPath}: description length is concise (${description.length})`);
  ok(!html.includes('<meta name="keywords"'), `${htmlPath}: no ignored keyword-stuffing metadata`);
  const visibleFallback = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').toLowerCase();
  ok(visibleFallback.includes('free gst billing software for indian businesses'), `${htmlPath}: readable no-JavaScript content matches the page topic`);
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
  const schema = JSON.parse(jsonLd[1]);
  assert.equal(schema['@type'], 'SoftwareApplication', `${htmlPath}: valid SoftwareApplication JSON-LD`);
  ok(schema.description.includes('Free, open-source GST billing software for Indian businesses'), `${htmlPath}: structured data describes the real product accurately`);
  ok(schema.featureList.some((feature) => feature.includes('six-digit PIN')), `${htmlPath}: structured data reflects the current P2P PIN length`);
  ok(!schema.featureList.some((feature) => /4-digit PIN|zero-cve|guaranteed/i.test(feature)), `${htmlPath}: structured data avoids stale/absolute claims`);
}

assert.equal(read('src/boot-guard.js'), read('public/boot-guard.js'), 'the bundled boot guard stays synchronized with the public fallback copy');
assert.ok(/<script type="module" src="\.\/boot-guard\.js"><\/script>/.test(read('src/index.html')), 'the boot guard is a Vite module entry so it is bundled without a classic-script warning');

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
assert.ok(!sitemap.includes('<lastmod>'), 'sitemap does not claim every page changed on each build');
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
ok(seoLanding.includes('<title>Free GST Billing Software India | Bharat GST Free Billing</title>'), 'dedicated GST software landing page has a search-focused title');
const landingDescription = seoLanding.match(/<meta name="description" content="([^"]+)"/)?.[1] || '';
ok(landingDescription.length >= 120 && landingDescription.length <= 160, `marketing description is concise (${landingDescription.length})`);
ok(/<meta name="twitter:description" content="[^"]+">\s*<meta name="twitter:image"/s.test(seoLanding), 'marketing Twitter metadata has valid tag boundaries');
const landingText = seoLanding.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').toLowerCase();
ok(landingText.includes('free gst billing software for indian businesses'), 'marketing H1 clearly names the product and audience');
const landingCsp = seoLanding.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/i)?.[1] || '';
ok(landingCsp.includes("default-src 'none'") && landingCsp.includes("object-src 'none'") && landingCsp.includes("connect-src 'self'"), 'standalone landing page applies a restrictive CSP');
const allowedScriptHashes = new Set([...landingCsp.matchAll(/'((?:sha256|sha384|sha512)-[^']+)'/g)].map((match) => match[1]));
const executableScripts = [...seoLanding.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)]
  .filter(([, attrs]) => !/type\s*=\s*["']application\/ld\+json/i.test(attrs));
assert.ok(executableScripts.length > 0, 'marketing page has inline scripts protected by CSP hashes');
for (const [, , source] of executableScripts) {
  const hash = `sha256-${crypto.createHash('sha256').update(source).digest('base64')}`;
  ok(allowedScriptHashes.has(hash), `inline marketing script is authorized by its CSP hash (${hash})`);
}
ok(seoLanding.includes('rel="canonical" href="https://abhishekagrahari307-max.github.io/Bharat-GST-Free-Billing/gst-billing-software.html"'), 'dedicated GST software page has a canonical URL');
ok(seoLanding.includes('rel="sitemap" type="application/xml" href="./sitemap.xml"'), 'dedicated landing page links to the sitemap');
ok(seoLanding.includes('rel="alternate" type="text/plain" href="./llms.txt"'), 'dedicated landing page exposes optional llms.txt discovery metadata');
ok(seoLanding.includes('property="og:image:alt"') && seoLanding.includes('name="twitter:image:alt"'), 'dedicated landing page share image metadata has accessible alt text');
ok(seoLanding.includes('Free app kholein') && seoLanding.includes('./?view=new'), 'animated landing page CTA opens the real billing app');
ok(seoLanding.includes('Actual app') && seoLanding.includes('illustrative—not tax advice'), 'page distinguishes live app workflows from illustrative website visuals');
const seoSchemas = [...seoLanding.matchAll(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/g)].map((match) => JSON.parse(match[1]));
assert.ok(seoSchemas.some((schema) => schema['@type'] === 'SoftwareApplication'), 'landing page has SoftwareApplication structured data');
assert.ok(seoSchemas.some((schema) => schema['@type'] === 'FAQPage'), 'landing page has FAQ structured data');
ok(urls.includes(`${SITE}/gst-billing-software.html`), 'dedicated GST landing page is included in sitemap');

const llms = read('llms.txt');
assert.equal(llms, read('public/llms.txt'), 'root and public llms.txt stay in sync');
ok(llms.includes('not a search index') && llms.includes('does not guarantee'), 'llms.txt sets accurate expectations about AI discovery');
ok(llms.includes('Indian shops and small businesses') && llms.includes('does not submit returns'), 'llms.txt gives a concise and accurate product summary');
ok(!llms.includes('4-digit Counter PIN') && !llms.includes('Zero-CVE'), 'llms.txt avoids stale PIN and absolute security claims');
for (const url of [`${SITE}/`, `${SITE}/gst-billing-software.html`, `${SITE}/user-guide/`, 'https://github.com/abhishekagrahari307-max/Bharat-GST-Free-Billing']) {
  ok(llms.includes(url), `llms.txt links to ${url}`);
}

const publisher = read('scripts/publish-static-pages.mjs');
ok(publisher.includes("const marketingPages = ['gst-billing-software.html']"), 'static publisher adds the marketing page to generated sitemaps');
ok(publisher.includes('Disallow: /api/'), 'static publisher emits the API crawl rule');
assert.ok(!publisher.includes('`  <url><loc>${SITE_ORIGIN}/llms.txt'), 'static publisher does not add llms.txt to the sitemap');
assert.ok(!publisher.includes('<lastmod>${TODAY}</lastmod>'), 'static publisher avoids blanket build-date claims in lastmod');
const docsBuilder = read('docs-site/build.mjs');
assert.ok(!docsBuilder.includes('<lastmod>${TODAY}</lastmod>'), 'guide sitemap generator avoids blanket build-date claims in lastmod');

console.log('Website visibility tests passed (metadata, JSON-LD, Open Graph, sitemap, robots, llms.txt)');
