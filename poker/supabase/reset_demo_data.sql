-- =============================================================================
-- RESET TEST / DEMO DATA (keeps roster + saved places)
-- Run once in Supabase SQL Editor.
-- =============================================================================
-- PRESERVED:
--   poker_players        — player roster + voting tokens
--   poker_saved_places   — venue directory
--
-- WIPED:
--   poker_votes            — date/place voting options
--   poker_season_archive   — Hall of Fame season archives
--   poker_jackpot_history  — jackpot win log
--   poker_state_backups    — tournament completion snapshots
--   poker_game_state       — RESET in place (single row id=1 must remain)
--
-- NOTE: Tournament results, live sessions, timer, jackpot carryover, season
-- history, and final poker details all live inside poker_game_state JSON /
-- columns — there is no separate matches/results table.
-- =============================================================================

BEGIN;

-- 1) Clear history / voting / backup tables
TRUNCATE TABLE
  poker_votes,
  poker_season_archive,
  poker_jackpot_history,
  poker_state_backups
RESTART IDENTITY CASCADE;

-- 2) Reset the singleton game-state row (do NOT truncate — app requires id=1)
UPDATE poker_game_state
SET
  is_active_tournament = false,
  is_double_tournament = false,
  tournament_number = 1,
  timer_seconds_left = 1200,
  timer_is_running = false,
  timer_current_level = 1,
  timer_level_duration = 1200,
  timer_updated_at = now(),
  live_players = '[]'::jsonb,
  tournaments = '[]'::jsonb,
  tournament_history = '[]'::jsonb,
  active_tournament = NULL,
  jackpot_carryover = 0,
  jackpot_baseline = 0,
  voting_state = '{"closed":false,"winningDateId":null,"winningLocationId":null}'::jsonb,
  final_date = NULL,
  final_place_name = NULL,
  final_place_url = NULL,
  final_place_phone = NULL,
  final_place_address = NULL,
  -- Keep league_name + season_year as currently configured by admin
  updated_at = now()
WHERE id = 1;

-- Ensure the singleton row exists even if it was somehow missing
INSERT INTO poker_game_state (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

COMMIT;

-- Optional verification:
-- SELECT
--   (SELECT count(*) FROM poker_players) AS players,
--   (SELECT count(*) FROM poker_votes) AS votes,
--   (SELECT count(*) FROM poker_season_archive) AS archives,
--   (SELECT count(*) FROM poker_jackpot_history) AS jackpots,
--   (SELECT count(*) FROM poker_state_backups) AS backups,
--   (SELECT jsonb_array_length(tournament_history) FROM poker_game_state WHERE id = 1) AS history_len;
