import { supabase } from "../lib/supabase";

import type {
  UserProfile,
  StorageBanner,
  BenefitCategory,
  MedicineReminder,
  Notification,
} from "../types/home";

export type EditableUserProfileFields = Pick<
  UserProfile,
  | "full_name"
  | "age"
  | "phone"
  | "date_of_birth"
  | "state"
  | "city"
  | "district"
>;

// ------------------------------------
// Get Logged-in User
// ------------------------------------
export async function getCurrentUser() {
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (error) {
    throw error;
  }

  return session?.user ?? null;
}

// ------------------------------------
// Get User Profile
// ------------------------------------
export async function getUserProfile(
  userId: string
): Promise<UserProfile | null> {
  const { data, error } = await supabase
    .from("user_profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data ?? null;
}

export async function updateUserProfile(
  userId: string,
  updates: Partial<EditableUserProfileFields>
): Promise<UserProfile> {
  if (!userId.trim()) {
    throw new Error("A signed-in user is required to update a profile.");
  }
  if (Object.keys(updates).length === 0) {
    throw new Error("No profile changes were provided.");
  }

  const { data, error } = await supabase
    .from("user_profiles")
    .update(updates)
    .eq("id", userId)
    .select("*")
    .single();

  if (error) {
    throw error;
  }
  if (!data) {
    throw new Error("The existing profile record could not be found.");
  }

  return data;
}

export async function updatePreferredLanguage(
  userId: string,
  language: string
): Promise<string> {
  if (!userId.trim()) {
    throw new Error("A signed-in user is required to update a profile.");
  }

  const { data, error } = await supabase
    .from("user_profiles")
    .update({ preferred_language: language })
    .eq("id", userId)
    .select("preferred_language")
    .single();

  if (error) {
    throw error;
  }
  if (!data) {
    throw new Error("The existing profile record could not be found.");
  }

  return data.preferred_language;
}

// ------------------------------------
// Get Promotional Banners
// ------------------------------------
export async function getPromotionalBanners(): Promise<StorageBanner[]
> {
  const { data, error } = await supabase.storage
    .from("banners")
    .list("", {
      limit: 100,
      sortBy: { column: "name", order: "asc" },
    });

  if (error) {
    console.error("Banner Storage fetch error:", error.message);
    throw error;
  }

  const imageFiles = (data ?? []).filter(
    (file) =>
      file.name &&
      /\.(png|jpe?g|webp|gif)$/i.test(file.name)
  );

  return imageFiles.map((file) => {
    const { data: publicData } = supabase.storage
      .from("banners")
      .getPublicUrl(file.name);

    return {
      id: file.id ?? file.name,
      title: file.name,
      image_url: publicData.publicUrl,
    };
  });
}

// ------------------------------------
// Get Benefit Categories
// ------------------------------------
export async function getBenefitCategories(): Promise<
  BenefitCategory[]
> {
  const { data, error } = await supabase
    .from("benefit_categories")
    .select("*")
    .eq("is_active", true)
    .order("priority", {
      ascending: false,
    });

  if (error) {
    throw error;
  }

  return data ?? [];
}

// ------------------------------------
// Get Medicine Reminders
// ------------------------------------

const pendingMedicineReminderRequests = new Map<
  string,
  Promise<MedicineReminder[]>
>();

export async function getMedicineReminders(
  userId: string
): Promise<MedicineReminder[]> {
  const pendingRequest = pendingMedicineReminderRequests.get(userId);
  if (pendingRequest) return pendingRequest;

  let sharedRequest: Promise<MedicineReminder[]>;
  sharedRequest = (async () => {
    const { data, error } = await supabase
      .from("medicine_reminders")
      .select("*")
      .eq("user_id", userId)
      .eq("is_active", true)
      .order("time_hour", {
        ascending: true,
      })
      .order("time_minute", {
        ascending: true,
      });

    if (error) throw error;
    return data ?? [];
  })().finally(() => {
    if (pendingMedicineReminderRequests.get(userId) === sharedRequest) {
      pendingMedicineReminderRequests.delete(userId);
    }
  });
  pendingMedicineReminderRequests.set(userId, sharedRequest);

  return sharedRequest;
}

export async function addMedicineReminder(
  userId: string,
  medicineName: string,
  time: string,
  frequency: "daily" | "weekly" | "custom"
) {
  const [timeHour, timeMinute] = time.split(":").map(Number);

  const { data, error } = await supabase
    .from("medicine_reminders")
    .insert({
      user_id: userId,
      medicine_name: medicineName.trim(),
      time_hour: timeHour,
      time_minute: timeMinute,
      frequency,
      is_active: true,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function deleteMedicineReminder(
  reminderId: string,
  userId: string
) {
  const { error } = await supabase
    .from("medicine_reminders")
    .delete()
    .eq("id", reminderId)
    .eq("user_id", userId);

  if (error) throw error;
}



// ------------------------------------
// Get Notifications
// ------------------------------------
export async function getNotifications(
  userId: string
): Promise<Notification[]> {
  const { data, error } = await supabase
    .from("notifications")
    .select("*")
    .or(
      `user_id.eq.${userId},is_bulk.eq.true`
    )
    .order("created_at", {
      ascending: false,
    });

  if (error) {
    throw error;
  }

  return data ?? [];
}