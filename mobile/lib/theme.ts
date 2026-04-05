// App-wide design tokens
export const colors = {
  background: '#0A0E1A',
  surface: '#141929',
  card: '#1E2539',
  cardBorder: '#252D3D',
  primary: '#4CAF50',       // green
  primaryDark: '#2E7D32',
  secondary: '#2196F3',     // blue (broadcast links)
  text: '#FFFFFF',
  textSecondary: '#8892A4',
  textMuted: '#505A6B',
  live: '#FF4444',          // red dot for live games
  win: '#4CAF50',
  loss: '#EF5350',
  border: '#252D3D',
  tabBar: '#0F1322',
  tabBarActive: '#4CAF50',
  tabBarInactive: '#505A6B',
  skeleton: '#1E2539',
  skeletonHighlight: '#252D3D',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const radius = {
  sm: 6,
  md: 12,
  lg: 16,
  full: 999,
} as const;

export const fontSize = {
  xs: 11,
  sm: 13,
  md: 15,
  lg: 17,
  xl: 20,
  xxl: 24,
  xxxl: 30,
} as const;

export const fontWeight = {
  regular: '400' as const,
  medium: '500' as const,
  semibold: '600' as const,
  bold: '700' as const,
  heavy: '800' as const,
};
