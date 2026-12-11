import { supabase } from "../lib/supabase";

export type BulkOrderRecord = {
  acknowledged: boolean;
  quantity: string;
};

export type BulkOrderInsert = {
  user_id: string;
  full_name: string | null;
  alakart_id: string | null;
  phone: string;
  state: string;
  product_id: string;
  product_name: string;
  quantity: string;
  expected_date: string;
  delivery_address: string;
  acknowledged: false;
};

export async function getUserBulkOrders(
  userId: string,
  productId: string
): Promise<BulkOrderRecord[]> {
  const { data, error } = await supabase
    .from("alakart_bulk_orders")
    .select("acknowledged, quantity")
    .eq("user_id", userId)
    .eq("product_id", productId);

  if (error) {
    console.error("Bulk order status fetch failed:", error);
    throw error;
  }

  return (data ?? []) as BulkOrderRecord[];
}

export async function createBulkOrder(
  order: BulkOrderInsert
): Promise<void> {
  const { error } = await supabase
    .from("alakart_bulk_orders")
    .insert(order);

  if (error) {
    console.error("Bulk order submission failed:", error);
    throw error;
  }
}
