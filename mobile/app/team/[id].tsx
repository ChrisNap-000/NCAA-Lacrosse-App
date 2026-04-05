import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Image,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { useFavorites } from '../../hooks/useFavorites';
import { PlayerRow } from '../../components/PlayerRow';
import { GameCard } from '../../components/GameCard';
import { colors, spacing, radius, fontSize, fontWeight } from '../../lib/theme';
import type { Team, Player, PlayerSeasonStats, Game, TeamSeasonStats } from '../../lib/types';

type Tab = 'schedule' | 'roster' | 'stats';

export default function TeamScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const { isFav, toggle } = useFavorites();

  const [team, setTeam] = useState<Team | null>(null);
  const [roster, setRoster] = useState<(Player & { season_stats?: PlayerSeasonStats | null })[]>([]);
  const [schedule, setSchedule] = useState<Game[]>([]);
  const [seasonStats, setSeasonStats] = useState<TeamSeasonStats | null>(null);
  const [tab, setTab] = useState<Tab>('schedule');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const currentSeason = new Date().getFullYear();

  const load = async () => {
    if (!id) return;

    const [teamRes, rosterRes, scheduleRes, statsRes] = await Promise.all([
      supabase.from('teams').select('*').eq('id', id).single(),
      supabase.from('players').select(`
        *,
        player_season_stats!left (
          goals, assists, points, shots, shot_pct,
          ground_balls, caused_turnovers, faceoffs_won, faceoffs_total,
          saves, goals_allowed, save_pct, gaa, season, games_played
        )
      `).eq('team_id', id).order('number'),
      supabase
        .from('games')
        .select(`
          *,
          home_team:teams!games_home_team_id_fkey (id, name, short_name, abbreviation, logo_url, color, alternate_color),
          away_team:teams!games_away_team_id_fkey (id, name, short_name, abbreviation, logo_url, color, alternate_color)
        `)
        .or(`home_team_id.eq.${id},away_team_id.eq.${id}`)
        .eq('season', currentSeason)
        .order('date'),
      supabase
        .from('team_season_stats')
        .select('*')
        .eq('team_id', id)
        .eq('season', currentSeason)
        .single(),
    ]);

    if (teamRes.data) {
      const t = teamRes.data as Team;
      setTeam(t);
      navigation.setOptions({
        title: t.name,
        headerRight: () => (
          <TouchableOpacity onPress={() => toggle(id)} style={{ marginRight: 8 }}>
            <Ionicons
              name={isFav(id) ? 'star' : 'star-outline'}
              size={22}
              color={isFav(id) ? '#FFD700' : colors.textMuted}
            />
          </TouchableOpacity>
        ),
      });
    }

    // Merge season stats into roster
    const rosterWithStats = ((rosterRes.data ?? []) as Player[]).map((p: Player & { player_season_stats?: PlayerSeasonStats[] }) => ({
      ...p,
      season_stats: (p.player_season_stats ?? []).find(s => s.season === currentSeason) ?? null,
      player_season_stats: undefined,
    }));
    setRoster(rosterWithStats);
    setSchedule((scheduleRes.data ?? []) as Game[]);
    setSeasonStats(statsRes.data as TeamSeasonStats | null);
    setLoading(false);
  };

  useEffect(() => { load(); }, [id]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  if (loading) {
    return <View style={styles.centered}><ActivityIndicator color={colors.primary} /></View>;
  }

  if (!team) {
    return <View style={styles.centered}><Text style={styles.errorText}>Team not found</Text></View>;
  }

  const teamColor = team.color ?? colors.primary;
  const wins = seasonStats?.wins ?? 0;
  const losses = seasonStats?.losses ?? 0;

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />
        }
      >
        {/* Hero header */}
        <View style={[styles.hero, { backgroundColor: teamColor + '22' }]}>
          <View style={[styles.heroBorder, { backgroundColor: teamColor }]} />
          {team.logo_url && (
            <Image source={{ uri: team.logo_url }} style={styles.heroLogo} resizeMode="contain" />
          )}
          <View style={styles.heroInfo}>
            <Text style={styles.heroName}>{team.name}</Text>
            {team.conference && <Text style={styles.heroConf}>{team.conference}</Text>}
            {(wins > 0 || losses > 0) && (
              <Text style={styles.heroRecord}>{wins}–{losses}</Text>
            )}
          </View>
        </View>

        {/* Tab selector */}
        <View style={styles.tabs}>
          {(['schedule', 'roster', 'stats'] as Tab[]).map(t => (
            <TouchableOpacity
              key={t}
              style={[styles.tabBtn, tab === t && styles.tabBtnActive]}
              onPress={() => setTab(t)}
            >
              <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Schedule */}
        {tab === 'schedule' && (
          <View>
            {schedule.length === 0 ? (
              <View style={styles.empty}>
                <Text style={styles.emptyText}>No games scheduled</Text>
              </View>
            ) : (
              schedule.map(game => <GameCard key={game.id} game={game} />)
            )}
          </View>
        )}

        {/* Roster */}
        {tab === 'roster' && (
          <View>
            {roster.length === 0 ? (
              <View style={styles.empty}>
                <Text style={styles.emptyText}>Roster not available</Text>
              </View>
            ) : (
              roster.map(player => (
                <PlayerRow key={player.id} player={player} stats={player.season_stats} />
              ))
            )}
          </View>
        )}

        {/* Team stats */}
        {tab === 'stats' && (
          <View style={styles.statsGrid}>
            {seasonStats ? (
              <>
                <StatBlock label="Wins" value={seasonStats.wins} />
                <StatBlock label="Losses" value={seasonStats.losses} />
                <StatBlock label="Conf W" value={seasonStats.conf_wins} />
                <StatBlock label="Conf L" value={seasonStats.conf_losses} />
                <StatBlock label="Goals For" value={seasonStats.goals_for} />
                <StatBlock label="Goals Against" value={seasonStats.goals_against} />
                <StatBlock label="Shots" value={seasonStats.shots} />
                <StatBlock label="FO%" value={seasonStats.faceoff_pct != null ? `${seasonStats.faceoff_pct}%` : '—'} />
                <StatBlock label="Clear%" value={seasonStats.clear_pct != null ? `${seasonStats.clear_pct}%` : '—'} />
              </>
            ) : (
              <View style={styles.empty}>
                <Text style={styles.emptyText}>Season stats not available</Text>
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function StatBlock({ label, value }: { label: string; value: number | string }) {
  return (
    <View style={styles.statBlock}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { color: colors.textSecondary, fontSize: fontSize.md },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.lg,
    gap: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  heroBorder: { width: 4, height: 64, borderRadius: 2 },
  heroLogo: { width: 64, height: 64 },
  heroInfo: { flex: 1, gap: 3 },
  heroName: { color: colors.text, fontSize: fontSize.xl, fontWeight: fontWeight.bold },
  heroConf: { color: colors.textSecondary, fontSize: fontSize.sm },
  heroRecord: { color: colors.primary, fontSize: fontSize.md, fontWeight: fontWeight.semibold },
  tabs: {
    flexDirection: 'row',
    margin: spacing.md,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: 3,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tabBtn: { flex: 1, paddingVertical: spacing.sm, alignItems: 'center', borderRadius: radius.sm },
  tabBtnActive: { backgroundColor: colors.primary },
  tabText: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: fontWeight.medium },
  tabTextActive: { color: '#fff', fontWeight: fontWeight.bold },
  empty: { alignItems: 'center', padding: spacing.xl },
  emptyText: { color: colors.textSecondary, fontSize: fontSize.md },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: spacing.sm,
  },
  statBlock: {
    width: '33.33%',
    alignItems: 'center',
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statValue: { color: colors.text, fontSize: fontSize.xxl, fontWeight: fontWeight.bold },
  statLabel: { color: colors.textSecondary, fontSize: fontSize.xs, marginTop: 3 },
});
