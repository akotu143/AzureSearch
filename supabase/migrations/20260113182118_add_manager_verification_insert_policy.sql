/*
  # Add Manager Verification Insert Policy

  1. Changes
    - Add INSERT policy for manager_verifications table
    - Allows authenticated users to create verification requests

  2. Security
    - Users can only create verifications for themselves (user_id must match auth.uid())
*/

CREATE POLICY "Users can insert own verification request"
  ON manager_verifications FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());