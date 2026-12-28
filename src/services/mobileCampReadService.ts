import { supabase } from "../lib/supabase";

export type MobileCamp = {
  id: string;
  areaName: string;
  district: string;
  state: string;
  scheduledDate: string;
  startTime: string;
  endTime: string;
  status: string;
  vanName: string | null;
  registrationNumber: string | null;
  equipmentList: string[];
  mapsUrl: string | null;
};

export type MobileCampAppointment = {
  id: string;
  campId: string;
  patientId: string;
  timeSlot: string;
  testsRequested: string[];
  status: string;
  createdAt: string;
  camp: MobileCamp | null;
};

export type MobileCampAppointmentStatus = "booked" | "approved";

type CampRow = {
  id: string;
  area_name: string | null;
  district: string | null;
  state: string | null;
  scheduled_date: string;
  start_time: string;
  end_time: string;
  van_id: string | null;
  status: string;
  maps_url: string | null;
};

type VanRelation = {
  name: string | null;
  registration_number: string | null;
  equipment_list: unknown;
} | null;

type CampVanRelationRow = {
  id: string;
  vans: VanRelation | VanRelation[];
};

type Relation<T> = T | T[] | null;

type MobileCampAppointmentCampRow = {
  id: string;
  area_name: string | null;
  district: string | null;
  state: string | null;
  scheduled_date: string;
  start_time: string;
  end_time: string;
  status: string;
  maps_url: string | null;
  vans: VanRelation | VanRelation[];
};

type MobileCampAppointmentRow = {
  id: string;
  camp_id: string;
  patient_id: string;
  time_slot: string;
  tests_requested: unknown;
  status: string;
  created_at: string;
  van_camps: Relation<MobileCampAppointmentCampRow>;
};

function firstRelation<T>(relation: Relation<T>): T | null {
  return Array.isArray(relation) ? relation[0] ?? null : relation;
}

function getEquipmentList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is string => typeof item === "string" && item.trim().length > 0,
  );
}

function getTodayDateKey() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export async function getScheduledMobileCamps(): Promise<{
  camps: MobileCamp[];
  vanDetailsError: string | null;
}> {
  const { data: campData, error: campError } = await supabase
    .from("van_camps")
    .select(
      "id, area_name, district, state, scheduled_date, start_time, end_time, van_id, status, maps_url",
    )
    .eq("status", "scheduled")
    .gte("scheduled_date", getTodayDateKey())
    .order("scheduled_date", { ascending: true });

  if (campError) {
    throw new Error(`Unable to load scheduled mobile camps: ${campError.message}`);
  }

  const campRows = (campData ?? []) as CampRow[];
  const camps: MobileCamp[] = campRows.map((camp) => ({
    id: camp.id,
    areaName: camp.area_name ?? "",
    district: camp.district ?? "",
    state: camp.state ?? "",
    scheduledDate: camp.scheduled_date,
    startTime: camp.start_time,
    endTime: camp.end_time,
    status: camp.status,
    vanName: null,
    registrationNumber: null,
    equipmentList: [],
    mapsUrl: camp.maps_url,
  }));

  if (camps.length === 0) {
    return { camps, vanDetailsError: null };
  }

  const { data: relationData, error: relationError } = await supabase
    .from("van_camps")
    .select("id, vans(name, registration_number, equipment_list)")
    .in(
      "id",
      camps.map((camp) => camp.id),
    );

  if (relationError) {
    console.error("Mobile camp van relationship query failed:", relationError.message);
    return { camps, vanDetailsError: relationError.message };
  }

  const vanByCampId = new Map<string, NonNullable<VanRelation>>();
  for (const row of (relationData ?? []) as CampVanRelationRow[]) {
    const van = Array.isArray(row.vans) ? row.vans[0] ?? null : row.vans;
    if (van) {
      vanByCampId.set(row.id, van);
    }
  }

  return {
    camps: camps.map((camp) => {
      const van = vanByCampId.get(camp.id);
      return {
        ...camp,
        vanName: van?.name ?? null,
        registrationNumber: van?.registration_number ?? null,
        equipmentList: getEquipmentList(van?.equipment_list),
      };
    }),
    vanDetailsError: null,
  };
}

export async function getMyMobileCampAppointments(): Promise<
  MobileCampAppointment[]
> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw authError;
  if (!user) throw new Error("Sign in to view your mobile camp appointments.");

  const { data, error } = await supabase
    .from("van_appointments")
    .select(
      "id, camp_id, patient_id, time_slot, tests_requested, status, created_at, van_camps(id, area_name, district, state, scheduled_date, start_time, end_time, status, maps_url, vans(name, registration_number, equipment_list))",
    )
    .eq("patient_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Unable to load your mobile camp appointments: ${error.message}`);
  }

  return ((data ?? []) as unknown as MobileCampAppointmentRow[]).map((row) => {
    const campRow = firstRelation(row.van_camps);
    const van = campRow
      ? firstRelation(campRow.vans)
      : null;

    return {
      id: row.id,
      campId: row.camp_id,
      patientId: row.patient_id,
      timeSlot: row.time_slot,
      testsRequested: Array.isArray(row.tests_requested)
        ? row.tests_requested.filter(
            (test): test is string => typeof test === "string",
          )
        : [],
      status: row.status,
      createdAt: row.created_at,
      camp: campRow
        ? {
            id: campRow.id,
            areaName: campRow.area_name ?? "",
            district: campRow.district ?? "",
            state: campRow.state ?? "",
            scheduledDate: campRow.scheduled_date,
            startTime: campRow.start_time,
            endTime: campRow.end_time,
            status: campRow.status,
            vanName: van?.name ?? null,
            registrationNumber: van?.registration_number ?? null,
            equipmentList: getEquipmentList(van?.equipment_list),
            mapsUrl: campRow.maps_url,
          }
        : null,
    };
  });
}

export async function bookMobileCampAppointment(input: {
  campId: string;
  timeSlot: string;
  testsRequested: string[];
  status: MobileCampAppointmentStatus;
}): Promise<MobileCampAppointment> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw authError;
  if (!user) throw new Error("Sign in before booking a mobile camp appointment.");

  const { data, error } = await supabase
    .from("van_appointments")
    .insert({
      camp_id: input.campId,
      patient_id: user.id,
      time_slot: input.timeSlot,
      tests_requested: input.testsRequested,
      status: input.status,
    })
    .select("id, camp_id, patient_id, time_slot, tests_requested, status, created_at")
    .single();

  if (error) throw error;
  if (!data) throw new Error("The mobile camp appointment could not be confirmed.");

  return {
    id: data.id,
    campId: data.camp_id,
    patientId: data.patient_id,
    timeSlot: data.time_slot,
    testsRequested: Array.isArray(data.tests_requested)
      ? data.tests_requested.filter(
          (test): test is string => typeof test === "string",
        )
      : [],
    status: data.status,
    createdAt: data.created_at,
    camp: null,
  };
}
