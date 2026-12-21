import { supabase } from "../lib/supabase";

type GeoCodeColumn = "State" | "District" | "Mandal" | "GramPanchayat";
type GeoCodeFilters = Partial<Record<GeoCodeColumn, string>>;

async function getDistinctValues(
  column: GeoCodeColumn,
  filters: GeoCodeFilters = {}
) {
  const values = new Map<string, string>();
  let lastValue: string | undefined;

  while (true) {
    let query = supabase
      .from("GeoCodes")
      .select(column)
      .not(column, "is", null)
      .neq(column, "")
      .order(column, { ascending: true })
      .limit(1);

    for (const [filterColumn, filterValue] of Object.entries(filters)) {
      if (filterValue) {
        query = query.eq(filterColumn, filterValue);
      }
    }

    if (lastValue !== undefined) {
      query = query.gt(column, lastValue);
    }

    const { data, error } = await query.maybeSingle();
    if (error) {
      throw new Error(`Unable to load ${column} values: ${error.message}`);
    }
    if (!data) break;

    const row = data as Record<GeoCodeColumn, unknown>;
    const rawValue = row[column];
    if (typeof rawValue !== "string") {
      throw new Error(`The GeoCodes ${column} value is not text.`);
    }

    lastValue = rawValue;
    const value = rawValue.trim();
    if (value) {
      const normalizedValue = value.toLocaleLowerCase("en");
      if (!values.has(normalizedValue)) {
        values.set(normalizedValue, value);
      }
    }
  }

  return [...values.values()].sort((first, second) =>
    first.localeCompare(second, undefined, { sensitivity: "base" })
  );
}

export function getGeoStates() {
  return getDistinctValues("State");
}

export function getGeoDistricts(state: string) {
  return getDistinctValues("District", { State: state });
}

export function getGeoMandals(state: string, district: string) {
  return getDistinctValues("Mandal", { State: state, District: district });
}

export function getGeoGramPanchayats(
  state: string,
  district: string,
  mandal: string
) {
  return getDistinctValues("GramPanchayat", {
    State: state,
    District: district,
    Mandal: mandal,
  });
}
