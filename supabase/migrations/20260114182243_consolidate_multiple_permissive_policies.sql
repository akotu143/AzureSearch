/*
  # Consolidate Multiple Permissive Policies

  ## Changes Made

  Consolidate multiple permissive policies for SELECT operations into single policies
  to improve security clarity and reduce policy evaluation complexity.

  ### Tables Updated:
    1. profiles - Combine user and manager view policies
    2. manager_verifications - Combine user and manager view policies
    3. sessions - Combine user and manager view policies
    4. messages - Combine user and manager view policies
    5. session_summaries - Combine user and manager view policies
    6. content - Combine admin and public view policies
    7. content_chunks - Combine admin and public view policies
    8. admin_settings - Combine admin and public read policies
    9. notification_log - Combine user and manager view policies

  ## Security Impact
    - Clearer security model with single policies
    - Easier to audit and maintain
    - Same access control logic, just consolidated
*/

-- ============================================================================
-- 1. PROFILES TABLE - Consolidate SELECT policies
-- ============================================================================

DROP POLICY IF EXISTS "Users can read own profile" ON profiles;
DROP POLICY IF EXISTS "Managers can view their team members" ON profiles;

CREATE POLICY "Users can view profiles"
  ON profiles FOR SELECT
  TO authenticated
  USING (
    -- Users can read own profile
    id = (select auth.uid())
    OR
    -- Managers can view their team members
    reporting_manager_email = (
      SELECT email FROM auth.users WHERE id = (select auth.uid())
    )
  );

-- ============================================================================
-- 2. MANAGER_VERIFICATIONS TABLE - Consolidate SELECT policies
-- ============================================================================

DROP POLICY IF EXISTS "Users can view own verifications" ON manager_verifications;
DROP POLICY IF EXISTS "Managers can view verifications for their email" ON manager_verifications;

CREATE POLICY "Users can view verifications"
  ON manager_verifications FOR SELECT
  TO authenticated
  USING (
    -- Users can view own verifications
    user_id = (select auth.uid())
    OR
    -- Managers can view verifications for their email
    manager_email = (
      SELECT email FROM auth.users WHERE id = (select auth.uid())
    )
  );

-- ============================================================================
-- 3. SESSIONS TABLE - Consolidate SELECT policies
-- ============================================================================

DROP POLICY IF EXISTS "Users can view own sessions" ON sessions;
DROP POLICY IF EXISTS "Managers can view team sessions" ON sessions;

CREATE POLICY "Users can view sessions"
  ON sessions FOR SELECT
  TO authenticated
  USING (
    -- Users can view own sessions
    user_id = (select auth.uid())
    OR
    -- Managers can view team sessions
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = sessions.user_id
      AND profiles.reporting_manager_email = (
        SELECT email FROM auth.users WHERE id = (select auth.uid())
      )
    )
  );

-- ============================================================================
-- 4. MESSAGES TABLE - Consolidate SELECT policies
-- ============================================================================

DROP POLICY IF EXISTS "Users can view own messages" ON messages;
DROP POLICY IF EXISTS "Managers can view team messages" ON messages;

CREATE POLICY "Users can view messages"
  ON messages FOR SELECT
  TO authenticated
  USING (
    -- Users can view own messages
    EXISTS (
      SELECT 1 FROM sessions
      WHERE sessions.id = messages.session_id
      AND sessions.user_id = (select auth.uid())
    )
    OR
    -- Managers can view team messages
    EXISTS (
      SELECT 1 FROM sessions
      JOIN profiles ON profiles.id = sessions.user_id
      WHERE sessions.id = messages.session_id
      AND profiles.reporting_manager_email = (
        SELECT email FROM auth.users WHERE id = (select auth.uid())
      )
    )
  );

-- ============================================================================
-- 5. SESSION_SUMMARIES TABLE - Consolidate SELECT policies
-- ============================================================================

