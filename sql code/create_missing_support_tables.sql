-- Create support_faqs table
CREATE TABLE IF NOT EXISTS public.support_faqs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    is_active BOOLEAN DEFAULT true,
    display_order INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create support_settings table
CREATE TABLE IF NOT EXISTS public.support_settings (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.support_faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_settings ENABLE ROW LEVEL SECURITY;

-- RLS Policies for support_faqs
DROP POLICY IF EXISTS "Anyone can view active FAQs" ON public.support_faqs;
CREATE POLICY "Anyone can view active FAQs" ON public.support_faqs
    FOR SELECT USING (is_active = true);

DROP POLICY IF EXISTS "Admins can manage FAQs" ON public.support_faqs;
CREATE POLICY "Admins can manage FAQs" ON public.support_faqs
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.profiles 
            WHERE profiles.id = auth.uid() 
            AND profiles.role IN ('admin', 'super_admin')
        )
    );

-- RLS Policies for support_settings
DROP POLICY IF EXISTS "Anyone can view support settings" ON public.support_settings;
CREATE POLICY "Anyone can view support settings" ON public.support_settings
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admins can manage support settings" ON public.support_settings;
CREATE POLICY "Admins can manage support settings" ON public.support_settings
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.profiles 
            WHERE profiles.id = auth.uid() 
            AND profiles.role IN ('admin', 'super_admin')
        )
    );

-- Insert default maintenance_mode setting if not exists
INSERT INTO public.support_settings (key, value)
VALUES ('maintenance_mode', 'false'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- Trigger for updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

DROP TRIGGER IF EXISTS update_support_faqs_updated_at ON public.support_faqs;
CREATE TRIGGER update_support_faqs_updated_at
    BEFORE UPDATE ON public.support_faqs
    FOR EACH ROW
    EXECUTE PROCEDURE update_updated_at_column();

DROP TRIGGER IF EXISTS update_support_settings_updated_at ON public.support_settings;
CREATE TRIGGER update_support_settings_updated_at
    BEFORE UPDATE ON public.support_settings
    FOR EACH ROW
    EXECUTE PROCEDURE update_updated_at_column();
