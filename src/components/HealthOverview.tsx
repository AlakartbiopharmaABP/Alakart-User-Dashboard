import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  BellRing,
  CalendarDays,
  Clock3,
  FileText,
  Pill,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import {
  getMyAppointments,
  type PatientAppointment,
} from "../services/clinicService";
import {
  getBookingReports,
  getPatientLabBookings,
  type LabReport,
} from "../services/Labs";
import { getMedicineReminders } from "../services/homeService";
import {
  getVaultDocuments,
  type VaultDocument,
} from "../services/vaultService";
import type { MedicineReminder } from "../types/home";

type OverviewResult = {
  userId: string;
  fetchedAt: Date;
  appointments: PatientAppointment[] | null;
  documents: VaultDocument[] | null;
  labReports: LabReport[] | null;
  reminders: MedicineReminder[] | null;
  errors: {
    appointments: boolean;
    documents: boolean;
    labReports: boolean;
    reminders: boolean;
  };
};

type AppointmentWithDate = {
  appointment: PatientAppointment;
  date: Date;
};

type ReminderOccurrence = {
  reminder: MedicineReminder;
  date: Date;
};

async function getUserLabReports(userId: string): Promise<LabReport[]> {
  const bookings = await getPatientLabBookings(userId);
  return getBookingReports(bookings.map((booking) => booking.id));
}

function parseAppointmentDate(appointment: PatientAppointment): Date | null {
  const date = new Date(
    `${appointment.appointmentDate}T${appointment.startTime}`,
  );
  return Number.isNaN(date.getTime()) ? null : date;
}

function getUpcomingAppointments(
  appointments: PatientAppointment[],
  now: Date,
): AppointmentWithDate[] {
  const inactiveStatuses = new Set([
    "cancelled",
    "canceled",
    "completed",
    "declined",
    "rejected",
    "no_show",
    "no-show",
  ]);

  return appointments
    .map((appointment) => ({
      appointment,
      date: parseAppointmentDate(appointment),
    }))
    .filter(
      (item): item is AppointmentWithDate =>
        item.date !== null &&
        item.date > now &&
        !inactiveStatuses.has(item.appointment.status.trim().toLowerCase()),
    )
    .sort((left, right) => left.date.getTime() - right.date.getTime());
}

function getNextReminder(
  reminders: MedicineReminder[],
  now: Date,
): ReminderOccurrence | null {
  const occurrences: ReminderOccurrence[] = [];

  reminders.forEach((reminder) => {
    const hour = reminder.time_hour;
    const minute = reminder.time_minute;
    if (
      !Number.isInteger(hour) ||
      !Number.isInteger(minute) ||
      hour < 0 ||
      hour > 23 ||
      minute < 0 ||
      minute > 59
    ) {
      return;
    }

    const frequency = reminder.frequency?.trim().toLowerCase();
    if (frequency === "daily") {
      const date = new Date(now);
      date.setHours(hour, minute, 0, 0);
      if (date <= now) date.setDate(date.getDate() + 1);
      occurrences.push({ reminder, date });
      return;
    }

    if (frequency === "weekly") {
      if (reminder.days_of_week?.length) {
        const days = new Set(
          reminder.days_of_week.filter(
            (day) => Number.isInteger(day) && day >= 0 && day <= 6,
          ),
        );
        for (let offset = 0; offset < 7; offset += 1) {
          const date = new Date(now);
          date.setDate(date.getDate() + offset);
          date.setHours(hour, minute, 0, 0);
          if (days.has(date.getDay()) && date > now) {
            occurrences.push({ reminder, date });
            break;
          }
        }
      } else {
        const date = new Date(now);
        date.setHours(hour, minute, 0, 0);
        if (date <= now) date.setDate(date.getDate() + 7);
        occurrences.push({ reminder, date });
      }
      return;
    }

    if (frequency === "custom") {
      if (reminder.custom_date) {
        const datePart = reminder.custom_date.slice(0, 10);
        const date = new Date(`${datePart}T00:00:00`);
        if (Number.isNaN(date.getTime())) return;
        date.setHours(hour, minute, 0, 0);
        if (date > now) occurrences.push({ reminder, date });
      } else {
        const date = new Date(now);
        date.setHours(hour, minute, 0, 0);
        if (date <= now) date.setDate(date.getDate() + 1);
        occurrences.push({ reminder, date });
      }
    }
  });

  return occurrences.sort(
    (left, right) => left.date.getTime() - right.date.getTime(),
  )[0] ?? null;
}

