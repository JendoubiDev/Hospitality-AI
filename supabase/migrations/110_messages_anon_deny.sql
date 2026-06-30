-- Migration 110: explicitly deny the anon role on messages (audit A-2)
--
-- The anon SELECT/INSERT policies on messages used a subquery joining `bookings`
-- (property_id IN (SELECT ... FROM rooms JOIN bookings WHERE b.id = messages.booking_id)).
-- That looks like a per-booking scope but is effectively a no-op gate today: anon
-- has no RLS access to `bookings`, so the subquery is always empty and anon is
-- denied. The danger is fragility — the moment anyone adds an anon-readable
-- bookings policy, this silently opens ALL guest↔host messages cross-tenant
-- (read + spoofed insert) to anyone holding the public key.
--
-- Guests never touch messages via the anon key: the stay/chat surfaces read
-- through the HMAC-token-gated /api/messages (admin client) and send through the
-- same route. So make anon deny EXPLICIT and unconditional. (Live guest realtime
-- already received nothing under the old policy; a token-gated realtime channel
-- is the separate follow-up if live guest updates are wanted.)

DROP POLICY IF EXISTS "messages_select_anon" ON public.messages;
CREATE POLICY "messages_select_anon" ON public.messages
  FOR SELECT TO anon USING (false);

DROP POLICY IF EXISTS "messages_insert_anon" ON public.messages;
CREATE POLICY "messages_insert_anon" ON public.messages
  FOR INSERT TO anon WITH CHECK (false);
