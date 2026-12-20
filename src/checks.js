// Serbian payment and business checks. Pure functions: no network, no storage.

/** "160-123456-54" → "160000000012345654" (middle part padded with zeros to 13 digits). */
export function normalizeAccount(acc) {
  const parts = String(acc ?? '').trim().split('-');
  if (parts.length === 3) return parts[0] + parts[1].padStart(13, '0') + parts[2];
  return String(acc ?? '').replace(/\D/g, '');
}

/** Bank account control digits: ISO 7064 MOD 97-10 over the 18-digit form. */
export function accountValid(account) {
  const r = normalizeAccount(account);
  if (!/^\d{18}$/.test(r)) return false;
  return 98 - Number((BigInt(r.slice(0, 16)) * 100n) % 97n) === Number(r.slice(16));
}

/** Serbian tax ID (PIB): 9 digits, ISO 7064 MOD 11,10 control digit. */
export function pibValid(pib) {
  const p = String(pib ?? '').replace(/\s/g, '');
  if (!/^\d{9}$/.test(p)) return false;
  let a = 10;
  for (const ch of p.slice(0, 8)) {
    a = (a + Number(ch)) % 10;
    if (a === 0) a = 10;
    a = (a * 2) % 11;
  }
  return (11 - a) % 10 === Number(p[8]);
}

/** Model 97 reference: true when the first two digits are the MOD 97 check of the rest. */
export function model97Valid(reference) {
  const raw = String(reference ?? '').replace(/[\s-]/g, '');
  if (!/^\d{3,22}$/.test(raw)) return false;
  return 98 - Number((BigInt(raw.slice(2)) * 100n) % 97n) === Number(raw.slice(0, 2));
}

/** Model 97 reference: prepends the two MOD 97 control digits. Returns null for invalid input. */
export function model97Reference(rest) {
  const s = String(rest ?? '').trim();
  const digits = s.replace(/\D/g, '');
  if (!digits || digits.length > 20 || !/^[\d\s-]+$/.test(s)) return null;
  const control = 98 - Number((BigInt(digits) * 100n) % 97n);
  return String(control).padStart(2, '0') + s.replace(/\s+/g, '');
}

/** Parses "12.500,50", "12,500.50", "12500,5", "1 200" and numbers. Returns NaN when unclear. */
export function parseAmount(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
  let s = String(v ?? '').replace(/[\s\u00a0']/g, '');
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma >= 0 && lastDot >= 0) {
    s = lastComma > lastDot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  } else if (lastComma >= 0 || lastDot >= 0) {
    const parts = s.split(lastComma >= 0 ? ',' : '.');
    s = parts.length === 2 && parts[1].length <= 2 ? parts.join('.') : parts.join('');
  }
  return /^\d+(\.\d{1,2})?$/.test(s) ? Number(s) : NaN;
}

/** VAT split. mode "net": amount excludes VAT; "gross": amount includes VAT. Rounded to 2 decimals. */
export function vatSplit(amount, rate = 20, mode = 'net') {
  const r2 = (n) => Math.round(n * 100) / 100;
  const a = parseAmount(amount);
  if (!(a >= 0) || !(rate >= 0)) return null;
  if (mode === 'gross') {
    const net = r2(a / (1 + rate / 100));
    return { net, vat: r2(a - net), gross: r2(a), rate };
  }
  const vat = r2((a * rate) / 100);
  return { net: r2(a), vat, gross: r2(a + vat), rate };
}

const lat2cyr = {
  a: 'а', b: 'б', v: 'в', g: 'г', d: 'д', đ: 'ђ', e: 'е', ž: 'ж', z: 'з', i: 'и', j: 'ј', k: 'к', l: 'л', m: 'м', n: 'н',
  o: 'о', p: 'п', r: 'р', s: 'с', t: 'т', ć: 'ћ', u: 'у', f: 'ф', h: 'х', c: 'ц', č: 'ч', š: 'ш',
};
const digraphs = { lj: 'љ', nj: 'њ', dž: 'џ' };
const cyr2lat = Object.fromEntries([
  ...Object.entries(lat2cyr).map(([l, c]) => [c, l]),
  ...Object.entries(digraphs).map(([l, c]) => [c, l]),
]);

/** Serbian Latin → Cyrillic. Lj/Nj/Dž become single letters. */
export function toCyrillic(text) {
  return String(text ?? '').replace(/(lj|nj|dž)|([a-zđžćčš])/giu, (m, di) => {
    const out = di ? digraphs[m.toLowerCase()] : lat2cyr[m.toLowerCase()];
    if (!out) return m;
    return m === m.toLowerCase() ? out : out.toUpperCase();
  });
}

/** Serbian Cyrillic → Latin ("Љубав" → "Ljubav", "ЉУБАВ" → "LJUBAV"). */
export function toLatin(text) {
  return String(text ?? '').replace(/[\u0400-\u04FF]/gu, (ch, offset, whole) => {
    const lower = ch.toLowerCase();
    const out = cyr2lat[lower];
    if (!out) return ch;
    if (ch === lower) return out;
    if (out.length === 1) return out.toUpperCase();
    const next = whole[offset + 1] ?? '';
    const allCaps = next !== '' && next === next.toUpperCase() && next !== next.toLowerCase();
    return allCaps ? out.toUpperCase() : out[0].toUpperCase() + out.slice(1);
  });
}
