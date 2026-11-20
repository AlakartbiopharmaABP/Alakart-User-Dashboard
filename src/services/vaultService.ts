
import { supabase } from "../lib/supabase";

export type VaultDocument = {
  id: string;
  user_id: string | null;
  title: string;
  description: string | null;
  document_type: string;
  file_name: string | null;
  file_path: string | null;
  file_size_bytes: number | null;
  mime_type: string | null;
  document_date: string | null;
  doctor_name: string | null;
  hospital_name: string | null;
  tags: string[] | null;
  is_favorite: boolean | null;
  is_archived: boolean | null;
  created_at: string | null;
};

export async function getVaultDocuments(): Promise<VaultDocument[]> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw authError;

  if (!user) {
    throw new Error("Please log in to view your medical documents.");
  }

  const { data, error } = await supabase
    .from("health_documents")
    .select(
      "id,user_id,title,description,document_type,file_name,file_path,file_size_bytes,mime_type,document_date,doctor_name,hospital_name,tags,is_favorite,is_archived,created_at"
    )
    .eq("user_id", user.id)
    .or("is_archived.is.null,is_archived.eq.false")
    .order("created_at", { ascending: false });

  if (error) throw error;

  return (data ?? []) as VaultDocument[];
}