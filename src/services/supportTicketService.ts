import { supabase } from "../lib/supabase";

export type SupportTicketCategory =
  | "Account"
  | "Appointments"
  | "Payments and Refunds"
  | "App Issues"
  | "Other";

export type SupportTicket = {
  id: string;
  reference: number | string;
  category: string;
  subject: string;
  status: string;
  priority: string;
  created_at: string;
  updated_at: string;
};

export type SupportTicketMessage = {
  id: number;
  ticket_id: string;
  author_id: string | null;
  author_role: string;
  body: string;
  is_internal: boolean;
  created_at: string;
};

export type SupportTicketEvent = {
  id: number;
  ticket_id: string;
  previous_status: string | null;
  new_status: string;
  created_at: string;
};

export type SupportTicketDetails = {
  ticket: SupportTicket;
  messages: SupportTicketMessage[];
  events: SupportTicketEvent[];
};

const TICKET_COLUMNS =
  "id, reference, category, subject, status, priority, created_at, updated_at";

async function getAuthenticatedRequesterId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();

  if (error) {
    console.error("Support ticket authentication check failed:", error.message);
    throw new Error(error.message);
  }

  if (!data.user) {
    throw new Error("Sign in to access your support tickets.");
  }

  return data.user.id;
}

export async function getMySupportTickets(): Promise<SupportTicket[]> {
  const requesterId = await getAuthenticatedRequesterId();
  const { data, error } = await supabase
    .from("support_tickets")
    .select(TICKET_COLUMNS)
    .eq("requester_id", requesterId)
    .order("updated_at", { ascending: false });

  if (error) {
    console.error("Failed to load requester support tickets:", error.message);
    throw new Error(error.message);
  }

  return (data ?? []) as SupportTicket[];
}

export async function getMySupportTicketDetails(
  ticketId: string
): Promise<SupportTicketDetails> {
  const requesterId = await getAuthenticatedRequesterId();
  const { data: ticketData, error: ticketError } = await supabase
    .from("support_tickets")
    .select(TICKET_COLUMNS)
    .eq("id", ticketId)
    .eq("requester_id", requesterId)
    .maybeSingle();

  if (ticketError) {
    console.error("Failed to load requester support ticket:", ticketError.message);
    throw new Error(ticketError.message);
  }
  if (!ticketData) {
    throw new Error("Ticket not found or no longer available.");
  }

  const [messagesResult, eventsResult] = await Promise.all([
    supabase
      .from("support_ticket_messages")
      .select("id, ticket_id, author_id, author_role, body, is_internal, created_at")
      .eq("ticket_id", ticketId)
      .eq("is_internal", false)
      .order("created_at", { ascending: true }),
    supabase
      .from("support_ticket_events")
      .select("id, ticket_id, previous_status, new_status, created_at")
      .eq("ticket_id", ticketId)
      .order("created_at", { ascending: true }),
  ]);

  if (messagesResult.error) {
    console.error(
      "Failed to load public support ticket messages:",
      messagesResult.error.message
    );
    throw new Error(messagesResult.error.message);
  }
  if (eventsResult.error) {
    console.error(
      "Failed to load support ticket status history:",
      eventsResult.error.message
    );
    throw new Error(eventsResult.error.message);
  }

  const publicMessages = ((messagesResult.data ?? []) as SupportTicketMessage[])
    .filter((message) => !message.is_internal)
    .sort(
      (left, right) =>
        new Date(left.created_at).getTime() -
        new Date(right.created_at).getTime()
    );

  return {
    ticket: ticketData as SupportTicket,
    messages: publicMessages,
    events: ((eventsResult.data ?? []) as SupportTicketEvent[]).sort(
      (left, right) =>
        new Date(left.created_at).getTime() -
        new Date(right.created_at).getTime()
    ),
  };
}

export async function createMySupportTicket(input: {
  requestKey: string;
  category: SupportTicketCategory;
  subject: string;
  body: string;
  appointmentId: string | null;
  parentTicketId: string | null;
}): Promise<SupportTicket> {
  await getAuthenticatedRequesterId();

  const { data, error } = await supabase.rpc("create_support_ticket", {
    p_request_key: input.requestKey,
    p_category: input.category,
    p_subject: input.subject,
    p_body: input.body,
    p_appointment_id: input.appointmentId,
    p_parent_ticket_id: input.parentTicketId,
  });

  if (error) {
    console.error("Support ticket creation failed:", error.message);
    throw new Error(error.message);
  }
  if (!data) {
    throw new Error("The support service did not return the created ticket.");
  }

  return data as SupportTicket;
}

export async function updateMySupportTicket(input: {
  ticketId: string;
  body: string | null;
  status: "in_progress" | null;
}): Promise<void> {
  const requesterId = await getAuthenticatedRequesterId();
  const { data: ticket, error: ticketError } = await supabase
    .from("support_tickets")
    .select("id")
    .eq("id", input.ticketId)
    .eq("requester_id", requesterId)
    .maybeSingle();

  if (ticketError) {
    console.error(
      "Failed to verify support ticket ownership:",
      ticketError.message
    );
    throw new Error(ticketError.message);
  }
  if (!ticket) {
    throw new Error("Ticket not found or no longer available.");
  }

  const { error } = await supabase.rpc("update_support_ticket", {
    p_ticket_id: input.ticketId,
    p_body: input.body,
    p_internal: false,
    p_status: input.status,
    p_priority: null,
  });

  if (error) {
    console.error("Support ticket update failed:", error.message);
    throw new Error(error.message);
  }
}
