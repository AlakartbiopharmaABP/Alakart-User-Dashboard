import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  Building2,
  CalendarDays,
  Clock3,
  RefreshCw,
  Stethoscope,
  Video,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import {
  getMyAppointments,
  type PatientAppointment,
} from "../services/clinicService";

type AppointmentWithDate = {
  appointment: PatientAppointment;
  date: Date;
};

const UPCOMING_STATUSES = new Set([
  "approved",
  "booked",
  "confirmed",
  "scheduled",
]);
const NO_APPOINTMENTS: PatientAppointment[] = [];

function parseAppointmentDate(appointment: PatientAppointment): Date | null {
  const date = new Date(
    `${appointment.appointmentDate}T${appointment.startTime}`,
  );
  return Number.isNaN(date.getTime()) ? null : date;
}

function normalizedStatus(status: string) {
  return status.trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function statusLabel(status: string) {
  return status
    .trim()
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase()) || "Status unavailable";
}

function appointmentTypeLabel(type: string) {
  const normalizedType = type.trim().toLowerCase().replace(/[_-]+/g, " ");
  if (normalizedType === "telemedicine" || normalizedType === "online") {
    return "Online";
  }
  if (["clinic", "in person", "offline"].includes(normalizedType)) {
    return "In-person";
  }
  return type.trim() || "Not available";
}

