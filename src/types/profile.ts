export interface Profile {
    id: string;
    full_name: string | null;
    email: string | null;
    city: string | null;
    avatar_url: string | null;
    created_at?: string;
  }