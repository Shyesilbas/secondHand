# SecondHand

A second-hand marketplace where people buy from and sell to each other. The buyer's money is held until the item is delivered, then paid to the seller.

- **Sell:** list a vehicle, electronics, real estate, books, clothing or sports item, run discounts, answer offers.
- **Buy:** search, make an offer, pay from the wallet, receive by cargo or meet the seller in person.
- **Talk and get help:** live chat, notifications, reviews, complaints, and Aura, an AI assistant that searches listings.

Backend: Spring Boot 3.5, Java 17, PostgreSQL 15, Redis 7, Kafka 3.7. Frontend: React 19, Vite, Tailwind CSS.

## Run it locally

You need JDK 17, Maven 3.9+, Node.js 18+ and Docker.

1. Copy the settings file:
   ```bash
   cp .env.template .env
   ```
2. In `.env`, change these three values. The template's defaults do not work when the backend runs on your own machine:

   | Setting | Value |
   | :--- | :--- |
   | `DB_URL` | `jdbc:postgresql://localhost:5433/secondhand` |
   | `REDIS_HOST` | `localhost` |
   | `JWT_SECRET_KEY` | the output of `openssl rand -base64 48` |

3. Start everything. `--seed` loads the catalog (brands, models, cities) and is only needed the first time:
   ```bash
   ./scripts/start_all.sh --seed
   ```

Open `http://localhost:5173`. The API is at `http://localhost:8080/api/v1`, with Swagger at `http://localhost:8080/swagger-ui.html`. Ctrl+C stops everything.

Aura, image upload, currency rates and Google sign-in need your own keys in `.env` (`GEMINI_API_KEY`, `CLOUDINARY_*`, `EXCHANGE_API_KEY`, `GOOGLE_*`). The rest works without them. No real email is sent; messages appear in the app at `/inbox`.

## Check your change

```bash
mvn test              # backend unit tests
./scripts/verify.sh   # docs, API routes, translations, frontend tests and lint
```

## How it fits together

The frontend talks to one Spring Boot application, split into modules such as `listing`, `order` and `payment`.

- PostgreSQL holds the permanent data.
- Redis holds stock for 15 minutes during checkout, and caches and rate limits.
- Kafka carries the work that follows a payment: reducing stock, paying the seller, sending messages. Events are first saved in PostgreSQL together with the payment or order, so they are not lost if Kafka is down.

| Folder | Content |
| :--- | :--- |
| `src/main/java/com/serhat/secondhand/<module>/` | Backend modules, each with a `README.md` for its rules and API |
| `secondhand-frontend/src/<module>/` | Frontend modules |
| `src/main/resources/db/migration/` | Database changes. Add a new file, never edit an old one |
| `docs/` | Longer explanations, in Turkish |

## Read more

| I want to... | Read |
| :--- | :--- |
| Set up, test or fix a local problem | [Developer guide](docs/getting-started-and-developer-guide.md) |
| Understand what users can do | [Product overview](docs/product-overview-and-user-journeys.md) |
| Change the database or load data | [Migrations and seeding](docs/database-migration-and-seeding-guide.md) |
| Fix a running system | [Operations runbook](docs/operations-runbook.md) |
| Know why it was built this way | [Decision records](docs/adr/README.md) |
| Find any other topic | [Documentation index](docs/README.md) |
| See the project's coding rules | [AGENTS.md](AGENTS.md) |
