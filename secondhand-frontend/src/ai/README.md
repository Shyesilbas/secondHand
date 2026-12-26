# AI (Aura) UI Module

> [!NOTE]
> **Backend Counterpart & Architecture Deep Dive:**
> - **Backend Module:** [`ai`](../../../src/main/java/com/serhat/secondhand/ai/README.md)
> - **Architecture Deep Dive:** [`docs/aura-ai-and-context-architecture.md`](../../../docs/aura-ai-and-context-architecture.md)
> - **Complaint Moderation:** [`docs/aura-trust-safety-and-complaint-moderation.md`](../../../docs/aura-trust-safety-and-complaint-moderation.md)

Aura, the shopping assistant: full chat page, floating widget, listing and seller summaries, and the memory profile.

## 1. Route Map & Entry Points

| Path | Page | Access |
|---|---|---|
| `/aura` | `AuraChatPage` | Protected |

| Embedded entry | Where |
|---|---|
| `AuraChatWidget` | Floating launcher, loaded lazily by `MainLayout`. |
| `AuraMessageContent` | Renders an answer; includes `AuraPriceAdvisorGauge` and `AuraSuggestedListingChips` when the answer carries them. |
| `AuraMemoryProfileHub` | Dialog on `AuraChatPage` to view, edit or delete what Aura remembers. It opens with a fresh answer, because Aura adds to the memory while chatting; every change saves the whole form. |
| `AuraSummary` (`common/components`) | Aura analysis on the listing detail page. |

## 2. React Query Keys

Keys come from `src/common/constants/queryKeys.js`; the hook files are the source of truth for arguments.

| Query key | Defined in |
|---|---|
| `QUERY_KEYS.ai.memory` | `useAuraMemory.js` |

| Invalidated / updated key | By |
|---|---|
| `QUERY_KEYS.ai.memory` | `useAuraMemory.js` |
| `QUERY_KEYS.membership.statuses` | `useAuraChat.js` |

## 3. Module Rules
- **Chat page:** without messages the question field sits under the title, with the example questions and one line on what Aura remembers; the first message moves it to the bottom bar. A conversation about a listing shows that listing beside the chat and keeps offering the questions not asked yet.
- **Suggested listings:** `AuraSuggestedListingChips` draws photo tiles on the page (`tiles`) and rows in the widget.
- **UI context:** `buildAuraWidgetUiContext` (`auraWidgetContext.js`) sends `uiContext` with `currentPage`, `route`, optional `listingId` (from `/listings/:id`) and `filters` from query params (max 12 entries, keys 64 chars, values 120 chars).
- **One request per question:** `sendAuraRequest` never retries; a timed-out agent call may still be answered and counted server-side.
- **Quota:** every sent message refreshes the membership status, so the remaining daily questions stay right. `AURA_LIMIT_EXCEEDED` opens the premium upgrade modal.
- **History:** messages are kept per user and surface under `STORAGE_KEYS.auraMessages`; `clearAllAuraPersistedMessages` removes them.
