import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  Building2,
  CalendarDays,
  FlaskConical,
  RefreshCw,
  Stethoscope,
  Wind,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import {
  getMyAppointments,
  type PatientAppointment,
} from "../services/clinicService";

type UpcomingAppointment = {
  appointment: PatientAppointment;
  date: Date;
};

type AppointmentContext = {
  userId: string;
  reloadKey: number;
  nextAppointment: UpcomingAppointment | null;
  error: string;
};

const UPCOMING_STATUSES = new Set([
  "approved",
  "booked",
  "confirmed",
  "scheduled",
]);

function getAppointmentDate(appointment: PatientAppointment) {
  const date = new Date(
    `${appointment.appointmentDate}T${appointment.startTime}`,
  );
  return Number.isNaN(date.getTime()) ? null : date;
}

function getNextAppointment(appointments: PatientAppointment[]) {
  const now = Date.now();
  return (
    appointments
      .map((appointment) => ({
        appointment,
        date: getAppointmentDate(appointment),
      }))
      .filter(
        (item): item is UpcomingAppointment =>
          item.date !== null &&
          item.date.getTime() > now &&
          UPCOMING_STATUSES.has(
            item.appointment.status.trim().toLowerCase().replace(/[\s-]+/g, "_"),
          ),
      )
      .sort((left, right) => left.date.getTime() - right.date.getTime())[0] ??
    null
  );
}

function formatAppointmentDate(date: Date) {
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }
  return "Appointment details are unavailable.";
}

const RECOMMENDATIONS = [
  {
    title: "Find a Doctor",
    description: "Discover approved clinic doctors and telemedicine options.",
    action: "Explore Clinics",
    path: "/clinics",
    icon: Stethoscope,
    tone: "care",
  },
  {
    title: "Find a Hospital",
    description: "Explore approved hospitals, facilities, and care teams.",
    action: "Explore Hospitals",
    path: "/hospitals",
    icon: Building2,
    tone: "hospital",
  },
  {
    title: "Book a Lab Test",
    description: "Browse diagnostic services and available lab tests.",
    action: "Browse Labs",
    path: "/labs",
    icon: FlaskConical,
    tone: "lab",
  },
  {
    title: "Explore Wellness",
    description: "Find breathing, yoga, and meditation practices.",
    action: "Explore Wellness",
    path: "/breathe-better",
    icon: Wind,
    tone: "wellness",
  },
];

