-- =============================================
-- PLATFORM UPDATES
-- Notifications + Announcements + Book Order Timeline + Forum Attachments
-- =============================================

-- Notifications table
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (
    type IN (
      'new_registration',
      'account_approved',
      'account_rejected',
      'payment_confirmed',
      'payment_failed',
      'certificate_issued',
      'support_reply',
      'announcement',
      'study_reminder',
      'streak_milestone'
    )
  ),
  title_ar TEXT NOT NULL,
  title_en TEXT,
  body_ar TEXT,
  action_url TEXT,
  is_read BOOLEAN NOT NULL DEFAULT false,
  read_at TIMESTAMPTZ,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own notifications" ON public.notifications;
CREATE POLICY "Users can view own notifications"
  ON public.notifications FOR SELECT
  USING (
    auth.uid() = user_id
    OR (
      user_id IS NULL
      AND type = 'announcement'
    )
  );

DROP POLICY IF EXISTS "Users can mark own notifications as read" ON public.notifications;
CREATE POLICY "Users can mark own notifications as read"
  ON public.notifications FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can manage notifications" ON public.notifications;
CREATE POLICY "Admins can manage notifications"
  ON public.notifications FOR ALL
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('admin', 'super_admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('admin', 'super_admin')
    )
  );

CREATE INDEX IF NOT EXISTS idx_notifications_user_created
  ON public.notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_type_created
  ON public.notifications(type, created_at DESC);

-- Book order timeline history
CREATE TABLE IF NOT EXISTS public.book_order_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.book_orders(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled')),
  note TEXT,
  changed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.book_order_status_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students can view own order history" ON public.book_order_status_history;
CREATE POLICY "Students can view own order history"
  ON public.book_order_status_history FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.book_orders
      WHERE book_orders.id = order_id
      AND book_orders.student_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Admins can manage order history" ON public.book_order_status_history;
CREATE POLICY "Admins can manage order history"
  ON public.book_order_status_history FOR ALL
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('admin', 'super_admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('admin', 'super_admin')
    )
  );

CREATE INDEX IF NOT EXISTS idx_book_order_status_history_order
  ON public.book_order_status_history(order_id, created_at DESC);

INSERT INTO public.book_order_status_history (order_id, status, created_at)
SELECT id, status, created_at
FROM public.book_orders
WHERE NOT EXISTS (
  SELECT 1
  FROM public.book_order_status_history history
  WHERE history.order_id = book_orders.id
);

-- Forum question optional attachment
ALTER TABLE public.forum_questions
ADD COLUMN IF NOT EXISTS image_url TEXT;

CREATE INDEX IF NOT EXISTS idx_forum_questions_created_status
  ON public.forum_questions(status, created_at DESC);

-- Restrict forum answers to admins only
DROP POLICY IF EXISTS "Users can create answers" ON public.forum_answers;
CREATE POLICY "Admins can create answers"
  ON public.forum_answers FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('admin', 'super_admin')
    )
  );

DROP POLICY IF EXISTS "Users can update own answers" ON public.forum_answers;
CREATE POLICY "Admins can update own answers"
  ON public.forum_answers FOR UPDATE
  USING (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('admin', 'super_admin')
    )
  );

-- updated_at automation for notifications
CREATE OR REPLACE FUNCTION public.update_notifications_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS notifications_updated_at ON public.notifications;
CREATE TRIGGER notifications_updated_at
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW
  EXECUTE FUNCTION public.update_notifications_updated_at();
