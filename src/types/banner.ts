export interface Banner {
    id: string;
    title: string;
    subtitle: string | null;
    description: string | null;
    image_url: string | null;
    button_text: string | null;
    button_link: string | null;
    is_active: boolean;
    display_order: number;
    created_at?: string;
  }