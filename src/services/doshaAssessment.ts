import { supabase } from "../lib/supabase";

export const DOSHAS = ["vata", "pitta", "kapha"] as const;

export type Dosha = (typeof DOSHAS)[number];

const DOSHA_LABELS: Record<Dosha, string> = {
  vata: "Vata",
  pitta: "Pitta",
  kapha: "Kapha",
};

export function formatDosha(dosha: Dosha): string {
  return DOSHA_LABELS[dosha];
}

type DoshaOption = {
  dosha: Dosha;
  label: string;
};

type DoshaQuestion = {
  id: string;
  title: string;
  options: readonly DoshaOption[];
};

export const DOSHA_QUESTIONS = [
  {
    id: "bodyFrame",
    title: "Body frame",
    options: [
      { dosha: "vata", label: "Thin/light" },
      { dosha: "pitta", label: "Medium" },
      { dosha: "kapha", label: "Broad/solid" },
    ],
  },
  {
    id: "skinTendency",
    title: "Skin tendency",
    options: [
      { dosha: "vata", label: "Dry" },
      { dosha: "pitta", label: "Sensitive/warm" },
      { dosha: "kapha", label: "Smooth/oily" },
    ],
  },
  {
    id: "appetite",
    title: "Appetite",
    options: [
      { dosha: "vata", label: "Irregular" },
      { dosha: "pitta", label: "Strong" },
      { dosha: "kapha", label: "Moderate/slow" },
    ],
  },
  {
    id: "energy",
    title: "Energy",
    options: [
      { dosha: "vata", label: "Variable" },
      { dosha: "pitta", label: "Intense" },
      { dosha: "kapha", label: "Steady" },
    ],
  },
  {
    id: "sleep",
    title: "Sleep",
    options: [
      { dosha: "vata", label: "Light" },
      { dosha: "pitta", label: "Moderate" },
      { dosha: "kapha", label: "Deep" },
    ],
  },
  {
    id: "personality",
    title: "Personality",
    options: [
      { dosha: "vata", label: "Quick/creative" },
      { dosha: "pitta", label: "Focused/ambitious" },
      { dosha: "kapha", label: "Calm/patient" },
    ],
  },
] as const satisfies readonly DoshaQuestion[];

export type DoshaQuestionId = (typeof DOSHA_QUESTIONS)[number]["id"];
export type DoshaAnswers = Partial<Record<DoshaQuestionId, Dosha>>;
export type DoshaResult = {
  primaryDosha: Dosha;
  secondaryDosha: Dosha | null;
};
export type DoshaProfile = {
  primary_dosha: Dosha | null;
  secondary_dosha: Dosha | null;
};

function isDosha(value: unknown): value is Dosha {
  return DOSHAS.some((dosha) => dosha === value);
}

function readDoshaProfile(
  profile: { primary_dosha: unknown; secondary_dosha: unknown } | null
): DoshaProfile {
  if (!profile) {
    throw new Error("The existing profile record could not be found.");
  }
  if (
    (profile.primary_dosha !== null && !isDosha(profile.primary_dosha)) ||
    (profile.secondary_dosha !== null && !isDosha(profile.secondary_dosha))
  ) {
    throw new Error("The saved Dosha profile is invalid.");
  }
  return {
    primary_dosha: profile.primary_dosha,
    secondary_dosha: profile.secondary_dosha,
  };
}

export async function getDoshaProfile(userId: string): Promise<DoshaProfile> {
  if (!userId.trim()) {
    throw new Error("A signed-in user is required to access a Dosha profile.");
  }

  const { data, error } = await supabase
    .from("user_profiles")
    .select("primary_dosha, secondary_dosha")
    .eq("id", userId)
    .maybeSingle();

  if (error) throw error;
  return readDoshaProfile(data);
}

export async function saveDoshaResult(
  userId: string,
  result: DoshaResult
): Promise<DoshaProfile> {
  if (!userId.trim()) {
    throw new Error("A signed-in user is required to save a Dosha profile.");
  }
  if (
    !isDosha(result.primaryDosha) ||
    (result.secondaryDosha !== null && !isDosha(result.secondaryDosha))
  ) {
    throw new Error("A valid Dosha result is required.");
  }

  const { data, error } = await supabase
    .from("user_profiles")
    .update({
      primary_dosha: result.primaryDosha,
      secondary_dosha: result.secondaryDosha,
    })
    .eq("id", userId)
    .select("primary_dosha, secondary_dosha")
    .maybeSingle();

  if (error) throw error;
  return readDoshaProfile(data);
}

export function calculateDoshaResult(answers: DoshaAnswers): DoshaResult {
  const scores: Record<Dosha, number> = {
    vata: 0,
    pitta: 0,
    kapha: 0,
  };

  for (const question of DOSHA_QUESTIONS) {
    const answer = answers[question.id];
    if (!answer) {
      throw new Error("Please answer every Dosha assessment question.");
    }
    scores[answer] += 1;
  }

  const highestScore = Math.max(...DOSHAS.map((dosha) => scores[dosha]));
  const primaryDoshas = DOSHAS.filter(
    (dosha) => scores[dosha] === highestScore
  );
  const primaryDosha = primaryDoshas[0];
  if (primaryDoshas.length > 1) {
    return { primaryDosha, secondaryDosha: null };
  }

  const secondaryScore = Math.max(
    ...DOSHAS.filter((dosha) => dosha !== primaryDosha).map(
      (dosha) => scores[dosha]
    )
  );
  const secondaryDosha =
    secondaryScore > 0 && secondaryScore !== highestScore
      ? DOSHAS.find(
          (dosha) => dosha !== primaryDosha && scores[dosha] === secondaryScore
        ) ?? null
      : null;

  return { primaryDosha, secondaryDosha };
}
