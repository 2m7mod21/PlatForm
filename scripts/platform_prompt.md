# Egyptian Secondary School E-Learning Platform — Full Technical Specification

> **Version:** 2.0 — Production-Grade  
> **Target Audience:** Egyptian secondary school students (Grade 10, 11, 12)  
> **Languages:** Arabic (RTL, default) + English (LTR)  
> **Scope:** Full-stack SaaS platform — end-to-end implementation

---

## 🧠 YOUR ROLE

You are a **principal full-stack engineer** with 12+ years of experience building production-grade SaaS platforms. You specialize in Next.js 14 App Router, TypeScript, Supabase, and scalable educational systems.

### Rules you must follow:
1. Read this entire spec before writing a single line of code
2. Output the complete project file structure first
3. Implement section by section — **never skip a feature**
4. Every file must be production-quality: typed, commented, with full error handling
5. Run `npm run build` after each phase — zero TypeScript errors before proceeding
6. After each major phase, output: `"✅ PHASE [N] COMPLETE — ready for next?"`
7. Never use `any` in TypeScript — use `unknown` with type guards instead
8. Never hardcode secrets — all sensitive values go in `.env.local`

---

## 🏗️ TECH STACK

```
┌─────────────────────────────────────────────────────────────────┐
│  FRONTEND                                                        │
│  Next.js 14 (App Router) · TypeScript strict · Tailwind CSS v3  │
│  shadcn/ui · Zustand · TanStack Query v5 · React Hook Form      │
│  Zod · Video.js (HLS) · @react-pdf/renderer · Tiptap Editor     │
├─────────────────────────────────────────────────────────────────┤
│  BACKEND                                                         │
│  Supabase (PostgreSQL + Auth + Storage + Realtime)               │
│  Next.js Server Actions · Next.js API Routes · Prisma ORM        │
│  Zod (all validation) · Resend (email) · Web Push API            │
├─────────────────────────────────────────────────────────────────┤
│  AI & SEARCH                                                     │
│  Vercel AI SDK · OpenAI GPT-4o · Supabase Full-Text Search       │
│  pg_trgm extension for Arabic search                             │
├─────────────────────────────────────────────────────────────────┤
│  PAYMENTS                                                        │
│  Paymob API · Fawry · Vodafone Cash                              │
├─────────────────────────────────────────────────────────────────┤
│  INFRASTRUCTURE                                                  │
│  Vercel (deploy) · Supabase Cloud · Sentry · Vercel Analytics    │
│  Upstash Redis (rate limiting) · Vitest · Playwright             │
└─────────────────────────────────────────────────────────────────┘
```

**Strict rules — no substitutions without justification:**
- TypeScript strict mode — `"strict": true` in tsconfig
- All user inputs validated with Zod schemas before any DB operation
- All Supabase tables protected with Row Level Security (RLS)
- All API routes authenticate via `supabase.auth.getUser()` — never trust client-sent user IDs

---

## 👥 USER ROLES & ACCESS MATRIX

| Role | Description | Access |
|------|-------------|--------|
| `student` | Enrolled secondary school student | Courses for their grade, quizzes, certificates, support chat |
| `parent` | Guardian linked to a student account | Read-only dashboard: child's progress, results, reports |
| `instructor` | Content creator / teacher | Studio: create/edit courses, quizzes, view analytics |
| `admin` | Platform owner | Full control: all users, content, payments, support, settings |

---

## 🔐 AUTHENTICATION SYSTEM

### Registration Flow — Students

Collect and validate ALL of the following fields:

```typescript
interface StudentRegistrationForm {
  full_name_ar: string          // Full name in Arabic — required
  phone: string                 // Student's phone — used for login, Egyptian format 01XXXXXXXXX
  parent_phone: string          // Parent's phone — must differ from student's phone
  email: string                 // Email — used for login, verified via Resend
  governorate: EgyptianGovernorate  // Enum: all 27 Egyptian governorates
  grade: 'grade_10' | 'grade_11' | 'grade_12'  // First / Second / Third Secondary
  id_document: File             // Birth certificate or National ID — uploaded to Supabase Storage
  password: string              // min 8 chars, must contain number + letter
  password_confirm: string
}
```

**Registration rules:**
- `phone` and `parent_phone` must be different
- `id_document`: accept jpg, jpeg, png, pdf — max 5MB — stored in private Supabase Storage bucket
- After form submission: account status = `pending_verification`
- Admin receives real-time notification of new registration
- Account is blocked from login until admin manually approves it (or auto-approved after payment)
- On approval: send welcome email via Resend + SMS notification

### Login Methods

Students can log in with **either**:
- `phone` + `password`
- `email` + `password`

Implement a unified login form that detects input type (phone vs email) automatically.

### Account Verification Flow

```
Student Registers
       ↓
Account created with status: pending_verification
       ↓
Admin notified (real-time + email)
       ↓
Admin reviews ID document in admin panel
       ↓
  [Approved]          [Rejected with reason]
       ↓                      ↓
Status: active         Status: rejected
Email sent             Email with rejection reason sent
Student can login      Student sees rejection message on login
```

**Auto-approval rule:** If student completes payment successfully → auto-approve and activate immediately (no admin manual step needed for paid accounts).

### Grade-Based Content Isolation

- **Critical rule:** Students ONLY see courses, quizzes, and content tagged to their specific grade
- Grade is stored in `profiles.grade` and verified server-side on every content request
- Middleware must enforce this — never rely on client-side filtering alone
- Admin can override and grant access to multiple grades for a specific student

---

## 🗄️ DATABASE SCHEMA

Generate complete SQL migrations for all tables. Every table must have: `id uuid DEFAULT gen_random_uuid() PRIMARY KEY`, `created_at timestamptz DEFAULT now()`, `updated_at timestamptz DEFAULT now()`.

Enable these Supabase extensions: `uuid-ossp`, `pg_trgm` (for Arabic full-text search).

