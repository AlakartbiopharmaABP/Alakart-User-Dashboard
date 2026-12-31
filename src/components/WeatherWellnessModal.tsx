import { useEffect, useState, type FormEvent, type MouseEvent as ReactMouseEvent } from "react";
import {
  AlertTriangle,
  Coffee,
  CupSoda,
  HeartPulse,
  MapPin,
  Moon,
  Radio,
  RefreshCw,
  Utensils,
  Wind,
  X,
  type LucideIcon,
} from "lucide-react";
import { getCurrentUser } from "../services/homeService";
import {
  formatDosha,
  getDoshaProfile,
  type Dosha,
  type DoshaProfile,
} from "../services/doshaAssessment";
import {
  getWeatherWellnessRule,
  type WeatherWellnessRule,
} from "../services/weatherWellnessService";
import type { CurrentWeather } from "../services/weatherService";

type WeatherWellnessModalProps = {
  weather: CurrentWeather | null;
  weatherLoading: boolean;
  weatherError: string;
  weatherNotice: string;
  showCityPicker: boolean;
  citySearch: string;
  citySearchLoading: boolean;
  onCitySearch: (event: FormEvent<HTMLFormElement>) => void;
  onCitySearchChange: (value: string) => void;
  onRefresh: () => void;
  onClose: () => void;
};

type WellnessTileId =
  | "breakfast"
  | "lunch"
  | "dinner"
  | "drinks"
  | "health"
  | "wellness";

type WellnessTile = {
  id: WellnessTileId;
  title: string;
  icon: LucideIcon;
  emptyText: string;
};

type WeatherWellnessData = {
  weather: CurrentWeather;
  profile: DoshaProfile | null;
  rule: WeatherWellnessRule | null;
  error: string;
  message: string;
  fetchedAt: Date | null;
};

const WELLNESS_TILES: WellnessTile[] = [
  {
    id: "breakfast",
    title: "Breakfast",
    icon: Coffee,
    emptyText: "No breakfast recommendation is available for this weather and profile.",
  },
  {
    id: "lunch",
    title: "Lunch",
    icon: Utensils,
    emptyText: "No lunch recommendation is available for this weather and profile.",
  },
  {
    id: "dinner",
    title: "Dinner",
    icon: Moon,
    emptyText: "No dinner recommendation is available for this weather and profile.",
  },
  {
    id: "drinks",
    title: "Drinks",
    icon: CupSoda,
    emptyText: "No drink recommendation is available for this weather and profile.",
  },
  {
    id: "health",
    title: "Health Tip",
    icon: HeartPulse,
    emptyText: "No health tip is available from the matched weather rule.",
  },
  {
    id: "wellness",
    title: "Wellness Suggestion",
    icon: Wind,
    emptyText: "No wellness recommendation is available from the matched weather rule.",
  },
];

const DOSHA_CHIPS: { label: string; value: Dosha | "tridoshic" }[] = [
  { label: "Pitta", value: "pitta" },
  { label: "Vata", value: "vata" },
  { label: "Kapha", value: "kapha" },
  { label: "Tridoshic", value: "tridoshic" },
];

