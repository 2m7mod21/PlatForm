-- ======================================================
-- 1. Create Storage Buckets
-- ======================================================

-- Payment Proofs Bucket (For receipts/screenshots)
INSERT INTO storage.buckets (id, name, public) 
VALUES ('payment_proofs', 'payment_proofs', true) 
ON CONFLICT (id) DO NOTHING;

-- Set up RLS for Storage (Payment Proofs)
-- Allow students to upload their own payment proofs
CREATE POLICY "Users can upload payment proofs" 
ON storage.objects FOR INSERT 
WITH CHECK (bucket_id = 'payment_proofs' AND auth.role() = 'authenticated');

-- Allow everyone to view (Public bucket)
CREATE POLICY "Public can view payment proofs" 
ON storage.objects FOR SELECT 
USING (bucket_id = 'payment_proofs');


-- ======================================================
-- 2. Create Payments Table
-- ======================================================

CREATE TABLE IF NOT EXISTS public.payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    amount_egp NUMERIC(12,2) NOT NULL,
    method TEXT NOT NULL CHECK (method IN ('vodafone_cash', 'card', 'instapay', 'fawry')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed', 'rejected')),
    metadata JSONB DEFAULT '{}'::jsonb, -- Stores screenshot_url, sender_phone, type, etc.
    processed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS for Payments
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

-- Payments RLS Policies
CREATE POLICY "Users can view their own payments" 
ON public.payments FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own payment requests" 
ON public.payments FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can manage all payments" 
ON public.payments FOR ALL 
USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'super_admin'))
);

-- Index for performance
CREATE INDEX IF NOT EXISTS idx_payments_user_id ON public.payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON public.payments(status);

-- ======================================================
-- 3. Ensure Profiles has Wallet Balance
-- ======================================================
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS wallet_balance NUMERIC(12,2) DEFAULT 0.00;
