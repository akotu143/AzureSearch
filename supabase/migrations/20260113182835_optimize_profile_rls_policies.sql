/*
  # Optimize Profile RLS Policies

  1. Changes
    - Create a helper function to get current user's email efficiently
    - Update manager viewing policy to use the optimized function
    - This reduces repeated subquery execution

  2. Performance
    - Significantly faster profile queries by caching user email lookup
    - Uses PostgreSQL STABLE function for request-scoped optimization
*/

-- Create helper function to get current user's email efficiently
CREATE OR REPLACE FUNCTION public.get_current_user_email()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT email FROM profiles WHERE id = auth.uid();
$$;

-- Drop and recreate the manager viewing policy with optimization
DROP POLICY IF EXISTS "Managers can view their team members" ON profiles;

CREATE POLICY "Managers can view their team members"
  ON profiles FOR SELECT
  TO authenticated
  USING (reporting_manager_email = public.get_current_user_email());