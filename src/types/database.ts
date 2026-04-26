// ============================================================
// Database Types — Matches Supabase Schema
// ============================================================

export type UserRole = "student" | "parent" | "instructor" | "admin" | "super_admin";
export type GradeLevel = "الأول الثانوي" | "الثاني الثانوي" | "الثالث الثانوي";
export type AccountStatus = "pending_verification" | "active" | "rejected" | "suspended";
export type CourseStatus = "draft" | "pending_review" | "published" | "archived";
export type ContentType = "video" | "pdf";
export type AttemptStatus = "submitted" | "graded";
export type SubscriptionPlan = "trial" | "monthly" | "yearly";
export type SubscriptionStatus = "active" | "cancelled" | "expired" | "pending";
export type PaymentMethod = "fawry" | "vodafone_cash";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";
export type TicketStatus = "open" | "in_progress" | "resolved" | "closed";
export type NotificationType =
  | "new_registration"
  | "account_approved"
  | "account_rejected"
  | "payment_confirmed"
  | "payment_failed"
  | "certificate_issued"
  | "support_reply"
  | "announcement"
  | "study_reminder"
  | "streak_milestone";

export type EgyptianGovernorate =
  | "cairo" | "giza" | "alexandria" | "dakahlia" | "sharqia"
  | "monufia" | "qalyubia" | "beheira" | "gharbia" | "kafr_el_sheikh"
  | "damietta" | "port_said" | "ismailia" | "suez" | "north_sinai"
  | "south_sinai" | "fayoum" | "beni_suef" | "minya" | "assiut"
  | "sohag" | "qena" | "luxor" | "aswan" | "red_sea"
  | "new_valley" | "matrouh";

// ============================================================
// Table Row Types
// ============================================================

export interface Profile {
  id: string;
  full_name: string;
  parent_name: string | null;
  phone: string | null;
  parent_phone: string | null;
  email: string | null;
  avatar_url: string | null;
  role: UserRole;
  grade_level: GradeLevel | null;
  governorate: string | null;
  id_document_url: string | null;
  approval_status: AccountStatus;
  rejection_reason: string | null;
  points: number;
  wallet_balance: number;
  locale: string;
  last_login_at: string | null;
  approved_by: string | null;
  approved_at: string | null;
  permissions: string[] | null;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  name_ar: string;
  name_en: string;
  slug: string;
  icon_name: string | null;
  grade: GradeLevel;
  order_index: number;
  created_at: string;
  updated_at: string;
}

export interface Course {
  id: string;
  title: string;
  title_en: string | null;
  description: string | null;
  description_en: string | null;
  instructor_id: string | null;
  category_id: string | null;
  grade_level: GradeLevel;
  subject: string;
  thumbnail_url: string | null;
  preview_video_url: string | null;
  price: number;
  discount_price: number | null;
  level: string;
  status: CourseStatus;
  is_featured: boolean;
  rating_avg: number;
  rating_count: number;
  enrolled_count: number;
  total_duration_seconds: number;
  created_at: string;
  updated_at: string;
}

export interface Lesson {
  id: string;
  course_id: string;
  title: string;
  title_en: string | null;
  description: string | null;
  order_index: number;
  is_free_preview: boolean;
  duration_seconds: number;
  created_at: string;
  updated_at: string;
}

export interface LessonContent {
  id: string;
  lesson_id: string;
  content_type: ContentType;
  title: string | null;
  order_index: number;
  video_url: string | null;
  video_duration_seconds: number | null;
  video_thumbnail_url: string | null;
  pdf_url: string | null;
  pdf_title_ar: string | null;
  is_mandatory: boolean;
  notes_ar: string | null;
  created_at: string;
  updated_at: string;
}



export interface Enrollment {
  id: string;
  student_id: string;
  course_id: string;
  enrolled_at: string;
  completed_at: string | null;
  last_accessed_at: string | null;
  progress_percent: number;
  is_certificate_issued: boolean;
  created_at: string;
  updated_at: string;
}

export interface Subscription {
  id: string;
  user_id: string;
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  starts_at: string | null;
  expires_at: string | null;
  paymob_order_id: string | null;
  paymob_transaction_id: string | null;
  auto_renew: boolean;
  created_at: string;
  updated_at: string;
}

