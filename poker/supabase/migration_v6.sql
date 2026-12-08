-- migration_v6.sql — saved venue directory + place voting options
-- Run once in Supabase SQL Editor after migration_v5.sql
--
-- Note: voting options live in poker_votes (vote_type column), not poker_voting_options.

CREATE TABLE IF NOT EXISTS poker_saved_places (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  url TEXT,
  phone TEXT,
  address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE poker_votes ADD COLUMN IF NOT EXISTS url TEXT;

ALTER TABLE poker_votes DROP CONSTRAINT IF EXISTS poker_votes_vote_type_check;
ALTER TABLE poker_votes ADD CONSTRAINT poker_votes_vote_type_check
  CHECK (vote_type IN ('date', 'place', 'location'));

UPDATE poker_votes SET vote_type = 'place' WHERE vote_type = 'location';

ALTER TABLE poker_saved_places ENABLE ROW LEVEL SECURITY;

CREATE POLICY "anon_all_poker_saved_places" ON poker_saved_places
  FOR ALL TO anon USING (true) WITH CHECK (true);
