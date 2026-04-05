import cron from 'node-cron';
import { config } from '../config';
import { fetchTeams, fetchRoster, mapAthleteToPlayer, fetchRankings } from '../scrapers/espn';
import { supabase } from '../lib/supabase';

// ---------------------------------------------------------------
// Sync all D1 men's lacrosse teams into the database
// ---------------------------------------------------------------
async function syncTeams(): Promise<Map<string, string>> {
  console.log('[dataSync] Syncing teams...');
  const teams = await fetchTeams();

  for (const team of teams) {
    const row = {
      espn_id: team.espn_id,
      name: team.name,
      short_name: team.short_name,
      abbreviation: team.abbreviation,
      conference: team.conference,
      logo_url: team.logo_url,
      color: team.color,
      alternate_color: team.alternate_color,
      updated_at: new Date().toISOString(),
    };

    await supabase
      .from('teams')
      .upsert(row, { onConflict: 'espn_id' });
  }

  // Return espn_id → db id map
  const { data: teamRows } = await supabase.from('teams').select('id, espn_id');
  const map = new Map<string, string>((teamRows ?? []).map(t => [t.espn_id, t.id]));
  console.log(`[dataSync] Synced ${teams.length} teams`);
  return map;
}

// ---------------------------------------------------------------
// Sync all rosters for every team
// ---------------------------------------------------------------
async function syncRosters(teamMap: Map<string, string>): Promise<void> {
  console.log('[dataSync] Syncing rosters...');
  let total = 0;

  for (const [espnTeamId, dbTeamId] of teamMap) {
    try {
      const athletes = await fetchRoster(espnTeamId);

      for (const athlete of athletes) {
        const player = mapAthleteToPlayer(athlete, dbTeamId);
        await supabase
          .from('players')
          .upsert(
            { ...player, updated_at: new Date().toISOString() },
            { onConflict: 'espn_id' },
          );
      }
      total += athletes.length;

      // Rate limit — don't hammer ESPN
      await new Promise(r => setTimeout(r, 200));
    } catch (err) {
      console.error(`[dataSync] Failed to sync roster for team ${espnTeamId}:`, err);
    }
  }

  console.log(`[dataSync] Synced ${total} players`);
}

// ---------------------------------------------------------------
// Sync national rankings
// ---------------------------------------------------------------
async function syncRankings(teamMap: Map<string, string>): Promise<void> {
  console.log('[dataSync] Syncing rankings...');
  const rankings = await fetchRankings();

  if (rankings.length === 0) {
    console.log('[dataSync] No rankings data available');
    return;
  }

  // Use ISO week number as week identifier
  const now = new Date();
  const startOfYear = new Date(now.getFullYear(), 0, 1);
  const week = Math.ceil(((now.getTime() - startOfYear.getTime()) / 86400000 + startOfYear.getDay() + 1) / 7);

  for (const entry of rankings) {
    const dbTeamId = teamMap.get(entry.espnTeamId);
    if (!dbTeamId) continue;

    await supabase.from('rankings').upsert(
      {
        team_id: dbTeamId,
        season: config.season.current,
        week,
        national_rank: entry.rank,
        source: 'espn',
        record: entry.record,
        points: entry.points,
      },
      { onConflict: 'team_id,season,week,source' },
    );
  }

  console.log(`[dataSync] Synced ${rankings.length} ranking entries`);
}

// ---------------------------------------------------------------
// Full sync: teams → rosters → rankings
// ---------------------------------------------------------------
export async function runFullSync(): Promise<void> {
  console.log('[dataSync] Starting full data sync...');
  const start = Date.now();

  try {
    const teamMap = await syncTeams();
    await syncRosters(teamMap);
    await syncRankings(teamMap);
    console.log(`[dataSync] Full sync completed in ${((Date.now() - start) / 1000).toFixed(1)}s`);
  } catch (err) {
    console.error('[dataSync] Full sync failed:', err);
    throw err;
  }
}

// ---------------------------------------------------------------
// Start nightly cron
// ---------------------------------------------------------------
export function startDataSync(): void {
  console.log(`[dataSync] Scheduling nightly sync: ${config.cron.dataSync}`);

  cron.schedule(config.cron.dataSync, async () => {
    await runFullSync().catch(console.error);
  });
}

// Allow running directly: ts-node src/jobs/dataSync.ts
if (require.main === module) {
  runFullSync()
    .then(() => process.exit(0))
    .catch(err => {
      console.error(err);
      process.exit(1);
    });
}
