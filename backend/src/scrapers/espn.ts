import axios from 'axios';
import { config } from '../config';
import type {
  EspnAthlete,
  EspnEvent,
  EspnRoster,
  Game,
  GameStatus,
  Player,
  Team,
} from '../types';

const BASE = config.espn.baseUrl;

// ---------------------------------------------------------------
// Helper: map ESPN state string to our GameStatus
// ---------------------------------------------------------------
function mapStatus(state: string, completed: boolean): GameStatus {
  if (completed || state === 'post') return 'final';
  if (state === 'in') return 'in_progress';
  return 'scheduled';
}

// ---------------------------------------------------------------
// Helper: convert ESPN height in inches to "6'2"" string
// ---------------------------------------------------------------
function formatHeight(inches: number): string {
  const ft = Math.floor(inches / 12);
  const rem = inches % 12;
  return `${ft}'${rem}"`;
}

// ---------------------------------------------------------------
// Helper: map ESPN experience string to abbreviation
// ---------------------------------------------------------------
function mapYear(displayValue: string | undefined): string | null {
  if (!displayValue) return null;
  const map: Record<string, string> = {
    Freshman: 'FR', Sophomore: 'SO', Junior: 'JR', Senior: 'SR', Graduate: 'GR',
  };
  return map[displayValue] ?? displayValue;
}

// ---------------------------------------------------------------
// Fetch today's scoreboard (or a specific date YYYYMMDD)
// ---------------------------------------------------------------
export async function fetchScoreboard(date?: string): Promise<EspnEvent[]> {
  const params: Record<string, string> = { limit: '200' };
  if (date) params.dates = date;

  const res = await axios.get(`${BASE}/scoreboard`, { params });
  return res.data?.events ?? [];
}

// ---------------------------------------------------------------
// Fetch scoreboard for a date range (YYYYMMDD-YYYYMMDD)
// ---------------------------------------------------------------
export async function fetchScoreboardRange(from: string, to: string): Promise<EspnEvent[]> {
  const res = await axios.get(`${BASE}/scoreboard`, {
    params: { dates: `${from}-${to}`, limit: '500' },
  });
  return res.data?.events ?? [];
}

// ---------------------------------------------------------------
// Fetch all D1 men's lacrosse teams
// ---------------------------------------------------------------
export async function fetchTeams(): Promise<Team[]> {
  const res = await axios.get(`${BASE}/teams`, { params: { limit: '500' } });
  const sports = res.data?.sports ?? [];
  const rawTeams: unknown[] = sports[0]?.leagues?.[0]?.teams ?? [];

  return rawTeams.map((entry: unknown) => {
    const t = (entry as { team: Record<string, unknown> }).team;
    const logos = (t.logos as { href: string }[] | undefined) ?? [];
    return {
      id: '',  // filled in after DB upsert
      espn_id: String(t.id),
      name: String(t.displayName ?? ''),
      short_name: (t.shortDisplayName as string) ?? null,
      abbreviation: (t.abbreviation as string) ?? null,
      conference: (t.conference as { name: string } | undefined)?.name ?? null,
      logo_url: logos[0]?.href ?? null,
      color: (t.color as string) ? `#${t.color}` : null,
      alternate_color: (t.alternateColor as string) ? `#${t.alternateColor}` : null,
    } satisfies Omit<Team, 'id'> & { id: string };
  });
}

// ---------------------------------------------------------------
// Fetch roster for a given ESPN team ID
// ---------------------------------------------------------------
export async function fetchRoster(espnTeamId: string): Promise<EspnAthlete[]> {
  const res = await axios.get<EspnRoster>(`${BASE}/teams/${espnTeamId}/roster`);
  return res.data?.athletes ?? [];
}

// ---------------------------------------------------------------
// Map an ESPN event to our Game shape
// ---------------------------------------------------------------
export function mapEventToGame(event: EspnEvent, season: number): Omit<Game, 'id' | 'home_team_id' | 'away_team_id'> & {
  home_espn_team_id: string;
  away_espn_team_id: string;
} {
  const competition = event.competitions[0];
  const home = competition.competitors.find(c => c.homeAway === 'home')!;
  const away = competition.competitors.find(c => c.homeAway === 'away')!;

  // Broadcast
  const broadcasts = competition.broadcasts ?? [];
  const broadcastName = broadcasts[0]?.names?.[0] ?? null;

  // Broadcast URL mapping for known networks
  const broadcastUrlMap: Record<string, string> = {
    ESPN: 'https://www.espn.com/watch',
    ESPNU: 'https://www.espn.com/watch',
    'ESPN+': 'https://plus.espn.com',
    ESPN2: 'https://www.espn.com/watch',
    ACCN: 'https://www.espn.com/watch',
    SECN: 'https://www.espn.com/watch',
    BIGTEN: 'https://www.bigtenplus.com',
  };

  const statusType = event.status.type;

  return {
    espn_id: event.id,
    home_espn_team_id: home.team.id,
    away_espn_team_id: away.team.id,
    home_score: parseInt(home.score ?? '0', 10) || 0,
    away_score: parseInt(away.score ?? '0', 10) || 0,
    status: mapStatus(statusType.state, statusType.completed),
    status_detail: statusType.detail ?? null,
    period: event.status.period ?? 0,
    clock: event.status.displayClock ?? null,
    date: event.date,
    venue: competition.venue?.fullName ?? null,
    venue_city: competition.venue?.address?.city ?? null,
    venue_state: competition.venue?.address?.state ?? null,
    broadcast: broadcastName,
    broadcast_url: broadcastName ? (broadcastUrlMap[broadcastName] ?? null) : null,
    neutral_site: competition.neutralSite ?? false,
    season,
  };
}

// ---------------------------------------------------------------
// Map ESPN athlete to our Player shape
// ---------------------------------------------------------------
export function mapAthleteToPlayer(
  athlete: EspnAthlete,
  teamId: string,
): Omit<Player, 'id'> {
  const hometown = [athlete.birthPlace?.city, athlete.birthPlace?.state]
    .filter(Boolean)
    .join(', ') || null;

  return {
    espn_id: athlete.id,
    team_id: teamId,
    name: athlete.displayName,
    first_name: athlete.firstName ?? null,
    last_name: athlete.lastName ?? null,
    number: athlete.jersey ?? null,
    position: athlete.position?.abbreviation ?? null,
    year: mapYear(athlete.experience?.displayValue),
    height: athlete.height ? formatHeight(athlete.height) : null,
    weight: athlete.weight ? `${athlete.weight} lbs` : null,
    hometown,
    photo_url: athlete.headshot?.href ?? null,
  };
}

// ---------------------------------------------------------------
// Fetch ESPN national rankings
// ---------------------------------------------------------------
export async function fetchRankings(): Promise<{
  espnTeamId: string;
  rank: number;
  record: string | null;
  points: number | null;
}[]> {
  const res = await axios.get(`${BASE}/rankings`);
  const polls = res.data?.rankings ?? [];
  // Use first available poll (typically AP or coaches)
  const poll = polls[0];
  if (!poll) return [];

  return (poll.ranks ?? []).map((entry: Record<string, unknown>) => ({
    espnTeamId: String((entry.team as { id: string })?.id),
    rank: Number(entry.current ?? entry.rank ?? 0),
    record: (entry.recordSummary as string) ?? null,
    points: entry.points != null ? Number(entry.points) : null,
  }));
}