### Core Tables

```sql
-- User profiles (extends auth.users)
profiles (
  id uuid REFERENCES auth.users PRIMARY KEY,
  full_name_ar text NOT NULL,
  phone text UNIQUE,
  parent_phone text,
  email text UNIQUE,
  avatar_url text,
  role user_role NOT NULL DEFAULT 'student',  -- enum: student|parent|instructor|admin
  grade grade_level,  -- enum: grade_10|grade_11|grade_12 (null for non-students)
  governorate text,
  id_document_url text,  -- private storage path
  account_status account_status DEFAULT 'pending_verification',  -- enum: pending|active|rejected|suspended
  rejection_reason text,
  points integer DEFAULT 0,
  locale text DEFAULT 'ar',
  last_login_at timestamptz,
  approved_by uuid REFERENCES profiles(id),
  approved_at timestamptz
)

-- Parent-student links
parent_student_links (
  id uuid PRIMARY KEY,
  parent_id uuid REFERENCES profiles(id),
  student_id uuid REFERENCES profiles(id),
  linked_at timestamptz DEFAULT now(),
  UNIQUE(parent_id, student_id)
)

-- Categories
categories (
  id uuid PRIMARY KEY,
  name_ar text NOT NULL,
  name_en text NOT NULL,
  slug text UNIQUE NOT NULL,
  icon_name text,
  grade grade_level NOT NULL,  -- which grade this category belongs to
  order_index integer DEFAULT 0
)

-- Courses
courses (
  id uuid PRIMARY KEY,
  title_ar text NOT NULL,
  title_en text,
  description_ar text,
  description_en text,
  instructor_id uuid REFERENCES profiles(id),
  category_id uuid REFERENCES categories(id),
  grade grade_level NOT NULL,  -- CRITICAL: content isolation by grade
  thumbnail_url text,
  preview_video_url text,
  price decimal(10,2) DEFAULT 0,
  discount_price decimal(10,2),
  level text DEFAULT 'beginner',  -- beginner|intermediate|advanced
  status course_status DEFAULT 'draft',  -- draft|pending_review|published|archived
  is_featured boolean DEFAULT false,
  rating_avg decimal(3,2) DEFAULT 0,
  rating_count integer DEFAULT 0,
  enrolled_count integer DEFAULT 0,
  total_duration_seconds integer DEFAULT 0,
  search_vector tsvector  -- for full-text search
)

-- Course lessons (sessions/حصص)
lessons (
  id uuid PRIMARY KEY,
  course_id uuid REFERENCES courses(id) ON DELETE CASCADE,
  title_ar text NOT NULL,
  title_en text,
  description_ar text,
  order_index integer NOT NULL,
  is_free_preview boolean DEFAULT false,
  duration_seconds integer DEFAULT 0
)

-- Lesson content items (video, pdf, quiz — ordered)
lesson_content (
  id uuid PRIMARY KEY,
  lesson_id uuid REFERENCES lessons(id) ON DELETE CASCADE,
  content_type content_type NOT NULL,  -- enum: video|pdf|quiz
  title_ar text,
  order_index integer NOT NULL,
  -- for video
  video_url text,
  video_duration_seconds integer,
  video_thumbnail_url text,
  -- for pdf
  pdf_url text,
  pdf_title_ar text,
  -- for quiz (links to quizzes table)
  quiz_id uuid REFERENCES quizzes(id),
  -- for notes
  notes_ar text
)

-- Quizzes (standalone OR attached to lesson content)
quizzes (
  id uuid PRIMARY KEY,
  title_ar text NOT NULL,
  title_en text,
  description_ar text,
  grade grade_level,  -- null = available to all grades
  category_id uuid REFERENCES categories(id),
  created_by uuid REFERENCES profiles(id),
  quiz_type quiz_scope DEFAULT 'standalone',  -- standalone|lesson_attached
  is_public boolean DEFAULT true,  -- true = no subscription needed to access
  time_limit_seconds integer,  -- null = no limit
  passing_score integer DEFAULT 50,  -- percentage
  attempts_allowed integer DEFAULT 3,
  show_answers_after_submit boolean DEFAULT true,
  status text DEFAULT 'published',  -- draft|published
  total_marks integer DEFAULT 0
)

-- Quiz questions
quiz_questions (
  id uuid PRIMARY KEY,
  quiz_id uuid REFERENCES quizzes(id) ON DELETE CASCADE,
  question_type question_type NOT NULL,  -- enum: mcq|true_false|essay
  question_ar text NOT NULL,
  question_en text,
  question_image_url text,  -- optional image in question
  options jsonb,  -- for mcq: [{id, text_ar, text_en}]
  correct_answer text,  -- for mcq/true_false: auto-graded
  marks integer DEFAULT 1,
  explanation_ar text,  -- shown after submission
  order_index integer NOT NULL
)

-- Quiz attempts
quiz_attempts (
  id uuid PRIMARY KEY,
  quiz_id uuid REFERENCES quizzes(id),
  student_id uuid REFERENCES profiles(id),
  answers jsonb NOT NULL,  -- {question_id: answer_text_or_option_id}
  auto_score integer,  -- score from MCQ/true_false (calculated instantly)
  essay_score integer,  -- score added by admin after manual grading
  total_score integer,  -- auto_score + essay_score
  max_score integer,
  passed boolean,
  status attempt_status DEFAULT 'submitted',  -- submitted|graded|pending_essay_review
  has_pending_essays boolean DEFAULT false,  -- true if has ungraded essay answers
  started_at timestamptz,
  submitted_at timestamptz,
  graded_at timestamptz,
  graded_by uuid REFERENCES profiles(id)
)

-- Essay answers needing manual grading
essay_grading_queue (
  id uuid PRIMARY KEY,
  attempt_id uuid REFERENCES quiz_attempts(id),
  question_id uuid REFERENCES quiz_questions(id),
  student_id uuid REFERENCES profiles(id),
  answer_text text NOT NULL,
  max_marks integer NOT NULL,
  awarded_marks integer,  -- filled by admin
  admin_feedback text,
  status text DEFAULT 'pending',  -- pending|graded
  graded_by uuid REFERENCES profiles(id),
  graded_at timestamptz
)

-- Enrollments
enrollments (
  id uuid PRIMARY KEY,
  student_id uuid REFERENCES profiles(id),
  course_id uuid REFERENCES courses(id),
  enrolled_at timestamptz DEFAULT now(),
  completed_at timestamptz,
  last_accessed_at timestamptz,
  progress_percent integer DEFAULT 0,
  is_certificate_issued boolean DEFAULT false,
  UNIQUE(student_id, course_id)
)

-- Lesson content progress
content_progress (
  id uuid PRIMARY KEY,
  student_id uuid REFERENCES profiles(id),
  content_item_id uuid REFERENCES lesson_content(id),
  is_completed boolean DEFAULT false,
  video_watched_seconds integer DEFAULT 0,
  pdf_viewed boolean DEFAULT false,
  completed_at timestamptz,
  UNIQUE(student_id, content_item_id)
)

-- Subscriptions
subscriptions (
  id uuid PRIMARY KEY,
  user_id uuid REFERENCES profiles(id),
  plan subscription_plan NOT NULL,  -- enum: trial|monthly|yearly
  status subscription_status NOT NULL,  -- enum: active|cancelled|expired|pending
  starts_at timestamptz,
  expires_at timestamptz,
  paymob_order_id text,
  paymob_transaction_id text,
  auto_renew boolean DEFAULT false
)

-- Payments
payments (
  id uuid PRIMARY KEY,
  user_id uuid REFERENCES profiles(id),
  amount_egp decimal(10,2) NOT NULL,
  method payment_method NOT NULL,  -- enum: fawry|vodafone_cash
  status payment_status NOT NULL,  -- enum: pending|paid|failed|refunded
  paymob_order_id text UNIQUE,
  paymob_transaction_id text UNIQUE,
  fawry_reference_number text,
  expires_at timestamptz,  -- for Fawry: 24h expiry
  metadata jsonb,
  processed_at timestamptz
)

-- Certificates
certificates (
  id uuid PRIMARY KEY,
  student_id uuid REFERENCES profiles(id),
  course_id uuid REFERENCES courses(id),
  certificate_number uuid UNIQUE DEFAULT gen_random_uuid(),
  issued_at timestamptz DEFAULT now(),
  pdf_url text,
  UNIQUE(student_id, course_id)
)

-- Support chat tickets
support_tickets (
  id uuid PRIMARY KEY,
  student_id uuid REFERENCES profiles(id),
  subject text,
  status ticket_status DEFAULT 'open',  -- enum: open|in_progress|resolved|closed
  priority text DEFAULT 'normal',  -- low|normal|high|urgent
  assigned_to uuid REFERENCES profiles(id),  -- admin handling it
  last_message_at timestamptz DEFAULT now(),
  resolved_at timestamptz
)

-- Support chat messages
support_messages (
  id uuid PRIMARY KEY,
  ticket_id uuid REFERENCES support_tickets(id) ON DELETE CASCADE,
  sender_id uuid REFERENCES profiles(id),
  sender_role user_role NOT NULL,
  message text NOT NULL,
  attachments jsonb,  -- [{url, name, type}]
  is_read boolean DEFAULT false,
  sent_at timestamptz DEFAULT now()
)

-- Notifications
notifications (
  id uuid PRIMARY KEY,
  user_id uuid REFERENCES profiles(id),
  type notification_type NOT NULL,
  title_ar text NOT NULL,
  title_en text,
  body_ar text,
  action_url text,
  is_read boolean DEFAULT false,
  read_at timestamptz,
  metadata jsonb
)

-- Reviews
reviews (
  id uuid PRIMARY KEY,
  student_id uuid REFERENCES profiles(id),
  course_id uuid REFERENCES courses(id),
  rating integer CHECK (rating BETWEEN 1 AND 5),
  comment_ar text,
  is_verified boolean DEFAULT false,
  instructor_reply text,
  UNIQUE(student_id, course_id)
)

-- Points ledger
points_ledger (
  id uuid PRIMARY KEY,
  user_id uuid REFERENCES profiles(id),
  action text NOT NULL,
  points_delta integer NOT NULL,
  balance_after integer NOT NULL,
  reference_id uuid,
  reference_type text,
  created_at timestamptz DEFAULT now()
)

-- Daily study reminders config
study_reminders (
  id uuid PRIMARY KEY,
  student_id uuid REFERENCES profiles(id) UNIQUE,
  is_enabled boolean DEFAULT true,
  reminder_time time DEFAULT '20:00',  -- 8 PM default
  timezone text DEFAULT 'Africa/Cairo'
)

-- Monthly performance reports
monthly_reports (
  id uuid PRIMARY KEY,
  student_id uuid REFERENCES profiles(id),
  report_month date NOT NULL,  -- first day of month
  courses_completed integer DEFAULT 0,
  quizzes_taken integer DEFAULT 0,
  avg_quiz_score decimal(5,2),
  total_watch_time_seconds integer DEFAULT 0,
  points_earned integer DEFAULT 0,
  generated_at timestamptz DEFAULT now(),
  UNIQUE(student_id, report_month)
)
```

