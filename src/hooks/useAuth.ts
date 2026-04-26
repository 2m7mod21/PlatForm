"use client";

import { useEffect, useCallback } from 'react';
import { useAuthStore } from '../store/authStore';
import { createClient } from '../lib/supabase/client';
import { type Profile, type UserRole, type GradeLevel, type AccountStatus } from '@/types/database';

export function useAuth() {
  const { user, profile, isLoading, isInitialized, isReady, setAuth, setLoading, clearAuth } = useAuthStore();
  const supabase = createClient();

  // Stable refreshProfile function
  const refreshProfile = useCallback(async (userId: string) => {
    try {
      const { data: profileData } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (profileData) {
        setAuth(
          {
            id: userId,
            role: profileData.role as UserRole,
            grade: profileData.grade_level as GradeLevel | null,
            status: profileData.approval_status as AccountStatus,
          },
          profileData as Profile
        );
      }
      return profileData;
    } catch (err) {
      console.error("REFRESH_PROFILE_ERROR:", err);
      return null;
    }
  }, [supabase, setAuth]);

  // 1. One-time initialization on mount
  useEffect(() => {
    let mounted = true;

    const initAuth = async () => {
      // If already ready, don't re-init unless we want to force it
      if (isReady && !isLoading) return;
      
      try {
        setLoading(true);
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        
        if (!mounted) return;

        if (sessionError || !session) {
          clearAuth();
          return;
        }

        const { data: profileData } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', session.user.id)
          .single();

        if (!mounted) return;

        if (profileData) {
          setAuth(
            { 
              id: session.user.id, 
              role: profileData.role as any, 
              grade: profileData.grade_level as any, 
              status: profileData.approval_status as any 
            },
            profileData as Profile
          );
        } else {
          // If profile missing, set a temporary state
          setAuth(
            { id: session.user.id, role: 'student', grade: null, status: 'pending_verification' } as any, 
            null
          );
        }
      } catch (err) {
        console.error("AUTH_INIT_ERROR:", err);
        clearAuth();
      } finally {
        if (mounted) setLoading(false);
      }
    };

    initAuth();

    // Setup auth state listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event: any, session: any) => {
      if (!mounted) return;

      if (event === 'SIGNED_OUT' || !session) {
        clearAuth();
      } else if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
        if (session?.user) {
          refreshProfile(session.user.id);
        }
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
    // Re-run if isReady or isLoading change (though carefully)
    // Actually, we should only run this ONCE on mount for init.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); 

  // Profile data will be updated on page navigation and component remount instead of realtime.

  return { user, profile, isLoading, isInitialized, isReady, setAuth, setLoading, clearAuth, refreshProfile };
}
