"use client";

import React, { createContext, useContext, useEffect, useState } from 'react';
import { THEMES, ThemeConfig, ThemeType } from '@/lib/themes';
import { getPlatformSettings } from '@/app/actions/settings';

interface ThemeContextProps {
  theme: ThemeType;
  setTheme: (theme: ThemeType) => void;
  config: ThemeConfig;
}

const ThemeContext = createContext<ThemeContextProps | undefined>(undefined);

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const [themeName, setThemeName] = useState<ThemeType>('gold');

  useEffect(() => {
    setThemeName('royal-blue');
  }, []);

  const setTheme = (newTheme: ThemeType) => {
    setThemeName(newTheme);
    // Note: In a real app, this would also call a server action to save the setting
  };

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
