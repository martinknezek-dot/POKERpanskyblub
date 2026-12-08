-- Migration v2: Run in Supabase SQL Editor after schema.sql

ALTER TABLE poker_game_state
  ADD COLUMN IF NOT EXISTS league_name TEXT NOT NULL DEFAULT 'Firemní Pokerová Liga',
  ADD COLUMN IF NOT EXISTS jackpot_carryover INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS jackpot_baseline INT NOT NULL DEFAULT 0;

ALTER TABLE poker_votes
  ADD COLUMN IF NOT EXISTS player_votes JSONB NOT NULL DEFAULT '{}'::jsonb;

-- Optional: migrate legacy votes_count into empty player_votes (no-op for weighted system)
COMMENT ON COLUMN poker_votes.player_votes IS 'Map of playerId -> yes|maybe|no (weighted 2/1/0)';
