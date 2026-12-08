-- Migration v3: Tournament history separation & active match state
-- Run in Supabase SQL Editor

ALTER TABLE poker_game_state
  ADD COLUMN IF NOT EXISTS tournament_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS active_tournament JSONB DEFAULT NULL;

-- Migrate completed tournaments from legacy `tournaments` column if present
UPDATE poker_game_state
SET tournament_history = COALESCE(
  (
    SELECT jsonb_agg(elem)
    FROM jsonb_array_elements(tournaments) elem
    WHERE (elem->>'completed')::boolean = true
  ),
  '[]'::jsonb
)
WHERE id = 1 AND jsonb_array_length(COALESCE(tournament_history, '[]'::jsonb)) = 0;

COMMENT ON COLUMN poker_game_state.tournament_history IS 'Locked completed tournament records';
COMMENT ON COLUMN poker_game_state.active_tournament IS 'In-progress tournament (null when idle)';
