import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import hospitalsHeroImage from "../assets/landing-service-hospitals.webp";
import { preloadHeroImage } from "../lib/preloadHeroImage";
import {
  Activity,
  ArrowLeft,
  BedDouble,
  Building2,
  CalendarCheck,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Clock,
  Filter,
  GraduationCap,
  Hospital as HospitalIcon,
  IndianRupee,
  Languages,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  Siren,
  Stethoscope,
  Users,
  UserRound,
} from "lucide-react";

import {
  getApprovedHospitals,
  getHospitalDepartments,
  getHospitalDepartmentsForHospitals,
  getHospitalDoctors,
  getHospitalSchedules,
  type Hospital,
  type HospitalDepartment,
  type HospitalDoctor,
  type HospitalSchedule,
} from "../services/hospitalUserService";
import {
  getMyAppointments,
  type PatientAppointment,
} from "../services/clinicService";
import {
  getCurrentUser,
  getUserProfile,
} from "../services/homeService";
import type { UserProfile } from "../types/home";

type WorkingHour = {
  day: string;
  opening: string;
  closing: string;
};

type PatientDetails = {
  name: string;
  age: string;
  dateOfBirth: string;
  gender: string;
  mobile: string;
  email: string;
  reason: string;
};

type HospitalDepartmentListing = {
  department: HospitalDepartment;
  hospitalName: string;
};

function parseStoredValue(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  if (!trimmed) return null;

  try {
    return JSON.parse(trimmed) as unknown;
  } catch {
    return trimmed;
  }
}

function getField(record: Record<string, unknown>, names: string[]): string {
  const normalized = new Map(
    Object.entries(record).map(([key, value]) => [
      key.toLowerCase().replace(/[_\s-]/g, ""),
      value,
    ]),
  );
  for (const name of names) {
    const value = normalized.get(name.toLowerCase().replace(/[_\s-]/g, ""));
    if (typeof value === "string" || typeof value === "number") {
      const text = String(value).trim();
      if (text) return text;
    }
  }
  return "";
}

function parseWorkingHours(value: unknown): WorkingHour[] {
  const parsed = parseStoredValue(value);
  const result: WorkingHour[] = [];
  const dayNames = new Set(DAYS.map((day) => day.toLowerCase()));
  const dayAliases: Record<string, string> = {
    sun: "Sunday",
    mon: "Monday",
    tue: "Tuesday",
    tues: "Tuesday",
    wed: "Wednesday",
    thu: "Thursday",
    thur: "Thursday",
    thurs: "Thursday",
    fri: "Friday",
    sat: "Saturday",
  };
  const normalizeDay = (day: string) => {
    const clean = day.trim();
    const lower = clean.toLowerCase();
    return dayNames.has(lower)
      ? DAYS.find((item) => item.toLowerCase() === lower) ?? ""
      : dayAliases[lower] ?? "";
  };
  const addSchedule = (
    day: string,
    schedule: Record<string, unknown>,
  ) => {
    const opening = getField(schedule, [
      "open",
      "opening",
      "opening_time",
      "open_time",
      "start",
      "start_time",
      "from",
    ]);
    const closing = getField(schedule, [
      "close",
      "closing",
      "closing_time",
      "close_time",
      "end",
      "end_time",
      "to",
    ]);
    const explicitDay = normalizeDay(
      getField(schedule, ["day", "weekday", "week_day"]),
    );
    if (opening && closing) {
      result.push({ day: explicitDay || normalizeDay(day), opening, closing });
    }
  };

  const visit = (item: unknown, day = "") => {
    if (Array.isArray(item)) {
      item.forEach((entry) => visit(entry));
      return;
    }
    if (typeof item === "string") {
      const match = item.match(
        /^\s*(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sun|Mon|Tue|Wed|Thu|Fri|Sat)\s*[:,-]\s*(.+?)\s*(?:-|–|to)\s*(.+?)\s*$/i,
      );
      if (match) {
        result.push({
          day: normalizeDay(match[1]),
          opening: match[2].trim(),
          closing: match[3].trim(),
        });
      }
      return;
    }
    if (!item || typeof item !== "object") return;

    const record = item as Record<string, unknown>;
    const hasTimes =
      getField(record, ["open", "opening", "opening_time", "open_time", "start", "start_time", "from"]) &&
      getField(record, ["close", "closing", "closing_time", "close_time", "end", "end_time", "to"]);
    if (hasTimes) {
      addSchedule(day, record);
      return;
    }

    Object.entries(record).forEach(([key, entry]) => {
      const mappedDay = normalizeDay(key);
      if (mappedDay) {
        if (typeof entry === "string") {
          const match = entry.match(/^\s*(.+?)\s*(?:-|–|to)\s*(.+?)\s*$/i);
          if (match) {
            result.push({
              day: mappedDay,
              opening: match[1].trim(),
              closing: match[2].trim(),
            });
          }
        } else {
          visit(entry, mappedDay);
        }
      } else if (entry && typeof entry === "object") {
        visit(entry);
      }
    });
  };

  visit(parsed);
  return result;
}

