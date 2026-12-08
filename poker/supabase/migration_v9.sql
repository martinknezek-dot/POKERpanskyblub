-- migration_v9.sql — active season year for header + archive labeling
-- Run once in Supabase SQL Editor after migration_v8.sql

ALTER TABLE poker_game_state
  ADD COLUMN IF NOT EXISTS season_year INT NOT NULL DEFAULT 2026;
