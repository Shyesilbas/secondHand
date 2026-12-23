-- The monthly AI listing quota was stored and reset but never checked.
ALTER TABLE users DROP COLUMN ai_listing_quota;

-- Stock is reserved in Redis at checkout, never per cart row; these columns were always empty.
-- Their indexes go with them.
ALTER TABLE carts
    DROP COLUMN reserved_at,
    DROP COLUMN reservation_end_time,
    DROP COLUMN is_reserved;
