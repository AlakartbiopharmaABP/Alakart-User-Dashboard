import { supabase } from '../lib/supabase';

export async function getUserProfile(userId?: string) {
  let targetUserId = userId;
  if (!targetUserId) {
    const { data: authData } = await supabase.auth.getUser();
    targetUserId = authData.user?.id;
  }

  if (!targetUserId) {
    return null;
  }

  const { data, error } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('id', targetUserId)
    .maybeSingle();

  if (error) {
    console.error('Profile error:', error);
    throw error;
  }

  return data;
}