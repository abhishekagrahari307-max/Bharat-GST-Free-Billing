import assert from 'node:assert/strict';
import { validateGstr3bPayload } from '../src/utils/gstr3bJson.js';

const payload = () => ({
  gstin: '29ABCDE1234F1ZW',
  ret_period: '112026',
  version: 'GST3.0.4',
  hash: 'hash',
  sup_details: {
    osup_det: { txval: 1000, iamt: 0, camt: 90, samt: 90, csamt: 0 },
    osup_zero: { txval: 0, iamt: 0, csamt: 0 },
    osup_nil_exmp: { txval: 0 },
    isup_rev: { txval: 0, iamt: 0, camt: 0, samt: 0, csamt: 0 },
    osup_nongst: { txval: 0 },
  },
  itc_elg: {
    itc_avl: [{ ty: 'OTH', iamt: 0, camt: 15, samt: 15, csamt: 0 }],
    itc_inelg: [{ ty: 'OTH', iamt: 0, camt: 0, samt: 0, csamt: 0 }],
  },
  inward_sup: { isup_details: [{ ty: 'GST', inter: 0, intra: 250 }, { ty: 'NONGST', inter: 0, intra: 0 }] },
});

assert.deepEqual(validateGstr3bPayload(payload()), [], 'accepts a valid local GSTR-3B offline-tool payload');
assert.ok(validateGstr3bPayload({}).some((error) => error.includes('GSTIN')));
assert.ok(validateGstr3bPayload({ ...payload(), ret_period: '132026' }).some((error) => error.includes('MMYYYY')));
assert.ok(validateGstr3bPayload({ ...payload(), version: 'wrong' }).some((error) => error.includes('schema version')));
assert.ok(validateGstr3bPayload({ ...payload(), sup_details: { ...payload().sup_details, osup_det: { txval: '1000' } } }).some((error) => error.includes('osup_det.iamt')));
assert.ok(validateGstr3bPayload({ ...payload(), itc_elg: { ...payload().itc_elg, itc_avl: [{ ty: 'OTH', iamt: Number.NaN, camt: 0, samt: 0, csamt: 0 }] } }).some((error) => error.includes('finite number')));
assert.ok(validateGstr3bPayload({ ...payload(), inward_sup: { isup_details: {} } }).some((error) => error.includes('must be an array')));
const withReversal = payload();
withReversal.itc_elg.itc_rev = [{ ty: 'OTH', iamt: 0, camt: 1.25, samt: 1.25, csamt: 0 }];
assert.deepEqual(validateGstr3bPayload(withReversal), [], 'accepts optional reversal entries when well-formed');
console.log('GSTR-3B JSON preflight tests passed.');
