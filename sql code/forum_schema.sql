-- Forum System Schema

-- Create categories table
CREATE TABLE forum_categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    description TEXT,
    icon TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create tags table
CREATE TABLE forum_tags (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create questions table
CREATE TABLE forum_questions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    category_id UUID REFERENCES forum_categories(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    status TEXT DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'deleted')),
    is_pinned BOOLEAN DEFAULT FALSE,
    views INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create question_tags link table
CREATE TABLE forum_question_tags (
    question_id UUID REFERENCES forum_questions(id) ON DELETE CASCADE,
    tag_id UUID REFERENCES forum_tags(id) ON DELETE CASCADE,
    PRIMARY KEY (question_id, tag_id)
);

-- Create answers table
CREATE TABLE forum_answers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    question_id UUID REFERENCES forum_questions(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    is_accepted BOOLEAN DEFAULT FALSE,
    is_ai_generated BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create votes table
CREATE TABLE forum_votes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    question_id UUID REFERENCES forum_questions(id) ON DELETE CASCADE,
    answer_id UUID REFERENCES forum_answers(id) ON DELETE CASCADE,
    vote_type INTEGER CHECK (vote_type IN (-1, 1)),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, question_id), -- Only one vote per question per user
    UNIQUE(user_id, answer_id),   -- Only one vote per answer per user
    CHECK (
        (question_id IS NOT NULL AND answer_id IS NULL) OR 
        (question_id IS NULL AND answer_id IS NOT NULL)
    )
);

-- Create forum settings table
CREATE TABLE forum_settings (
    key TEXT PRIMARY KEY,
    value JSONB DEFAULT 'null'
);

-- Insert default settings
INSERT INTO forum_settings (key, value) VALUES ('ai_answer_enabled', 'true');

-- RLS Policies
-- Enable RLS
ALTER TABLE forum_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE forum_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE forum_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE forum_question_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE forum_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE forum_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE forum_settings ENABLE ROW LEVEL SECURITY;

-- Categories & Tags: Read access for everyone
CREATE POLICY "Everyone can view categories" ON forum_categories FOR SELECT USING (true);
CREATE POLICY "Everyone can view tags" ON forum_tags FOR SELECT USING (true);

-- Questions: Read access for everyone, insert/update for own questions
CREATE POLICY "Everyone can view questions" ON forum_questions FOR SELECT USING (status = 'approved');
CREATE POLICY "Users can create questions" ON forum_questions FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own questions" ON forum_questions FOR UPDATE USING (auth.uid() = user_id);

-- Answers: Read access for everyone, insert/update for own answers
CREATE POLICY "Everyone can view answers" ON forum_answers FOR SELECT USING (true);
CREATE POLICY "Users can create answers" ON forum_answers FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own answers" ON forum_answers FOR UPDATE USING (auth.uid() = user_id);

-- Question Tags: Read access for everyone
CREATE POLICY "Everyone can view question tags" ON forum_question_tags FOR SELECT USING (true);

-- Votes: Read access for everyone, insert/update for own votes
CREATE POLICY "Everyone can view votes" ON forum_votes FOR SELECT USING (true);
CREATE POLICY "Users can vote" ON forum_votes FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own vote" ON forum_votes FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can remove own vote" ON forum_votes FOR DELETE USING (auth.uid() = user_id);

-- Admins: Full access (This assumes an 'admins' check exists, I'll need to check how roles are handled)
-- For now, let's look at how roles are handled in existing code to create the admin policy.
