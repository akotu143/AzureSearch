/*
  # Fix Auth Users Permission Issues in RLS Policies

  ## Problem
  RLS policies are directly querying the auth.users table, which users don't have
  permission to access. This causes "permission denied for table users" errors.

  ## Solution
  Replace all direct auth.users queries with the get_current_user_email() function,
  which runs with SECURITY DEFINER and can safely access auth.users.

  ## Tables Updated
  - profiles: Update "Managers can view their team members" policy
  - manager_verifications: Update manager-related policies
  - sessions: Update "Managers can view team sessions" policy
  - messages: Update "Managers can view team messages" policy
  - session_summaries: Update "Managers can view team summaries" policy
  - notification_log: Update "Managers can view notifications sent to them" policy
*/

-- ============================================================================
-- UPDATE PROFILES POLICIES
-- ============================================================================

DROP POLICY IF EXISTS "Managers can view their team members" ON profiles;
CREATE POLICY "Managers can view their team members"
  ON profiles FOR SELECT
  TO authenticated
  USING (reporting_manager_email = get_current_user_email());

-- ============================================================================
-- UPDATE MANAGER_VERIFICATIONS POLICIES
-- ============================================================================

DROP POLICY IF EXISTS "Managers can view verifications for their email" ON manager_verifications;
CREATE POLICY "Managers can view verifications for their email"
  ON manager_verifications FOR SELECT
  TO authenticated
  USING (manager_email = get_current_user_email());

DROP POLICY IF EXISTS "Managers can update verifications for their email" ON manager_verifications;
CREATE POLICY "Managers can update verifications for their email"
  ON manager_verifications FOR UPDATE
  TO authenticated
  USING (manager_email = get_current_user_email())
  WITH CHECK (manager_email = get_current_user_email());

-- ============================================================================
-- UPDATE SESSIONS POLICIES
-- ============================================================================

DROP POLICY IF EXISTS "Managers can view team sessions" ON sessions;
CREATE POLICY "Managers can view team sessions"
  ON sessions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = sessions.user_id
      AND profiles.reporting_manager_email = get_current_user_email()
    )
  );

-- ============================================================================
-- UPDATE MESSAGES POLICIES
-- ============================================================================

DROP POLICY IF EXISTS "Managers can view team messages" ON messages;
CREATE POLICY "Managers can view team messages"
  ON messages FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM sessions
      JOIN profiles ON profiles.id = sessions.user_id
      WHERE sessions.id = messages.session_id
      AND profiles.reporting_manager_email = get_current_user_email()
    )
  );

-- ============================================================================
-- UPDATE SESSION_SUMMARIES POLICIES
-- ============================================================================

DROP POLICY IF EXISTS "Managers can view team summaries" ON session_summaries;
CREATE POLICY "Managers can view team summaries"
  ON session_summaries FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM sessions
      JOIN profiles ON profiles.id = sessions.user_id
      WHERE sessions.id = session_summaries.session_id
      AND profiles.reporting_manager_email = get_current_user_email()
    )
  );

-- ============================================================================
-- UPDATE NOTIFICATION_LOG POLICIES
-- ============================================================================

DROP POLICY IF EXISTS "Managers can view notifications sent to them" ON notification_log;
CREATE POLICY "Managers can view notifications sent to them"
  ON notification_log FOR SELECT
  TO authenticated
  USING (manager_email = get_current_user_email());