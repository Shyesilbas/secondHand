-- Every moderation restriction becomes its own record (user_sanctions). The restriction columns on
-- users stay as a snapshot recomputed from the active records; enforcement reads the records.

CREATE SEQUENCE IF NOT EXISTS user_sanction_no_seq START WITH 1 INCREMENT BY 1;

CREATE TABLE IF NOT EXISTS user_sanctions (
    id                  UUID          PRIMARY KEY,
    sanction_no         VARCHAR(32)   NOT NULL UNIQUE,
    user_id             BIGINT        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    block_chat          BOOLEAN       NOT NULL DEFAULT FALSE,
    block_listing       BOOLEAN       NOT NULL DEFAULT FALSE,
    block_offer         BOOLEAN       NOT NULL DEFAULT FALSE,
    block_checkout      BOOLEAN       NOT NULL DEFAULT FALSE,
    account_block       BOOLEAN       NOT NULL DEFAULT FALSE,
    source              VARCHAR(20)   NOT NULL,
    reason_category     VARCHAR(40)   NOT NULL,
    user_message        VARCHAR(1000) NOT NULL,
    internal_note       VARCHAR(2000),
    complaint_id        VARCHAR(36)   REFERENCES complaints(id) ON DELETE SET NULL,
    support_request_id  BIGINT        REFERENCES support_requests(id) ON DELETE SET NULL,
    order_number        VARCHAR(50),
    status              VARCHAR(20)   NOT NULL DEFAULT 'ACTIVE',
    starts_at           TIMESTAMP     NOT NULL,
    ends_at             TIMESTAMP,
    created_by_admin_id BIGINT        REFERENCES admins(id) ON DELETE SET NULL,
    created_by_label    VARCHAR(160),
    lifted_at           TIMESTAMP,
    lifted_by_admin_id  BIGINT        REFERENCES admins(id) ON DELETE SET NULL,
    lifted_by_label     VARCHAR(160),
    lift_reason         VARCHAR(2000),
    lift_user_message   VARCHAR(1000),
    created_at          TIMESTAMP     NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMP     NOT NULL DEFAULT NOW(),
    version             BIGINT        NOT NULL DEFAULT 0,
    CONSTRAINT chk_user_sanctions_scope
        CHECK (account_block OR block_chat OR block_listing OR block_offer OR block_checkout),
    CONSTRAINT chk_user_sanctions_end
        CHECK (account_block OR ends_at IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_user_sanctions_user_created ON user_sanctions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_sanctions_active_user ON user_sanctions(user_id) WHERE status = 'ACTIVE';
CREATE INDEX IF NOT EXISTS idx_user_sanctions_active_end ON user_sanctions(ends_at) WHERE status = 'ACTIVE';
CREATE INDEX IF NOT EXISTS idx_user_sanctions_complaint ON user_sanctions(complaint_id);
CREATE INDEX IF NOT EXISTS idx_user_sanctions_support ON user_sanctions(support_request_id);

ALTER TABLE users ALTER COLUMN restriction_reason TYPE VARCHAR(1000);

-- Backfill: blocked accounts become permanent account blocks.
INSERT INTO user_sanctions (id, sanction_no, user_id, block_chat, block_listing, block_offer, block_checkout,
                            account_block, source, reason_category, user_message, status, starts_at, ends_at)
SELECT gen_random_uuid(),
       'SNC-' || EXTRACT(YEAR FROM NOW())::INT || '-' || LPAD(nextval('user_sanction_no_seq')::TEXT, 4, '0'),
       u.id, TRUE, TRUE, TRUE, TRUE, TRUE, 'LEGACY', 'OTHER',
       COALESCE(NULLIF(u.restriction_reason, ''), 'Hesabınız yönetim tarafından kapatıldı.'),
       'ACTIVE', COALESCE(u.last_penalized_at, NOW()), NULL
FROM users u
WHERE u.acc_status = 'BLOCKED';

-- Backfill: running temporary restrictions keep their old reach (offers and checkout were always blocked).
INSERT INTO user_sanctions (id, sanction_no, user_id, block_chat, block_listing, block_offer, block_checkout,
                            account_block, source, reason_category, user_message, status, starts_at, ends_at)
SELECT gen_random_uuid(),
       'SNC-' || EXTRACT(YEAR FROM NOW())::INT || '-' || LPAD(nextval('user_sanction_no_seq')::TEXT, 4, '0'),
       u.id, u.is_chat_restricted, u.is_listing_restricted, TRUE, TRUE, FALSE, 'LEGACY', 'OTHER',
       COALESCE(NULLIF(u.restriction_reason, ''), 'Hesabınız geçici olarak kısıtlandı.'),
       'ACTIVE', COALESCE(u.last_penalized_at, NOW()), u.banned_until
FROM users u
WHERE u.acc_status <> 'BLOCKED'
  AND u.banned_until IS NOT NULL
  AND u.banned_until > NOW();

-- Help requests can now be raised about a sanction (the appeal path for admin restrictions).
ALTER TABLE support_requests
    ADD COLUMN IF NOT EXISTS sanction_id UUID REFERENCES user_sanctions(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_support_requests_sanction ON support_requests(sanction_id);
