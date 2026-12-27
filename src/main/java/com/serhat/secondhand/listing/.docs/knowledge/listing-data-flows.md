# Listing Data Flows

## Purpose
Detailed documentation of the internal execution paths and data flows for listing creation, publishing, searching, filtering, and fee payment.

## When to Load
- When explicitly debugging a specific data flow in the listing domain.
- When needing to understand the exact sequence of method calls across the application layer.

## When NOT to Load
- When understanding high-level domain boundaries.
- When fixing isolated bugs in other domains.

## Assumptions
- Flows described here use a combination of Hexagonal Architecture, CQRS, and Rich Domain Models.

## Procedure (Data Flows)

### 1. Listing Creation Flow
`Client Request` -> `Controller` -> `Service` -> `AbstractListingService.createListing()` [Template Method]
- `userService.findById()`
- `mapRequestToEntity()`
- `resolveEntities()` (e.g. Cache lookups)
- `validate()` (ListingValidationEngine)
- `save()`

### 2. Listing Publishing Flow
`ListingController` -> `ListingCommandService.publish()` -> `Listing.publish()` [Rich Domain] -> `ListingRepository.save()` -> `ApplicationEventPublisher` -> `Follow Module Listener`

### 3. Listing Search and Filtering
- Global Search uses `ListingSearchService.globalSearch()` with JPA Criteria database-level token filtering (`title`, `description`, `listingNo` backed by `pg_trgm` GIN indexes; tokens shorter than 2 chars are dropped, 2-char tokens are matched but cannot use the trigram index), deterministic `ORDER BY createdAt DESC, id DESC`, DB pagination, and N+1 prevention (`LEFT JOIN FETCH seller`). The search transaction sets `plan_cache_mode = force_custom_plan` (transaction-local) because PostgreSQL's generic plan for the prepared statement ignores the LIKE pattern and skips the trigram indexes.
- Category filtering uses `GenericListingFilterService.filter()` with JPA Criteria API and dynamic fetching.
- `ListingEnrichmentService.enrich` adds favorites, reviews, campaign prices and badges with one batch query each, on the request's thread. `ListingSearchService.findPricedByCategory` adds campaign prices only (Aura price benchmark).

### 4. View Tracking Flow
`ListingViewController` -> `ListingViewService.trackView()` [@Async]
- Owner check via `findSellerIdById`, viewer keyed by user id or server IP hash (never the client `sessionId`), Redis duplicate control (1-hour window), then entity loads and async save.

### 5. Price Update Flow (AOP)
Controller -> Service -> `@TrackPriceChange` -> Repository.save() -> `PriceHistoryAspect.recordPriceChange()` -> Notification logic.

## Pitfalls
- Breaking the `@Async` behavior in view tracking, causing request blocking.
- Adding an enrichment or a mapping that queries per listing instead of once per list, or that runs on another thread (each thread takes its own database connection).

## Related Files
- `src/main/java/com/serhat/secondhand/listing/application/common/ListingCommandService.java`
- `src/main/java/com/serhat/secondhand/listing/application/query/ListingSearchService.java`
