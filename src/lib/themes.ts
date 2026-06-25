export type ThemeType = 'sky-blue' | 'gold' | 'purple' | 'royal-blue' | 'dark-red' | 'emerald' | 'rose';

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
  'sky-blue': {
    name: 'sky-blue',
    primary: '#18AEDD',
    primaryDark: '#0E8DB3',
    primaryLight: '#4DC6EB',
    primaryMuted: 'rgba(24, 174, 221, 0.1)',
    primaryForeground: '#ffffff',
    bannerFrom: '#F1F5F9',
    bannerTo: '#F8FAFC',
    navActiveBg: 'rgba(24, 174, 221, 0.08)',
    navActiveText: '#18AEDD',
    statColors: { green: 'text-emerald-500', amber: 'text-amber-500', blue: 'text-sky-500', purple: 'text-indigo-500' }
  },
  emerald: {
    name: 'emerald',
    primary: '#10B981',
    primaryDark: '#059669',
    primaryLight: '#34D399',
    primaryMuted: 'rgba(16, 185, 129, 0.1)',
    primaryForeground: '#ffffff',
    bannerFrom: '#F0FDF4',
    bannerTo: '#F8FAFC',
    navActiveBg: 'rgba(16, 185, 129, 0.08)',
    navActiveText: '#10B981',
    statColors: { green: 'text-emerald-500', amber: 'text-amber-500', blue: 'text-teal-500', purple: 'text-violet-500' }
  },
  rose: {
    name: 'rose',
    primary: '#F43F5E',
    primaryDark: '#BE123C',
    primaryLight: '#FDA4AF',
    primaryMuted: 'rgba(244, 63, 94, 0.1)',
    primaryForeground: '#ffffff',
    bannerFrom: '#FFF1F2',
    bannerTo: '#FFF8F9',
    navActiveBg: 'rgba(244, 63, 94, 0.08)',
    navActiveText: '#F43F5E',
    statColors: { green: 'text-emerald-500', amber: 'text-amber-500', blue: 'text-sky-500', purple: 'text-fuchsia-500' }
  },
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
