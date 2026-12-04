import assert from 'node:assert/strict';
import fs from 'node:fs';

const modal = fs.readFileSync('src/components/ClientModal.jsx', 'utf8');
const clients = fs.readFileSync('src/components/ClientsView.jsx', 'utf8');
const css = fs.readFileSync('src/index.css', 'utf8');
const persistence = fs.readFileSync('src/utils/clientPersistence.js', 'utf8');

for (const label of ['Voice', 'Scan photo', 'Phone contact', 'Import .vcf', 'Paste details']) {
  assert.ok(modal.includes(label), `Client form should provide ${label} autofill on phone and desktop.`);
}
assert.match(modal, /accept="image\/\*" capture="environment"/);
assert.match(modal, /accept="\.vcf,text\/vcard"/);
assert.match(modal, /createWorker\(language/);
assert.match(modal, /Review and correct them before saving/);
assert.match(modal, /disabled=\{saving\} aria-busy=\{saving\}/);
assert.match(clients, /label="Export CSV"/);
assert.match(clients, /Import CSV/);
assert.match(persistence, /browserClients\.save\(client\)/);
assert.match(css, /\.modal-overlay[\s\S]*?z-index:\s*1300/);
assert.match(css, /\.mobile-bottom-nav[\s\S]*?z-index:\s*1050/);
assert.match(css, /\.client-modal-actions[\s\S]*?position:\s*sticky/);
assert.match(css, /\.client-capture-actions\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);

console.log('client-ux-audit-test: client add, capture sources, mobile save access, and transfer controls verified');
