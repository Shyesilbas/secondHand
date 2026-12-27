-- 1. Declared on the entities but never created by a migration: databases first built by Hibernate have them,
--    databases built by Flyway alone do not.
CREATE INDEX IF NOT EXISTS idx_campaign_active_ends ON campaigns (active, ends_at);
CREATE INDEX IF NOT EXISTS idx_campaign_seller_active_time ON campaigns (seller_id, active, starts_at, ends_at);
CREATE INDEX IF NOT EXISTS idx_campaign_seller_created ON campaigns (seller_id, created_at);
CREATE INDEX IF NOT EXISTS idx_chat_rooms_last_msg_time ON chat_rooms (last_message_time);
CREATE INDEX IF NOT EXISTS idx_listing_view_date ON listing_views (viewed_at);
CREATE INDEX IF NOT EXISTS idx_listing_view_session ON listing_views (session_id);
CREATE INDEX IF NOT EXISTS idx_listing_view_user ON listing_views (user_id);
CREATE INDEX IF NOT EXISTS idx_messages_room_created ON messages (chat_room_id, created_at);
CREATE INDEX IF NOT EXISTS idx_offers_status_expires_at ON offers (status, expires_at);
CREATE INDEX IF NOT EXISTS idx_payment_from_user_idempotency ON payment (from_user_id, idempotency_key);
CREATE INDEX IF NOT EXISTS idx_showcase_created ON showcases (created_at);
CREATE INDEX IF NOT EXISTS idx_showcase_status_end ON showcases (status, end_date);

-- 2. Foreign keys that are read by value on list and detail pages.
CREATE INDEX IF NOT EXISTS idx_order_item_cancels_order_item ON order_item_cancels (order_item_id);
CREATE INDEX IF NOT EXISTS idx_order_item_refunds_order_item ON order_item_refunds (order_item_id);
CREATE INDEX IF NOT EXISTS idx_complaints_listing ON complaints (listing_id);
CREATE INDEX IF NOT EXISTS idx_campaign_eligible_types_campaign ON campaign_eligible_types (campaign_id);
CREATE INDEX IF NOT EXISTS idx_coupon_eligible_users_coupon ON coupon_eligible_users (coupon_id);
CREATE INDEX IF NOT EXISTS idx_offers_parent_offer ON offers (parent_offer_id);

-- Hibernate-built databases lack the (coupon_id, listing_type) primary key that already serves this lookup.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint
                   WHERE conrelid = 'coupon_eligible_types'::regclass AND contype = 'p') THEN
        CREATE INDEX IF NOT EXISTS idx_coupon_eligible_types_coupon ON coupon_eligible_types (coupon_id);
    END IF;
END $$;

-- 3. Forum search: LIKE '%word%' on three columns. Skipped where pg_trgm is not installed (see V35).
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm') THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_forum_thread_title_trgm ON forum_thread USING gin (LOWER(title) gin_trgm_ops)';
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_forum_thread_description_trgm ON forum_thread USING gin (LOWER(description) gin_trgm_ops)';
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_forum_thread_keywords_trgm ON forum_thread USING gin (LOWER(keywords) gin_trgm_ops)';
    END IF;
END $$;

-- 4. Prefixes of a wider index on the same table: they never answer a query the wider one cannot, but every write
--    pays for them.
DROP INDEX IF EXISTS idx_verification_codes_user_id;          -- idx_verification_codes_user_type_created
DROP INDEX IF EXISTS idx_orders_status;                       -- idx_orders_status_created
DROP INDEX IF EXISTS idx_cart_user;                           -- unique (user_id, listing_id)
DROP INDEX IF EXISTS idx_messages_recipient_id;               -- idx_messages_recipient_read
DROP INDEX IF EXISTS idx_favorite_lists_user_id;              -- idx_favorite_lists_user_name
DROP INDEX IF EXISTS idx_showcases_listing_id;                -- idx_showcases_listing_status
DROP INDEX IF EXISTS idx_user_agreements_user_id;             -- idx_user_agreements_user_accepted
DROP INDEX IF EXISTS idx_event_read_lookup;                   -- uk_notification_event_reads_event_user
DROP INDEX IF EXISTS idx_listing_attribute_options_definition; -- uq_listing_attribute_option
DROP INDEX IF EXISTS idx_electronic_model_variants_model;     -- uq_electronic_model_variant_name
DROP INDEX IF EXISTS idx_user_blocks_blocker;                 -- uq_user_blocks_pair
DROP INDEX IF EXISTS idx_admins_status;                       -- idx_admins_status_availability
