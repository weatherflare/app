/**
 * Supabase Client Configuration
 * WeatherFlare — connects to Supabase project jaknwqbzyccwebzpgyde
 *
 * The anon key is safe to embed in client-side code because
 * Row Level Security (RLS) protects all user-facing tables.
 */
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://jaknwqbzyccwebzpgyde.supabase.co';

// TODO: Paste your anon (public) key from Supabase Dashboard → Settings → API Keys
// This is the "anon / public" key, NOT the service_role key
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Impha253cWJ6eWNjd2VienBneWRlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY2MjUxODYsImV4cCI6MjA5MjIwMTE4Nn0.IV3yXQzbofOoX_4umIkYQSEqJoNqCCQHEorxTT1HrT0';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