export default function RecommendedForYou() {
  const navigate = useNavigate();
  const { user, isLoading: authLoading } = useAuth();
  const [appointmentContext, setAppointmentContext] =
    useState<AppointmentContext | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (authLoading || !user?.id) return;

    let isCurrent = true;
    const userId = user.id;

    getMyAppointments()
      .then((appointments) => {
        if (!isCurrent) return;
        setAppointmentContext({
          userId,
          reloadKey,
          nextAppointment: getNextAppointment(appointments),
          error: "",
        });
      })
      .catch((error: unknown) => {
        if (!isCurrent) return;
        const message = errorMessage(error);
        console.error("Recommendation appointment context unavailable:", message);
        setAppointmentContext({
          userId,
          reloadKey,
          nextAppointment: null,
          error: message,
        });
      });

    return () => {
      isCurrent = false;
    };
  }, [authLoading, user?.id, reloadKey]);

  const currentContext =
    appointmentContext &&
    user?.id === appointmentContext.userId &&
    appointmentContext.reloadKey === reloadKey
      ? appointmentContext
      : null;
  const contextLoading = authLoading || (Boolean(user?.id) && !currentContext);

  return (
    <section
      className="dashboard-recommendations"
      aria-labelledby="dashboard-recommendations-title"
    >
      <style>{`
        .dashboard-recommendations {
          margin: 0 0 34px;
          padding: clamp(16px, 2.2vw, 24px);
          border: 1px solid #e1ece3;
          border-radius: 24px;
          background:
            radial-gradient(ellipse at 100% 0%, rgba(218, 239, 222, .58), transparent 40%),
            linear-gradient(145deg, #f1f8f3, #f9fbf9 68%);
          box-shadow: 0 8px 24px rgba(34, 78, 47, .045);
        }

        .dashboard-recommendations-heading {
          margin-bottom: 17px;
        }

        .dashboard-recommendations-heading h2 {
          margin: 0;
          color: #183d26;
          font-size: clamp(22px, 2.4vw, 28px);
          font-weight: 750;
          letter-spacing: -.6px;
        }

        .dashboard-recommendations-heading p {
          margin: 6px 0 0;
          color: #68786d;
          font-size: 13px;
          line-height: 1.55;
        }

        .dashboard-recommendations-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 14px;
        }

        .dashboard-recommendation-card {
          display: flex;
          min-width: 0;
          min-height: 172px;
          flex-direction: column;
          padding: 16px;
          border: 1px solid #e3ebe2;
          border-radius: 16px;
          background: #fff;
          box-shadow: 0 5px 18px rgba(29, 52, 35, .045);
          transition: transform .2s ease, box-shadow .2s ease, border-color .2s ease;
        }

        .dashboard-recommendation-card:hover {
          transform: translateY(-3px);
          border-color: #c9ddca;
          box-shadow: 0 12px 25px rgba(29, 52, 35, .09);
        }

        .dashboard-recommendation-header {
          display: flex;
          align-items: center;
          gap: 10px;
          margin-bottom: 13px;
        }

        .dashboard-recommendation-icon {
          display: grid;
          flex: 0 0 39px;
          width: 39px;
          height: 39px;
          place-items: center;
          border-radius: 12px;
          background: #eaf5ed;
          color: #287044;
        }

        .dashboard-recommendation-icon.hospital {
          background: #eaf2fa;
          color: #456f9c;
        }

        .dashboard-recommendation-icon.lab {
          background: #f2edfa;
          color: #6a5799;
        }

        .dashboard-recommendation-icon.wellness {
          background: #e9f4f3;
          color: #397b71;
        }

        .dashboard-recommendation-header h3 {
          margin: 0;
          color: #21422f;
          font-size: 14px;
          font-weight: 750;
        }

        .dashboard-recommendation-card > p {
          flex: 1;
          margin: 0;
          color: #65756a;
          font-size: 11px;
          line-height: 1.55;
        }

        .dashboard-recommendation-context {
          display: flex;
          align-items: flex-start;
          gap: 5px;
          margin-top: 8px;
          color: #4a7655;
          font-size: 10px;
          line-height: 1.4;
        }

        .dashboard-recommendation-context svg {
          flex: 0 0 auto;
          margin-top: 1px;
        }

        .dashboard-recommendation-error {
          margin-top: 7px;
          color: #8c4a3e;
          font-size: 10px;
          line-height: 1.4;
        }

        .dashboard-recommendation-retry {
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

        .dashboard-recommendation-action {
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

        .dashboard-recommendation-action:focus-visible,
        .dashboard-recommendation-retry:focus-visible {
          outline: 3px solid #78ad82;
          outline-offset: 3px;
          border-radius: 5px;
        }

        .dashboard-recommendation-action svg {
          transition: transform .18s ease;
        }

        .dashboard-recommendation-action:hover svg {
          transform: translate(2px, -2px);
        }

        @media (max-width: 1000px) {
          .dashboard-recommendations-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 560px) {
          .dashboard-recommendations {
            padding: 15px;
            border-radius: 19px;
          }

          .dashboard-recommendations-grid {
            grid-template-columns: minmax(0, 1fr);
            gap: 12px;
          }

          .dashboard-recommendation-card {
            min-height: 155px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .dashboard-recommendation-card,
          .dashboard-recommendation-action svg {
            transition: none;
          }
        }
      `}</style>

      <header className="dashboard-recommendations-heading">
        <h2 id="dashboard-recommendations-title">Recommended For You</h2>
        <p>Explore care and wellness services available through Alakart.</p>
      </header>

      <div className="dashboard-recommendations-grid">
        {RECOMMENDATIONS.map(
          ({ title, description, action, path, icon: Icon, tone }) => (
            <article className="dashboard-recommendation-card" key={path}>
              <header className="dashboard-recommendation-header">
                <span
                  className={`dashboard-recommendation-icon ${tone}`}
                  aria-hidden="true"
                >
                  <Icon size={20} />
                </span>
                <h3>{title}</h3>
              </header>

              <p>{description}</p>

              {path === "/clinics" && currentContext?.nextAppointment && (
                <span className="dashboard-recommendation-context">
                  <CalendarDays size={13} aria-hidden="true" />
                  Next appointment
                  {currentContext.nextAppointment.appointment.doctorName
                    ? ` with ${currentContext.nextAppointment.appointment.doctorName}`
                    : ""}
                  {" · "}
                  {formatAppointmentDate(currentContext.nextAppointment.date)}
                </span>
              )}

              {path === "/clinics" && contextLoading && (
                <span
                  className="dashboard-recommendation-context"
                  role="status"
                >
                  Checking appointment details…
                </span>
              )}

              {path === "/clinics" && currentContext?.error && (
                <div className="dashboard-recommendation-error" role="status">
                  Showing general recommendations; appointment details are unavailable.
                  <button
                    className="dashboard-recommendation-retry"
                    type="button"
                    onClick={() => setReloadKey((key) => key + 1)}
                  >
                    <RefreshCw size={12} aria-hidden="true" />
                    Retry
                  </button>
                </div>
              )}

              <button
                className="dashboard-recommendation-action"
                type="button"
                onClick={() => navigate(path)}
              >
                {action}
                <ArrowUpRight size={14} aria-hidden="true" />
              </button>
            </article>
          ),
        )}
      </div>
    </section>
  );
}
