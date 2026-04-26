# Platform Update Requirements

---

## Edit 1 — Course Learning Page Fixes + Responsive Design + Device Management

### 1.1 Video Progress Persistence Bug
On the course learning page, when a student has previously watched a video up to a certain timestamp, the progress must be saved and restored correctly across page refreshes.

**Current bug:** After refreshing the page, the video status incorrectly shows "Watched just now" and "Not started yet" simultaneously, and the saved timestamp only appears after the student re-enters the video.

**Required fix:**
- Persist the exact watch timestamp in the database tied to the student's account and the specific video.
- On page load/refresh, immediately read and display the saved progress state (timestamp + status) without requiring the student to re-open the video.
- Ensure the status label accurately reflects the real watch state at all times.

### 1.2 Preserve Active Lesson on Page Refresh
When a student is viewing a specific lesson and refreshes the page, the app must reload the same lesson they were viewing — not navigate away from it.

**Required behavior:**
- Use the URL (route parameters or query string) to encode the currently open lesson ID.
- On refresh, parse the URL and automatically open the corresponding lesson, restoring the full lesson view as it was before the refresh.

### 1.3 Full Responsive Design for Course Learning Page
Make the entire course learning page fully responsive for mobile devices and medium-sized screens (tablets).

**Requirements:**
- The video player, lesson sidebar, navigation controls, and all UI elements must adapt gracefully to screen widths from 320px up to 1024px.
- On mobile: collapse the sidebar into a toggleable drawer or bottom sheet; ensure the video player is full-width with proper aspect ratio (16:9).
- On tablets: implement a two-column layout where appropriate, or a collapsible panel.
- Ensure touch interactions (tap, swipe) work correctly on all interactive elements.
- Test and fix all overflow, clipping, and font-size issues on small screens.

### 1.4 Device Management System — Single Active Session Enforcement
Implement a robust device management system that enforces a **one active session per account** policy.

**Requirements:**
- Track active sessions server-side, storing device fingerprint, IP address, browser/OS info, and session token per login.
- When a student logs in from a new device or browser, automatically invalidate and log out all previously active sessions for that account.
- Only one concurrent login is permitted per account at any time — no exceptions.
- On the admin panel, display a "Device Management" section showing each student's active device details.
- Students should see their active session info in their profile/settings page.
- Session invalidation must be real-time (use WebSockets or server-sent events if necessary to force logout on the other device immediately).

---

## Edit 2 — Admin Panel: Student Management Enhancements

### 2.1 Manual Course Enrollment & Removal
In the admin panel, on the student's data & courses page, add the ability to:
- **Enroll a student in any course directly** without requiring the student to go through the purchase/payment flow.
- **Remove a student from any course** they are currently enrolled in.

Both actions must be available as clear buttons/controls within the student's profile page in the admin panel, with a confirmation dialog before executing.

### 2.2 Edit Student Account Credentials
Within the same student management panel, add the ability for the admin to update the following fields for any student:
- **Password** (with confirmation field)
- **Email address**
- **Student's phone number**
- **Parent/guardian phone number**

All changes must be saved immediately and reflected across the platform. Include appropriate validation (email format, phone number format, password strength).

### 2.3 Professional Shipment Tracking System
Implement a full shipment tracking system for book orders placed by students.

**Required tracking stages (in order):**
1. Order Placed / Under Review
2. Order Approved
3. Preparing for Shipment
4. Shipped / In Transit
5. Out for Delivery
6. Delivered

**Requirements:**
- Each stage must have a timestamp and optional admin notes.
- All stages must remain visible in the tracking timeline — completed stages must NOT disappear when the order progresses to a new stage.
- The tracking UI must display a professional visual timeline/stepper showing all stages, clearly highlighting the current stage and marking completed stages.
- Admins can manually advance the order to the next stage and add notes.
- Students can view their order's full tracking history and current status from their account.
- Include all relevant order details: book title, order date, estimated delivery, admin notes per stage.

---

## Edit 3 — Courses Page: Grade Filtering + Back Button Fix

### 3.1 Show Only Grade-Appropriate Courses
On the courses/learning page, display **only the courses that match the student's enrolled academic grade level**.

**Requirements:**
- Read the student's grade level from their profile.
- Filter the course listing to show only courses tagged with that grade level.
- Do not display courses intended for other grade levels.
- If a student's grade is not set, prompt them or the admin to set it before showing courses.

### 3.2 Fix "Back" Button Navigation on Course Preview Page
On the course preview/details page, there is a "Back" button at the top. It currently navigates incorrectly to the profile page.

**Required fix:**
- The "Back" button must navigate the user back to the **Courses / Learning page**, not the profile page.
- Use proper navigation history (`router.back()` or an explicit route link to the courses page) to ensure correct behavior in all scenarios.

