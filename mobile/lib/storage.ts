import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FavoriteTeam } from './types';

const FAVORITES_KEY = '@lacrosse_favorites';

export async function getFavorites(): Promise<FavoriteTeam[]> {
  try {
    const raw = await AsyncStorage.getItem(FAVORITES_KEY);
    return raw ? (JSON.parse(raw) as FavoriteTeam[]) : [];
  } catch {
    return [];
  }
}

export async function addFavorite(teamId: string): Promise<void> {
  const current = await getFavorites();
  if (current.some(f => f.teamId === teamId)) return;
  const updated: FavoriteTeam[] = [
    ...current,
    { teamId, addedAt: new Date().toISOString() },
  ];
  await AsyncStorage.setItem(FAVORITES_KEY, JSON.stringify(updated));
}

export async function removeFavorite(teamId: string): Promise<void> {
  const current = await getFavorites();
  const updated = current.filter(f => f.teamId !== teamId);
  await AsyncStorage.setItem(FAVORITES_KEY, JSON.stringify(updated));
}

export async function isFavorite(teamId: string): Promise<boolean> {
  const current = await getFavorites();
  return current.some(f => f.teamId === teamId);
}

export async function toggleFavorite(teamId: string): Promise<boolean> {
  const fav = await isFavorite(teamId);
  if (fav) {
    await removeFavorite(teamId);
    return false;
  } else {
    await addFavorite(teamId);
    return true;
  }
}