### RLS Policies

Generate complete RLS policies for ALL tables:

```sql
-- Students: read own data only
-- Parents: read linked student's data only
-- Instructors: CRUD own courses/content, read own analytics
-- Admins: full access via service role key
-- Public: read published courses and standalone public quizzes only

-- CRITICAL: Grade isolation
-- Students accessing courses/quizzes must have matching grade
-- Enforce via RLS: auth.jwt() ->> 'grade' = courses.grade
```

---

## 📁 PROJECT STRUCTURE

```
/
├── app/
│   ├── (auth)/
│   │   ├── login/page.tsx              ← phone OR email login
│   │   ├── register/page.tsx           ← full registration form
│   │   ├── forgot-password/page.tsx
│   │   ├── reset-password/page.tsx
│   │   └── pending-approval/page.tsx   ← shown after registration
│   │
│   ├── (student)/
│   │   ├── layout.tsx                  ← sidebar with: Courses | Quizzes | Profile
│   │   ├── dashboard/page.tsx
│   │   ├── courses/page.tsx            ← shows ONLY student's grade courses
│   │   ├── courses/[slug]/page.tsx     ← SSR + SEO
│   │   ├── courses/[slug]/learn/page.tsx
│   │   ├── quizzes/page.tsx            ← standalone public quizzes list
│   │   ├── quizzes/[id]/page.tsx       ← take a quiz
│   │   ├── quizzes/[id]/results/page.tsx
│   │   ├── profile/page.tsx            ← edit own info
│   │   ├── certificates/page.tsx
│   │   └── subscription/page.tsx
│   │
│   ├── (parent)/
│   │   ├── layout.tsx
│   │   ├── dashboard/page.tsx          ← child's overview
│   │   ├── progress/page.tsx           ← detailed progress
│   │   ├── results/page.tsx            ← quiz results
│   │   └── reports/page.tsx            ← weekly/monthly reports
│   │
│   ├── (instructor)/
│   │   ├── studio/page.tsx
│   │   ├── studio/courses/page.tsx
│   │   ├── studio/courses/new/page.tsx
│   │   ├── studio/courses/[id]/edit/page.tsx
│   │   ├── studio/courses/[id]/lessons/page.tsx   ← lesson builder
│   │   └── studio/analytics/page.tsx
│   │
│   ├── (admin)/
│   │   ├── layout.tsx                  ← admin sidebar
│   │   ├── admin/page.tsx              ← overview dashboard
│   │   ├── admin/users/page.tsx        ← all users management
│   │   ├── admin/users/[id]/page.tsx   ← review ID doc + approve/reject
│   │   ├── admin/courses/page.tsx      ← all courses CRUD
│   │   ├── admin/courses/new/page.tsx  ← admin creates course directly
│   │   ├── admin/courses/[id]/edit/page.tsx
│   │   ├── admin/quizzes/page.tsx      ← quiz management list
│   │   ├── admin/quizzes/new/page.tsx  ← professional quiz builder
│   │   ├── admin/quizzes/[id]/edit/page.tsx
│   │   ├── admin/grading/page.tsx      ← essay grading queue
│   │   ├── admin/grading/[attemptId]/page.tsx
│   │   ├── admin/support/page.tsx      ← all open support chats
│   │   ├── admin/support/[ticketId]/page.tsx  ← chat interface
│   │   ├── admin/payments/page.tsx
│   │   ├── admin/analytics/page.tsx
│   │   ├── admin/announcements/page.tsx
│   │   └── admin/settings/page.tsx
│   │
│   ├── api/
│   │   ├── webhooks/paymob/route.ts
│   │   ├── payments/initiate/route.ts
│   │   ├── ai/chat/route.ts            ← streaming AI assistant
│   │   ├── ai/grade-essay/route.ts     ← AI grading suggestion for admin
│   │   ├── certificates/generate/route.ts
│   │   ├── notifications/push/route.ts
│   │   ├── reminders/send/route.ts     ← daily study reminder cron
│   │   └── reports/generate/route.ts  ← monthly report cron
│   │
│   ├── verify/[certificateId]/page.tsx ← public certificate verification
│   └── layout.tsx
│
├── components/
│   ├── ui/                             ← shadcn/ui primitives
│   ├── auth/
│   │   ├── LoginForm.tsx               ← detects phone vs email
│   │   └── RegisterForm.tsx            ← multi-step with file upload
│   ├── course/
│   │   ├── CourseCard.tsx
│   │   ├── LessonSidebar.tsx
│   │   ├── VideoPlayer.tsx             ← HLS + Arabic controls
│   │   ├── PDFViewer.tsx
│   │   ├── LessonContentList.tsx       ← ordered: video + pdf + quiz
│   │   └── ProgressBar.tsx
│   ├── quiz/
│   │   ├── QuizPlayer.tsx              ← takes a quiz
│   │   ├── MCQQuestion.tsx             ← auto-graded
│   │   ├── EssayQuestion.tsx           ← text area, sent to admin
│   │   ├── QuizResults.tsx
│   │   └── QuizTimer.tsx
│   ├── admin/
│   │   ├── QuizBuilder.tsx             ← drag-and-drop question builder
│   │   ├── LessonBuilder.tsx           ← ordered content items
│   │   ├── EssayGradingPanel.tsx
│   │   ├── UserApprovalCard.tsx
│   │   └── SupportChatWindow.tsx
│   ├── support/
│   │   ├── FloatingSupportButton.tsx   ← floating widget on all pages
│   │   └── SupportChatWidget.tsx       ← in-app chat
│   ├── ai/
│   │   └── AIAssistant.tsx             ← floating AI chat
│   ├── notifications/
│   │   └── NotificationBell.tsx
│   └── layout/
│       ├── StudentSidebar.tsx          ← Courses | Quizzes | My Profile
│       ├── AdminSidebar.tsx
│       └── Navbar.tsx
│
├── lib/
│   ├── supabase/
│   │   ├── client.ts                   ← browser client
│   │   ├── server.ts                   ← server client (cookies)
│   │   └── admin.ts                    ← service role (webhooks/admin only)
│   ├── paymob/index.ts
│   ├── ai/assistant.ts
│   ├── certificates/generator.ts
│   ├── quiz/auto-grader.ts             ← MCQ + true/false instant scoring
│   ├── notifications/push.ts
│   ├── email/resend.ts
│   └── utils/
│       ├── cn.ts
│       ├── formatters.ts
│       └── grade-filter.ts             ← grade-based content filtering
│
├── hooks/
│   ├── useAuth.ts
│   ├── useCourse.ts
│   ├── useQuiz.ts
│   ├── useProgress.ts
│   ├── useSupport.ts                   ← real-time support chat
│   └── useNotifications.ts
│
├── store/
│   ├── authStore.ts
│   ├── playerStore.ts
│   └── quizStore.ts
│
├── types/
│   ├── database.ts                     ← generated from Supabase
│   ├── quiz.ts
│   └── api.ts
│
├── i18n/
│   ├── ar.json
│   └── en.json
│
├── middleware.ts                        ← auth + locale + RBAC + grade enforcement
├── next.config.ts
├── .env.example
└── README.md
```

