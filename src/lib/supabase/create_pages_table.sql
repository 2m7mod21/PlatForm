-- Create platform_pages table
CREATE TABLE IF NOT EXISTS platform_pages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    slug TEXT UNIQUE NOT NULL, -- 'privacy', 'about'
    title_ar TEXT NOT NULL,
    title_en TEXT NOT NULL,
    content_ar TEXT NOT NULL,
    content_en TEXT NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS
ALTER TABLE platform_pages ENABLE ROW LEVEL SECURITY;

-- Create policy for public read access
CREATE POLICY "Allow public read access to platform pages"
ON platform_pages FOR SELECT
USING (true);

-- Create policy for admin write access
CREATE POLICY "Allow admin full access to platform pages"
ON platform_pages FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND role = 'admin'
  )
);

-- Insert initial data
INSERT INTO platform_pages (slug, title_ar, title_en, content_ar, content_en)
VALUES 
(
    'privacy', 
    'سياسة الخصوصية', 
    'Privacy Policy', 
    'هذه هي سياسة الخصوصية للمنصة...', 
    'This is the privacy policy for the platform...'
),
(
    'about', 
    'عن المنصة', 
    'About Us', 
    'نحن منصة تعليمية تهدف إلى...', 
    'We are an educational platform aiming to...'
)
ON CONFLICT (slug) DO NOTHING;
