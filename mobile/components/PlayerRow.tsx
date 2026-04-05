import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { colors, spacing, radius, fontSize, fontWeight } from '../lib/theme';
import type { Player, PlayerSeasonStats } from '../lib/types';

interface Props {
  player: Player;
  stats?: PlayerSeasonStats | null;
  showTeam?: boolean;
}

const POSITION_LABELS: Record<string, string> = {
  ATT: 'Attack',
  MID: 'Midfield',
  DEF: 'Defense',
  LSM: 'Long-Stick Mid',
  FACE: 'Faceoff',
  G: 'Goalie',
  GK: 'Goalie',
};

export function PlayerRow({ player, stats, showTeam = false }: Props) {
  const router = useRouter();
  const posLabel = player.position ? (POSITION_LABELS[player.position] ?? player.position) : null;

  return (
    <TouchableOpacity
      style={styles.row}
      onPress={() => router.push(`/player/${player.id}`)}
      activeOpacity={0.75}
    >
      {/* Photo or number badge */}
      {player.photo_url ? (
        <Image source={{ uri: player.photo_url }} style={styles.photo} />
      ) : (
        <View style={styles.numberBadge}>
          <Text style={styles.numberText}>{player.number ?? '—'}</Text>
        </View>
      )}

      {/* Info */}
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>{player.name}</Text>
        <Text style={styles.meta} numberOfLines={1}>
          {[player.year, posLabel, showTeam ? (player.team as { abbreviation?: string } | undefined)?.abbreviation : null]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      </View>

      {/* Key stat (goals/saves) */}
      {stats && (
        <View style={styles.statsRow}>
          {player.position === 'G' || player.position === 'GK' ? (
            <>
              <StatChip label="SV" value={stats.saves} />
              <StatChip label="GAA" value={stats.gaa?.toFixed(2) ?? '—'} />
            </>
          ) : (
            <>
              <StatChip label="G" value={stats.goals} />
              <StatChip label="A" value={stats.assists} />
              <StatChip label="PTS" value={stats.points} />
            </>
          )}
        </View>
      )}
    </TouchableOpacity>
  );
}

function StatChip({ label, value }: { label: string; value: number | string }) {
  return (
    <View style={styles.chip}>
      <Text style={styles.chipValue}>{value}</Text>
      <Text style={styles.chipLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.md,
  },
  photo: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
  },
  numberBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  numberText: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
  },
  info: {
    flex: 1,
    gap: 2,
  },
  name: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: fontWeight.medium,
  },
  meta: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  chip: {
    alignItems: 'center',
    minWidth: 32,
  },
  chipValue: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
  },
  chipLabel: {
    color: colors.textMuted,
    fontSize: 10,
  },
});
