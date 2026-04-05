import { Router, Request, Response } from 'express';
import { supabase } from '../lib/supabase';

const router = Router();

// GET /players/:id — player profile + career/season stats
router.get('/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  const season = parseInt(String(req.query.season ?? new Date().getFullYear()), 10);

  const [playerResult, seasonStatsResult, gameLogsResult] = await Promise.all([
    supabase
      .from('players')
      .select(`*, team:teams (id, name, short_name, abbreviation, logo_url, color)`)
      .eq('id', id)
      .single(),
    supabase
      .from('player_season_stats')
      .select('*')
      .eq('player_id', id)
      .order('season', { ascending: false }),
    supabase
      .from('player_game_stats')
      .select(`
        *,
        game:games (id, date, status, home_score, away_score,
          home_team:teams!games_home_team_id_fkey (id, name, abbreviation, logo_url),
          away_team:teams!games_away_team_id_fkey (id, name, abbreviation, logo_url)
        )
      `)
      .eq('player_id', id)
      .order('game(date)', { ascending: false })
      .limit(20),
  ]);

  if (playerResult.error) return res.status(404).json({ error: 'Player not found' });

  const currentSeasonStats = (seasonStatsResult.data ?? []).find(
    s => s.season === season,
  ) ?? null;

  return res.json({
    player: playerResult.data,
    season_stats: currentSeasonStats,
    career_stats: seasonStatsResult.data ?? [],
    game_log: gameLogsResult.data ?? [],
  });
});

// GET /players/search?q=name — search players by name
router.get('/search', async (req: Request, res: Response) => {
  const { q } = req.query;
  if (!q || typeof q !== 'string') return res.status(400).json({ error: 'q param required' });

  const { data, error } = await supabase
    .from('players')
    .select(`*, team:teams (id, name, abbreviation, logo_url)`)
    .ilike('name', `%${q}%`)
    .limit(20);

  if (error) return res.status(500).json({ error: error.message });
  return res.json(data);
});

export default router;
