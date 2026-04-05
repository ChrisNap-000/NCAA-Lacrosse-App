import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
  RefreshControl,
} from 'react-native';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { colors, spacing, radius, fontSize, fontWeight } from '../../lib/theme';
import type { Game, PlayerGameStats } from '../../lib/types';

const GAME_SELECT = `
  *,
  home_team:teams!games_home_team_id_fkey (id, name, short_name, abbreviation, logo_url, color, alternate_color),
  away_team:teams!games_away_team_id_fkey (id, name, short_name, abbreviation, logo_url, color, alternate_color)
`;

type Tab = 'scoring' | 'home' | 'away';

export default function GameScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const [game, setGame] = useState<Game | null>(null);
  const [boxScore, setBoxScore] = useState<PlayerGameStats[]>([]);
  const [tab, setTab] = useState<Tab>('scoring');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    if (!id) return;
    const [gameRes, statsRes] = await Promise.all([
      supabase.from('games').select(GAME_SELECT).eq('id', id).single(),
      supabase
        .from('player_game_stats')
        .select(`*, player:players (id, name, number, position, photo_url, team_id)`)
        .eq('game_id', id)
        .order('points', { ascending: false }),
    ]);

    if (gameRes.data) {
      const g = gameRes.data as Game;
      setGame(g);
      navigation.setOptions({
        title: `${g.away_team?.abbreviation ?? '—'} @ ${g.home_team?.abbreviation ?? '—'}`,
      });
    }
    setBoxScore((statsRes.data ?? []) as PlayerGameStats[]);
    setLoading(false);
  };

  useEffect(() => { load(); }, [id]);

  // Subscribe to live score updates
  useEffect(() => {
    if (!id) return;
    const channel = supabase
      .channel(`game-${id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'games', filter: `id=eq.${id}` }, payload => {
        setGame(prev => prev ? { ...prev, ...(payload.new as Partial<Game>) } : null);
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [id]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (!game) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>Game not found</Text>
      </View>
    );
  }

  const isLive = game.status === 'in_progress';
  const isFinal = game.status === 'final';

  const homeStats = boxScore.filter(s => s.player?.team_id === game.home_team_id);
  const awayStats = boxScore.filter(s => s.player?.team_id === game.away_team_id);

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />
        }
      >
        {/* Scoreboard header */}
        <View style={styles.scoreBoard}>
          <TeamScore team={game.away_team} score={game.away_score} isLoser={isFinal && game.home_score > game.away_score} />
          <View style={styles.middle}>
            {isLive && (
              <View style={styles.liveRow}>
                <View style={styles.liveDot} />
                <Text style={styles.liveText}>LIVE</Text>
              </View>
            )}
            {isFinal && <Text style={styles.statusText}>FINAL</Text>}
            {!isLive && !isFinal && (
              <Text style={styles.statusText}>
                {new Date(game.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
              </Text>
            )}
            {isLive && game.clock && (
              <Text style={styles.clockText}>
                {getPeriodLabel(game.period, game.clock)}
              </Text>
            )}
            {game.broadcast && (
              <TouchableOpacity
                onPress={() => game.broadcast_url && Linking.openURL(game.broadcast_url)}
                disabled={!game.broadcast_url}
              >
                <Text style={styles.broadcast}>
                  <Ionicons name="tv-outline" size={12} color={colors.secondary} /> {game.broadcast}
                </Text>
              </TouchableOpacity>
            )}
          </View>
          <TeamScore team={game.home_team} score={game.home_score} isLoser={isFinal && game.away_score > game.home_score} isHome />
        </View>

        {/* Venue */}
        {game.venue && (
          <Text style={styles.venue}>
            {game.neutral_site ? '⚑ ' : ''}{game.venue}
            {game.venue_city ? ` — ${game.venue_city}, ${game.venue_state ?? ''}` : ''}
          </Text>
        )}

        {/* Box score tabs */}
        {boxScore.length > 0 && (
          <>
            <View style={styles.tabs}>
              {(['scoring', 'away', 'home'] as Tab[]).map(t => (
                <TouchableOpacity
                  key={t}
                  style={[styles.tabBtn, tab === t && styles.tabBtnActive]}
                  onPress={() => setTab(t)}
                >
                  <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
                    {t === 'scoring' ? 'Scoring' :
                     t === 'away' ? (game.away_team?.abbreviation ?? 'Away') :
                     (game.home_team?.abbreviation ?? 'Home')}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {tab === 'scoring' && (
              <BoxScoreTable stats={[...awayStats, ...homeStats].sort((a, b) => b.points - a.points)} />
            )}
            {tab === 'away' && <BoxScoreTable stats={awayStats} />}
            {tab === 'home' && <BoxScoreTable stats={homeStats} />}
          </>
        )}

        {boxScore.length === 0 && (
          <View style={styles.noStats}>
            <Text style={styles.noStatsText}>
              {isLive ? 'Box score coming soon…' : 'No box score available'}
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function TeamScore({
  team, score, isLoser, isHome = false,
}: {
  team?: Game['home_team'];
  score: number;
  isLoser: boolean;
  isHome?: boolean;
}) {
  const displayName = team?.abbreviation ?? team?.short_name ?? '—';
  return (
    <View style={[styles.teamScore, isHome && styles.teamScoreHome]}>
      {team?.logo_url && (
        <Image source={{ uri: team.logo_url }} style={styles.scoreLogo} resizeMode="contain" />
      )}
      <Text style={[styles.scoreTeamName, isLoser && styles.loserText]}>{displayName}</Text>
      <Text style={[styles.scoreNumber, isLoser && styles.loserText]}>{score}</Text>
    </View>
  );
}

function BoxScoreTable({ stats }: { stats: PlayerGameStats[] }) {
  if (stats.length === 0) return (
    <View style={styles.noStats}><Text style={styles.noStatsText}>No stats available</Text></View>
  );

  return (
    <View style={styles.table}>
      {/* Header */}
      <View style={[styles.tableRow, styles.tableHeader]}>
        <Text style={[styles.cellPlayer, styles.headerCell]}>Player</Text>
        <Text style={[styles.cell, styles.headerCell]}>G</Text>
        <Text style={[styles.cell, styles.headerCell]}>A</Text>
        <Text style={[styles.cell, styles.headerCell]}>PTS</Text>
        <Text style={[styles.cell, styles.headerCell]}>SH</Text>
        <Text style={[styles.cell, styles.headerCell]}>GB</Text>
        <Text style={[styles.cell, styles.headerCell]}>TO</Text>
      </View>
      {stats.map(s => (
        <View key={s.id} style={styles.tableRow}>
          <View style={styles.cellPlayer}>
            <Text style={styles.playerNumber}>{s.player?.number ?? ''}</Text>
            <Text style={styles.playerName} numberOfLines={1}>{s.player?.name ?? '—'}</Text>
          </View>
          <Text style={styles.cell}>{s.goals}</Text>
          <Text style={styles.cell}>{s.assists}</Text>
          <Text style={[styles.cell, s.points > 0 && styles.highlight]}>{s.points}</Text>
          <Text style={styles.cell}>{s.shots}</Text>
          <Text style={styles.cell}>{s.ground_balls}</Text>
          <Text style={styles.cell}>{s.turnovers}</Text>
        </View>
      ))}
    </View>
  );
}

function getPeriodLabel(period: number, clock: string | null): string {
  const labels = ['1st', '2nd', '3rd', '4th', 'OT', '2OT', '3OT'];
  const label = labels[period - 1] ?? `${period}th`;
  return clock && clock !== '0:00' ? `${label} · ${clock}` : label;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { color: colors.textSecondary, fontSize: fontSize.md },
  scoreBoard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  teamScore: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
  },
  teamScoreHome: {},
  scoreLogo: { width: 48, height: 48 },
  scoreTeamName: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  scoreNumber: {
    color: colors.text,
    fontSize: fontSize.xxxl,
    fontWeight: fontWeight.heavy,
  },
  loserText: { color: colors.textMuted },
  middle: { alignItems: 'center', gap: 4, paddingHorizontal: spacing.sm },
  liveRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.live },
  liveText: { color: colors.live, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  clockText: { color: colors.textSecondary, fontSize: fontSize.xs },
  statusText: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
  broadcast: { color: colors.secondary, fontSize: fontSize.xs },
  venue: {
    color: colors.textMuted,
    fontSize: fontSize.xs,
    textAlign: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  tabs: {
    flexDirection: 'row',
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: 3,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    borderRadius: radius.sm,
  },
  tabBtnActive: { backgroundColor: colors.primary },
  tabText: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: fontWeight.medium },
  tabTextActive: { color: '#fff', fontWeight: fontWeight.bold },
  table: { marginTop: spacing.sm },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tableHeader: { backgroundColor: colors.surface },
  cellPlayer: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  cell: { width: 32, textAlign: 'center', color: colors.text, fontSize: fontSize.sm },
  headerCell: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
  playerNumber: { color: colors.textMuted, fontSize: fontSize.xs, width: 20 },
  playerName: { flex: 1, color: colors.text, fontSize: fontSize.sm },
  highlight: { color: colors.primary, fontWeight: fontWeight.bold },
  noStats: { alignItems: 'center', padding: spacing.xl },
  noStatsText: { color: colors.textSecondary, fontSize: fontSize.md },
});
