/*
  # Add Automatic Profile Creation Trigger

  1. Changes
    - Create a function that automatically creates a profile when a new user signs up
    - Add a trigger on auth.users to call this function
    - This solves the RLS issue during signup since it runs with elevated privileges

  2. Security
    - Function runs with SECURITY DEFINER to bypass RLS
    - Only creates profile for new users, doesn't modify existing ones
*/

-- Drop existing policies that were added manually
DROP POLICY IF EXISTS "Users can create own profile" ON profiles;
DROP POLICY IF EXISTS "Users can create own verification request" ON manager_verifications;

-- Create function to handle new user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, reporting_manager_email, role, manager_verified)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'reporting_manager_email', ''),
    'user',
    false
  );
  RETURN NEW;
END;
$$;

-- Create trigger on auth.users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();