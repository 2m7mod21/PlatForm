# 🦅 منصة عيون الصقر (Falcon Eye Platform) - Project Documentation

# Project Overview

*   **Platform Name:** منصة عيون الصقر (Falcon Eye Platform)
*   **Purpose:** A comprehensive educational ERP and Learning Management System (LMS) designed to bridge the gap between students, parents, and educators. It provides a seamless environment for course delivery, automated testing, financial tracking, and real-time communication.
*   **Target Audience:** Students (High School levels), Parents (for monitoring), and Educational Center Administrators.
*   **Main Goals:** 
    *   Provide a premium, high-performance learning experience.
    *   Automate administrative tasks like grading, payment tracking, and support.
    *   Ensure data security and multi-device management.
    *   Deliver a stunning, responsive UI that works across all devices as a PWA.

---

# Technology Stack

| Category | Technology |
| :--- | :--- |
| **Frontend Framework** | **Next.js 16 (App Router)** |
| **Core Library** | **React 19** |
| **Language** | TypeScript |
| **Styling** | **Tailwind CSS 4** (with custom design system) |
| **Database** | **Supabase (PostgreSQL)** |
| **Authentication** | Supabase Auth (JWT based, Multi-role) |
| **State Management** | **Zustand** & **TanStack Query (React Query)** |
| **Caching/Performance** | **Upstash Redis** |
| **UI Components** | Radix UI Primitives |
| **Animations** | **Framer Motion** |
| **Icons** | Lucide React |
| **Storage** | Supabase Storage (Buckets for videos, sounds, and proofs) |
| **Form Management** | React Hook Form + Zod |
| **Notifications** | Sonner |
| **Performance Tools** | Sharp (Image optimization), Vercel Speed Insights |
| **Analytics** | Vercel Analytics |
| **Deployment** | Vercel (Optimized for Next.js) |

---

# Project Architecture

### 📁 Folder Structure
*   `src/app`: Routes, Layouts, and Server Actions.
*   `src/components`: UI components organized by module (Auth, Course, Forum, Support, etc.).
*   `src/lib`: Utilities, Supabase clients (Server/Client), and shared logic.
*   `src/hooks`: Custom React hooks for global state and logic.
*   `public`: Static assets, PWA manifest, and icons.

### 🏗️ Design Patterns
*   **Server/Client Split:** Optimized for SEO and performance using Server Components by default.
*   **Atomic Design:** Reusable UI primitives in `components/ui` using Radix UI.
*   **Theme System:** Custom CSS-variable based system (`globals.css`) with a blocking script to prevent theme flickering (FOUC).
*   **Action-Oriented:** Data mutations handled via **Next.js Server Actions** for security and simplicity.

---

# Complete Pages Documentation

### 👨‍🎓 Student Environment
| Page Name | Route | Purpose | Features |
| :--- | :--- | :--- | :--- |
| **Home** | `/` | Landing & Hero | PWA promotion, brand introduction. |
| **Dashboard** | `/dashboard` | Central Hub | Quick access to courses, performance summary. |
| **My Courses** | `/my-courses` | Learning Center | Enrolled courses list, progress tracking. |
| **Course Details** | `/courses/[id]` | Subject Page | Curriculum, lesson list, attachments. |
| **Quiz Player** | `/quizzes/[id]` | Testing Engine | Timed exams, interactive question player. |
| **Forum** | `/forum` | Social Learning | Q&A, categories, real-time manual refresh. |
| **Bookstore** | `/bookstore` | E-commerce | Purchase physical/digital study materials. |
| **Wallet** | `/wallet` | Finance | Balance tracking, payment proof uploads. |
| **User Profile** | `/profile` | Settings | Avatar, personal info, device management. |

### 🛂 Admin Environment
| Page Name | Route | Purpose | Features |
| :--- | :--- | :--- | :--- |
| **Admin Panel** | `/admin` | Stats & Control | Revenue charts, active users, quick stats. |
| **Users** | `/admin/users` | CRM | Search, block, promote, or track students. |
| **Courses** | `/admin/courses` | CMS | Build courses, curriculum, and lessons. |
| **Quizzes** | `/admin/quizzes` | Exam Builder | Create complex exams with MCQ/Voice answers. |
| **Support** | `/admin/support` | Help Desk | Multi-chat ticket management, voice replies. |
| **Finance** | `/admin/payments` | Accounting | Approve payment proofs, coupon management. |

---

# Features Documentation

### 🔐 Security & Auth
*   **Multi-Role Access:** Granular control for Admin, Teacher, Student, and Parent.
*   **Device Limit System:** Restricts user login to specific devices to prevent account sharing.
*   **Secure Routing:** Middleware-protected routes with server-side session validation.