function formatDateTime(date: Date): string {
  const dateLabel = date.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  const timeLabel = date.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${dateLabel} · ${timeLabel}`;
}

function parseStoredDate(value: string | null): Date | null {
  if (!value) return null;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T00:00:00`)
    : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDate(date: Date): string {
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getDocumentType(document: VaultDocument): string {
  return document.document_type.trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function statusLabel(status: string): string {
  return status.replace(/[_-]+/g, " ").trim() || "Status unavailable";
}

export default function HealthOverview() {
  const navigate = useNavigate();
  const { user, isLoading: authLoading } = useAuth();
  const userId = user?.id;
  const [result, setResult] = useState<OverviewResult | null>(null);

  useEffect(() => {
    if (authLoading || !userId) return;
    const authenticatedUserId = userId;

    let isCurrent = true;

    async function loadOverview() {
      const [
        appointmentsResult,
        documentsResult,
        labReportsResult,
        remindersResult,
      ] = await Promise.allSettled([
        getMyAppointments(),
        getVaultDocuments(),
        getUserLabReports(authenticatedUserId),
        getMedicineReminders(authenticatedUserId),
      ]);

      if (!isCurrent) return;

      const errors = {
        appointments: appointmentsResult.status === "rejected",
        documents: documentsResult.status === "rejected",
        labReports: labReportsResult.status === "rejected",
        reminders: remindersResult.status === "rejected",
      };

      if (appointmentsResult.status === "rejected") {
        console.error(
          "Health overview appointments unavailable:",
          appointmentsResult.reason,
        );
      }
      if (documentsResult.status === "rejected") {
        console.error(
          "Health overview records unavailable:",
          documentsResult.reason,
        );
      }
      if (labReportsResult.status === "rejected") {
        console.error(
          "Health overview lab reports unavailable:",
          labReportsResult.reason,
        );
      }
      if (remindersResult.status === "rejected") {
        console.error(
          "Health overview reminders unavailable:",
          remindersResult.reason,
        );
      }

      setResult({
        userId: authenticatedUserId,
        fetchedAt: new Date(),
        appointments:
          appointmentsResult.status === "fulfilled"
            ? appointmentsResult.value
            : null,
        documents:
          documentsResult.status === "fulfilled"
            ? documentsResult.value
            : null,
        labReports:
          labReportsResult.status === "fulfilled"
            ? labReportsResult.value
            : null,
        reminders:
          remindersResult.status === "fulfilled"
            ? remindersResult.value
            : null,
        errors,
      });
    }

    void loadOverview();
    return () => {
      isCurrent = false;
    };
  }, [authLoading, userId]);

  const currentResult =
    result?.userId === user?.id ? result : null;
  const loading = authLoading || Boolean(user?.id && !currentResult);
  const upcomingAppointments =
    currentResult?.appointments
      ? getUpcomingAppointments(
          currentResult.appointments,
          currentResult.fetchedAt,
        )
      : [];
  const records = currentResult?.documents ?? null;
  const prescriptions =
    records?.filter((document) => getDocumentType(document) === "prescription") ??
    [];
  const vaultLabReports =
    records?.filter((document) => getDocumentType(document) === "lab_report") ??
    [];
  const recordFilePaths = new Set(
    vaultLabReports
      .map((document) => document.file_path?.trim())
      .filter((path): path is string => Boolean(path)),
  );
  const additionalLabReports =
    currentResult?.labReports?.filter(
      (report) => !recordFilePaths.has(report.report_file_path.trim()),
    ) ?? [];
  const labReportCount =
    vaultLabReports.length + additionalLabReports.length;
  const otherRecordCount =
    records === null
      ? 0
      : records.length - vaultLabReports.length - prescriptions.length;
  const healthRecordCount =
    (records?.length ?? 0) + additionalLabReports.length;
  const recordsFailed =
    currentResult?.errors.documents || currentResult?.errors.labReports;
  const recordSourcesFailed =
    currentResult?.errors.documents && currentResult.errors.labReports;
  const mostRecentPrescription = prescriptions
    .map((document) => {
      const date =
        parseStoredDate(document.document_date) ??
        parseStoredDate(document.created_at);
      return date ? { date, timestamp: date.getTime() } : null;
    })
    .filter(
      (document): document is { date: Date; timestamp: number } =>
        document !== null,
    )
    .sort((left, right) => right.timestamp - left.timestamp)[0];
  const partialRecordsDescription = [
    currentResult?.errors.documents
      ? "Vault documents unavailable"
      : `${records?.length ?? 0} Vault documents`,
    currentResult?.errors.labReports
      ? "Lab reports unavailable"
      : `${labReportCount} lab reports`,
  ].join(" · ");
  const reminders = currentResult?.reminders ?? null;
  const nextReminder = currentResult?.reminders
    ? getNextReminder(currentResult.reminders, currentResult.fetchedAt)
    : null;

  return (
    <section className="health-overview" aria-labelledby="health-overview-title">
      <style>{`
        .health-overview {
          margin: 0 0 32px;
          padding: clamp(16px, 2.2vw, 24px);
          border: 1px solid #e1ece3;
          border-radius: 24px;
          background:
            radial-gradient(ellipse at 100% 0%, rgba(218, 239, 222, .58), transparent 40%),
            linear-gradient(145deg, #f1f8f3, #f9fbf9 68%);
          box-shadow: 0 8px 24px rgba(34, 78, 47, .045);
        }

        .health-overview-heading {
          margin-bottom: 16px;
        }

        .health-overview-heading h2 {
          margin: 0;
          color: #183d26;
          font-size: clamp(21px, 2.4vw, 27px);
          font-weight: 750;
          letter-spacing: -.55px;
        }

        .health-overview-heading p {
          margin: 6px 0 0;
          color: #68786d;
          font-size: 13px;
          line-height: 1.55;
        }

        .health-overview-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 14px;
        }

        .health-overview-card {
          --overview-accent: #24784b;
          --overview-tint: #f0f8f2;
          --overview-border: #dceee0;
          --overview-icon-bg: #e6f3e8;
          position: relative;
          display: flex;
          min-width: 0;
          min-height: 186px;
          flex-direction: column;
          overflow: hidden;
          padding: 18px;
          border: 1px solid var(--overview-border);
          border-radius: 17px;
          background: linear-gradient(145deg, var(--overview-tint), #fff 78%);
          box-shadow: 0 5px 16px rgba(29, 52, 35, .045);
          transition: transform .18s ease, box-shadow .18s ease, border-color .18s ease;
        }

        .health-overview-card::before {
          position: absolute;
          inset: 0 0 auto;
          height: 3px;
          background: var(--overview-accent);
          content: "";
        }

        .health-overview-card:nth-child(2) {
          --overview-accent: #3974a4;
          --overview-tint: #f0f6fb;
          --overview-border: #dce9f3;
          --overview-icon-bg: #e6f0f8;
        }

        .health-overview-card:nth-child(3) {
          --overview-accent: #7259a4;
          --overview-tint: #f6f2fb;
          --overview-border: #e8def4;
          --overview-icon-bg: #eee8f8;
        }

        .health-overview-card:nth-child(4) {
          --overview-accent: #a56a1e;
          --overview-tint: #fff8ed;
          --overview-border: #f1e4ce;
          --overview-icon-bg: #fbf0dc;
        }

        .health-overview-card:hover {
          transform: translateY(-3px);
          border-color: var(--overview-accent);
          box-shadow: 0 12px 25px rgba(29, 52, 35, .09);
        }

        .health-overview-card-header {
          display: flex;
          min-width: 0;
          align-items: center;
          gap: 10px;
        }

        .health-overview-icon {
          display: grid;
          width: 38px;
          height: 38px;
          flex: 0 0 auto;
          place-items: center;
          border: 1px solid var(--overview-border);
          border-radius: 12px;
          background: var(--overview-icon-bg);
          color: var(--overview-accent);
        }

        .health-overview-card h3 {
          overflow: hidden;
          margin: 0;
          color: #244333;
          font-size: 13px;
          font-weight: 750;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .health-overview-metric {
          display: flex;
          align-items: baseline;
          gap: 7px;
          margin-top: 16px;
        }

        .health-overview-metric strong {
          color: var(--overview-accent);
          font-size: 29px;
          font-weight: 780;
          letter-spacing: -1px;
          line-height: 1;
        }

        .health-overview-metric span {
          color: #718078;
          font-size: 11px;
          font-weight: 650;
        }

        .health-overview-detail {
          min-height: 34px;
          margin: 9px 0 12px;
          color: #66776c;
          font-size: 11px;
          line-height: 1.5;
        }

        .health-overview-detail strong {
          color: #365845;
          font-weight: 700;
        }

        .health-overview-status {
          display: inline-flex;
          margin-top: 5px;
          padding: 3px 8px;
          border-radius: 999px;
          background: #edf6ed;
          color: #28603a;
          font-size: 10px;
          font-weight: 750;
          text-transform: capitalize;
        }

        .health-overview-error {
          color: #a63d36;
        }

        .health-overview-loading {
          display: inline-block;
          width: 70px;
          height: 22px;
          border-radius: 6px;
          background: linear-gradient(90deg, #edf1ed 20%, #f8faf8 45%, #edf1ed 70%);
          background-size: 200% 100%;
          animation: health-overview-shimmer 1.4s ease-in-out infinite;
        }

        @keyframes health-overview-shimmer {
          to {
            background-position: -200% 0;
          }
        }

        .health-overview-link {
          display: inline-flex;
          min-height: 32px;
          align-items: center;
          align-self: flex-start;
          gap: 5px;
          margin-top: auto;
          padding: 0;
          border: 0;
          background: none;
          color: var(--overview-accent);
          cursor: pointer;
          font: inherit;
          font-size: 11px;
          font-weight: 750;
        }

        .health-overview-link:hover {
          color: #0c4220;
          text-decoration: underline;
          text-underline-offset: 3px;
        }

        .health-overview-link:focus-visible {
          border-radius: 4px;
          outline: 2px solid #4d9d65;
          outline-offset: 3px;
        }

        @media (max-width: 1000px) {
          .health-overview-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 430px) {
          .health-overview {
            padding: 15px;
            border-radius: 19px;
          }

          .health-overview-grid {
            grid-template-columns: minmax(0, 1fr);
          }

          .health-overview-card {
            min-height: 165px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .health-overview-card,
          .health-overview-loading {
            animation: none;
            transition: none;
          }
        }
      `}</style>

      <header className="health-overview-heading">
        <h2 id="health-overview-title">My Health Overview</h2>
        <p>Your health activities and important information at a glance.</p>
      </header>

      <div className="health-overview-grid">
        <article className="health-overview-card" aria-busy={loading}>
          <div className="health-overview-card-header">
            <span className="health-overview-icon"><CalendarDays size={19} /></span>
            <h3>My Appointments</h3>
          </div>
          <div className="health-overview-metric">
            {loading ? (
              <span className="health-overview-loading" aria-label="Loading appointments" />
            ) : currentResult?.errors.appointments ? (
              <strong>—</strong>
            ) : (
              <>
                <strong>{upcomingAppointments.length}</strong>
                <span>upcoming</span>
              </>
            )}
          </div>
          <p
            className={`health-overview-detail${currentResult?.errors.appointments ? " health-overview-error" : ""}`}
            role={currentResult?.errors.appointments ? "alert" : undefined}
          >
            {loading
              ? "Loading your appointments…"
              : !user
                ? "Sign in to view your appointments."
                : currentResult?.errors.appointments
                  ? "Appointments are unavailable right now."
                  : upcomingAppointments.length
                    ? (
                      <>
                        Next: {formatDateTime(upcomingAppointments[0].date)}
                        <br />
                        <span className="health-overview-status">
                          {statusLabel(upcomingAppointments[0].appointment.status)}
                        </span>
                      </>
                    )
                    : "No upcoming appointments."}
          </p>
          <button className="health-overview-link" type="button" onClick={() => navigate("/clinics")}>
            View details <ArrowUpRight size={14} />
          </button>
        </article>

        <article className="health-overview-card" aria-busy={loading}>
          <div className="health-overview-card-header">
            <span className="health-overview-icon"><FileText size={19} /></span>
            <h3>Health Records</h3>
          </div>
          <div className="health-overview-metric">
            {loading ? (
              <span className="health-overview-loading" aria-label="Loading health records" />
            ) : recordSourcesFailed ? (
              <strong>—</strong>
            ) : (
              <>
                <strong>{healthRecordCount}</strong>
                <span>{recordsFailed ? "available*" : "available"}</span>
              </>
            )}
          </div>
          <p
            className={`health-overview-detail${recordsFailed ? " health-overview-error" : ""}`}
            role={recordsFailed ? "alert" : undefined}
          >
            {loading
              ? "Loading your Health Vault…"
              : !user
                ? "Sign in to view your records."
                : recordSourcesFailed
                  ? "Health Vault records and lab reports are unavailable."
                  : recordsFailed
                    ? partialRecordsDescription
                    : healthRecordCount
                      ? `${otherRecordCount} documents · ${labReportCount} lab reports · ${prescriptions.length} prescriptions`
                    : "No health records are available yet."}
          </p>
          <button className="health-overview-link" type="button" onClick={() => navigate("/vault")}>
            View details <ArrowUpRight size={14} />
          </button>
        </article>

        <article className="health-overview-card" aria-busy={loading}>
          <div className="health-overview-card-header">
            <span className="health-overview-icon"><Pill size={19} /></span>
            <h3>My Prescriptions</h3>
          </div>
          <div className="health-overview-metric">
            {loading ? (
              <span className="health-overview-loading" aria-label="Loading prescriptions" />
            ) : currentResult?.errors.documents ? (
              <strong>—</strong>
            ) : (
              <>
                <strong>{prescriptions.length}</strong>
                <span>available</span>
              </>
            )}
          </div>
          <p
            className={`health-overview-detail${currentResult?.errors.documents ? " health-overview-error" : ""}`}
            role={currentResult?.errors.documents ? "alert" : undefined}
          >
            {loading
              ? "Loading prescription records…"
              : !user
                ? "Sign in to view prescriptions."
                : currentResult?.errors.documents
                  ? "Prescriptions are unavailable right now."
                  : mostRecentPrescription
                    ? `Most recent: ${formatDate(mostRecentPrescription.date)}`
                    : prescriptions.length
                      ? "Most recent prescription date is unavailable."
                      : "No prescriptions found."}
          </p>
          <button className="health-overview-link" type="button" onClick={() => navigate("/vault")}>
            View details <ArrowUpRight size={14} />
          </button>
        </article>

        <article className="health-overview-card" aria-busy={loading}>
          <div className="health-overview-card-header">
            <span className="health-overview-icon"><BellRing size={19} /></span>
            <h3>Health Reminders</h3>
          </div>
          <div className="health-overview-metric">
            {loading ? (
              <span className="health-overview-loading" aria-label="Loading reminders" />
            ) : currentResult?.errors.reminders ? (
              <strong>—</strong>
            ) : (
              <>
                <strong>{reminders?.length ?? 0}</strong>
                <span>active</span>
              </>
            )}
          </div>
          <p
            className={`health-overview-detail${currentResult?.errors.reminders ? " health-overview-error" : ""}`}
            role={currentResult?.errors.reminders ? "alert" : undefined}
          >
            {loading
              ? "Loading your reminders…"
              : !user
                ? "Sign in to view your reminders."
                : currentResult?.errors.reminders
                  ? "Reminders are unavailable right now."
                  : nextReminder
                    ? (
                      <>
                        Next: {formatDateTime(nextReminder.date)}
                        <br />
                        <strong>{nextReminder.reminder.medicine_name}</strong>
                      </>
                    )
                    : reminders?.length
                      ? "No upcoming reminder time is available."
                      : "No active reminders."}
          </p>
          <button className="health-overview-link" type="button" onClick={() => navigate("/reminders")}>
            <Clock3 size={14} /> View details <ArrowUpRight size={14} />
          </button>
        </article>
      </div>
    </section>
  );
}
