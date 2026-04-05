import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  RefreshControl,
  Image,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { colors, spacing, radius, fontSize, fontWeight } from '../../lib/theme';
import type { Ranking } from '../../lib/types';

const GAME_SELECT = `
  *,
  team:teams (id, name, short_name, abbreviation, logo_url, color, conference)
`;

export default function RankingsScreen() {
  const [rankings, setRankings] = useState<Ranking[]>([]);
  const [week, setWeek] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const router = useRouter();

  const load = async () => {
    const { data: latestWeek } = await supabase
      .from('rankings')
      .select('week, season')
      .order('season', { ascending: false })
      .order('week', { ascending: false })
      .limit(1)
      .single();

    if (!latestWeek) {
      setLoading(false);
      return;
    }

    const { data } = await supabase
      .from('rankings')
      .select(GAME_SELECT)
      .eq('season', latestWeek.season)
      .eq('week', latestWeek.week)
      .order('national_rank', { ascending: true });

    setRankings((data ?? []) as Ranking[]);
    setWeek(latestWeek.week);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const renderRanking = ({ item, index }: { item: Ranking; index: number }) => {
    const team = item.team;
    const rank = item.national_rank ?? index + 1;
    const isTop5 = rank <= 5;
    const teamColor = team?.color ?? colors.primary;

    return (
      <TouchableOpacity
        style={styles.row}
        onPress={() => team && router.push(`/team/${team.id}`)}
        activeOpacity={0.75}
      >
        {/* Rank number */}
        <View style={styles.rankContainer}>
          <Text style={[styles.rank, isTop5 && styles.rankTop5]}>
            {rank}
          </Text>
        </View>

        {/* Color accent */}
        <View style={[styles.colorDot, { backgroundColor: teamColor }]} />

        {/* Logo */}
        {team?.logo_url ? (
          <Image source={{ uri: team.logo_url }} style={styles.logo} resizeMode="contain" />
        ) : (
          <View style={[styles.logoPlaceholder, { backgroundColor: teamColor + '33' }]} />
        )}

        {/* Team info */}
        <View style={styles.info}>
          <Text style={styles.teamName} numberOfLines={1}>
            {team?.name ?? '—'}
          </Text>
          <Text style={styles.conference} numberOfLines={1}>
            {team?.conference ?? ''}
          </Text>
        </View>

        {/* Record + points */}
        <View style={styles.right}>
          {item.record && (
            <Text style={styles.record}>{item.record}</Text>
          )}
          {item.points != null && (
            <Text style={styles.points}>{item.points} pts</Text>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  if (!loading && rankings.length === 0) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <View style={styles.empty}>
          <Text style={styles.emptyIcon}>🏆</Text>
          <Text style={styles.emptyTitle}>No rankings yet</Text>
          <Text style={styles.emptySubtitle}>
            Rankings are published weekly during the season
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      {week != null && (
        <View style={styles.header}>
          <Text style={styles.headerTitle}>NCAA Men's Lacrosse</Text>
          <Text style={styles.headerSub}>National Rankings · Week {week}</Text>
        </View>
      )}
      <FlatList
        data={rankings}
        keyExtractor={r => r.id}
        renderItem={renderRanking}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing || loading}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
          />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitle: {
    color: colors.text,
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
  },
  headerSub: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    marginTop: 2,
  },
  list: {
    paddingBottom: spacing.xl,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.sm,
  },
  rankContainer: {
    width: 28,
    alignItems: 'center',
  },
  rank: {
    color: colors.textSecondary,
    fontSize: fontSize.md,
    fontWeight: fontWeight.bold,
  },
  rankTop5: {
    color: colors.primary,
    fontSize: fontSize.lg,
  },
  colorDot: {
    width: 4,
    height: 36,
    borderRadius: 2,
  },
  logo: {
    width: 36,
    height: 36,
  },
  logoPlaceholder: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
  },
  info: {
    flex: 1,
    gap: 2,
  },
  teamName: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: fontWeight.semibold,
  },
  conference: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
  },
  right: {
    alignItems: 'flex-end',
    gap: 2,
  },
  record: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
  },
  points: {
    color: colors.textMuted,
    fontSize: fontSize.xs,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingBottom: 80,
  },
  emptyIcon: {
    fontSize: 48,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
  },
  emptySubtitle: {
    color: colors.textSecondary,
    fontSize: fontSize.md,
    textAlign: 'center',
    lineHeight: 22,
  },
});
