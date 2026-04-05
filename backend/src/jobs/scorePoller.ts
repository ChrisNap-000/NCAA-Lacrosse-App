import cron from 'node-cron';
import { config } from '../config';
import { fetchScoreboard, mapEventToGame } from '../scrapers/espn';
import { supabase } from '../lib/supabase';
import {
  notifyGameFinal,
  notifyGameStart,
  notifyScoreUpdate,
} from '../services/notifications';
import type { Game } from '../types';

// Track previous game states to detect changes
const prevScores = new Map<string, { home: number; away: number; status: string }>();

// ---------------------------------------------------------------
// Is today likely a game day? (Lacrosse season: Feb–May)
// Polls all year but less aggressively off-season
// ---------------------------------------------------------------
function isLacrosseseason(): boolean {
  const month = new Date().getMonth() + 1; // 1-12
  return month >= 2 && month <= 5;
}

// ---------------------------------------------------------------
// Core poll: fetch live/recent scores and sync to Supabase
// ---------------------------------------------------------------
export async function pollScores(): Promise<void> {
  const events = await fetchScoreboard();

  // Only process games that are scheduled, live, or recently finished
  const relevantEvents = events.filter(e =>
    ['pre', 'in', 'post'].includes(e.status.type.state)
  );

  if (relevantEvents.length === 0) return;

  // Fetch team espn_id → db id mapping
  const { data: teamRows } = await supabase.from('teams').select('id, espn_id');
  const teamMap = new Map<string, string>((teamRows ?? []).map(t => [t.espn_id, t.id]));

  for (const event of relevantEvents) {
    try {
      const mapped = mapEventToGame(event, config.season.current);
      const homeTeamId = teamMap.get(mapped.home_espn_team_id) ?? null;
      const awayTeamId = teamMap.get(mapped.away_espn_team_id) ?? null;

      const gameRow = {
        espn_id: mapped.espn_id,
        home_team_id: homeTeamId,
        away_team_id: awayTeamId,
        home_score: mapped.home_score,
        away_score: mapped.away_score,
        status: mapped.status,
        status_detail: mapped.status_detail,
        period: mapped.period,
        clock: mapped.clock,
        date: mapped.date,
        venue: mapped.venue,
        venue_city: mapped.venue_city,
        venue_state: mapped.venue_state,
        broadcast: mapped.broadcast,
        broadcast_url: mapped.broadcast_url,
        neutral_site: mapped.neutral_site,
        season: mapped.season,
        updated_at: new Date().toISOString(),
      };

      const { data: existingGame } = await supabase
        .from('games')
        .select('id, home_score, away_score, status, home_team_id, away_team_id')
        .eq('espn_id', mapped.espn_id)
        .single();

      const prev = prevScores.get(mapped.espn_id);

      if (existingGame) {
        // Upsert scores
        await supabase
          .from('games')
          .update(gameRow)
          .eq('espn_id', mapped.espn_id);

        // Notifications: only fire when something actually changed
        if (prev) {
          // Game went live
          if (prev.status === 'scheduled' && mapped.status === 'in_progress') {
            const home = event.competitions[0].competitors.find(c => c.homeAway === 'home');
            const away = event.competitions[0].competitors.find(c => c.homeAway === 'away');
            if (home && away) {
              await notifyGameStart(home.team.shortDisplayName, away.team.shortDisplayName, mapped.espn_id);
            }
          }
          // Score changed mid-game
          if (
            mapped.status === 'in_progress' &&
            (prev.home !== mapped.home_score || prev.away !== mapped.away_score)
          ) {
            const home = event.competitions[0].competitors.find(c => c.homeAway === 'home');
            const away = event.competitions[0].competitors.find(c => c.homeAway === 'away');
            if (home && away) {
              await notifyScoreUpdate(
                home.team.shortDisplayName,
                away.team.shortDisplayName,
                mapped.home_score,
                mapped.away_score,
                mapped.espn_id,
              );
            }
          }
          // Game ended
          if (prev.status === 'in_progress' && mapped.status === 'final') {
            const home = event.competitions[0].competitors.find(c => c.homeAway === 'home');
            const away = event.competitions[0].competitors.find(c => c.homeAway === 'away');
            if (home && away) {
              await notifyGameFinal(
                home.team.shortDisplayName,
                away.team.shortDisplayName,
                mapped.home_score,
                mapped.away_score,
                mapped.espn_id,
              );
            }
          }
        }
      } else {
        // New game — insert
        await supabase.from('games').insert(gameRow);
      }

      // Update memory
      prevScores.set(mapped.espn_id, {
        home: mapped.home_score,
        away: mapped.away_score,
        status: mapped.status,
      });
    } catch (err) {
      console.error(`[scorePoller] Error processing event ${event.id}:`, err);
    }
  }
}

// ---------------------------------------------------------------
// Start the cron job
// ---------------------------------------------------------------
export function startScorePoller(): void {
  const schedule = isLacrosseseason()
    ? config.cron.scorePoll       // every 2 min in season
    : '*/10 * * * *';             // every 10 min off-season

  console.log(`[scorePoller] Starting with schedule: ${schedule}`);

  cron.schedule(schedule, async () => {
    try {
      await pollScores();
    } catch (err) {
      console.error('[scorePoller] Poll failed:', err);
    }
  });

  // Run immediately on startup
  pollScores().catch(console.error);
}
