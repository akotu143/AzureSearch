/*
  # Create Content Management and Admin Tables

  1. New Tables
    - `content`
      - `id` (uuid, primary key)
      - `title` (text)
      - `file_url` (text)
      - `file_type` (text)
      - `category` (text)
      - `tags` (text array)
      - `uploaded_by` (uuid, references profiles)
      - `status` (text: active, archived)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
    
    - `content_chunks`
      - `id` (uuid, primary key)
      - `content_id` (uuid, references content)
      - `chunk_text` (text)
      - `chunk_index` (integer)
      - `token_count` (integer)
      - `created_at` (timestamptz)
    
    - `admin_settings`
      - `key` (text, primary key)
      - `value` (text)
      - `description` (text)
      - `updated_by` (uuid, references profiles)
      - `updated_at` (timestamptz)
    
    - `notification_log`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references profiles)
      - `manager_email` (text)
      - `session_id` (uuid, references sessions)
      - `sent_at` (timestamptz)
      - `status` (text: sent, failed, pending)
      - `error_message` (text, nullable)

  2. Security
    - Enable RLS on all tables
    - Only admins can manage content
    - Only admins can modify settings
*/

-- Create content table
CREATE TABLE IF NOT EXISTS content (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  file_url text NOT NULL,
  file_type text NOT NULL,
  category text NOT NULL,
  tags text[],
  uploaded_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  status text DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create content chunks table
CREATE TABLE IF NOT EXISTS content_chunks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content_id uuid REFERENCES content(id) ON DELETE CASCADE NOT NULL,
  chunk_text text NOT NULL,
  chunk_index integer NOT NULL,
  token_count integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

-- Create admin settings table
CREATE TABLE IF NOT EXISTS admin_settings (
  key text PRIMARY KEY,
  value text NOT NULL,
  description text,
  updated_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  updated_at timestamptz DEFAULT now()
);

-- Create notification log table
CREATE TABLE IF NOT EXISTS notification_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  manager_email text NOT NULL,
  session_id uuid REFERENCES sessions(id) ON DELETE CASCADE NOT NULL,
  sent_at timestamptz DEFAULT now(),
  status text DEFAULT 'pending' CHECK (status IN ('sent', 'failed', 'pending')),
  error_message text
);

-- Enable RLS
ALTER TABLE content ENABLE ROW LEVEL SECURITY;
ALTER TABLE content_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_log ENABLE ROW LEVEL SECURITY;

-- Content policies
CREATE POLICY "Anyone can view active content"
  ON content FOR SELECT
  TO authenticated
  USING (status = 'active');

CREATE POLICY "Admins can manage content"
  ON content FOR ALL
  TO authenticated
  USING ((SELECT role FROM profiles WHERE id = auth.uid()) = 'admin')
  WITH CHECK ((SELECT role FROM profiles WHERE id = auth.uid()) = 'admin');

-- Content chunks policies
CREATE POLICY "Anyone can view content chunks"
  ON content_chunks FOR SELECT
  TO authenticated
  USING (content_id IN (SELECT id FROM content WHERE status = 'active'));

CREATE POLICY "Admins can manage content chunks"
  ON content_chunks FOR ALL
  TO authenticated
  USING ((SELECT role FROM profiles WHERE id = auth.uid()) = 'admin')
  WITH CHECK ((SELECT role FROM profiles WHERE id = auth.uid()) = 'admin');

-- Admin settings policies
CREATE POLICY "Anyone can read settings"
  ON admin_settings FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins can manage settings"
  ON admin_settings FOR ALL
  TO authenticated
  USING ((SELECT role FROM profiles WHERE id = auth.uid()) = 'admin')
  WITH CHECK ((SELECT role FROM profiles WHERE id = auth.uid()) = 'admin');

-- Notification log policies
CREATE POLICY "Users can view own notification logs"
  ON notification_log FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Managers can view notifications sent to them"
  ON notification_log FOR SELECT
  TO authenticated
  USING (manager_email = (SELECT email FROM profiles WHERE id = auth.uid()));

CREATE POLICY "System can insert notification logs"
  ON notification_log FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_content_category ON content(category);
CREATE INDEX IF NOT EXISTS idx_content_status ON content(status);
CREATE INDEX IF NOT EXISTS idx_content_chunks_content_id ON content_chunks(content_id);
CREATE INDEX IF NOT EXISTS idx_notification_log_user_id ON notification_log(user_id);
CREATE INDEX IF NOT EXISTS idx_notification_log_manager_email ON notification_log(manager_email);
CREATE INDEX IF NOT EXISTS idx_notification_log_session_id ON notification_log(session_id);

-- Insert default admin settings
INSERT INTO admin_settings (key, value, description) VALUES
  ('enable_manager_notifications', 'true', 'Enable or disable manager notifications globally'),
  ('notification_frequency', 'immediate', 'Notification frequency: immediate, daily, weekly'),
  ('default_send_to_manager', 'true', 'Default value for send to manager checkbox')
ON CONFLICT (key) DO NOTHING;