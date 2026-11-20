import { supabase } from "../lib/supabase";
import type { Product } from "../types/product";

export async function getHomeProducts(): Promise<Product[]> {
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .eq("is_active", true)
    .limit(8);

  if (error) {
    console.error("Products error:", error);
    return [];
  }

  return data ?? [];
}