import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TextInput,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTeams } from '../../hooks/useTeams';
import { useFavorites } from '../../hooks/useFavorites';
import { TeamCard } from '../../components/TeamCard';
import { colors, spacing, radius, fontSize, fontWeight } from '../../lib/theme';
import type { Team } from '../../lib/types';

const CONFERENCES = ['All', 'ACC', 'Big Ten', 'Ivy', 'Patriot', 'CAA', 'SoCon', 'ASUN'];

export default function TeamsScreen() {
  const [search, setSearch] = useState('');
  const [selectedConf, setSelectedConf] = useState('All');
  const [refreshing, setRefreshing] = useState(false);

  const { teams, rankMap, loading, refresh } = useTeams();
  const { isFav, toggle } = useFavorites();

  const filtered = useMemo(() => {
    return teams.filter(team => {
      const matchesSearch =
        search.trim() === '' ||
        team.name.toLowerCase().includes(search.toLowerCase()) ||
        (team.abbreviation ?? '').toLowerCase().includes(search.toLowerCase());
      const matchesConf =
        selectedConf === 'All' ||
        (team.conference ?? '').toLowerCase().includes(selectedConf.toLowerCase());
      return matchesSearch && matchesConf;
    });
  }, [teams, search, selectedConf]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  const renderTeam = ({ item }: { item: Team }) => (
    <TeamCard
      team={item}
      nationalRank={rankMap.get(item.id) ?? null}
      isFavorite={isFav(item.id)}
      onToggleFavorite={toggle}
    />
  );

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      {/* Search bar */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search teams..."
          placeholderTextColor={colors.textMuted}
          value={search}
          onChangeText={setSearch}
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
      </View>

      {/* Conference filter chips */}
      <FlatList
        data={CONFERENCES}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyExtractor={c => c}
        contentContainerStyle={styles.chips}
        renderItem={({ item: conf }) => (
          <TouchableOpacity
            style={[styles.chip, selectedConf === conf && styles.chipActive]}
            onPress={() => setSelectedConf(conf)}
          >
            <Text style={[styles.chipText, selectedConf === conf && styles.chipTextActive]}>
              {conf}
            </Text>
          </TouchableOpacity>
        )}
      />

      {/* Teams list */}
      <FlatList
        data={filtered}
        keyExtractor={t => t.id}
        renderItem={renderTeam}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing || loading}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
          />
        }
        ListEmptyComponent={
          !loading ? (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>No teams found</Text>
            </View>
          ) : null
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
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.md,
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  searchInput: {
    flex: 1,
    color: colors.text,
    fontSize: fontSize.md,
  },
  chips: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    marginRight: spacing.xs,
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
  },
  chipTextActive: {
    color: '#fff',
    fontWeight: fontWeight.semibold,
  },
  list: {
    paddingTop: spacing.xs,
    paddingBottom: spacing.xl,
  },
  empty: {
    alignItems: 'center',
    paddingTop: 80,
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: fontSize.md,
  },
});
