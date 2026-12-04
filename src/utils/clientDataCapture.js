const FIELD_PATTERNS = {
  name: /^(?:client|customer|business|company|contact|ग्राहक|क्लाइंट|व्यवसाय)(?:\s+(?:name|naam|का नाम))?\s*[:=-]\s*(.+)$/i,
  address: /^(?:(?:billing\s+)?address|पता|बिलिंग पता)\s*[:=-]\s*(.+)$/i,
  city: /^(?:city|town|शहर)\s*[:=-]\s*(.+)$/i,
  pin: /^(?:pin|pincode|postal\s*code|zip|पिन कोड)\s*[:=-]\s*([a-z\d -]{3,12})$/i,
  state: /^(?:state|province|राज्य)\s*[:=-]\s*(.+)$/i,
  gstin: /^(?:gstin|gst\s*(?:in)?|tax\s*id|जीएसटीआईएन|जीएसटी)\s*[:=-]\s*([\da-z -]{10,24})$/i,
  email: /^(?:e-?mail|ईमेल)\s*[:=-]\s*([^\s]+)$/i,
  phone: /^(?:mobile|phone|tel|telephone|contact\s*no\.?|मोबाइल|फोन|संपर्क)\s*[:=-]\s*([+\d() .-]{7,24})$/i,
  country: /^(?:country|देश)\s*[:=-]\s*(.+)$/i,
};

const valueOf = (value) => String(value || '').replace(/^\s+|\s+$/g, '').replace(/^[:=-]\s*/, '');
const isUseful = (value) => value && !/^(?:n\/?a|none|null|unknown|not available)$/i.test(value);
const normalisePhone = (value) => String(value || '').replace(/[^\d+]/g, '').slice(0, 16);
const normalisePin = (value) => String(value || '').trim().replace(/\s+/g, '').slice(0, 12);

export function parseClientContactText(input = '') {
  const text = String(input || '').replace(/\r/g, '').replace(/\u00a0/g, ' ')
    .replace(/[\u0966-\u096F]/g, (digit) => String(digit.charCodeAt(0) - 0x0966));
  const result = {};
  const lines = text.split(/[\n;,]+/).map((line) => line.trim()).filter(Boolean);
  for (const line of lines) {
    for (const [field, pattern] of Object.entries(FIELD_PATTERNS)) {
      const match = line.match(pattern);
      if (match && isUseful(valueOf(match[1]))) {
        result[field] = valueOf(match[1]);
        break;
      }
    }
  }

  // Conversational speech has no reliable punctuation, so recognize common
  // spoken labels too ("client name Ravi, phone 98…", "customer is Ravi").
  const conversational = {
    name: /(?:client|customer|business|contact)(?:\s+name)?\s+(?:is\s+)?(.+?)(?=\s+(?:phone|mobile|tel|email|gstin|tax\s*id|address|city|state|pin|pincode)\b|$)/i,
    address: /address\s+(?:is\s+)?(.+?)(?=\s+(?:city|state|pin|pincode|gstin|phone|email)\b|$)/i,
    city: /city\s+(?:is\s+)?([\p{L} .'-]+?)(?=\s+(?:state|pin|pincode|gstin|phone|email)\b|$)/iu,
    state: /state\s+(?:is\s+)?([\p{L} .'-]+?)(?=\s+(?:pin|pincode|gstin|phone|email)\b|$)/iu,
    pin: /(?:pin|pincode|postal code)\s+(?:is\s+)?([1-9]\d{5})\b/i,
  };
  for (const [field, pattern] of Object.entries(conversational)) {
    if (result[field]) continue;
    const match = text.match(pattern);
    if (match && isUseful(valueOf(match[1]))) result[field] = valueOf(match[1]);
  }

  const gstin = text.match(/\b\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]\b/i);
  if (!result.gstin && gstin) result.gstin = gstin[0].toUpperCase();
  const email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  if (!result.email && email) result.email = email[0].toLowerCase();
  const phone = text.match(/(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/);
  if (!result.phone && phone) result.phone = normalisePhone(phone[0]);
  const pin = text.match(/\b[1-9]\d{5}\b/);
  if (!result.pin && pin) result.pin = pin[0];

  // Visiting cards and GST certificates often present a business name as the
  // first standalone line rather than using a field label. Keep this
  // deliberately conservative and always leave the value editable for review.
  if (!result.name) {
    const candidate = lines.find((line) => line.length >= 2 && line.length <= 80
      && /\p{L}/u.test(line)
      && !/@|\d{5,}|gstin|gst\s*in|mobile|phone|address|email|www\.|https?:/i.test(line));
    if (candidate) result.name = candidate.replace(/\s{2,}/g, ' ');
  }
  if (result.gstin) result.gstin = result.gstin.toUpperCase().replace(/\s+/g, '');
  if (result.phone) result.phone = normalisePhone(result.phone);
  if (result.pin) result.pin = normalisePin(result.pin);
  return result;
}

export function parseVCardContact(input = '') {
  const text = String(input || '').replace(/\r/g, '');
  const first = text.match(/(?:^|\n)FN(?:;[^:]*)?:(.+)/i) || text.match(/(?:^|\n)N(?:;[^:]*)?:(.+)/i);
  const tel = text.match(/(?:^|\n)TEL(?:;[^:]*)?:(.+)/i);
  const email = text.match(/(?:^|\n)EMAIL(?:;[^:]*)?:(.+)/i);
  const address = text.match(/(?:^|\n)ADR(?:;[^:]*)?:(.+)/i);
  const org = text.match(/(?:^|\n)ORG(?:;[^:]*)?:(.+)/i);
  const unescape = (value) => valueOf(value).replace(/\\[nN]/g, ', ').replace(/\\([,;\\])/g, '$1');
  const result = {};
  if (first) {
    const n = unescape(first[1]).split(';').filter(Boolean).reverse().join(' ');
    if (n) result.name = n;
  }
  if (!result.name && org) result.name = unescape(org[1]).split(';')[0];
  if (tel) result.phone = normalisePhone(unescape(tel[1]));
  if (email) result.email = unescape(email[1]).toLowerCase();
  if (address) {
    const parts = unescape(address[1]).split(';').map((part) => part.trim()).filter(Boolean);
    if (parts.length) result.address = parts.slice(0, 3).join(', ');
    if (parts.length > 3) result.city = parts[3];
    if (parts.length > 4) result.state = parts[4];
    if (parts.length > 6) result.pin = normalisePin(parts[6]);
  }
  return result;
}
