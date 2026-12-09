/*
# Create typing_results table (single-tenant, no auth)

1. New Tables
- `typing_results`: one row per completed typing exercise
  - `id` (uuid, primary key)
  - `paragraph_index` (integer, not null): index of the paragraph in the passage
  - `wpm` (numeric, not null): words per minute
  - `accuracy` (numeric, not null): accuracy percentage 0-100
  - `errors` (integer, not null): number of mistakes made
  - `duration_seconds` (numeric, not null): elapsed time
  - `created_at` (timestamp, defaults to now)
2. Security
- Enable RLS on `typing_results`.
- Grant SELECT, INSERT to `anon` + `authenticated` (no-auth app, data intentionally shared).
- Allow anon + authenticated to select and insert rows; no update/delete needed.
*/

CREATE TABLE IF NOT EXISTS typing_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  paragraph_index integer NOT NULL,
  wpm numeric(6,2) NOT NULL,
  accuracy numeric(5,2) NOT NULL,
  errors integer NOT NULL,
  duration_seconds numeric(8,2) NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE typing_results ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT ON typing_results TO anon, authenticated;

DROP POLICY IF EXISTS "anon_select_typing_results" ON typing_results;
CREATE POLICY "anon_select_typing_results" ON typing_results
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_typing_results" ON typing_results;
CREATE POLICY "anon_insert_typing_results" ON typing_results
FOR INSERT TO anon, authenticated WITH CHECK (true);
