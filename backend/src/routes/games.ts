import { Router, Request, Response } from 'express';
import { supabase } from '../lib/supabase';

const router = Router();

const GAME_SELECT = `
  *,
  home_team:teams!games_home_team_id_fkey (id, name, short_name, abbreviation, logo_url, color, alternate_color),
  away_team:teams!games_away_team_id_fkey (id, name, short_name, abbreviation, logo_url, color, alternate_color)
`;

// GET /games — games list, filterable by date/status/season
router.get('/', async (req: Request, res: Response) => {
  const { date, status, season } = req.query;
  const currentSeason = parseInt(String(season ?? new Date().getFullYear()), 10);

  let query = supabase
    .from('games')
    .select(GAME_SELECT)
    .eq('season', currentSeason)
    .order('date', { ascending: true });

  if (status && typeof status === 'string') {
    query = query.eq('status', status);
  }

  if (date && typeof date === 'string') {
    // date = YYYY-MM-DD — match games on that day
    const start = `${date}T00:00:00.000Z`;
    const end   = `${date}T23:59:59.999Z`;
    query = query.gte('date', start).lte('date', end);
  }

  const { data, error } = await query;
  if (error) return res.status(500).json({ error: error.message });
  return res.json(data);
});

// GET /games/live — all currently in-progress games
router.get('/live', async (_req: Request, res: Response) => {
  const { data, error } = await supabase
    .from('games')
    .select(GAME_SELECT)
    .eq('status', 'in_progress')
    .order('date', { ascending: true });

  if (error) return res.status(500).json({ error: error.message });
  return res.json(data);
});

// GET /games/today — all games today
router.get('/today', async (_req: Request, res: Response) => {
  const today = new Date().toISOString().split('T')[0];
  const start = `${today}T00:00:00.000Z`;
  const end   = `${today}T23:59:59.999Z`;

  const { data, error } = await supabase
    .from('games')
    .select(GAME_SELECT)
    .gte('date', start)
    .lte('date', end)
    .order('date', { ascending: true });

  if (error) return res.status(500).json({ error: error.message });
  return res.json(data);
});

// GET /games/:id — game detail + box score
router.get('/:id', async (req: Request, res: Response) => {
  const { id } = req.params;

  const [gameResult, boxScoreResult] = await Promise.all([
    supabase
      .from('games')
      .select(GAME_SELECT)
      .eq('id', id)
      .single(),
    supabase
      .from('player_game_stats')
      .select(`
        *,
        player:players (id, name, number, position, photo_url, team_id)
      `)
      .eq('game_id', id)
      .order('points', { ascending: false }),
  ]);

  if (gameResult.error) return res.status(404).json({ error: 'Game not found' });

  return res.json({
    game: gameResult.data,
    box_score: boxScoreResult.data ?? [],
  });
});

export default router;
