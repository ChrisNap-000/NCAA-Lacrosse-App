import { Router, Request, Response } from 'express';
import { supabase } from '../lib/supabase';
import { config } from '../config';

const router = Router();

// GET /rankings — latest national rankings
router.get('/', async (req: Request, res: Response) => {
  const season = parseInt(String(req.query.season ?? config.season.current), 10);
  const source = String(req.query.source ?? 'espn');

  // Get the latest week available
  const { data: latestWeek } = await supabase
    .from('rankings')
    .select('week')
    .eq('season', season)
    .eq('source', source)
    .order('week', { ascending: false })
    .limit(1)
    .single();

  if (!latestWeek) return res.json([]);

  const { data, error } = await supabase
    .from('rankings')
    .select(`
      *,
      team:teams (id, name, short_name, abbreviation, logo_url, color, conference)
    `)
    .eq('season', season)
    .eq('week', latestWeek.week)
    .eq('source', source)
    .order('national_rank', { ascending: true });

  if (error) return res.status(500).json({ error: error.message });
  return res.json(data);
});

// GET /rankings/conference — rankings grouped by conference
router.get('/conference', async (req: Request, res: Response) => {
  const season = parseInt(String(req.query.season ?? config.season.current), 10);
  const conference = req.query.conference as string | undefined;

  const { data: latestWeek } = await supabase
    .from('rankings')
    .select('week')
    .eq('season', season)
    .order('week', { ascending: false })
    .limit(1)
    .single();

  if (!latestWeek) return res.json({});

  let query = supabase
    .from('rankings')
    .select(`
      *,
      team:teams (id, name, short_name, abbreviation, logo_url, color, conference)
    `)
    .eq('season', season)
    .eq('week', latestWeek.week)
    .order('national_rank', { ascending: true });

  if (conference) {
    // Filter by conference via team
    query = query.ilike('team.conference', `%${conference}%`);
  }

  const { data, error } = await query;
  if (error) return res.status(500).json({ error: error.message });

  // Group by conference
  const grouped: Record<string, typeof data> = {};
  for (const entry of data ?? []) {
    const conf = (entry.team as { conference?: string } | null)?.conference ?? 'Other';
    if (!grouped[conf]) grouped[conf] = [];
    grouped[conf]!.push(entry);
  }

  return res.json(grouped);
});

export default router;
