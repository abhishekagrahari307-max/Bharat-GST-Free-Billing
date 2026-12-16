import { gstinChecksumOk } from '../utils.js';

const GST3B_VERSION = 'GST3.0.4';
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isPeriod = (value) => {
  if (!/^\d{6}$/.test(String(value || ''))) return false;
  const month = Number(String(value).slice(0, 2));
  const year = Number(String(value).slice(2));
  return month >= 1 && month <= 12 && year >= 2017;
};

/**
 * Structural preflight for the GSTR-3B offline-tool JSON produced by the app.
 * This catches malformed local output; GST Portal validation remains the source
 * of truth and this function does not submit or certify a return.
 */
export function validateGstr3bPayload(payload) {
  const errors = [];
  if (!isObject(payload)) return ['Return data is missing or is not an object.'];
  if (!gstinChecksumOk(payload.gstin)) errors.push('GSTIN is missing or has an invalid format/checksum.');
  if (!isPeriod(payload.ret_period)) errors.push('Return period must be a valid MMYYYY month.');
  if (payload.version !== GST3B_VERSION) errors.push(`Unsupported GSTR-3B schema version (expected ${GST3B_VERSION}).`);
  if (payload.hash !== 'hash') errors.push('The GST offline-tool hash placeholder is missing or unexpected.');

  const requiredObjects = [
    ['sup_details', payload.sup_details],
    ['sup_details.osup_det', payload.sup_details?.osup_det],
    ['sup_details.osup_zero', payload.sup_details?.osup_zero],
    ['sup_details.osup_nil_exmp', payload.sup_details?.osup_nil_exmp],
    ['sup_details.isup_rev', payload.sup_details?.isup_rev],
    ['sup_details.osup_nongst', payload.sup_details?.osup_nongst],
    ['itc_elg', payload.itc_elg],
    ['inward_sup', payload.inward_sup],
  ];
  for (const [path, value] of requiredObjects) {
    if (!isObject(value)) errors.push(`${path} must be an object.`);
  }
  if (!Array.isArray(payload.itc_elg?.itc_avl)) errors.push('itc_elg.itc_avl must be an array.');
  if (!Array.isArray(payload.itc_elg?.itc_inelg)) errors.push('itc_elg.itc_inelg must be an array.');
  if (!Array.isArray(payload.inward_sup?.isup_details)) errors.push('inward_sup.isup_details must be an array.');

  const numericFields = (value, fields, path) => {
    if (!isObject(value)) return;
    for (const field of fields) {
      if (typeof value[field] !== 'number' || !Number.isFinite(value[field])) errors.push(`${path}.${field} must be a finite number.`);
    }
  };
  numericFields(payload.sup_details?.osup_det, ['txval', 'iamt', 'camt', 'samt', 'csamt'], 'sup_details.osup_det');
  numericFields(payload.sup_details?.osup_zero, ['txval', 'iamt', 'csamt'], 'sup_details.osup_zero');
  numericFields(payload.sup_details?.osup_nil_exmp, ['txval'], 'sup_details.osup_nil_exmp');
  numericFields(payload.sup_details?.isup_rev, ['txval', 'iamt', 'camt', 'samt', 'csamt'], 'sup_details.isup_rev');
  numericFields(payload.sup_details?.osup_nongst, ['txval'], 'sup_details.osup_nongst');
  for (const [name, rows] of [['itc_avl', payload.itc_elg?.itc_avl], ['itc_inelg', payload.itc_elg?.itc_inelg], ['itc_rev', payload.itc_elg?.itc_rev]]) {
    if (rows === undefined && name === 'itc_rev') continue;
    if (!Array.isArray(rows)) continue;
    rows.forEach((row, index) => {
      const path = `itc_elg.${name}[${index}]`;
      if (!isObject(row) || typeof row.ty !== 'string' || !row.ty) errors.push(`${path}.ty must be a non-empty string.`);
      numericFields(row, ['iamt', 'camt', 'samt', 'csamt'], path);
    });
  }
  if (Array.isArray(payload.inward_sup?.isup_details)) payload.inward_sup.isup_details.forEach((row, index) => {
    const path = `inward_sup.isup_details[${index}]`;
    if (!isObject(row) || typeof row.ty !== 'string' || !row.ty) errors.push(`${path}.ty must be a non-empty string.`);
    numericFields(row, ['inter', 'intra'], path);
  });

  const walk = (value, path) => {
    if (typeof value === 'number' && !Number.isFinite(value)) errors.push(`${path} must be a finite number.`);
    if (Array.isArray(value)) value.forEach((item, index) => walk(item, `${path}[${index}]`));
    else if (isObject(value)) {
      for (const [key, item] of Object.entries(value)) {
        if (item === undefined) errors.push(`${path}.${key} is undefined.`);
        else walk(item, `${path}.${key}`);
      }
    }
  };
  walk(payload, 'return');
  return [...new Set(errors)];
}
