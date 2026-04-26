-- SQL script to setup Coupons and Wallet System

-- 1. Ensure Profiles table has proper currency tracking
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS wallet_balance DECIMAL(12,2) DEFAULT 0.00,
ADD COLUMN IF NOT EXISTS points INTEGER DEFAULT 0;

-- 2. Create Coupons Table
CREATE TABLE IF NOT EXISTS coupons (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code TEXT UNIQUE NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('discount', 'fixed_amount', 'full_access')),
    value DECIMAL(12,2) DEFAULT 0.00, -- Represents % or EGP amount
    max_uses INTEGER DEFAULT 100,
    used_count INTEGER DEFAULT 0,
    course_id UUID REFERENCES courses(id) ON DELETE SET NULL,
    expires_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 3. Create Wallet Transactions Table (Optional but Recommended)
CREATE TABLE IF NOT EXISTS wallet_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    amount DECIMAL(12,2) NOT NULL,
    type TEXT CHECK (type IN ('deposit', 'withdrawal', 'purchase', 'refund')),
    description TEXT,
    reference_id TEXT, -- e.g. Payment ID
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- Index for coupon lookup
CREATE INDEX IF NOT EXISTS idx_coupons_code ON coupons(code);
