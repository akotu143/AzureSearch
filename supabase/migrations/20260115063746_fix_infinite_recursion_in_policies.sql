/*
  # Fix Infinite Recursion in RLS Policies

  ## Problem
  The profiles table has a policy that queries itself, causing infinite recursion.
  When checking "Managers can view their team members", it does a subquery to profiles
  which triggers the same policy check again.

  ## Solution
  1. Create a security definer function to get current user's email safely
  2. Update all policies to avoid recursive queries to the same table
  3. Keep policies simple and avoid circular dependencies

  ## Changes
  1. Create get_user_email() function with security definer
  2. Recreate all policies using the safe function
*/

-- ============================================================================
-- Create a safe function to get current user's email
-- ============================================================================

-- Drop if exists
DROP FUNCTION IF EXISTS get_user_email();

-- Create function that safely gets the current user's email from profiles
-- This runs with elevated privileges and bypasses RLS
CREATE OR REPLACE FUNCTION get_user_email()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  user_email text;
BEGIN
  SELECT email INTO user_email
  FROM profiles
  WHERE id = auth.uid();
  
  RETURN user_email;
END;
$$;

-- ============================================================================
-- PROFILES TABLE - Fix recursive policies
-- ============================================================================

DROP POLICY IF EXISTS "Users can read own profile" ON profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
DROP POLICY IF EXISTS "Managers can view their team members" ON profiles;

-- Users can always read their own profile
CREATE POLICY "Users can read own profile"
  ON profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

-- Users can update their own profile
CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Managers can view team members - use the safe function
CREATE POLICY "Managers can view their team members"
  ON profiles FOR SELECT
  TO authenticated
  USING (reporting_manager_email = get_user_email());

-- ============================================================================
-- MANAGER_VERIFICATIONS TABLE - Use safe function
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
  USING (manager_email = get_user_email());

CREATE POLICY "Managers can update verifications for their email"
  ON manager_verifications FOR UPDATE
  TO authenticated
  USING (manager_email = get_user_email())
  WITH CHECK (manager_email = get_user_email());

-- ============================================================================
-- SESSIONS TABLE - Use safe function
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
      AND profiles.reporting_manager_email = get_user_email()
    )
  );

-- ============================================================================
-- MESSAGES TABLE - Use safe function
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
      AND profiles.reporting_manager_email = get_user_email()
    )
  );

-- ============================================================================
-- SESSION_SUMMARIES TABLE - Use safe function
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
      AND profiles.reporting_manager_email = get_user_email()
    )
  );

-- ============================================================================
-- NOTIFICATION_LOG TABLE - Use safe function
-- ============================================================================

DROP POLICY IF EXISTS "Users can view own notifications" ON notification_log;
DROP POLICY IF EXISTS "Managers can view notifications sent to them" ON notification_log;
DROP POLICY IF EXISTS "Users can create notification logs" ON notification_log;

CREATE POLICY "Users can view own notifications"
  ON notification_log FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Managers can view notifications sent to them"
  ON notification_log FOR SELECT
  TO authenticated
  USING (manager_email = get_user_email());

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
