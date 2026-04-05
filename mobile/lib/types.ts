// ============================================================
// Shared types for the NCAA Lacrosse mobile app
// ============================================================

export interface Team {
  id: string;
  espn_id: string;
  name: string;
  short_name: string | null;
  abbreviation: string | null;
  conference: string | null;
  logo_url: string | null;
  color: string | null;
  alternate_color: string | null;
}

export interface Player {
  id: string;
  espn_id: string | null;
  team_id: string;
  name: string;
  first_name: string | null;
  last_name: string | null;
  number: string | null;
  position: string | null;
  year: string | null;
  height: string | null;
  weight: string | null;
  hometown: string | null;
  photo_url: string | null;
  team?: Team;
}

export type GameStatus = 'scheduled' | 'in_progress' | 'final' | 'postponed' | 'cancelled';

export interface Game {
  id: string;
  espn_id: string;
  home_team_id: string | null;
  away_team_id: string | null;
  home_score: number;
  away_score: number;
  status: GameStatus;
  status_detail: string | null;
  period: number;
  clock: string | null;
  date: string;
  venue: string | null;
  venue_city: string | null;
  venue_state: string | null;
  broadcast: string | null;
  broadcast_url: string | null;
  neutral_site: boolean;
  season: number;
  home_team?: Team;
  away_team?: Team;
}

export interface PlayerSeasonStats {
  id: string;
  player_id: string;
  season: number;
  games_played: number;
  goals: number;
  assists: number;
  points: number;
  shots: number;
  shots_on_goal: number;
  shot_pct: number | null;
  ground_balls: number;
  caused_turnovers: number;
  turnovers: number;
  faceoffs_won: number;
  faceoffs_total: number;
  faceoff_pct: number | null;
  saves: number;
  goals_allowed: number;
  save_pct: number | null;
  gaa: number | null;
}

export interface PlayerGameStats {
  id: string;
  player_id: string;
  game_id: string;
  team_id: string;
  goals: number;
  assists: number;
  points: number;
  shots: number;
  shots_on_goal: number;
  ground_balls: number;
  caused_turnovers: number;
  turnovers: number;
  faceoffs_won: number;
  faceoffs_total: number;
  saves: number;
  goals_allowed: number;
  player?: Pick<Player, 'id' | 'name' | 'number' | 'position' | 'photo_url' | 'team_id'>;
}

export interface TeamSeasonStats {
  id: string;
  team_id: string;
  season: number;
  wins: number;
  losses: number;
  conf_wins: number;
  conf_losses: number;
  goals_for: number;
  goals_against: number;
  shots: number;
  shots_on_goal: number;
  faceoff_pct: number | null;
  clear_pct: number | null;
}

export interface Ranking {
  id: string;
  team_id: string;
  season: number;
  week: number;
  national_rank: number | null;
  conference_rank: number | null;
  source: string;
  record: string | null;
  points: number | null;
  team?: Team;
}

// App-specific
export interface FavoriteTeam {
  teamId: string;
  addedAt: string;
}
