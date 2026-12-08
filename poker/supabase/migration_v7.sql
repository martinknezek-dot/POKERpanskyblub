-- migration_v7.sql — admin-confirmed "final" poker details (date + place)
-- Run once in Supabase SQL Editor after migration_v6.sql
--
-- These columns hold the confirmed, player-facing poker details. They are
-- populated automatically from the voting winners when the admin closes
-- voting, and can be freely overridden afterwards via the admin "Zadat
-- finální detaily" form. All columns are nullable — no active/confirmed
-- poker plan is represented by all-NULL values.

ALTER TABLE poker_game_state ADD COLUMN IF NOT EXISTS final_date TEXT;
ALTER TABLE poker_game_state ADD COLUMN IF NOT EXISTS final_place_name TEXT;
ALTER TABLE poker_game_state ADD COLUMN IF NOT EXISTS final_place_url TEXT;
ALTER TABLE poker_game_state ADD COLUMN IF NOT EXISTS final_place_phone TEXT;
ALTER TABLE poker_game_state ADD COLUMN IF NOT EXISTS final_place_address TEXT;
