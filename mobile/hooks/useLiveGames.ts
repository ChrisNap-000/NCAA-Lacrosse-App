import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import type { Game } from '../lib/types';

const GAME_SELECT = `
  *,
  home_team:teams!games_home_team_id_fkey (id, name, short_name, abbreviation, logo_url, color, alternate_color),
  away_team:teams!games_away_team_id_fkey (id, name, short_name, abbreviation, logo_url, color, alternate_color)
`;

interface UseLiveGamesReturn {
  liveGames: Game[];
  todayGames: Game[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

export function useLiveGames(): UseLiveGamesReturn {
  const [liveGames, setLiveGames] = useState<Game[]>([]);
  const [todayGames, setTodayGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchGames = useCallback(async () => {
    try {
      setError(null);
      const today = new Date().toISOString().split('T')[0]!;

      const [liveRes, todayRes] = await Promise.all([
        supabase
          .from('games')
          .select(GAME_SELECT)
          .eq('status', 'in_progress')
          .order('date', { ascending: true }),
        supabase
          .from('games')
          .select(GAME_SELECT)
          .gte('date', `${today}T00:00:00.000Z`)
          .lte('date', `${today}T23:59:59.999Z`)
          .order('date', { ascending: true }),
      ]);

      if (liveRes.error) throw liveRes.error;
      if (todayRes.error) throw todayRes.error;

      setLiveGames((liveRes.data ?? []) as Game[]);
      setTodayGames((todayRes.data ?? []) as Game[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load games');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchGames();

    // Subscribe to real-time score updates via Supabase Realtime
    const channel = supabase
      .channel('live-games')
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'games' },
        (payload) => {
          const updated = payload.new as Game;

          setLiveGames(prev => {
            if (updated.status === 'in_progress') {
              const exists = prev.some(g => g.id === updated.id);
              if (exists) return prev.map(g => g.id === updated.id ? { ...g, ...updated } : g);
              return [...prev, updated];
            }
            return prev.filter(g => g.id !== updated.id);
          });

          setTodayGames(prev =>
            prev.map(g => g.id === updated.id ? { ...g, ...updated } : g)
          );
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchGames]);

  return { liveGames, todayGames, loading, error, refresh: fetchGames };
}
