"use client";

import React, { createContext, useContext, useState, useEffect } from 'react';
import { THEMES, ThemeConfig, ThemeType } from '@/lib/themes';

interface ThemeContextProps {
  theme: ThemeType;
  setTheme: (theme: ThemeType) => void;
  config: ThemeConfig;
}

const ThemeContext = createContext<ThemeContextProps | undefined>(undefined);

function applyThemeToDom(config: ThemeConfig) {
  const root = document.documentElement;
  root.style.setProperty('--primary', config.primary);
  root.style.setProperty('--primary-dark', config.primaryDark);
  root.style.setProperty('--primary-light', config.primaryLight);
  root.style.setProperty('--primary-muted', config.primaryMuted);
  root.style.setProperty('--primary-foreground', config.primaryForeground);
  root.style.setProperty('--banner-from', config.bannerFrom);
  root.style.setProperty('--banner-to', config.bannerTo);
  root.style.setProperty('--nav-active-bg', config.navActiveBg);
  root.style.setProperty('--nav-active-text', config.navActiveText);
  // Extract RGB from primary hex for use in rgba() values
  const hex = config.primary.replace('#', '');
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);
  root.style.setProperty('--primary-rgb', `${r}, ${g}, ${b}`);
  root.style.setProperty('--primary-soft', `rgba(${r}, ${g}, ${b}, 0.05)`);
  root.style.setProperty('--primary-glow', `rgba(${r}, ${g}, ${b}, 0.12)`);
}

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const [themeName, setThemeName] = useState<ThemeType>('sky-blue');

  const setTheme = (newTheme: ThemeType) => {
    setThemeName(newTheme);
    applyThemeToDom(THEMES[newTheme]);
  };

  // Apply on first render
  useEffect(() => {
    applyThemeToDom(THEMES[themeName]);
  }, [themeName]);

  return (
    <ThemeContext.Provider value={{ theme: themeName, setTheme, config: THEMES[themeName] }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within ThemeProvider');
  return context;
};
