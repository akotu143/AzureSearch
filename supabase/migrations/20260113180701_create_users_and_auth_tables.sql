/*
  # Create Users and Authentication Tables

  1. New Tables
    - `profiles`
      - `id` (uuid, primary key, references auth.users)
      - `email` (text, unique)
      - `full_name` (text)
      - `reporting_manager_email` (text)
      - `manager_verified` (boolean, default false)
      - `role` (text, default 'user')
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
    
    - `manager_verifications`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references profiles)
      - `manager_email` (text)
      - `verification_token` (text, unique)
      - `verified_at` (timestamptz, nullable)
      - `rejected_at` (timestamptz, nullable)
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on all tables
    - Add policies for authenticated users to read their own data
    - Add policies for managers to view their team members
*/

-- Create profiles table
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text UNIQUE NOT NULL,
  full_name text NOT NULL,
  reporting_manager_email text NOT NULL,
  manager_verified boolean DEFAULT false,
  role text DEFAULT 'user',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create manager verifications table
CREATE TABLE IF NOT EXISTS manager_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  manager_email text NOT NULL,
  verification_token text UNIQUE NOT NULL,
  verified_at timestamptz,
  rejected_at timestamptz,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE manager_verifications ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users can read own profile"
  ON profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Managers can view their team members"
  ON profiles FOR SELECT
  TO authenticated
  USING (reporting_manager_email = (SELECT email FROM profiles WHERE id = auth.uid()));

-- Manager verifications policies
CREATE POLICY "Users can view own verifications"
  ON manager_verifications FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Managers can view verifications for their email"
  ON manager_verifications FOR SELECT
  TO authenticated
  USING (manager_email = (SELECT email FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Managers can update verifications for their email"
  ON manager_verifications FOR UPDATE
  TO authenticated
  USING (manager_email = (SELECT email FROM profiles WHERE id = auth.uid()))
  WITH CHECK (manager_email = (SELECT email FROM profiles WHERE id = auth.uid()));

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_profiles_email ON profiles(email);
CREATE INDEX IF NOT EXISTS idx_profiles_manager_email ON profiles(reporting_manager_email);
CREATE INDEX IF NOT EXISTS idx_manager_verifications_user_id ON manager_verifications(user_id);
CREATE INDEX IF NOT EXISTS idx_manager_verifications_manager_email ON manager_verifications(manager_email);
CREATE INDEX IF NOT EXISTS idx_manager_verifications_token ON manager_verifications(verification_token);