---

## 🎓 STUDENT FEATURES — DETAILED SPEC

### Student Layout — Sidebar
The student layout must have a **persistent sidebar** with exactly:
- **الكورسات** (Courses) — shows courses filtered to student's grade
- **الكويزات** (Quizzes) — shows standalone public quizzes for student's grade
- **My Profile** — edit personal info

### Course Page
- Shows ONLY courses for the student's registered grade (enforced server-side)
- Filter by category
- Full-text search in course titles and lesson content (`pg_trgm`)
- Each course card shows: thumbnail, title, instructor, duration, rating, enrolled count

### Learning Page (`/courses/[slug]/learn`)
Each course is structured as:
```
Course
└── Lessons (حصص) — ordered list
    └── Content Items (ordered within lesson)
        ├── Videos (HLS streaming, Video.js player)
        ├── PDFs (in-browser PDF viewer)
        └── Quizzes (embedded quiz player)
```

**Video Player features:**
- HLS streaming via Video.js
- Playback speed control (0.75x, 1x, 1.25x, 1.5x, 2x)
- Quality selector
- Keyboard shortcuts (Space=play/pause, →=10s forward, ←=10s back)
- Resume from last position (saved in `content_progress`)
- Picture-in-Picture mode
- Full Arabic UI labels

**Progress tracking:**
- Mark lesson content item as complete after: video watched ≥ 80% OR PDF viewed OR quiz submitted
- Overall course progress = (completed items / total items) × 100
- Auto-issue certificate when progress reaches 100%

