/*
  # Add Foreign Key Indexes and Remove Unused Indexes

  ## Changes Made

  1. Add indexes for unindexed foreign keys
     - admin_settings.updated_by needs an index for efficient lookups
     - content.uploaded_by needs an index for efficient lookups

  2. Remove unused indexes that haven't been utilized
     - These indexes add overhead without providing query benefits
     - Can be re-added later if usage patterns change

  ## Performance Impact
    - Foreign key indexes improve JOIN performance and referential integrity checks
    - Removing unused indexes reduces write overhead and storage usage
*/

-- ============================================================================
-- 1. ADD FOREIGN KEY INDEXES
-- ============================================================================

-- Index for admin_settings.updated_by foreign key
CREATE INDEX IF NOT EXISTS idx_admin_settings_updated_by 
  ON admin_settings(updated_by);

-- Index for content.uploaded_by foreign key
CREATE INDEX IF NOT EXISTS idx_content_uploaded_by 
  ON content(uploaded_by);

-- ============================================================================
-- 2. REMOVE UNUSED INDEXES
-- ============================================================================

-- Remove indexes that have not been used and add unnecessary overhead
DROP INDEX IF EXISTS idx_sessions_started_at;
DROP INDEX IF EXISTS idx_messages_session_id;
DROP INDEX IF EXISTS idx_messages_created_at;
DROP INDEX IF EXISTS idx_session_summaries_session_id;
DROP INDEX IF EXISTS idx_content_category;
DROP INDEX IF EXISTS idx_content_status;
DROP INDEX IF EXISTS idx_content_chunks_content_id;
DROP INDEX IF EXISTS idx_notification_log_user_id;
DROP INDEX IF EXISTS idx_notification_log_session_id;