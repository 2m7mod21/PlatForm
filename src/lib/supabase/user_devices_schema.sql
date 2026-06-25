-- =====================================================
-- user_devices table — Connected Devices System
-- Run this in your Supabase SQL editor
-- =====================================================

-- Create user_devices table (skip if already exists)
CREATE TABLE IF NOT EXISTS user_devices (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    device_id   TEXT NOT NULL,
    device_name TEXT,
    last_seen   TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    created_at  TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,

    -- Prevent duplicate device entries per user
    CONSTRAINT user_devices_user_device_unique UNIQUE (user_id, device_id)
);

-- Index for fast lookup by user
CREATE INDEX IF NOT EXISTS idx_user_devices_user_id ON user_devices(user_id);
CREATE INDEX IF NOT EXISTS idx_user_devices_last_seen ON user_devices(last_seen DESC);

-- Enable Row Level Security
ALTER TABLE user_devices ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- 1. Students can view their own devices
CREATE POLICY "users_select_own_devices"
    ON user_devices FOR SELECT
    USING (auth.uid() = user_id);

-- 2. Students can register (insert) a new device
CREATE POLICY "users_insert_own_devices"
    ON user_devices FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- 3. Students can update their own devices (heartbeat / last_seen)
CREATE POLICY "users_update_own_devices"
    ON user_devices FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- 4. Students can delete (remove) their own devices
CREATE POLICY "users_delete_own_devices"
    ON user_devices FOR DELETE
    USING (auth.uid() = user_id);

-- 5. Admins can view all devices
CREATE POLICY "admins_select_all_devices"
    ON user_devices FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'admin'
        )
    );

-- =====================================================
-- Optional: function to enforce max 2 devices per user
-- =====================================================
-- CREATE OR REPLACE FUNCTION enforce_device_limit()
-- RETURNS TRIGGER AS $$
-- BEGIN
--   IF (SELECT COUNT(*) FROM user_devices WHERE user_id = NEW.user_id) >= 2 THEN
--     RAISE EXCEPTION 'Device limit reached. You can only connect from 2 devices.';
--   END IF;
--   RETURN NEW;
-- END;
-- $$ LANGUAGE plpgsql SECURITY DEFINER;
--
-- CREATE TRIGGER check_device_limit
--   BEFORE INSERT ON user_devices
--   FOR EACH ROW EXECUTE FUNCTION enforce_device_limit();
