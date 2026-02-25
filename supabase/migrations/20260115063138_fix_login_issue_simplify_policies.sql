/*
  # Fix Login Issue - Simplify RLS Policies

  ## Problem
  Users cannot log in because RLS policies are too complex or querying restricted tables.
  After authentication, the app tries to fetch the user profile but RLS policies block it.

  ## Solution
  Simplify all RLS policies to use only basic auth.uid() checks and avoid complex subqueries.
  Ensure that after login, users can immediately read their own profile data.

  ## Changes
  1. Simplify all policies to use direct auth.uid() comparisons
  2. Remove any references to auth.users table in policies
  3. Use profiles table for email lookups instead of auth.users
  4. Ensure basic user operations work immediately after login
*/

-- ============================================================================
-- PROFILES TABLE - Ultra-simple policies
-- ============================================================================

DROP POLICY IF EXISTS "Users can read own profile" ON profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
DROP POLICY IF EXISTS "Managers can view their team members" ON profiles;

-- Allow users to read their own profile (essential for login)
CREATE POLICY "Users can read own profile"
  ON profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

-- Allow users to update their own profile
CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Allow managers to see team members (using profiles table for email)
CREATE POLICY "Managers can view their team members"
  ON profiles FOR SELECT
  TO authenticated
  USING (
    reporting_manager_email = (
      SELECT email FROM profiles WHERE id = auth.uid()
    )
  );

-- ============================================================================
-- MANAGER_VERIFICATIONS TABLE - Simplified policies
-- ============================================================================

DROP POLICY IF EXISTS "Users can view own verifications" ON manager_verifications;
DROP POLICY IF EXISTS "Users can insert own verification request" ON manager_verifications;
DROP POLICY IF EXISTS "Managers can view verifications for their email" ON manager_verifications;
DROP POLICY IF EXISTS "Managers can update verifications for their email" ON manager_verifications;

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
  USING (
    manager_email = (
      SELECT email FROM profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Managers can update verifications for their email"
  ON manager_verifications FOR UPDATE
  TO authenticated
  USING (
    manager_email = (
      SELECT email FROM profiles WHERE id = auth.uid()
    )
  )
  WITH CHECK (
    manager_email = (
      SELECT email FROM profiles WHERE id = auth.uid()
    )
  );

-- ============================================================================
-- SESSIONS TABLE - Simplified policies
-- ============================================================================

DROP POLICY IF EXISTS "Users can view own sessions" ON sessions;
DROP POLICY IF EXISTS "Users can create own sessions" ON sessions;
DROP POLICY IF EXISTS "Users can update own sessions" ON sessions;
DROP POLICY IF EXISTS "Managers can view team sessions" ON sessions;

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
      AND profiles.reporting_manager_email = (
        SELECT email FROM profiles WHERE id = auth.uid()
      )
    )
  );

-- ============================================================================
-- MESSAGES TABLE - Simplified policies
-- ============================================================================

DROP POLICY IF EXISTS "Users can view own messages" ON messages;
DROP POLICY IF EXISTS "Users can create messages in own sessions" ON messages;
DROP POLICY IF EXISTS "Managers can view team messages" ON messages;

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
      AND profiles.reporting_manager_email = (
        SELECT email FROM profiles WHERE id = auth.uid()
      )
    )
  );

-- ============================================================================
-- SESSION_SUMMARIES TABLE - Simplified policies
-- ============================================================================

DROP POLICY IF EXISTS "Users can view own summaries" ON session_summaries;
DROP POLICY IF EXISTS "Users can create summaries for own sessions" ON session_summaries;
DROP POLICY IF EXISTS "Managers can view team summaries" ON session_summaries;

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
      AND profiles.reporting_manager_email = (
        SELECT email FROM profiles WHERE id = auth.uid()
      )
    )
  );

-- ============================================================================
-- NOTIFICATION_LOG TABLE - Simplified policies
-- ============================================================================

DROP POLICY IF EXISTS "Users can view own notifications" ON notification_log;
DROP POLICY IF EXISTS "Users can view own notification logs" ON notification_log;
DROP POLICY IF EXISTS "Managers can view notifications sent to them" ON notification_log;
DROP POLICY IF EXISTS "Users can create notification logs" ON notification_log;

CREATE POLICY "Users can view own notifications"
  ON notification_log FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Managers can view notifications sent to them"
  ON notification_log FOR SELECT
  TO authenticated
  USING (
    manager_email = (
      SELECT email FROM profiles WHERE id = auth.uid()
    )
  );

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
