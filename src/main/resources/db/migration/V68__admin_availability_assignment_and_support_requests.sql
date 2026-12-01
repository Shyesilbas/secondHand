-- Admin availability (AVAILABLE / ON_TASK / AWAY), task auto-assignment timestamps,
-- and user support requests raised from orders and payment records.

ALTER TABLE admins
    ADD COLUMN IF NOT EXISTS availability            VARCHAR(20) NOT NULL DEFAULT 'AWAY',
    ADD COLUMN IF NOT EXISTS availability_changed_at TIMESTAMP,
    ADD COLUMN IF NOT EXISTS last_assigned_at        TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_admins_status_availability ON admins(status, availability);

ALTER TABLE admin_tasks
    ADD COLUMN IF NOT EXISTS assigned_at TIMESTAMP;

UPDATE admin_tasks SET assigned_at = claimed_at WHERE assigned_admin_id IS NOT NULL AND assigned_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_admin_tasks_unassigned_open
    ON admin_tasks(created_at) WHERE status = 'OPEN' AND assigned_admin_id IS NULL;

CREATE SEQUENCE IF NOT EXISTS support_request_no_seq START WITH 1 INCREMENT BY 1;

CREATE TABLE IF NOT EXISTS support_requests (
    id                BIGSERIAL PRIMARY KEY,
    request_no        VARCHAR(32)  NOT NULL UNIQUE,
    user_id           BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    subject_type      VARCHAR(20)  NOT NULL,
    order_id          BIGINT       REFERENCES orders(id) ON DELETE SET NULL,
    payment_id        UUID         REFERENCES payment(id) ON DELETE SET NULL,
    category          VARCHAR(40)  NOT NULL,
    message           TEXT         NOT NULL,
    status            VARCHAR(20)  NOT NULL DEFAULT 'OPEN',
    assigned_admin_id BIGINT       REFERENCES admins(id) ON DELETE SET NULL,
    admin_response    TEXT,
    resolved_at       TIMESTAMP,
    created_at        TIMESTAMP    NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_support_requests_user_created ON support_requests(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_support_requests_status_created ON support_requests(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_support_requests_order ON support_requests(order_id);
CREATE INDEX IF NOT EXISTS idx_support_requests_payment ON support_requests(payment_id);

CREATE TABLE IF NOT EXISTS support_request_items (
    support_request_id BIGINT NOT NULL REFERENCES support_requests(id) ON DELETE CASCADE,
    order_item_id      BIGINT NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
    PRIMARY KEY (support_request_id, order_item_id)
);

CREATE INDEX IF NOT EXISTS idx_support_request_items_item ON support_request_items(order_item_id);