export default function WeatherWellnessModal({
  weather,
  weatherLoading,
  weatherError,
  weatherNotice,
  showCityPicker,
  citySearch,
  citySearchLoading,
  onCitySearch,
  onCitySearchChange,
  onRefresh,
  onClose,
}: WeatherWellnessModalProps) {
  const [view, setView] = useState<"summary" | "plan">("summary");
  const [wellnessData, setWellnessData] = useState<WeatherWellnessData | null>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    let isCurrent = true;

    if (!weather) {
      return () => {
        isCurrent = false;
      };
    }

    const currentWeather = weather;
    async function loadRecommendation() {
      let profile: DoshaProfile | null = null;

      try {
        const user = await getCurrentUser();
        if (!isCurrent) return;
        if (!user) {
          setWellnessData({
            weather: currentWeather,
            profile: null,
            rule: null,
            error: "",
            message: "Sign in to view recommendations based on your saved Dosha profile.",
            fetchedAt: null,
          });
          return;
        }

        profile = await getDoshaProfile(user.id);
        if (!isCurrent) return;

        if (!profile.primary_dosha) {
          setWellnessData({
            weather: currentWeather,
            profile,
            rule: null,
            error: "",
            message: "No saved Dosha profile was found. Complete your Dosha Assessment to see matched guidance.",
            fetchedAt: null,
          });
          return;
        }

        const matchedRule = await getWeatherWellnessRule(
          currentWeather.temperatureC,
          profile.primary_dosha,
        );
        if (!isCurrent) return;

        setWellnessData({
          weather: currentWeather,
          profile,
          rule: matchedRule,
          error: "",
          message: matchedRule
            ? ""
            : "No matching wellness rule is available for these conditions and your Dosha profile.",
          fetchedAt: new Date(),
        });
      } catch (error) {
        if (!isCurrent) return;
        console.error("Weather wellness recommendation load error:", error);
        setWellnessData({
          weather: currentWeather,
          profile,
          rule: null,
          error: error instanceof Error
            ? error.message
            : "Unable to load your weather wellness recommendation.",
          message: "",
          fetchedAt: null,
        });
      }
    }

    void loadRecommendation();
    return () => {
      isCurrent = false;
    };
  }, [weather]);

  const currentWellnessData =
    weather && wellnessData?.weather === weather ? wellnessData : null;
  const visibleRule = currentWellnessData?.rule ?? null;
  const visibleDoshaProfile = currentWellnessData?.profile ?? null;
  const isWellnessLoading = Boolean(weather && !currentWellnessData);
  const isDataLoading = weatherLoading || isWellnessLoading;
  const visibleWellnessError = currentWellnessData?.error ?? "";
  const visibleWellnessMessage = currentWellnessData?.message ?? "";
  const primaryDosha = visibleDoshaProfile?.primary_dosha ?? null;
  const secondaryDosha = visibleDoshaProfile?.secondary_dosha ?? null;

  function isDoshaActive(value: Dosha | "tridoshic") {
    if (value === "tridoshic") {
      return (primaryDosha as string | null) === "tridoshic";
    }
    return value === primaryDosha || value === secondaryDosha;
  }

  function closeFromBackdrop(event: ReactMouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget) onClose();
  }

  function getTileRecommendation(tile: WellnessTile) {
    if (!visibleRule) {
      return visibleWellnessError
        ? "Recommendation data could not be loaded."
        : visibleWellnessMessage || "No matching weather rule is available.";
    }

    const recommendations: Record<WellnessTileId, string | null> = {
      breakfast: visibleRule.diet_breakfast,
      lunch: visibleRule.diet_lunch,
      dinner: visibleRule.diet_dinner,
      drinks: visibleRule.diet_drinks,
      health: visibleRule.diet_tip,
      wellness: visibleRule.recommendation_text,
    };
    const recommendation = recommendations[tile.id];
    return recommendation?.trim() ? recommendation : tile.emptyText;
  }

  return (
    <>
      <style>{`
        .ww-overlay {
          position: fixed;
          inset: 0;
          z-index: 120;
          display: grid;
          place-items: center;
          overflow-y: auto;
          padding: 18px;
          background: rgba(15, 29, 19, .48);
          backdrop-filter: blur(3px);
          animation: ww-fade-in .16s ease-out;
        }
        .ww-dialog {
          width: min(100%, 520px);
          max-height: calc(100dvh - 36px);
          overflow-y: auto;
          border: 1px solid #dce5dd;
          border-radius: 12px;
          background: #fff;
          font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          box-shadow: 0 16px 42px rgba(19, 42, 26, .2);
          animation: ww-rise-in .2s ease-out;
        }
        .ww-dialog.plan { width: min(100%, 920px); }
        .ww-summary-header {
          display: flex;
          min-height: 56px;
          align-items: center;
          gap: 10px;
          padding: 12px 17px;
          border-bottom: 1px solid #d8e8dc;
          background: #eaf5ed;
        }
        .ww-summary-heading {
          display: flex;
          flex: 1;
          align-items: center;
          gap: 8px;
          min-width: 0;
          color: #205b35;
          font-size: 16px;
          font-weight: 750;
        }
        .ww-summary-heading svg { flex: 0 0 auto; }
        .ww-radar {
          position: relative;
          display: grid;
          width: 42px;
          height: 36px;
          flex: 0 0 42px;
          place-items: center;
          color: #267345;
        }
        .ww-radar::before, .ww-radar::after {
          position: absolute;
          inset: 1px 5px;
          border: 1px solid rgba(48, 132, 74, .35);
          border-radius: 50%;
          content: "";
          animation: ww-pulse 1.8s ease-out infinite;
        }
        .ww-radar::after { animation-delay: .9s; }
        .ww-radar svg { position: relative; z-index: 1; }
        .ww-summary-body { display: grid; gap: 11px; padding: 16px 18px 18px; }
        .ww-summary-weather { display: grid; gap: 5px; text-align: center; }
        .ww-summary-location {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          color: #28372d;
          font-size: 16px;
          font-weight: 750;
          line-height: 1.4;
          overflow-wrap: anywhere;
        }
        .ww-summary-location svg { flex: 0 0 auto; color: #408052; }
        .ww-summary-weather p { margin: 0; color: #607066; font-size: 14px; }
        .ww-summary-status {
          margin: 0;
          color: #66746a;
          font-size: 13px;
          line-height: 1.45;
          text-align: center;
        }
        .ww-summary-status.error { color: #a2382a; }
        .ww-alert {
          display: flex;
          align-items: flex-start;
          gap: 7px;
          padding: 9px 11px;
          border: 1px solid #f4e3a9;
          border-radius: 8px;
          background: #fff3c9;
          color: #725b1c;
          font-size: 11px;
          line-height: 1.5;
        }
        .ww-alert svg { flex: 0 0 auto; margin-top: 1px; color: #c28a12; }
        .ww-alert strong { font-weight: 800; }
        .ww-summary-copy {
          margin: 0;
          color: #3e4a40;
          font-size: 13px;
          line-height: 1.5;
          text-align: center;
        }
        .ww-summary-copy.empty { color: #768178; }
        .ww-summary-primary, .ww-summary-secondary, .ww-plan-close-action {
          display: flex;
          width: 100%;
          align-items: center;
          justify-content: center;
          gap: 6px;
          border-radius: 8px;
          cursor: pointer;
          font-family: inherit;
          font-weight: 750;
        }
        .ww-summary-primary {
          min-height: 50px;
          flex-direction: column;
          gap: 2px;
          padding: 8px 14px;
          border: 1px solid #17633a;
          background: #17633a;
          color: #fff;
          font-size: 13px;
        }
        .ww-summary-primary:hover:not(:disabled), .ww-plan-close-action:hover { background: #0e4d2a; }
        .ww-summary-primary small { color: #e1efe4; font-size: 11px; font-weight: 500; }
        .ww-summary-primary:disabled { opacity: .52; cursor: not-allowed; }
        .ww-summary-secondary {
          min-height: 38px;
          padding: 7px 12px;
          border: 1px solid #dce3dd;
          background: #fff;
          color: #39483d;
          font-size: 12px;
        }
        .ww-summary-secondary:hover { background: #f6f9f6; }
        .ww-retry {
          justify-self: center;
          padding: 6px 10px;
          border: 0;
          background: transparent;
          color: #23643a;
          cursor: pointer;
          font: inherit;
          font-size: 12px;
          font-weight: 700;
        }
        .ww-retry:disabled { opacity: .55; cursor: wait; }
        .ww-city-form { display: flex; gap: 6px; }
        .ww-city-form input {
          width: 0;
          flex: 1;
          min-width: 0;
          min-height: 38px;
          padding: 0 11px;
          border: 1px solid #dbe5dc;
          border-radius: 6px;
          font: inherit;
          font-size: 13px;
        }
        .ww-city-form button {
          padding: 0 12px;
          border: 1px solid #d3e2d5;
          border-radius: 6px;
          background: #f8fbf8;
          color: #315a3d;
          cursor: pointer;
          font: inherit;
          font-size: 12px;
          font-weight: 700;
        }
        .ww-city-form button:disabled { opacity: .55; cursor: wait; }

        .ww-plan-header {
          position: relative;
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto 34px;
          align-items: start;
          gap: 12px;
          padding: 17px 18px;
          border-bottom: 1px solid #d8e8dc;
          background: #eaf5ed;
        }
        .ww-plan-title {
          align-self: center;
          min-width: 0;
          color: #205b35;
          font-size: 18px;
          font-weight: 780;
          line-height: 1.35;
        }
        .ww-live-control { display: grid; justify-items: end; gap: 4px; }
        .ww-fetch {
          display: inline-flex;
          min-height: 31px;
          align-items: center;
          justify-content: center;
          gap: 5px;
          padding: 5px 9px;
          border: 1px solid #9cc9a5;
          border-radius: 6px;
          background: #f7fbf7;
          color: #285d38;
          cursor: pointer;
          font: inherit;
          font-size: 12px;
          font-weight: 750;
          white-space: nowrap;
        }
        .ww-fetch:hover:not(:disabled) { background: #fff; }
        .ww-fetch:disabled { opacity: .6; cursor: wait; }
        .ww-live-location {
          max-width: 270px;
          color: #5c6e60;
          font-size: 11px;
          text-align: right;
        }
        .ww-plan-close {
          display: grid;
          width: 30px;
          height: 30px;
          place-items: center;
          border: 0;
          border-radius: 50%;
          background: transparent;
          color: #49604f;
          cursor: pointer;
        }
        .ww-plan-close:hover { background: #dcecdf; }
        .ww-plan-body { display: grid; gap: 12px; padding: 16px 18px 14px; }
        .ww-dosha-panel {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
        }
        .ww-dosha-panel h3 {
          margin: 0;
          color: #35463a;
          font-size: 14px;
          font-weight: 750;
        }
        .ww-dosha-chips { display: flex; flex-wrap: wrap; gap: 5px; }
        .ww-dosha-chip {
          display: inline-flex;
          min-height: 28px;
          align-items: center;
          gap: 4px;
          padding: 4px 10px;
          border: 1px solid #d9e3da;
          border-radius: 20px;
          background: #f4f7f4;
          color: #59665c;
          font-size: 12px;
          font-weight: 650;
        }
        .ww-dosha-chip.active {
          border-color: #21653b;
          background: #21653b;
          color: #fff;
        }
        .ww-alert.plan { padding: 10px 12px; font-size: 12px; }
        .ww-alert-copy { display: grid; gap: 2px; min-width: 0; }
        .ww-notification {
          color: #795f20;
          font-size: 11px;
          font-weight: 650;
        }
        .ww-content-note {
          margin: -3px 0 0;
          color: #69766c;
          font-size: 11px;
          line-height: 1.5;
        }
        .ww-diet-limit {
          margin: 0;
          padding: 8px 10px;
          border-left: 3px solid #78a875;
          border-radius: 6px;
          background: #f4f8f2;
          color: #526354;
          font-size: 12px;
          line-height: 1.5;
        }
        .ww-plan-message {
          margin: 0;
          padding: 8px 10px;
          border: 1px solid #e6ebe5;
          border-radius: 7px;
          background: #f8faf8;
          color: #66736a;
          font-size: 12px;
          line-height: 1.5;
        }
        .ww-plan-message.error { border-color: #f0d7d2; background: #fff4f1; color: #9c3d31; }
        .ww-card-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 10px;
        }
        .ww-plan-card {
          display: grid;
          align-content: start;
          gap: 7px;
          min-width: 0;
          min-height: 124px;
          padding: 12px;
          border: 1px solid #dce5dd;
          border-radius: 9px;
          background: #fff;
        }
        .ww-card-heading {
          display: flex;
          align-items: center;
          gap: 6px;
          color: #285c39;
        }
        .ww-card-heading svg { flex: 0 0 auto; }
        .ww-card-heading h4 { margin: 0; color: #2e4434; font-size: 13px; font-weight: 780; }
        .ww-card-copy {
          margin: 0;
          color: #5d695f;
          font-size: 12px;
          line-height: 1.5;
          overflow-wrap: anywhere;
          white-space: pre-wrap;
        }
        .ww-plan-actions {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
        }
        .ww-plan-close-action {
          width: auto;
          min-width: 220px;
          min-height: 40px;
          padding: 7px 12px;
          border: 1px solid #17633a;
          background: #17633a;
          color: #fff;
          font-size: 13px;
        }
        .ww-spinner {
          display: inline-block;
          width: 12px;
          height: 12px;
          border: 2px solid #d9e8dc;
          border-top-color: #287044;
          border-radius: 50%;
          animation: ww-spin .75s linear infinite;
          vertical-align: -2px;
        }
        @keyframes ww-spin { to { transform: rotate(360deg); } }
        @keyframes ww-pulse {
          0% { transform: scale(.6); opacity: .8; }
          100% { transform: scale(1.35); opacity: 0; }
        }
        @keyframes ww-fade-in { from { opacity: 0; } to { opacity: 1; } }
        @keyframes ww-rise-in { from { opacity: 0; transform: translateY(7px); } to { opacity: 1; transform: translateY(0); } }
        @media (max-width: 650px) {
          .ww-overlay { padding: 10px; }
          .ww-dialog.plan { width: min(100%, 540px); }
          .ww-plan-header { grid-template-columns: minmax(0, 1fr) 32px; gap: 8px; padding: 12px; }
          .ww-plan-title { grid-column: 1; grid-row: 1; font-size: 15px; }
          .ww-live-control { grid-column: 1; grid-row: 2; justify-items: start; }
          .ww-plan-close { grid-column: 2; grid-row: 1; }
          .ww-live-location { max-width: 100%; text-align: left; }
          .ww-plan-body { padding: 13px; }
          .ww-card-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; }
        }
        @media (max-width: 420px) {
          .ww-overlay { padding: 7px; }
          .ww-dialog { max-height: calc(100dvh - 14px); }
          .ww-dialog.plan { max-height: calc(100dvh - 14px); }
          .ww-card-grid { grid-template-columns: minmax(0, 1fr); }
          .ww-plan-card { min-height: 84px; }
          .ww-dosha-panel { align-items: flex-start; flex-direction: column; }
          .ww-plan-close-action { width: 100%; }
        }
        @media (prefers-reduced-motion: reduce) {
          .ww-overlay, .ww-dialog { animation: none; }
          .ww-radar::before, .ww-radar::after, .ww-spinner { animation: none; }
        }
      `}</style>

      <div className="ww-overlay" onMouseDown={closeFromBackdrop}>
        <section
          className={`ww-dialog${view === "plan" ? " plan" : ""}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby={view === "summary" ? "ww-title" : undefined}
          aria-label={view === "plan" ? "Weather and Dosha personalized plan" : undefined}
          aria-busy={weatherLoading || isWellnessLoading}
        >
          {view === "summary" ? (
            <>
              <header className="ww-summary-header">
                <h2 className="ww-summary-heading" id="ww-title">
                  <MapPin size={16} aria-hidden="true" />
                  Live Location &amp; Weather Detected
                </h2>
                <span className="ww-radar" aria-hidden="true"><Radio size={19} /></span>
              </header>

              <div className="ww-summary-body">
                <div className="ww-summary-weather">
                  {weather ? (
                    <>
                      <strong className="ww-summary-location">
                        <MapPin size={13} aria-hidden="true" />
                        {weather.location.name}
                      </strong>
                      <p>
                        {weather.temperatureC.toFixed(1)}°C ({weather.condition})
                        {primaryDosha
                          ? ` · ${formatDosha(primaryDosha)} Profile`
                          : isWellnessLoading
                            ? " · Loading Dosha profile…"
                            : ""}
                      </p>
                    </>
                  ) : (
                    <p className={`ww-summary-status${weatherError ? " error" : ""}`} role={weatherError ? "alert" : "status"}>
                      {weatherLoading
                        ? <><span className="ww-spinner" aria-hidden="true" /> Detecting your location and fetching live weather…</>
                        : weatherError || "Current weather is unavailable. Try again to fetch live conditions."}
                    </p>
                  )}
                  {visibleWellnessError && <p className="ww-summary-status error" role="alert">{visibleWellnessError}</p>}
                  {weatherNotice && <p className="ww-summary-status" role="status">{weatherNotice}</p>}
                </div>

                {visibleRule ? (
                  <div className="ww-alert" role="status">
                    <AlertTriangle size={12} aria-hidden="true" />
                    <span>
                      <strong>{visibleRule.alert_level || "Weather alert"}</strong>
                      {" · Safety Override: "}
                      {visibleRule.safety_override || "Not provided by the matched rule."}
                    </span>
                  </div>
                ) : (
                  <div className="ww-alert" role="status">
                    <AlertTriangle size={12} aria-hidden="true" />
                    <span>
                      {isDataLoading
                        ? "Checking weather safety guidance…"
                        : visibleWellnessError
                          ? "Weather safety guidance could not be loaded."
                          : weather
                            ? "No matching weather alert or safety override is available."
                            : "Weather alert and safety override will appear when a matching rule is available."}
                    </span>
                  </div>
                )}

                <p className={`ww-summary-copy${visibleRule?.recommendation_text ? "" : " empty"}`}>
                  {isDataLoading
                    ? "Loading your saved Dosha profile and matching guidance…"
                    : visibleRule?.recommendation_text
                      || visibleWellnessMessage
                      || "No personalized wellness message is available for the current conditions."}
                </p>

                {weatherError && !weather && (
                  <button type="button" className="ww-retry" onClick={onRefresh} disabled={weatherLoading}>
                    <RefreshCw size={12} aria-hidden="true" /> Retry current location
                  </button>
                )}

                {showCityPicker && (
                  <form className="ww-city-form" onSubmit={onCitySearch}>
                    <input
                      aria-label="City for weather"
                      placeholder="Enter a city"
                      value={citySearch}
                      onChange={(event) => onCitySearchChange(event.target.value)}
                      required
                    />
                    <button type="submit" disabled={citySearchLoading}>
                      {citySearchLoading ? "Searching…" : "Use this city"}
                    </button>
                  </form>
                )}

                <button
                  type="button"
                  className="ww-summary-primary"
                  onClick={() => setView("plan")}
                  disabled={!weather || weatherLoading}
                >
                  <span>Wellness 360</span>
                  <small>View Today&apos;s Complete Diet Plan</small>
                </button>
                <button type="button" className="ww-summary-secondary" onClick={onClose}>
                  Keep Current Location
                </button>
              </div>
            </>
          ) : (
            <>
              <header className="ww-plan-header">
              <h2 className="ww-plan-title">Weather &amp; Dosha Personalized Plan</h2>
                <div className="ww-live-control">
                  <button type="button" className="ww-fetch" onClick={onRefresh} disabled={weatherLoading}>
                    {weatherLoading
                      ? <span className="ww-spinner" aria-hidden="true" />
                      : <MapPin size={12} aria-hidden="true" />}
                    Fetch Live Location
                  </button>
                  <span className="ww-live-location">
                    {weather
                      ? `${weather.location.name} · ${weather.temperatureC.toFixed(1)}°C · ${weather.condition}`
                      : weatherLoading
                        ? "Detecting your current location…"
                        : weatherError || "Location and weather unavailable"}
                  </span>
                </div>
                <button type="button" className="ww-plan-close" aria-label="Close Wellness 360" onClick={onClose}>
                  <X size={17} aria-hidden="true" />
                </button>
              </header>

              <div className="ww-plan-body">
                <section className="ww-dosha-panel" aria-label="Saved Dosha profile">
                  <h3>Your Ayurvedic Dosha Profile:</h3>
                  <div className="ww-dosha-chips">
                    {DOSHA_CHIPS.map(({ label, value }) => (
                      <span className={`ww-dosha-chip${isDoshaActive(value) ? " active" : ""}`} key={value}>
                        {isDoshaActive(value) && <span aria-hidden="true">✓</span>}
                        {label}
                      </span>
                    ))}
                  </div>
                  {!primaryDosha && (
                    <p className="ww-plan-message">
                      {isDataLoading
                        ? "Loading your saved Dosha profile…"
                        : visibleWellnessMessage || "No saved Dosha profile is available."}
                    </p>
                  )}
                </section>

                {visibleRule ? (
                  <div className="ww-alert plan" role="status">
                    <AlertTriangle size={14} aria-hidden="true" />
                    <div className="ww-alert-copy">
                      <span>
                        <strong>{visibleRule.alert_level || "Weather alert"}</strong>
                        {" · Safety Override: "}
                        {visibleRule.safety_override || "Not provided by the matched rule."}
                      </span>
                      {visibleRule.notification_title && <span className="ww-notification">{visibleRule.notification_title}</span>}
                    </div>
                  </div>
                ) : (
                  <p className={`ww-plan-message${visibleWellnessError ? " error" : ""}`} role={visibleWellnessError ? "alert" : "status"}>
                    {isDataLoading
                      ? <><span className="ww-spinner" aria-hidden="true" /> Loading weather rules…</>
                      : visibleWellnessError || visibleWellnessMessage || "No matching weather rule is available."}
                  </p>
                )}
                {visibleRule?.content_note && <p className="ww-content-note">Content note: {visibleRule.content_note}</p>}
                {visibleRule?.diet_limit && (
                  <p className="ww-diet-limit">
                    <strong>Dietary guidance:</strong> {visibleRule.diet_limit}
                  </p>
                )}

                {weatherError && !weather && (
                  <p className="ww-plan-message error" role="alert">{weatherError}</p>
                )}
                {weatherNotice && <p className="ww-plan-message" role="status">{weatherNotice}</p>}

                <div className="ww-card-grid">
                  {WELLNESS_TILES.map((tile) => {
                    const TileIcon = tile.icon;
                    const recommendation = getTileRecommendation(tile);
                    return (
                      <article className="ww-plan-card" key={tile.id}>
                        <header className="ww-card-heading">
                          <TileIcon size={16} aria-hidden="true" />
                          <h4>{tile.title}</h4>
                        </header>
                        <p className="ww-card-copy">
                          {isDataLoading
                            ? "Refreshing live weather and matched guidance…"
                            : recommendation}
                        </p>
                      </article>
                    );
                  })}
                </div>

                <div className="ww-plan-actions">
                  <button type="button" className="ww-plan-close-action" onClick={onClose}>
                    Close
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </>
  );
}