export interface Payment {
  id: string;
  user_id: string;
  amount_egp: number;
  method: PaymentMethod;
  status: PaymentStatus;
  paymob_order_id: string | null;
  paymob_transaction_id: string | null;
  fawry_reference_number: string | null;
  expires_at: string | null;
  metadata: Record<string, unknown> | null;
  processed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SupportTicket {
  id: string;
  student_id: string;
  subject: string | null;
  status: TicketStatus;
  priority: string;
  assigned_to: string | null;
  last_message_at: string;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SupportMessage {
  id: string;
  ticket_id: string;
  sender_id: string;
  sender_role: UserRole;
  message: string;
  attachments: MessageAttachment[] | null;
  is_read: boolean;
  sent_at: string;
  created_at: string;
  updated_at: string;
}

export interface MessageAttachment {
  url: string;
  name: string;
  type: string;
}

export interface Notification {
  id: string;
  user_id: string;
  type: NotificationType;
  title_ar: string;
  title_en: string | null;
  body_ar: string | null;
  action_url: string | null;
  is_read: boolean;
  read_at: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface Certificate {
  id: string;
  student_id: string;
  course_id: string;
  certificate_number: string;
  issued_at: string;
  pdf_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Review {
  id: string;
  student_id: string;
  course_id: string;
  rating: number;
  comment_ar: string | null;
  is_verified: boolean;
  instructor_reply: string | null;
  created_at: string;
  updated_at: string;
}

export interface PointsLedger {
  id: string;
  user_id: string;
  action: string;
  points_delta: number;
  balance_after: number;
  reference_id: string | null;
  reference_type: string | null;
  created_at: string;
}

export interface MonthlyReport {
  id: string;
  student_id: string;
  report_month: string;
  courses_completed: number;
  total_watch_time_seconds: number;
  points_earned: number;
  generated_at: string;
  created_at: string;
  updated_at: string;
}

// ============================================================
// Governorate Display Labels
// ============================================================

export const GOVERNORATE_LABELS: Record<EgyptianGovernorate, { ar: string; en: string }> = {
  cairo: { ar: "القاهرة", en: "Cairo" },
  giza: { ar: "الجيزة", en: "Giza" },
  alexandria: { ar: "الإسكندرية", en: "Alexandria" },
  dakahlia: { ar: "الدقهلية", en: "Dakahlia" },
  sharqia: { ar: "الشرقية", en: "Sharqia" },
  monufia: { ar: "المنوفية", en: "Monufia" },
  qalyubia: { ar: "القليوبية", en: "Qalyubia" },
  beheira: { ar: "البحيرة", en: "Beheira" },
  gharbia: { ar: "الغربية", en: "Gharbia" },
  kafr_el_sheikh: { ar: "كفر الشيخ", en: "Kafr El Sheikh" },
  damietta: { ar: "دمياط", en: "Damietta" },
  port_said: { ar: "بورسعيد", en: "Port Said" },
  ismailia: { ar: "الإسماعيلية", en: "Ismailia" },
  suez: { ar: "السويس", en: "Suez" },
  north_sinai: { ar: "شمال سيناء", en: "North Sinai" },
  south_sinai: { ar: "جنوب سيناء", en: "South Sinai" },
  fayoum: { ar: "الفيوم", en: "Fayoum" },
  beni_suef: { ar: "بني سويف", en: "Beni Suef" },
  minya: { ar: "المنيا", en: "Minya" },
  assiut: { ar: "أسيوط", en: "Assiut" },
  sohag: { ar: "سوهاج", en: "Sohag" },
  qena: { ar: "قنا", en: "Qena" },
  luxor: { ar: "الأقصر", en: "Luxor" },
  aswan: { ar: "أسوان", en: "Aswan" },
  red_sea: { ar: "البحر الأحمر", en: "Red Sea" },
  new_valley: { ar: "الوادي الجديد", en: "New Valley" },
  matrouh: { ar: "مطروح", en: "Matrouh" },
};

export const GRADE_LABELS: Record<GradeLevel, { ar: string; en: string }> = {
  "الأول الثانوي": { ar: "الصف الأول الثانوي", en: "Grade 10 (First Secondary)" },
  "الثاني الثانوي": { ar: "الصف الثاني الثانوي", en: "Grade 11 (Second Secondary)" },
  "الثالث الثانوي": { ar: "الصف الثالث الثانوي", en: "Grade 12 (Third Secondary)" },
};
