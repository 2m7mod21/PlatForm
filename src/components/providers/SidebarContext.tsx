"use client";

import React, { createContext, useContext, useState, useEffect } from 'react';

interface SidebarContextType {
  isPlatformSidebarCollapsed: boolean;
  togglePlatformSidebar: () => void;
}

const SidebarContext = createContext<SidebarContextType | undefined>(undefined);

export function SidebarProvider({ children }: { children: React.ReactNode }) {
  const [isPlatformSidebarCollapsed, setIsPlatformSidebarCollapsed] = useState(false);

  // Persistence
  useEffect(() => {
    const saved = localStorage.getItem('platform_sidebar_collapsed');
    if (saved === 'true') setIsPlatformSidebarCollapsed(true);
  }, []);

  const togglePlatformSidebar = () => {
    setIsPlatformSidebarCollapsed(prev => {
      const newState = !prev;
      localStorage.setItem('platform_sidebar_collapsed', String(newState));
      return newState;
    });
  };

  return (
    <SidebarContext.Provider value={{ isPlatformSidebarCollapsed, togglePlatformSidebar }}>
      {children}
    </SidebarContext.Provider>
  );
}

export function useSidebar() {
  const context = useContext(SidebarContext);
  if (!context) throw new Error('useSidebar must be used within a SidebarProvider');
  return context;
}
