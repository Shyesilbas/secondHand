-- Isolated Admin Identity, Refresh Token Rotation, and Admin Task / Performance Tracking

CREATE SEQUENCE IF NOT EXISTS admin_no_seq START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS admin_task_no_seq START WITH 1 INCREMENT BY 1;

CREATE TABLE IF NOT EXISTS admins (
    id                  BIGSERIAL PRIMARY KEY,
    admin_no            VARCHAR(32)  NOT NULL UNIQUE,
    email               VARCHAR(150) NOT NULL UNIQUE,
    password_hash       VARCHAR(255) NOT NULL,
    full_name           VARCHAR(120) NOT NULL,
    department          VARCHAR(40)  NOT NULL DEFAULT 'OPERATIONS',
    title               VARCHAR(100),
    status              VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE',
    created_by_admin_id BIGINT       REFERENCES admins(id) ON DELETE SET NULL,
    last_login_at       TIMESTAMP,
    created_at          TIMESTAMP    NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admins_status ON admins(status);
CREATE INDEX IF NOT EXISTS idx_admins_department ON admins(department);

CREATE TABLE IF NOT EXISTS admin_tokens (
    id           BIGSERIAL PRIMARY KEY,
    admin_id     BIGINT       NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
    token_hash   VARCHAR(128) NOT NULL UNIQUE,
    family_id    VARCHAR(64)  NOT NULL,
    token_status VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE',
    expires_at   TIMESTAMP    NOT NULL,
    created_at   TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_tokens_admin_status ON admin_tokens(admin_id, token_status);
CREATE INDEX IF NOT EXISTS idx_admin_tokens_family ON admin_tokens(family_id);

CREATE TABLE IF NOT EXISTS admin_tasks (
    id                BIGSERIAL PRIMARY KEY,
    task_no           VARCHAR(32)  NOT NULL UNIQUE,
    task_type         VARCHAR(40)  NOT NULL,
    status            VARCHAR(20)  NOT NULL DEFAULT 'OPEN',
    priority          VARCHAR(20)  NOT NULL DEFAULT 'NORMAL',
    title             VARCHAR(200) NOT NULL,
    description       TEXT,
    reference_type    VARCHAR(40),
    reference_id      VARCHAR(100),
    assigned_admin_id BIGINT       REFERENCES admins(id) ON DELETE SET NULL,
    claimed_at        TIMESTAMP,
    due_at            TIMESTAMP,
    closed_at         TIMESTAMP,
    resolution_note   TEXT,
    created_at        TIMESTAMP    NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_tasks_status_created ON admin_tasks(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_tasks_assigned_status ON admin_tasks(assigned_admin_id, status);
CREATE INDEX IF NOT EXISTS idx_admin_tasks_assigned_closed ON admin_tasks(assigned_admin_id, closed_at);
CREATE INDEX IF NOT EXISTS idx_admin_tasks_reference ON admin_tasks(reference_type, reference_id);
