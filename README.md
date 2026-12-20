# serbian-tools

Small, dependency-free helpers for Serbian payments and business documents, plus a free public API.

- **NBS IPS QR codes** for invoices and payment slips (`K:PR`), as SVG or PNG
- **PIB** (tax ID) and **bank account** control digit checks
- **Model 97** payment references: calculate and validate control digits
- **VAT (PDV)**: add or extract VAT at 20% or 10%
- **Latin ↔ Cyrillic** transliteration with correct lj, nj and dž

Made by [Bitcrafta](https://bitcrafta.com). We give 20% of our working time to open source.
Try the tools in your browser at [bitcrafta.com/open-source](https://bitcrafta.com/open-source/).

## Install

```bash
npm install github:bokunda/serbian-tools
```

(The npm registry release, `npm install serbian-tools`, is coming soon.)

Works in browsers and Node.js 18+. ES modules, TypeScript types included.

```js
import { ipsBuild, qrSvg, pibValid, accountValid, model97Reference, vatSplit, toCyrillic } from 'serbian-tools';
import { qrPng } from 'serbian-tools/png'; // Node.js only

const ips = ipsBuild({
  account: '160-123456-54',
  payee: 'Petar Petrović PR Primer, Beograd',
  amount: '12.500,50',
  code: '221',
  purpose: 'Faktura 2026-15',
  model: '97',
  reference: '732026015',
});
// ips.ok === true, ips.text === 'K:PR|V:01|C:1|R:160000000012345654|...'
const svg = qrSvg(ips.text);
const png = qrPng(ips.text, { scale: 8 }); // Buffer

pibValid('114242025');            // true
accountValid('160-123456-54');    // true
model97Reference('2026015');      // '732026015'
vatSplit('12.000,00', 20, 'net'); // { net: 12000, vat: 2400, gross: 14400, rate: 20 }
toCyrillic('Ljubav i Džep');      // 'Љубав и Џеп'
```

## Public API

Base URL: `https://api.bitcrafta.com`. Free, no key, CORS enabled, 60 requests per minute per IP.
Requests are processed in memory and **never stored or logged**. All endpoints take a JSON body via `POST`.

| Endpoint | Body | Returns |
|---|---|---|
| `/v1/ips-qr` | `account, payee, amount, code?, purpose?, payer?, model?, reference?, format?, scale?` | `format`: `svg` (default), `png`, `base64` (JSON with `png` and `dataUrl`) or `json` (text + SVG) |
| `/v1/pib` | `pib` | `{ valid }` |
| `/v1/account` | `account` | `{ normalized, valid }` |
| `/v1/model97` | `reference` (or `reference, check: true`) | `{ reference }` with control digits, or `{ valid }` |
| `/v1/vat` | `amount, rate?, mode?` (`net` or `gross`) | `{ net, vat, gross, rate }` |
| `/v1/transliterate` | `text, to` (`cyrillic` or `latin`) | `{ text }` |

```bash
curl -X POST https://api.bitcrafta.com/v1/ips-qr \
  -H 'Content-Type: application/json' \
  -d '{"account":"160-123456-54","payee":"Petar Petrović PR, Beograd","amount":"1200","format":"png"}' \
  -o ips-qr.png
```

Validation errors return `422` with the fields to fix, e.g. `{ "ok": false, "error": "invalid_fields", "details": ["account"] }`.

### Run your own

```bash
docker compose up -d   # listens on 127.0.0.1:3020
```

`deploy/nginx-api.conf` shows the reverse proxy with rate limiting and logging turned off.

## Za studente i juniore

Kod je otvoren pod MIT licencom: čitajte ga, koristite za učenje, diplomski ili portfolio, prijavite problem ili pošaljite pull request. Ako vam za projekat treba još neki javni API, pišite na contact@bitcrafta.com.

## Notes

- A correct control digit means a number is written correctly, not that the company or account exists.
- IPS QR codes are for payments in dinars from Serbian accounts.
- Payment codes, VAT rates and exemptions change over time; check with your accountant.

## License

MIT. Includes [QR Code Generator for JavaScript](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase (MIT).
