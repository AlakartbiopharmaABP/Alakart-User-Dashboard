export interface UserProfile {
    id: string;
    full_name: string | null;
    phone: string | null;
    email: string | null;
    date_of_birth: string | null;
    gender: string | null;
    city: string | null;
    state: string | null;
    district: string | null;
    alakart_id: string | null;
    blood_group: string | null;
    age: number | null;
    wellness_score: number | null;
    preferred_language: string | null;
    primary_dosha: "vata" | "pitta" | "kapha" | null;
    secondary_dosha: "vata" | "pitta" | "kapha" | null;
  }
  
  export interface PromotionalBanner {
    id: string;
    title: string;
    subtitle: string | null;
    image_url: string;
    link_route: string | null;
    priority: number | null;
    is_active: boolean | null;
    start_date: string | null;
    expiry_date: string | null;
    banner_type: string | null;
    product_id: string | null;
  }
  
  export interface BenefitCategory {
    id: string;
    name: string;
    subtitle: string | null;
    icon_name: string | null;
    image_url: string | null;
    is_active: boolean | null;
    priority: number | null;
  }
  
  export interface MedicineReminder {
    id: string;
    user_id: string;
    medicine_name: string;
    time_hour: number;
    time_minute: number;
    notification_id: string | null;
    is_active: boolean | null;
    created_at: string;
    frequency: string | null;
    days_of_week: number[] | null;
    custom_date: string | null;
  }
  
  export interface Notification {
    id: string;
    user_id: string | null;
    title: string;
    body: string;
    type: string | null;
    is_read: boolean | null;
    created_at: string;
    is_bulk: boolean | null;
  }
  // Add this at the bottom for Supabase Storage banners
export type StorageBanner = {
    id: string;
    title: string;
    image_url: string;
  };