-- Migration 105: Partial index for unread-inbox count (P-C4)
-- The unread badge query runs on every manager page load (Sidebar mount +
-- BottomTabBar 60s poll):
--   SELECT COUNT(*) FROM messages
--   WHERE property_id = ? AND sender = 'guest' AND read = false
-- Existing indexes cover (property_id, created_at) only — sender + read were
-- unindexed, forcing a scan of the whole property thread. This partial index
-- covers exactly the hot predicate and stays tiny (only unread guest rows).

CREATE INDEX IF NOT EXISTS idx_messages_unread_inbox
  ON messages (property_id)
  WHERE sender = 'guest' AND read = false;
