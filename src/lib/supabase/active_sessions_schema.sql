-- =====================================================
-- active_sessions table — One Active Session Per User
-- Run this in your Supabase SQL editor
-- =====================================================

CREATE TABLE IF NOT EXISTS user_active_sessions (
    user_id        UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    session_token  TEXT NOT NULL,                                  -- The currently valid token
    created_at     TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at     TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- Index for fast token lookups
CREATE INDEX IF NOT EXISTS idx_user_active_sessions_token
    ON user_active_sessions(session_token);

-- Automatically bump updated_at on change
CREATE OR REPLACE FUNCTION update_active_sessions_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_active_sessions_updated_at ON user_active_sessions;
CREATE TRIGGER trg_active_sessions_updated_at
    BEFORE UPDATE ON user_active_sessions
    FOR EACH ROW EXECUTE FUNCTION update_active_sessions_timestamp();

-- Enable Row Level Security
ALTER TABLE user_active_sessions ENABLE ROW LEVEL SECURITY;

-- Users can only read/update their own row (needed for client-side check)
CREATE POLICY "users_select_own_session"
    ON user_active_sessions FOR SELECT
    USING (auth.uid() = user_id);

-- Only service role can INSERT / UPDATE / DELETE (login route uses service role)
-- (No INSERT / UPDATE / DELETE policies for regular users intentionally)

-- ── Optional: clean up the old user_devices table if you no longer need it ──
-- DROP TABLE IF EXISTS user_devices CASCADE;
