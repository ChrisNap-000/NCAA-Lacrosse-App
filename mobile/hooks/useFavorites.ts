import { useEffect, useState, useCallback } from 'react';
import { getFavorites, toggleFavorite } from '../lib/storage';
import { supabase } from '../lib/supabase';
import type { Team, Game } from '../lib/types';

const GAME_SELECT = `
  *,
  home_team:teams!games_home_team_id_fkey (id, name, short_name, abbreviation, logo_url, color, alternate_color),
  away_team:teams!games_away_team_id_fkey (id, name, short_name, abbreviation, logo_url, color, alternate_color)
`;

interface UseFavoritesReturn {
  favoriteTeams: Team[];
  favoriteTeamIds: Set<string>;
  upcomingGames: Game[];
  loading: boolean;
  toggle: (teamId: string) => Promise<void>;
  isFav: (teamId: string) => boolean;
  refresh: () => Promise<void>;
}

export function useFavorites(): UseFavoritesReturn {
  const [favoriteTeamIds, setFavoriteTeamIds] = useState<Set<string>>(new Set());
  const [favoriteTeams, setFavoriteTeams] = useState<Team[]>([]);
  const [upcomingGames, setUpcomingGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);

  const loadFavorites = useCallback(async () => {
    const favs = await getFavorites();
    const ids = new Set(favs.map(f => f.teamId));
    setFavoriteTeamIds(ids);

    if (ids.size === 0) {
      setFavoriteTeams([]);
      setUpcomingGames([]);
      setLoading(false);
      return;
    }

    const teamIds = [...ids];

    const [teamsRes, gamesRes] = await Promise.all([
      supabase.from('teams').select('*').in('id', teamIds),
      supabase
        .from('games')
        .select(GAME_SELECT)
        .or(
          teamIds.map(id => `home_team_id.eq.${id},away_team_id.eq.${id}`).join(','),
        )
        .gte('date', new Date().toISOString())
        .in('status', ['scheduled', 'in_progress'])
        .order('date', { ascending: true })
        .limit(20),
    ]);

    setFavoriteTeams((teamsRes.data ?? []) as Team[]);
    setUpcomingGames((gamesRes.data ?? []) as Game[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadFavorites();
  }, [loadFavorites]);

  const toggle = useCallback(
    async (teamId: string) => {
      await toggleFavorite(teamId);
      setFavoriteTeamIds(prev => {
        const next = new Set(prev);
        if (next.has(teamId)) {
          next.delete(teamId);
        } else {
          next.add(teamId);
        }
        return next;
      });
      await loadFavorites();
    },
    [loadFavorites],
  );

  const isFav = useCallback((teamId: string) => favoriteTeamIds.has(teamId), [favoriteTeamIds]);

  return {
    favoriteTeams,
    favoriteTeamIds,
    upcomingGames,
    loading,
    toggle,
    isFav,
    refresh: loadFavorites,
  };
}
