import { create } from 'zustand';
import { type Profile, type UserRole, type GradeLevel, type AccountStatus } from '@/types/database';

interface AuthState {
  user: {
    id: string;
    role: UserRole;
    grade: GradeLevel | null;
    status: AccountStatus;
  } | null;
  profile: Profile | null;
  isLoading: boolean;
  isInitialized: boolean;
  isReady: boolean;
  setAuth: (user: AuthState['user'], profile: Profile | null) => void;
  setLoading: (loading: boolean) => void;
  setReady: (isReady: boolean) => void;
  clearAuth: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  profile: null,
  isLoading: true,
  isInitialized: false,
  isReady: false,
  setAuth: (user, profile) => set({ user, profile, isLoading: false, isInitialized: true, isReady: true }),
  setLoading: (isLoading) => set({ isLoading }),
  setReady: (isReady) => set({ isReady }),
  clearAuth: () => set({ user: null, profile: null, isLoading: false, isInitialized: true, isReady: true }),
}));
