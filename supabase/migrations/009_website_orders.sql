-- Website orders for done-for-you service
CREATE TABLE IF NOT EXISTS website_orders (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  property_name TEXT,
  package TEXT NOT NULL CHECK (package IN ('starter', 'professional', 'premium')),
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'designing', 'building', 'review', 'launched', 'cancelled')),
  stripe_id TEXT,
  domain TEXT,
  style_notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_website_orders_email ON website_orders(email);
CREATE INDEX idx_website_orders_status ON website_orders(status);

ALTER TABLE website_orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "service_role_website_orders" ON website_orders FOR ALL USING (true) WITH CHECK (true);
