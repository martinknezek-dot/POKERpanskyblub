-- migration_v10.sql — full standings snapshot for Hall of Fame archives
-- Run once in Supabase SQL Editor after migration_v9.sql

ALTER TABLE poker_season_archive
  ADD COLUMN IF NOT EXISTS standings_snapshot JSONB DEFAULT NULL;
