import { supabase } from "../lib/supabase";
import type { Dosha } from "./doshaAssessment";

export type WeatherWellnessRule = {
  temperature_c: number;
  dosha_profile: Dosha;
  alert_level: string | null;
  notification_title: string | null;
  recommendation_text: string | null;
  diet_breakfast: string | null;
  diet_lunch: string | null;
  diet_dinner: string | null;
  diet_drinks: string | null;
  diet_limit: string | null;
  diet_tip: string | null;
  safety_override: string | null;
  content_note: string | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function optionalText(value: unknown): string | null {
  if (typeof value === "string") return value.trim() ? value : null;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return String(value);
  return null;
}

export async function getWeatherWellnessRule(
  temperatureC: number,
  dosha: Dosha,
): Promise<WeatherWellnessRule | null> {
  if (!Number.isFinite(temperatureC)) {
    throw new Error("A valid temperature is required to load wellness rules.");
  }
  const temperatureForRules = Math.round(temperatureC);
  const { data, error } = await supabase
    .from("weather_wellness_rules")
    .select("temperature_c, dosha_profile, alert_level, notification_title, recommendation_text, diet_breakfast, diet_lunch, diet_dinner, diet_drinks, diet_limit, diet_tip, safety_override, content_note")
    .ilike("dosha_profile", dosha)
    .eq("temperature_c", temperatureForRules)
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;
  const matchedDosha =
    isRecord(data) && typeof data.dosha_profile === "string"
      ? data.dosha_profile.trim().toLowerCase()
      : "";
  if (
    !isRecord(data) ||
    typeof data.temperature_c !== "number" ||
    matchedDosha !== dosha
  ) {
    throw new Error("The matching weather wellness rule is invalid.");
  }

  return {
    temperature_c: data.temperature_c,
    dosha_profile: dosha,
    alert_level: optionalText(data.alert_level),
    notification_title: optionalText(data.notification_title),
    recommendation_text: optionalText(data.recommendation_text),
    diet_breakfast: optionalText(data.diet_breakfast),
    diet_lunch: optionalText(data.diet_lunch),
    diet_dinner: optionalText(data.diet_dinner),
    diet_drinks: optionalText(data.diet_drinks),
    diet_limit: optionalText(data.diet_limit),
    diet_tip: optionalText(data.diet_tip),
    safety_override: optionalText(data.safety_override),
    content_note: optionalText(data.content_note),
  };
}
