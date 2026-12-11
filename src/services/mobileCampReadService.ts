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
  equipmentList: unknown;
  mapsUrl: string | null;
};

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

function getTodayDateKey() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export async function getScheduledMobileCamps(
  profileState?: string | null,
): Promise<{ camps: MobileCamp[]; vanDetailsError: string | null }> {
  let campQuery = supabase
    .from("van_camps")
    .select(
      "id, area_name, district, state, scheduled_date, start_time, end_time, van_id, status, maps_url",
    )
    .eq("status", "scheduled")
    .gte("scheduled_date", getTodayDateKey())
    .order("scheduled_date", { ascending: true });

  const normalizedState = profileState?.trim();
  if (normalizedState) {
    campQuery = campQuery.eq("state", normalizedState);
  }

  const { data: campData, error: campError } = await campQuery;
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
    equipmentList: null,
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
        equipmentList: van?.equipment_list ?? null,
      };
    }),
    vanDetailsError: null,
  };
}