### Quiz System (Student Side)

**Public standalone quizzes:**
- Accessible from sidebar without subscription
- No login required if `is_public = true` (configurable per quiz)

**Lesson-attached quizzes:**
- Appear inline within the lesson content order
- Require enrollment to access

**During quiz:**
- Timer (if configured)
- Anti-cheating:
  - Disable right-click on quiz page
  - Detect tab switching — warn after 1st, auto-submit after 3rd
  - Disable copy-paste in essay fields
  - Shuffle question order on each attempt
  - Shuffle MCQ options on each attempt
- MCQ / True-False → auto-graded instantly on submit
- Essay → submitted to admin grading queue, student sees "pending review" status
- Show correct answers and explanations after submission (if configured)

**Results page:**
- Score breakdown: auto-graded points + pending essay points
- Question-by-question review with explanations
- Pass/fail badge
- Option to retry (if attempts_allowed not exhausted)

### Daily Study Reminder
- Students configure reminder time in profile settings
- Cron job (`/api/reminders/send`) runs every hour via Vercel Cron
- Sends push notification + email if student hasn't logged in that day

### Monthly Performance Report
- Auto-generated on 1st of each month via Vercel Cron
- Includes: courses completed, quizzes taken, avg score, total watch time, points earned
- Emailed to student AND parent (if linked)
- Viewable in student dashboard

### AI Learning Assistant
- Floating widget on all student pages
- Context-aware: knows which course/lesson the student is on
- Streaming responses via Vercel AI SDK + GPT-4o
- System prompt includes: current course title, current lesson title, student's grade
- Suggested prompts: "اشرح الدرس ده بأسلوب أبسط", "كويز سريع على اللي اتعلمته", "أمثلة عملية"
- Conversation history per session (cleared on page refresh)

### Support Chat (Student Side)
- Floating button (bottom-right corner) on ALL student pages
- Click → opens chat widget
- Creates a support ticket automatically on first message
- Real-time messaging via Supabase Realtime
- Student sees ticket status: open / in progress / resolved
- File attachment support (images, PDFs — max 10MB)
- Push notification when admin replies

### Profile Page (`/profile`)
Student can edit:
- Full name (Arabic)
- Avatar photo
- Phone number (requires re-verification)
- Password
- Study reminder time
- Language preference (ar/en)
- Dark/light mode

**Cannot edit:** grade, governorate, email (requires admin approval to change)

### Gamification
- Points earned for: completing lesson (+10), finishing course (+100), passing quiz (+20), 7-day streak (+50)
- Points displayed in sidebar
- Streak counter (consecutive days logged in)
- Leaderboard (top students per grade)

---

## 👨‍👩‍👧 PARENT PORTAL

### Separate Login
- Parents register separately OR get linked automatically via `parent_phone` field in student registration
- Login: email + password OR phone + password
- Only see data for their linked children

### Parent Dashboard
- Child's overall progress across all enrolled courses
- Recent quiz results
- Last login date and time
- Weekly summary: hours studied, quizzes taken, points earned

### Weekly Report (Auto)
- Every Sunday at 9 AM: email sent to parent with child's week summary
- Contains: attendance (login days), quiz scores, new certificates, current streaks

### Notifications to Parent
- Immediate notification when child:
  - Gets a quiz result (pass or fail)
  - Earns a certificate
  - Has a failed payment

---

## 🏛️ ADMIN PANEL — FULL SPECIFICATION

