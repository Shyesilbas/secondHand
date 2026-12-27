# SecondHand Frontend

React 19 single-page application for the SecondHand marketplace platform.

Detailed coding conventions and design standards live in [AGENTS.md](../AGENTS.md) and `.agents/skills/restrained-ui-design-standard/SKILL.md`.

## Quick Start

### Prerequisites
- Node.js >= 18
- Running backend instance (default: `http://localhost:8080`)

### Setup and Running
```bash
# Install dependencies
npm install

# Start development server on port 5173
npm run dev

# Run production build
npm run build

# Preview production build locally
npm run preview

# Run code style and syntax checks (also rejects literal query and storage keys, console calls, shadowed names,
# components used without an import, text-xs, hand-written focus rings and unformatted files)
npm run lint
npm test

# Format the code with Prettier
npm run format

# Write a bundle size report to stats.html
ANALYZE=1 npm run build
```

Environment variables are configured in `.env` (copy from `.env.example`).

| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | `http://localhost:8080/api` | Backend REST API base path |
| `VITE_WS_BASE_URL` | `ws://localhost:8080/ws` | Backend WebSocket (STOMP) endpoint |

## Architecture

- **UI Framework & Tooling:** React 19 with Vite 5. TailwindCSS 3 for utility styling with semantic color tokens in `src/common/theme/theme.js`.
- **Routing:** React Router 7 (`src/common/routes/AppRoutes.jsx`). Only `HomePage` is in the first bundle; every other page, the admin panel and large modals are separate chunks behind `Suspense`.
- **Server State Management:** `@tanstack/react-query` v5. Server data is never duplicated into local React state. Default `staleTime` is 5 minutes; keys live in `src/common/constants/queryKeys.js` and mutations invalidate the affected ones.
- **HTTP Client & Authentication:** Axios 1.11 via `src/common/services/api/request.js`.
  - Credentials and session tokens are stored in `HttpOnly`, `SameSite` cookies (`sh_at`, `sh_rt`).
  - One silent refresh at a time for concurrent 401 responses, in `src/common/services/api/interceptors.js`.
  - CSRF protection uses double-submit cookie pattern reading `XSRF-TOKEN` into `X-XSRF-TOKEN` headers.
  - No JWT credentials or passwords are ever saved to `localStorage` or `sessionStorage`.
- **Real-Time Communication:** `@stomp/stompjs` over WebSocket via `src/common/hooks/useStompConnection.js` (reconnection backoff), used by chat rooms (`/topic/chat/{roomId}`) and notifications.
- **Languages:** Turkish (default) and English, loaded one file per visitor (`src/i18n.js`); rules in [`src/locales/README.md`](src/locales/README.md).
- **Design Standard:** One surface, then space: no box inside a box, hierarchy from type and spacing, one accent color, no emoji. Rules and tokens: the skill above.
- **User Feedback:** Global alerts and notifications use `NotificationContext` (`useNotification`); browser native `alert()` or `confirm()` calls are strictly forbidden.

## Tests

`npm test` runs `tests/*.test.js` with Node's own test runner; there is no extra dependency. `tests/support.js` compiles the app's modules with Vite, mounts a hook (`mountHook`) or renders a component to text (`renderText`), and replaces service methods (`stub`). Requests that are not stubbed fail, so a test never reaches a running backend. Cover payment, cart and saving rules here; looks are not tested.

## Directory Structure

```
secondhand-frontend/
├── src/
│   ├── admin/          # Admin coupon and platform operations
│   ├── agreements/     # Terms, privacy, and legal agreement modals
│   ├── ai/             # Aura AI assistant, chat page, and price advisor
│   ├── audit/          # Security activity logs and session management
│   ├── auth/           # Login, registration, password reset, OAuth2
│   ├── books/          # Books vertical catalog forms, details, and metadata filters
│   ├── campaign/       # Seller and platform promotional campaigns and discount banners
│   ├── cart/           # Shopping cart, checkout steps, reservation timers
│   ├── chat/           # Direct user-to-user messaging and STOMP hooks
│   ├── clothing/       # Clothing vertical catalog forms, size guides, and metadata filters
│   ├── common/         # Layout, shared UI primitives, routes, API clients
│   ├── comparison/     # Product comparison drawer and modal
│   ├── complaint/      # Support and complaint reporting flows
│   ├── coupon/         # Platform and discount coupon listings
│   ├── dashboard/      # Buyer and seller analytics and metric charts
│   ├── electronics/    # Electronics vertical catalog forms, specs, and metadata filters
│   ├── emails/         # Transactional email template viewer and preview
│   ├── ewallet/        # Digital wallet balance, limits, and transactions
│   ├── favoritelist/   # Named custom collections and favorite lists management
│   ├── favorites/      # Favorite listings and saved lists
│   ├── fees/           # Public commission and fees page
│   ├── follow/         # Seller following system
│   ├── forum/          # Community discussion forum
│   ├── home/           # Landing page and platform about views
│   ├── inbox/          # Unified messaging and email notifications
│   ├── listing/        # Catalog browsing, filtering, and listing CRUD
│   ├── locales/        # Internationalization dictionaries (TR/EN)
│   ├── notification/   # Real-time toast and in-app notifications
│   ├── offer/          # Price bargaining, counter-offers, and negotiation cards
│   ├── order/          # Buyer and seller order lifecycle and meetup flows
│   ├── payments/       # Listing fee payments, wallet operations, and OTP
│   ├── realEstate/     # Real estate vertical catalog forms, property details, and floor plans
│   ├── reviews/        # User and listing star ratings and reviews
│   ├── showcase/       # Premium showcase listing boosts
│   ├── sports/         # Sports & outdoor vertical catalog forms, specs, and metadata filters
│   ├── user/           # User profile, address management, and badges
│   └── vehicle/        # Vehicle vertical catalog forms, technical specs, and damage records
```

## Source of Truth

- **Business Rules:** Backend module `README.md` files (`src/main/java/com/serhat/secondhand/<module>/README.md`).
- **API Contracts:** Backend controllers and `src/common/constants/apiEndpoints.js`.
- **UI Design System:** `.agents/skills/restrained-ui-design-standard/SKILL.md` and `src/common/theme/theme.js`.
