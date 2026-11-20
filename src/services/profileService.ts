import { supabase } from '../lib/supabase';

export async function getUserProfile() {
  const { data, error } = await supabase
    .from('user_profiles')
    .select('*')
    .single();

  if (error) {
    console.error('Profile error:', error);
    throw error;
  }

  return data;
}