### Admin Sidebar Navigation
```
📊 Overview Dashboard
👥 Users Management
📚 Courses Management
🎯 Quiz Builder
📝 Essay Grading Queue
💬 Support Center
💳 Payments & Subscriptions
📈 Analytics
📣 Announcements
⚙️ Settings
```

### 1. Overview Dashboard (`/admin`)
- Real-time stats: total students, active subscriptions, today's revenue, open support tickets
- Pending approvals count (badge alert)
- Pending essay grading count (badge alert)
- Recent registrations list
- Revenue chart (last 30 days)
- Active support tickets list with last message preview

### 2. Users Management (`/admin/users`)

**Student list:**
- Search by name, phone, email, governorate, grade
- Filter by: status (pending/active/rejected/suspended), grade, governorate
- Bulk actions: approve, reject, suspend

**Student detail page (`/admin/users/[id]`):**
- View all registration data
- Preview uploaded ID document (in-browser image/PDF viewer)
- Approve button → sets status to `active`, sends welcome email
- Reject button → opens modal to enter rejection reason → sends rejection email
- Suspend account with reason
- View student's full activity: courses, quiz attempts, payments

### 3. Courses Management (`/admin/courses`)

Admin can:
- Create courses directly (same full-featured builder as instructor)
- Edit any course on the platform
- Approve/reject instructor-submitted courses
- Feature/unfeature courses
- Archive courses

**Course Builder (full-featured):**
- Basic info: title (ar/en), description (ar/en), thumbnail, grade, category, price
- Curriculum builder:
  ```
  + Add Lesson (حصة)
  └── Lesson title (ar/en)
      └── Content Items (drag-and-drop to reorder):
          + Add Video → upload to Supabase Storage
          + Add PDF → upload to Supabase Storage
          + Add Quiz → select from existing quizzes OR create new
  ```
- Each video: title, upload, auto-generate thumbnail
- Each PDF: title, upload
- Each quiz attachment: search and select quiz from quiz library

### 4. Professional Quiz Builder (`/admin/quizzes/new`)

This is a **dedicated, professional page** for creating quizzes.

**Step 1 — Quiz Settings:**
```
Quiz title (Arabic)
Quiz title (English) — optional
Description (Arabic)
Grade level (dropdown: grade_10 | grade_11 | grade_12 | all grades)
Category (dropdown)
Quiz scope:
  ○ Standalone quiz — has its own URL, appears in students' quiz list
  ○ Lesson-attached — will be embedded inside a specific lesson
Time limit (minutes) — optional, 0 = no limit
Passing score (%) — default 50
Maximum attempts — default 3
Shuffle questions — toggle
Show answers after submission — toggle
Is public (no subscription required) — toggle
```

**Step 2 — Question Builder:**

Professional drag-and-drop interface. For each question:

```
Question type:
  ◉ MCQ (Multiple Choice) — AUTO-GRADED
  ○ True / False — AUTO-GRADED
  ○ Essay (مقالي) — SENT TO ADMIN FOR MANUAL GRADING

If MCQ:
  Question text (Arabic) + optional image upload
  Option A: [text input]
  Option B: [text input]
  Option C: [text input]
  Option D: [text input]
  ☑ Mark correct answer
  Marks for this question: [number]
  Explanation (shown after submission): [text]

If True/False:
  Question text (Arabic)
  Correct answer: ○ True  ○ False
  Marks: [number]
  Explanation: [text]

If Essay:
  Question text (Arabic)
  Marks: [number]
  Model answer (for admin reference — not shown to student): [text]
  [⚠️ Badge: "This question requires manual grading"]
```

**Step 3 — Review & Publish:**
- Preview the quiz as a student would see it
- Total marks calculation
- Warning if quiz has essay questions: "Admin grading required for essay questions"
- Publish or Save as Draft

**Quiz assignment to lesson (if lesson-attached):**
After creating the quiz, admin can:
- Search for a lesson in any course
- Attach this quiz to that lesson at a specific position in the content order

### 5. Essay Grading Queue (`/admin/grading`)

**List view:**
- All pending essay submissions sorted by submission date (oldest first)
- Shows: student name, quiz title, question preview, submitted at, status
- Filter by: grade, quiz, date range

**Grading page (`/admin/grading/[attemptId]`):**
- Shows the full quiz attempt with all answers
- MCQ/True-False answers shown with auto-scores (read-only)
- Essay questions shown with:
  - Question text
  - Model answer (admin reference)
  - Student's submitted answer
  - Marks input: `[  ] / [max_marks]`
  - Feedback text area (optional, shown to student)
  - AI Grading Suggestion button → calls `/api/ai/grade-essay` to get GPT-4o suggested score + reasoning
- Submit grades → auto-calculates total score → notifies student

### 6. Support Center (`/admin/support`)

**Tickets list:**
- Real-time updates via Supabase Realtime
- Shows all tickets sorted by: open (oldest first) → in_progress → resolved
- Color coding: red = urgent, orange = high, gray = normal/low
- Unread message badge on each ticket
- Quick filters: open, assigned to me, resolved today

**Chat interface (`/admin/support/[ticketId]`):**
- Full chat window — messages from student on left, admin on right
- Real-time messaging (both sides see messages instantly via Supabase Realtime)
- Admin can:
  - Send text messages
  - Attach files
  - Change ticket status (open → in_progress → resolved)
  - Set priority
  - Add internal notes (not visible to student)
- Student info panel on the side: name, grade, subscription status, enrollment list
- Keyboard shortcut: Ctrl+Enter to send

### 7. Payments Dashboard (`/admin/payments`)
- All transactions list with: student name, amount, method, status, date
- Filter by: method (fawry/vodafone_cash), status, date range, grade
- Export to CSV
- Manual payment confirmation option (for edge cases)
- Subscription overview: active, expired, trial counts
- Revenue metrics: daily, weekly, monthly, yearly

