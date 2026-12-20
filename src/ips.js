// NBS IPS QR for invoices and payment slips ("K:PR").
// Format: K:PR|V:01|C:1|R:<18 digits>|N:<payee>|I:RSD<amount>|P:<payer>|SF:<code>|S:<purpose>|RO:<model+reference>
// QR: byte mode, UTF-8, error correction level M.
import qrcode from './qrcode.js';
import { normalizeAccount, accountValid, model97Valid, parseAmount } from './checks.js';

qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];

const clean = (s) => String(s ?? '').replace(/[|\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * Builds the IPS QR text payload and validates it.
 * @returns {{ ok: boolean, errors: string[], text: string }}
 */
export function ipsBuild(input = {}) {
  const errors = [];
  const R = normalizeAccount(input.account);
  if (!accountValid(R)) errors.push('account');
  const N = clean(input.payee).slice(0, 70);
  if (!N) errors.push('payee');
  const amt = Math.round((parseAmount(input.amount) || 0) * 100) / 100;
  if (!(amt > 0) || amt > 999999999999) errors.push('amount');
  const SF = String(input.code ?? '221').trim();
  if (!/^[12]\d\d$/.test(SF)) errors.push('code');

  const fields = ['K:PR', 'V:01', 'C:1', 'R:' + R, 'N:' + N, 'I:RSD' + amt.toFixed(2).replace('.', ',')];
  const P = clean(input.payer).slice(0, 70);
  if (P) fields.push('P:' + P);
  fields.push('SF:' + SF);
  const S = clean(input.purpose).slice(0, 35);
  if (S) fields.push('S:' + S);

  const model = String(input.model ?? '').trim();
  const ref = clean(input.reference).replace(/\s/g, '');
  if (ref) {
    if (model === '97' && !model97Valid(ref)) errors.push('reference');
    else if (!/^[0-9A-Za-z-]{1,23}$/.test(ref)) errors.push('reference');
    else fields.push('RO:' + (model || '00') + ref);
  }
  return { ok: errors.length === 0, errors, text: fields.join('|') };
}

/** QR module matrix for any text (true = dark). */
export function qrMatrix(text) {
  const q = qrcode(0, 'M');
  q.addData(text, 'Byte');
  q.make();
  const n = q.getModuleCount();
  return Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => q.isDark(y, x)));
}

/** SVG markup (one path) with a 4-module quiet zone. */
export function qrSvg(text, { label = 'IPS QR' } = {}) {
  const m = qrMatrix(text);
  const pad = 4;
  let d = '';
  m.forEach((row, y) => row.forEach((dark, x) => { if (dark) d += `M${x + pad} ${y + pad}h1v1h-1z`; }));
  const s = m.length + 2 * pad;
  return `<svg viewBox="0 0 ${s} ${s}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" role="img" aria-label="${label}"><rect width="${s}" height="${s}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
