export type ThemeType = 'gold' | 'purple' | 'royal-blue' | 'dark-red';

export interface ThemeConfig {
  name: ThemeType;
  primary: string;
  primaryDark: string;
  primaryLight: string;
  primaryMuted: string;
  primaryForeground: string;
  bannerFrom: string;
  bannerTo: string;
  navActiveBg: string;
  navActiveText: string;
  statColors: {
    green: string;
    amber: string;
    blue: string;
    purple: string;
  };
}

export const THEMES: Record<ThemeType, ThemeConfig> = {
  gold: {
    name: 'gold',
    primary: '#d4af37',
    primaryDark: '#b8860b',
    primaryLight: '#f9e79f',
    primaryMuted: 'rgba(212, 175, 55, 0.1)',
    primaryForeground: '#000000',
    bannerFrom: '#1a1608',
    bannerTo: '#2d240d',
    navActiveBg: 'rgba(212, 175, 55, 0.15)',
    navActiveText: '#d4af37',
    statColors: {
      green: 'text-emerald-400',
      amber: 'text-amber-400',
      blue: 'text-sky-400',
      purple: 'text-fuchsia-400',
    }
  },
  purple: {
    name: 'purple',
    primary: '#a855f7',
    primaryDark: '#7e22ce',
    primaryLight: '#d8b4fe',
    primaryMuted: 'rgba(168, 85, 247, 0.1)',
    primaryForeground: '#ffffff',
    bannerFrom: '#120d1a',
    bannerTo: '#231633',
    navActiveBg: 'rgba(168, 85, 247, 0.15)',
    navActiveText: '#a855f7',
    statColors: {
      green: 'text-emerald-400',
      amber: 'text-yellow-400',
      blue: 'text-blue-400',
      purple: 'text-purple-400',
    }
  },
  'royal-blue': {
    name: 'royal-blue',
    primary: '#3b82f6',
    primaryDark: '#1d4ed8',
    primaryLight: '#93c5fd',
    primaryMuted: 'rgba(59, 130, 246, 0.1)',
    primaryForeground: '#ffffff',
    bannerFrom: '#0a101a',
    bannerTo: '#152033',
    navActiveBg: 'rgba(59, 130, 246, 0.15)',
    navActiveText: '#3b82f6',
    statColors: {
      green: 'text-teal-400',
      amber: 'text-orange-400',
      blue: 'text-blue-400',
      purple: 'text-indigo-400',
    }
  },
  'dark-red': {
    name: 'dark-red',
    primary: '#f43f5e',
    primaryDark: '#be123c',
    primaryLight: '#fda4af',
    primaryMuted: 'rgba(244, 63, 94, 0.1)',
    primaryForeground: '#ffffff',
    bannerFrom: '#1a0a0d',
    bannerTo: '#33151a',
    navActiveBg: 'rgba(244, 63, 94, 0.15)',
    navActiveText: '#f43f5e',
    statColors: {
      green: 'text-emerald-400',
      amber: 'text-amber-400',
      blue: 'text-cyan-400',
      purple: 'text-violet-400',
    }
  }
};
