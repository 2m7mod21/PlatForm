-- ==========================================
-- WALLET AND COUPON SYSTEM FOR SUPABASE
-- ==========================================

-- 1. Extend Profiles Table for Wallet Balance
-- This adds a wallet_balance and points to each student.
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS wallet_balance NUMERIC(12,2) DEFAULT 0.00,
ADD COLUMN IF NOT EXISTS points INTEGER DEFAULT 0;

-- 2. Create Wallet Transactions Table
-- Tracks every penny in and out of the student's wallet.
CREATE TABLE IF NOT EXISTS public.wallet_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    amount NUMERIC(12,2) NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('deposit', 'withdrawal', 'purchase', 'refund', 'coupon_redeem')),
    description TEXT,
    reference_id TEXT, -- e.g., Payment Gateway ID or Coupon ID
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;

-- 3. RLS Policies for Transactions
-- Only the owner can see their history; Admins can see everyone's.
CREATE POLICY "Users can view their own transactions" 
ON public.wallet_transactions FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Admins can manage all transactions" 
ON public.wallet_transactions FOR ALL 
USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'super_admin'))
);

-- 4. Create Coupons Table
-- Supports wallet top-ups, course discounts, or full access.
CREATE TABLE IF NOT EXISTS public.coupons (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code TEXT UNIQUE NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('wallet_topup', 'course_discount', 'full_access')),
    value NUMERIC(12,2) DEFAULT 0.00, -- Amount to add or percentage discount
    max_uses INTEGER DEFAULT 1,
    used_count INTEGER DEFAULT 0,
    course_id UUID REFERENCES public.courses(id) ON DELETE SET NULL, -- Only if type is course_discount
    expires_at TIMESTAMP WITH TIME ZONE,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS for Coupons
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;

-- 5. RLS Policies for Coupons
-- Students can see active/valid coupons; Admins manage them.
CREATE POLICY "Anyone can view active coupons" 
ON public.coupons FOR SELECT 
USING (is_active = true AND (expires_at IS NULL OR expires_at > now()));

CREATE POLICY "Admins can manage coupons" 
ON public.coupons FOR ALL 
USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'super_admin'))
);

-- 6. STORED FUNCTION: Add Money to Wallet (Safety First)
-- Use this function to add money to any student. It updates balance AND logs the transaction.
CREATE OR REPLACE FUNCTION public.add_money_to_wallet(
    p_user_id UUID,
    p_amount NUMERIC,
    p_type TEXT DEFAULT 'deposit',
    p_description TEXT DEFAULT 'Manual deposit by admin'
) RETURNS VOID AS $$
BEGIN
    -- 1. Update Profile Balance
    UPDATE public.profiles 
    SET wallet_balance = wallet_balance + p_amount
    WHERE id = p_user_id;

    -- 2. Log the Transaction in detail
    INSERT INTO public.wallet_transactions (user_id, amount, type, description)
    VALUES (p_user_id, p_amount, p_type, p_description);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 7. STORED FUNCTION: Redeem Coupon (Wallet Topup)
-- A powerful function to handle coupon redemption securely.
CREATE OR REPLACE FUNCTION public.redeem_topup_coupon(
    p_user_id UUID,
    p_coupon_code TEXT
) RETURNS JSONB AS $$
DECLARE
    v_coupon RECORD;
BEGIN
    -- 1. Find and Lock Coupon for safety
    SELECT * INTO v_coupon 
    FROM public.coupons 
    WHERE code = p_coupon_code 
    AND is_active = true 
    AND (expires_at IS NULL OR expires_at > now())
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'message', 'الكود غير صحيح أو منتهي الصلاحية');
    END IF;

    -- 2. Check Usage Limit
    IF v_coupon.used_count >= v_coupon.max_uses THEN
        RETURN jsonb_build_object('success', false, 'message', 'تم استخدام هذا الكود لأقصى عدد مسموح به');
    END IF;

    -- 3. Check Coupon Type (Only wallet topups handled here)
    IF v_coupon.type != 'wallet_topup' THEN
        RETURN jsonb_build_object('success', false, 'message', 'هذا الكود ليس لشحن المحفظة');
    END IF;

    -- 4. APPLY MONEY TO WALLET
    PERFORM public.add_money_to_wallet(p_user_id, v_coupon.value, 'coupon_redeem', 'Coupon redemption: ' || p_coupon_code);
    
    -- 5. Mark as Used
    UPDATE public.coupons 
    SET used_count = used_count + 1 
    WHERE id = v_coupon.id;

    RETURN jsonb_build_object('success', true, 'message', 'تم شحن المحفظة بنجاح بمبلغ ' || v_coupon.value || ' جنيه');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
