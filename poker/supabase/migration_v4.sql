-- Migration v4: Hall of Fame, voting state, vote sort dates
-- Run after schema.sql, migration_v2.sql, migration_v3.sql

-- Voting closure state on game row
ALTER TABLE poker_game_state
  ADD COLUMN IF NOT EXISTS voting_state JSONB NOT NULL DEFAULT '{"closed":false,"winningDateId":null,"winningLocationId":null}'::jsonb;

-- Chronological sort key for date vote options
ALTER TABLE poker_votes
  ADD COLUMN IF NOT EXISTS sort_date TEXT;

-- Season archives (top 3 per ended season)
CREATE TABLE IF NOT EXISTS poker_season_archive (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season_label TEXT NOT NULL,
  ended_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  top_players JSONB NOT NULL DEFAULT '[]'::jsonb
);

-- Jackpot winner log across all tournaments
CREATE TABLE IF NOT EXISTS poker_jackpot_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season_slot INT NOT NULL,
  tournament_month TEXT NOT NULL,
  player_id UUID,
  player_name TEXT NOT NULL,
  hand TEXT NOT NULL CHECK (hand IN ('poker', 'postupka')),
  amount INT NOT NULL DEFAULT 0,
  won_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE poker_season_archive ENABLE ROW LEVEL SECURITY;
ALTER TABLE poker_jackpot_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "anon_all_poker_season_archive"
  ON poker_season_archive FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE POLICY "anon_all_poker_jackpot_history"
  ON poker_jackpot_history FOR ALL TO anon USING (true) WITH CHECK (true);

-- Realtime (optional, run once):
-- ALTER PUBLICATION supabase_realtime ADD TABLE poker_season_archive;
-- ALTER PUBLICATION supabase_realtime ADD TABLE poker_jackpot_history;
