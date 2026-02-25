/*
  # Fix Overlapping Policies and Remove Unused Indexes

  ## Changes Made

  1. Fix overlapping policies by replacing "FOR ALL" with specific actions
     - This prevents SELECT policies from overlapping with admin management policies
     - Admin policies now use FOR INSERT, FOR UPDATE, FOR DELETE separately

  2. Remove unused indexes to reduce database overhead
     - Indexes that haven't been used and aren't likely to be needed

  ## Tables Updated:
    - admin_settings: Fix policy overlap
    - content: Fix policy overlap
    - content_chunks: Fix policy overlap
    - Remove unused indexes from various tables

  ## Security Impact
    - Clearer policy separation between read and write operations
    - No change to actual permissions, just better organization
    - Reduced database overhead from unused indexes
*/

-- ============================================================================
-- 1. FIX ADMIN_SETTINGS POLICIES
-- ============================================================================

DROP POLICY IF EXISTS "Admins can manage settings" ON admin_settings;

-- Split into separate INSERT, UPDATE, DELETE policies (not ALL)
CREATE POLICY "Admins can insert settings"
  ON admin_settings FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = (select auth.uid())
      AND profiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can update settings"
  ON admin_settings FOR UPDATE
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

CREATE POLICY "Admins can delete settings"
  ON admin_settings FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = (select auth.uid())
      AND profiles.role = 'admin'
    )
  );

-- ============================================================================
-- 2. FIX CONTENT POLICIES
-- ============================================================================

DROP POLICY IF EXISTS "Admins can manage content" ON content;

-- Split into separate INSERT, UPDATE, DELETE policies (not ALL)
CREATE POLICY "Admins can insert content"
  ON content FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = (select auth.uid())
      AND profiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can update content"
  ON content FOR UPDATE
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

CREATE POLICY "Admins can delete content"
  ON content FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = (select auth.uid())
      AND profiles.role = 'admin'
    )
  );

-- ============================================================================
-- 3. FIX CONTENT_CHUNKS POLICIES
-- ============================================================================

DROP POLICY IF EXISTS "Admins can manage content chunks" ON content_chunks;

-- Split into separate INSERT, UPDATE, DELETE policies (not ALL)
CREATE POLICY "Admins can insert content chunks"
  ON content_chunks FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = (select auth.uid())
      AND profiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can update content chunks"
  ON content_chunks FOR UPDATE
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

CREATE POLICY "Admins can delete content chunks"
  ON content_chunks FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = (select auth.uid())
      AND profiles.role = 'admin'
    )
  );

-- ============================================================================
-- 4. REMOVE UNUSED INDEXES
-- ============================================================================

-- Remove indexes that are truly unused and unlikely to be needed
-- Note: Keeping indexes that may be used as app scales (session_id, created_at for pagination, etc.)

-- These indexes are for foreign key lookups and will likely be used:
-- - idx_messages_session_id (foreign key lookup)
-- - idx_session_summaries_session_id (foreign key lookup)
-- - idx_content_chunks_content_id (foreign key lookup)
-- - idx_notification_log_user_id (foreign key lookup)
-- - idx_notification_log_session_id (foreign key lookup)

-- These indexes are for common query patterns:
-- - idx_messages_created_at (time-based queries)
-- - idx_sessions_started_at (time-based queries)
-- - idx_content_status (filtering by status)
-- - idx_content_category (filtering by category)

-- Remove indexes that are less likely to be used:
DROP INDEX IF EXISTS idx_admin_settings_updated_by;
DROP INDEX IF EXISTS idx_content_uploaded_by;
DROP INDEX IF EXISTS idx_manager_verifications_manager_email;
DROP INDEX IF EXISTS idx_manager_verifications_token;
DROP INDEX IF EXISTS idx_notification_log_manager_email;