DROP POLICY IF EXISTS "Users can view own summaries" ON session_summaries;
DROP POLICY IF EXISTS "Managers can view team summaries" ON session_summaries;

CREATE POLICY "Users can view summaries"
  ON session_summaries FOR SELECT
  TO authenticated
  USING (
    -- Users can view own summaries
    EXISTS (
      SELECT 1 FROM sessions
      WHERE sessions.id = session_summaries.session_id
      AND sessions.user_id = (select auth.uid())
    )
    OR
    -- Managers can view team summaries
    EXISTS (
      SELECT 1 FROM sessions
      JOIN profiles ON profiles.id = sessions.user_id
      WHERE sessions.id = session_summaries.session_id
      AND profiles.reporting_manager_email = (
        SELECT email FROM auth.users WHERE id = (select auth.uid())
      )
    )
  );

-- ============================================================================
-- 6. CONTENT TABLE - Consolidate SELECT policies
-- ============================================================================

DROP POLICY IF EXISTS "Admins can manage content" ON content;
DROP POLICY IF EXISTS "Anyone can view active content" ON content;

-- Single policy for SELECT
CREATE POLICY "Users can view content"
  ON content FOR SELECT
  TO authenticated
  USING (
    -- Anyone can view active content
    status = 'active'
    OR
    -- Admins can view all content
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = (select auth.uid())
      AND profiles.role = 'admin'
    )
  );

-- Separate policy for INSERT/UPDATE/DELETE (admin only)
CREATE POLICY "Admins can manage content"
  ON content FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = (select auth.uid())
      AND profiles.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = (select auth.uid())
      AND profiles.role = 'admin'
    )
  );

-- ============================================================================
-- 7. CONTENT_CHUNKS TABLE - Consolidate SELECT policies
-- ============================================================================

DROP POLICY IF EXISTS "Admins can manage content chunks" ON content_chunks;
DROP POLICY IF EXISTS "Anyone can view content chunks" ON content_chunks;

-- Single policy for SELECT
CREATE POLICY "Users can view content chunks"
  ON content_chunks FOR SELECT
  TO authenticated
  USING (
    -- Anyone can view content chunks
    true
    -- Note: In production, you may want to restrict this to chunks
    -- of active content only. For now, keeping it simple.
  );

-- Separate policy for INSERT/UPDATE/DELETE (admin only)
CREATE POLICY "Admins can manage content chunks"
  ON content_chunks FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = (select auth.uid())
      AND profiles.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = (select auth.uid())
      AND profiles.role = 'admin'
    )
  );

-- ============================================================================
-- 8. ADMIN_SETTINGS TABLE - Consolidate SELECT policies
-- ============================================================================

DROP POLICY IF EXISTS "Admins can manage settings" ON admin_settings;
DROP POLICY IF EXISTS "Anyone can read settings" ON admin_settings;

-- Single policy for SELECT
CREATE POLICY "Users can read settings"
  ON admin_settings FOR SELECT
  TO authenticated
  USING (true); -- Anyone authenticated can read settings

-- Separate policy for INSERT/UPDATE/DELETE (admin only)
CREATE POLICY "Admins can manage settings"
  ON admin_settings FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = (select auth.uid())
      AND profiles.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = (select auth.uid())
      AND profiles.role = 'admin'
    )
  );

-- ============================================================================
-- 9. NOTIFICATION_LOG TABLE - Consolidate SELECT policies
-- ============================================================================

DROP POLICY IF EXISTS "Users can view own notification logs" ON notification_log;
DROP POLICY IF EXISTS "Managers can view notifications sent to them" ON notification_log;

CREATE POLICY "Users can view notifications"
  ON notification_log FOR SELECT
  TO authenticated
  USING (
    -- Users can view own notification logs
    user_id = (select auth.uid())
    OR
    -- Managers can view notifications sent to them
    manager_email = (
      SELECT email FROM auth.users WHERE id = (select auth.uid())
    )
  );