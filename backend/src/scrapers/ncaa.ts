import axios from 'axios';

// ---------------------------------------------------------------
// NCAA Stats API (stats.ncaa.org)
// Unofficial endpoints — used for rankings and detailed stats
// when ESPN data is insufficient.
// ---------------------------------------------------------------

const NCAA_BASE = 'https://stats.ncaa.org';

// Men's lacrosse sport code: MLA, division 1
const SPORT_CODE = 'MLA';
const DIVISION = '1';

export interface NcaaRankingEntry {
  rank: number;
  teamName: string;
  wins: number;
  losses: number;
  pointsScored: number;
  pointsAllowed: number;
  conference: string;
}

// ---------------------------------------------------------------
// Fetch NCAA national team rankings
// academic_year: e.g. 2025
// ranking_period: the week number (use a large number for latest)
// ---------------------------------------------------------------
export async function fetchNcaaRankings(
  academicYear: number = new Date().getFullYear(),
): Promise<NcaaRankingEntry[]> {
  try {
    const res = await axios.get(`${NCAA_BASE}/rankings/national_ranking`, {
      params: {
        academic_year: academicYear,
        division: DIVISION,
        sport_code: SPORT_CODE,
        // stat_seq 319 = scoring offense — used for ranking period fetch
        stat_seq: '319',
      },
      headers: {
        'Accept': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      timeout: 10000,
    });

    const data = res.data;
    if (!Array.isArray(data)) return [];

    return data.map((row: Record<string, unknown>, index: number) => ({
      rank: index + 1,
      teamName: String(row.team_name ?? row.TeamName ?? ''),
      wins: parseInt(String(row.wins ?? row.W ?? '0'), 10),
      losses: parseInt(String(row.losses ?? row.L ?? '0'), 10),
      pointsScored: parseFloat(String(row.points_scored ?? row.PointsScored ?? '0')),
      pointsAllowed: parseFloat(String(row.points_allowed ?? row.PointsAllowed ?? '0')),
      conference: String(row.conference ?? row.Conference ?? ''),
    }));
  } catch {
    // NCAA stats site sometimes blocks requests — fall back to empty
    return [];
  }
}

// ---------------------------------------------------------------
// Fetch conference standings for a given conference
// (Used when ESPN rankings don't include conference ranks)
// ---------------------------------------------------------------
export async function fetchConferenceStandings(
  academicYear: number = new Date().getFullYear(),
): Promise<{ teamName: string; confRank: number; conference: string }[]> {
  try {
    const res = await axios.get(`${NCAA_BASE}/standings/conference_standings`, {
      params: {
        academic_year: academicYear,
        division: DIVISION,
        sport_code: SPORT_CODE,
      },
      headers: {
        'Accept': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      timeout: 10000,
    });

    const data = res.data;
    if (!Array.isArray(data)) return [];

    return data.map((row: Record<string, unknown>, index: number) => ({
      teamName: String(row.team_name ?? ''),
      confRank: index + 1,
      conference: String(row.conference ?? ''),
    }));
  } catch {
    return [];
  }
}
