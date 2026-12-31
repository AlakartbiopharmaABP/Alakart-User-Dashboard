
import { supabase } from "../lib/supabase";

export type ShopProduct = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  image_url: string | null;
  stock_quantity: number | null;
  category: string | null;
  is_active: boolean | null;
  available_in: string[] | null;
  rating: number | null;
  reviews_count: number | null;
  dosage: string | null;
  usage_instructions: string | null;
  ingredients: string | null;
  marketplace_links: Record<string, string> | null;
  created_at: string | null;
};

export async function getShopProducts(): Promise<ShopProduct[]> {
  const { data, error } = await supabase
    .from("ayurvedic_products")
    .select(`
      id,
      name,
      description,
      price,
      image_url,
      stock_quantity,
      category,
      is_active,
      available_in,
      rating,
      reviews_count,
      dosage,
      usage_instructions,
      ingredients,
      marketplace_links,
      created_at
    `)
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Shop products fetch failed:", error);
    throw error;
  }

  return (data ?? []) as ShopProduct[];
}