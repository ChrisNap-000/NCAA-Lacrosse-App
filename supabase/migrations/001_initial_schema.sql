-- NCAA Men's Lacrosse App — Initial Schema
-- Run this in your Supabase SQL editor or via the Supabase CLI

-- ============================================================
-- TEAMS
-- ============================================================
CREATE TABLE IF NOT EXISTS teams (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  espn_id       TEXT UNIQUE NOT NULL,
  name          TEXT NOT NULL,
  short_name    TEXT,
  abbreviation  TEXT,
  conference    TEXT,
  logo_url      TEXT,
  color         TEXT,
  alternate_color TEXT,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_teams_espn_id ON teams(espn_id);
CREATE INDEX idx_teams_conference ON teams(conference);

-- ============================================================
-- PLAYERS
-- ============================================================
CREATE TABLE IF NOT EXISTS players (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  espn_id     TEXT UNIQUE,
  team_id     UUID REFERENCES teams(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  first_name  TEXT,
  last_name   TEXT,
  number      TEXT,
  position    TEXT,
  year        TEXT,   -- FR, SO, JR, SR, GR
  height      TEXT,
  weight      TEXT,
  hometown    TEXT,
  photo_url   TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_players_team_id ON players(team_id);
CREATE INDEX idx_players_espn_id ON players(espn_id);

-- ============================================================
-- GAMES
-- ============================================================
CREATE TABLE IF NOT EXISTS games (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  espn_id         TEXT UNIQUE NOT NULL,
  home_team_id    UUID REFERENCES teams(id),
  away_team_id    UUID REFERENCES teams(id),
  home_score      INTEGER DEFAULT 0,
  away_score      INTEGER DEFAULT 0,
  -- status: scheduled | in_progress | final | postponed | cancelled
  status          TEXT NOT NULL DEFAULT 'scheduled',
  status_detail   TEXT,
  period          INTEGER DEFAULT 0,
  clock           TEXT,
  date            TIMESTAMPTZ NOT NULL,
  venue           TEXT,
  venue_city      TEXT,
  venue_state     TEXT,
  broadcast       TEXT,   -- 'ESPN', 'ESPNU', 'ESPN+', etc.
  broadcast_url   TEXT,
  neutral_site    BOOLEAN DEFAULT FALSE,
  season          INTEGER NOT NULL,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_games_espn_id ON games(espn_id);
CREATE INDEX idx_games_date ON games(date);
CREATE INDEX idx_games_status ON games(status);
CREATE INDEX idx_games_season ON games(season);
CREATE INDEX idx_games_home_team ON games(home_team_id);
CREATE INDEX idx_games_away_team ON games(away_team_id);

-- ============================================================
-- PLAYER GAME STATS
-- ============================================================
CREATE TABLE IF NOT EXISTS player_game_stats (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id         UUID REFERENCES players(id) ON DELETE CASCADE,
  game_id           UUID REFERENCES games(id) ON DELETE CASCADE,
  team_id           UUID REFERENCES teams(id),
  goals             INTEGER DEFAULT 0,
  assists           INTEGER DEFAULT 0,
  points            INTEGER DEFAULT 0,
  shots             INTEGER DEFAULT 0,
  shots_on_goal     INTEGER DEFAULT 0,
  ground_balls      INTEGER DEFAULT 0,
  caused_turnovers  INTEGER DEFAULT 0,
  turnovers         INTEGER DEFAULT 0,
  faceoffs_won      INTEGER DEFAULT 0,
  faceoffs_total    INTEGER DEFAULT 0,
  -- goalie stats
  saves             INTEGER DEFAULT 0,
  goals_allowed     INTEGER DEFAULT 0,
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(player_id, game_id)
);

CREATE INDEX idx_pgs_player_id ON player_game_stats(player_id);
CREATE INDEX idx_pgs_game_id ON player_game_stats(game_id);

-- ============================================================
-- PLAYER SEASON STATS
-- ============================================================
CREATE TABLE IF NOT EXISTS player_season_stats (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id         UUID REFERENCES players(id) ON DELETE CASCADE,
  season            INTEGER NOT NULL,
  games_played      INTEGER DEFAULT 0,
  goals             INTEGER DEFAULT 0,
  assists           INTEGER DEFAULT 0,
  points            INTEGER DEFAULT 0,
  shots             INTEGER DEFAULT 0,
  shots_on_goal     INTEGER DEFAULT 0,
  shot_pct          DECIMAL(5,2),
  ground_balls      INTEGER DEFAULT 0,
  caused_turnovers  INTEGER DEFAULT 0,
  turnovers         INTEGER DEFAULT 0,
  faceoffs_won      INTEGER DEFAULT 0,
  faceoffs_total    INTEGER DEFAULT 0,
  faceoff_pct       DECIMAL(5,2),
  -- goalie stats
  saves             INTEGER DEFAULT 0,
  goals_allowed     INTEGER DEFAULT 0,
  save_pct          DECIMAL(5,2),
  gaa               DECIMAL(5,2),  -- goals against average
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(player_id, season)
);

CREATE INDEX idx_pss_player_id ON player_season_stats(player_id);
CREATE INDEX idx_pss_season ON player_season_stats(season);

-- ============================================================
-- TEAM SEASON STATS
-- ============================================================
CREATE TABLE IF NOT EXISTS team_season_stats (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id           UUID REFERENCES teams(id) ON DELETE CASCADE,
  season            INTEGER NOT NULL,
  wins              INTEGER DEFAULT 0,
  losses            INTEGER DEFAULT 0,
  conf_wins         INTEGER DEFAULT 0,
  conf_losses       INTEGER DEFAULT 0,
  goals_for         INTEGER DEFAULT 0,
  goals_against     INTEGER DEFAULT 0,
  shots             INTEGER DEFAULT 0,
  shots_on_goal     INTEGER DEFAULT 0,
  faceoff_pct       DECIMAL(5,2),
  clear_pct         DECIMAL(5,2),
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(team_id, season)
);

-- ============================================================
-- RANKINGS
-- ============================================================
CREATE TABLE IF NOT EXISTS rankings (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id           UUID REFERENCES teams(id) ON DELETE CASCADE,
  season            INTEGER NOT NULL,
  week              INTEGER NOT NULL,
  national_rank     INTEGER,
  conference_rank   INTEGER,
  source            TEXT DEFAULT 'ncaa',  -- 'ncaa', 'coaches', 'media'
  record            TEXT,                 -- e.g. '8-1'
  points            INTEGER,
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(team_id, season, week, source)
);

CREATE INDEX idx_rankings_season_week ON rankings(season, week);
CREATE INDEX idx_rankings_team_id ON rankings(team_id);

-- ============================================================
-- REALTIME — enable for live score updates
-- ============================================================
ALTER PUBLICATION supabase_realtime ADD TABLE games;

-- ============================================================
-- ROW LEVEL SECURITY — public read for all tables
-- ============================================================
ALTER TABLE teams             ENABLE ROW LEVEL SECURITY;
ALTER TABLE players           ENABLE ROW LEVEL SECURITY;
ALTER TABLE games             ENABLE ROW LEVEL SECURITY;
ALTER TABLE player_game_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE player_season_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_season_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE rankings          ENABLE ROW LEVEL SECURITY;

-- Allow public read access (no auth needed for v1)
CREATE POLICY "Public read teams"             ON teams             FOR SELECT USING (true);
CREATE POLICY "Public read players"           ON players           FOR SELECT USING (true);
CREATE POLICY "Public read games"             ON games             FOR SELECT USING (true);
CREATE POLICY "Public read player_game_stats" ON player_game_stats FOR SELECT USING (true);
CREATE POLICY "Public read player_season_stats" ON player_season_stats FOR SELECT USING (true);
CREATE POLICY "Public read team_season_stats" ON team_season_stats FOR SELECT USING (true);
CREATE POLICY "Public read rankings"          ON rankings          FOR SELECT USING (true);

-- Service role (backend) can write to all tables — enforced by using service_role key in backend