function formatTime(date: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function doctorInitials(name: string | null) {
  const parts = name?.trim().split(/\s+/).filter(Boolean) ?? [];
  return parts.slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "DR";
}

function AppointmentCard({
  appointment,
  date,
  past = false,
}: AppointmentWithDate & { past?: boolean }) {
  const status = normalizedStatus(appointment.status);
  const statusTone = past ? "completed" : "confirmed";
  const appointmentType = appointmentTypeLabel(appointment.appointmentType);
  const endDate = new Date(
    `${appointment.appointmentDate}T${appointment.endTime}`,
  );

  return (
    <article className="dashboard-appointment-card">
      <header className="dashboard-appointment-card-header">
        <div className="dashboard-appointment-doctor">
          <span className="dashboard-appointment-avatar" aria-hidden="true">
            {doctorInitials(appointment.doctorName)}
            {appointment.doctorProfilePhotoUrl && (
              <img
                src={appointment.doctorProfilePhotoUrl}
                alt=""
                loading="lazy"
                decoding="async"
                onError={(event) => {
                  event.currentTarget.style.display = "none";
                }}
              />
            )}
          </span>
          <div className="dashboard-appointment-doctor-copy">
            <h4>{appointment.doctorName || "Doctor name not available"}</h4>
            <p>{appointment.specialty || "Consultation"}</p>
          </div>
        </div>
        <span className={`dashboard-appointment-status ${statusTone}`}>
          {statusLabel(status)}
        </span>
      </header>

      <div className="dashboard-appointment-facts">
        <div className="dashboard-appointment-fact">
          <CalendarDays size={15} aria-hidden="true" />
          <span>
            {date.toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </span>
        </div>
        <div className="dashboard-appointment-fact">
          <Clock3 size={15} aria-hidden="true" />
          <span>
            {formatTime(date)}
            {!Number.isNaN(endDate.getTime()) && ` – ${formatTime(endDate)}`}
          </span>
        </div>
        <div className="dashboard-appointment-fact">
          {appointmentType === "Online" ? (
            <Video size={15} aria-hidden="true" />
          ) : (
            <Building2 size={15} aria-hidden="true" />
          )}
          <span>{appointmentType}</span>
        </div>
      </div>

      <footer className="dashboard-appointment-card-footer">
        <span
          className="dashboard-appointment-id"
          title={`Appointment ID: ${appointment.id}`}
        >
          ID {appointment.id.slice(0, 8).toUpperCase()}
        </span>
        <span className="dashboard-appointment-footer-label">
          <Stethoscope size={14} aria-hidden="true" />
          Alakart appointment
        </span>
      </footer>
    </article>
  );
}

export default function MyAppointments() {
  const navigate = useNavigate();
  const { user, isLoading: authLoading } = useAuth();
  const [result, setResult] = useState<{
    userId: string;
    reloadKey: number;
    appointments: PatientAppointment[];
    loadedAt: number;
    error: string;
  } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (authLoading || !user?.id) return;

    let isCurrent = true;
    const userId = user.id;

    getMyAppointments()
      .then((data) => {
        if (isCurrent) {
          setResult({
            userId,
            reloadKey,
            appointments: data,
            loadedAt: Date.now(),
            error: "",
          });
        }
      })
      .catch((fetchError: unknown) => {
        if (!isCurrent) return;
        setResult({
          userId,
          reloadKey,
          appointments: [],
          loadedAt: Date.now(),
          error:
            fetchError instanceof Error
              ? fetchError.message
              : "Unable to load your appointments.",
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
  const appointments = currentResult?.appointments ?? NO_APPOINTMENTS;
  const isLoading = authLoading || (Boolean(user?.id) && !currentResult);
  const error = currentResult?.error ?? "";

  const { upcoming, past } = useMemo(() => {
    const now = currentResult?.loadedAt ?? 0;
    const datedAppointments = appointments
      .map((appointment) => ({
        appointment,
        date: parseAppointmentDate(appointment),
      }))
      .filter(
        (item): item is AppointmentWithDate =>
          item.date !== null,
      );

    return {
      upcoming: datedAppointments
        .filter(
          ({ appointment, date }) =>
            date.getTime() >= now &&
            UPCOMING_STATUSES.has(normalizedStatus(appointment.status)),
        )
        .sort((left, right) => left.date.getTime() - right.date.getTime()),
      past: datedAppointments
        .filter(
          ({ appointment, date }) =>
            date.getTime() < now &&
            normalizedStatus(appointment.status) === "completed",
        )
        .sort((left, right) => right.date.getTime() - left.date.getTime()),
    };
  }, [appointments, currentResult?.loadedAt]);

  const visibleUpcoming = upcoming.slice(0, 3);
  const visiblePast = past.slice(0, 3);
  const hasAppointments = appointments.length > 0;

  return (
    <section
      className="dashboard-appointments"
      aria-labelledby="dashboard-appointments-title"
    >
      <style>{`
        .dashboard-appointments {
          margin: 0 0 34px;
        }

        .dashboard-appointments-heading {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 16px;
          margin-bottom: 17px;
        }

        .dashboard-appointments-heading h2 {
          margin: 0;
          color: #183d26;
          font-size: clamp(22px, 2.4vw, 28px);
          font-weight: 750;
          letter-spacing: -.6px;
        }

        .dashboard-appointments-heading p {
          margin: 6px 0 0;
          color: #68786d;
          font-size: 13px;
          line-height: 1.55;
        }

        .dashboard-appointments-view-all {
          display: inline-flex;
          flex: 0 0 auto;
          align-items: center;
          gap: 5px;
          padding: 8px 0 4px;
          border: 0;
          background: transparent;
          color: #17613a;
          cursor: pointer;
          font: inherit;
          font-size: 12px;
          font-weight: 750;
        }

        .dashboard-appointments-view-all:focus-visible,
        .dashboard-appointments-empty button:focus-visible,
        .dashboard-appointments-error button:focus-visible {
          outline: 3px solid #78ad82;
          outline-offset: 3px;
          border-radius: 6px;
        }

        .dashboard-appointments-subsection + .dashboard-appointments-subsection {
          margin-top: 21px;
        }

        .dashboard-appointments-subheading {
          display: flex;
          align-items: center;
          gap: 8px;
          margin: 0 0 11px;
          color: #294a34;
          font-size: 15px;
          font-weight: 740;
        }

        .dashboard-appointments-count {
          display: inline-grid;
          min-width: 22px;
          height: 22px;
          place-items: center;
          padding: 0 6px;
          border-radius: 999px;
          background: #edf5ee;
          color: #36734a;
          font-size: 11px;
          font-weight: 750;
        }

        .dashboard-appointment-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 13px;
        }

        .dashboard-appointment-card {
          min-width: 0;
          padding: 15px 16px 13px;
          border: 1px solid #e3ebe2;
          border-radius: 15px;
          background: #fff;
          box-shadow: 0 5px 18px rgba(29, 52, 35, .045);
          transition: transform .2s ease, box-shadow .2s ease, border-color .2s ease;
        }

        .dashboard-appointment-card:hover {
          transform: translateY(-2px);
          border-color: #c9ddca;
          box-shadow: 0 11px 24px rgba(29, 52, 35, .09);
        }

        .dashboard-appointment-card-header {
          display: flex;
          min-width: 0;
          align-items: flex-start;
          justify-content: space-between;
          gap: 10px;
        }

        .dashboard-appointment-doctor {
          display: flex;
          min-width: 0;
          align-items: center;
          gap: 11px;
        }

        .dashboard-appointment-avatar {
          position: relative;
          display: grid;
          flex: 0 0 44px;
          width: 44px;
          height: 44px;
          place-items: center;
          overflow: hidden;
          border-radius: 14px;
          background: #eaf4ec;
          color: #2a6940;
          font-size: 13px;
          font-weight: 760;
        }

        .dashboard-appointment-avatar img {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .dashboard-appointment-doctor-copy {
          min-width: 0;
        }

        .dashboard-appointment-doctor-copy h4 {
          overflow: hidden;
          margin: 0;
          color: #21422f;
          font-size: 14px;
          font-weight: 740;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .dashboard-appointment-doctor-copy p {
          overflow: hidden;
          margin: 4px 0 0;
          color: #738076;
          font-size: 11px;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .dashboard-appointment-status {
          flex: 0 0 auto;
          padding: 5px 8px;
          border-radius: 999px;
          font-size: 10px;
          font-weight: 750;
          line-height: 1.2;
        }

        .dashboard-appointment-status.confirmed {
          background: #e9f6ec;
          color: #267041;
        }

        .dashboard-appointment-status.completed {
          background: #eef1f4;
          color: #59656f;
        }

        .dashboard-appointment-facts {
          display: flex;
          flex-wrap: wrap;
          gap: 8px 15px;
          margin: 14px 0 12px;
        }

        .dashboard-appointment-fact,
        .dashboard-appointment-footer-label {
          display: inline-flex;
          min-width: 0;
          align-items: center;
          gap: 6px;
          color: #5e6f64;
          font-size: 11px;
        }

        .dashboard-appointment-fact svg,
        .dashboard-appointment-footer-label svg {
          flex: 0 0 auto;
          color: #5c9369;
        }

        .dashboard-appointment-card-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding-top: 10px;
          border-top: 1px solid #edf1ed;
        }

        .dashboard-appointment-id {
          overflow: hidden;
          color: #78847b;
          font-size: 10px;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .dashboard-appointment-footer-label {
          flex: 0 0 auto;
          font-size: 10px;
        }

        .dashboard-appointments-empty,
        .dashboard-appointments-error {
          padding: 19px;
          border: 1px solid #e3ebe2;
          border-radius: 15px;
          background: #fff;
        }

        .dashboard-appointments-empty {
          display: flex;
          align-items: center;
          gap: 14px;
        }

        .dashboard-appointments-empty-icon {
          display: grid;
          flex: 0 0 44px;
          width: 44px;
          height: 44px;
          place-items: center;
          border-radius: 14px;
          background: #edf6ef;
          color: #36734a;
        }

        .dashboard-appointments-empty-copy {
          flex: 1;
          min-width: 0;
        }

        .dashboard-appointments-empty h4,
        .dashboard-appointments-error h4 {
          margin: 0;
          color: #294a34;
          font-size: 14px;
          font-weight: 740;
        }

        .dashboard-appointments-empty p,
        .dashboard-appointments-error p {
          margin: 5px 0 0;
          color: #6b796e;
          font-size: 12px;
          line-height: 1.5;
        }

        .dashboard-appointments-empty button,
        .dashboard-appointments-error button {
          display: inline-flex;
          flex: 0 0 auto;
          align-items: center;
          gap: 6px;
          padding: 9px 12px;
          border: 0;
          border-radius: 10px;
          background: #17613a;
          color: #fff;
          cursor: pointer;
          font: inherit;
          font-size: 11px;
          font-weight: 740;
        }

        .dashboard-appointments-error {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          border-color: #efd7d2;
          background: #fffaf9;
        }

        .dashboard-appointments-error h4 {
          color: #8c3d32;
        }

        .dashboard-appointments-error button {
          background: #8c3d32;
        }

        .dashboard-appointments-no-past {
          margin: 0;
          color: #6b796e;
          font-size: 12px;
        }

        .dashboard-appointments-skeleton-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 13px;
        }

        .dashboard-appointments-skeleton {
          height: 122px;
          border-radius: 15px;
          background: linear-gradient(100deg, #edf3ef 30%, #f7faf8 50%, #edf3ef 70%);
          background-size: 220% 100%;
          animation: dashboard-appointments-shimmer 1.35s linear infinite;
        }

        @keyframes dashboard-appointments-shimmer {
          to { background-position-x: -220%; }
        }

        @media (max-width: 760px) {
          .dashboard-appointment-grid,
          .dashboard-appointments-skeleton-grid {
            grid-template-columns: minmax(0, 1fr);
          }
        }

        @media (max-width: 560px) {
          .dashboard-appointments-heading {
            align-items: flex-start;
          }

          .dashboard-appointments-empty {
            flex-wrap: wrap;
          }

          .dashboard-appointments-empty button {
            margin-left: 58px;
          }

          .dashboard-appointment-card {
            padding: 14px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .dashboard-appointment-card {
            transition: none;
          }

          .dashboard-appointments-skeleton {
            animation: none;
          }
        }
      `}</style>

      <header className="dashboard-appointments-heading">
        <div>
          <h2 id="dashboard-appointments-title">My Appointments</h2>
          <p>Keep track of your upcoming consultations and recent visits.</p>
        </div>
        {hasAppointments && (
          <button
            className="dashboard-appointments-view-all"
            type="button"
            onClick={() => navigate("/clinics")}
          >
            View all <ArrowUpRight size={15} aria-hidden="true" />
          </button>
        )}
      </header>

      {authLoading || isLoading ? (
        <div
          className="dashboard-appointments-skeleton-grid"
          role="status"
          aria-label="Loading appointments"
        >
          <span className="dashboard-appointments-skeleton" />
          <span className="dashboard-appointments-skeleton" />
        </div>
      ) : error ? (
        <div className="dashboard-appointments-error" role="alert">
          <div>
            <h4>Could not load appointments</h4>
            <p>{error}</p>
          </div>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
          >
            <RefreshCw size={14} aria-hidden="true" />
            Try again
          </button>
        </div>
      ) : !user?.id ? (
        <div className="dashboard-appointments-empty">
          <div className="dashboard-appointments-empty-copy">
            <h4>Sign in to view your appointments</h4>
          </div>
        </div>
      ) : (
        <>
          <section className="dashboard-appointments-subsection" aria-labelledby="dashboard-upcoming-title">
            <h3 className="dashboard-appointments-subheading" id="dashboard-upcoming-title">
              Upcoming Appointments
              <span className="dashboard-appointments-count">{upcoming.length}</span>
            </h3>
            {upcoming.length ? (
              <div className="dashboard-appointment-grid">
                {visibleUpcoming.map((item) => (
                  <AppointmentCard
                    key={item.appointment.id}
                    {...item}
                  />
                ))}
              </div>
            ) : (
              <div className="dashboard-appointments-empty">
                <span className="dashboard-appointments-empty-icon" aria-hidden="true">
                  <CalendarDays size={21} />
                </span>
                <div className="dashboard-appointments-empty-copy">
                  <h4>No Upcoming Appointments</h4>
                  <p>Your upcoming consultations will appear here once you book an appointment.</p>
                </div>
                <button type="button" onClick={() => navigate("/clinics")}>
                  Explore Clinics <ArrowUpRight size={15} aria-hidden="true" />
                </button>
              </div>
            )}
          </section>

          <section className="dashboard-appointments-subsection" aria-labelledby="dashboard-past-title">
            <h3 className="dashboard-appointments-subheading" id="dashboard-past-title">
              Past Appointments
              <span className="dashboard-appointments-count">{past.length}</span>
            </h3>
            {past.length ? (
              <div className="dashboard-appointment-grid">
                {visiblePast.map((item) => (
                  <AppointmentCard
                    key={item.appointment.id}
                    {...item}
                    past
                  />
                ))}
              </div>
            ) : (
              <p className="dashboard-appointments-no-past">
                No completed appointments to show yet.
              </p>
            )}
          </section>
        </>
      )}
    </section>
  );
}