function parseList(value: unknown): string[] {
  const parsed = parseStoredValue(value);
  if (Array.isArray(parsed)) {
    return parsed.flatMap((item) => parseList(item));
  }
  if (typeof parsed === "string") {
    return parsed
      .split(/[,;|\n]+/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  if (parsed && typeof parsed === "object") {
    const record = parsed as Record<string, unknown>;
    const label = getField(record, ["name", "label", "facility", "value"]);
    if (label) return [label];
    return Object.entries(record)
      .filter(([, item]) => item === true)
      .map(([key]) => key.trim())
      .filter(Boolean);
  }
  return [];
}

function FacilityIcon({ facility }: { facility: string }) {
  const label = facility.toLowerCase();
  if (/emergency|ambulance|trauma/.test(label)) return <Siren size={16} />;
  if (/bed|ward|icu|inpatient/.test(label)) return <BedDouble size={16} />;
  if (/doctor|consult|clinic|medical/.test(label)) return <Stethoscope size={16} />;
  if (/accredit|safety|security/.test(label)) return <ShieldCheck size={16} />;
  if (/pharmacy|building/.test(label)) return <Building2 size={16} />;
  return <Activity size={16} />;
}

const DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

function istDateKey(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";

  return `${part("year")}-${part("month")}-${part("day")}`;
}

function addDaysToDateKey(dateKey: string, days: number) {
  const date = new Date(`${dateKey}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

function dateFromISTKey(dateKey: string) {
  return new Date(`${dateKey}T12:00:00Z`);
}

function ageFromDateOfBirth(dateOfBirth: string) {
  const match = dateOfBirth.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return "";
  const birthYear = Number(match[1]);
  const birthMonth = Number(match[2]);
  const birthDay = Number(match[3]);
  const todayKey = istDateKey();
  const [currentYear, currentMonth, currentDay] = todayKey.split("-").map(Number);
  const age =
    currentYear -
    birthYear -
    (currentMonth < birthMonth ||
    (currentMonth === birthMonth && currentDay < birthDay)
      ? 1
      : 0);

  return Number.isInteger(age) && age >= 1 && age <= 125 ? String(age) : "";
}

function appointmentDateTimeIST(appointment: PatientAppointment) {
  const time = appointment.startTime.length === 5
    ? `${appointment.startTime}:00`
    : appointment.startTime;
  return new Date(`${appointment.appointmentDate}T${time}+05:30`);
}

function normalizedAppointmentStatus(status: string) {
  return status.trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function getAppointmentStatusGroup(appointment: PatientAppointment): "upcoming" | "completed" | "cancelled" | "other" {
  const status = normalizedAppointmentStatus(appointment.status);
  if (status === "cancelled" || status === "canceled") return "cancelled";
  if (status === "completed") return "completed";

  const start = appointmentDateTimeIST(appointment).getTime();
  if (
    Number.isFinite(start) &&
    start >= Date.now() &&
    ["approved", "booked", "confirmed", "pending", "scheduled", "upcoming", "in_progress"].includes(status)
  ) {
    return "upcoming";
  }

  return "other";
}

function getProfileLocation(profile: UserProfile | null) {
  return profile?.city?.trim() || profile?.district?.trim() || "";
}

function matchesProfileLocality(hospital: Hospital, locality: string) {
  const normalizedLocality = locality.trim().toLocaleLowerCase();
  if (!normalizedLocality) return false;

  return [hospital.city, hospital.district]
    .some((value) => value?.trim().toLocaleLowerCase() === normalizedLocality);
}

function isSafeWebUrl(value: string) {
  try {
    const url = new URL(value.startsWith("http") ? value : `https://${value}`);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function scheduleTimeInMinutes(value: string): number | null {
  const match = value.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

const PREMIUM_HOSPITAL_STYLES = `
.clinics-page:has(.hu-page) .clinics-header { display: none; }
.hu-page {
  --hu-green: var(--alakart-primary-green);
  --hu-green-dark: var(--alakart-primary-green);
  --hu-mint: #eaf5ef;
  --hu-ink: #1c2f35;
  --hu-muted: #687a7b;
  --hu-border: #e3ebe8;
  padding: 28px 24px 48px;
  color: var(--hu-ink);
  background: #f5f8f7;
  font-family: Inter, "Segoe UI", Arial, sans-serif;
}

.hu-page .hu-container { max-width: 1280px; }
.hu-page .hu-booking {
  margin: 0 auto 28px;
  padding: clamp(18px, 2.4vw, 30px);
  border: 1px solid #dfe9e3;
  border-radius: 24px;
  background: linear-gradient(145deg, #fff 0%, #f5f9f6 100%);
  box-shadow: 0 12px 32px rgba(20, 70, 43, .055);
}
.hu-page .hu-booking-top {
  padding-bottom: 20px;
  border-bottom: 1px solid #e4ece6;
}
.hu-page-header {
  display: grid;
  min-height: 60px;
  grid-template-columns: 60px minmax(0, 1fr) 60px;
  align-items: center;
  gap: 16px;
  margin: 8px 0 34px;
}
.hu-page-header h1 {
  justify-self: center;
  margin: 0;
  color: #173d2b;
  font-size: clamp(24px, 2.4vw, 34px);
  font-weight: 850;
  letter-spacing: -1px;
  text-align: center;
}
.hu-page .hu-page-header-back {
  display: grid;
  width: 60px;
  height: 60px;
  place-items: center;
  border: 1px solid #e4ece6;
  border-radius: 24px;
  background: #fff;
  color: #173d2b;
  box-shadow: 0 4px 12px rgba(20, 70, 43, .08);
  cursor: pointer;
  transition: background .16s ease, transform .16s ease, box-shadow .16s ease;
}
.hu-page .hu-page-header-back:hover { transform: translateY(-1px); background: #f7fbf8; box-shadow: 0 7px 16px rgba(20, 70, 43, .11); }
.hu-page .hu-page-header-back:focus-visible,
.hu-page .hu-page-header-appointments:focus-visible { outline: 3px solid #bde8cc; outline-offset: 3px; }
.hu-page .hu-page-header .hu-page-header-appointments {
  display: grid;
  width: 60px;
  min-width: 60px;
  height: 60px;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: #dce3de;
  color: #193b29;
  box-shadow: 0 2px 5px #173b2810;
}
.hu-page .hu-page-header-appointments:hover { transform: translateY(-1px); background: #d2ddd5; box-shadow: 0 5px 12px rgba(20, 70, 43, .12); }
.hu-page .hu-hero {
  position: relative;
  isolation: isolate;
  display: flex;
  min-height: 430px;
  flex-direction: column;
  justify-content: center;
  margin: 0 0 42px;
  padding: 48px;
  border: 1px solid #dfe9e1;
  border-radius: 28px;
  background: #173d2b;
  box-shadow: 0 18px 42px rgba(27, 62, 42, .12);
}
.hu-page .hu-hero:before,
.hu-page .hu-hero:after {
  position: absolute;
  z-index: -1;
  inset: 0;
  content: "";
  pointer-events: none;
}
.hu-page .hu-hero:before {
  background-image: url(${hospitalsHeroImage});
  background-position: center 24%;
  background-size: cover;
}
.hu-page .hu-hero:after {
  width: auto;
  height: auto;
  border: 0;
  border-radius: 0;
  box-shadow: none;
  background: linear-gradient(90deg, rgba(10, 43, 29, .96) 0%, rgba(12, 49, 33, .9) 42%, rgba(14, 53, 36, .55) 70%, rgba(14, 53, 36, .18) 100%);
}
.hu-page .hu-eyebrow { color: #c9e8d9; letter-spacing: 1.3px; }
.hu-page .hu-hero h1 {
  max-width: 700px;
  margin: 12px 0 10px;
  font-size: clamp(32px, 4vw, 48px);
  font-weight: 760;
  letter-spacing: -1.6px;
  line-height: 1.08;
}
.hu-page .hu-hero p { max-width: 620px; font-size: 15px; color: rgba(255, 255, 255, .88); }
.hu-page .hu-appointments-button {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  color: var(--hu-green-dark);
  background: #f2faf6;
}
.hu-page .hu-search-wrap {
  width: 100%;
  max-width: 800px;
  margin-top: 24px;
  padding: 8px 14px;
  border-color: rgba(255, 255, 255, .6);
  border-radius: 17px;
  box-shadow: 0 12px 30px rgba(0, 0, 0, .17);
}
.hu-page .hu-search-wrap input { min-height: 50px; padding: 14px 0; }
.hu-page .hu-search-wrap > svg { flex: 0 0 auto; color: #538166; }
@media (max-width: 900px) {
  .hu-page .hu-hero { min-height: 400px; padding: 36px; }
}
@media (max-width: 760px) {
  .hu-page { padding: 20px 15px 36px; }
  .hu-page-header {
    grid-template-columns: 44px minmax(0, 1fr) 44px;
    min-height: 44px;
    gap: 12px;
    margin: 0 0 25px;
  }
  .hu-page-header h1 { font-size: 24px; }
  .hu-page .hu-page-header-back { width: 44px; height: 44px; border-radius: 15px; }
  .hu-page .hu-page-header .hu-page-header-appointments { width: 44px; min-width: 44px; height: 44px; }
}
@media (max-width: 620px) {
  .hu-page .hu-booking { padding: 15px; border-radius: 18px; }
  .hu-page .hu-booking-top { padding-bottom: 15px; }
  .hu-page-header {
    grid-template-columns: 44px minmax(0, 1fr) 44px;
    min-height: 44px;
    gap: 12px;
    margin: 0 0 25px;
  }
  .hu-page .hu-hero {
    min-height: 430px;
    align-items: flex-start;
    margin: 0 0 32px;
    padding: 30px 20px;
    border-radius: 20px;
  }
  .hu-page .hu-hero:before { background-position: 62% center; }
  .hu-page .hu-hero:after {
    background: linear-gradient(90deg, rgba(10, 43, 29, .94), rgba(12, 49, 33, .82) 75%, rgba(14, 53, 36, .58));
  }
  .hu-page .hu-hero h1 { font-size: clamp(30px, 9vw, 39px); letter-spacing: -1.1px; }
  .hu-page .hu-hero p { font-size: 13px; }
  .hu-page .hu-search-wrap { margin-top: 20px; padding: 8px 12px; border-radius: 14px; }
  .hu-page .hu-search-wrap input { min-height: 45px; padding: 11px 0; }
}
@media (max-width: 560px) {
  .hu-page-header {
    grid-template-columns: 38px minmax(0, 1fr) 38px;
    min-height: 38px;
    gap: 8px;
    margin-bottom: 25px;
  }
  .hu-page-header h1 { font-size: 19px; letter-spacing: -.35px; }
  .hu-page .hu-page-header-back { width: 38px; height: 38px; border-radius: 12px; }
  .hu-page .hu-page-header .hu-page-header-appointments { width: 38px; min-width: 38px; height: 38px; border-radius: 50%; }
}
.hu-page .hu-directory-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin: 18px 0 26px;
}
.hu-page .hu-select-wrap {
  display: inline-flex;
  min-width: 215px;
  align-items: center;
  gap: 9px;
  padding: 0 12px;
  border: 1px solid var(--hu-border);
  border-radius: 11px;
  background: white;
  color: var(--hu-green);
}
.hu-page .hu-select-wrap select {
  flex: 1;
  min-width: 0;
  padding: 12px 0;
  appearance: none;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--hu-ink);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.hu-page .hu-select-wrap:focus-within { outline: 3px solid #d5ece0; }
.hu-page .hu-toolbar { margin: 0 0 16px; }
.hu-page .hu-toolbar h2 { color: var(--hu-ink); font-size: 21px; }
.hu-page .hu-section-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 12px;
}
.hu-page .hu-section-heading .hu-section-title { margin-bottom: 6px; }
.hu-page .hu-section-heading .hu-meta { margin: 0; }
.hu-page .hu-subpage-heading { margin-bottom: 16px; }
.hu-page .hu-doctor-search {
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: 640px;
  margin: 0 0 20px;
  padding: 0 14px;
  border: 1px solid var(--hu-border);
  border-radius: 11px;
  background: white;
  color: var(--hu-green);
}
.hu-page .hu-doctor-search:focus-within { outline: 3px solid #d5ece0; }
.hu-page .hu-doctor-search input {
  width: 100%;
  padding: 14px 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--hu-ink);
  font: inherit;
  font-size: 14px;
}
.hu-page .hu-grid,
.hu-page .hu-skeleton-grid {
  gap: 18px;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 290px), 1fr));
}
.hu-page .hu-card,
.hu-page .hu-appointment-card,
.hu-page .hu-list-card {
  border-color: var(--hu-border);
  border-radius: 15px;
  box-shadow: 0 3px 13px rgba(20, 54, 44, .045);
}
.hu-page .hu-card:hover,
.hu-page .hu-list-card:hover {
  border-color: #b8d7c7;
  box-shadow: 0 12px 28px rgba(20, 54, 44, .09);
}
.hu-page .hu-card {
  display: flex;
  min-height: 100%;
  flex-direction: column;
  border-radius: 18px;
  box-shadow: 0 4px 14px rgba(20, 70, 43, .035);
  transition: transform .18s ease, box-shadow .18s ease, border-color .18s ease;
}
.hu-page .hu-card:hover { transform: translateY(-2px); border-color: #d3e6d8; box-shadow: 0 10px 23px rgba(25, 64, 39, .075); }
.hu-page .hu-card-image,
.hu-page .hu-image-placeholder { height: 205px; }
.hu-page .hu-card-image { object-position: center; }
.hu-page .hu-image-placeholder { background: #eaf3ef; color: var(--hu-green); }
.hu-page .hu-card-body { display: flex; flex: 1; flex-direction: column; padding: 20px; }
.hu-page .hu-card h3 {
  margin-top: 7px;
  color: var(--hu-ink);
  font-size: 18px;
  line-height: 1.4;
  letter-spacing: -.2px;
}
.hu-page .hu-type,
.hu-page .hu-doctor-specialty { color: var(--hu-green); }
.hu-page .hu-card-address { margin-top: -3px; }
.hu-page .hu-card-address span { overflow-wrap: anywhere; }
.hu-page .hu-tag { background: var(--hu-mint); color: var(--hu-green); }
.hu-page .hu-tag.warning { background: #fff3e7; color: #8a5a22; }
.hu-page .hu-btn { border-radius: 10px; background: var(--hu-green); font-weight: 700; }
.hu-page .hu-card .hu-btn { margin-top: auto; }
.hu-page .hu-btn:hover { background: var(--hu-green-dark); }
.hu-page .hu-btn.secondary { color: var(--hu-green); background: var(--hu-mint); }
.hu-page .hu-btn.secondary:hover { background: #dceee4; }
.hu-page .hu-back { margin-bottom: 18px; color: var(--hu-green); }
.hu-page .hu-detail-hero {
  grid-template-columns: minmax(0, 1fr) minmax(310px, .92fr);
  border-color: var(--hu-border);
  border-radius: 20px;
  background: white;
  box-shadow: 0 5px 20px rgba(20, 54, 44, .045);
}
.hu-page .hu-detail-hero h1,
.hu-page .hu-section-title,
.hu-page .hu-appointments-heading h1 { color: var(--hu-ink); }
.hu-page .hu-detail-hero img,
.hu-page .hu-detail-hero .hu-image-placeholder {
  height: clamp(230px, 28vw, 350px) !important;
  border-radius: 14px;
  box-shadow: none;
}
.hu-page .hu-section {
  border-color: var(--hu-border);
  border-radius: 15px;
  box-shadow: 0 3px 13px rgba(20, 54, 44, .035);
}
.hu-page .hu-info {
  border-color: #e9efec;
  border-radius: 11px;
  background: #f8faf9;
}
.hu-page .hu-info small { color: #738280; }
.hu-page .hu-info strong { color: var(--hu-ink); overflow-wrap: anywhere; }
.hu-page .hu-mode-badge,
.hu-page .hu-specialty-badge { background: var(--hu-mint); color: var(--hu-green); }
.hu-page .hu-facility-card {
  border-color: var(--hu-border);
  border-radius: 11px;
  background: #fbfcfc;
  color: #38564b;
}
.hu-page .hu-facility-icon,
.hu-page .hu-department-icon,
.hu-page .hu-doctor-avatar,
.hu-page .hu-schedule-icon { color: var(--hu-green); background: var(--hu-mint); }
.hu-page .hu-doctor-header { background: #f5f9f7; }
.hu-page .hu-doctor-fee { background: #f1f7f4; }
.hu-page .hu-doctor-fee strong { color: var(--hu-green); }
.hu-page .hu-doctor-action,
.hu-page .hu-appointment-footer { padding: 0 16px 16px; }
.hu-doctor-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.hu-doctor-actions .hu-btn { padding: 10px 8px; font-size: 12px; }
.hu-page .hu-department-action {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-top: 5px;
  padding: 5px 0;
  background: transparent;
  color: var(--hu-green);
  font: inherit;
  font-size: 12px;
  font-weight: 750;
  cursor: pointer;
}
.hu-page .hu-department-action:hover { color: var(--hu-green-dark); }
.hu-page .hu-department-count { color: #647a70; font-size: 12px; font-weight: 650; }
.hu-page .hu-filter-chip.active { border-color: var(--hu-green); background: var(--hu-green); }
.hu-page .hu-status { border-color: #cfe4d8; background: #eef7f1; color: var(--hu-green); }
.hu-page .hu-appointments-heading {
  border-color: var(--hu-border);
  border-radius: 15px;
  background: white;
  box-shadow: 0 3px 13px rgba(20, 54, 44, .035);
}
.hu-page .hu-appointment-card-header { background: #f7faf8; }
.hu-page .hu-appointment-card h2 { color: var(--hu-ink); }
.hu-page .hu-appointment-icon { background: var(--hu-mint); color: var(--hu-green); }
.hu-page .hu-appointment-status { background: var(--hu-mint); color: var(--hu-green); }
.hu-page .hu-appointment-detail svg,
.hu-page .hu-empty svg { color: var(--hu-green); }
.hu-page .hu-doctor-profile {
  display: flex;
  align-items: center;
  gap: 21px;
  margin-bottom: 18px;
  padding: clamp(22px, 4vw, 36px);
  border: 1px solid var(--hu-border);
  border-radius: 18px;
  background: white;
  box-shadow: 0 4px 16px rgba(20, 54, 44, .045);
}
.hu-page .hu-doctor-profile-avatar {
  display: grid;
  flex: 0 0 76px;
  width: 76px;
  height: 76px;
  place-items: center;
  border-radius: 20px;
  background: var(--hu-mint);
  color: var(--hu-green);
}
.hu-page .hu-doctor-profile-copy h1 {
  margin: 12px 0 5px;
  color: var(--hu-ink);
  font-size: clamp(27px, 3vw, 36px);
  letter-spacing: -.7px;
}
.hu-page .hu-doctor-profile-copy > p { color: var(--hu-muted); }
.hu-page .hu-empty,
.hu-page .hu-error {
  border-color: var(--hu-border);
  border-radius: 15px;
  box-shadow: 0 3px 13px rgba(20, 54, 44, .035);
}
@media (max-width: 700px) {
  .hu-page { padding: 16px 12px 34px; }
  .hu-page .hu-detail-hero { grid-template-columns: 1fr; }
  .hu-page .hu-select-wrap { flex: 1 1 100%; }
  .hu-page .hu-section-heading { align-items: flex-start; flex-direction: column; }
  .hu-page .hu-section-heading .hu-btn { width: 100%; }
}
@media (max-width: 480px) {
  .hu-page .hu-doctor-profile { align-items: flex-start; flex-direction: column; }
}
`;

export default function HospitalUser() {
  const navigate = useNavigate();
  const location = useLocation();
  const normalizedPath = location.pathname.replace(/\/+$/, "") || "/";
  const pathSegments = normalizedPath.split("/").filter(Boolean);
  const isNestedHospitalPath =
    normalizedPath === "/clinics/hospitals" ||
    normalizedPath.startsWith("/clinics/hospitals/");
  const routeHospitalId = isNestedHospitalPath ? pathSegments[2] || "" : "";
  const routePage =
    !routeHospitalId
      ? "directory"
      : pathSegments[3] === "departments"
        ? "departments"
        : pathSegments[3] === "doctors"
          ? "doctors"
          : "profile";
  const routeDepartmentId = new URLSearchParams(location.search).get("departmentId") || "";
  if (routePage === "directory") preloadHeroImage(hospitalsHeroImage);
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [locationFilter, setLocationFilter] = useState("all");
  const [error, setError] = useState("");

  const [selectedHospital, setSelectedHospital] = useState<Hospital | null>(null);
  const [selectedDoctor, setSelectedDoctor] = useState<HospitalDoctor | null>(null);
  const [selectedDepartment, setSelectedDepartment] = useState<HospitalDepartment | null>(null);
  const [selectedAppointment, setSelectedAppointment] = useState<PatientAppointment | null>(null);
  const [showDepartments, setShowDepartments] = useState(false);
  const [doctorSearch, setDoctorSearch] = useState("");
  const [departments, setDepartments] = useState<HospitalDepartment[]>([]);
  const [doctors, setDoctors] = useState<HospitalDoctor[]>([]);
  const [schedules, setSchedules] = useState<HospitalSchedule[]>([]);
  const [expandedDepartmentId, setExpandedDepartmentId] = useState("");
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const [departmentCatalog, setDepartmentCatalog] = useState<HospitalDepartmentListing[]>([]);
  const [departmentCatalogLoading, setDepartmentCatalogLoading] = useState(false);
  const [departmentCatalogError, setDepartmentCatalogError] = useState("");
  const [departmentCatalogLoaded, setDepartmentCatalogLoaded] = useState(false);
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [showAppointments, setShowAppointments] = useState(false);
  const [appointments, setAppointments] = useState<PatientAppointment[]>([]);
  const [appointmentsLoading, setAppointmentsLoading] = useState(false);
  const [appointmentsError, setAppointmentsError] = useState("");
  const [appointmentsReloadKey, setAppointmentsReloadKey] = useState(0);
  const [showBooking, setShowBooking] = useState(false);
  const [bookingReturnToProfile, setBookingReturnToProfile] = useState(false);
  const [selectedDate, setSelectedDate] = useState("");
  const [patientType, setPatientType] = useState<"self" | "family">("self");
  const [selfPatientDetails, setSelfPatientDetails] = useState<PatientDetails>({
    name: "",
    age: "",
    dateOfBirth: "",
    gender: "",
    mobile: "",
    email: "",
    reason: "",
  });
  const [familyPatientDetails, setFamilyPatientDetails] = useState<PatientDetails>({
    name: "",
    age: "",
    dateOfBirth: "",
    gender: "",
    mobile: "",
    email: "",
    reason: "",
  });
  const [patientProfileLoading, setPatientProfileLoading] = useState(true);
  const [patientProfileError, setPatientProfileError] = useState("");
  const [patientValidationErrors, setPatientValidationErrors] = useState<
    Record<string, string>
  >({});
  const [bookingNotice, setBookingNotice] = useState("");
  const bookingValidationInProgress = useRef(false);
  const [currentUserId, setCurrentUserId] = useState("");

  useEffect(() => {
    void loadHospitals();
  }, []);

  useEffect(() => {
    let isCurrent = true;

    async function loadProfile() {
      try {
        const user = await getCurrentUser();
        if (!isCurrent || !user) return;

        setCurrentUserId(user.id);
        const profile = await getUserProfile(user.id);
        if (!isCurrent) return;
        setUserProfile(profile);

        const dateOfBirth = profile?.date_of_birth || "";
        const profileAge =
          typeof profile?.age === "number" &&
          Number.isInteger(profile.age) &&
          profile.age >= 1 &&
          profile.age <= 125
            ? String(profile.age)
            : ageFromDateOfBirth(dateOfBirth);
        const profileGender = profile?.gender?.trim().toLowerCase() || "";
        const gender = ["female", "male", "non-binary", "other", "prefer not to say"]
          .find((option) => option === profileGender) ?? "";

        setSelfPatientDetails({
          name: profile?.full_name?.trim() || user.user_metadata?.full_name || "",
          age: profileAge,
          dateOfBirth,
          gender,
          mobile: profile?.phone || "",
          email: profile?.email || user.email || "",
          reason: "",
        });
      } catch (err) {
        if (!isCurrent) return;
        setPatientProfileError(
          err instanceof Error
            ? err.message
            : "Unable to load saved patient details. You can enter them below.",
        );
      } finally {
        if (isCurrent) setPatientProfileLoading(false);
      }
    }

    void loadProfile();
    return () => {
      isCurrent = false;
    };
  }, []);

  useEffect(() => {
    if (hospitals.length === 0) {
      setDepartmentCatalog([]);
      setDepartmentCatalogError("");
      setDepartmentCatalogLoading(false);
      setDepartmentCatalogLoaded(false);
      return;
    }

    let isCurrent = true;
    setDepartmentCatalogLoading(true);
    setDepartmentCatalogLoaded(false);
    setDepartmentCatalogError("");

    getHospitalDepartmentsForHospitals(hospitals.map((hospital) => hospital.id))
      .then((data) => {
        if (!isCurrent) return;
        const hospitalsById = new Map(
          hospitals.map((hospital) => [hospital.id, hospital.name]),
        );
        setDepartmentCatalog(
          data.map((department) => ({
            department,
            hospitalName: hospitalsById.get(department.hospital_id) || "Hospital",
          })),
        );
        setDepartmentCatalogLoaded(true);
      })
      .catch((err: unknown) => {
        if (!isCurrent) return;
        setDepartmentCatalogError(
          err instanceof Error
            ? err.message
            : "Unable to load hospital departments.",
        );
        setDepartmentCatalogLoaded(false);
      })
      .finally(() => {
        if (isCurrent) setDepartmentCatalogLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [hospitals]);

  useEffect(() => {
    if (loading) return;

    if (!routeHospitalId) {
      setSelectedHospital(null);
      setSelectedDoctor(null);
      setSelectedDepartment(null);
      setShowDepartments(false);
      setShowBooking(false);
      setShowAppointments(false);
      setSelectedAppointment(null);
      return;
    }

    const hospital = hospitals.find((item) => item.id === routeHospitalId);
    if (!hospital) {
      setSelectedHospital(null);
      setDetailsError("The requested hospital could not be found.");
      return;
    }

    if (selectedHospital?.id === hospital.id) {
      setSelectedDoctor(null);
      setSelectedDepartment(
        routePage === "doctors"
          ? departments.find((department) => department.id === routeDepartmentId) || null
          : null,
      );
      setShowDepartments(routePage === "departments");
      setShowBooking(false);
      setShowAppointments(false);
      setSelectedAppointment(null);
      return;
    }

    void openHospital(hospital);
  }, [
    loading,
    hospitals,
    routeHospitalId,
    routePage,
    routeDepartmentId,
    selectedHospital?.id,
    departments,
  ]);

  useEffect(() => {
    if (!showAppointments) return;

    let isCurrent = true;
    setAppointmentsLoading(true);
    setAppointmentsError("");

    getMyAppointments()
      .then((data) => {
        if (isCurrent) setAppointments(data);
      })
      .catch((err: unknown) => {
        if (!isCurrent) return;
        setAppointmentsError(
          err instanceof Error ? err.message : "Unable to load appointments.",
        );
      })
      .finally(() => {
        if (isCurrent) setAppointmentsLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [showAppointments, appointmentsReloadKey]);

  async function loadHospitals() {
    try {
      setLoading(true);
      setError("");
      setHospitals(await getApprovedHospitals());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load hospitals.");
    } finally {
      setLoading(false);
    }
  }

  async function openHospital(hospital: Hospital) {
    setSelectedHospital(hospital);
    setSelectedDoctor(null);
    setSelectedDepartment(null);
    setShowDepartments(false);
    setDoctorSearch("");
    setExpandedDepartmentId("");
    setDepartments([]);
    setDoctors([]);
    setSchedules([]);
    setDetailsError("");

    try {
      setDetailsLoading(true);
      const [departmentData, doctorData, scheduleData] = await Promise.all([
        !departmentCatalogLoaded || departmentCatalogError
          ? getHospitalDepartments(hospital.id)
          : Promise.resolve(
              departmentCatalog
                .filter((item) => item.department.hospital_id === hospital.id)
                .map((item) => item.department),
            ),
        getHospitalDoctors(hospital.id),
        getHospitalSchedules(hospital.id),
      ]);
      setDepartments(departmentData);
      setDoctors(doctorData);
      setSchedules(scheduleData);
    } catch (err) {
      setDetailsError(
        err instanceof Error ? err.message : "Unable to load hospital details.",
      );
    } finally {
      setDetailsLoading(false);
    }
  }

  const filteredHospitals = useMemo(() => {
    const value = search.toLowerCase().trim();
    return hospitals.filter((hospital) => {
      const location = hospital.city || hospital.district || hospital.state || "";
      if (typeFilter !== "all" && hospital.type !== typeFilter) return false;
      if (locationFilter !== "all" && location !== locationFilter) return false;
      if (
        departmentFilter &&
        !departmentCatalog.some(
          (item) =>
            item.department.name === departmentFilter &&
            item.department.hospital_id === hospital.id,
        )
      ) return false;
      if (!value) return true;
        const hospitalMatches = [
        hospital.name,
        hospital.city,
        hospital.district,
        hospital.state,
        hospital.type,
        hospital.address,
        hospital.pin,
      ].some((item) => item?.toLowerCase().includes(value));
      const departmentMatches = departmentCatalog.some(
        (item) =>
          item.department.hospital_id === hospital.id &&
          item.department.name.toLowerCase().includes(value),
      );
      return hospitalMatches || departmentMatches;
    });
  }, [hospitals, search, typeFilter, locationFilter, departmentFilter, departmentCatalog]);

  const hospitalTypes = useMemo(
    () => [...new Set(hospitals.map((hospital) => hospital.type).filter(Boolean))].sort(),
    [hospitals],
  );
  const hospitalLocations = useMemo(
    () => [
      ...new Set(
        hospitals
          .map((hospital) => hospital.city || hospital.district || hospital.state)
          .filter((location): location is string => Boolean(location)),
      ),
    ].sort(),
    [hospitals],
  );
  const popularDepartments = useMemo(() => {
    const groups = new Map<string, { name: string; hospitalIds: Set<string> }>();
    for (const item of departmentCatalog) {
      const key = item.department.name.trim().toLocaleLowerCase();
      if (!key) continue;
      const existing = groups.get(key) || {
        name: item.department.name.trim(),
        hospitalIds: new Set<string>(),
      };
      existing.hospitalIds.add(item.department.hospital_id);
      groups.set(key, existing);
    }

    return [...groups.values()]
      .map((group) => ({ name: group.name, hospitalCount: group.hospitalIds.size }))
      .sort((left, right) => right.hospitalCount - left.hospitalCount || left.name.localeCompare(right.name))
      .slice(0, 8);
  }, [departmentCatalog]);
  const profileLocality = getProfileLocation(userProfile);
  const nearbyHospitals = useMemo(
    () => profileLocality
      ? hospitals.filter((hospital) => matchesProfileLocality(hospital, profileLocality))
      : [],
    [hospitals, profileLocality],
  );
  const groupedAppointments = useMemo(() => ({
    upcoming: appointments.filter((appointment) => getAppointmentStatusGroup(appointment) === "upcoming"),
    completed: appointments.filter((appointment) => getAppointmentStatusGroup(appointment) === "completed"),
    cancelled: appointments.filter((appointment) => getAppointmentStatusGroup(appointment) === "cancelled"),
    other: appointments.filter((appointment) => getAppointmentStatusGroup(appointment) === "other"),
  }), [appointments]);
  const patientDetails = patientType === "self" ? selfPatientDetails : familyPatientDetails;

  function updatePatientDetails(update: Partial<PatientDetails>) {
    if (patientType === "self") {
      setSelfPatientDetails((current) => ({ ...current, ...update }));
    } else {
      setFamilyPatientDetails((current) => ({ ...current, ...update }));
    }
  }

  const filteredDoctors = useMemo(() => {
    const query = doctorSearch.trim().toLowerCase();
    return doctors.filter((doctor) => {
      if (selectedDepartment && doctor.department_id !== selectedDepartment.id) return false;
      if (!query) return true;
      return [
        doctor.name,
        doctor.qualification,
        doctor.specialty,
        doctor.languages,
      ].some((value) => value?.toLowerCase().includes(query));
    });
  }, [selectedDepartment, doctors, doctorSearch]);

  const facilities = parseList(selectedHospital?.facilities);
  const hours = parseWorkingHours(selectedHospital?.hours);
  const modes = parseList(selectedHospital?.consultation_modes);

  function formatFee(fee: unknown) {
    if (
      (typeof fee !== "number" && typeof fee !== "string") ||
      (typeof fee === "string" && !fee.trim())
    ) {
      return "Fee not available";
    }
    const amount = typeof fee === "number" ? fee : Number(fee);
    if (!Number.isFinite(amount) || amount < 0) return "Fee not available";
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(amount);
  }

  function formatExperience(experience: number) {
    if (!Number.isFinite(experience)) return "Not specified";
    return `${experience} ${experience === 1 ? "year" : "years"}`;
  }

  function formatAppointmentDate(dateValue: string) {
    const date = dateFromISTKey(dateValue);
    return Number.isNaN(date.getTime())
      ? dateValue
      : date.toLocaleDateString("en-IN", {
          timeZone: "Asia/Kolkata",
          weekday: "short",
          day: "numeric",
          month: "short",
          year: "numeric",
        });
  }

  function formatAppointmentTime(time: string) {
    const normalizedTime = time.length === 5 ? `${time}:00` : time;
    const date = new Date(`${todayDateKey}T${normalizedTime}+05:30`);
    if (Number.isNaN(date.getTime())) return time;
    return date.toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      minute: "2-digit",
    });
  }

  function appointmentTypeLabel(type: string) {
    if (type === "clinic") return "In-person consultation";
    if (type === "telemedicine") return "Telemedicine";
    return type || "Consultation";
  }

  function renderAppointmentCards(items: PatientAppointment[]) {
    if (items.length === 0) {
      return <p className="hu-meta">No appointments in this category.</p>;
    }

    return (
      <div className="hu-appointment-grid">
        {items.map((appointment) => (
          <article className="hu-appointment-card" key={appointment.id}>
            <header className="hu-appointment-card-header">
              <div className="hu-appointment-doctor">
                <span className="hu-appointment-icon"><Stethoscope size={19} /></span>
                <div>
                  <h2>{appointment.doctorName || "Doctor name not available"}</h2>
                  <p>{appointment.specialty || appointmentTypeLabel(appointment.appointmentType)}</p>
                </div>
              </div>
              <span className="hu-appointment-status">
                {appointment.status.replace(/[_-]/g, " ") || "Status not available"}
              </span>
            </header>
            <div className="hu-appointment-details">
              <div className="hu-appointment-detail">
                <CalendarDays size={16} />
                <span>{formatAppointmentDate(appointment.appointmentDate)}</span>
              </div>
              <div className="hu-appointment-detail">
                <Clock size={16} />
                <span>{formatAppointmentTime(appointment.startTime)} – {formatAppointmentTime(appointment.endTime)} IST</span>
              </div>
              <div className="hu-appointment-detail">
                <Building2 size={16} />
                <span>{appointmentTypeLabel(appointment.appointmentType)}</span>
              </div>
            </div>
            <div className="hu-appointment-payment">
              Payment: {appointment.paymentStatus.replace(/[_-]/g, " ") || "Status not available"} · Fee: {formatFee(appointment.consultationFee)}
            </div>
            <footer className="hu-appointment-footer">
              <button
                type="button"
                className="hu-btn secondary hu-full"
                onClick={() => setSelectedAppointment(appointment)}
              >
                View Details <ChevronRight size={16} />
              </button>
            </footer>
          </article>
        ))}
      </div>
    );
  }

  const doctorSchedules = selectedDoctor
    ? schedules.filter((schedule) => schedule.doctor_id === selectedDoctor.id)
    : [];
  const validDoctorSchedules = doctorSchedules.filter((schedule) => {
    const start = scheduleTimeInMinutes(schedule.start);
    const end = scheduleTimeInMinutes(schedule.end);
    return start !== null && end !== null && end > start;
  });
  const todayDateKey = istDateKey();
  const calendarDates = useMemo(
    () => Array.from({ length: 14 }, (_, index) => dateFromISTKey(addDaysToDateKey(todayDateKey, index))),
    [todayDateKey],
  );
  const selectedDateSchedules = selectedDate
    ? validDoctorSchedules.filter((schedule) =>
        schedule.date
          ? schedule.date === selectedDate
          : schedule.day === dateFromISTKey(selectedDate).getUTCDay(),
      )
    : [];

  function isPublishedConsultationDay(date: Date) {
    if (!selectedDoctor) return false;
    const dateKey = istDateKey(date);
    return validDoctorSchedules.some((schedule) =>
      schedule.date
        ? schedule.date === dateKey
        : schedule.day === date.getUTCDay(),
    );
  }

  function openBooking(returnToProfile: boolean) {
    setBookingReturnToProfile(returnToProfile);
    setSelectedDate("");
    setPatientValidationErrors({});
    setBookingNotice("");
    setPatientType("self");
    setFamilyPatientDetails({
      name: "",
      age: "",
      dateOfBirth: "",
      gender: "",
      mobile: "",
      email: "",
      reason: "",
    });
    setShowBooking(true);
  }

  function submitBookingDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (bookingValidationInProgress.current) return;
    bookingValidationInProgress.current = true;
    const patientDetails = patientType === "self" ? selfPatientDetails : familyPatientDetails;
    const errors: Record<string, string> = {};
    if (!patientDetails.name.trim()) errors.name = "Enter the patient's name.";
    const age = Number(patientDetails.age);
    if (!patientDetails.age.trim()) {
      errors.age = "Enter the patient's age.";
    } else if (!Number.isInteger(age) || age < 1 || age > 125) {
      errors.age = "Age must be a whole number between 1 and 125.";
    }
    if (!patientDetails.gender) errors.gender = "Select a gender.";
    if (!patientDetails.reason.trim()) errors.reason = "Enter a reason for the visit.";
    const mobileDigits = patientDetails.mobile.replace(/\D/g, "");
    if (
      patientDetails.mobile.trim() &&
      (!/^[+\d\s()-]+$/.test(patientDetails.mobile) ||
        mobileDigits.length < 7 ||
        mobileDigits.length > 15)
    ) {
      errors.mobile = "Enter a valid mobile number.";
    }
    if (
      patientDetails.email.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(patientDetails.email.trim())
    ) {
      errors.email = "Enter a valid email address.";
    }
    setPatientValidationErrors(errors);
    setBookingNotice("");
    if (Object.keys(errors).length) {
      bookingValidationInProgress.current = false;
      return;
    }

    bookingValidationInProgress.current = false;
    setBookingNotice(
      selectedDate
        ? "Details validated only. This module has no supported hospital booking operation or live slot availability, so no appointment was submitted or created."
        : "Details validated only. Select a published consultation date. Live slot availability and booking are not supported here, so no appointment was submitted or created.",
    );
  }

  return (
    <>
      <Navbar />
      <div className="hu-page">
      <style>{`
        .hu-page {
          width: 100%;
          min-height: 420px;
          padding: 18px 0 24px;
          color: #173d2b;
          font-family: Inter, Arial, sans-serif;
          box-sizing: border-box;
        }
        .hu-page * { box-sizing: border-box; }
        .hu-container { width: 100%; max-width: 1280px; margin: 0 auto; }
        .hu-hero {
          position: relative;
          overflow: hidden;
          padding: clamp(24px, 4vw, 42px);
          border: 1px solid rgba(255,255,255,.18);
          border-radius: 24px;
          background: linear-gradient(125deg, var(--alakart-primary-green-hover), var(--alakart-primary-green) 68%, var(--alakart-primary-green));
          color: white;
          margin-bottom: 28px;
          box-shadow: 0 14px 34px rgba(7,92,59,.14);
        }
        .hu-hero:after {
          content: "";
          position: absolute;
          width: 280px;
          height: 280px;
          border: 1px solid rgba(255,255,255,.15);
          border-radius: 50%;
          box-shadow: 0 0 0 26px rgba(255,255,255,.035), 0 0 0 54px rgba(255,255,255,.025);
          right: -100px;
          top: -155px;
          pointer-events: none;
        }
        .hu-eyebrow {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          position: relative;
          z-index: 1;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 1px;
          text-transform: uppercase;
          color: #d9f5e7;
        }
        .hu-hero-top {
          position: relative;
          z-index: 1;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
        }
        .hu-hero-leading { display: flex; align-items: center; gap: 14px; min-width: 0; }
        .hu-hero-back {
          display: grid; flex: 0 0 44px; width: 44px; height: 44px;
          place-items: center; border: 1px solid #dce8df; border-radius: 14px;
          background: #fff; color: var(--alakart-primary-green); cursor: pointer;
          box-shadow: 0 2px 6px rgba(16, 57, 38, .1);
        }
        .hu-hero-back:hover { background: #edf7f0; }
        .hu-hero-back:focus-visible { outline: 3px solid #bde8cc; outline-offset: 2px; }
        .hu-appointments-button {
          display: grid;
          flex: 0 0 46px;
          width: 46px;
          height: 46px;
          place-items: center;
          border: 1px solid rgba(255,255,255,.62);
          border-radius: 50%;
          background: #e8f4ec;
          color: var(--alakart-primary-green);
          box-shadow: 0 5px 15px rgba(0,0,0,.14);
          cursor: pointer;
          transition: transform .18s ease, box-shadow .18s ease, background .18s ease;
        }
        .hu-appointments-button:hover {
          transform: translateY(-2px);
          background: white;
          box-shadow: 0 8px 18px rgba(0,0,0,.18);
        }
        .hu-appointments-button:focus-visible {
          outline: 3px solid #bde8cc;
          outline-offset: 3px;
        }
        .hu-appointments-heading {
          margin: 0 0 22px;
          border: 1px solid #e1ebe4;
          border-radius: 18px;
          padding: clamp(18px, 3vw, 26px);
          background: linear-gradient(135deg, #fff, #f5faf6);
          box-shadow: 0 7px 22px rgba(24,79,52,.055);
        }
        .hu-appointments-heading h1 {
          margin: 8px 0;
          color: #173d2b;
          font-size: clamp(26px, 3vw, 34px);
          letter-spacing: -.5px;
        }
        .hu-appointments-heading p { margin: 0; color: #697d71; line-height: 1.55; }
        .hu-appointment-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
          gap: 15px;
        }
        .hu-appointment-card {
          overflow: hidden;
          border: 1px solid #e1ebe4;
          border-radius: 15px;
          background: white;
          box-shadow: 0 5px 16px rgba(24,79,52,.055);
        }
        .hu-appointment-card-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
          padding: 17px;
          border-bottom: 1px solid #eaf0ec;
          background: #f7fbf8;
        }
        .hu-appointment-doctor { display: flex; align-items: flex-start; gap: 10px; min-width: 0; }
        .hu-appointment-icon {
          display: grid;
          flex: 0 0 38px;
          width: 38px;
          height: 38px;
          place-items: center;
          border-radius: 11px;
          background: #e6f3ea;
          color: var(--alakart-primary-green);
        }
        .hu-appointment-card h2 {
          margin: 1px 0 4px;
          color: #173d2b;
          font-size: 16px;
          line-height: 1.4;
          overflow-wrap: anywhere;
        }
        .hu-appointment-card-header p { margin: 0; color: var(--alakart-primary-green); font-size: 12px; font-weight: 700; }
        .hu-appointment-status {
          flex: 0 0 auto;
          max-width: 120px;
          border-radius: 999px;
          padding: 6px 9px;
          background: #eaf5ee;
          color: var(--alakart-primary-green);
          font-size: 10px;
          font-weight: 800;
          text-align: center;
          text-transform: capitalize;
          overflow-wrap: anywhere;
        }
        .hu-appointment-details { display: grid; gap: 11px; padding: 16px 17px; }
        .hu-appointment-detail {
          display: flex;
          align-items: flex-start;
          gap: 9px;
          color: #526d5c;
          font-size: 13px;
          line-height: 1.45;
        }
        .hu-appointment-detail svg { flex: 0 0 auto; margin-top: 1px; color: var(--alakart-primary-green); }
        .hu-appointment-payment {
          border-top: 1px solid #edf2ee;
          padding: 12px 17px;
          color: #697d71;
          font-size: 12px;
        }
        .hu-appointment-skeleton {
          height: 210px;
          border: 1px solid #e2ebe5;
          border-radius: 15px;
          background: linear-gradient(100deg,#edf3ef 30%,#f7faf8 50%,#edf3ef 70%);
          background-size: 220% 100%;
          animation: hu-shimmer 1.4s linear infinite;
        }
        .hu-hero h1 {
          position: relative;
          z-index: 1;
          margin: 12px 0 8px;
          font-size: clamp(28px, 4vw, 42px);
          line-height: 1.12;
          color: white;
        }
        .hu-hero p {
          position: relative;
          z-index: 1;
          max-width: 600px;
          margin: 0;
          color: #e1f3e9;
          line-height: 1.6;
          font-size: 15px;
        }
        .hu-search-wrap {
          position: relative;
          z-index: 1;
          display: flex;
          align-items: center;
          gap: 12px;
          max-width: 620px;
          margin-top: 24px;
          padding: 0 16px;
          border: 1px solid #e4eee8;
          border-radius: 14px;
          background: white;
          color: #668071;
          box-shadow: 0 8px 20px rgba(0,0,0,.08);
        }
        .hu-search-wrap:focus-within { outline: 3px solid rgba(188,237,207,.5); }
        .hu-search-wrap input {
          width: 100%;
          border: 0;
          outline: none;
          padding: 16px 0;
          background: transparent;
          color: #173d2b;
          font-size: 14px;
        }
        .hu-toolbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          margin: 0 0 16px;
        }
        .hu-toolbar h2 { margin: 0 0 4px; font-size: 22px; letter-spacing: -.3px; }
        .hu-count { color: #718477; font-size: 13px; }
        .hu-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
          gap: 20px;
        }
        .hu-card {
          overflow: hidden;
          border: 1px solid #e2ebe5;
          border-radius: 18px;
          background: white;
          box-shadow: 0 4px 16px rgba(24,79,52,.055);
          transition: transform .2s ease, box-shadow .2s ease, border-color .2s ease;
        }
        .hu-card:hover { transform: translateY(-4px); border-color: #c9dfd1; box-shadow: 0 16px 32px rgba(24,79,52,.12); }
        .hu-card-image, .hu-image-placeholder {
          width: 100%;
          height: 190px;
        }
        .hu-card-image { display: block; object-fit: cover; background: #edf4ef; }
        .hu-image-placeholder {
          display: grid;
          place-items: center;
          color: var(--alakart-primary-green);
          background: #edf5f0;
        }
        .hu-card-body { padding: 20px; }
        .hu-card h3 { margin: 6px 0 8px; color: #173d2b; font-size: 18px; line-height: 1.35; }
        .hu-type { color: var(--alakart-primary-green); font-size: 12px; font-weight: 800; }
        .hu-meta {
          display: flex;
          align-items: flex-start;
          gap: 8px;
          margin: 10px 0;
          color: #697d71;
          font-size: 13px;
          line-height: 1.55;
        }
        .hu-meta svg { flex-shrink: 0; margin-top: 2px; }
        .hu-tags { display: flex; flex-wrap: wrap; gap: 7px; margin: 13px 0; }
        .hu-tag {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          border-radius: 30px;
          padding: 6px 9px;
          background: #edf7f0;
          color: var(--alakart-primary-green);
          font-size: 11px;
          font-weight: 800;
        }
        .hu-tag.warning { background: #fff3e5; color: #9a5a16; }
        .hu-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          border: 0;
          border-radius: 11px;
          padding: 12px 17px;
          background: var(--alakart-primary-green);
          color: white;
          font-weight: 800;
          font-size: 13px;
          text-decoration: none;
          cursor: pointer;
          transition: background .18s ease, transform .18s ease, box-shadow .18s ease;
        }
        .hu-btn:hover { background: var(--alakart-primary-green); box-shadow: 0 5px 12px rgba(7,92,59,.16); transform: translateY(-1px); }
        .hu-btn:focus-visible, .hu-back:focus-visible, .hu-filter-chip:focus-visible { outline: 3px solid #9de0b8; outline-offset: 2px; }
        .hu-btn.secondary { background: #eaf5ee; color: var(--alakart-primary-green); }
        .hu-btn.secondary:hover { background: #dcefe3; }
        .hu-full { width: 100%; }
        .hu-back {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          margin: 0 0 16px;
          border: 0;
          background: transparent;
          color: var(--alakart-primary-green);
          font-weight: 800;
          cursor: pointer;
        }
        .hu-detail-hero {
          display: grid;
          grid-template-columns: minmax(0, 1.05fr) minmax(280px, .95fr);
          gap: clamp(18px, 3vw, 32px);
          margin-bottom: 20px;
          padding: clamp(18px, 3vw, 28px);
          border: 1px solid #dfeae3;
          border-radius: 22px;
          background: linear-gradient(135deg, #ffffff 0%, #f6fbf7 100%);
          box-shadow: 0 8px 24px rgba(24,79,52,.07);
          align-items: center;
        }
        .hu-detail-hero img {
          width: 100%;
          height: clamp(220px, 26vw, 330px);
          border-radius: 16px;
          object-fit: cover;
          background: #edf4ef;
          box-shadow: 0 8px 22px rgba(23,61,43,.12);
        }
        .hu-detail-hero h1 { margin: 12px 0 10px; font-size: clamp(27px, 3vw, 38px); line-height: 1.15; letter-spacing: -.7px; }
        .hu-detail-hero p { color: #697d71; line-height: 1.6; }
        .hu-section {
          margin-top: 18px;
          padding: clamp(17px, 2.4vw, 25px);
          border: 1px solid #e1ebe4;
          border-radius: 18px;
          background: white;
          box-shadow: 0 5px 18px rgba(24,79,52,.045);
        }
        .hu-section-title {
          display: flex;
          align-items: center;
          gap: 9px;
          margin: 0 0 18px;
          color: #173d2b;
          font-size: 19px;
          letter-spacing: -.2px;
        }
        .hu-section-title svg { color: var(--alakart-primary-green); }
        .hu-info-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
          gap: 12px;
        }
        .hu-info { padding: 15px; border: 1px solid #edf2ee; border-radius: 12px; background: #f7faf8; }
        .hu-info small { display: block; margin-bottom: 8px; color: #7b8d82; font-size: 11px; font-weight: 800; letter-spacing: .55px; text-transform: uppercase; }
        .hu-info strong { color: #244a35; font-size: 14px; line-height: 1.45; }
        .hu-hours-list { display: grid; gap: 0; }
        .hu-hours-row {
          display: flex;
          flex-wrap: nowrap;
          justify-content: space-between;
          gap: 5px 12px;
          padding: 8px 0;
          border-bottom: 1px solid #e3ece6;
          color: #526d5c;
          font-size: 13px;
        }
        .hu-hours-row:first-child { padding-top: 0; }
        .hu-hours-row:last-child { padding-bottom: 0; border-bottom: 0; }
        .hu-hours-row strong { color: #244a35; font-size: 13px; }
        .hu-hours-row span { text-align: right; color: #526d5c; }
        .hu-mode-list { display: flex; flex-wrap: wrap; gap: 8px; }
        .hu-mode-badge, .hu-specialty-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          width: fit-content;
          border-radius: 999px;
          padding: 7px 10px;
          background: #eaf6ee;
          color: var(--alakart-primary-green);
          font-size: 12px;
          font-weight: 750;
        }
        .hu-facility-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
          gap: 10px;
        }
        .hu-facility-card {
          display: flex;
          align-items: center;
          gap: 9px;
          min-height: 56px;
          border: 1px solid #e0ebe4;
          border-radius: 12px;
          padding: 12px 13px;
          background: linear-gradient(140deg, #fbfdfb, #f3f9f5);
          color: var(--alakart-primary-green);
          font-size: 13px;
          font-weight: 700;
          overflow-wrap: anywhere;
          transition: border-color .18s ease, box-shadow .18s ease, transform .18s ease;
        }
        .hu-facility-card:hover { transform: translateY(-2px); border-color: #bdd9c7; box-shadow: 0 7px 16px rgba(24,79,52,.07); }
        .hu-facility-icon {
          display: grid;
          flex: 0 0 31px;
          width: 31px;
          height: 31px;
          place-items: center;
          border-radius: 9px;
          background: #e4f2e9;
          color: var(--alakart-primary-green);
        }
        .hu-list-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(235px, 1fr));
          gap: 12px;
        }
        .hu-department-grid { grid-auto-rows: 1fr; align-items: stretch; }
        .hu-list-card {
          border: 1px solid #e2ebe5;
          border-radius: 14px;
          padding: 17px;
          background: #fff;
          box-shadow: 0 3px 12px rgba(24,79,52,.035);
          transition: border-color .18s ease, box-shadow .18s ease, transform .18s ease;
        }
        .hu-list-card:hover { border-color: #c8dfd1; box-shadow: 0 9px 22px rgba(24,79,52,.08); transform: translateY(-2px); }
        .hu-list-card h3 { margin: 0 0 10px; color: #214832; font-size: 16px; line-height: 1.4; }
        .hu-list-card p { margin: 7px 0; color: #697d71; font-size: 13px; line-height: 1.5; }
        .hu-list-card p strong { color: #3d5c49; }
        .hu-inline-icon { display: inline-flex; vertical-align: -3px; margin-right: 5px; }
        .hu-department-card {
          display: flex;
          flex-direction: column;
          min-height: 230px;
          height: 100%;
        }
        .hu-department-card-content { flex: 1; }
        .hu-department-expanded {
          display: grid;
          gap: 12px;
          margin-top: 12px;
          padding-top: 12px;
          border-top: 1px solid #e8eee9;
        }
        .hu-department-doctor {
          padding: 12px;
          border: 1px solid #e4ece6;
          border-radius: 11px;
          background: #fbfdfb;
        }
        .hu-department-doctor h4 { margin: 0 0 6px; color: #214832; font-size: 14px; }
        .hu-department-doctor p { margin: 5px 0; color: #697d71; font-size: 12px; }
        .hu-department-doctor ul { display: grid; gap: 5px; margin: 9px 0; padding-left: 18px; color: #526d5c; font-size: 11px; line-height: 1.5; }
        .hu-department-doctor .hu-btn { width: 100%; margin-top: 6px; }
        .hu-department-card > .hu-btn {
          width: 100%;
          min-height: 44px;
          margin-top: auto;
          flex-shrink: 0;
        }
        .hu-department-icon {
          display: grid;
          width: 40px;
          height: 40px;
          margin-bottom: 12px;
          place-items: center;
          border-radius: 12px;
          background: #e9f5ed;
          color: var(--alakart-primary-green);
        }
        .hu-department-card .hu-specialty-badge { margin: 0 0 9px; }
        .hu-doctor-card { padding: 0; overflow: hidden; }
        .hu-doctor-header {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 16px;
          border-bottom: 1px solid #eaf0ec;
          background: linear-gradient(120deg, #f8fcf9, #eef7f1);
        }
        .hu-doctor-avatar {
          display: grid;
          flex: 0 0 43px;
          width: 43px;
          height: 43px;
          place-items: center;
          border: 1px solid #d5e9dc;
          border-radius: 13px;
          background: white;
          color: var(--alakart-primary-green);
        }
        .hu-doctor-header h3 { margin: 0; font-size: 16px; }
        .hu-doctor-specialty { display: block; margin-top: 3px; color: var(--alakart-primary-green); font-size: 12px; font-weight: 700; }
        .hu-doctor-info { display: grid; gap: 2px; padding: 14px 16px; }
        .hu-doctor-info p { margin: 5px 0; }
        .hu-doctor-fee {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin: 0 16px 16px;
          padding: 10px 12px;
          border-radius: 10px;
          background: #eff8f2;
          color: #42604c;
          font-size: 12px;
          font-weight: 700;
        }
        .hu-doctor-fee strong { color: var(--alakart-primary-green); font-size: 15px; }
        .hu-filter-row {
          display: grid;
          gap: 10px;
          margin-bottom: 14px;
        }
        .hu-filter-row label { color: #526d5c; font-size: 12px; font-weight: 800; letter-spacing: .45px; text-transform: uppercase; }
        .hu-filter-chips { display: flex; flex-wrap: wrap; gap: 8px; }
        .hu-filter-chip {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          border: 1px solid #dce8df;
          border-radius: 999px;
          padding: 8px 12px;
          background: white;
          color: #557060;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          transition: color .18s ease, border-color .18s ease, background .18s ease;
        }
        .hu-filter-chip:hover { border-color: #a9ceb5; color: var(--alakart-primary-green); }
        .hu-filter-chip.active { border-color: var(--alakart-primary-green); background: var(--alakart-primary-green); color: white; }
        .hu-filter-chip-count {
          display: grid;
          min-width: 20px;
          height: 20px;
          place-items: center;
          border-radius: 999px;
          padding: 0 5px;
          background: rgba(8,123,74,.1);
          color: inherit;
          font-size: 10px;
        }
        .hu-filter-chip.active .hu-filter-chip-count { background: rgba(255,255,255,.2); }
        .hu-schedule-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(255px, 1fr)); gap: 12px; }
        .hu-schedule-card { position: relative; overflow: hidden; }
        .hu-schedule-card:before { content: ""; position: absolute; inset: 0 auto 0 0; width: 3px; background: var(--alakart-primary-green); }
        .hu-schedule-doctor { display: flex; align-items: center; gap: 9px; margin: 0 0 13px; }
        .hu-schedule-doctor h3 { margin: 0; }
        .hu-schedule-icon {
          display: grid;
          flex: 0 0 34px;
          width: 34px;
          height: 34px;
          place-items: center;
          border-radius: 10px;
          background: #e9f5ed;
          color: var(--alakart-primary-green);
        }
        .hu-schedule-time {
          display: flex;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 10px;
          border-radius: 10px;
          padding: 10px;
          background: #f2f8f4;
          color: #315b40;
          font-size: 13px;
          font-weight: 750;
        }
        .hu-schedule-time span { display: inline-flex; align-items: center; gap: 5px; }
        .hu-schedule-meta { display: grid; gap: 7px; }
        .hu-schedule-meta p { margin: 0; }
        .hu-profile-location { display: flex; align-items: flex-start; gap: 7px; }
        .hu-profile-location svg { flex: 0 0 auto; margin-top: 3px; color: var(--alakart-primary-green); }
        .hu-status {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          border: 1px solid #cce5d5;
          border-radius: 999px;
          padding: 6px 10px;
          background: #eff9f2;
          color: var(--alakart-primary-green);
          font-size: 11px;
          font-weight: 800;
          letter-spacing: .25px;
        }
        .hu-profile-heading {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 14px;
        }
        .hu-schedule-collapse {
          display: grid;
          grid-template-rows: 0fr;
          visibility: hidden;
          opacity: 0;
          transition: grid-template-rows .36s ease, opacity .24s ease, visibility 0s linear .36s;
        }
        .hu-schedule-collapse.open {
          grid-template-rows: 1fr;
          visibility: visible;
          opacity: 1;
          transition: grid-template-rows .36s ease, opacity .24s ease, visibility 0s;
        }
        .hu-schedule-collapse-inner { min-height: 0; overflow: hidden; }
        .hu-schedule-collapse-inner > .hu-section { margin-top: 0; }
        .hu-schedule-note {
          margin: -6px 0 14px;
          padding: 10px 12px;
          border-radius: 9px;
          background: #fff7e8;
          color: #76551f;
          font-size: 12px;
          line-height: 1.5;
        }
        .hu-future-note {
          display: flex;
          align-items: flex-start;
          gap: 9px;
          margin-top: 14px;
          border: 1px dashed #b9d4c4;
          border-radius: 10px;
          padding: 12px;
          color: #587164;
          background: #f8fbf9;
          font-size: 13px;
          line-height: 1.5;
        }
        .hu-empty, .hu-error {
          border: 1px solid #e2ebe5;
          border-radius: 18px;
          padding: 48px 20px;
          background: white;
          text-align: center;
          color: #697d71;
          box-shadow: 0 6px 20px rgba(24,79,52,.045);
        }
        .hu-empty svg { color: var(--alakart-primary-green); }
        .hu-empty h3 { margin: 12px 0 6px; color: #214832; }
        .hu-empty p, .hu-error p { margin: 6px 0; }
        .hu-error { color: #b42318; }
        .hu-error button { margin-top: 12px; }
        .hu-skeleton-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px,1fr)); gap:20px; }
        .hu-skeleton-card {
          height: 330px;
          border: 1px solid #e2ebe5;
          border-radius: 17px;
          background: linear-gradient(100deg,#edf3ef 30%,#f7faf8 50%,#edf3ef 70%);
          background-size: 220% 100%;
          animation: hu-shimmer 1.4s linear infinite;
        }
        .hu-detail-skeleton {
          height: 210px;
          border-radius: 16px;
          background: linear-gradient(100deg,#edf3ef 30%,#f7faf8 50%,#edf3ef 70%);
          background-size: 220% 100%;
          animation: hu-shimmer 1.4s linear infinite;
          margin-bottom: 16px;
        }
        @keyframes hu-shimmer { to { background-position: -220% 0; } }
        @media (prefers-reduced-motion: reduce) { .hu-card, .hu-list-card, .hu-facility-card, .hu-btn, .hu-appointments-button, .hu-schedule-collapse, .hu-schedule-collapse.open, .hu-skeleton-card, .hu-detail-skeleton, .hu-appointment-skeleton { animation: none; transition: none; } }
        @media (max-width: 700px) {
          .hu-page { padding-top: 10px; }
          .hu-hero { padding: 23px 18px; border-radius: 18px; }
          .hu-hero h1 { font-size: 28px; }
          .hu-grid, .hu-skeleton-grid { grid-template-columns: 1fr; }
          .hu-detail-hero { grid-template-columns: 1fr; padding: 15px; border-radius: 17px; }
          .hu-detail-hero img { height: 210px; }
          .hu-section { padding: 16px; }
          .hu-toolbar { align-items: flex-end; }
          .hu-schedule-grid { grid-template-columns: 1fr; }
          .hu-appointment-grid { grid-template-columns: 1fr; }
          .hu-hours-row { flex-wrap: wrap; }
        }
        @media (max-width: 420px) {
          .hu-toolbar { align-items: flex-start; flex-direction: column; }
          .hu-toolbar .hu-btn { width: 100%; }
          .hu-info-grid { grid-template-columns: 1fr; }
          .hu-facility-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .hu-facility-card { align-items: flex-start; flex-direction: column; }
          .hu-filter-chip { padding: 7px 10px; }
        }
        .hu-booking { animation: hu-booking-in .22s ease-out; }
        @keyframes hu-booking-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
        .hu-booking-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 20px; margin: 4px 0 22px; }
        .hu-booking-title h1 { margin: 0; color: #173d2b; font-size: clamp(26px, 3vw, 36px); letter-spacing: -.7px; }
        .hu-booking-title p { margin: 7px 0 0; color: #697d71; font-size: 14px; }
        .hu-booking-progress { display: flex; align-items: center; gap: 8px; margin-top: 18px; color: #65796c; font-size: 12px; font-weight: 700; }
        .hu-booking-progress span { display: inline-flex; align-items: center; justify-content: center; width: 25px; height: 25px; border-radius: 50%; background: #e6f3eb; color: var(--alakart-primary-green); }
        .hu-booking-layout { display: grid; grid-template-columns: minmax(0, 1fr) 315px; align-items: start; gap: 20px; }
        .hu-booking-main { display: grid; gap: 16px; min-width: 0; }
        .hu-booking-card, .hu-booking-summary { padding: clamp(18px, 2.4vw, 26px); border: 1px solid #e1ebe4; border-radius: 18px; background: #fff; box-shadow: 0 5px 20px rgba(24,79,52,.045); }
        .hu-booking-card h2, .hu-booking-summary h2 { display: flex; align-items: center; gap: 9px; margin: 0 0 16px; color: #173d2b; font-size: 17px; }
        .hu-booking-card h2 svg, .hu-booking-summary h2 svg { color: var(--alakart-primary-green); }
        .hu-booking-doctor { display: flex; align-items: center; gap: 14px; }
        .hu-booking-photo { display: grid; flex: 0 0 58px; width: 58px; height: 58px; place-items: center; border-radius: 16px; background: #eaf5ee; color: var(--alakart-primary-green); }
        .hu-booking-doctor h3 { margin: 0 0 4px; font-size: 17px; }
        .hu-booking-doctor p { margin: 3px 0; color: #697d71; font-size: 13px; }
        .hu-booking-doctor-meta { display: flex; flex-wrap: wrap; gap: 8px 18px; margin-top: 14px; color: #52675c; font-size: 13px; }
        .hu-booking-doctor-meta span { display: inline-flex; align-items: center; gap: 6px; }
        .hu-booking-doctor-meta svg { color: var(--alakart-primary-green); }
        .hu-booking-calendar-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
        .hu-booking-calendar-head strong { color: #173d2b; font-size: 15px; }
        .hu-booking-calendar-head button { display: grid; width: 34px; height: 34px; place-items: center; border: 1px solid #e1ebe4; border-radius: 10px; background: #fff; color: var(--alakart-primary-green); cursor: pointer; }
        .hu-booking-calendar-head button:disabled { color: #aab8af; cursor: not-allowed; }
        .hu-booking-calendar { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 5px; }
        .hu-booking-weekday { padding: 8px 2px; color: #829087; text-align: center; font-size: 11px; font-weight: 700; }
        .hu-booking-day { display: grid; min-height: 54px; place-items: center; gap: 2px; border-radius: 11px; background: transparent; color: #344d40; font-size: 11px; text-align: center; }
        .hu-booking-day strong { font-size: 12px; }
        button.hu-booking-day { border: 1px solid transparent; cursor: pointer; transition: background .16s ease, border-color .16s ease; }
        button.hu-booking-day:hover:not(:disabled) { border-color: #b7dac4; background: #f3faf5; }
        button.hu-booking-day.is-scheduled { background: #eaf5ee; color: var(--alakart-primary-green); font-weight: 800; }
        button.hu-booking-day.is-selected { background: var(--alakart-primary-green); color: white; }
        button.hu-booking-day:disabled { color: #c3cdc6; cursor: not-allowed; }
        .hu-booking-day.is-outside { visibility: hidden; }
        .hu-booking-legend { display: flex; flex-wrap: wrap; align-items: center; gap: 9px 16px; margin-top: 13px; color: #718078; font-size: 11px; }
        .hu-booking-legend span { display: inline-flex; align-items: center; gap: 6px; }
        .hu-booking-legend i { width: 9px; height: 9px; border-radius: 50%; background: #a4d5b6; }
        .hu-booking-selected-date { margin-top: 14px; padding: 11px 13px; border-radius: 11px; background: #f5f9f6; color: #496052; font-size: 13px; }
        .hu-booking-selected-date strong { color: var(--alakart-primary-green); }
        .hu-booking-hours { display: grid; gap: 8px; margin-top: 12px; }
        .hu-booking-hours article { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 7px; padding: 10px 12px; border: 1px solid #e8eee9; border-radius: 10px; color: #52675c; font-size: 12px; }
        .hu-booking-hours strong { color: #294438; }
        .hu-booking-slots-empty { display: flex; align-items: flex-start; gap: 11px; padding: 14px; border: 1px solid #f0dfbd; border-radius: 12px; background: #fffaf0; color: #7b6540; font-size: 13px; line-height: 1.55; }
        .hu-booking-slots-empty svg { flex: 0 0 auto; color: #ae7a23; }
        .hu-booking-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
        .hu-booking-field { display: grid; align-content: start; gap: 6px; color: #40594a; font-size: 12px; font-weight: 700; }
        .hu-booking-field.full { grid-column: 1 / -1; }
        .hu-booking-field input, .hu-booking-field select, .hu-booking-field textarea { width: 100%; min-height: 44px; padding: 10px 12px; border: 1px solid #dfe8e2; border-radius: 10px; outline: 0; background: #fff; color: #203d2d; font: inherit; font-size: 13px; font-weight: 400; }
        .hu-booking-field textarea { min-height: 84px; resize: vertical; }
        .hu-booking-field input:focus, .hu-booking-field select:focus, .hu-booking-field textarea:focus { border-color: #6eb58a; box-shadow: 0 0 0 3px #e6f4eb; }
        .hu-booking-field [aria-invalid="true"] { border-color: #c94848; }
        .hu-booking-error { color: #b42318; font-size: 11px; font-weight: 600; }
        .hu-booking-profile-note { margin: -4px 0 15px; color: #78877e; font-size: 12px; }
        .hu-booking-summary { position: sticky; top: 18px; }
        .hu-booking-summary dl { display: grid; gap: 12px; margin: 0; }
        .hu-booking-summary dl div { display: flex; justify-content: space-between; gap: 12px; color: #718078; font-size: 12px; }
        .hu-booking-summary dt { flex: 0 0 auto; }
        .hu-booking-summary dd { margin: 0; color: #294438; text-align: right; font-weight: 700; overflow-wrap: anywhere; }
        .hu-booking-summary .hu-booking-fee { padding-top: 13px; border-top: 1px solid #e8eee9; color: #294438; font-size: 14px; font-weight: 800; }
        .hu-booking-summary .hu-booking-fee dd { color: var(--alakart-primary-green); font-size: 17px; }
        .hu-booking-submit { margin-top: 18px; }
        .hu-booking-limitation { margin-top: 12px; color: #78877e; font-size: 11px; line-height: 1.5; }
        .hu-booking-notice { margin-top: 14px; padding: 12px; border-radius: 10px; background: #fff5e8; color: #795a2e; font-size: 12px; line-height: 1.55; }
        .hu-booking-profile-error { margin: 0 0 14px; color: #9c5a18; font-size: 12px; }
        .hu-booking-skeleton { height: 170px; border-radius: 14px; background: linear-gradient(100deg,#edf3ef 30%,#f7faf8 50%,#edf3ef 70%); background-size: 220% 100%; animation: hu-shimmer 1.4s linear infinite; }
        @media (max-width: 860px) { .hu-booking-layout { grid-template-columns: minmax(0, 1fr) 275px; gap: 14px; } }
        @media (max-width: 700px) { .hu-booking-layout { grid-template-columns: 1fr; } .hu-booking-summary { position: static; grid-row: 1; } .hu-booking-top { flex-direction: column; gap: 8px; } }
        @media (max-width: 480px) { .hu-booking-form { grid-template-columns: 1fr; } .hu-booking-field.full { grid-column: auto; } .hu-booking-day { min-height: 36px; } .hu-booking-summary, .hu-booking-card { padding: 16px; } }
        @media (prefers-reduced-motion: reduce) { .hu-booking, .hu-booking-day, .hu-booking-skeleton { animation: none; transition: none; } }
        ${PREMIUM_HOSPITAL_STYLES}
      `}</style>

      <div className="hu-container">
        {routeHospitalId && !loading && !error && !selectedHospital &&
        !hospitals.some((hospital) => hospital.id === routeHospitalId) ? (
          <div className="hu-empty" role="alert">
            <HospitalIcon size={42} />
            <h3>Hospital not found</h3>
            <p>The requested hospital is not available in the directory.</p>
            <button type="button" className="hu-btn" onClick={() => navigate("/clinics/hospitals")}>
              Back to Hospitals
            </button>
          </div>
        ) : selectedAppointment ? (
          <>
            <button type="button" className="hu-back" onClick={() => setSelectedAppointment(null)}>
              <ArrowLeft size={18} /> Back to My Appointments
            </button>
            <header className="hu-appointments-heading">
              <span className="hu-status"><CalendarCheck size={14} /> Appointment details</span>
              <h1>Appointment details</h1>
              <p>Details shown here are limited to information available in your appointment record.</p>
            </header>
            <section className="hu-section">
              <div className="hu-info-grid">
                <div className="hu-info"><small>Booking ID</small><strong>{selectedAppointment.id}</strong></div>
                <div className="hu-info"><small>Doctor</small><strong>{selectedAppointment.doctorName || "Not available"}</strong></div>
                <div className="hu-info"><small>Specialty</small><strong>{selectedAppointment.specialty || "Not available"}</strong></div>
                <div className="hu-info"><small>Date</small><strong>{formatAppointmentDate(selectedAppointment.appointmentDate)}</strong></div>
                <div className="hu-info"><small>Time</small><strong>{formatAppointmentTime(selectedAppointment.startTime)} – {formatAppointmentTime(selectedAppointment.endTime)} IST</strong></div>
                <div className="hu-info"><small>Consultation mode</small><strong>{appointmentTypeLabel(selectedAppointment.appointmentType)}</strong></div>
                <div className="hu-info"><small>Appointment status</small><strong>{selectedAppointment.status.replace(/[_-]/g, " ") || "Not available"}</strong></div>
                <div className="hu-info"><small>Payment status</small><strong>{selectedAppointment.paymentStatus.replace(/[_-]/g, " ") || "Not available"}</strong></div>
                <div className="hu-info"><small>Consultation fee</small><strong>{formatFee(selectedAppointment.consultationFee)}</strong></div>
              </div>
              <p className="hu-future-note">
                Hospital and patient details, and cancel/reschedule actions, are not available in the existing appointment data.
              </p>
            </section>
          </>
        ) : showAppointments ? (
          <>
            <button
              type="button"
              className="hu-back"
              onClick={() => setShowAppointments(false)}
            >
              <ArrowLeft size={18} /> Back to Hospitals
            </button>

            <header className="hu-appointments-heading">
              <span className="hu-status"><CalendarCheck size={14} /> Appointment history</span>
              <h1>My Appointments</h1>
              <p>Your saved appointments from supported Alakart consultation flows.</p>
            </header>

            {appointmentsLoading ? (
              <div className="hu-appointment-grid" role="status" aria-label="Loading appointments">
                {[1, 2, 3].map((item) => <div className="hu-appointment-skeleton" key={item} />)}
              </div>
            ) : appointmentsError ? (
              <div className="hu-error" role="alert">
                <p>Unable to load appointments: {appointmentsError}</p>
                <button
                  type="button"
                  className="hu-btn"
                  onClick={() => setAppointmentsReloadKey((key) => key + 1)}
                >
                  <RefreshCw size={15} /> Retry
                </button>
              </div>
            ) : appointments.length === 0 ? (
              <div className="hu-empty">
                <CalendarCheck size={42} />
                <h3>No appointments found</h3>
                <p>Your existing patient appointment history is empty. Appointments from supported Alakart booking flows will appear here.</p>
              </div>
            ) : (
              <div className="hu-appointment-groups">
                {([
                  ["Upcoming", groupedAppointments.upcoming],
                  ["Completed", groupedAppointments.completed],
                  ["Cancelled", groupedAppointments.cancelled],
                ] as const).map(([label, items]) => (
                  <section className="hu-section" key={label}>
                    <h2 className="hu-section-title"><CalendarCheck size={19} /> {label} ({items.length})</h2>
                    {renderAppointmentCards(items)}
                  </section>
                ))}
                {groupedAppointments.other.length > 0 && (
                  <section className="hu-section">
                    <h2 className="hu-section-title"><CalendarCheck size={19} /> Other statuses ({groupedAppointments.other.length})</h2>
                    {renderAppointmentCards(groupedAppointments.other)}
                    <p className="hu-meta">The available appointment status is not classifiable as upcoming, completed, or cancelled.</p>
                  </section>
                )}
              </div>
            )}
          </>
        ) : selectedHospital && selectedDoctor && showBooking ? (
          <section className="hu-booking" aria-labelledby="hu-booking-title">
            <button
              type="button"
              className="hu-back"
              onClick={() => {
                setShowBooking(false);
                if (!bookingReturnToProfile) setSelectedDoctor(null);
              }}
            >
              <ArrowLeft size={18} />
              {bookingReturnToProfile ? "Back to Doctor Profile" : "Back to Doctors"}
            </button>
            <div className="hu-booking-top">
              <div className="hu-booking-title">
                <h1 id="hu-booking-title">Book a visit</h1>
                <p>Review the consultation schedule and provide patient details.</p>
                <div className="hu-booking-progress" aria-label="Booking steps">
                  <span>1</span> Schedule <ChevronRight size={14} /> <span>2</span> Patient details <ChevronRight size={14} /> <span>3</span> Confirmation
                </div>
              </div>
            </div>

            <div className="hu-booking-layout">
              <div className="hu-booking-main">
                <section className="hu-booking-card">
                  <h2><Stethoscope size={19} /> Doctor information</h2>
                  <div className="hu-booking-doctor">
                    <span className="hu-booking-photo" aria-label="Doctor photo not available">
                      <UserRound size={28} />
                    </span>
                    <div>
                      <h3>{selectedDoctor.name || "Not available"}</h3>
                      <p>{selectedDoctor.specialty || "Not available"}</p>
                      <p>{selectedHospital.name || "Not available"} · {departments.find((item) => item.id === selectedDoctor.department_id)?.name || "Not available"}</p>
                    </div>
                  </div>
                  <div className="hu-booking-doctor-meta">
                    <span><GraduationCap size={15} />{selectedDoctor.qualification || "Not available"}</span>
                    <span><Activity size={15} />{Number.isFinite(selectedDoctor.experience) ? `${formatExperience(selectedDoctor.experience)} experience` : "Not available"}</span>
                    <span><IndianRupee size={15} />{formatFee(selectedDoctor.fee) === "Fee not available" ? "Not available" : formatFee(selectedDoctor.fee)}</span>
                    <span><Stethoscope size={15} />{[...new Set(validDoctorSchedules.map((schedule) => schedule.mode).filter(Boolean))].join(", ") || "Not available"}</span>
                  </div>
                </section>

                <section className="hu-booking-card">
                  <h2><CalendarDays size={19} /> Select a date in the next 14 days</h2>
                  <div className="hu-booking-calendar-head">
                    <strong>Dates shown in India Standard Time (IST)</strong>
                  </div>
                  <div className="hu-booking-calendar" role="grid" aria-label="Select a consultation date">
                    {calendarDates.map((date) => {
                      const dateKey = istDateKey(date);
                      const scheduled = isPublishedConsultationDay(date);
                      const chosen = dateKey === selectedDate;
                      return (
                        <button
                          type="button"
                          role="gridcell"
                          key={dateKey}
                          className={`hu-booking-day${scheduled ? " is-scheduled" : ""}${chosen ? " is-selected" : ""}`}
                          disabled={!scheduled}
                          aria-pressed={chosen}
                          aria-label={date.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                          onClick={() => { setSelectedDate(dateKey); setBookingNotice(""); }}
                        >
                          <span>{date.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short" })}</span>
                          <strong>{date.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" })}</strong>
                        </button>
                      );
                    })}
                  </div>
                  <div className="hu-booking-legend">
                    <span><i /> Published consultation day</span>
                    <span>Unpublished dates are disabled. The schedule is not live slot availability.</span>
                  </div>
                  {selectedDate ? (
                    <>
                      <div className="hu-booking-selected-date">
                        Selected date: <strong>{dateFromISTKey(selectedDate).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long", year: "numeric" })} (IST)</strong>
                      </div>
                      <div className="hu-booking-hours">
                        {selectedDateSchedules.map((schedule) => (
                          <article key={schedule.id}>
                            <strong>{formatAppointmentTime(schedule.start)} – {formatAppointmentTime(schedule.end)} IST</strong>
                            <span>Published schedule hours, not bookable slots.{Number.isFinite(schedule.duration) && schedule.duration > 0 ? ` Listed duration: ${schedule.duration} min` : ""}{schedule.break_start && schedule.break_end ? ` · Break ${formatAppointmentTime(schedule.break_start)} – ${formatAppointmentTime(schedule.break_end)} IST` : ""}</span>
                          </article>
                        ))}
                      </div>
                    </>
                  ) : validDoctorSchedules.length === 0 ? (
                    <p className="hu-meta">No valid published consultation schedule is available for this doctor.</p>
                  ) : null}
                </section>

                <section className="hu-booking-card">
                  <h2><Clock size={19} /> Available time slots</h2>
                  <div className="hu-booking-slots-empty" role="status">
                    <Clock size={18} />
                    <p>
                      Published hours show when the doctor is scheduled, not live appointment availability. This Hospital Module has no existing live slot or booked-slot data for these schedules, so time slots cannot be confirmed or selected.
                    </p>
                  </div>
                </section>

                <section className="hu-booking-card">
                  <h2><Users size={19} /> Patient details</h2>
                  {patientProfileLoading ? (
                    <div className="hu-booking-skeleton" role="status" aria-label="Loading saved patient details" />
                  ) : (
                    <>
                      <div className="hu-filter-chips" role="group" aria-label="Appointment patient">
                        <button
                          type="button"
                          className={`hu-filter-chip${patientType === "self" ? " active" : ""}`}
                          aria-pressed={patientType === "self"}
                          onClick={() => {
                            setPatientType("self");
                            setPatientValidationErrors({});
                            setBookingNotice("");
                          }}
                        >
                          Self
                        </button>
                        <button
                          type="button"
                          className={`hu-filter-chip${patientType === "family" ? " active" : ""}`}
                          aria-pressed={patientType === "family"}
                          onClick={() => {
                            setPatientType("family");
                            setPatientValidationErrors({});
                            setBookingNotice("");
                          }}
                        >
                          Family member
                        </button>
                      </div>
                      <p className="hu-booking-profile-note">
                        {patientType === "self"
                          ? "Self uses your saved profile details when available. Changes here do not update your profile."
                          : "Enter the family member's details. These fields are kept separate from your profile."}
                      </p>
                      {patientProfileError && <p className="hu-booking-profile-error">{patientProfileError}</p>}
                      {!currentUserId && (
                        <p className="hu-booking-profile-error">No authenticated patient profile is available in this session.</p>
                      )}
                      <form className="hu-booking-form" id="hu-patient-details" onSubmit={submitBookingDetails} noValidate>
                        <label className="hu-booking-field">
                          Patient name <span aria-hidden="true">*</span>
                          <input
                            autoComplete="name"
                            value={patientDetails.name}
                            aria-invalid={Boolean(patientValidationErrors.name)}
                            aria-describedby={patientValidationErrors.name ? "hu-name-error" : undefined}
                            onChange={(event) => updatePatientDetails({ name: event.target.value })}
                          />
                          {patientValidationErrors.name && <span className="hu-booking-error" id="hu-name-error">{patientValidationErrors.name}</span>}
                        </label>
                        <label className="hu-booking-field">
                          Age <span aria-hidden="true">*</span>
                          <input
                            type="number"
                            min={1}
                            max={125}
                            step={1}
                            inputMode="numeric"
                            value={patientDetails.age}
                            aria-invalid={Boolean(patientValidationErrors.age)}
                            aria-describedby={patientValidationErrors.age ? "hu-age-error" : undefined}
                            onChange={(event) => updatePatientDetails({ age: event.target.value })}
                          />
                          {patientValidationErrors.age && <span className="hu-booking-error" id="hu-age-error">{patientValidationErrors.age}</span>}
                        </label>
                        <label className="hu-booking-field">
                          Date of birth <span>(optional)</span>
                          <input
                            type="date"
                            max={todayDateKey}
                            autoComplete="bday"
                            value={patientDetails.dateOfBirth}
                            onChange={(event) => {
                              const dateOfBirth = event.target.value;
                              updatePatientDetails({
                                dateOfBirth,
                                ...(patientType === "self" ? { age: ageFromDateOfBirth(dateOfBirth) } : {}),
                              });
                            }}
                          />
                        </label>
                        <label className="hu-booking-field">
                          Gender <span aria-hidden="true">*</span>
                          <select
                            value={patientDetails.gender}
                            aria-invalid={Boolean(patientValidationErrors.gender)}
                            aria-describedby={patientValidationErrors.gender ? "hu-gender-error" : undefined}
                            onChange={(event) => updatePatientDetails({ gender: event.target.value })}
                          >
                            <option value="">Select gender</option>
                            <option value="female">Female</option>
                            <option value="male">Male</option>
                            <option value="non-binary">Non-binary</option>
                            <option value="other">Other</option>
                            <option value="prefer not to say">Prefer not to say</option>
                          </select>
                          {patientValidationErrors.gender && <span className="hu-booking-error" id="hu-gender-error">{patientValidationErrors.gender}</span>}
                        </label>
                        <label className="hu-booking-field">
                          Mobile number <span aria-hidden="true">*</span>
                          <input
                            type="tel"
                            autoComplete="tel"
                            value={patientDetails.mobile}
                            aria-invalid={Boolean(patientValidationErrors.mobile)}
                            aria-describedby={patientValidationErrors.mobile ? "hu-mobile-error" : undefined}
                            onChange={(event) => updatePatientDetails({ mobile: event.target.value })}
                          />
                          {patientValidationErrors.mobile && <span className="hu-booking-error" id="hu-mobile-error">{patientValidationErrors.mobile}</span>}
                        </label>
                        <label className="hu-booking-field full">
                          Email <span>(optional)</span>
                          <input
                            type="email"
                            autoComplete="email"
                            value={patientDetails.email}
                            aria-invalid={Boolean(patientValidationErrors.email)}
                            aria-describedby={patientValidationErrors.email ? "hu-email-error" : undefined}
                            onChange={(event) => updatePatientDetails({ email: event.target.value })}
                          />
                          {patientValidationErrors.email && <span className="hu-booking-error" id="hu-email-error">{patientValidationErrors.email}</span>}
                        </label>
                        <label className="hu-booking-field full">
                          Reason for visit <span aria-hidden="true">*</span>
                          <textarea
                            value={patientDetails.reason}
                            aria-invalid={Boolean(patientValidationErrors.reason)}
                            aria-describedby={patientValidationErrors.reason ? "hu-reason-error" : undefined}
                            onChange={(event) => updatePatientDetails({ reason: event.target.value })}
                          />
                          {patientValidationErrors.reason && <span className="hu-booking-error" id="hu-reason-error">{patientValidationErrors.reason}</span>}
                        </label>
                      </form>
                    </>
                  )}
                </section>
              </div>

              <aside className="hu-booking-summary" aria-label="Booking summary">
                <h2><CalendarCheck size={19} /> Booking summary</h2>
                <dl>
                  <div><dt>Hospital</dt><dd>{selectedHospital.name || "Not available"}</dd></div>
                  <div><dt>Department</dt><dd>{departments.find((item) => item.id === selectedDoctor.department_id)?.name || "Not available"}</dd></div>
                  <div><dt>Doctor</dt><dd>{selectedDoctor.name || "Not available"}</dd></div>
                  <div><dt>Date</dt><dd>{selectedDate ? dateFromISTKey(selectedDate).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" }) : "Not selected"}</dd></div>
                  <div><dt>Selected time</dt><dd>Not available</dd></div>
                  <div><dt>Consultation mode</dt><dd>{[...new Set(validDoctorSchedules.map((schedule) => schedule.mode).filter(Boolean))].join(", ") || "Not available"}</dd></div>
                  <div className="hu-booking-fee"><dt>Consultation fee</dt><dd>{formatFee(selectedDoctor.fee) === "Fee not available" ? "Not available" : formatFee(selectedDoctor.fee)}</dd></div>
                </dl>
                <button
                  type="submit"
                  form="hu-patient-details"
                  className="hu-btn hu-full hu-booking-submit"
                  disabled={patientProfileLoading}
                >
                  Validate Details <ChevronRight size={16} />
                </button>
                <p className="hu-booking-limitation">Validation only. No Hospital appointment booking RPC or live-slot service is available in this web module. This action never submits an appointment or payment.</p>
                {bookingNotice && <p className="hu-booking-notice" role="status">{bookingNotice}</p>}
              </aside>
            </div>
          </section>
        ) : selectedHospital && selectedDoctor ? (
          <>
            <button type="button" className="hu-back" onClick={() => setSelectedDoctor(null)}>
              <ArrowLeft size={18} /> Back to Doctors
            </button>
            <header className="hu-doctor-profile">
              <div className="hu-doctor-profile-avatar"><UserRound size={36} /></div>
              <div className="hu-doctor-profile-copy">
                <span className="hu-status"><Stethoscope size={14} /> Doctor profile</span>
                <h1>{selectedDoctor.name}</h1>
                <p>{selectedDoctor.specialty || "Specialty not available"}</p>
                <div className="hu-tags">
                  <span className="hu-tag"><Building2 size={14} /> {departments.find((item) => item.id === selectedDoctor.department_id)?.name || "Department not specified"}</span>
                  <span className="hu-tag"><MapPin size={14} /> {selectedHospital.name}</span>
                </div>
              </div>
            </header>
            <section className="hu-section">
              <h2 className="hu-section-title"><UserRound size={20} /> Professional information</h2>
              <div className="hu-info-grid">
                <div className="hu-info"><small>Qualification</small><strong>{selectedDoctor.qualification || "Not available"}</strong></div>
                <div className="hu-info"><small>Experience</small><strong>{formatExperience(selectedDoctor.experience)}</strong></div>
                <div className="hu-info"><small>Registration</small><strong>{selectedDoctor.registration || "Not available"}</strong></div>
                <div className="hu-info"><small>Registration authority</small><strong>{selectedDoctor.authority || "Not available"}</strong></div>
                <div className="hu-info"><small>Languages</small><strong>{selectedDoctor.languages || "Not available"}</strong></div>
                <div className="hu-info"><small>Consultation fee</small><strong>{formatFee(selectedDoctor.fee)}</strong></div>
                <div className="hu-info"><small>Consultation mode</small><strong>{schedules.filter((schedule) => schedule.doctor_id === selectedDoctor.id).map((schedule) => schedule.mode).filter(Boolean).join(", ") || "Not available"}</strong></div>
              </div>
            </section>
            <section className="hu-section">
              <h2 className="hu-section-title"><CalendarDays size={20} /> Published schedule</h2>
              {schedules.filter((schedule) => schedule.doctor_id === selectedDoctor.id).length ? (
                <div className="hu-schedule-grid">
                  {schedules.filter((schedule) => schedule.doctor_id === selectedDoctor.id).map((schedule) => (
                    <article className="hu-list-card hu-schedule-card" key={schedule.id}>
                      <div className="hu-schedule-time">
                        <span><Clock size={14} />{DAYS[schedule.day] || "Day not specified"}</span>
                        {schedule.date && <span>{formatAppointmentDate(schedule.date)}</span>}
                      </div>
                      <div className="hu-schedule-meta">
                        <p><strong>Hours:</strong> {formatAppointmentTime(schedule.start)} – {formatAppointmentTime(schedule.end)} IST</p>
                        <p><strong>Department:</strong> {departments.find((item) => item.id === selectedDoctor.department_id)?.name || "Not specified"}</p>
                        <p><strong>Duration:</strong> {Number.isFinite(schedule.duration) ? `${schedule.duration} minutes` : "Not specified"}</p>
                        <p><strong>Break:</strong> {schedule.break_start && schedule.break_end ? `${formatAppointmentTime(schedule.break_start)} – ${formatAppointmentTime(schedule.break_end)} IST` : "Not specified"}</p>
                        <p><strong>Consultation mode:</strong> {schedule.mode || "Not specified"}</p>
                      </div>
                    </article>
                  ))}
                </div>
              ) : <p className="hu-meta">No published schedule information is available.</p>}
              <p className="hu-future-note">
                Published schedules do not confirm live availability. Appointment booking is not connected in the existing Hospital Module.
              </p>
            </section>
          </>
        ) : selectedHospital && (selectedDepartment || routePage === "doctors") ? (
          <>
            <button
              type="button"
              className="hu-back"
              onClick={() => navigate(`/clinics/hospitals/${selectedHospital.id}/departments`)}
            >
              <ArrowLeft size={18} /> Back to Departments
            </button>
            <header className="hu-appointments-heading hu-subpage-heading">
              <span className="hu-status"><Users size={14} /> {selectedHospital.name}</span>
              <h1>Doctors</h1>
              <p>{selectedDepartment?.name || "All departments"}</p>
            </header>
            <label className="hu-doctor-search">
              <Search size={18} aria-hidden="true" />
              <input
                type="search"
                placeholder="Search doctors by name, qualification or specialty"
                value={doctorSearch}
                onChange={(event) => setDoctorSearch(event.target.value)}
                aria-label="Search doctors"
              />
            </label>
            {filteredDoctors.length ? (
              <div className="hu-list-grid">
                {filteredDoctors.map((doctor) => (
                  <article className="hu-list-card hu-doctor-card" key={doctor.id}>
                    <header className="hu-doctor-header">
                      <span className="hu-doctor-avatar"><Stethoscope size={21} /></span>
                      <div>
                        <h3>{doctor.name}</h3>
                        <span className="hu-doctor-specialty">{doctor.specialty || selectedDepartment?.name || "Department not specified"}</span>
                      </div>
                    </header>
                    <div className="hu-doctor-info">
                      <p><GraduationCap className="hu-inline-icon" size={14} />{doctor.qualification || "Qualification not available"}</p>
                      <p><Activity className="hu-inline-icon" size={14} />{formatExperience(doctor.experience)} experience</p>
                      <p><Languages className="hu-inline-icon" size={14} />{doctor.languages || "Languages not available"}</p>
                      <p><Stethoscope className="hu-inline-icon" size={14} />{schedules.filter((schedule) => schedule.doctor_id === doctor.id).map((schedule) => schedule.mode).filter(Boolean).join(", ") || "Consultation mode not available"}</p>
                    </div>
                    <div className="hu-doctor-fee">
                      <span><IndianRupee className="hu-inline-icon" size={14} /> Consultation fee</span>
                      <strong>{formatFee(doctor.fee)}</strong>
                    </div>
                    <div className="hu-doctor-action hu-doctor-actions">
                      <button type="button" className="hu-btn secondary" onClick={() => setSelectedDoctor(doctor)}>
                        View Profile
                      </button>
                      <button type="button" className="hu-btn" onClick={() => { setSelectedDoctor(doctor); openBooking(false); }}>
                        Book Visit <ChevronRight size={16} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="hu-empty">
                <Stethoscope size={42} />
                <h3>{doctorSearch ? "No doctors match your search" : "No doctors in this department"}</h3>
                <p>{doctorSearch ? "Try another name, qualification or specialty." : "No active doctors are available in this department."}</p>
              </div>
            )}
          </>
        ) : selectedHospital && showDepartments ? (
          <>
            <button
              type="button"
              className="hu-back"
              onClick={() => navigate(`/clinics/hospitals/${selectedHospital.id}`)}
            >
              <ArrowLeft size={18} /> Back to Hospital Profile
            </button>
            <header className="hu-appointments-heading hu-subpage-heading">
              <span className="hu-status"><Building2 size={14} /> {selectedHospital.name}</span>
              <h1>Departments</h1>
              <p>Choose a department to view its doctors.</p>
            </header>
            {departments.length ? (
              <div className="hu-list-grid hu-department-grid">
                {departments.map((department) => (
                  <article className="hu-list-card hu-department-card" key={department.id}>
                    <div className="hu-department-card-content">
                      <span className="hu-department-icon"><Building2 size={20} /></span>
                      <h3>{department.name}</h3>
                      {department.specialty && (
                        <span className="hu-specialty-badge">
                          <Activity size={13} /> {department.specialty}
                        </span>
                      )}
                      <p>{department.description || "No description available."}</p>
                      <p className="hu-department-count">
                        {doctors.filter((doctor) => doctor.department_id === department.id).length} doctors
                      </p>
                    </div>
                    <button
                      type="button"
                      className="hu-btn secondary hu-full"
                      onClick={() => {
                        setDoctorSearch("");
                        navigate(
                          `/clinics/hospitals/${selectedHospital.id}/doctors?departmentId=${encodeURIComponent(department.id)}`,
                        );
                      }}
                    >
                      View Doctors <ChevronRight size={16} />
                    </button>
                  </article>
                ))}
              </div>
            ) : (
              <div className="hu-empty">
                <Building2 size={42} />
                <h3>No departments available</h3>
                <p>This hospital has no active departments to display.</p>
              </div>
            )}
          </>
        ) : selectedHospital ? (
          <>
            <button
              type="button"
              className="hu-back"
              onClick={() => navigate("/clinics/hospitals")}
            >
              <ArrowLeft size={18} /> Back to Hospitals
            </button>

            <div className="hu-detail-hero">
              <div>
                <div className="hu-profile-heading">
                  <span className="hu-status">
                    <ShieldCheck size={14} /> Approved hospital
                  </span>
                </div>
                <h1>{selectedHospital.name}</h1>
                <p className="hu-profile-location">
                  <MapPin size={17} />
                  <span>
                    {[
                      selectedHospital.address,
                      selectedHospital.locality,
                      selectedHospital.city,
                      selectedHospital.district,
                      selectedHospital.state,
                      selectedHospital.pin,
                    ].filter(Boolean).join(", ") || selectedHospital.type || "Hospital"}
                  </span>
                </p>
                <div className="hu-tags">
                  {selectedHospital.beds > 0 && <span className="hu-tag"><BedDouble size={14} /> {selectedHospital.beds} Beds</span>}
                  <span className={selectedHospital.emergency24 === 1 ? "hu-tag" : "hu-tag warning"}>
                    <Siren size={14} />
                    {selectedHospital.emergency24 === 1
                      ? "24/7 Emergency"
                      : selectedHospital.emergency === 1
                        ? "Emergency Available"
                        : "Emergency Not Available"}
                  </span>
                </div>
                {selectedHospital.location_url && isSafeWebUrl(selectedHospital.location_url) && (
                  <a className="hu-btn" href={selectedHospital.location_url.startsWith("http") ? selectedHospital.location_url : `https://${selectedHospital.location_url}`} target="_blank" rel="noopener noreferrer">
                    <MapPin size={16} /> View on Google Maps
                  </a>
                )}
              </div>
              {selectedHospital.photo_url ? (
                <img
                  src={selectedHospital.photo_url}
                  alt={selectedHospital.name}
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                />
              ) : (
                <div className="hu-image-placeholder" style={{ height: 270, borderRadius: 12 }}>
                  <HospitalIcon size={68} />
                </div>
              )}
            </div>

            <section className="hu-section">
              <h2 className="hu-section-title"><Activity size={20} /> Hospital Facilities</h2>
              {facilities.length ? (
                <div className="hu-facility-grid">
                  {facilities.map((item, index) => (
                    <div className="hu-facility-card" key={`${item}-${index}`}>
                      <span className="hu-facility-icon"><FacilityIcon facility={item} /></span>
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="hu-meta">No facilities information is available.</p>
              )}
            </section>

            <section className="hu-section">
              <h2 className="hu-section-title"><Clock size={20} /> Working Hours &amp; Consultation</h2>
              <div className="hu-info-grid">
                <div className="hu-info">
                  <small>Working Hours</small>
                  {hours.length ? (
                    <div className="hu-hours-list">
                      {hours.map((hour, index) => (
                        <div className="hu-hours-row" key={`${hour.day}-${hour.opening}-${hour.closing}-${index}`}>
                          <strong>{hour.day || "Day not specified"}</strong>
                          <span>{hour.opening} – {hour.closing}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <strong>Working hours not available</strong>
                  )}
                </div>
                <div className="hu-info">
                  <small>Consultation Modes</small>
                  {modes.length ? (
                    <div className="hu-mode-list">
                      {modes.map((mode, index) => (
                        <span className="hu-mode-badge" key={`${mode}-${index}`}>
                          <Stethoscope size={13} /> {mode}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <strong>Not specified</strong>
                  )}
                </div>
                <div className="hu-info">
                  <small>Contact</small>
                  {selectedHospital.website && isSafeWebUrl(selectedHospital.website) ? (
                    <a href={selectedHospital.website.startsWith("http") ? selectedHospital.website : `https://${selectedHospital.website}`} target="_blank" rel="noopener noreferrer">
                      Official website
                    </a>
                  ) : (
                    <strong>Phone, email, and website contact details are not available.</strong>
                  )}
                  {selectedHospital.address && <p className="hu-meta">{selectedHospital.address}</p>}
                </div>
              </div>
            </section>

            {detailsLoading ? (
              <>
                <div className="hu-detail-skeleton" />
                <div className="hu-detail-skeleton" />
              </>
            ) : (
              <>
                {detailsError && (
                  <div className="hu-error">
                    <p>{detailsError}</p>
                    <button type="button" className="hu-btn" onClick={() => void openHospital(selectedHospital)}>
                      <RefreshCw size={15} /> Retry
                    </button>
                  </div>
                )}

                {!detailsError && (
                  <>
                    <section className="hu-section">
                      <div className="hu-section-heading">
                        <div>
                          <h2 className="hu-section-title"><Building2 size={20} /> Departments ({departments.length})</h2>
                          <p className="hu-meta">Explore hospital departments and their doctors.</p>
                        </div>
                        {departments.length > 0 && (
                          <button
                            type="button"
                            className="hu-btn secondary"
                            onClick={() => navigate(`/clinics/hospitals/${selectedHospital.id}/departments`)}
                          >
                            View Departments <ChevronRight size={16} />
                          </button>
                        )}
                      </div>
                      {departments.length ? (
                        <div className="hu-list-grid hu-department-grid">
                          {departments.map((department) => {
                            const departmentDoctors = doctors.filter((doctor) => doctor.department_id === department.id);
                            const expanded = expandedDepartmentId === department.id;
                            return (
                              <article className="hu-list-card hu-department-card" key={department.id}>
                                <div className="hu-department-card-content">
                                  <span className="hu-department-icon"><Building2 size={20} /></span>
                                  <h3>{department.name}</h3>
                                  {department.specialty && <span className="hu-specialty-badge"><Activity size={13} /> {department.specialty}</span>}
                                  <p>{department.description || "No description available."}</p>
                                  <p className="hu-department-count">{departmentDoctors.length} active doctors</p>
                                  <button
                                    type="button"
                                    className="hu-department-action"
                                    aria-expanded={expanded}
                                    onClick={() => setExpandedDepartmentId((current) => current === department.id ? "" : department.id)}
                                  >
                                    {expanded ? "Hide doctors and schedules" : "View doctors and schedules"}
                                    <ChevronDown size={14} />
                                  </button>
                                  {expanded && (
                                    <div className="hu-department-expanded">
                                      {departmentDoctors.length ? departmentDoctors.map((doctor) => {
                                        const doctorScheduleList = schedules.filter((schedule) => schedule.doctor_id === doctor.id);
                                        return (
                                          <article className="hu-department-doctor" key={doctor.id}>
                                            <h4>{doctor.name || "Doctor name not available"}</h4>
                                            <p>{doctor.specialty || department.name} · {doctor.qualification || "Qualification not available"}</p>
                                            <p>Experience: {formatExperience(doctor.experience)} · Fee: {formatFee(doctor.fee)}</p>
                                            {doctorScheduleList.length ? (
                                              <ul>
                                                {doctorScheduleList.map((schedule) => (
                                                  <li key={schedule.id}>
                                                    {schedule.date
                                                      ? `${formatAppointmentDate(schedule.date)} · `
                                                      : `${DAYS[schedule.day] || "Day not specified"} · `}
                                                    {formatAppointmentTime(schedule.start)} – {formatAppointmentTime(schedule.end)} IST
                                                    {Number.isFinite(schedule.duration) && schedule.duration > 0 ? ` · ${schedule.duration} min schedule duration` : ""}
                                                    {schedule.mode ? ` · ${schedule.mode}` : ""}
                                                  </li>
                                                ))}
                                              </ul>
                                            ) : (
                                              <p>No schedule was returned for this active doctor.</p>
                                            )}
                                            <button type="button" className="hu-btn secondary" onClick={() => { setSelectedDoctor(doctor); openBooking(false); }}>
                                              Review booking details
                                            </button>
                                          </article>
                                        );
                                      }) : <p className="hu-meta">No active doctors are available in this department.</p>}
                                    </div>
                                  )}
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="hu-meta">No active departments are available.</p>
                      )}
                    </section>

                  </>
                )}
              </>
            )}
          </>
        ) : (
          <>
            <header className="hu-page-header">
              <button
                type="button"
                className="hu-page-header-back"
                aria-label="Back to Clinics & Providers"
                title="Back"
                onClick={() => navigate("/clinics")}
              >
                <ArrowLeft size={20} aria-hidden="true" />
              </button>
              <h1>Hospitals</h1>
              <button
                type="button"
                className="hu-appointments-button hu-page-header-appointments"
                title="My Appointments"
                aria-label="My Appointments"
                onClick={() => setShowAppointments(true)}
              >
                <CalendarDays size={20} aria-hidden="true" />
              </button>
            </header>

            <div className="hu-hero">
              <span className="hu-eyebrow"><ShieldCheck size={15} aria-hidden="true" /> Trusted Healthcare Network</span>
              <h1>Find the Right Hospital for Your Healthcare Needs</h1>
              <p>Discover trusted hospitals, explore departments, and connect with experienced doctors.</p>
              <div className="hu-search-wrap">
                <Search size={20} aria-hidden="true" />
                <input
                  type="search"
                  placeholder="Search hospitals, locations, departments..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  aria-label="Search hospitals"
                />
              </div>
            </div>

            <div className="hu-directory-filters" aria-label="Hospital filters">
              <div className="hu-select-wrap">
                <Filter size={16} aria-hidden="true" />
                <select
                  aria-label="Filter hospitals by type"
                  value={typeFilter}
                  onChange={(event) => setTypeFilter(event.target.value)}
                >
                  <option value="all">All hospital types</option>
                  {hospitalTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                </select>
                <ChevronDown size={15} aria-hidden="true" />
              </div>
              <div className="hu-select-wrap">
                <MapPin size={16} aria-hidden="true" />
                <select
                  aria-label="Filter hospitals by location"
                  value={locationFilter}
                  onChange={(event) => setLocationFilter(event.target.value)}
                >
                  <option value="all">All locations</option>
                  {hospitalLocations.map((location) => <option key={location} value={location}>{location}</option>)}
                </select>
                <ChevronDown size={15} aria-hidden="true" />
              </div>
            </div>

            <section className="hu-section" aria-labelledby="hu-popular-departments">
              <div className="hu-section-heading">
                <div>
                  <h2 className="hu-section-title" id="hu-popular-departments"><Activity size={20} /> Popular Departments</h2>
                  <p className="hu-meta">Based on active departments returned for approved hospitals.</p>
                </div>
                {departmentFilter && (
                  <button type="button" className="hu-btn secondary" onClick={() => setDepartmentFilter("")}>
                    Clear department filter
                  </button>
                )}
              </div>
              {loading || departmentCatalogLoading ? (
                <p className="hu-meta" role="status">Loading active departments…</p>
              ) : error ? (
                <p className="hu-error" role="alert">Department availability could not be determined because the hospital directory failed to load.</p>
              ) : departmentCatalogError ? (
                <div className="hu-error" role="alert">
                  <p>Unable to load department data: {departmentCatalogError}</p>
                  <button type="button" className="hu-btn secondary" onClick={() => void loadHospitals()}>
                    <RefreshCw size={15} /> Retry
                  </button>
                </div>
              ) : popularDepartments.length ? (
                <div className="hu-filter-chips">
                  {popularDepartments.map((department) => (
                    <button
                      type="button"
                      key={department.name}
                      className={`hu-filter-chip${departmentFilter === department.name ? " active" : ""}`}
                      aria-pressed={departmentFilter === department.name}
                      onClick={() => setDepartmentFilter((current) => current === department.name ? "" : department.name)}
                    >
                      {department.name}
                      <span className="hu-filter-chip-count">{department.hospitalCount}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="hu-meta">No active departments were returned for approved hospitals.</p>
              )}
            </section>

            <section className="hu-section" aria-labelledby="hu-nearby-hospitals">
              <div className="hu-section-heading">
                <div>
                  <h2 className="hu-section-title" id="hu-nearby-hospitals"><MapPin size={20} /> Nearby Hospitals</h2>
                  <p className="hu-meta">
                    {profileLocality
                      ? `Hospitals matching your saved ${userProfile?.city?.trim() ? "city" : "district"}: ${profileLocality}.`
                      : "Nearby results require a city or district in your saved profile."}
                  </p>
                </div>
              </div>
              {loading || patientProfileLoading ? (
                <p className="hu-meta" role="status">Loading approved hospitals and profile locality…</p>
              ) : error ? (
                <p className="hu-error" role="alert">Nearby hospitals could not be determined because the hospital directory failed to load.</p>
              ) : profileLocality && nearbyHospitals.length ? (
                <div className="hu-grid">
                  {nearbyHospitals.slice(0, 4).map((hospital) => (
                    <article className="hu-card" key={hospital.id}>
                      {hospital.photo_url
                        ? <img className="hu-card-image" src={hospital.photo_url} alt={hospital.name} loading="lazy" decoding="async" />
                        : <div className="hu-image-placeholder"><HospitalIcon size={42} /></div>}
                      <div className="hu-card-body">
                        <span className="hu-type">{hospital.type || "Hospital"}</span>
                        <h3>{hospital.name}</h3>
                        <p className="hu-meta"><MapPin size={15} />{[hospital.city, hospital.district, hospital.state].filter(Boolean).join(", ") || "Location not specified"}</p>
                        <button type="button" className="hu-btn secondary hu-full" onClick={() => navigate(`/clinics/hospitals/${hospital.id}`)}>
                          View Details <ChevronRight size={16} />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="hu-meta">
                  {profileLocality
                    ? "No approved hospital has a matching city or district. Exact locality matching is used; distance is not calculated."
                    : "No nearby claim is made because profile locality is not available."}
                </p>
              )}
            </section>

            <div className="hu-toolbar">
              <div>
                <h2>Explore Hospitals</h2>
                <span className="hu-count">
                  {loading ? "Loading approved hospitals..." : `${hospitals.length} approved hospitals • ${filteredHospitals.length} shown`}
                </span>
              </div>
              {!loading && !error && (
                <button type="button" className="hu-btn secondary" onClick={() => void loadHospitals()}>
                  <RefreshCw size={15} /> Refresh
                </button>
              )}
            </div>

            {loading ? (
              <div className="hu-skeleton-grid" aria-label="Loading hospitals">
                {[1, 2, 3, 4].map((item) => <div className="hu-skeleton-card" key={item} />)}
              </div>
            ) : error ? (
              <div className="hu-error">
                <p>{error}</p>
                <button type="button" className="hu-btn" onClick={() => void loadHospitals()}>
                  <RefreshCw size={15} /> Retry
                </button>
              </div>
            ) : filteredHospitals.length === 0 ? (
              <div className="hu-empty">
                <HospitalIcon size={46} />
                <h3>No hospitals found</h3>
                <p>{search ? "Try another name or location." : "No approved hospitals are available right now."}</p>
              </div>
            ) : (
              <div className="hu-grid">
                {filteredHospitals.map((hospital) => (
                  <article className="hu-card" key={hospital.id}>
                    {hospital.photo_url ? (
                      <img
                        className="hu-card-image"
                        src={hospital.photo_url}
                        alt={hospital.name}
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <div className="hu-image-placeholder"><HospitalIcon size={54} /></div>
                    )}
                    <div className="hu-card-body">
                      <span className="hu-type">{hospital.type || "Hospital"}</span>
                      <h3>{hospital.name}</h3>
                      <div className="hu-meta">
                        <MapPin size={16} />
                        <span>{[hospital.city, hospital.district, hospital.state].filter(Boolean).join(", ") || "Location not specified"}</span>
                      </div>
                      <div className="hu-meta hu-card-address">
                        <Building2 size={16} />
                        <span>{[hospital.address, hospital.locality, hospital.pin].filter(Boolean).join(", ") || "Address not available"}</span>
                      </div>
                      <div className="hu-tags">
                        {hospital.beds > 0 && <span className="hu-tag"><BedDouble size={14} /> {hospital.beds} Beds</span>}
                        {hospital.emergency24 === 1 && <span className="hu-tag"><Siren size={14} /> 24/7 Emergency</span>}
                        {hospital.emergency24 !== 1 && hospital.emergency === 1 && (
                          <span className="hu-tag warning"><Siren size={14} /> Emergency</span>
                        )}
                      </div>
                      <button
                        type="button"
                        className="hu-btn hu-full"
                        onClick={() => navigate(`/clinics/hospitals/${hospital.id}`)}
                      >
                        View Hospital Details <ChevronRight size={16} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
    </>
  );
}
