"use client";

import { useEffect, useCallback } from 'react';
import { useAuthStore } from '../store/authStore';
import { createClient } from '../lib/supabase/client';
import { type Profile, type UserRole, type GradeLevel, type AccountStatus } from '@/types/database';

export function useAuth() {
  const { user, profile, isLoading, isInitialized, isReady, setAuth, setLoading, clearAuth } = useAuthStore();
  const supabase = createClient();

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

  // One-time initialization on mount
  useEffect(() => {
    let mounted = true;

    const initAuth = async () => {
      if (isReady && !isLoading) return;
      
      try {
        setLoading(true);

        // PERF FIX: Use getUser() instead of getSession() to avoid the extra
        // network round-trip for session validation. getUser() makes a single
        // request to Supabase Auth server (validates JWT server-side) which
        // is more secure AND the same speed as getSession() for our use-case.
        const { data: { user: authUser }, error: userError } = await supabase.auth.getUser();

        if (!mounted) return;

        if (userError || !authUser) {
          clearAuth();
          return;
        }

        // Fetch profile in the same tick without waiting for getSession separately
        const { data: profileData } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', authUser.id)
          .single();

        if (!mounted) return;

        if (profileData) {
          setAuth(
            { 
              id: authUser.id, 
              role: profileData.role as any, 
              grade: profileData.grade_level as any, 
              status: profileData.approval_status as any 
            },
            profileData as Profile
          );
        } else {
          setAuth(
            { id: authUser.id, role: 'student', grade: null, status: 'pending' } as any, 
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); 

  return { user, profile, isLoading, isInitialized, isReady, setAuth, setLoading, clearAuth, refreshProfile };
}
