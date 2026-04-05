import { Router, Request, Response } from 'express';
import { supabase } from '../lib/supabase';

const router = Router();

// GET /teams — all teams, optionally filtered by conference
router.get('/', async (req: Request, res: Response) => {
  const { conference } = req.query;

  let query = supabase
    .from('teams')
    .select('*')
    .order('name', { ascending: true });

  if (conference && typeof conference === 'string') {
    query = query.ilike('conference', `%${conference}%`);
  }

  const { data, error } = await query;
  if (error) return res.status(500).json({ error: error.message });
  return res.json(data);
});

// GET /teams/:id — team detail + season stats
router.get('/:id', async (req: Request, res: Response) => {
  const { id } = req.params;

  const [teamResult, statsResult] = await Promise.all([
    supabase.from('teams').select('*').eq('id', id).single(),
    supabase
      .from('team_season_stats')
      .select('*')
      .eq('team_id', id)
      .order('season', { ascending: false })
      .limit(1)
      .single(),
  ]);

  if (teamResult.error) return res.status(404).json({ error: 'Team not found' });

  return res.json({
    ...teamResult.data,
    season_stats: statsResult.data ?? null,
  });
});

// GET /teams/:id/roster — full roster with current season stats
router.get('/:id/roster', async (req: Request, res: Response) => {
  const { id } = req.params;
  const season = parseInt(String(req.query.season ?? new Date().getFullYear()), 10);

  const { data, error } = await supabase
    .from('players')
    .select(`
      *,
      player_season_stats!left (
        games_played, goals, assists, points, shots, shot_pct,
        ground_balls, caused_turnovers, faceoffs_won, faceoffs_total,
        faceoff_pct, saves, goals_allowed, save_pct, gaa, season
      )
    `)
    .eq('team_id', id)
    .order('number', { ascending: true });

  if (error) return res.status(500).json({ error: error.message });

  // Filter stats to requested season
  const roster = (data ?? []).map(player => ({
    ...player,
    season_stats: (player.player_season_stats ?? []).find(
      (s: { season: number }) => s.season === season,
    ) ?? null,
    player_season_stats: undefined,
  }));

  return res.json(roster);
});

// GET /teams/:id/schedule — team's games for a season
router.get('/:id/schedule', async (req: Request, res: Response) => {
  const { id } = req.params;
  const season = parseInt(String(req.query.season ?? new Date().getFullYear()), 10);

  const { data, error } = await supabase
    .from('games')
    .select(`
      *,
      home_team:teams!games_home_team_id_fkey (id, name, short_name, abbreviation, logo_url, color),
      away_team:teams!games_away_team_id_fkey (id, name, short_name, abbreviation, logo_url, color)
    `)
    .or(`home_team_id.eq.${id},away_team_id.eq.${id}`)
    .eq('season', season)
    .order('date', { ascending: true });

  if (error) return res.status(500).json({ error: error.message });
  return res.json(data);
});

export default router;
