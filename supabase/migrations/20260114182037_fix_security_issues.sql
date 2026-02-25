/*
  # Fix Security Issues

  ## Changes Made

  ### 1. Add Missing Foreign Key Indexes
    - Add index on `admin_settings.updated_by` (foreign key to auth.users)
    - Add index on `content.uploaded_by` (foreign key to auth.users)

  ### 2. Optimize RLS Policies for Performance
    Replace `auth.uid()` with `(select auth.uid())` to prevent re-evaluation for each row:
    - profiles: 2 policies (read own, update own)
    - manager_verifications: 2 policies (view own, insert own)
    - sessions: 4 policies (view own, create own, update own, managers view team)
    - messages: 3 policies (view own, create own, managers view team)
    - session_summaries: 3 policies (view own, create own, managers view team)
    - content: 1 policy (admins manage)
    - content_chunks: 1 policy (admins manage)
    - admin_settings: 1 policy (admins manage)
    - notification_log: 2 policies (view own, managers view)

  ### 3. Fix Function Search Path
    - Update `get_current_user_email` function to have stable search_path
    - Recreate dependent policies

  ### 4. Fix Unrestricted RLS Policy
    - Remove overly permissive `System can insert notification logs` policy
    - Replace with more restrictive policy that only allows authenticated users

  ## Security Impact
    - Improved query performance with proper indexing
    - Optimized RLS policy evaluation at scale
    - Fixed function security vulnerability
    - Removed unrestricted access policy
*/

-- ============================================================================
-- 1. ADD MISSING FOREIGN KEY INDEXES
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_admin_settings_updated_by 
  ON admin_settings(updated_by);

CREATE INDEX IF NOT EXISTS idx_content_uploaded_by 
  ON content(uploaded_by);

-- ============================================================================
-- 2. OPTIMIZE RLS POLICIES - PROFILES TABLE
-- ============================================================================

DROP POLICY IF EXISTS "Users can read own profile" ON profiles;
CREATE POLICY "Users can read own profile"
  ON profiles FOR SELECT
  TO authenticated
  USING (id = (select auth.uid()));

DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (id = (select auth.uid()))
  WITH CHECK (id = (select auth.uid()));

-- ============================================================================
-- 3. OPTIMIZE RLS POLICIES - MANAGER_VERIFICATIONS TABLE
-- ============================================================================

DROP POLICY IF EXISTS "Users can view own verifications" ON manager_verifications;
CREATE POLICY "Users can view own verifications"
  ON manager_verifications FOR SELECT
  TO authenticated
  USING (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "Users can insert own verification request" ON manager_verifications;
CREATE POLICY "Users can insert own verification request"
  ON manager_verifications FOR INSERT
  TO authenticated
  WITH CHECK (user_id = (select auth.uid()));

-- ============================================================================
-- 4. OPTIMIZE RLS POLICIES - SESSIONS TABLE
-- ============================================================================

DROP POLICY IF EXISTS "Users can view own sessions" ON sessions;
CREATE POLICY "Users can view own sessions"
  ON sessions FOR SELECT
  TO authenticated
  USING (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "Users can create own sessions" ON sessions;
CREATE POLICY "Users can create own sessions"
  ON sessions FOR INSERT
  TO authenticated
  WITH CHECK (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "Users can update own sessions" ON sessions;
CREATE POLICY "Users can update own sessions"
  ON sessions FOR UPDATE
  TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "Managers can view team sessions" ON sessions;
CREATE POLICY "Managers can view team sessions"
  ON sessions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = sessions.user_id
      AND profiles.reporting_manager_email = (
        SELECT email FROM auth.users WHERE id = (select auth.uid())
      )
    )
  );

-- ============================================================================
-- 5. OPTIMIZE RLS POLICIES - MESSAGES TABLE
-- ============================================================================

DROP POLICY IF EXISTS "Users can view own messages" ON messages;
CREATE POLICY "Users can view own messages"
  ON messages FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM sessions
      WHERE sessions.id = messages.session_id
      AND sessions.user_id = (select auth.uid())
    )
  );

DROP POLICY IF EXISTS "Users can create messages in own sessions" ON messages;
CREATE POLICY "Users can create messages in own sessions"
  ON messages FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM sessions
      WHERE sessions.id = messages.session_id
      AND sessions.user_id = (select auth.uid())
    )
  );

