export interface Product {
    id: string;
    name: string;
    description: string | null;
    image_url: string | null;
    category: string;
    price: number | null;
    is_active: boolean;
    created_at?: string;
  }