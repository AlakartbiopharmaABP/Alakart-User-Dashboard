import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Clock3,
  MessageCircle,
  Plus,
  RefreshCw,
  Send,
  Ticket,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { getMyAppointments, type PatientAppointment } from "../services/clinicService";
import {
  createMySupportTicket,
  getMySupportTicketDetails,
  getMySupportTickets,
  updateMySupportTicket,
  type SupportTicket,
  type SupportTicketCategory,
  type SupportTicketDetails,
} from "../services/supportTicketService";

const TICKET_CATEGORIES: SupportTicketCategory[] = [
  "Account",
  "Appointments",
  "Payments and Refunds",
  "App Issues",
  "Other",
];

const ACTIVE_STATUSES = ["open", "in_progress", "waiting_for_user"];
const FINISHED_STATUSES = ["resolved", "closed"];

type PanelScreen = "raise" | "list" | "details";
type TicketFilter = "all" | "active" | "finished";

type ProfileSupportTicketsProps = {
  initialView: "raise" | "list";
  onClose: () => void;
};

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function ticketReference(reference: number | string): string {
  return `ABP-${String(reference)}`;
}

function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    open: "Open",
    in_progress: "In progress",
    waiting_for_user: "Waiting for user",
    resolved: "Resolved",
    closed: "Closed",
  };
  return labels[status] ?? status;
}

function formattedLabel(value: string): string {
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function appointmentLabel(appointment: PatientAppointment): string {
  const details = [
    appointment.doctorName || "Appointment",
    appointment.specialty,
    formatAppointmentDate(appointment.appointmentDate),
  ].filter(Boolean);
  return details.join(" · ");
}

function formatAppointmentDate(value: string): string {
  const date = new Date(
    /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value
  );
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
    date
  );
}

function messageAuthorLabel(
  authorId: string | null,
  authorRole: string,
  requesterId: string | undefined
): string {
  if (authorId && authorId === requesterId) return "You";
  const role = authorRole ? formattedLabel(authorRole) : "Support";
  return authorId ? `${role} · ${authorId.slice(0, 8)}` : role;
}

function statusClass(status: string): string {
  return `profile-ticket-status-${status.replace(/[^a-z0-9-]/gi, "-").toLowerCase()}`;
}

