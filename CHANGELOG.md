# Changelog

## 1.1.1 - 2026-12-17

- Saved demo data that is unreadable or not a valid version-1 worksheet is discarded or replaced with seed data and reported once; validation rejects prototype-chain IDs and duplicate order matches.
- Resetting the demo restores seed data and overwrites stale storage when storage removal fails.
- Quantity parsing rejects exponent, hexadecimal, signed and decimal forms; manual references count grapheme clusters rather than UTF-16 code units; money formatting shows `$0.00` for negative zero.
- Tests: 23 node:test tests including saved-state validation and loading tests in `app.test.mjs`.

## 1.1.0 - 2026-12-16

- A batch can be closed once every payout line is matched; a closed batch refuses every change and shows as locked.
- Batch CSV is in USD with a numeric difference column and a batch status row.
- Errors show next to the form that caused them; a footer button resets the demo data.
- 44px touch targets, focus rings on inputs, a cooler page background, and a synthetic-data note on the page.
- Tests: 14 node:test tests including a 300-run seeded property test; `npm run sample` writes a reproducible session to `docs/`.
- CI runs coverage and the sample diff, then deploys GitHub Pages from Actions.

## Before 1.1.0

- First public version: payout-to-order matching worksheet with suggestions, manual matches and variance.
