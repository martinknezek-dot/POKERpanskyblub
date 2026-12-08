-- migration_v8.sql — centralized state backups on tournament completion
-- Run once in Supabase SQL Editor after migration_v7.sql
--
-- Stores a full JSON snapshot of live app tables after each finalized
-- tournament so an admin can restore the entire DB state in an emergency.

CREATE TABLE IF NOT EXISTS poker_state_backups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  tournament_id INT NOT NULL,
  tournament_name TEXT NOT NULL,
  payload JSONB NOT NULL
);

CREATE INDEX IF NOT EXISTS poker_state_backups_created_at_idx
  ON poker_state_backups (created_at DESC);

ALTER TABLE poker_state_backups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_all_poker_state_backups" ON poker_state_backups;
CREATE POLICY "anon_all_poker_state_backups"
  ON poker_state_backups
  FOR ALL
  TO anon
  USING (true)
  WITH CHECK (true);
