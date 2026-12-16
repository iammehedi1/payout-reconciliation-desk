# payout-reconciliation-desk

Ledger Match: a browser-only payout reconciliation worksheet. Pair each processor payout line with the order it settles, confirm exact suggestions, record manual matches with a reference, see the variance, and close the batch so it cannot change. All data is synthetic.

[![CI](https://github.com/iammehedi1/payout-reconciliation-desk/actions/workflows/ci.yml/badge.svg)](https://github.com/iammehedi1/payout-reconciliation-desk/actions/workflows/ci.yml) [![Release](https://img.shields.io/github/v/release/iammehedi1/payout-reconciliation-desk)](https://github.com/iammehedi1/payout-reconciliation-desk/releases) [![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

**Live demo:** https://iammehedi1.github.io/payout-reconciliation-desk/

![Settlement worksheet with batch control totals, one suggested match, one ambiguous and one unmatched payout line](docs/screenshot.webp)

## Why it exists

A processor payout rarely lines up one-to-one with sales: fees come off, two orders have the same net amount, a chargeback fee shaves a deposit, and a batch that was signed off gets quietly edited later. This demo keeps the matching and sign-off rules in one tested module that the page runs unchanged.

## Quick start

```sh
git clone https://github.com/iammehedi1/payout-reconciliation-desk.git
cd payout-reconciliation-desk
npm test          # 23 tests, no dependencies to install
npm start         # serves on http://127.0.0.1:11709
```

Node 22+ for the tests, Python 3 for the static server.

## Example output

`npm run sample` replays a fixed session through `project.mjs` and writes [`docs/sample-session.txt`](docs/sample-session.txt) and [`docs/sample-SET-101.csv`](docs/sample-SET-101.csv). CI regenerates both and fails on any difference.

```text
ok    confirm  {"id":"PAY-1"}   PAY-1 matched to ORDER-271.
error confirm  {"id":"PAY-2"}   Select an order manually when no unique candidate exists.
ok    match    {"id":"PAY-2","order":"ORDER-272",...}   PAY-2 matched to ORDER-272.
error close    {}               Match every payout line before closing (1 open).
ok    match    {"id":"PAY-3","order":"ORDER-274",...}   PAY-3 matched to ORDER-274.
ok    close    {}               SET-101 closed with -$1.35 variance.
error clear    {"id":"PAY-1"}   SET-101 is closed; its matches can no longer change.
```

## How it works

```mermaid
flowchart LR
  P[Payout line] --> C{Exactly one unmatched order with deposit = gross - fee, sold 0-3 days before?}
  C -- yes --> S[Suggest, one click to confirm]
  C -- no --> M[Manual match: pick an unmatched order, reference required]
  S --> V[Variance = matched deposits - expected]
  M --> V
  V --> X{Every line matched?}
  X -- yes --> L[Close batch: matches locked]
```

- `project.mjs` holds the rules; the page (`app.mjs`), the tests and `scripts/sample.mjs` import it.
- **Integer cents.** Gross, fee and deposits are cents; expected deposit is gross minus fee.
- **One-to-one.** An order can settle only one payout line; matched orders leave the candidate pool, so an ambiguous line can become unique.
- **CSV export** is in USD with a batch status row. Text cells that start with `=`, `+`, `-` or `@` are escaped against spreadsheet formula injection; the difference column stays numeric.

## Business rules

| Rule | Behaviour | Test |
|---|---|---|
| Expected deposit | Gross less processor fee, in cents | `expected deposit is gross less fee...` |
| Suggestion | Exact amount, 0-3 days after sale, exactly one candidate | `suggests only exact amounts...` |
| One-to-one | An order settles one line; a match must be cleared before rematching | `manual decisions protect one-to-one matches...` |
| Manual reference | Manual matches need a reference; variance is tracked | same |
| Close and lock | Close only with no open lines; a closed batch refuses every change | `a batch closes only when every line is matched...` |
| Property | 300 seeded random sessions: no order matched twice, closed batches never change, payout totals stay exact | `property: random sessions...` |

## Tests and compatibility

| Check | Where | Version |
|---|---|---|
| `npm run coverage` (node:test, 23 tests incl. saved-state validation and loading, shared `ui.mjs` parser and CSV tests) | local and CI | Node 22 (CI), Node 24 (local) |
| `npm run sample` + `git diff --exit-code docs/` | CI | Node 22 |
| Browser: 1440x900 and 390x844, tab order, focus ring, 44px targets, contrast, match-close-export flow | local and published Pages URL | Playwright Chromium |
| `impeccable detect` design lint | local and published Pages URL | |

## Compared with real tools

Accounting and reconciliation tools (QuickBooks, Xero, A2X, BlackLine) import bank feeds and processor reports, post journal entries and handle many-to-many matches. This demo has none of that. It shows the matching and sign-off rules for one payout batch in one readable, tested file.

## Limits

- One-to-one matches only; no split payouts, refunds or multi-order deposits.
- A closed batch cannot be reopened in the demo; reset the data to start over.
- One browser, `localStorage`; no bank or processor is connected.

## Related demos

- [returns-credit-console](https://github.com/iammehedi1/returns-credit-console): where refunds and restocking fees come from.
- [quote-to-invoice-desk](https://github.com/iammehedi1/quote-to-invoice-desk): the invoice side of the money.
- [wholesale-order-desk](https://github.com/iammehedi1/wholesale-order-desk): the orders behind the payouts.

## License

MIT. Fonts are under the SIL Open Font License; see `fonts/`.
