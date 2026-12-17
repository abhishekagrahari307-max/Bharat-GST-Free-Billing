import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import postcss from 'postcss';

const html = await readFile(new URL('../public/animated-billing-demo.html', import.meta.url), 'utf8');
const website = await readFile(new URL('../public/gst-billing-software.html', import.meta.url), 'utf8');
const style = html.match(/<style>([\s\S]*?)<\/style>/)?.[1];
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
const script = scripts.at(-1);
const websiteStyle = website.match(/<style>([\s\S]*?)<\/style>/)?.[1];
const websiteScript = [...website.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]).at(-1);

assert.ok(style, 'standalone tour includes its own stylesheet');
assert.ok(script, 'standalone tour includes its interactive script');
assert.ok(websiteStyle && websiteScript, 'the real product website includes its own motion design and script');
postcss.parse(style, { from: 'public/animated-billing-demo.html' });
postcss.parse(websiteStyle, { from: 'public/gst-billing-software.html' });
new vm.Script(script, { filename: 'animated-billing-demo.inline.js' });
new vm.Script(websiteScript, { filename: 'gst-billing-software.inline.js' });

for (const id of ['top', 'how', 'features', 'demo', 'gst', 'sync', 'modules', 'faq']) {
  assert.match(html, new RegExp(`id="${id}"`), `tour section #${id} exists`);
}
assert.equal((html.match(/<article class="mod">/g) || []).length, 14, 'tour presents 14 interactive modules');
assert.match(html, /aria-live="polite"/, 'interactive demo status changes are announced');
assert.match(html, /prefers-reduced-motion:\s*reduce/, 'motion is disabled for reduced-motion preferences');
assert.match(html, /sync visual simulation[\s\S]*?no device is connected/, 'the sync animation is labelled as a simulation');
assert.match(html, /The demo total is illustrative[\s\S]*?or a filing amount/, 'sample calculations are clearly distinguished from filing advice');
assert.doesNotMatch(html, /Dukaandaar kya kehte hain|SOCIAL PROOF|fake testimonials/i, 'the prototype does not invent customer reviews');
assert.match(html, /href="\.\/\?view=new"/, 'app calls to action use the real app route');
assert.match(html, /href="\.\/\?view=newfeatures"/, 'function hub link uses the real app route');

assert.match(website, /<meta name="robots" content="index,follow/, 'the real product website remains indexable');
assert.match(website, /rel="canonical"[^>]*gst-billing-software\.html/, 'canonical URL for the real website is retained');
assert.match(website, /application\/ld\+json/, 'structured product and FAQ data is retained');
assert.match(website, /SCROLL-LED PRODUCT TOUR · FREE GST BILLING WORKSPACE/, 'the public product website uses the animated direction');
assert.match(website, /id="proof"[\s\S]*?Offline &amp; sync/, 'the public website keeps its honest product capability overview');
assert.doesNotMatch(website, /name="robots" content="noindex|TESTING PROTOTYPE|Visual prototype/, 'the actual website is not labelled or hidden as a prototype');
assert.match(website, /prefers-reduced-motion:\s*reduce/, 'the real product website respects reduced motion');

console.log('animated-billing-demo-test: prototype + public website structure, interactions, SEO and motion checks passed');