### 8. Analytics (`/admin/analytics`)
- Student enrollment trends by grade (line chart)
- Most popular courses (bar chart)
- Quiz pass rates by subject (horizontal bar)
- Revenue breakdown (area chart)
- Geographic distribution by governorate (map or bar)
- Retention metrics: students active in last 7 / 30 days

### 9. Announcements (`/admin/announcements`)
- Send announcement to: all users / all students / specific grade / all instructors
- Rich text editor (Tiptap)
- Schedule for future time
- Push notification + in-app notification + email

### 10. Settings (`/admin/settings`)
- Platform name and logo
- Subscription plans configuration (prices, durations)
- Paymob API keys
- Free trial settings (enable/disable, duration)
- Maintenance mode toggle
- Auto-approval on payment toggle
- Welcome email template editor
- Rejection email template editor

---

## 💬 SUPPORT CHAT SYSTEM — TECHNICAL SPEC

```typescript
// Floating button — appears on ALL student pages
// Position: fixed, bottom-right, z-index: 9999
// Shows unread count badge in real-time

// Flow:
// 1. Student clicks floating button
// 2. If no open ticket: show "New conversation" form (subject optional)
// 3. If open ticket exists: open existing chat
// 4. Messages stored in support_messages table
// 5. Supabase Realtime subscription on ticket channel
// 6. Admin sees new message badge in admin sidebar instantly
// 7. Push notification sent to admin on new message
// 8. Push notification sent to student when admin replies
```

---

## 🎯 QUIZ SYSTEM — TECHNICAL SPEC

### Auto-Grading (MCQ + True/False)
```typescript
// lib/quiz/auto-grader.ts
function autoGradeAttempt(
  questions: QuizQuestion[],
  answers: Record<string, string>
): { score: number; maxScore: number; breakdown: GradeBreakdown[] }

// Called immediately on quiz submission
// Returns instant results for MCQ/True-False questions
// Essay questions marked as pending
```

### Anti-Cheating Implementation
```typescript
// In QuizPlayer.tsx:
// 1. Tab visibility detection
useEffect(() => {
  const handleVisibilityChange = () => {
    if (document.hidden) {
      tabSwitchCount++
      if (tabSwitchCount === 1) showWarning('تحذير: تبديل التاب يؤثر على نتيجتك')
      if (tabSwitchCount >= 3) autoSubmitQuiz('tab_switch_violation')
    }
  }
  document.addEventListener('visibilitychange', handleVisibilityChange)
}, [])

// 2. Right-click disabled on quiz page
// 3. Copy-paste disabled in essay textareas
// 4. Questions shuffled using Fisher-Yates with attempt seed
// 5. Options shuffled per question per attempt
```

### Essay Submission Flow
```
Student submits quiz with essay answers
         ↓
Auto-grade MCQ/True-False instantly
         ↓
Essay answers saved to essay_grading_queue
         ↓
attempt.status = 'pending_essay_review'
attempt.has_pending_essays = true
         ↓
Admin notified (badge count + push notification)
         ↓
Student sees: "تم التسليم — جاري مراجعة الإجابات المقالية"
         ↓
Admin grades essays in /admin/grading
         ↓
Total score calculated and saved
         ↓
Student notified with final results
```

---

## 💳 PAYMENT INTEGRATION — PAYMOB

### Subscription Plans
```typescript
const PLANS = {
  trial:   { price_egp: 0,    duration_days: 7,   label_ar: 'تجريبي مجاني 7 أيام' },
  monthly: { price_egp: 149,  duration_days: 30,  label_ar: 'شهري — 149 جنيه' },
  yearly:  { price_egp: 999,  duration_days: 365, label_ar: 'سنوي — 999 جنيه (وفّر 44%)' }
}
```

### Payment Flow
```
1. Student clicks Subscribe → POST /api/payments/initiate
2. Server authenticates user → creates payment record (status: pending)
3. Server calls Paymob API → gets order_id + payment_key
4. For Fawry:
   - Display 14-digit reference number
   - Show 24-hour countdown timer
   - Poll /api/payments/status every 2 minutes
5. For Vodafone Cash:
   - Display merchant wallet number
   - Display exact amount
   - Webhook confirms instantly
6. Paymob POSTs to /api/webhooks/paymob
7. Webhook handler:
   a. Verify HMAC signature (reject if invalid)
   b. Check transaction_id not already processed (idempotency)
   c. Update payment status → paid
   d. Create/update subscription record
   e. If account pending_verification → auto-approve
   f. Send confirmation email via Resend
   g. Send push notification
   h. Redirect student to dashboard
```

### Security
```typescript
// HMAC verification — reject any webhook that fails
function verifyPaymobHMAC(payload: object, receivedHMAC: string): boolean {
  const secret = process.env.PAYMOB_HMAC_SECRET!
  const concatenated = buildConcatenatedString(payload)  // Paymob spec
  const expected = crypto.createHmac('sha512', secret).update(concatenated).digest('hex')
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(receivedHMAC))
}
```

---

## 🔒 SECURITY & MIDDLEWARE

### middleware.ts
```typescript
// Runs on Vercel Edge Runtime for every request
// Responsibilities:
// 1. Check Supabase session
// 2. Route protection by role:
//    /admin/*         → role must be 'admin'
//    /studio/*        → role must be 'instructor' or 'admin'
//    /parent/*        → role must be 'parent'
//    /dashboard/*     → role must be 'student' with status 'active'
//    /courses/*/learn → must have active subscription
// 3. Redirect pending_verification students to /pending-approval
// 4. Locale detection and redirect
// 5. Inject x-user-id and x-user-role headers for Server Components
```

### API Security Checklist
- Every API route: validate JWT with `supabase.auth.getUser()` — never trust client
- All inputs: validate with Zod schemas before DB operations
- File uploads: validate MIME type + file size before Supabase Storage upload
- Rate limiting: Upstash Redis — auth endpoints: 10 req/min, API: 60 req/min
- CORS: configured for production domain only
- Paymob webhooks: HMAC verification before any DB operation
- Service role key: only used in server-side API routes, never exposed to client

