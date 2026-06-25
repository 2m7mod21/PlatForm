export type DashboardIconKey =
  | "book-open"
  | "clock"
  | "flame"
  | "award"
  | "check-circle";

export type SerializableStatItem = {
  label: string;
  value: string;
  icon: DashboardIconKey;
  color: string;
  bg: string;
};

export type SerializableActivityItem = {
  id: string;
  title: string;
  time: string;
  icon: DashboardIconKey;
  status: string;
};

export type DashboardNotificationItem = {
  id: string;
  title_ar: string | null;
  body_ar: string | null;
  is_read: boolean;
  created_at: string;
  type?: string;
  metadata?: {
    audience?: string;
    grade_level?: string | null;
    is_popup?: boolean;
  } | null;
  user_id?: string | null;
};

export type RecentCourse = {
  title: string;
  thumbnail_url: string | null;
};

export type DeviceItem = {
  id: string;
  device_id: string;
  device_name: string | null;
  last_seen: string;
};

export type LeaderboardStudent = {
  id: string;
  name: string;
  points: number;
  rank: number;
  avatar?: string;
};

export type DashboardCachePayload = {
  stats: SerializableStatItem[];
  activities: SerializableActivityItem[];
  totalProgress: number;
  studyMinutesLast7Days?: number[];
  notifications: DashboardNotificationItem[];
  notifCount: number;
  recentCourses: RecentCourse[];
  devices: DeviceItem[];
  leaderboard: LeaderboardStudent[];
  nextUpdateAt?: string;
  fetchedAt?: number;
};
