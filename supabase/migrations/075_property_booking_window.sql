-- Migration 075: per-property booking window cap
-- Lets a host narrow the global 540-day cap (e.g. a B&B that doesn't
-- want to commit beyond 6 months sets it to 180). Cannot widen past
-- 540 — that's the technical ceiling tied to Stripe authorization
-- lifetimes and operational risk (see src/lib/booking-window.ts).

ALTER TABLE properties
  ADD COLUMN IF NOT EXISTS max_booking_window_days INTEGER NOT NULL
    DEFAULT 540
    CHECK (max_booking_window_days BETWEEN 30 AND 540);

COMMENT ON COLUMN properties.max_booking_window_days IS
  'How far in advance a guest can book. Must be 30..540. Default 540 (~18 months) matches the global ceiling; hosts may tighten but never widen.';
