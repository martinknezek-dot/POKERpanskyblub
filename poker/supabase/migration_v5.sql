-- migration_v5.sql — unique voting tokens per player
-- Run once in Supabase SQL Editor after migration_v4.sql

ALTER TABLE poker_players
  ADD COLUMN IF NOT EXISTS voting_token TEXT UNIQUE
  DEFAULT substr(md5(random()::text), 1, 10);

UPDATE poker_players
SET voting_token = substr(md5(random()::text || id::text), 1, 10)
WHERE voting_token IS NULL;

ALTER TABLE poker_players
  ALTER COLUMN voting_token SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_poker_players_voting_token
  ON poker_players (voting_token);