### Environment Variables
```bash
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Paymob
PAYMOB_API_KEY=
PAYMOB_INTEGRATION_ID_FAWRY=
PAYMOB_INTEGRATION_ID_VODAFONE=
PAYMOB_HMAC_SECRET=

# AI
OPENAI_API_KEY=

# Email
RESEND_API_KEY=
RESEND_FROM_EMAIL=

# Push Notifications
VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=

# Redis (rate limiting)
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=

# App
NEXT_PUBLIC_APP_URL=
NEXT_PUBLIC_APP_NAME=

# Monitoring
SENTRY_DSN=
```

---

## ⚡ PERFORMANCE & SEO

### Rendering Strategy
| Route | Strategy | Rationale |
|-------|----------|-----------|
| `/` | SSG + ISR (1h) | Marketing page, needs SEO |
| `/courses` | ISR (5min) | Catalog, changes often |
| `/courses/[slug]` | SSR | Dynamic SEO, OG image |
| `/courses/[slug]/learn` | CSR | Real-time progress |
| `/quizzes` | ISR (5min) | Public quiz list |
| `/admin/*` | CSR | No public cache |
| `/verify/[id]` | SSG on-demand | Certificate verification |

### SEO (course pages)
```typescript
// generateMetadata() returns:
{
  title: `${course.title_ar} | اسم المنصة`,
  description: course.description_ar.slice(0, 160),
  openGraph: { images: [course.thumbnail_url], type: 'website' },
  other: { 'structured-data': JSON.stringify(courseJsonLd) },
  alternates: { canonical: courseUrl, languages: { ar: arUrl, en: enUrl } },
  robots: course.status === 'published' ? 'index,follow' : 'noindex'
}
```

### Performance Targets
- LCP < 2.5s on 3G (mobile)
- CLS < 0.1
- All images: `next/image` with WebP + AVIF
- Fonts: `next/font` — Cairo (Arabic) + Inter (English) with Arabic subset
- Video: lazy-load player — initialize Video.js only when lesson is active
- Heavy components: dynamic import — Tiptap, Video.js, PDF viewer, charts
- Supabase: connection pooling via pgbouncer mode

---

## 📋 IMPLEMENTATION PHASES

### Phase 1 — Foundation
- [ ] `next.config.ts`: i18n, security headers, image domains
- [ ] Supabase project: all migrations + enums + RLS policies
- [ ] `middleware.ts`: auth + locale + RBAC + grade enforcement
- [ ] Supabase client/server/admin helpers
- [ ] `.env.example` with all variables
- [ ] Global error boundary + loading skeletons

### Phase 2 — Auth & Registration
- [ ] Full registration form (multi-step, all fields, file upload)
- [ ] Phone OR email login (unified form)
- [ ] Forgot/reset password flow
- [ ] Email verification via Resend
- [ ] Pending approval page
- [ ] Profile trigger on first login (DB function)

### Phase 3 — Student Core
- [ ] Student layout with sidebar (Courses | Quizzes | Profile)
- [ ] Course listing (grade-filtered, search, categories)
- [ ] Course detail page (SSR + SEO)
- [ ] Learning page: lessons → content items (video + PDF + quiz)
- [ ] Video.js HLS player with Arabic UI
- [ ] PDF viewer
- [ ] Progress tracking per content item
- [ ] Certificate auto-generation on course completion

### Phase 4 — Quiz System
- [ ] Standalone quiz player
- [ ] MCQ + True/False with auto-grading
- [ ] Essay questions with anti-cheating
- [ ] Anti-cheating: tab detection, shuffle, copy-paste block
- [ ] Quiz results page
- [ ] Public quizzes sidebar list

### Phase 5 — Admin Panel
- [ ] Admin layout + sidebar
- [ ] User management + ID document review + approval flow
- [ ] Professional quiz builder (all question types)
- [ ] Course builder with lesson + content item management
- [ ] Essay grading queue + AI suggestion
- [ ] Support center with real-time chat
- [ ] Payments dashboard
- [ ] Analytics page
- [ ] Announcements

### Phase 6 — Payments
- [ ] Paymob integration (Fawry + Vodafone Cash)
- [ ] Webhook handler with HMAC verification
- [ ] Auto-approval on payment
- [ ] Subscription management page

### Phase 7 — Advanced Features
- [ ] Floating support chat widget (all student pages)
- [ ] AI learning assistant (streaming, context-aware)
- [ ] Real-time push notifications (Web Push API)
- [ ] Parent portal (separate login, child tracking, weekly reports)
- [ ] Daily study reminder (Vercel Cron + push + email)
- [ ] Monthly performance report (Vercel Cron + email)
- [ ] Gamification (points, streaks, leaderboard)
- [ ] Dark mode

### Phase 8 — Production Readiness
- [ ] Sentry integration (client + server)
- [ ] Rate limiting on all API routes (Upstash)
- [ ] Comprehensive error boundaries on all pages
- [ ] Full Zod validation audit
- [ ] Playwright E2E tests: registration, payment, quiz, admin approval
- [ ] `README.md` with setup + deploy instructions
- [ ] Vercel deployment + Supabase production config

---

## ✅ QUALITY CHECKLIST

Before considering any phase complete:

```
□ Zero TypeScript errors (`npm run build`)
□ All new DB tables have RLS policies
□ All API routes validate JWT
□ All inputs have Zod schemas
□ Loading states for all async operations
□ Error states for all async operations
□ Mobile responsive (test at 375px, 768px, 1280px)
□ RTL layout correct for Arabic
□ Dark mode works
□ No console errors or warnings
```

---

*This document represents the complete technical specification. Implement exactly as described — no feature omissions, no shortcut implementations. Production quality only.*
