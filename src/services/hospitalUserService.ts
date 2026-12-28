import { supabase } from "../lib/supabase";

export interface Hospital {
  id: string;
  name: string;
  legal_name: string;
  type: string;
  address: string;
  locality: string;
  city: string;
  state: string;
  district: string;
  pin: string;
  website: string;
  beds: number;
  year: string;
  hours: string;
  facilities: string;
  emergency: number;
  emergency24: number;
  consultation_modes: string;
  photo_url: string;
  location_url: string;
  status: string;
  created_at: string;
}

export interface HospitalDepartment {
  id: string;
  hospital_id: string;
  name: string;
  specialty: string;
  description: string;
  active: number;
}

export interface HospitalDoctor {
  id: string;
  hospital_id: string;
  department_id: string;
  name: string;
  specialty: string;
  qualification: string;
  registration: string;
  authority: string;
  experience: number;
  languages: string;
  fee: number;
  active: number;
}

export interface HospitalSchedule {
  id: string;
  hospital_id: string;
  doctor_id: string;
  day: number;
  start: string;
  end: string;
  duration: number;
  break_start: string;
  break_end: string;
  mode: string;
  date: string | null;
}

// 1. Approved hospitals
export async function getApprovedHospitals(): Promise<Hospital[]> {
  const { data, error } = await supabase
    .from("hospitals")
    .select(`
      id,
      name,
      legal_name,
      type,
      address,
      locality,
      city,
      state,
      district,
      pin,
      website,
      beds,
      year,
      hours,
      facilities,
      emergency,
      emergency24,
      consultation_modes,
      photo_url,
      location_url,
      status,
      created_at
    `)
    .eq("status", "approved")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Approved hospitals fetch error:", error);
    throw error;
  }

  return (data ?? []) as Hospital[];
}

// 2. Hospital departments
export async function getHospitalDepartments(
  hospitalId: string
): Promise<HospitalDepartment[]> {
  const { data, error } = await supabase
    .from("hospital_departments")
    .select(`
      id,
      hospital_id,
      name,
      specialty,
      description,
      active
    `)
    .eq("hospital_id", hospitalId)
    .eq("active", 1)
    .order("name");

  if (error) {
    console.error("Hospital departments fetch error:", error);
    throw error;
  }

  return (data ?? []) as HospitalDepartment[];
}

export async function getHospitalDepartmentsForHospitals(
  hospitalIds: string[]
): Promise<HospitalDepartment[]> {
  const uniqueHospitalIds = [...new Set(hospitalIds.filter(Boolean))];
  if (uniqueHospitalIds.length === 0) return [];

  const { data, error } = await supabase
    .from("hospital_departments")
    .select(`
      id,
      hospital_id,
      name,
      specialty,
      description,
      active
    `)
    .in("hospital_id", uniqueHospitalIds)
    .eq("active", 1)
    .order("name");

  if (error) {
    console.error("Hospital directory departments fetch error:", error);
    throw error;
  }

  return (data ?? []) as HospitalDepartment[];
}

// 3. Active hospital doctors
export async function getHospitalDoctors(
  hospitalId: string
): Promise<HospitalDoctor[]> {
  const { data, error } = await supabase
    .from("hospital_doctors")
    .select(`
      id,
      hospital_id,
      department_id,
      name,
      specialty,
      qualification,
      registration,
      authority,
      experience,
      languages,
      fee,
      active
    `)
    .eq("hospital_id", hospitalId)
    .eq("active", 1)
    .order("name");

  if (error) {
    console.error("Hospital doctors fetch error:", error);
    throw error;
  }

  return (data ?? []) as HospitalDoctor[];
}

// 4. Doctor schedules
export async function getHospitalSchedules(
  hospitalId: string
): Promise<HospitalSchedule[]> {
  const { data, error } = await supabase
    .from("hospital_doctor_schedules")
    .select(`
      id,
      hospital_id,
      doctor_id,
      day,
      start,
      "end",
      duration,
      break_start,
      break_end,
      mode,
      date
    `)
    .eq("hospital_id", hospitalId)
    .order("day");

  if (error) {
    console.error("Hospital schedules fetch error:", error);
    throw error;
  }

  return (data ?? []) as HospitalSchedule[];
}