export default function ProfileSupportTickets({
  initialView,
  onClose,
}: ProfileSupportTicketsProps) {
  const { user } = useAuth();
  const [screen, setScreen] = useState<PanelScreen>(initialView);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [ticketFilter, setTicketFilter] = useState<TicketFilter>("all");
  const [search, setSearch] = useState("");
  const [ticketsLoading, setTicketsLoading] = useState(false);
  const [ticketsLoaded, setTicketsLoaded] = useState(false);
  const [ticketsError, setTicketsError] = useState("");
  const [selectedTicketSummary, setSelectedTicketSummary] =
    useState<SupportTicket | null>(null);
  const [ticketDetails, setTicketDetails] =
    useState<SupportTicketDetails | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const [creationNotice, setCreationNotice] = useState("");
  const [replyBody, setReplyBody] = useState("");
  const [replyError, setReplyError] = useState("");
  const [replySuccess, setReplySuccess] = useState("");
  const [ticketActionError, setTicketActionError] = useState("");
  const [ticketActionSuccess, setTicketActionSuccess] = useState("");
  const [ticketActionLoading, setTicketActionLoading] = useState(false);
  const [parentTicket, setParentTicket] = useState<SupportTicket | null>(null);

  const [category, setCategory] = useState<SupportTicketCategory>("Account");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [appointmentId, setAppointmentId] = useState("");
  const [appointments, setAppointments] = useState<PatientAppointment[]>([]);
  const [appointmentsLoaded, setAppointmentsLoaded] = useState(false);
  const [appointmentsLoading, setAppointmentsLoading] = useState(false);
  const [appointmentsError, setAppointmentsError] = useState("");
  const [appointmentRetry, setAppointmentRetry] = useState(0);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const requestKeyRef = useRef<{ fingerprint: string; key: string } | null>(
    null
  );
  const submitLockRef = useRef(false);
  const replyLockRef = useRef(false);
  const actionLockRef = useRef(false);
  const detailRequestRef = useRef(0);

  const refreshTickets = useCallback(async () => {
    await Promise.resolve();
    setTicketsLoading(true);
    setTicketsError("");
    try {
      setTickets(await getMySupportTickets());
    } catch (error) {
      console.error("Unable to refresh support tickets:", error);
      setTicketsError(
        getErrorMessage(error, "Unable to load your support tickets.")
      );
    } finally {
      setTicketsLoading(false);
    }
  }, []);

  const refreshDetails = useCallback(async (ticketId: string) => {
    const requestId = ++detailRequestRef.current;
    setDetailsLoading(true);
    setDetailsError("");
    try {
      const details = await getMySupportTicketDetails(ticketId);
      if (requestId !== detailRequestRef.current) return;
      setTicketDetails(details);
      setSelectedTicketSummary(details.ticket);
    } catch (error) {
      if (requestId !== detailRequestRef.current) return;
      console.error("Unable to refresh support ticket details:", error);
      setDetailsError(
        getErrorMessage(error, "Unable to load this ticket.")
      );
    } finally {
      if (requestId === detailRequestRef.current) setDetailsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (screen !== "list") return;

    let active = true;
    void getMySupportTickets()
      .then((loadedTickets) => {
        if (!active) return;
        setTickets(loadedTickets);
        setTicketsError("");
        setTicketsLoaded(true);
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error("Unable to load support tickets:", error);
        setTicketsError(
          getErrorMessage(error, "Unable to load your support tickets.")
        );
        setTicketsLoaded(true);
      })
      .finally(() => {
        if (active) setTicketsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [screen]);

  useEffect(() => {
    if (
      screen !== "raise" ||
      category !== "Other" ||
      appointmentsLoaded
    ) {
      return;
    }

    let active = true;

    void Promise.resolve()
      .then(async () => {
        if (!active) return;
        setAppointmentsLoading(true);
        setAppointmentsError("");
        return getMyAppointments(10);
      })
      .then((results) => {
        if (!results) return;
        if (!active) return;
        setAppointments(results.slice(0, 10));
        setAppointmentsLoaded(true);
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error("Unable to load appointments for a support ticket:", error);
        setAppointmentsError(
          getErrorMessage(error, "Unable to load your appointments.")
        );
      })
      .finally(() => {
        setAppointmentsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [appointmentsLoaded, appointmentRetry, category, screen]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !submitting && !ticketActionLoading) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, submitting, ticketActionLoading]);

  const filteredTickets = tickets.filter((ticket) => {
    if (ticketFilter === "active" && !ACTIVE_STATUSES.includes(ticket.status)) {
      return false;
    }
    if (
      ticketFilter === "finished" &&
      !FINISHED_STATUSES.includes(ticket.status)
    ) {
      return false;
    }
    const query = search.trim().toLowerCase();
    return (
      query === "" ||
      ticketReference(ticket.reference).toLowerCase().includes(query) ||
      ticket.subject.toLowerCase().includes(query)
    );
  });

  const visibleTicket = ticketDetails?.ticket ?? selectedTicketSummary;
  const isActiveTicket =
    ticketDetails !== null &&
    visibleTicket !== null &&
    ACTIVE_STATUSES.includes(visibleTicket.status);
  const isResolvedTicket = ticketDetails?.ticket.status === "resolved";
  const isClosedTicket = ticketDetails?.ticket.status === "closed";
  const initialMessage = ticketDetails?.messages[0] ?? null;
  const conversationMessages = ticketDetails
    ? initialMessage
      ? ticketDetails.messages.slice(1)
      : ticketDetails.messages
    : [];

  function openTicket(ticket: SupportTicket) {
    detailRequestRef.current += 1;
    setSelectedTicketSummary(ticket);
    setTicketDetails(null);
    setDetailsError("");
    setDetailsLoading(true);
    setCreationNotice("");
    setReplyError("");
    setReplySuccess("");
    setTicketActionError("");
    setTicketActionSuccess("");
    setScreen("details");
    void refreshDetails(ticket.id);
  }

  function returnToTicketList() {
    detailRequestRef.current += 1;
    setTicketDetails(null);
    setSelectedTicketSummary(null);
    setDetailsError("");
    setTicketsLoading(true);
    setTicketsError("");
    setScreen("list");
  }

  function startFollowUp(ticket: SupportTicket) {
    if (ticket.status !== "closed") return;
    setParentTicket(ticket);
    setCategory(
      TICKET_CATEGORIES.find((item) => item === ticket.category) ?? "Other"
    );
    setSubject("");
    setDescription("");
    setAppointmentId("");
    setFormError("");
    setScreen("raise");
  }

  function updateCategory(value: string) {
    const nextCategory = TICKET_CATEGORIES.find((item) => item === value);
    if (!nextCategory) return;
    setCategory(nextCategory);
    setFormError("");
    if (nextCategory !== "Other") setAppointmentId("");
  }

  async function handleCreateTicket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitLockRef.current) return;

    const trimmedSubject = subject.trim();
    const trimmedDescription = description.trim();
    if (!trimmedSubject) {
      setFormError("Enter a subject for your ticket.");
      return;
    }
    if (trimmedSubject.length > 120) {
      setFormError("The subject must be 120 characters or fewer.");
      return;
    }
    if (!trimmedDescription) {
      setFormError("Describe the issue so our team can help.");
      return;
    }
    if (trimmedDescription.length > 4000) {
      setFormError("The description must be 4,000 characters or fewer.");
      return;
    }
    if (parentTicket && parentTicket.status !== "closed") {
      setFormError("A follow-up can only be created for a closed ticket.");
      return;
    }

    const linkedAppointmentId =
      category === "Other" && appointmentId ? appointmentId : null;
    const parentTicketId = parentTicket?.id ?? null;
    const fingerprint = JSON.stringify([
      category,
      trimmedSubject,
      trimmedDescription,
      linkedAppointmentId,
      parentTicketId,
    ]);

    submitLockRef.current = true;
    setSubmitting(true);
    setFormError("");

    try {
      let requestKey = requestKeyRef.current?.key;
      if (requestKeyRef.current?.fingerprint !== fingerprint || !requestKey) {
        if (!globalThis.crypto?.randomUUID) {
          throw new Error(
            "This browser cannot create a secure request key. Update your browser and try again."
          );
        }
        requestKey = globalThis.crypto.randomUUID();
        requestKeyRef.current = { fingerprint, key: requestKey };
      }

      const createdTicket = await createMySupportTicket({
        requestKey,
        category,
        subject: trimmedSubject,
        body: trimmedDescription,
        appointmentId: linkedAppointmentId,
        parentTicketId,
      });

      requestKeyRef.current = null;
      setSubject("");
      setDescription("");
      setCategory("Account");
      setAppointmentId("");
      setParentTicket(null);
      setSelectedTicketSummary(createdTicket);
      setTicketDetails(null);
      setCreationNotice(
        `${ticketReference(createdTicket.reference)} was created with status ${statusLabel(createdTicket.status)}.`
      );
      setScreen("details");
      void refreshTickets();
      await refreshDetails(createdTicket.id);
    } catch (error) {
      console.error("Unable to create support ticket:", error);
      setFormError(
        getErrorMessage(error, "Unable to submit your ticket. You can retry this submission.")
      );
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  }

  async function handleReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ticket = visibleTicket;
    const body = replyBody.trim();
    if (!ticket || !isActiveTicket || !body || replyLockRef.current) return;

    replyLockRef.current = true;
    setTicketActionLoading(true);
    setReplyError("");
    setReplySuccess("");
    try {
      await updateMySupportTicket({
        ticketId: ticket.id,
        body,
        status: null,
      });
      setReplyBody("");
      setReplySuccess("Your reply was sent.");
      await refreshDetails(ticket.id);
      void refreshTickets();
    } catch (error) {
      console.error("Could not confirm support ticket reply:", error);
      const rpcError = getErrorMessage(
        error,
        "The reply result could not be confirmed."
      );
      await refreshDetails(ticket.id);
      setReplyError(
        `${rpcError} The conversation was refreshed. Check whether your reply appears before trying again.`
      );
    } finally {
      replyLockRef.current = false;
      setTicketActionLoading(false);
    }
  }

  async function handleReopen() {
    const ticket = visibleTicket;
    if (!ticket || !isResolvedTicket || actionLockRef.current) return;

    actionLockRef.current = true;
    setTicketActionLoading(true);
    setTicketActionError("");
    setTicketActionSuccess("");
    try {
      await updateMySupportTicket({
        ticketId: ticket.id,
        body: null,
        status: "in_progress",
      });
      setTicketActionSuccess("Ticket reopened. You can now reply.");
      await refreshDetails(ticket.id);
      void refreshTickets();
    } catch (error) {
      console.error("Unable to reopen support ticket:", error);
      setTicketActionError(
        getErrorMessage(error, "Unable to reopen this ticket.")
      );
    } finally {
      actionLockRef.current = false;
      setTicketActionLoading(false);
    }
  }

  return (
    <div className="profile-ticket-overlay">
      <section
        className="profile-ticket-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-ticket-panel-title"
      >
        <header className="profile-ticket-header">
          <div className="profile-ticket-header-main">
            {screen !== "raise" && (
              <button
                className="profile-ticket-icon-button"
                type="button"
                aria-label={
                  screen === "details" ? "Back to My Tickets" : "Back to Profile"
                }
                onClick={screen === "details" ? returnToTicketList : onClose}
                disabled={submitting || ticketActionLoading}
              >
                <ArrowLeft size={19} aria-hidden="true" />
              </button>
            )}
            <span className="profile-ticket-header-icon" aria-hidden="true">
              <Ticket size={21} />
            </span>
            <div className="profile-ticket-header-copy">
              <h2 id="profile-ticket-panel-title">
                {screen === "raise"
                  ? parentTicket
                    ? "Create a Follow-up Ticket"
                    : "Raise a Ticket"
                  : screen === "list"
                    ? "My Tickets"
                    : visibleTicket
                      ? ticketReference(visibleTicket.reference)
                      : "Ticket Details"}
              </h2>
              <p>
                {screen === "raise"
                  ? "Tell us what you need help with."
                  : screen === "list"
                    ? "Review and manage your support requests."
                    : visibleTicket?.subject ?? "View your request and conversation."}
              </p>
            </div>
            <button
              className="profile-ticket-icon-button profile-ticket-close"
              type="button"
              aria-label="Close support tickets"
              onClick={onClose}
              disabled={submitting || ticketActionLoading}
            >
              <X size={19} aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="profile-ticket-content">
          {screen === "raise" && (
            <form className="profile-ticket-form" onSubmit={handleCreateTicket}>
              {parentTicket && (
                <div className="profile-ticket-parent" role="status">
                  <span className="profile-ticket-parent-icon">
                    <CheckCircle2 size={18} aria-hidden="true" />
                  </span>
                  <span>
                    Follow-up linked to{" "}
                    <strong>{ticketReference(parentTicket.reference)}</strong>
                  </span>
                </div>
              )}

              <label className="profile-ticket-field">
                <span>Category <b aria-hidden="true">*</b></span>
                <select
                  required
                  value={category}
                  onChange={(event) => updateCategory(event.currentTarget.value)}
                >
                  {TICKET_CATEGORIES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>

              {category === "Other" && (
                <div className="profile-ticket-field">
                  <label htmlFor="profile-ticket-appointment">
                    Appointment <span>(optional)</span>
                  </label>
                  {appointmentsLoading ? (
                    <p className="profile-ticket-inline-state" role="status">
                      Loading your recent appointments…
                    </p>
                  ) : appointmentsError ? (
                    <div className="profile-ticket-inline-error" role="alert">
                      <span>{appointmentsError}</span>
                      <button
                        type="button"
                        onClick={() => setAppointmentRetry((count) => count + 1)}
                      >
                        Retry
                      </button>
                    </div>
                  ) : (
                    <>
                      <select
                        id="profile-ticket-appointment"
                        value={appointmentId}
                        onChange={(event) =>
                          setAppointmentId(event.currentTarget.value)
                        }
                      >
                        <option value="">No appointment linked</option>
                        {appointments.map((appointment) => (
                          <option key={appointment.id} value={appointment.id}>
                            {appointmentLabel(appointment)}
                          </option>
                        ))}
                      </select>
                      {appointmentsLoaded && appointments.length === 0 && (
                        <small>No recent appointments were found.</small>
                      )}
                    </>
                  )}
                </div>
              )}

              <label className="profile-ticket-field">
                <span>Subject <b aria-hidden="true">*</b></span>
                <input
                  required
                  type="text"
                  maxLength={120}
                  value={subject}
                  onChange={(event) => {
                    setSubject(event.currentTarget.value);
                    setFormError("");
                  }}
                  placeholder="Briefly summarize your request"
                />
                <small>{subject.length}/120 characters</small>
              </label>

              <label className="profile-ticket-field">
                <span>Description <b aria-hidden="true">*</b></span>
                <textarea
                  required
                  maxLength={4000}
                  rows={6}
                  value={description}
                  onChange={(event) => {
                    setDescription(event.currentTarget.value);
                    setFormError("");
                  }}
                  placeholder="Share the details that will help us assist you."
                />
                <small>{description.length}/4,000 characters</small>
              </label>

              {formError && (
                <p className="profile-ticket-error" role="alert">
                  {formError}
                </p>
              )}

              <button
                className="profile-ticket-primary"
                type="submit"
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <RefreshCw className="profile-ticket-spin" size={17} />
                    Submitting…
                  </>
                ) : (
                  <>
                    <Send size={17} aria-hidden="true" />
                    Submit Ticket
                  </>
                )}
              </button>
            </form>
          )}

          {screen === "list" && (
            <section className="profile-ticket-list" aria-label="My tickets">
              <div className="profile-ticket-list-toolbar">
                <label className="profile-ticket-search">
                  <span className="profile-ticket-visually-hidden">
                    Search tickets
                  </span>
                  <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.currentTarget.value)}
                    placeholder="Search reference or subject"
                  />
                </label>
                <button
                  className="profile-ticket-refresh"
                  type="button"
                  onClick={() => void refreshTickets()}
                  disabled={ticketsLoading}
                >
                  <RefreshCw
                    className={ticketsLoading ? "profile-ticket-spin" : ""}
                    size={16}
                    aria-hidden="true"
                  />
                  Refresh
                </button>
              </div>

              <div className="profile-ticket-filters" role="group" aria-label="Filter tickets">
                {(["all", "active", "finished"] as const).map((filter) => (
                  <button
                    className={
                      ticketFilter === filter
                        ? "profile-ticket-filter is-selected"
                        : "profile-ticket-filter"
                    }
                    key={filter}
                    type="button"
                    aria-pressed={ticketFilter === filter}
                    onClick={() => setTicketFilter(filter)}
                  >
                    {filter === "all"
                      ? "All"
                      : filter === "active"
                        ? "Active"
                        : "Finished"}
                  </button>
                ))}
              </div>

              {ticketsError && (
                <div className="profile-ticket-error-card" role="alert">
                  <p>{ticketsError}</p>
                  <button type="button" onClick={() => void refreshTickets()}>
                    Try again
                  </button>
                </div>
              )}

              {ticketsError ? null : (ticketsLoading || !ticketsLoaded) &&
                tickets.length === 0 ? (
                <p className="profile-ticket-loading" role="status">
                  <RefreshCw className="profile-ticket-spin" size={17} />
                  Loading your tickets…
                </p>
              ) : !ticketsError && tickets.length === 0 ? (
                <div className="profile-ticket-empty">
                  <span className="profile-ticket-empty-icon">
                    <Ticket size={24} aria-hidden="true" />
                  </span>
                  <h3>No tickets yet</h3>
                  <p>Tickets you raise will appear here.</p>
                  <button
                    className="profile-ticket-primary"
                    type="button"
                    onClick={() => {
                      setParentTicket(null);
                      setScreen("raise");
                    }}
                  >
                    <Plus size={17} aria-hidden="true" />
                    Raise a Ticket
                  </button>
                </div>
              ) : !ticketsError && filteredTickets.length === 0 ? (
                <div className="profile-ticket-empty compact">
                  <h3>No matching tickets</h3>
                  <p>Try another filter or search term.</p>
                </div>
              ) : (
                <div className="profile-ticket-cards">
                  {filteredTickets.map((ticket) => (
                    <button
                      className="profile-ticket-card"
                      key={ticket.id}
                      type="button"
                      onClick={() => openTicket(ticket)}
                    >
                      <span className="profile-ticket-card-top">
                        <span className="profile-ticket-reference">
                          {ticketReference(ticket.reference)}
                        </span>
                        <span
                          className={`profile-ticket-status ${statusClass(ticket.status)}`}
                        >
                          {statusLabel(ticket.status)}
                        </span>
                      </span>
                      <strong className="profile-ticket-subject">
                        {ticket.subject}
                      </strong>
                      <span className="profile-ticket-card-meta">
                        <span>{ticket.category}</span>
                        <span>Priority: {formattedLabel(ticket.priority)}</span>
                      </span>
                      <span className="profile-ticket-card-dates">
                        <span>Created {formatDateTime(ticket.created_at)}</span>
                        <span>Updated {formatDateTime(ticket.updated_at)}</span>
                      </span>
                      <ChevronRight
                        className="profile-ticket-card-chevron"
                        size={18}
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
              )}

              {ticketsLoading && tickets.length > 0 && (
                <p className="profile-ticket-refreshing" role="status">
                  Refreshing tickets…
                </p>
              )}
            </section>
          )}

          {screen === "details" && (
            <section className="profile-ticket-details">
              {creationNotice && (
                <p className="profile-ticket-success" role="status">
                  <CheckCircle2 size={17} aria-hidden="true" />
                  {creationNotice}
                </p>
              )}

              {detailsLoading && !ticketDetails && (
                <p className="profile-ticket-loading" role="status">
                  <RefreshCw className="profile-ticket-spin" size={17} />
                  Loading ticket details…
                </p>
              )}

              {detailsError && (
                <div className="profile-ticket-error-card" role="alert">
                  <p>{detailsError}</p>
                  <button
                    type="button"
                    onClick={() => {
                      if (visibleTicket) void refreshDetails(visibleTicket.id);
                    }}
                    disabled={detailsLoading}
                  >
                    Try again
                  </button>
                </div>
              )}

              {visibleTicket && (
                <>
                  <article className="profile-ticket-summary">
                    <div className="profile-ticket-summary-heading">
                      <div>
                        <span className="profile-ticket-reference">
                          {ticketReference(visibleTicket.reference)}
                        </span>
                        <h3>{visibleTicket.subject}</h3>
                      </div>
                      <span
                        className={`profile-ticket-status ${statusClass(visibleTicket.status)}`}
                      >
                        {statusLabel(visibleTicket.status)}
                      </span>
                    </div>
                    <div className="profile-ticket-summary-meta">
                      <span>{visibleTicket.category}</span>
                      <span>Priority: {formattedLabel(visibleTicket.priority)}</span>
                      <span>Created {formatDateTime(visibleTicket.created_at)}</span>
                      <span>Updated {formatDateTime(visibleTicket.updated_at)}</span>
                    </div>
                  </article>

                  {ticketDetails && (
                    <>
                      <article className="profile-ticket-detail-card">
                        <h3>Original description</h3>
                        {initialMessage && (
                          <div className="profile-ticket-description-meta">
                            <strong>
                              {messageAuthorLabel(
                                initialMessage.author_id,
                                initialMessage.author_role,
                                user?.id
                              )}
                            </strong>
                            <time dateTime={initialMessage.created_at}>
                              {formatDateTime(initialMessage.created_at)}
                            </time>
                          </div>
                        )}
                        <p>
                          {initialMessage?.body ??
                            "No public description is available."}
                        </p>
                      </article>

                      <section className="profile-ticket-detail-card">
                        <div className="profile-ticket-section-title">
                          <MessageCircle size={18} aria-hidden="true" />
                          <h3>Conversation</h3>
                        </div>
                        {conversationMessages.length === 0 ? (
                          <p className="profile-ticket-muted">
                            No replies yet.
                          </p>
                        ) : (
                          <div className="profile-ticket-messages">
                            {conversationMessages.map((message) => {
                              return (
                                <article
                                  className={`profile-ticket-message${
                                    message.author_id === user?.id
                                      ? " is-requester"
                                      : ""
                                  }`}
                                  key={message.id}
                                >
                                  <div className="profile-ticket-message-heading">
                                    <strong>
                                      {messageAuthorLabel(
                                        message.author_id,
                                        message.author_role,
                                        user?.id
                                      )}
                                    </strong>
                                    <time dateTime={message.created_at}>
                                      {formatDateTime(message.created_at)}
                                    </time>
                                  </div>
                                  <p>{message.body}</p>
                                </article>
                              );
                            })}
                          </div>
                        )}
                      </section>

                      <section className="profile-ticket-detail-card">
                        <div className="profile-ticket-section-title">
                          <Clock3 size={18} aria-hidden="true" />
                          <h3>Status history</h3>
                        </div>
                        {ticketDetails.events.length === 0 ? (
                          <p className="profile-ticket-muted">
                            No status history is available.
                          </p>
                        ) : (
                          <ol className="profile-ticket-history">
                            {ticketDetails.events.map((event) => (
                              <li key={event.id}>
                                <span className="profile-ticket-history-dot" />
                                <div>
                                  <strong>
                                    {event.previous_status
                                      ? `${statusLabel(event.previous_status)} → ${statusLabel(event.new_status)}`
                                      : `Ticket created · ${statusLabel(event.new_status)}`}
                                  </strong>
                                  <time dateTime={event.created_at}>
                                    {formatDateTime(event.created_at)}
                                  </time>
                                </div>
                              </li>
                            ))}
                          </ol>
                        )}
                      </section>
                    </>
                  )}

                  {replySuccess && (
                    <p className="profile-ticket-success" role="status">
                      <CheckCircle2 size={17} aria-hidden="true" />
                      {replySuccess}
                    </p>
                  )}
                  {replyError && (
                    <p className="profile-ticket-error" role="alert">
                      {replyError}
                    </p>
                  )}
                  {ticketActionSuccess && (
                    <p className="profile-ticket-success" role="status">
                      <CheckCircle2 size={17} aria-hidden="true" />
                      {ticketActionSuccess}
                    </p>
                  )}
                  {ticketActionError && (
                    <p className="profile-ticket-error" role="alert">
                      {ticketActionError}
                    </p>
                  )}

                  {isActiveTicket && (
                    <form className="profile-ticket-reply" onSubmit={handleReply}>
                      <label className="profile-ticket-field">
                        <span>Reply to this ticket</span>
                        <textarea
                          rows={4}
                          value={replyBody}
                          onChange={(event) => {
                            setReplyBody(event.currentTarget.value);
                            setReplyError("");
                            setReplySuccess("");
                          }}
                          placeholder="Write a public reply…"
                        />
                      </label>
                      <button
                        className="profile-ticket-primary"
                        type="submit"
                        disabled={
                          ticketActionLoading || replyBody.trim().length === 0
                        }
                      >
                        {ticketActionLoading ? (
                          <>
                            <RefreshCw className="profile-ticket-spin" size={17} />
                            Sending…
                          </>
                        ) : (
                          <>
                            <Send size={17} aria-hidden="true" />
                            Send Reply
                          </>
                        )}
                      </button>
                    </form>
                  )}

                  {isResolvedTicket && (
                    <div className="profile-ticket-action-box">
                      <p>Reopen this ticket to continue the conversation.</p>
                      <button
                        className="profile-ticket-primary"
                        type="button"
                        onClick={() => void handleReopen()}
                        disabled={ticketActionLoading}
                      >
                        {ticketActionLoading ? (
                          <RefreshCw className="profile-ticket-spin" size={17} />
                        ) : (
                          <RefreshCw size={17} aria-hidden="true" />
                        )}
                        Reopen Ticket
                      </button>
                    </div>
                  )}

                  {isClosedTicket && (
                    <div className="profile-ticket-action-box">
                      <p>This ticket is closed and can no longer be changed.</p>
                      <button
                        className="profile-ticket-primary"
                        type="button"
                        onClick={() => startFollowUp(visibleTicket)}
                      >
                        <Plus size={17} aria-hidden="true" />
                        Create Follow-up
                      </button>
                    </div>
                  )}
                </>
              )}
            </section>
          )}
        </div>
      </section>

      <style>{`
        .profile-ticket-overlay {
          position: fixed;
          inset: 0;
          z-index: 220;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 22px;
          background: rgba(15, 35, 25, .48);
          backdrop-filter: blur(4px);
        }
        .profile-ticket-panel {
          display: flex;
          width: min(100%, 820px);
          max-height: min(92vh, 960px);
          flex-direction: column;
          overflow: hidden;
          border: 1px solid #dfe9e2;
          border-radius: 22px;
          background: #f7faf7;
          color: #17352a;
          box-shadow: 0 24px 70px rgba(10, 35, 20, .24);
        }
        .profile-ticket-header {
          flex: 0 0 auto;
          padding: 18px 22px;
          border-bottom: 1px solid #e4ebe5;
          background: #fff;
        }
        .profile-ticket-header-main {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .profile-ticket-header-icon {
          display: grid;
          width: 44px;
          height: 44px;
          flex: 0 0 44px;
          place-items: center;
          border-radius: 14px;
          background: #eaf5ee;
          color: #176238;
        }
        .profile-ticket-header-copy {
          min-width: 0;
          flex: 1;
        }
        .profile-ticket-header-copy h2 {
          margin: 0;
          color: #17352a;
          font-size: 20px;
          font-weight: 750;
          letter-spacing: -.02em;
        }
        .profile-ticket-header-copy p {
          margin: 4px 0 0;
          overflow: hidden;
          color: #6b8073;
          font-size: 13px;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .profile-ticket-icon-button {
          display: grid;
          width: 40px;
          height: 40px;
          flex: 0 0 40px;
          place-items: center;
          border: 1px solid #e2eae4;
          border-radius: 12px;
          background: #fff;
          color: #496052;
          cursor: pointer;
          transition: background .15s ease, color .15s ease;
        }
        .profile-ticket-icon-button:hover {
          background: #edf5ef;
          color: #176238;
        }
        .profile-ticket-icon-button:disabled {
          cursor: wait;
          opacity: .58;
        }
        .profile-ticket-content {
          min-height: 0;
          overflow-y: auto;
          padding: 22px;
        }
        .profile-ticket-form,
        .profile-ticket-list,
        .profile-ticket-details {
          width: min(100%, 720px);
          margin: 0 auto;
        }
        .profile-ticket-form {
          display: grid;
          gap: 17px;
        }
        .profile-ticket-parent {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 13px 15px;
          border: 1px solid #d8e9dc;
          border-radius: 13px;
          background: #eff8f1;
          color: #365a42;
          font-size: 14px;
        }
        .profile-ticket-parent-icon {
          display: grid;
          width: 30px;
          height: 30px;
          flex: 0 0 30px;
          place-items: center;
          border-radius: 9px;
          background: #dcefe0;
          color: #176238;
        }
        .profile-ticket-field {
          display: grid;
          gap: 7px;
          color: #274638;
          font-size: 14px;
          font-weight: 650;
        }
        .profile-ticket-field b {
          color: #a63d3d;
          font-weight: 700;
        }
        .profile-ticket-field label span,
        .profile-ticket-field > span > span {
          color: #85988b;
          font-size: 12px;
          font-weight: 500;
        }
        .profile-ticket-field input,
        .profile-ticket-field select,
        .profile-ticket-field textarea,
        .profile-ticket-search input {
          width: 100%;
          min-height: 46px;
          padding: 11px 13px;
          border: 1px solid #dce6df;
          border-radius: 12px;
          outline: 0;
          background: #fff;
          color: #17352a;
          font: inherit;
          font-size: 14px;
          font-weight: 450;
          transition: border-color .15s ease, box-shadow .15s ease;
        }
        .profile-ticket-field textarea {
          min-height: 128px;
          resize: vertical;
          line-height: 1.55;
        }
        .profile-ticket-field input:focus,
        .profile-ticket-field select:focus,
        .profile-ticket-field textarea:focus,
        .profile-ticket-search input:focus {
          border-color: #5a9a69;
          box-shadow: 0 0 0 3px rgba(67, 139, 84, .12);
        }
        .profile-ticket-field small {
          justify-self: end;
          color: #819487;
          font-size: 12px;
          font-weight: 450;
        }
        .profile-ticket-inline-state,
        .profile-ticket-muted {
          margin: 0;
          color: #75897c;
          font-size: 14px;
        }
        .profile-ticket-inline-error {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          color: #a52c2c;
          font-size: 13px;
          font-weight: 500;
        }
        .profile-ticket-inline-error button,
        .profile-ticket-error-card button {
          min-height: 36px;
          padding: 0 12px;
          border: 1px solid #d7e4da;
          border-radius: 10px;
          background: #fff;
          color: #176238;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
        }
        .profile-ticket-primary {
          display: inline-flex;
          min-height: 46px;
          align-items: center;
          justify-content: center;
          gap: 9px;
          padding: 0 18px;
          border: 0;
          border-radius: 12px;
          background: #176238;
          color: #fff;
          font: inherit;
          font-size: 14px;
          font-weight: 700;
          cursor: pointer;
          transition: background .15s ease, opacity .15s ease;
        }
        .profile-ticket-primary:hover:not(:disabled) {
          background: #0e4c28;
        }
        .profile-ticket-primary:disabled {
          cursor: wait;
          opacity: .62;
        }
        .profile-ticket-form > .profile-ticket-primary {
          justify-self: end;
          min-width: 160px;
        }
        .profile-ticket-error,
        .profile-ticket-success {
          display: flex;
          align-items: flex-start;
          gap: 9px;
          margin: 0;
          padding: 12px 14px;
          border-radius: 12px;
          font-size: 13px;
          line-height: 1.5;
        }
        .profile-ticket-error {
          border: 1px solid #f0d7d7;
          background: #fff5f5;
          color: #a52c2c;
        }
        .profile-ticket-success {
          border: 1px solid #d6e9d9;
          background: #eef8f0;
          color: #24633a;
        }
        .profile-ticket-list-toolbar {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .profile-ticket-search {
          min-width: 0;
          flex: 1;
        }
        .profile-ticket-search input {
          min-height: 42px;
          padding: 9px 12px;
        }
        .profile-ticket-refresh {
          display: inline-flex;
          min-height: 42px;
          align-items: center;
          justify-content: center;
          gap: 7px;
          padding: 0 12px;
          border: 1px solid #dce6df;
          border-radius: 11px;
          background: #fff;
          color: #3c5947;
          font-size: 13px;
          font-weight: 650;
          cursor: pointer;
        }
        .profile-ticket-refresh:disabled {
          cursor: wait;
          opacity: .6;
        }
        .profile-ticket-filters {
          display: flex;
          gap: 8px;
          margin: 14px 0 16px;
          padding-bottom: 13px;
          border-bottom: 1px solid #e3ebe5;
        }
        .profile-ticket-filter {
          min-height: 36px;
          padding: 0 14px;
          border: 1px solid transparent;
          border-radius: 10px;
          background: transparent;
          color: #61776a;
          font-size: 13px;
          font-weight: 650;
          cursor: pointer;
        }
        .profile-ticket-filter.is-selected {
          border-color: #d5e7d8;
          background: #eaf5ed;
          color: #176238;
        }
        .profile-ticket-cards {
          display: grid;
          gap: 10px;
        }
        .profile-ticket-card {
          position: relative;
          display: grid;
          width: 100%;
          gap: 8px;
          padding: 16px 42px 15px 16px;
          border: 1px solid #e1e9e3;
          border-radius: 15px;
          background: #fff;
          color: #17352a;
          text-align: left;
          cursor: pointer;
          transition: transform .15s ease, border-color .15s ease, box-shadow .15s ease;
        }
        .profile-ticket-card:hover {
          transform: translateY(-1px);
          border-color: #c8ddce;
          box-shadow: 0 6px 16px rgba(25, 61, 39, .07);
        }
        .profile-ticket-card-top,
        .profile-ticket-card-meta,
        .profile-ticket-card-dates {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 7px 12px;
        }
        .profile-ticket-card-top {
          justify-content: space-between;
        }
        .profile-ticket-reference {
          color: #176238;
          font-size: 13px;
          font-weight: 800;
          letter-spacing: .02em;
        }
        .profile-ticket-status {
          display: inline-flex;
          min-height: 25px;
          align-items: center;
          padding: 0 9px;
          border: 1px solid #dce9df;
          border-radius: 999px;
          background: #f0f7f1;
          color: #287044;
          font-size: 11px;
          font-weight: 750;
          white-space: nowrap;
        }
        .profile-ticket-status-in_progress {
          border-color: #d6e4f4;
          background: #f0f6fd;
          color: #355f8b;
        }
        .profile-ticket-status-waiting_for_user {
          border-color: #f0e2c6;
          background: #fff9eb;
          color: #8e6825;
        }
        .profile-ticket-status-resolved {
          border-color: #d7e8da;
          background: #f1f8f2;
          color: #39744b;
        }
        .profile-ticket-status-closed {
          border-color: #e1e6e2;
          background: #f3f5f3;
          color: #64746a;
        }
        .profile-ticket-subject {
          overflow-wrap: anywhere;
          color: #243f30;
          font-size: 15px;
          font-weight: 750;
          line-height: 1.4;
        }
        .profile-ticket-card-meta {
          color: #62786a;
          font-size: 12px;
        }
        .profile-ticket-card-dates {
          color: #88988e;
          font-size: 11px;
        }
        .profile-ticket-card-chevron {
          position: absolute;
          top: 50%;
          right: 15px;
          color: #8ca094;
          transform: translateY(-50%);
        }
        .profile-ticket-loading,
        .profile-ticket-refreshing {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          margin: 22px 0;
          color: #6e8375;
          font-size: 14px;
        }
        .profile-ticket-refreshing {
          justify-content: flex-start;
          margin: 12px 0 0;
          font-size: 12px;
        }
        .profile-ticket-error-card {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin: 14px 0;
          padding: 14px;
          border: 1px solid #f0d7d7;
          border-radius: 13px;
          background: #fff5f5;
          color: #a52c2c;
          font-size: 13px;
        }
        .profile-ticket-error-card p {
          margin: 0;
          overflow-wrap: anywhere;
        }
        .profile-ticket-empty {
          display: flex;
          min-height: 230px;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 28px;
          border: 1px dashed #d8e5db;
          border-radius: 16px;
          background: rgba(255, 255, 255, .72);
          text-align: center;
        }
        .profile-ticket-empty.compact {
          min-height: 145px;
        }
        .profile-ticket-empty-icon {
          display: grid;
          width: 48px;
          height: 48px;
          place-items: center;
          border-radius: 15px;
          background: #eaf5ee;
          color: #176238;
        }
        .profile-ticket-empty h3 {
          margin: 12px 0 4px;
          color: #234431;
          font-size: 17px;
        }
        .profile-ticket-empty p {
          margin: 0 0 15px;
          color: #73877a;
          font-size: 13px;
        }
        .profile-ticket-summary,
        .profile-ticket-detail-card,
        .profile-ticket-action-box {
          margin-bottom: 12px;
          padding: 17px;
          border: 1px solid #e1e9e3;
          border-radius: 15px;
          background: #fff;
          box-shadow: 0 3px 12px rgba(25, 61, 39, .035);
        }
        .profile-ticket-summary-heading {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
        }
        .profile-ticket-summary-heading h3 {
          margin: 5px 0 0;
          overflow-wrap: anywhere;
          color: #213e2d;
          font-size: 17px;
          line-height: 1.4;
        }
        .profile-ticket-summary-meta {
          display: flex;
          flex-wrap: wrap;
          gap: 7px 14px;
          margin-top: 13px;
          color: #708377;
          font-size: 12px;
        }
        .profile-ticket-detail-card h3,
        .profile-ticket-section-title h3 {
          margin: 0;
          color: #284736;
          font-size: 15px;
          font-weight: 750;
        }
        .profile-ticket-detail-card > p {
          margin: 10px 0 0;
          color: #536b5c;
          font-size: 14px;
          line-height: 1.6;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }
        .profile-ticket-description-meta {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-top: 9px;
          color: #647a6b;
          font-size: 11px;
        }
        .profile-ticket-description-meta time {
          color: #819387;
        }
        .profile-ticket-section-title {
          display: flex;
          align-items: center;
          gap: 9px;
          margin-bottom: 13px;
          color: #287044;
        }
        .profile-ticket-messages {
          display: grid;
          gap: 10px;
        }
        .profile-ticket-message {
          padding: 13px 14px;
          border: 1px solid #e5ece6;
          border-radius: 12px;
          background: #f9fbf9;
        }
        .profile-ticket-message.is-requester {
          border-color: #d8e9dc;
          background: #f1f8f2;
        }
        .profile-ticket-message-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          color: #41604c;
          font-size: 12px;
        }
        .profile-ticket-message-heading time,
        .profile-ticket-history time {
          color: #819387;
          font-size: 11px;
          font-weight: 450;
        }
        .profile-ticket-message p {
          margin: 8px 0 0;
          color: #435b4c;
          font-size: 14px;
          line-height: 1.55;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }
        .profile-ticket-history {
          display: grid;
          gap: 14px;
          margin: 0;
          padding: 0;
          list-style: none;
        }
        .profile-ticket-history li {
          display: flex;
          align-items: flex-start;
          gap: 11px;
        }
        .profile-ticket-history-dot {
          width: 9px;
          height: 9px;
          flex: 0 0 9px;
          margin-top: 4px;
          border-radius: 50%;
          background: #4a8d5b;
          box-shadow: 0 0 0 4px #eaf5ed;
        }
        .profile-ticket-history li > div {
          display: grid;
          gap: 3px;
        }
        .profile-ticket-history strong {
          color: #455e4d;
          font-size: 13px;
          font-weight: 650;
        }
        .profile-ticket-reply {
          display: grid;
          gap: 12px;
          margin-top: 14px;
          padding: 16px;
          border: 1px solid #dce8df;
          border-radius: 15px;
          background: #f2f8f3;
        }
        .profile-ticket-reply .profile-ticket-primary {
          justify-self: end;
          min-width: 140px;
        }
        .profile-ticket-action-box {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
          margin-top: 14px;
        }
        .profile-ticket-action-box p {
          margin: 0;
          color: #62776a;
          font-size: 13px;
          line-height: 1.5;
        }
        .profile-ticket-visually-hidden {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip: rect(0, 0, 0, 0);
          white-space: nowrap;
          clip-path: inset(50%);
        }
        .profile-ticket-panel button:focus-visible {
          outline: 3px solid rgba(48, 147, 77, .35);
          outline-offset: 2px;
        }
        .profile-ticket-spin {
          animation: profile-ticket-spin 1s linear infinite;
        }
        @keyframes profile-ticket-spin {
          to { transform: rotate(360deg); }
        }
        @media (max-width: 640px) {
          .profile-ticket-overlay {
            align-items: stretch;
            padding: 0;
          }
          .profile-ticket-panel {
            width: 100%;
            max-height: 100dvh;
            border: 0;
            border-radius: 0;
          }
          .profile-ticket-header {
            padding: 13px 15px;
          }
          .profile-ticket-header-main {
            gap: 9px;
          }
          .profile-ticket-header-icon {
            width: 40px;
            height: 40px;
            flex-basis: 40px;
            border-radius: 12px;
          }
          .profile-ticket-header-copy h2 {
            font-size: 18px;
          }
          .profile-ticket-header-copy p {
            font-size: 12px;
          }
          .profile-ticket-icon-button {
            width: 38px;
            height: 38px;
            flex-basis: 38px;
          }
          .profile-ticket-content {
            padding: 16px;
          }
          .profile-ticket-form {
            gap: 15px;
          }
          .profile-ticket-summary,
          .profile-ticket-detail-card,
          .profile-ticket-action-box {
            padding: 14px;
          }
          .profile-ticket-action-box {
            align-items: stretch;
            flex-direction: column;
          }
          .profile-ticket-action-box .profile-ticket-primary {
            width: 100%;
          }
          .profile-ticket-card-dates {
            display: grid;
            gap: 4px;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .profile-ticket-spin {
            animation: none;
          }
          .profile-ticket-card,
          .profile-ticket-icon-button,
          .profile-ticket-primary {
            transition: none;
          }
        }
      `}</style>
    </div>
  );
}
