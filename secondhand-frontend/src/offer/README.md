# Offer UI Module

> [!NOTE]
> **Backend Counterpart & Architecture Deep Dive:**
> - **Backend Module:** [`offer`](../../../src/main/java/com/serhat/secondhand/offer/README.md)
> - **Architecture Deep Dive:** [`docs/offer-system-and-concurrency-locks.md`](../../../docs/offer-system-and-concurrency-locks.md)
> - **Architecture Deep Dive:** [`docs/websocket-stomp-and-chat-architecture.md`](../../../docs/websocket-stomp-and-chat-architecture.md)

## 1. Route Map

| Path | Page | Access |
|---|---|---|
| `/offers` | `OffersPage` (`?tab=received` opens the received offers) | Protected |

## 2. React Query Keys

Keys come from `src/common/constants/queryKeys.js`; the hook files are the source of truth for arguments.

| Query key | Defined in |
|---|---|
| `QUERY_KEYS.offers.made(pages[OFFER_TABS.MADE], size)` | `OffersPage.jsx` |
| `QUERY_KEYS.offers.received(pages[OFFER_TABS.RECEIVED], size)` | `OffersPage.jsx` |

| Invalidated / updated key | By |
|---|---|
| `QUERY_KEYS.offers.all` | `useOfferMutations.js` (new and counter offers), `OffersPage.jsx` |

## 3. Module Rules
- **Accepted offer:** the backend holds the quantity for the buyer until the payment deadline (`app.offer.accepted-payment-hours`); accept fails if the stock is gone. `OfferTrackingCard` shows the time left (`expiresAt`) and the buyer pays through `/checkout?offerId={id}`. Other buyers can still buy the remaining stock.
- **Client checks:** quantity between 1 and the listing's stock (the field is hidden when only one unit is left) and total price above 0 (`OFFER_DEFAULTS`). There is no upper price limit and a counter-offer may repeat the price; every other rule belongs to the backend.
- **Preset prices** in `MakeOfferModal` start from the campaign price when there is one and are suggestions only; the typed total is what gets sent.
