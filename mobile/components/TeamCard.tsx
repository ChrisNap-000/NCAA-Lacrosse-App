import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radius, fontSize, fontWeight } from '../lib/theme';
import type { Team } from '../lib/types';

interface Props {
  team: Team;
  record?: string;
  nationalRank?: number | null;
  isFavorite?: boolean;
  onToggleFavorite?: (teamId: string) => void;
  showConference?: boolean;
}

export function TeamCard({
  team,
  record,
  nationalRank,
  isFavorite = false,
  onToggleFavorite,
  showConference = true,
}: Props) {
  const router = useRouter();
  const teamColor = team.color ?? colors.primary;

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={() => router.push(`/team/${team.id}`)}
      activeOpacity={0.75}
    >
      {/* Left accent bar in team color */}
      <View style={[styles.colorBar, { backgroundColor: teamColor }]} />

      <View style={styles.content}>
        {/* Logo */}
        {team.logo_url ? (
          <Image source={{ uri: team.logo_url }} style={styles.logo} resizeMode="contain" />
        ) : (
          <View style={[styles.logoPlaceholder, { backgroundColor: teamColor + '33' }]}>
            <Text style={[styles.logoInitial, { color: teamColor }]}>
              {team.abbreviation?.[0] ?? team.name[0]}
            </Text>
          </View>
        )}

        {/* Info */}
        <View style={styles.info}>
          <View style={styles.nameRow}>
            {nationalRank != null && (
              <View style={styles.rankBadge}>
                <Text style={styles.rankText}>#{nationalRank}</Text>
              </View>
            )}
            <Text style={styles.teamName} numberOfLines={1}>
              {team.name}
            </Text>
          </View>
          {showConference && team.conference && (
            <Text style={styles.conference} numberOfLines={1}>
              {team.conference}
            </Text>
          )}
          {record && (
            <Text style={styles.record}>{record}</Text>
          )}
        </View>

        {/* Favorite button */}
        {onToggleFavorite && (
          <TouchableOpacity
            onPress={() => onToggleFavorite(team.id)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.favoriteBtn}
          >
            <Ionicons
              name={isFavorite ? 'star' : 'star-outline'}
              size={22}
              color={isFavorite ? '#FFD700' : colors.textMuted}
            />
          </TouchableOpacity>
        )}

        {/* Chevron */}
        {!onToggleFavorite && (
          <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  colorBar: {
    width: 4,
  },
  content: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    gap: spacing.md,
  },
  logo: {
    width: 44,
    height: 44,
  },
  logoPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoInitial: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
  },
  info: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  rankBadge: {
    backgroundColor: colors.primary + '22',
    borderRadius: radius.sm,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  rankText: {
    color: colors.primary,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
  },
  teamName: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: fontWeight.semibold,
    flex: 1,
  },
  conference: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
  },
  record: {
    color: colors.textMuted,
    fontSize: fontSize.xs,
  },
  favoriteBtn: {
    padding: spacing.xs,
  },
});
