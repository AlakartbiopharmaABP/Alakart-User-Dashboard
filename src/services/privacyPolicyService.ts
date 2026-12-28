import { supabase } from "../lib/supabase";

export type PrivacyPolicy = {
  id: string;
  title: string;
  content: string;
  sort_order: number | null;
};

export async function getActivePrivacyPolicies(): Promise<PrivacyPolicy[]> {
  const { data, error } = await supabase
    .from("privacy_policies")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: false });

  if (error) throw error;
  return data ?? [];
}
