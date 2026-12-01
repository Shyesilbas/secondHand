-- Add inactivity_days parameter for dormant/win-back coupon audience segments

ALTER TABLE coupons
    ADD COLUMN IF NOT EXISTS inactivity_days INTEGER;
