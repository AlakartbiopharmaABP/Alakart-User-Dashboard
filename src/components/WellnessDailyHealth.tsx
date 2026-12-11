import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  BellRing,
  Clock3,
  HeartPulse,
  Lightbulb,
  RefreshCw,
  Wind,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import {
  getBreathingExercises,
  type BreathingExercise,
} from "../services/breatheBetterService";
import { getMedicineReminders } from "../services/homeService";
import type { MedicineReminder } from "../types/home";

type WellnessResult = {
  userId: string;
  reloadKey: number;
  reminders: MedicineReminder[] | null;
  tipExercise: BreathingExercise | null;
  reminderError: string;
  tipError: string;
};

function getErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error) return error.message;
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }
  return fallback;
}

function formatReminderTime(reminder: MedicineReminder) {
  const { time_hour: hour, time_minute: minute } = reminder;
  if (
    !Number.isInteger(hour) ||
    !Number.isInteger(minute) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return "Time not available";
  }

  const hour12 = hour % 12 || 12;
  return `${hour12}:${String(minute).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

function frequencyLabel(reminder: MedicineReminder) {
  const frequency = reminder.frequency?.trim().toLowerCase();
  if (frequency === "daily") return "Daily";
  if (frequency === "weekly") return "Weekly";
  if (frequency === "custom") return "Custom schedule";
  return "Schedule not available";
}

function getTipContent(exercise: BreathingExercise | null) {
  if (!exercise) return "Take a moment to focus on your breathing.";

  const content = [
    ...(exercise.benefits ?? []),
    ...(exercise.instructions ?? []),
    exercise.description ?? "",
  ]
    .map((text) =>
      text
        .replace(/(?:https?:\/\/|www\.)\S+/gi, "")
        .replace(/\s+/g, " ")
        .trim()
        .replace(/[:\-–—]\s*$/, ""),
    )
    .find(Boolean);

  return content || "Take a moment to focus on your breathing.";
}

export default function WellnessDailyHealth() {
  const navigate = useNavigate();
  const { user, isLoading: authLoading } = useAuth();
  const [result, setResult] = useState<WellnessResult | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (authLoading || !user?.id) return;

    let isCurrent = true;
    const userId = user.id;

    Promise.allSettled([
      getMedicineReminders(userId),
      getBreathingExercises(),
    ]).then(([remindersResult, exercisesResult]) => {
      if (!isCurrent) return;

      const reminderError =
        remindersResult.status === "rejected"
          ? getErrorMessage(
              remindersResult.reason,
              "Unable to load your active reminders.",
            )
          : "";
      const tipError =
        exercisesResult.status === "rejected"
          ? getErrorMessage(
              exercisesResult.reason,
              "Unable to load published wellness practices.",
            )
          : "";

      if (reminderError) {
        console.error("Wellness reminders unavailable:", reminderError);
      }
      if (tipError) {
        console.error("Wellness practice content unavailable:", tipError);
      }

      const exercises =
        exercisesResult.status === "fulfilled"
          ? exercisesResult.value
          : [];
      const tipExercise =
        exercises.find((exercise) => !exercise.is_completed) ??
        exercises[0] ??
        null;

      setResult({
        userId,
        reloadKey,
        reminders:
          remindersResult.status === "fulfilled"
            ? remindersResult.value
            : null,
        tipExercise,
        reminderError,
        tipError,
      });
    });

    return () => {
      isCurrent = false;
    };
  }, [authLoading, user?.id, reloadKey]);

  const currentResult =
    result && user?.id === result.userId && result.reloadKey === reloadKey
      ? result
      : null;
  const isLoading = authLoading || (Boolean(user?.id) && !currentResult);
  const reminders = currentResult?.reminders ?? null;
  const tipExercise = currentResult?.tipExercise ?? null;

  function retry() {
    setReloadKey((key) => key + 1);
  }

  return (
    <section
      className="dashboard-wellness-daily"
      aria-labelledby="dashboard-wellness-daily-title"
    >
      <style>{`
        .dashboard-wellness-daily {
          margin: 0 0 34px;
          padding: clamp(16px, 2.2vw, 24px);
          border: 1px solid #e1ece3;
          border-radius: 24px;
          background:
            radial-gradient(ellipse at 100% 0%, rgba(218, 239, 222, .58), transparent 40%),
            linear-gradient(145deg, #f1f8f3, #f9fbf9 68%);
          box-shadow: 0 8px 24px rgba(34, 78, 47, .045);
        }

        .dashboard-wellness-heading {
          margin-bottom: 17px;
        }

        .dashboard-wellness-heading h2 {
          margin: 0;
          color: #183d26;
          font-size: clamp(22px, 2.4vw, 28px);
          font-weight: 750;
          letter-spacing: -.6px;
        }

        .dashboard-wellness-heading p {
          margin: 6px 0 0;
          color: #68786d;
          font-size: 13px;
          line-height: 1.55;
        }

        .dashboard-wellness-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 14px;
        }

        .dashboard-wellness-card {
          display: flex;
          min-width: 0;
          min-height: 182px;
          flex-direction: column;
          padding: 16px;
          border: 1px solid #e3ebe2;
          border-radius: 16px;
          background: #fff;
          box-shadow: 0 5px 18px rgba(29, 52, 35, .045);
          transition: transform .2s ease, box-shadow .2s ease, border-color .2s ease;
        }

        .dashboard-wellness-card:hover {
          transform: translateY(-3px);
          border-color: #c9ddca;
          box-shadow: 0 12px 25px rgba(29, 52, 35, .09);
        }

        .dashboard-wellness-card-header {
          display: flex;
          align-items: center;
          gap: 10px;
          margin-bottom: 13px;
        }

        .dashboard-wellness-icon {
          display: grid;
          flex: 0 0 38px;
          width: 38px;
          height: 38px;
          place-items: center;
          border-radius: 12px;
          background: #eaf5ed;
          color: #287044;
        }

        .dashboard-wellness-card:nth-child(2) .dashboard-wellness-icon {
          background: #e9f4f3;
          color: #397b71;
        }

        .dashboard-wellness-card:nth-child(3) .dashboard-wellness-icon {
          background: #f2edfa;
          color: #6a5799;
        }

        .dashboard-wellness-card:nth-child(4) .dashboard-wellness-icon {
          background: #fbf1e5;
          color: #a56d2c;
        }

        .dashboard-wellness-card-header h3 {
          margin: 0;
          color: #21422f;
          font-size: 13px;
          font-weight: 750;
          line-height: 1.35;
        }

        .dashboard-wellness-card-body {
          flex: 1;
          color: #65756a;
          font-size: 11px;
          line-height: 1.55;
        }

        .dashboard-wellness-card-body p {
          margin: 0;
        }

        .dashboard-wellness-tip-title {
          display: block;
          margin-bottom: 5px;
          color: #365341;
          font-size: 11px;
          font-weight: 730;
        }

        .dashboard-wellness-fallback {
          display: block;
          margin-top: 6px;
          color: #859087;
          font-size: 10px;
        }

        .dashboard-wellness-reminder-list {
          display: grid;
          gap: 8px;
        }

        .dashboard-wellness-reminder {
          display: flex;
          min-width: 0;
          align-items: center;
          gap: 8px;
        }

        .dashboard-wellness-reminder-icon {
          display: grid;
          flex: 0 0 28px;
          width: 28px;
          height: 28px;
          place-items: center;
          border-radius: 9px;
          background: #f4f0fa;
          color: #6a5799;
        }

        .dashboard-wellness-reminder-copy {
          flex: 1;
          min-width: 0;
        }

        .dashboard-wellness-reminder-copy strong,
        .dashboard-wellness-reminder-copy span {
          display: block;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .dashboard-wellness-reminder-copy strong {
          color: #3e4f43;
          font-size: 10px;
          font-weight: 730;
        }

        .dashboard-wellness-reminder-copy span {
          margin-top: 3px;
          color: #7a867d;
          font-size: 9px;
        }

        .dashboard-wellness-count {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          margin-bottom: 7px;
          color: #536e5b;
          font-size: 10px;
          font-weight: 720;
        }

        .dashboard-wellness-action {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          align-self: flex-start;
          margin-top: 13px;
          padding: 0;
          border: 0;
          background: transparent;
          color: #17613a;
          cursor: pointer;
          font: inherit;
          font-size: 10px;
          font-weight: 750;
        }

        .dashboard-wellness-action:focus-visible,
        .dashboard-wellness-retry:focus-visible {
          outline: 3px solid #78ad82;
          outline-offset: 3px;
          border-radius: 5px;
        }

        .dashboard-wellness-action svg {
          transition: transform .18s ease;
        }

        .dashboard-wellness-action:hover svg {
          transform: translate(2px, -2px);
        }

        .dashboard-wellness-retry {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          margin-top: 5px;
          padding: 0;
          border: 0;
          background: transparent;
          color: #8c4a3e;
          cursor: pointer;
          font: inherit;
          font-size: 10px;
          font-weight: 700;
        }

        .dashboard-wellness-error {
          color: #8c4a3e;
        }

        .dashboard-wellness-skeleton {
          min-height: 182px;
          border-radius: 16px;
          background: linear-gradient(100deg, #edf3ef 30%, #f7faf8 50%, #edf3ef 70%);
          background-size: 220% 100%;
          animation: dashboard-wellness-shimmer 1.35s linear infinite;
        }

        @keyframes dashboard-wellness-shimmer {
          to { background-position-x: -220%; }
        }

        @media (max-width: 980px) {
          .dashboard-wellness-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 560px) {
          .dashboard-wellness-daily {
            padding: 15px;
            border-radius: 19px;
          }

          .dashboard-wellness-grid {
            grid-template-columns: minmax(0, 1fr);
            gap: 12px;
          }

          .dashboard-wellness-card,
          .dashboard-wellness-skeleton {
            min-height: 160px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .dashboard-wellness-card,
          .dashboard-wellness-action svg {
            transition: none;
          }

          .dashboard-wellness-skeleton {
            animation: none;
          }
        }
      `}</style>

      <header className="dashboard-wellness-heading">
        <h2 id="dashboard-wellness-daily-title">Wellness &amp; Daily Health</h2>
        <p>Small steps and useful tools to support your everyday wellbeing.</p>
      </header>

      <div className="dashboard-wellness-grid">
        {isLoading ? (
          Array.from({ length: 4 }, (_, index) => (
            <span
              className="dashboard-wellness-skeleton"
              key={index}
              role="status"
              aria-label={index === 0 ? "Loading wellness information" : undefined}
            />
          ))
        ) : (
          <>
            <article className="dashboard-wellness-card">
              <header className="dashboard-wellness-card-header">
                <span className="dashboard-wellness-icon" aria-hidden="true">
                  <Lightbulb size={19} />
                </span>
                <h3>Daily Health Tips</h3>
              </header>
              <div className="dashboard-wellness-card-body">
                {tipExercise && (
                  <strong className="dashboard-wellness-tip-title">
                    {tipExercise.title}
                  </strong>
                )}
                <p>{getTipContent(tipExercise)}</p>
                {currentResult?.tipError && (
                  <span className="dashboard-wellness-fallback">
                    Published practice tips are unavailable; this is general wellness guidance.
                  </span>
                )}
                {currentResult?.tipError && (
                  <button
                    className="dashboard-wellness-retry"
                    type="button"
                    onClick={retry}
                  >
                    <RefreshCw size={12} aria-hidden="true" />
                    Retry tip
                  </button>
                )}
              </div>
              <button
                className="dashboard-wellness-action"
                type="button"
                onClick={() => navigate("/breathe-better")}
              >
                Explore wellness practices
                <ArrowUpRight size={14} aria-hidden="true" />
              </button>
            </article>

            <article className="dashboard-wellness-card">
              <header className="dashboard-wellness-card-header">
                <span className="dashboard-wellness-icon" aria-hidden="true">
                  <Wind size={19} />
                </span>
                <h3>Breathe Better</h3>
              </header>
              <div className="dashboard-wellness-card-body">
                <p>
                  Explore the breathing, yoga, and meditation practices available
                  in your Breathe Better module.
                </p>
              </div>
              <button
                className="dashboard-wellness-action"
                type="button"
                onClick={() => navigate("/breathe-better")}
              >
                Open Breathe Better
                <ArrowUpRight size={14} aria-hidden="true" />
              </button>
            </article>

            <article className="dashboard-wellness-card">
              <header className="dashboard-wellness-card-header">
                <span className="dashboard-wellness-icon" aria-hidden="true">
                  <BellRing size={19} />
                </span>
                <h3>Health Reminders</h3>
              </header>
              <div className="dashboard-wellness-card-body">
                {currentResult?.reminderError ? (
                  <div className="dashboard-wellness-error" role="alert">
                    <p>Reminders are unavailable right now.</p>
                    <button
                      className="dashboard-wellness-retry"
                      type="button"
                      onClick={retry}
                    >
                      <RefreshCw size={12} aria-hidden="true" />
                      Try again
                    </button>
                  </div>
                ) : !user?.id ? (
                  <p>Sign in to view your active reminders.</p>
                ) : reminders?.length ? (
                  <>
                    <span className="dashboard-wellness-count">
                      {reminders.length} active
                    </span>
                    <div className="dashboard-wellness-reminder-list">
                      {reminders.slice(0, 2).map((reminder) => (
                        <div
                          className="dashboard-wellness-reminder"
                          key={reminder.id}
                        >
                          <span className="dashboard-wellness-reminder-icon" aria-hidden="true">
                            <Clock3 size={14} />
                          </span>
                          <span className="dashboard-wellness-reminder-copy">
                            <strong title={reminder.medicine_name}>
                              {reminder.medicine_name}
                            </strong>
                            <span>
                              {formatReminderTime(reminder)} · {frequencyLabel(reminder)}
                            </span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <p>No active reminders yet. Add one to help keep your routine on track.</p>
                )}
              </div>
              <button
                className="dashboard-wellness-action"
                type="button"
                onClick={() => navigate("/reminders")}
              >
                Manage reminders
                <ArrowUpRight size={14} aria-hidden="true" />
              </button>
            </article>

            <article className="dashboard-wellness-card">
              <header className="dashboard-wellness-card-header">
                <span className="dashboard-wellness-icon" aria-hidden="true">
                  <HeartPulse size={19} />
                </span>
                <h3>Healthy Lifestyle</h3>
              </header>
              <div className="dashboard-wellness-card-body">
                <p>
                  Build a routine that feels manageable, with time for rest,
                  movement, and mindful breathing.
                </p>
              </div>
              <button
                className="dashboard-wellness-action"
                type="button"
                onClick={() => navigate("/dosha-assessment")}
              >
                Explore your wellness profile
                <ArrowUpRight size={14} aria-hidden="true" />
              </button>
            </article>
          </>
        )}
      </div>
    </section>
  );
}
