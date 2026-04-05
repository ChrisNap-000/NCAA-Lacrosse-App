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
import type { Game } from '../lib/types';

interface Props {
  game: Game;
}

function formatGameTime(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function formatGameDate(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function getPeriodLabel(period: number, clock: string | null): string {
  if (period === 0) return '';
  const labels = ['1st', '2nd', '3rd', '4th', 'OT', '2OT', '3OT'];
  const label = labels[period - 1] ?? `${period}th`;
  return clock && clock !== '0:00' ? `${label} ${clock}` : label;
}

export function GameCard({ game }: Props) {
  const router = useRouter();
  const isLive = game.status === 'in_progress';
  const isFinal = game.status === 'final';
  const isScheduled = game.status === 'scheduled';

  const homeTeam = game.home_team;
  const awayTeam = game.away_team;
  const homeWin = isFinal && game.home_score > game.away_score;
  const awayWin = isFinal && game.away_score > game.home_score;

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={() => router.push(`/game/${game.id}`)}
      activeOpacity={0.75}
    >
      {/* Status bar */}
      <View style={styles.statusRow}>
        {isLive && (
          <View style={styles.liveRow}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>LIVE</Text>
            <Text style={styles.periodText}> · {getPeriodLabel(game.period, game.clock)}</Text>
          </View>
        )}
        {isFinal && <Text style={styles.finalText}>FINAL</Text>}
        {isScheduled && (
          <Text style={styles.scheduledText}>
            {formatGameDate(game.date)} · {formatGameTime(game.date)}
          </Text>
        )}
        {game.broadcast && (
          <Text style={styles.broadcastText}>{game.broadcast}</Text>
        )}
      </View>

      {/* Teams & scores */}
      <View style={styles.matchup}>
        {/* Away team */}
        <TeamRow
          team={awayTeam}
          score={game.away_score}
          showScore={!isScheduled}
          isWinner={awayWin}
          isLoser={homeWin && isFinal}
        />
        {/* Separator */}
        <View style={styles.atSign}>
          {isScheduled ? (
            <Text style={styles.atText}>@</Text>
          ) : (
            <Text style={styles.atText}>–</Text>
          )}
        </View>
        {/* Home team */}
        <TeamRow
          team={homeTeam}
          score={game.home_score}
          showScore={!isScheduled}
          isWinner={homeWin}
          isLoser={awayWin && isFinal}
          isHome
        />
      </View>

      {/* Venue */}
      {game.venue && (
        <Text style={styles.venueText} numberOfLines={1}>
          {game.neutral_site ? '⚑ ' : ''}{game.venue}{game.venue_city ? ` · ${game.venue_city}, ${game.venue_state ?? ''}` : ''}
        </Text>
      )}
    </TouchableOpacity>
  );
}

interface TeamRowProps {
  team?: { name: string; short_name?: string | null; logo_url?: string | null; abbreviation?: string | null } | null;
  score: number;
  showScore: boolean;
  isWinner: boolean;
  isLoser: boolean;
  isHome?: boolean;
}

function TeamRow({ team, score, showScore, isWinner, isLoser, isHome = false }: TeamRowProps) {
  const displayName = team?.abbreviation ?? team?.short_name ?? team?.name ?? '—';

  return (
    <View style={[styles.teamRow, isHome && styles.teamRowHome]}>
      {team?.logo_url ? (
        <Image source={{ uri: team.logo_url }} style={styles.logo} resizeMode="contain" />
      ) : (
        <View style={styles.logoPlaceholder} />
      )}
      <Text
        style={[
          styles.teamName,
          isWinner && styles.winnerText,
          isLoser && styles.loserText,
        ]}
        numberOfLines={1}
      >
        {displayName}
      </Text>
      {showScore && (
        <Text
          style={[
            styles.score,
            isWinner && styles.winnerScore,
            isLoser && styles.loserScore,
          ]}
        >
          {score}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: spacing.md,
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  liveRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.live,
    marginRight: 5,
  },
  liveText: {
    color: colors.live,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
    letterSpacing: 0.8,
  },
  periodText: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
  },
  finalText: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    letterSpacing: 0.8,
  },
  scheduledText: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
  },
  broadcastText: {
    color: colors.secondary,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
  },
  matchup: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  teamRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  teamRowHome: {
    flexDirection: 'row-reverse',
  },
  logo: {
    width: 28,
    height: 28,
  },
  logoPlaceholder: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
  },
  teamName: {
    flex: 1,
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: fontWeight.semibold,
  },
  winnerText: {
    color: colors.text,
  },
  loserText: {
    color: colors.textMuted,
  },
  score: {
    color: colors.text,
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    minWidth: 28,
    textAlign: 'center',
  },
  winnerScore: {
    color: colors.text,
  },
  loserScore: {
    color: colors.textMuted,
  },
  atSign: {
    paddingHorizontal: spacing.sm,
  },
  atText: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
  },
  venueText: {
    color: colors.textMuted,
    fontSize: fontSize.xs,
    marginTop: spacing.sm,
  },
});
