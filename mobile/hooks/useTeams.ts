import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import type { Team, Ranking } from '../lib/types';

interface UseTeamsReturn {
  teams: Team[];
  rankMap: Map<string, number>;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

export function useTeams(conference?: string): UseTeamsReturn {
  const [teams, setTeams] = useState<Team[]>([]);
  const [rankMap, setRankMap] = useState<Map<string, number>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    try {
      setError(null);

      let teamsQuery = supabase.from('teams').select('*').order('name');
      if (conference) {
        teamsQuery = teamsQuery.ilike('conference', `%${conference}%`);
      }

      // Get latest ranking week
      const { data: latestWeek } = await supabase
        .from('rankings')
        .select('week, season')
        .order('season', { ascending: false })
        .order('week', { ascending: false })
        .limit(1)
        .single();

      const [teamsRes, rankingsRes] = await Promise.all([
        teamsQuery,
        latestWeek
          ? supabase
              .from('rankings')
              .select('team_id, national_rank')
              .eq('season', latestWeek.season)
              .eq('week', latestWeek.week)
          : Promise.resolve({ data: [] }),
      ]);

      if (teamsRes.error) throw teamsRes.error;

      const map = new Map<string, number>();
      for (const r of (rankingsRes.data ?? []) as Pick<Ranking, 'team_id' | 'national_rank'>[]) {
        if (r.national_rank != null) map.set(r.team_id, r.national_rank);
      }

      setTeams((teamsRes.data ?? []) as Team[]);
      setRankMap(map);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load teams');
    } finally {
      setLoading(false);
    }
  }, [conference]);

  useEffect(() => {
    fetch();
  }, [fetch]);

  return { teams, rankMap, loading, error, refresh: fetch };
}