---

## Edit 4 — Content Page: Professional Forum System

### 4.1 Student Question Forum
Build a professional forum/Q&A system on the content page with the following specifications:

**Functionality:**
- Students can submit a question (text) and optionally attach an image.
- Submitted questions are visible to all students in the forum feed.
- **Only admins can reply to questions** — students cannot reply to each other's posts.
- Admin replies are displayed beneath the relevant question.

**Performance & Scalability:**
- Implement **cursor-based or infinite scroll pagination** to handle large numbers of questions without degrading page performance. Do NOT use a simple "Load More" button as the only strategy — use virtualized list rendering (e.g., virtual scrolling) so that only visible items are rendered in the DOM.
- Use efficient database indexing on the questions collection (indexed by `createdAt`, `studentId`).
- Load questions in batches; render only the visible portion of the list in the DOM at any time.
- New questions submitted by the student should appear instantly at the top (optimistic UI update).

**UI Requirements:**
- Clean, professional card-based layout for each question.
- Show student name, question text, image (if any), timestamp, and admin reply (if answered).
- Distinguish clearly between answered and unanswered questions.
- Admin reply should be visually distinct (e.g., highlighted border, admin badge).

---

## Edit 5 — Exam Results, Study Progress, Admin Sidebar & Payments Page

### 5.1 Exam Results Page Layout Fix
On the exam score/results page, there are two sections: **Exam Details** and **Exam Review**.

**Required change:**
- Place **Exam Details** and **Exam Review** side by side in a two-column layout.
- **Exam Details panel must be sticky** — it should remain fixed on screen as the user scrolls through the Exam Review content, so both panels are always visible simultaneously.

### 5.2 Fix Learning Time Tracker on Study Progress Page
On the student's study progress page, the "Learning Time" metric is not functioning — it shows no data or zero.

**Required fix:**
- Implement accurate learning time tracking: record the time a student spends actively watching videos or interacting with course content.
- Store cumulative learning time per student in the database.
- Display the correct total learning time on the study progress page, formatted as hours and minutes (e.g., "4h 32m").

### 5.3 Fix Admin Sidebar Position on Dashboard Refresh
On the admin dashboard, when the page is refreshed, the sidebar shifts or moves upward incorrectly.

**Required fix:**
- Make the admin sidebar layout stable across page refreshes.
- Use a fixed or sticky positioning strategy that does not depend on JavaScript hydration timing.
- Ensure the sidebar maintains its correct position regardless of the page load state.

### 5.4 Payments Page — Enhanced Transaction Details & Compact Layout
On the admin payments page, improve the display of each transaction as follows:

**Add the following information to each payment record:**
- The course name the payment was made for.
- Payment method / reference number (if available).
- Student name and ID.

**UI improvements:**
- Make each payment record card **more compact** — reduce the height and padding of each card significantly.
- The goal is to display the **maximum number of transactions visible on screen at once** without scrolling, improving overview and control efficiency.
- Consider a dense table layout or compact card list instead of large expanded cards.

---

## Edit 6 — Student Progress Tracking, Library Orders, Notifications & Announcements

### 6.1 Fix Student Progress Tracking Page in Admin Panel
On the "Student Progress Monitoring" page in the admin panel, the following data is currently broken and shows incorrect zero values:

- Completed lessons → shows 0 (must show actual count)
- Average score → shows 0% (must show real calculated average)
- Exams taken → shows 0 (must show actual count)

**Required fixes:**
- Correctly query and calculate each metric from the database and display accurate values.
- Add **parent/guardian phone number** to the student information displayed on this page.

**Additional professional features to add to this page:**
- Last login date and time.
- Total learning time (hours and minutes).
- Lesson-by-lesson completion breakdown with completion date.
- List of all exams taken with individual scores and dates.
- Weekly activity chart (lessons completed / time spent per week).
- Attendance/engagement rate (percentage of course content accessed).
- Notes section where the admin can add private notes about the student.
- Quick action buttons: "Send Notification", "Edit Student", "Enroll in Course".

The goal is for the admin to have a comprehensive, professional 360° view of each student to enable proactive follow-up and intervention.

### 6.2 Library Order Tracking — Persistent Stage History
In the admin Library Management section, under the Orders tab:

**Required fix:**
- All shipment stages must remain permanently visible in the order's tracking history — stages must NOT disappear or be replaced when the order advances to the next stage.
- Display a complete, professional timeline/stepper of all stages (past and current) for every order, as described in Edit 2.3 above.

### 6.3 In-Platform Notifications & Announcements System
Implement a full notifications and announcements system within the platform.

