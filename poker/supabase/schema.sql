-- Spusťte tento skript v Supabase SQL Editoru (jednorázově)

CREATE TABLE IF NOT EXISTS poker_players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS poker_game_state (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  is_active_tournament BOOLEAN NOT NULL DEFAULT false,
  is_double_tournament BOOLEAN NOT NULL DEFAULT false,
  tournament_number INT NOT NULL DEFAULT 1,
  timer_seconds_left INT NOT NULL DEFAULT 1200,
  timer_is_running BOOLEAN NOT NULL DEFAULT false,
  timer_current_level INT NOT NULL DEFAULT 1,
  timer_level_duration INT NOT NULL DEFAULT 1200,
  timer_updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  live_players JSONB NOT NULL DEFAULT '[]'::jsonb,
  tournaments JSONB NOT NULL DEFAULT '[]'::jsonb,
  tournament_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  active_tournament JSONB DEFAULT NULL,
  league_name TEXT NOT NULL DEFAULT 'Firemní Pokerová Liga',
  jackpot_carryover INT NOT NULL DEFAULT 0,
  jackpot_baseline INT NOT NULL DEFAULT 0,
  voting_state JSONB NOT NULL DEFAULT '{"closed":false,"winningDateId":null,"winningLocationId":null}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS poker_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vote_type TEXT NOT NULL CHECK (vote_type IN ('date', 'location')),
  label TEXT NOT NULL,
  votes_count INT NOT NULL DEFAULT 0,
  player_votes JSONB NOT NULL DEFAULT '{}'::jsonb,
  sort_date TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS poker_season_archive (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season_label TEXT NOT NULL,
  ended_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  top_players JSONB NOT NULL DEFAULT '[]'::jsonb
);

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

INSERT INTO poker_game_state (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

ALTER TABLE poker_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE poker_season_archive ENABLE ROW LEVEL SECURITY;
ALTER TABLE poker_jackpot_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "anon_all_poker_players" ON poker_players FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "anon_all_poker_game_state" ON poker_game_state FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "anon_all_poker_votes" ON poker_votes FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "anon_all_poker_season_archive" ON poker_season_archive FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "anon_all_poker_jackpot_history" ON poker_jackpot_history FOR ALL TO anon USING (true) WITH CHECK (true);

-- Realtime (spusťte jen jednou; při opakování může hlásit, že tabulka už je v publikaci)
-- ALTER PUBLICATION supabase_realtime ADD TABLE poker_players;
-- ALTER PUBLICATION supabase_realtime ADD TABLE poker_game_state;
-- ALTER PUBLICATION supabase_realtime ADD TABLE poker_votes;
