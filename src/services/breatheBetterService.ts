import { supabase } from "../lib/supabase";

export type PracticeCategory = "yoga" | "meditation";

export type BreathingExercise = {
  id: string;
  name: string;
  name_hindi: string | null;
  sanskrit_name: string | null;
  description: string | null;
  benefits: string[] | null;
  instructions: string[] | null;
  precautions: string[] | null;
  default_duration_seconds: number;
  min_duration_seconds: number | null;
  max_duration_seconds: number | null;
  category: string | null;
  difficulty: string | null;
  video_url: string | null;
  audio_url: string | null;
  thumbnail_url: string | null;
  recommended_week: number[] | null;
  is_active: boolean | null;
  sort_order: number | null;

  // UI fields
  title: string;
  duration: number;
  image_url: string | null;
  is_completed: boolean;
};

export type ExerciseCompletion = {
  id: string;
  user_id: string;
  exercise_id: string;
  started_at: string;
  completed_at: string | null;
  duration_seconds: number | null;
};

// Fetch active Yoga and Meditation exercises.
export async function getBreathingExercises(
  category?: PracticeCategory
): Promise<BreathingExercise[]> {
  let query = supabase
    .from("breathing_exercises")
    .select("*")
    .eq("is_active", true)
    .in("category", ["yoga", "meditation"])
    .order("sort_order", { ascending: true });

  if (category) {
    query = query.eq("category", category);
  }

  const { data, error } = await query;

  if (error) {
    console.error("Failed to fetch exercises:", error.message);
    throw new Error(error.message);
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  let completedIds = new Set<string>();

  // Public exercises still load if the user is not logged in.
  if (user && !authError) {
    completedIds = await getCompletedExerciseIds(user.id);
  }

  return (data ?? []).map((exercise) => ({
    ...exercise,
    title: exercise.name,
    duration: Number(exercise.default_duration_seconds) || 120,
    image_url: exercise.thumbnail_url ?? null,
    is_completed: completedIds.has(String(exercise.id)),
  })) as BreathingExercise[];
}

// Fetch successfully completed exercise IDs for one user.
export async function getCompletedExerciseIds(
  userId: string
): Promise<Set<string>> {
  const { data, error } = await supabase
    .from("exercise_completions")
    .select("exercise_id")
    .eq("user_id", userId)
    .not("completed_at", "is", null);

  if (error) {
    console.error("Failed to fetch completions:", error.message);
    throw new Error(error.message);
  }

  return new Set(
    (data ?? []).map((item) => String(item.exercise_id))
  );
}

// Fetch completion dates for the signed-in user's streak and weekly activity.
export async function getExerciseCompletionDates(): Promise<string[]> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    console.error("Failed to get user for practice history:", authError.message);
    throw new Error(authError.message);
  }

  if (!user) {
    return [];
  }

  const { data, error } = await supabase
    .from("exercise_completions")
    .select("completed_at")
    .eq("user_id", user.id)
    .not("completed_at", "is", null)
    .order("completed_at", { ascending: true });

  if (error) {
    console.error("Failed to fetch practice history:", error.message);
    throw new Error(error.message);
  }

  return (data ?? []).map((completion) => {
    if (
      typeof completion.completed_at !== "string" ||
      Number.isNaN(Date.parse(completion.completed_at))
    ) {
      throw new Error("A saved practice has an invalid completion date.");
    }

    return completion.completed_at;
  });
}

// Save completion after the session is genuinely completed.
export async function markExerciseCompleted(params: {
  exerciseId: string;
  startedAt: string;
  durationSeconds: number;
}): Promise<string> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    throw new Error(authError.message);
  }

  if (!user) {
    throw new Error("Please log in to save your practice progress.");
  }

  if (
    !params.exerciseId ||
    !Number.isFinite(params.durationSeconds) ||
    params.durationSeconds <= 0
  ) {
    throw new Error("Invalid exercise or duration.");
  }

  const startedAtDate = new Date(params.startedAt);

  if (
    Number.isNaN(startedAtDate.getTime()) ||
    startedAtDate.getTime() > Date.now()
  ) {
    throw new Error("Invalid session start time.");
  }

  // Do not create another completed record for a locked exercise.
  const { data: existing, error: existingError } = await supabase
    .from("exercise_completions")
    .select("completed_at")
    .eq("user_id", user.id)
    .eq("exercise_id", params.exerciseId)
    .not("completed_at", "is", null)
    .limit(1);

  if (existingError) {
    throw new Error(existingError.message);
  }

  if (existing && existing.length > 0) {
    const completedAt = existing[0].completed_at;
    if (!completedAt) {
      throw new Error("Saved completion record is missing its completion time.");
    }
    return completedAt;
  }

  const completedAt = new Date().toISOString();
  const { error } = await supabase
    .from("exercise_completions")
    .insert({
      user_id: user.id,
      exercise_id: params.exerciseId,
      started_at: startedAtDate.toISOString(),
      completed_at: completedAt,
      duration_seconds: Math.round(params.durationSeconds),
    });

  if (error) {
    console.error("Failed to save completion:", error.message);
    throw new Error(error.message);
  }

  return completedAt;
}