**Admin capabilities (Notifications Management Page):**
- Create a notification/announcement with a title, message body, and optional image.
- Target options:
  - Send to a **specific student** (select by name/ID).
  - Send to **all students**.
- Display mode options (selectable per notification):
  - Appear in the student's **notification bell/inbox** only.
  - Appear as a **pop-up modal** when the student first opens the platform.
  - Both simultaneously.
- Frequency control:
  - Show **every time** the student logs in, until dismissed.
  - Show **only once** (first login after the notification is created).
- Ability to deactivate or delete a notification from the admin panel.

**Student experience:**
- Notification bell icon in the header showing unread count badge.
- Clicking the bell opens an inbox/dropdown listing all received notifications.
- Pop-up notifications appear as a modal on login (if configured) with a dismiss/close button.
- Notifications are marked as read when viewed.

---

## Edit 7 — Reports & Analytics, Maintenance Mode & Student Approval Bug Fixes

### 7.1 Comprehensive Reports & Analytics Page (Admin Panel)
Rebuild the Reports & Analytics page in the admin panel to be a fully detailed, data-rich dashboard covering all platform activity.

**Required report sections:**

**Financial Reports:**
- Total revenue (all time, monthly, weekly, daily).
- Revenue breakdown by course.
- Revenue from book/library sales separately.
- Revenue trend chart (line/bar graph over time).
- List of all transactions with full details (student, course/book, amount, date, payment method).

**Enrollment & Course Reports:**
- Total enrolled students per course.
- New enrollments over time (chart).
- Course completion rates.
- Most popular courses.

**Student Activity Reports:**
- Daily/weekly active students count.
- Average learning time per student.
- Exam performance statistics (average scores, pass/fail rates per course).

**Book & Library Reports:**
- Total book orders placed.
- Revenue from book sales.
- Most ordered books.
- Orders by status (pending, shipped, delivered).

**Admin Activity Reports:**
- List of active admins with their last activity timestamp.
- Actions log per admin (logins, changes made, notifications sent, etc.).

All charts must be interactive (hover tooltips, filterable by date range). Include export functionality (CSV / PDF) for all report sections.

### 7.2 Fix Maintenance Mode — Apply to All Non-Admin Visitors
In the admin Settings page, when Maintenance Mode is enabled, the maintenance page is currently not shown to visitors.

**Required fix:**
- When Maintenance Mode is toggled ON, all visitors who are not logged in as admin must be redirected to (or shown) the maintenance page immediately.
- Admin users must still be able to access the platform normally while maintenance mode is active.
- Implement this as middleware on the server/routing layer so it cannot be bypassed by the client.

### 7.3 Fix Student Auto-Approval Bug
Students are currently being approved and granted access without waiting for manual admin approval, even when the "Auto-Approve Students" setting is turned OFF in the admin settings.

**Required fix:**
- Enforce the auto-approval setting strictly: when it is OFF, every new student registration must be held in a "Pending Approval" state.
- Students in "Pending" state must NOT be able to access any platform content.
- Admin must explicitly approve or reject each pending student.
- Audit the registration flow, middleware, and any background jobs to find and remove all code paths that bypass this setting.

---

## Edit 8 — Admin Role & Permissions Management System

### 8.1 Separate Admin & Student Account Systems
Ensure that admin accounts and student accounts are completely separate:
- Admins can only be created from within the admin panel (no public registration for admin accounts).
- An admin account cannot be used to log in to the student-facing side of the platform, and vice versa.
- Implement separate authentication routes and session types for admins and students.

### 8.2 Granular Admin Roles & Permissions System
Implement a full role-based access control (RBAC) system for admins.

**Admin Management Page:**
- Accessible only by the Super Admin.
- Ability to create new admin accounts from this page.
- When creating or editing an admin, the Super Admin can assign a role and/or configure granular permissions.

**Permissions System:**
- Define a comprehensive list of permissions, each mapped to a specific page or action in the admin panel. Examples:
  - View/manage student accounts
  - View/manage payments & approve transactions
  - View/manage courses & content
  - Manage library & book orders
  - View reports & analytics
  - Send notifications & announcements
  - Manage settings
  - View support center / tickets
  - Manage admin accounts (Super Admin only)

- When creating/editing an admin, present a **permissions checklist** — the Super Admin can select one or more permissions to grant.
- Admins only see and can access the pages/features they have been explicitly granted permission for.
- Navigation menu items must dynamically show/hide based on the logged-in admin's permissions.

**Predefined Role Templates (optional shortcuts):**
- Support Admin: support center access only.
- Finance Admin: payments, transactions, library orders.
- Content Admin: courses, lessons, content management.
- Super Admin: full access to everything.

Roles are templates that pre-fill the permissions checklist, but the Super Admin can still customize individual permissions freely.
