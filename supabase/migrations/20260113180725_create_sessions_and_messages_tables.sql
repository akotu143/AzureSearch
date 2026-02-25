/*
  # Create Sessions and Messages Tables

  1. New Tables
    - `sessions`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references profiles)
      - `topic` (text)
      - `depth_level` (text: basic, intermediate, advanced)
      - `duration_minutes` (integer)
      - `started_at` (timestamptz)
      - `ended_at` (timestamptz, nullable)
      - `send_to_manager` (boolean, default true)
      - `summary_sent` (boolean, default false)
      - `configuration_json` (jsonb)
      - `created_at` (timestamptz)
    
    - `messages`
      - `id` (uuid, primary key)
      - `session_id` (uuid, references sessions)
      - `role` (text: user or assistant)
      - `content_text` (text)
      - `audio_url` (text, nullable)
      - `created_at` (timestamptz)
    
    - `session_summaries`
      - `id` (uuid, primary key)
      - `session_id` (uuid, references sessions)
      - `summary_text` (text)
      - `key_topics` (text array)
      - `questions_count` (integer)
      - `generated_at` (timestamptz)

  2. Security
    - Enable RLS on all tables
    - Users can only access their own sessions and messages
    - Managers can view their team members' sessions
*/

-- Create sessions table
CREATE TABLE IF NOT EXISTS sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  topic text NOT NULL,
  depth_level text NOT NULL CHECK (depth_level IN ('basic', 'intermediate', 'advanced')),
  duration_minutes integer NOT NULL,
  started_at timestamptz DEFAULT now(),
  ended_at timestamptz,
  send_to_manager boolean DEFAULT true,
  summary_sent boolean DEFAULT false,
  configuration_json jsonb,
  created_at timestamptz DEFAULT now()
);

-- Create messages table
CREATE TABLE IF NOT EXISTS messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid REFERENCES sessions(id) ON DELETE CASCADE NOT NULL,
  role text NOT NULL CHECK (role IN ('user', 'assistant')),
  content_text text NOT NULL,
  audio_url text,
  created_at timestamptz DEFAULT now()
);

-- Create session summaries table
CREATE TABLE IF NOT EXISTS session_summaries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid REFERENCES sessions(id) ON DELETE CASCADE NOT NULL UNIQUE,
  summary_text text NOT NULL,
  key_topics text[],
  questions_count integer DEFAULT 0,
  generated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE session_summaries ENABLE ROW LEVEL SECURITY;

-- Sessions policies
CREATE POLICY "Users can view own sessions"
  ON sessions FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can create own sessions"
  ON sessions FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own sessions"
  ON sessions FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Managers can view team sessions"
  ON sessions FOR SELECT
  TO authenticated
  USING (
    user_id IN (
      SELECT id FROM profiles 
      WHERE reporting_manager_email = (SELECT email FROM profiles WHERE id = auth.uid())
    )
  );

-- Messages policies
CREATE POLICY "Users can view own messages"
  ON messages FOR SELECT
  TO authenticated
  USING (
    session_id IN (SELECT id FROM sessions WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can create messages in own sessions"
  ON messages FOR INSERT
  TO authenticated
  WITH CHECK (
    session_id IN (SELECT id FROM sessions WHERE user_id = auth.uid())
  );

CREATE POLICY "Managers can view team messages"
  ON messages FOR SELECT
  TO authenticated
  USING (
    session_id IN (
      SELECT s.id FROM sessions s
      INNER JOIN profiles p ON s.user_id = p.id
      WHERE p.reporting_manager_email = (SELECT email FROM profiles WHERE id = auth.uid())
    )
  );

-- Session summaries policies
CREATE POLICY "Users can view own summaries"
  ON session_summaries FOR SELECT
  TO authenticated
  USING (
    session_id IN (SELECT id FROM sessions WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can create summaries for own sessions"
  ON session_summaries FOR INSERT
  TO authenticated
  WITH CHECK (
    session_id IN (SELECT id FROM sessions WHERE user_id = auth.uid())
  );

CREATE POLICY "Managers can view team summaries"
  ON session_summaries FOR SELECT
  TO authenticated
  USING (
    session_id IN (
      SELECT s.id FROM sessions s
      INNER JOIN profiles p ON s.user_id = p.id
      WHERE p.reporting_manager_email = (SELECT email FROM profiles WHERE id = auth.uid())
    )
  );

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_started_at ON sessions(started_at);
CREATE INDEX IF NOT EXISTS idx_messages_session_id ON messages(session_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at);
CREATE INDEX IF NOT EXISTS idx_session_summaries_session_id ON session_summaries(session_id);