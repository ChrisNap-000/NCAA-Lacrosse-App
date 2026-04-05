import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Image,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import { colors, spacing, radius, fontSize, fontWeight } from '../../lib/theme';
import type { Player, PlayerSeasonStats, PlayerGameStats, Game } from '../../lib/types';

interface PlayerDetail extends Player {
  team?: {
    id: string;
    name: string;
    short_name: string | null;
    abbreviation: string | null;
    logo_url: string | null;
    color: string | null;
  };
}

interface GameLogEntry extends PlayerGameStats {
  game?: Game & {
    home_team?: { id: string; name: string; abbreviation: string | null; logo_url: string | null };
    away_team?: { id: string; name: string; abbreviation: string | null; logo_url: string | null };
  };
}

const POSITION_LABELS: Record<string, string> = {
  ATT: 'Attack', MID: 'Midfield', DEF: 'Defense',
  LSM: 'Long-Stick Mid', FACE: 'Faceoff Specialist', G: 'Goalie', GK: 'Goalie',
};

export default function PlayerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const [player, setPlayer] = useState<PlayerDetail | null>(null);
  const [seasonStats, setSeasonStats] = useState<PlayerSeasonStats[]>([]);
  const [gameLog, setGameLog] = useState<GameLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const currentSeason = new Date().getFullYear();

  const load = async () => {
    if (!id) return;
    const [playerRes, statsRes, logRes] = await Promise.all([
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
          game:games (
            id, date, status, home_score, away_score,
            home_team:teams!games_home_team_id_fkey (id, name, abbreviation, logo_url),
            away_team:teams!games_away_team_id_fkey (id, name, abbreviation, logo_url)
          )
        `)
        .eq('player_id', id)
        .order('game(date)', { ascending: false })
        .limit(15),
    ]);

    if (playerRes.data) {
      const p = playerRes.data as PlayerDetail;
      setPlayer(p);
      navigation.setOptions({ title: p.name });
    }
    setSeasonStats((statsRes.data ?? []) as PlayerSeasonStats[]);
    setGameLog((logRes.data ?? []) as GameLogEntry[]);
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
  if (!player) {
    return <View style={styles.centered}><Text style={styles.errorText}>Player not found</Text></View>;
  }

  const currentStats = seasonStats.find(s => s.season === currentSeason);
  const isGoalie = player.position === 'G' || player.position === 'GK';
  const teamColor = player.team?.color ?? colors.primary;
  const posLabel = player.position ? (POSITION_LABELS[player.position] ?? player.position) : null;

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />
        }
      >
        {/* Player header */}
        <View style={[styles.header, { backgroundColor: teamColor + '22' }]}>
          <View style={[styles.colorBar, { backgroundColor: teamColor }]} />
          {player.photo_url ? (
            <Image source={{ uri: player.photo_url }} style={styles.photo} />
          ) : (
            <View style={[styles.photoPlaceholder, { backgroundColor: teamColor + '44' }]}>
              <Text style={[styles.photoInitial, { color: teamColor }]}>
                {player.name[0]}
              </Text>
            </View>
          )}
          <View style={styles.headerInfo}>
            <Text style={styles.playerName}>{player.name}</Text>
            <View style={styles.metaRow}>
              {player.number && (
                <View style={styles.numberBadge}>
                  <Text style={styles.numberText}>#{player.number}</Text>
                </View>
              )}
              {player.year && <Text style={styles.metaText}>{player.year}</Text>}
              {posLabel && <Text style={styles.metaText}>{posLabel}</Text>}
            </View>
            {player.team && (
              <Text style={styles.teamText}>{player.team.name}</Text>
            )}
            {player.hometown && (
              <Text style={styles.hometownText}>
                <Text style={styles.hometownLabel}>From </Text>{player.hometown}
              </Text>
            )}
          </View>
        </View>

        {/* Physical info */}
        {(player.height || player.weight) && (
          <View style={styles.physicalRow}>
            {player.height && <InfoChip label="HT" value={player.height} />}
            {player.weight && <InfoChip label="WT" value={player.weight} />}
          </View>
        )}

        {/* Current season stats */}
        {currentStats && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{currentSeason} Stats</Text>
            <View style={styles.statsGrid}>
              <StatBlock label="GP" value={currentStats.games_played} />
              {isGoalie ? (
                <>
                  <StatBlock label="Saves" value={currentStats.saves} />
                  <StatBlock label="GA" value={currentStats.goals_allowed} />
                  <StatBlock label="Save%" value={currentStats.save_pct != null ? `${currentStats.save_pct}%` : '—'} />
                  <StatBlock label="GAA" value={currentStats.gaa?.toFixed(2) ?? '—'} />
                </>
              ) : (
                <>
                  <StatBlock label="Goals" value={currentStats.goals} />
                  <StatBlock label="Assists" value={currentStats.assists} />
                  <StatBlock label="Points" value={currentStats.points} />
                  <StatBlock label="Shots" value={currentStats.shots} />
                  <StatBlock label="Shot%" value={currentStats.shot_pct != null ? `${currentStats.shot_pct}%` : '—'} />
                  <StatBlock label="GB" value={currentStats.ground_balls} />
                  {(currentStats.faceoffs_total > 0) && (
                    <StatBlock label="FO%" value={currentStats.faceoff_pct != null ? `${currentStats.faceoff_pct}%` : '—'} />
                  )}
                </>
              )}
            </View>
          </View>
        )}

        {/* Career stats */}
        {seasonStats.length > 1 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Career</Text>
            {seasonStats.map(s => (
              <View key={s.season} style={styles.careerRow}>
                <Text style={styles.careerSeason}>{s.season}</Text>
                {isGoalie ? (
                  <>
                    <Text style={styles.careerStat}>{s.saves} SV</Text>
                    <Text style={styles.careerStat}>{s.gaa?.toFixed(2) ?? '—'} GAA</Text>
                  </>
                ) : (
                  <>
                    <Text style={styles.careerStat}>{s.goals}G</Text>
                    <Text style={styles.careerStat}>{s.assists}A</Text>
                    <Text style={styles.careerStat}>{s.points} PTS</Text>
                  </>
                )}
              </View>
            ))}
          </View>
        )}

        {/* Game log */}
        {gameLog.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Recent Games</Text>
            <View style={styles.gameLogHeader}>
              <Text style={styles.gameLogDate}>Date</Text>
              <Text style={styles.gameLogOpponent}>Opponent</Text>
              <Text style={styles.gameLogStat}>G</Text>
              <Text style={styles.gameLogStat}>A</Text>
              <Text style={styles.gameLogStat}>PTS</Text>
              <Text style={styles.gameLogStat}>SH</Text>
            </View>
            {gameLog.map(log => {
              const g = log.game;
              const isHome = g?.home_team_id === player.team_id;
              const opp = isHome ? g?.away_team : g?.home_team;
              const date = g?.date ? new Date(g.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—';
              return (
                <View key={log.id} style={styles.gameLogRow}>
                  <Text style={styles.gameLogDate}>{date}</Text>
                  <Text style={styles.gameLogOpponent} numberOfLines={1}>
                    {isHome ? 'vs' : '@'} {opp?.abbreviation ?? '—'}
                  </Text>
                  <Text style={styles.gameLogStat}>{log.goals}</Text>
                  <Text style={styles.gameLogStat}>{log.assists}</Text>
                  <Text style={[styles.gameLogStat, log.points > 0 && styles.highlight]}>{log.points}</Text>
                  <Text style={styles.gameLogStat}>{log.shots}</Text>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function InfoChip({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoChip}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.lg,
    gap: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  colorBar: { width: 4, height: 72, borderRadius: 2 },
  photo: { width: 72, height: 72, borderRadius: 36 },
  photoPlaceholder: {
    width: 72, height: 72, borderRadius: 36,
    justifyContent: 'center', alignItems: 'center',
  },
  photoInitial: { fontSize: fontSize.xxl, fontWeight: fontWeight.bold },
  headerInfo: { flex: 1, gap: 4 },
  playerName: { color: colors.text, fontSize: fontSize.xl, fontWeight: fontWeight.bold },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  numberBadge: {
    backgroundColor: colors.surface, borderRadius: radius.sm,
    paddingHorizontal: 6, paddingVertical: 2,
    borderWidth: 1, borderColor: colors.border,
  },
  numberText: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  metaText: { color: colors.textSecondary, fontSize: fontSize.sm },
  teamText: { color: colors.primary, fontSize: fontSize.sm, fontWeight: fontWeight.medium },
  hometownText: { color: colors.textMuted, fontSize: fontSize.xs },
  hometownLabel: { color: colors.textMuted },
  physicalRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  infoChip: { flexDirection: 'row', gap: spacing.xs },
  infoLabel: { color: colors.textMuted, fontSize: fontSize.sm },
  infoValue: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.medium },
  section: { paddingVertical: spacing.md },
  sectionTitle: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
  },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: spacing.sm },
  statBlock: {
    width: '25%', alignItems: 'center',
    paddingVertical: spacing.md,
    borderWidth: 1, borderColor: colors.border,
  },
  statValue: { color: colors.text, fontSize: fontSize.xl, fontWeight: fontWeight.bold },
  statLabel: { color: colors.textSecondary, fontSize: fontSize.xs, marginTop: 2 },
  careerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.md,
  },
  careerSeason: { width: 48, color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.medium },
  careerStat: { color: colors.textSecondary, fontSize: fontSize.sm },
  gameLogHeader: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  gameLogRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    alignItems: 'center',
  },
  gameLogDate: { width: 60, color: colors.textSecondary, fontSize: fontSize.xs },
  gameLogOpponent: { flex: 1, color: colors.text, fontSize: fontSize.sm },
  gameLogStat: {
    width: 36, textAlign: 'center',
    color: colors.text, fontSize: fontSize.sm,
  },
  highlight: { color: colors.primary, fontWeight: fontWeight.bold },
});
