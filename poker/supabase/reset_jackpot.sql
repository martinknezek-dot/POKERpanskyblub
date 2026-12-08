-- reset_jackpot.sql — wipe jackpot history and zero out carryover/baseline
-- Run once in Supabase SQL Editor when you want a clean jackpot slate.

TRUNCATE TABLE poker_jackpot_history;

UPDATE poker_game_state
SET
  jackpot_carryover = 0,
  jackpot_baseline = 0,
  updated_at = now()
WHERE id = 1;
