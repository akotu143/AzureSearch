/*
  # Optimize Manager Verifications RLS Policies

  1. Changes
    - Update manager verification policies to use the optimized email function
    - Reduces repeated subqueries for better performance

  2. Performance
    - Faster queries on manager_verifications table
*/

-- Drop and recreate manager verification policies with optimization
DROP POLICY IF EXISTS "Managers can view verifications for their email" ON manager_verifications;
DROP POLICY IF EXISTS "Managers can update verifications for their email" ON manager_verifications;

CREATE POLICY "Managers can view verifications for their email"
  ON manager_verifications FOR SELECT
  TO authenticated
  USING (manager_email = public.get_current_user_email());

CREATE POLICY "Managers can update verifications for their email"
  ON manager_verifications FOR UPDATE
  TO authenticated
  USING (manager_email = public.get_current_user_email())
  WITH CHECK (manager_email = public.get_current_user_email());