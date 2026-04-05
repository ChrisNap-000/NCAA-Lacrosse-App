import React, { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  RefreshControl,
  TouchableOpacity,
  SectionList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLiveGames } from '../../hooks/useLiveGames';
import { GameCard } from '../../components/GameCard';
import { colors, spacing, fontSize, fontWeight } from '../../lib/theme';
import type { Game } from '../../lib/types';

type DateFilter = 'today' | 'week' | 'upcoming';

export default function ScoresScreen() {
  const { liveGames, todayGames, loading, error, refresh } = useLiveGames();
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  // Split today's games into sections
  const scheduled = todayGames.filter(g => g.status === 'scheduled');
  const finished   = todayGames.filter(g => g.status === 'final');

  const sections = [
    ...(liveGames.length > 0
      ? [{ title: 'Live Now', data: liveGames, key: 'live' }]
      : []),
    ...(scheduled.length > 0
      ? [{ title: "Today's Games", data: scheduled, key: 'scheduled' }]
      : []),
    ...(finished.length > 0
      ? [{ title: 'Final', data: finished, key: 'final' }]
      : []),
  ];

  if (error) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <View style={styles.centered}>
          <Text style={styles.errorText}>Failed to load scores</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={refresh}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (!loading && sections.length === 0) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <FlatList
          data={[]}
          renderItem={null}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>🥍</Text>
              <Text style={styles.emptyTitle}>No games today</Text>
              <Text style={styles.emptySubtitle}>
                Check back during the season{'\n'}(Feb – May)
              </Text>
            </View>
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.primary}
            />
          }
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <SectionList
        sections={sections}
        keyExtractor={(item: Game) => item.id}
        renderItem={({ item }) => <GameCard game={item} />}
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeader}>
            {section.key === 'live' && <View style={styles.liveDot} />}
            <Text style={[styles.sectionTitle, section.key === 'live' && styles.liveSectionTitle]}>
              {section.title}
            </Text>
          </View>
        )}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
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
  list: {
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
    gap: spacing.xs,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.live,
  },
  sectionTitle: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  liveSectionTitle: {
    color: colors.live,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.md,
  },
  errorText: {
    color: colors.textSecondary,
    fontSize: fontSize.md,
  },
  retryBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: 20,
  },
  retryText: {
    color: '#fff',
    fontWeight: fontWeight.semibold,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 120,
    gap: spacing.sm,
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
