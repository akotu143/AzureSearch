/*
  # Fix get_current_user_email Function

  ## Problem
  The get_current_user_email() function queries auth.users, which causes
  "permission denied for table users" errors even with SECURITY DEFINER.

  ## Solution
  Change the function to query the profiles table instead of auth.users.
  This works because:
  1. The profiles table mirrors the email from auth.users
  2. Users have permission to read their own profile
  3. The function still runs with SECURITY DEFINER for consistency

  ## Security
  - Function remains SECURITY DEFINER
  - Still properly secured with search_path
  - Avoids auth.users permission issues
*/

-- Recreate the function to query profiles instead of auth.users
CREATE OR REPLACE FUNCTION get_current_user_email()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT email FROM profiles WHERE id = auth.uid();
$$;