### 🎓 Educational Features
*   **Course Curriculum:** Nested structures (Modules > Lessons).
*   **Advanced Testing:** Timed quizzes with immediate or delayed results.
*   **Progress Tracking:** Visual progress bars and analytics for each course.
*   **Certificates:** Automatic generation of success certificates upon completion.

### 💬 Communication & Support
*   **Live Support Chat:** Real-time communication with voice message support.
*   **Discussion Forum:** Community-driven Q&A with admin moderation.
*   **Announcements:** Global broadcast system for important updates.

### 💳 Financial System
*   **Digital Wallet:** In-app balance for purchases.
*   **Coupon System:** Discount codes for course/book enrollments.
*   **Proof Tracking:** Automated workflow for approving bank transfer proofs.

---

# UI/UX Features

*   **Design Philosophy:** Modern, professional, and "Human-Centric" with high contrast and intuitive RTL layout.
*   **Theme Engine:** Seamless Dark/Light mode transition using CSS Variables (`--background`, `--primary`, etc.).
*   **PWA Ready:** Installable on Android and iOS with native splash screens and manifest.
*   **Animations:** Micro-interactions and smooth transitions using Framer Motion (page transitions, hover states).
*   **Responsive:** Grid-based layouts that adapt from 4K monitors to small smartphones.

---

# Database Documentation

*   **Profiles:** Central table for all user types with role segregation.
*   **Courses & Lessons:** Relational structure for curriculum management.
*   **Forum System:** Tables for categories, questions, and nested answers.
*   **Support Tickets:** State-machine based ticket tracking (Open/Pending/Solved).
*   **Quiz Analytics:** Tracking every attempt, duration, and score for every student.

---

# Security

*   **RLS (Row Level Security):** Database-level security ensuring users only see their own data.
*   **Input Validation:** Strict Zod schema validation on both Client and Server.
*   **Rate Limiting:** Protects sensitive endpoints (Login, SMS, Support) from abuse.
*   **Data Masking:** Hiding sensitive payment info in transit.

---

# Performance

*   **Zero-FOUC:** Using blocking scripts in `layout.tsx` to ensure theme is applied before first paint.
*   **Image Optimization:** Next/Image with Sharp for optimized WebP delivery.
*   **Lazy Loading:** dynamic imports for heavy components like Chat and Exam Player.
*   **Cache:** Leveraging Redis for high-traffic settings and analytics.

---

# Installation Guide

1.  **Prerequisites:** Node.js 20+, Supabase account, Redis (optional).
2.  **Env Variables:**
    ```env
    NEXT_PUBLIC_SUPABASE_URL=your_url
    NEXT_PUBLIC_SUPABASE_ANON_KEY=your_key
    SUPABASE_SERVICE_ROLE_KEY=your_key
    ```
3.  **Steps:**
    ```bash
    npm install
    npm run dev
    ```

---

# Project Statistics

*   **Total Pages:** ~50+ (across Student, Admin, Auth).
*   **Total Components:** ~120+ reusable components.
*   **Complexity Level:** Advanced (Educational ERP).
*   **Architecture:** Scalable Server-Side Modern Stack.

---

# Selling Value

The **Falcon Eye Platform** is not just a website; it’s a production-ready Business Infrastructure.

### Estimates:
*   **Complete Source Code (Exclusive):** $15,000 - $25,000
    *   *Reasoning:* Includes entire proprietary logic for Device Limit, Support voice system, and Admin ERP.
*   **Exclusive License (Single Brand):** $8,000 - $12,000
*   **Non-Exclusive License (SaaS Model):** $1,500 - $3,000 per setup.
*   **Bespoke Development (From Scratch):** $30,000+ (6-8 months dev time).

### Pricing Table (Approximate):
| Currency | Source Code (Full) | Custom Build |
| :--- | :--- | :--- |
| **USD** | $20,000 | $35,000 |
| **EUR** | €18,500 | €32,000 |
| **EGP** | 1,000,000+ ج.م | 1,700,000+ ج.م |

---

# Future Improvements

1.  **AI-Powered Tutor:** Integrating GPT-4 to answer students in the forum automatically.
2.  **Live Streaming:** Native integration for live classes using MUX or Agora.
3.  **Mobile App:** Converting the PWA to native Android/iOS via React Native or Capacitor.
4.  **Gamified Store:** Using student points as currency for physical rewards.

# Conclusion

Falcon Eye Platform stands as a state-of-the-art educational system. With its **Next.js 16** core, **Supabase** backend, and **Premium UI**, it offers scalability that can support thousands of concurrent students while maintaining military-grade security and ultra-fast performance. It is a high-value asset for any educational center looking to dominate the digital space.
