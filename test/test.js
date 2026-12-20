import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ipsBuild, qrMatrix, qrSvg, pibValid, accountValid, normalizeAccount, model97Reference, model97Valid, parseAmount, vatSplit,
  toCyrillic, toLatin,
} from '../src/index.js';
import { qrPng } from '../src/png.js';

test('account normalisation and control digits', () => {
  assert.equal(normalizeAccount('160-123456-54'), '160000000012345654');
  assert.equal(accountValid('160-123456-54'), true);
  assert.equal(accountValid('160-123456-55'), false);
});

test('PIB control digit', () => {
  assert.equal(pibValid('114242025'), true);
  assert.equal(pibValid('100002887'), true);
  assert.equal(pibValid('114242026'), false);
  assert.equal(pibValid('12345'), false);
});

test('model 97', () => {
  assert.equal(model97Reference('2026015'), '732026015');
  assert.equal(model97Valid('732026015'), true);
  assert.equal(model97Valid('742026015'), false);
  assert.equal(model97Reference('abc'), null);
});

test('amount parsing', () => {
  assert.equal(parseAmount('12.500,50'), 12500.5);
  assert.equal(parseAmount('12,500.50'), 12500.5);
  assert.equal(parseAmount('1 200'), 1200);
  assert.equal(parseAmount('12.500'), 12500);
  assert.equal(parseAmount('12,5'), 12.5);
  assert.ok(Number.isNaN(parseAmount('abc')));
});

test('VAT', () => {
  assert.deepEqual(vatSplit(1000, 20, 'net'), { net: 1000, vat: 200, gross: 1200, rate: 20 });
  assert.deepEqual(vatSplit('12.000,00', 10, 'gross'), { net: 10909.09, vat: 1090.91, gross: 12000, rate: 10 });
});

test('transliteration', () => {
  assert.equal(toCyrillic('Ljubav, NJEGOŠ, Džep i Đorđe'), 'Љубав, ЊЕГОШ, Џеп и Ђорђе');
  assert.equal(toLatin('Љубав, ЊЕГОШ, Џеп и Ђорђе'), 'Ljubav, NJEGOŠ, Džep i Đorđe');
});

test('IPS QR payload', () => {
  const r = ipsBuild({
    account: '160-123456-54', payee: 'Petar Petrović PR Primer, Kragujevac', amount: '12.500,50',
    payer: 'Čačak d.o.o.', code: '221', purpose: 'Faktura 2026-15', model: '97', reference: '732026015',
  });
  assert.equal(r.ok, true);
  assert.equal(
    r.text,
    'K:PR|V:01|C:1|R:160000000012345654|N:Petar Petrović PR Primer, Kragujevac|I:RSD12500,50|P:Čačak d.o.o.|SF:221|S:Faktura 2026-15|RO:97732026015',
  );
  assert.deepEqual(ipsBuild({ account: '1', payee: '', amount: 0, code: 'x' }).errors, ['account', 'payee', 'amount', 'code']);
});

test('QR outputs', () => {
  const text = 'K:PR|V:01|C:1|R:160000000012345654|N:Test|I:RSD1,00|SF:221';
  const m = qrMatrix(text);
  assert.ok(m.length >= 21 && m.length % 4 === 1);
  assert.match(qrSvg(text), /^<svg viewBox="0 0 \d+ \d+"/);
  const png = qrPng(text, { scale: 4 });
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(png.readUInt32BE(16), (m.length + 8) * 4);
});
