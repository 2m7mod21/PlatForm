-- SQL script to Setup/Fix the entire Support System
-- Tables: support_tickets, support_messages, support_faqs, support_settings
-- Enums, RLS, and Realtime are also configured.

-- 1. Create Enums
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ticket_status') THEN
        CREATE TYPE ticket_status AS ENUM ('open', 'in_progress', 'resolved', 'closed');
    END IF;
END $$;

-- 2. Support Tickets Table
CREATE TABLE IF NOT EXISTS public.support_tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    subject TEXT,
    status ticket_status DEFAULT 'open',
    priority TEXT DEFAULT 'normal',
    assigned_to UUID REFERENCES profiles(id) ON DELETE SET NULL,
    last_message_at TIMESTAMPTZ DEFAULT now(),
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Support Messages Table
CREATE TABLE IF NOT EXISTS public.support_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_id UUID NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    sender_role TEXT NOT NULL, -- 'student', 'admin', 'teacher'
    message TEXT NOT NULL,
    message_type TEXT DEFAULT 'text', -- 'text', 'voice'
    attachments JSONB, -- Array of {url, name, type}
    is_read BOOLEAN DEFAULT false,
    sent_at TIMESTAMPTZ DEFAULT now(),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Support FAQs Table
CREATE TABLE IF NOT EXISTS public.support_faqs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    is_active BOOLEAN DEFAULT true,
    display_order INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- 5. Support Settings Table
CREATE TABLE IF NOT EXISTS public.support_settings (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- 6. Enable RLS
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_settings ENABLE ROW LEVEL SECURITY;

-- 7. RLS Policies

-- support_tickets
DROP POLICY IF EXISTS "Students can view own tickets" ON support_tickets;
CREATE POLICY "Students can view own tickets" ON support_tickets FOR SELECT USING (auth.uid() = student_id);

DROP POLICY IF EXISTS "Students can create own tickets" ON support_tickets;
CREATE POLICY "Students can create own tickets" ON support_tickets FOR INSERT WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Students can update own tickets" ON support_tickets;
DROP POLICY IF EXISTS "Students can delete own tickets" ON support_tickets;
CREATE POLICY "Students can delete own tickets" ON support_tickets FOR DELETE USING (auth.uid() = student_id);

DROP POLICY IF EXISTS "Admins can view all tickets" ON support_tickets;
CREATE POLICY "Admins can view all tickets" ON support_tickets FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'super_admin'))
);

-- support_messages
DROP POLICY IF EXISTS "Users can view messages for their tickets" ON support_messages;
CREATE POLICY "Users can view messages for their tickets" ON support_messages FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM support_tickets
        WHERE support_tickets.id = support_messages.ticket_id
        AND (support_tickets.student_id = auth.uid() OR 
            EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'super_admin')))
    )
);

DROP POLICY IF EXISTS "Users can insert messages to their tickets" ON support_messages;
CREATE POLICY "Users can insert messages to their tickets" ON support_messages FOR INSERT WITH CHECK (
    EXISTS (
        SELECT 1 FROM support_tickets
        WHERE support_tickets.id = support_messages.ticket_id
        AND (support_tickets.student_id = auth.uid() OR 
            EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'super_admin')))
    )
);

-- support_faqs
DROP POLICY IF EXISTS "Anyone can view active FAQs" ON support_faqs;
CREATE POLICY "Anyone can view active FAQs" ON support_faqs FOR SELECT USING (is_active = true);

DROP POLICY IF EXISTS "Admins can manage FAQs" ON support_faqs;
CREATE POLICY "Admins can manage FAQs" ON support_faqs FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'super_admin'))
);

-- support_settings
DROP POLICY IF EXISTS "Anyone can view settings" ON support_settings;
CREATE POLICY "Anyone can view settings" ON support_settings FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admins can manage settings" ON support_settings;
CREATE POLICY "Admins can manage settings" ON support_settings FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'super_admin'))
);

-- 8. Enable Realtime
DO $$
DECLARE
    tab RECORD;
BEGIN
    FOR tab IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename IN ('support_tickets', 'support_messages', 'support_faqs')) LOOP
        IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = tab.tablename) THEN
            EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE %I', tab.tablename);
        END IF;
    END LOOP;
END $$;

-- 9. Updated At Trigger
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

DROP TRIGGER IF EXISTS update_support_tickets_updated_at ON support_tickets;
CREATE TRIGGER update_support_tickets_updated_at BEFORE UPDATE ON support_tickets FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

DROP TRIGGER IF EXISTS update_support_messages_updated_at ON support_messages;
CREATE TRIGGER update_support_messages_updated_at BEFORE UPDATE ON support_messages FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

DROP TRIGGER IF EXISTS update_support_faqs_updated_at ON support_faqs;
CREATE TRIGGER update_support_faqs_updated_at BEFORE UPDATE ON support_faqs FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

DROP TRIGGER IF EXISTS update_support_settings_updated_at ON support_settings;
CREATE TRIGGER update_support_settings_updated_at BEFORE UPDATE ON support_settings FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

-- 10. Default Data
INSERT INTO public.support_settings (key, value) VALUES ('maintenance_mode', 'false'::jsonb) ON CONFLICT (key) DO NOTHING;

-- 11. Storage Bucket for Support
-- Note: Must be created in dashboard if this fails in some environments
INSERT INTO storage.buckets (id, name, public) VALUES ('support_attachments', 'support_attachments', true) ON CONFLICT (id) DO NOTHING;
