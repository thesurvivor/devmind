# Working memory

Updated: 2026-12-22

Budget: 6000 characters; `graph.mts check` fails past it. Finished work and history go to the session file.

## Goal

The price calculation of the shop as a small library that the web shop and the invoice job share.

## Decided

- **AD-1** (2026-12-22) Money is `decimal` everywhere; no `double`, not even in between.
  affects: src/Shop/Cart.cs · depends: — · source: 2026-12-22-cart
- **AD-2** (2026-12-22) `LegacyTax` keeps the old 18% rate until the invoice job has moved to the new one.
  affects: src/Shop/LegacyTax.cs · depends: — · source: 2026-12-22-cart

## In progress

Nothing open.

## Open questions

- Does a discount apply before or after tax?

## Next step

Add a percentage discount to `Cart.Total`, test first.
