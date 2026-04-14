-- Rental agreements for bookings
CREATE TABLE IF NOT EXISTS rental_agreements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  property_id uuid NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  template_snapshot text NOT NULL, -- full agreement text at time of generation
  pdf_url text, -- Supabase Storage URL
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'expired')),
  accepted_at timestamptz,
  accepted_ip text,
  accepted_user_agent text,
  accepted_method text CHECK (accepted_method IN ('email', 'guide', 'widget')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE (booking_id)
);

CREATE INDEX idx_rental_agreements_booking ON rental_agreements(booking_id);
CREATE INDEX idx_rental_agreements_property ON rental_agreements(property_id);
CREATE INDEX idx_rental_agreements_status ON rental_agreements(status);

ALTER TABLE rental_agreements ENABLE ROW LEVEL SECURITY;
