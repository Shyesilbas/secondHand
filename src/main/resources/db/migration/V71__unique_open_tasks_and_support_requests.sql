-- The "one open task per record" and "one open help request per user and record" rules were checked in
-- code only (look, then insert), so two concurrent requests could both pass. These partial unique indexes
-- make the database the last word. Existing duplicates are closed first (newest kept) so the indexes build.

-- Older duplicate open tasks for the same record: keep the newest, close the rest.
UPDATE admin_tasks t
SET status = 'CLOSED',
    closed_at = NOW(),
    resolution_note = 'Yinelenen görev olarak kapatıldı.',
    updated_at = NOW()
WHERE t.status IN ('OPEN', 'IN_PROGRESS')
  AND t.reference_type IS NOT NULL
  AND EXISTS (SELECT 1 FROM admin_tasks n
              WHERE n.reference_type = t.reference_type
                AND n.reference_id = t.reference_id
                AND n.status IN ('OPEN', 'IN_PROGRESS')
                AND (n.created_at, n.id) > (t.created_at, t.id));

CREATE UNIQUE INDEX IF NOT EXISTS uq_admin_tasks_open_reference
    ON admin_tasks (reference_type, reference_id)
    WHERE status IN ('OPEN', 'IN_PROGRESS') AND reference_type IS NOT NULL;

-- Older duplicate open help requests by the same user about the same record: keep the newest.
UPDATE support_requests r
SET status = 'RESOLVED',
    admin_response = 'Aynı kayıt için açılan diğer talebinizle birleştirildi.',
    resolved_at = NOW(),
    updated_at = NOW()
WHERE r.status IN ('OPEN', 'IN_PROGRESS')
  AND EXISTS (SELECT 1 FROM support_requests n
              WHERE n.user_id = r.user_id
                AND n.subject_type = r.subject_type
                AND n.status IN ('OPEN', 'IN_PROGRESS')
                AND (n.created_at, n.id) > (r.created_at, r.id)
                AND ((r.subject_type = 'ORDER' AND n.order_id = r.order_id)
                  OR (r.subject_type = 'PAYMENT' AND n.payment_id = r.payment_id)
                  OR (r.subject_type = 'SANCTION' AND n.sanction_id = r.sanction_id)));

CREATE UNIQUE INDEX IF NOT EXISTS uq_support_requests_open_order
    ON support_requests (user_id, order_id)
    WHERE subject_type = 'ORDER' AND status IN ('OPEN', 'IN_PROGRESS');

CREATE UNIQUE INDEX IF NOT EXISTS uq_support_requests_open_payment
    ON support_requests (user_id, payment_id)
    WHERE subject_type = 'PAYMENT' AND status IN ('OPEN', 'IN_PROGRESS');

CREATE UNIQUE INDEX IF NOT EXISTS uq_support_requests_open_sanction
    ON support_requests (user_id, sanction_id)
    WHERE subject_type = 'SANCTION' AND status IN ('OPEN', 'IN_PROGRESS');
