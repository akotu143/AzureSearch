import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type Profile = {
  id: string;
  email: string;
  full_name: string;
  reporting_manager_email: string;
  manager_verified: boolean;
  role: string;
  created_at: string;
  updated_at: string;
};

export type Session = {
  id: string;
  user_id: string;
  topic: string;
  depth_level: 'basic' | 'intermediate' | 'advanced';
  duration_minutes: number;
  started_at: string;
  ended_at: string | null;
  send_to_manager: boolean;
  summary_sent: boolean;
  configuration_json: any;
  created_at: string;
};

export type Message = {
  id: string;
  session_id: string;
  role: 'user' | 'assistant';
  content_text: string;
  audio_url: string | null;
  created_at: string;
};