DROP POLICY IF EXISTS "Managers can view team messages" ON messages;
CREATE POLICY "Managers can view team messages"
  ON messages FOR SELECT
  TO authenticated
  USING (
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
-- 6. OPTIMIZE RLS POLICIES - SESSION_SUMMARIES TABLE
-- ============================================================================

DROP POLICY IF EXISTS "Users can view own summaries" ON session_summaries;
CREATE POLICY "Users can view own summaries"
  ON session_summaries FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM sessions
      WHERE sessions.id = session_summaries.session_id
      AND sessions.user_id = (select auth.uid())
    )
  );

DROP POLICY IF EXISTS "Users can create summaries for own sessions" ON session_summaries;
CREATE POLICY "Users can create summaries for own sessions"
  ON session_summaries FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM sessions
      WHERE sessions.id = session_summaries.session_id
      AND sessions.user_id = (select auth.uid())
    )
  );

DROP POLICY IF EXISTS "Managers can view team summaries" ON session_summaries;
CREATE POLICY "Managers can view team summaries"
  ON session_summaries FOR SELECT
  TO authenticated
  USING (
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
-- 7. OPTIMIZE RLS POLICIES - CONTENT TABLE
-- ============================================================================

DROP POLICY IF EXISTS "Admins can manage content" ON content;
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
-- 8. OPTIMIZE RLS POLICIES - CONTENT_CHUNKS TABLE
-- ============================================================================

DROP POLICY IF EXISTS "Admins can manage content chunks" ON content_chunks;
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
-- 9. OPTIMIZE RLS POLICIES - ADMIN_SETTINGS TABLE
-- ============================================================================

DROP POLICY IF EXISTS "Admins can manage settings" ON admin_settings;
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
-- 10. OPTIMIZE RLS POLICIES - NOTIFICATION_LOG TABLE
-- ============================================================================

DROP POLICY IF EXISTS "Users can view own notification logs" ON notification_log;
CREATE POLICY "Users can view own notification logs"
  ON notification_log FOR SELECT
  TO authenticated
  USING (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "Managers can view notifications sent to them" ON notification_log;
CREATE POLICY "Managers can view notifications sent to them"
  ON notification_log FOR SELECT
  TO authenticated
  USING (
    manager_email = (
      SELECT email FROM auth.users WHERE id = (select auth.uid())
    )
  );

-- ============================================================================
-- 11. FIX UNRESTRICTED RLS POLICY
-- ============================================================================

-- Remove the overly permissive policy
DROP POLICY IF EXISTS "System can insert notification logs" ON notification_log;

-- Replace with a restrictive policy that only allows authenticated users
-- to insert notification logs for their own sessions
CREATE POLICY "Users can create notification logs"
  ON notification_log FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = (select auth.uid()) OR
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = (select auth.uid())
      AND profiles.role IN ('admin', 'manager')
    )
  );

-- ============================================================================
-- 12. FIX FUNCTION SEARCH PATH AND RECREATE DEPENDENT POLICIES
-- ============================================================================

-- Drop the function with CASCADE to remove dependent policies
DROP FUNCTION IF EXISTS get_current_user_email() CASCADE;

-- Recreate the function with stable search_path
CREATE OR REPLACE FUNCTION get_current_user_email()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT email FROM auth.users WHERE id = auth.uid();
$$;

-- Recreate the policies that depended on the function with optimized version
DROP POLICY IF EXISTS "Managers can view their team members" ON profiles;
CREATE POLICY "Managers can view their team members"
  ON profiles FOR SELECT
  TO authenticated
  USING (
    reporting_manager_email = (
      SELECT email FROM auth.users WHERE id = (select auth.uid())
    )
  );

DROP POLICY IF EXISTS "Managers can view verifications for their email" ON manager_verifications;
CREATE POLICY "Managers can view verifications for their email"
  ON manager_verifications FOR SELECT
  TO authenticated
  USING (
    manager_email = (
      SELECT email FROM auth.users WHERE id = (select auth.uid())
    )
  );

DROP POLICY IF EXISTS "Managers can update verifications for their email" ON manager_verifications;
CREATE POLICY "Managers can update verifications for their email"
  ON manager_verifications FOR UPDATE
  TO authenticated
  USING (
    manager_email = (
      SELECT email FROM auth.users WHERE id = (select auth.uid())
    )
  )
  WITH CHECK (
    manager_email = (
      SELECT email FROM auth.users WHERE id = (select auth.uid())
    )
  );