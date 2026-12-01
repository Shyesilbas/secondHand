-- Admin sanctions get a policy trail and a second-admin approval step for account blocks.
-- A PENDING_APPROVAL sanction restricts nothing until another admin approves it (status ACTIVE);
-- REJECTED keeps the request on record. admin_tasks.excluded_admin_id keeps the requester off
-- the approval task (routing, claim and reassignment all skip that admin).

ALTER TABLE user_sanctions
    ADD COLUMN IF NOT EXISTS suspend_listings     BOOLEAN       NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS policy_level         INTEGER,
    ADD COLUMN IF NOT EXISTS policy_followed      BOOLEAN,
    ADD COLUMN IF NOT EXISTS decided_by_admin_id  BIGINT        REFERENCES admins(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS decided_by_label     VARCHAR(160),
    ADD COLUMN IF NOT EXISTS decided_at           TIMESTAMP,
    ADD COLUMN IF NOT EXISTS decision_note        VARCHAR(2000);

CREATE INDEX IF NOT EXISTS idx_user_sanctions_pending
    ON user_sanctions(created_at) WHERE status = 'PENDING_APPROVAL';
CREATE INDEX IF NOT EXISTS idx_user_sanctions_status_created
    ON user_sanctions(status, created_at DESC);

ALTER TABLE admin_tasks
    ADD COLUMN IF NOT EXISTS excluded_admin_id BIGINT REFERENCES admins(id) ON DELETE SET NULL;
