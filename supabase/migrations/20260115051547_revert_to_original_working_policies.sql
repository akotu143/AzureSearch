/*
  # Revert to Original Working Policies

  ## Problem
  Multiple security fix migrations introduced:
  1. Overlapping duplicate policies
  2. Queries to auth.users table causing permission denied errors
  3. Complex get_current_user_email() function that wasn't needed

  ## Solution
  Revert to the original simple pattern that was working:
  - Use inline subqueries: (SELECT email FROM profiles WHERE id = auth.uid())
  - Remove all duplicate policies
  - Remove get_current_user_email() function
  - Remove all queries to auth.users table

  ## Changes
  1. Drop get_current_user_email() function
  2. Drop all duplicate and problematic policies
  3. Recreate clean policies using the original working pattern
*/

-- Drop the problematic function
DROP FUNCTION IF EXISTS get_current_user_email() CASCADE;

-- ============================================================================
-- PROFILES TABLE - Clean up and recreate policies
-- ============================================================================

-- Drop all existing policies
DROP POLICY IF EXISTS "Users can read own profile" ON profiles;
DROP POLICY IF EXISTS "Users can view profiles" ON profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
DROP POLICY IF EXISTS "Managers can view their team members" ON profiles;

-- Recreate with original working pattern
CREATE POLICY "Users can read own profile"
  ON profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Managers can view their team members"
  ON profiles FOR SELECT
  TO authenticated
  USING (reporting_manager_email = (SELECT email FROM profiles WHERE id = auth.uid()));

-- ============================================================================
-- MANAGER_VERIFICATIONS TABLE - Clean up and recreate policies
-- ============================================================================

-- Drop all existing policies
DROP POLICY IF EXISTS "Users can view own verifications" ON manager_verifications;
DROP POLICY IF EXISTS "Users can view verifications" ON manager_verifications;
DROP POLICY IF EXISTS "Users can insert own verification request" ON manager_verifications;
DROP POLICY IF EXISTS "Managers can view verifications for their email" ON manager_verifications;
DROP POLICY IF EXISTS "Managers can update verifications for their email" ON manager_verifications;

-- Recreate with original working pattern
CREATE POLICY "Users can view own verifications"
  ON manager_verifications FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert own verification request"
  ON manager_verifications FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Managers can view verifications for their email"
  ON manager_verifications FOR SELECT
  TO authenticated
  USING (manager_email = (SELECT email FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Managers can update verifications for their email"
  ON manager_verifications FOR UPDATE
  TO authenticated
  USING (manager_email = (SELECT email FROM profiles WHERE id = auth.uid()))
  WITH CHECK (manager_email = (SELECT email FROM profiles WHERE id = auth.uid()));

-- ============================================================================
-- SESSIONS TABLE - Clean up and recreate policies
-- ============================================================================

-- Drop all existing policies
DROP POLICY IF EXISTS "Users can view own sessions" ON sessions;
DROP POLICY IF EXISTS "Users can view sessions" ON sessions;
DROP POLICY IF EXISTS "Users can create own sessions" ON sessions;
DROP POLICY IF EXISTS "Users can update own sessions" ON sessions;
DROP POLICY IF EXISTS "Managers can view team sessions" ON sessions;

-- Recreate with original working pattern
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
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = sessions.user_id
      AND profiles.reporting_manager_email = (SELECT email FROM profiles WHERE id = auth.uid())
    )
  );

-- ============================================================================
-- MESSAGES TABLE - Clean up and recreate policies
-- ============================================================================

-- Drop all existing policies
DROP POLICY IF EXISTS "Users can view own messages" ON messages;
DROP POLICY IF EXISTS "Users can view messages" ON messages;
DROP POLICY IF EXISTS "Users can create messages in own sessions" ON messages;
DROP POLICY IF EXISTS "Managers can view team messages" ON messages;

-- Recreate with original working pattern
CREATE POLICY "Users can view own messages"
  ON messages FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM sessions
      WHERE sessions.id = messages.session_id
      AND sessions.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can create messages in own sessions"
  ON messages FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM sessions
      WHERE sessions.id = messages.session_id
      AND sessions.user_id = auth.uid()
    )
  );

CREATE POLICY "Managers can view team messages"
  ON messages FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM sessions
      JOIN profiles ON profiles.id = sessions.user_id
      WHERE sessions.id = messages.session_id
      AND profiles.reporting_manager_email = (SELECT email FROM profiles WHERE id = auth.uid())
    )
  );

-- ============================================================================
-- SESSION_SUMMARIES TABLE - Clean up and recreate policies
-- ============================================================================

-- Drop all existing policies
DROP POLICY IF EXISTS "Users can view own summaries" ON session_summaries;
DROP POLICY IF EXISTS "Users can view summaries" ON session_summaries;
DROP POLICY IF EXISTS "Users can create summaries for own sessions" ON session_summaries;
DROP POLICY IF EXISTS "Managers can view team summaries" ON session_summaries;

-- Recreate with original working pattern
CREATE POLICY "Users can view own summaries"
  ON session_summaries FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM sessions
      WHERE sessions.id = session_summaries.session_id
      AND sessions.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can create summaries for own sessions"
  ON session_summaries FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM sessions
      WHERE sessions.id = session_summaries.session_id
      AND sessions.user_id = auth.uid()
    )
  );

CREATE POLICY "Managers can view team summaries"
  ON session_summaries FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM sessions
      JOIN profiles ON profiles.id = sessions.user_id
      WHERE sessions.id = session_summaries.session_id
      AND profiles.reporting_manager_email = (SELECT email FROM profiles WHERE id = auth.uid())
    )
  );

-- ============================================================================
-- NOTIFICATION_LOG TABLE - Clean up and recreate policies
-- ============================================================================

-- Drop all existing policies
DROP POLICY IF EXISTS "Users can view own notifications" ON notification_log;
DROP POLICY IF EXISTS "Users can view notifications" ON notification_log;
DROP POLICY IF EXISTS "Managers can view notifications sent to them" ON notification_log;
DROP POLICY IF EXISTS "Users can create notification logs" ON notification_log;

-- Recreate with original working pattern
CREATE POLICY "Users can view own notifications"
  ON notification_log FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Managers can view notifications sent to them"
  ON notification_log FOR SELECT
  TO authenticated
  USING (manager_email = (SELECT email FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can create notification logs"
  ON notification_log FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('admin', 'manager')
    )
  );