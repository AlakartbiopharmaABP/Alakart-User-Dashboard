import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FlaskConical } from 'lucide-react';
import medihubMobileClinicImage from "../assets/medihub-mobile-clinic.jpg";
import medihubTelemedicineImage from "../assets/medihub-telemedicine.jpg";
import clinicsServiceImage from "../assets/landing-service-clinics.webp";
import labsServiceImage from "../assets/landing-service-labs.webp";
import hospitalsServiceImage from "../assets/landing-service-hospitals.webp";
import pharmacyServiceImage from "../assets/shopping-hero.jpg";

import {
  ArrowLeft,
  Building2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  GraduationCap,
  BriefcaseBusiness,
  Banknote,
  MapPin,
  Hospital,
  Pill,
  Search,
  ShieldCheck,
  Stethoscope,
  Truck,
  UserRound,
  Video,
} from "lucide-react";
import Navbar from "../components/Navbar";
import MobileClinicsExperience, {
  MobileCampAppointments,
} from "../components/MobileClinicsExperience";
import AgoraDoctorCallModal from "../components/telemedicine/AgoraDoctorCallModal";
// import {
//   createPatientAppointment,
//   createAppointmentPaymentOrder,
//   verifyAppointmentPayment,
//   getClinicDoctors,
//   getMyAppointments,
//   type ClinicDoctor,
//   type DoctorAvailabilitySlot,
//   type PracticeType,
//   type PatientAppointment,
// } from "../services/clinicService";

import {
  createPatientAppointment,
  verifyAppointmentPayment,
  getClinicDoctors,
  getMyAppointments,
  type ClinicDoctor,
  type AppointmentPaymentOrder,
  type DoctorAvailabilitySlot,
  type PracticeType,
  type PatientAppointment,
} from "../services/clinicService";
import { useAuth } from "../context/AuthContext";
import { preloadHeroImage } from "../lib/preloadHeroImage";
import {
  getCachedPromotionalBannerUrl,
  getPromotionalBanners,
  getUserProfile,
} from "../services/homeService";
import type { UserProfile } from "../types/home";

type View =
  | "hub"
  | "mobile"
  | "clinics"
  | "telemedicine"
  | "book"
  | "confirmation"
  | "labs"
  | "doctor"
  | "appointments"
  | "appointment-details";

type SystemFilter = "All" | "AYUSH" | "Modern Medicine";
type PracticeMode = Exclude<PracticeType, "both">;
type ClinicAppointmentTab = "upcoming" | "completed" | "cancelled" | "other";
type SelectedDoctor = ClinicDoctor & { activePracticeType: PracticeMode };
type ConfirmedClinicBooking = {
  appointmentId: string;
  amountPaid: number;
  doctor: SelectedDoctor;
  date: string;
  startTime: string;
  endTime: string;
};
type TelemedicineBookingStep = 1 | 2 | 3 | 4 | 5 | 6;

const FILTERS: SystemFilter[] = [
  "All",
  "AYUSH",
  "Modern Medicine",
];

const CLINIC_FILTERS = ["All Systems", "AYUSH", "Modern Medicine"] as const;

const MEDIHUB_HERO_BANNER =
  "banner_1797326347687_Connected_Healthcare_Services_Banner.png";

function formatFee(fee: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(fee);
}

function getISTDateKey() {
  const dateParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    dateParts.find((item) => item.type === type)?.value ?? "";

  return `${part("year")}-${part("month")}-${part("day")}`;
}

function getUpcomingSlotsInIST(slots: DoctorAvailabilitySlot[]) {
  const dateParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    dateParts.find((item) => item.type === type)?.value ?? "";
  const todayKey = `${part("year")}-${part("month")}-${part("day")}`;
  const currentMinute = Number(part("hour")) * 60 + Number(part("minute"));

  return slots.filter((slot) => {
    if (slot.slot_date > todayKey) return true;
    if (slot.slot_date < todayKey) return false;
    const [hours, minutes] = slot.start_time.split(":").map(Number);
    return Number.isFinite(hours) && Number.isFinite(minutes) &&
      hours * 60 + minutes > currentMinute;
  });
}

function getISTDateOptions(slots: DoctorAvailabilitySlot[]) {
  const todayKey = getISTDateKey();
  const today = new Date(`${todayKey}T12:00:00Z`);
  const dateKeys = [...new Set(slots.map((slot) => slot.slot_date))]
    .filter((key) => key >= todayKey && !Number.isNaN(Date.parse(`${key}T12:00:00Z`)))
    .sort();

  return dateKeys.map((key) => {
    const date = new Date(`${key}T12:00:00Z`);
    const offset = Math.round((date.getTime() - today.getTime()) / 86_400_000);

    return {
      label: offset === 0 ? "Today" : offset === 1 ? "Tomorrow" : date.toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" }),
      weekday: date.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" }),
      dateText: date.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }),
      key,
    };
  });
}

function formatSlotTime(time: string) {
  return formatClinicSlotTime(time);
}

function formatClinicSlotTime(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return time;
  const hour12 = hours % 12 || 12;
  return `${hour12}:${String(minutes).padStart(2, "0")} ${hours >= 12 ? "PM" : "AM"}`;
}

function slotDurationMinutes(startTime: string, endTime: string) {
  const toMinutes = (time: string) => {
    const [hours, minutes] = time.split(":").map(Number);
    if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
    return hours * 60 + minutes;
  };
  const start = toMinutes(startTime);
  const end = toMinutes(endTime);

  return start !== null && end !== null && end > start ? end - start : null;
}

function doctorName(doctor: ClinicDoctor) {
  return doctor.name?.trim() || "Not available";
}

function doctorSpecialty(doctor: ClinicDoctor) {
  return doctor.primarySpecialty || "Not available";
}

function medicalSystemLabel(medicalSystem: string) {
  if (medicalSystem === "modern_medicine") return "Modern Medicine";
  if (medicalSystem === "ayush") return "AYUSH";
  return medicalSystem || "Not available";
}

function practiceTypeLabel(practiceType: PracticeType | string) {
  if (["clinic", "in_person", "in-person", "offline"].includes(practiceType)) return "In-Person Clinic";
  if (["telemedicine", "online"].includes(practiceType)) return "Telemedicine";
  return "Clinic & Telemedicine";
}

function appointmentDateLabel(dateKey: string) {
  return new Date(`${dateKey}T12:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

function appointmentDateTimeIST(dateKey: string, time: string) {
  const normalizedTime = time.length === 5 ? `${time}:00` : time;
  return `${dateKey}T${normalizedTime}+05:30`;
}

function appointmentDurationMinutes(appointment: PatientAppointment) {
  const start = new Date(
    appointmentDateTimeIST(appointment.appointmentDate, appointment.startTime),
  ).getTime();
  const end = new Date(
    appointmentDateTimeIST(appointment.appointmentDate, appointment.endTime),
  ).getTime();

  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return null;
  }

  return Math.round((end - start) / 60_000);
}

function normalizedAppointmentStatus(status: string) {
  return status.trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function isCancelledAppointment(appointment: PatientAppointment) {
  return ["cancelled", "canceled"].includes(
    normalizedAppointmentStatus(appointment.status),
  );
}

function isCompletedAppointment(appointment: PatientAppointment) {
  return normalizedAppointmentStatus(appointment.status) === "completed";
}

function canJoinAppointment(appointment: PatientAppointment) {
  const appointmentType = appointment.appointmentType.trim().toLowerCase();
  const status = normalizedAppointmentStatus(appointment.status);

  return (
    ["telemedicine", "online"].includes(appointmentType) &&
    ["approved", "confirmed", "scheduled"].includes(status) &&
    appointment.paymentStatus.trim().toLowerCase() === "paid"
  );
}

function isUpcomingAppointment(appointment: PatientAppointment) {
  const appointmentStart = new Date(
    appointmentDateTimeIST(appointment.appointmentDate, appointment.startTime),
  );
  return !Number.isNaN(appointmentStart.getTime()) &&
    appointmentStart.getTime() >= Date.now();
}

function supportsPracticeType(doctor: ClinicDoctor, practiceType: PracticeMode) {
  return !doctor.practiceTypes?.length ||
    doctor.practiceTypes.includes(practiceType) ||
    doctor.practiceTypes.includes("both");
}

function slotSupportsPracticeMode(
  slot: DoctorAvailabilitySlot,
  practiceType: PracticeMode,
) {
  return practiceType === "telemedicine"
    ? slot.practice_type === "telemedicine" || slot.practice_type === "both"
    : slot.practice_type === "clinic";
}

function matchesSystem(doctor: ClinicDoctor, filter: SystemFilter) {
  if (filter === "All") return true;
  if (filter === "AYUSH") return doctor.medicalSystem === "ayush";
  return doctor.medicalSystem === "modern_medicine";
}

function doctorQualifications(doctor: ClinicDoctor) {
  return [doctor.primaryDegree, doctor.pgQualification, doctor.additionalQualifications]
    .filter((qualification): qualification is string => Boolean(qualification?.trim()))
    .join(" • ") || "Not available";
}

function verificationLabel(status: string | null) {
  if (status === "approved") return "Verified";
  if (status === "pending") return "Verification pending";
  if (status === "rejected") return "Verification rejected";
  return "Not available";
}

function razorpayFailureMessage(response: unknown) {
  if (
    typeof response === "object" &&
    response !== null &&
    "error" in response
  ) {
    const error = response.error;
    if (
      typeof error === "object" &&
      error !== null &&
      "description" in error &&
      typeof error.description === "string"
    ) {
      return error.description;
    }
  }

  return "Payment failed. Please try again.";
}

export default function Clinics() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [view, setView] = useState<View>("hub");
  const [appointmentOrigin, setAppointmentOrigin] = useState<"clinics" | "telemedicine" | "mobile">("clinics");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<SystemFilter>("All");
  const [selectedTelemedicineSpecialty, setSelectedTelemedicineSpecialty] = useState("");
  const [clinicFilter, setClinicFilter] = useState<(typeof CLINIC_FILTERS)[number]>("All Systems");
  const [clinicLocationSearch, setClinicLocationSearch] = useState("");
  const [selectedClinicSpecialty, setSelectedClinicSpecialty] = useState("");
  const [doctors, setDoctors] = useState<ClinicDoctor[]>([]);
  const [isLoadingDoctors, setIsLoadingDoctors] = useState(true);
  const [doctorLoadError, setDoctorLoadError] = useState("");
  const [reloadDoctorsKey, setReloadDoctorsKey] = useState(0);
  const [selectedDoctor, setSelectedDoctor] = useState<SelectedDoctor | null>(null);
  const [selectedDateKey, setSelectedDateKey] = useState("");
  const [selectedSlot, setSelectedSlot] = useState("");
  const [clinicBookingStep, setClinicBookingStep] = useState<1 | 2 | 3 | 4>(1);
  const [telemedicineBookingStep, setTelemedicineBookingStep] = useState<TelemedicineBookingStep>(1);
  const [patientProfile, setPatientProfile] = useState<UserProfile | null>(null);
  const [isLoadingPatientProfile, setIsLoadingPatientProfile] = useState(false);
  const [patientProfileError, setPatientProfileError] = useState("");
  const [pendingPaymentOrder, setPendingPaymentOrder] = useState<AppointmentPaymentOrder | null>(null);
  const [confirmedClinicBooking, setConfirmedClinicBooking] = useState<ConfirmedClinicBooking | null>(null);
  const [confirmedTelemedicineBooking, setConfirmedTelemedicineBooking] = useState<ConfirmedClinicBooking | null>(null);
  const [appointments, setAppointments] = useState<PatientAppointment[]>([]);
  const [selectedClinicAppointmentTab, setSelectedClinicAppointmentTab] =
    useState<ClinicAppointmentTab>("upcoming");
  const [selectedTelemedicineAppointmentTab, setSelectedTelemedicineAppointmentTab] =
    useState<ClinicAppointmentTab>("upcoming");
  const [selectedAppointment, setSelectedAppointment] =
    useState<PatientAppointment | null>(null);
  const [appointmentsLoading, setAppointmentsLoading] = useState(false);
  const [appointmentsError, setAppointmentsError] = useState("");
  const [appointmentsReloadKey, setAppointmentsReloadKey] = useState(0);
  const [bookingMessage, setBookingMessage] = useState("");
  const [bookingError, setBookingError] = useState("");
  const [bookingLoading, setBookingLoading] = useState(false);
  const telemedicineBookingAttempt = useRef(false);
  const [medihubBannerUrl, setMedihubBannerUrl] = useState<string | null>(() =>
    getCachedPromotionalBannerUrl(MEDIHUB_HERO_BANNER),
  );
  const [medihubBannerStatus, setMedihubBannerStatus] = useState<
    "loading" | "ready" | "error"
  >("loading");
  if (medihubBannerUrl) preloadHeroImage(medihubBannerUrl);
  const [isCallOpen, setIsCallOpen] = useState(false);
  const [selectedCallAppointment, setSelectedCallAppointment] =
    useState<{
      id: string;
      doctorName: string;
      appointmentStart: string;
      appointmentEnd: string;
    } | null>(null);


  useEffect(() => {
    let isCurrent = true;

    getClinicDoctors()
      .then((data) => {
        if (isCurrent) setDoctors(data);
      })
      .catch((error: unknown) => {
        if (!isCurrent) return;
        setDoctorLoadError(error instanceof Error ? error.message : "Unable to load doctors.");
      })
      .finally(() => {
        if (isCurrent) setIsLoadingDoctors(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [reloadDoctorsKey]);

  useEffect(() => {
    let isCurrent = true;

    async function loadMedihubBanner() {
      try {
        const banners = await getPromotionalBanners();
        const banner = banners.find(
          (item) => item.title === MEDIHUB_HERO_BANNER,
        );

        if (!banner) {
          console.warn(
            `MediHub hero banner was not found in Supabase Storage: ${MEDIHUB_HERO_BANNER}`,
          );
          if (isCurrent) setMedihubBannerStatus("error");
          return;
        }

        if (isCurrent) {
          preloadHeroImage(banner.image_url);
          setMedihubBannerUrl(banner.image_url);
        }
      } catch (error) {
        console.error("MediHub hero banner loading error:", error);
        if (isCurrent) setMedihubBannerStatus("error");
      }
    }

    void loadMedihubBanner();

    return () => {
      isCurrent = false;
    };
  }, []);

  useEffect(() => {
    if (view !== "appointments" || appointmentOrigin === "mobile") return;

    let isCurrent = true;
    setAppointmentsLoading(true);
    setAppointmentsError("");

    getMyAppointments()
      .then((data) => {
        if (isCurrent) setAppointments(data);
      })
      .catch((error: unknown) => {
        if (!isCurrent) return;
        setAppointmentsError(
          error instanceof Error ? error.message : "Unable to load appointments."
        );
      })
      .finally(() => {
        if (isCurrent) setAppointmentsLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [view, appointmentOrigin, appointmentsReloadKey]);

  useEffect(() => {
    if (view !== "book" || !selectedDoctor || !user?.id) {
      setIsLoadingPatientProfile(false);
      return;
    }

    let isCurrent = true;
    setIsLoadingPatientProfile(true);
    setPatientProfileError("");

    getUserProfile(user.id)
      .then((profile) => {
        if (isCurrent) setPatientProfile(profile);
      })
      .catch((error: unknown) => {
        if (!isCurrent) return;
        setPatientProfileError(
          error instanceof Error ? error.message : "Unable to load your profile details.",
        );
      })
      .finally(() => {
        if (isCurrent) setIsLoadingPatientProfile(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [view, selectedDoctor?.id, user?.id]);

  const services = [
    {
      title: "Mobile Clinics",
      description: "Find nearby Van Camps and book an appointment",
      image: medihubMobileClinicImage,
      imageAlt: "Mobile COVID-19 testing clinic van at an outdoor testing site",
      className: "mobile",
      view: "mobile" as const,
      icon: Truck,
    },
    {
      title: "Clinics",
      description: "Consult doctors for in-person physical clinic visits",
      image: clinicsServiceImage,
      imageAlt: "Doctor consulting with a patient in a clinic",
      className: "clinic",
      view: "clinics" as const,
      icon: Building2,
    },
    {
      title: "Telemedicine",
      description: "Connect with doctors remotely via video & audio call",
      image: medihubTelemedicineImage,
      imageAlt: "Doctor on a tablet during a video consultation",
      className: "telemedicine",
      view: "telemedicine" as const,
      icon: Video,
    },
    {
      title: "Diagnostic Labs",
      description: "Find verified laboratories and book diagnostic tests",
      image: labsServiceImage,
      imageAlt: "Laboratory professional examining medical sample tubes",
      className: "labs",
      view: "labs" as const,
      icon: FlaskConical,
    },
    {
      title: "Hospitals",
      description: "Find verified hospitals, departments and doctors",
      image: hospitalsServiceImage,
      imageAlt: "Patient receiving care in a hospital room",
      className: "hospital",
      view: "hospitals" as const,
      icon: Hospital,
    },
    {
      title: "Pharmacy",
      description: "Find nearby pharmacies and order medicines with doorstep delivery.",
      image: pharmacyServiceImage,
      imageAlt: "Pharmacist reviewing medicine products in a pharmacy",
      className: "pharmacy",
      view: "pharmacy" as const,
      icon: Pill,
    },
  ];

  const searchTerm = search.trim().toLowerCase();
  const clinicLocationTerm = clinicLocationSearch.trim().toLowerCase();
  const telemedicineDoctors = doctors.filter((doctor) =>
    supportsPracticeType(doctor, "telemedicine"),
  );
  const telemedicineAvailabilityLoadError = telemedicineDoctors.some(
    (doctor) => Boolean(doctor.availabilityLoadError),
  );
  const telemedicineSystemDoctors = telemedicineDoctors.filter((doctor) =>
    matchesSystem(doctor, filter),
  );
  const telemedicineSpecialties = [...new Set(
    telemedicineSystemDoctors
      .map((doctor) => doctor.primarySpecialty?.trim())
      .filter((specialty): specialty is string => Boolean(specialty)),
  )].sort((a, b) => a.localeCompare(b));
  const filteredDoctors = telemedicineDoctors.filter((doctor) => {
    const matchesFilter = matchesSystem(doctor, filter);
    const matchesSearch =
      !searchTerm ||
      [doctor.name, doctor.primarySpecialty, doctor.medicalSystem, doctor.city, doctor.state]
        .join(" ")
        .toLowerCase()
        .includes(searchTerm);
    const matchesSpecialty =
      !selectedTelemedicineSpecialty ||
      doctor.primarySpecialty?.trim().toLowerCase() === selectedTelemedicineSpecialty.toLowerCase();

    return matchesFilter && matchesSearch && matchesSpecialty;
  });

  const clinicSystemDoctors = doctors.filter((doctor) => {
    const matchesSystem =
      clinicFilter === "All Systems" ||
      (clinicFilter === "AYUSH"
        ? doctor.medicalSystem === "ayush"
        : doctor.medicalSystem === "modern_medicine");
    return supportsPracticeType(doctor, "clinic") && matchesSystem;
  });
  const clinicSpecialties = [...new Set(
    clinicSystemDoctors
      .map((doctor) => doctor.primarySpecialty?.trim())
      .filter((specialty): specialty is string => Boolean(specialty)),
  )].sort((a, b) => a.localeCompare(b));

  const filteredClinicDoctors = doctors.filter((doctor) => {
    const matchesFilter =
      clinicFilter === "All Systems" ||
      (clinicFilter === "AYUSH"
        ? doctor.medicalSystem === "ayush"
        : doctor.medicalSystem === "modern_medicine");
    const matchesSearch =
      !searchTerm ||
      [doctor.name, doctor.primarySpecialty, doctor.medicalSystem, doctor.city, doctor.state]
        .join(" ")
        .toLowerCase()
        .includes(searchTerm);
    const matchesLocation =
      !clinicLocationTerm ||
      [doctor.city, doctor.state].join(" ").toLowerCase().includes(clinicLocationTerm);
    const matchesSpecialty =
      !selectedClinicSpecialty ||
      doctor.primarySpecialty?.trim().toLowerCase() === selectedClinicSpecialty.toLowerCase();

    return supportsPracticeType(doctor, "clinic") &&
      matchesFilter &&
      matchesSearch &&
      matchesLocation &&
      matchesSpecialty;
  });

  const bookingSlots = selectedDoctor
    ? selectedDoctor.availability.filter((slot) =>
        slotSupportsPracticeMode(slot, selectedDoctor.activePracticeType),
      )
    : [];
  const upcomingPracticeSlots = getUpcomingSlotsInIST(bookingSlots);
  const dateOptions = getISTDateOptions(upcomingPracticeSlots);
  const selectedDate = dateOptions.find((option) => option.key === selectedDateKey);
  const availableSlots = upcomingPracticeSlots.filter((slot) => slot.slot_date === selectedDateKey);
  const selectedAvailability = availableSlots.find((slot) => slot.id === selectedSlot);
  const canConfirm = Boolean(selectedDoctor && selectedDate && selectedAvailability);
  const upcomingAppointments = appointments
    .filter((appointment) =>
      !isCancelledAppointment(appointment) &&
      !isCompletedAppointment(appointment) &&
      isUpcomingAppointment(appointment),
    )
    .sort((a, b) => `${a.appointmentDate}T${a.startTime}`.localeCompare(`${b.appointmentDate}T${b.startTime}`));
  const completedAppointments = appointments
    .filter(isCompletedAppointment)
    .sort((a, b) => `${b.appointmentDate}T${b.startTime}`.localeCompare(`${a.appointmentDate}T${a.startTime}`));
  const cancelledAppointments = appointments
    .filter(isCancelledAppointment)
    .sort((a, b) => `${b.appointmentDate}T${b.startTime}`.localeCompare(`${a.appointmentDate}T${a.startTime}`));
  const otherAppointments = appointments
    .filter((appointment) =>
      !isCancelledAppointment(appointment) &&
      !isCompletedAppointment(appointment) &&
      !isUpcomingAppointment(appointment),
    )
    .sort((a, b) => `${b.appointmentDate}T${b.startTime}`.localeCompare(`${a.appointmentDate}T${a.startTime}`));
  const clinicAppointmentTabs = [
    {
      id: "upcoming",
      label: "Upcoming",
      appointments: upcomingAppointments,
      emptyMessage: "You have no upcoming appointments.",
    },
    {
      id: "completed",
      label: "Completed",
      appointments: completedAppointments,
      emptyMessage: "You have no completed appointments.",
    },
    {
      id: "cancelled",
      label: "Cancelled",
      appointments: cancelledAppointments,
      emptyMessage: "You have no cancelled appointments.",
    },
    {
      id: "other",
      label: "Other",
      appointments: otherAppointments,
      emptyMessage: "There are no other appointments to show.",
    },
  ] as const;
  const activeClinicAppointmentTab = clinicAppointmentTabs.find(
    (tab) => tab.id === selectedClinicAppointmentTab,
  ) ?? clinicAppointmentTabs[0];
  const telemedicineAppointments = appointments.filter((appointment) =>
    ["telemedicine", "online"].includes(appointment.appointmentType.toLowerCase()),
  );
  const upcomingTelemedicineAppointments = telemedicineAppointments
    .filter((appointment) =>
      !isCancelledAppointment(appointment) &&
      !isCompletedAppointment(appointment) &&
      isUpcomingAppointment(appointment),
    )
    .sort((a, b) => `${a.appointmentDate}T${a.startTime}`.localeCompare(`${b.appointmentDate}T${b.startTime}`));
  const completedTelemedicineAppointments = telemedicineAppointments
    .filter(isCompletedAppointment)
    .sort((a, b) => `${b.appointmentDate}T${b.startTime}`.localeCompare(`${a.appointmentDate}T${a.startTime}`));
  const cancelledTelemedicineAppointments = telemedicineAppointments
    .filter(isCancelledAppointment)
    .sort((a, b) => `${b.appointmentDate}T${b.startTime}`.localeCompare(`${a.appointmentDate}T${a.startTime}`));
  const otherTelemedicineAppointments = telemedicineAppointments
    .filter((appointment) =>
      !isCancelledAppointment(appointment) &&
      !isCompletedAppointment(appointment) &&
      !isUpcomingAppointment(appointment),
    )
    .sort((a, b) => `${b.appointmentDate}T${b.startTime}`.localeCompare(`${a.appointmentDate}T${a.startTime}`));
  const telemedicineAppointmentTabs = [
    {
      id: "upcoming",
      label: "Upcoming",
      appointments: upcomingTelemedicineAppointments,
      emptyMessage: "You have no upcoming telemedicine appointments.",
    },
    {
      id: "completed",
      label: "Completed",
      appointments: completedTelemedicineAppointments,
      emptyMessage: "You have no completed telemedicine appointments.",
    },
    {
      id: "cancelled",
      label: "Cancelled",
      appointments: cancelledTelemedicineAppointments,
      emptyMessage: "You have no cancelled telemedicine appointments.",
    },
    {
      id: "other",
      label: "Other statuses",
      appointments: otherTelemedicineAppointments,
      emptyMessage: "There are no other telemedicine appointments to show.",
    },
  ] as const;
  const activeTelemedicineAppointmentTab = telemedicineAppointmentTabs.find(
    (tab) => tab.id === selectedTelemedicineAppointmentTab,
  ) ?? telemedicineAppointmentTabs[0];

  const directoryStatus = isLoadingDoctors ? (
    <div className="clinics-empty" role="status">
      <Clock3 size={32} />
      <h3>Loading doctors</h3>
      <p>Fetching available provider information.</p>
    </div>
  ) : doctorLoadError ? (
    <div className="clinics-empty" role="alert">
      <Stethoscope size={32} />
      <h3>Could not load doctors</h3>
      <p>{doctorLoadError}</p>
      <button
        className="clinics-primary"
        type="button"
        onClick={() => {
          setDoctorLoadError("");
          setIsLoadingDoctors(true);
          setReloadDoctorsKey((key) => key + 1);
        }}
      >
        Try again
      </button>
    </div>
  ) : null;

  function openHub() {
    setView("hub");
    setSearch("");
    setFilter("All");
    setSelectedTelemedicineSpecialty("");
    setClinicLocationSearch("");
    setSelectedClinicSpecialty("");
    setSelectedDoctor(null);
    setSelectedDateKey("");
    setSelectedSlot("");
    setBookingMessage("");
    setBookingError("");
    setPendingPaymentOrder(null);
    setConfirmedClinicBooking(null);
    setConfirmedTelemedicineBooking(null);
  }

  function openDoctorProfile(doctor: ClinicDoctor, practiceType: PracticeMode) {
    setSelectedDoctor({ ...doctor, activePracticeType: practiceType });
    setView("doctor");
  }

  function openBooking(doctor: ClinicDoctor, practiceType: PracticeMode) {
    const selected = { ...doctor, activePracticeType: practiceType };
    const availableSlots = selected.availability.filter((slot) =>
      slotSupportsPracticeMode(slot, practiceType),
    );
    const futureSlots = getUpcomingSlotsInIST(availableSlots);
    const firstDate = getISTDateOptions(futureSlots)[0]?.key ?? "";

    setSelectedDoctor(selected);
    setSelectedDateKey(firstDate);
    setSelectedSlot("");
    setClinicBookingStep(1);
    setTelemedicineBookingStep(1);
    setPendingPaymentOrder(null);
    setConfirmedClinicBooking(null);
    setConfirmedTelemedicineBooking(null);
    setPatientProfile(null);
    setPatientProfileError("");
    setBookingMessage("");
    setBookingError("");
    setView("book");
  }


  // async function confirmBooking() {
  //   if (
  //     !selectedDoctor ||
  //     !selectedDate ||
  //     !selectedAvailability ||
  //     selectedAvailability.practice_type !== selectedDoctor.activePracticeType
  //   ) {
  //     setBookingError(
  //       "Select a doctor, date, and available time slot before confirming.",
  //     );
  //     return;
  //   }

  //   if (
  //     !Number.isFinite(selectedDoctor.consultationFee) ||
  //     selectedDoctor.consultationFee <= 0
  //   ) {
  //     setBookingError("Invalid consultation fee.");
  //     return;
  //   }

  //   setBookingLoading(true);
  //   setBookingError("");
  //   setBookingMessage("");

  //   try {
  //     // 1. Create appointment using existing RPC
  //     const bookingResult = await createPatientAppointment({
  //       doctorId: selectedDoctor.id,
  //       availabilityId: selectedAvailability.id,
  //       appointmentDate: selectedDate.key,
  //       startTime: selectedAvailability.start_time,
  //       endTime: selectedAvailability.end_time,
  //       appointmentType: selectedDoctor.activePracticeType,
  //       consultationFee: selectedDoctor.consultationFee,
  //     });

  //     // 2. Create Razorpay order using existing Edge Function
  //     const paymentOrder = await createAppointmentPaymentOrder(
  //       bookingResult.appointmentId,
  //     );

  //     // 3. Check Razorpay Checkout script
  //     const RazorpayCheckout = (
  //       window as Window & {
  //         Razorpay?: new (options: Record<string, unknown>) => {
  //           open: () => void;
  //         };
  //       }
  //     ).Razorpay;

  //     if (!RazorpayCheckout) {
  //       throw new Error(
  //         "Razorpay Checkout did not load. Please refresh the page and try again.",
  //       );
  //     }

  //     // 4. Open Razorpay checkout popup
  //     const checkout = new RazorpayCheckout({
  //       key: paymentOrder.key_id,
  //       amount: paymentOrder.amount,
  //       currency: paymentOrder.currency,
  //       name: "Telemedicine Appointment",
  //       description: `Consultation with ${paymentOrder.doctor_name || "Doctor"}`,
  //       order_id: paymentOrder.razorpay_order_id,

  //       handler: async (response: {
  //         razorpay_order_id: string;
  //         razorpay_payment_id: string;
  //         razorpay_signature: string;
  //       }) => {
  //         try {
  //           setBookingError("");
  //           setBookingMessage("Payment received. Verifying payment...");

  //           // 5. Verify payment through existing Edge Function
  //           await verifyAppointmentPayment({
  //             appointmentId: paymentOrder.appointment_id,
  //             razorpay_order_id: response.razorpay_order_id,
  //             razorpay_payment_id: response.razorpay_payment_id,
  //             razorpay_signature: response.razorpay_signature,
  //           });

  //           // 6. Refresh appointments after successful verification
  //           setBookingMessage("Payment verified successfully.");
  //           setAppointmentOrigin(
  //             selectedDoctor.activePracticeType === "clinic"
  //               ? "clinics"
  //               : "telemedicine",
  //           );

  //           setDoctors((current) =>
  //             current.map((doctor) =>
  //               doctor.id === selectedDoctor.id
  //                 ? {
  //                     ...doctor,
  //                     availability: doctor.availability.filter(
  //                       (slot) => slot.id !== selectedAvailability.id,
  //                     ),
  //                   }
  //                 : doctor,
  //             ),
  //           );

  //           setView("appointments");
  //         } catch (error) {
  //           setBookingError(
  //             error instanceof Error
  //               ? error.message
  //               : "Payment verification failed. Contact support before paying again.",
  //           );
  //         } finally {
  //           setBookingLoading(false);
  //         }
  //       },

  //       modal: {
  //         ondismiss: () => {
  //           setBookingMessage("");
  //           setBookingError(
  //             "Payment was not completed. Check your appointments before trying again.",
  //           );
  //           setBookingLoading(false);
  //         },
  //       },
  //     });

  //     checkout.open();
  //   } catch (error) {
  //     setBookingError(
  //       error instanceof Error
  //         ? error.message
  //         : "Unable to start payment. Please try again.",
  //     );
  //     setBookingLoading(false);
  //   }
  // }

  async function confirmBooking() {
    if (
      !selectedDoctor ||
      !selectedDate ||
      !selectedAvailability ||
      !slotSupportsPracticeMode(
        selectedAvailability,
        selectedDoctor.activePracticeType,
      )
    ) {
      setBookingError(
        "Select a doctor, date, and available time slot before confirming.",
      );
      return;
    }

    if (
      !Number.isFinite(selectedDoctor.consultationFee) ||
      selectedDoctor.consultationFee <= 0
    ) {
      setBookingError("Invalid consultation fee.");
      return;
    }

    const isTelemedicineBooking =
      selectedDoctor.activePracticeType === "telemedicine";
    if (
      isTelemedicineBooking &&
      telemedicineBookingAttempt.current
    ) {
      return;
    }
    if (isTelemedicineBooking) {
      telemedicineBookingAttempt.current = true;
    }

    setBookingLoading(true);
    setBookingError("");
    setBookingMessage("");

    try {
      // 1. Create appointment and Razorpay order
      // const bookingResult = await createPatientAppointment({
      //   doctorId: selectedDoctor.id,
      //   availabilityId: selectedAvailability.id,
      //   appointmentDate: selectedDate.key,
      //   startTime: selectedAvailability.start_time,
      //   endTime: selectedAvailability.end_time,
      //   appointmentType: selectedDoctor.activePracticeType,
      // });

      const bookingInput = {
        doctorId: selectedDoctor.id,
        availabilityId: selectedAvailability.id,
        appointmentDate: selectedDate.key,
        startTime: selectedAvailability.start_time,
        endTime: selectedAvailability.end_time,
        appointmentType: selectedDoctor.activePracticeType,
      };

      if (isTelemedicineBooking && !pendingPaymentOrder) {
        const refreshedDoctors = await getClinicDoctors();
        setDoctors(refreshedDoctors);

        const refreshedDoctor = refreshedDoctors.find(
          (doctor) => doctor.id === selectedDoctor.id,
        );
        if (refreshedDoctor?.availabilityLoadError) {
          throw new Error(
            "Unable to load appointment availability. Please try again.",
          );
        }
        const refreshedSlot = refreshedDoctor?.availability.find(
          (slot) =>
            slot.id === selectedAvailability.id &&
            slotSupportsPracticeMode(slot, "telemedicine"),
        );
        const slotIsStillAvailable =
          refreshedSlot?.slot_date === selectedDate.key &&
          refreshedSlot.start_time === selectedAvailability.start_time &&
          refreshedSlot.end_time === selectedAvailability.end_time &&
          getUpcomingSlotsInIST(refreshedSlot ? [refreshedSlot] : []).length > 0;

        if (!slotIsStillAvailable) {
          throw new Error(
            "That time slot is no longer available. Please select another slot.",
          );
        }
      }

      const bookingResult = pendingPaymentOrder ?? await createPatientAppointment(bookingInput);
      if (!pendingPaymentOrder) setPendingPaymentOrder(bookingResult);

      // 2. Check Razorpay Checkout
      const RazorpayCheckout = (
        window as Window & {
          Razorpay?: new (options: Record<string, unknown>) => {
            open: () => void;
            on: (
              event: string,
              callback: (response: unknown) => void,
            ) => void;
          };
        }
      ).Razorpay;

      if (!RazorpayCheckout) {
        throw new Error(
          "Razorpay Checkout did not load. Please refresh the page and try again.",
        );
      }

      // 3. Open Razorpay checkout
      let verificationStarted = false;
      let paymentFailureHandled = false;
      const checkout = new RazorpayCheckout({
        key: bookingResult.key_id,
        amount: bookingResult.amount,
        currency: bookingResult.currency,
        order_id: bookingResult.razorpay_order_id,

        name:
          selectedDoctor.activePracticeType === "clinic"
            ? "Clinic Appointment"
            : "Telemedicine Appointment",

        description: `Consultation with ${bookingResult.doctor_name || doctorName(selectedDoctor)
          }`,

        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          if (verificationStarted || paymentFailureHandled) return;
          verificationStarted = true;

          try {
            setBookingError("");
            setBookingMessage("Payment received. Verifying payment...");

            // 4. Verify payment on backend
            await verifyAppointmentPayment({
              appointmentId: bookingResult.appointment_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });

            // 5. Update appointment origin
            setAppointmentOrigin(
              selectedDoctor.activePracticeType === "clinic"
                ? "clinics"
                : "telemedicine",
            );

            // 6. Remove selected slot from local doctor list
            setDoctors((current) =>
              current.map((doctor) =>
                doctor.id === selectedDoctor.id
                  ? {
                    ...doctor,
                    availability: doctor.availability.filter(
                      (slot) => slot.id !== selectedAvailability.id,
                    ),
                  }
                  : doctor,
              ),
            );

            setAppointmentsReloadKey((key) => key + 1);
            setPendingPaymentOrder(null);
            if (selectedDoctor.activePracticeType === "clinic") {
              setConfirmedClinicBooking({
                appointmentId: bookingResult.appointment_id,
                amountPaid: bookingResult.amount_rupees,
                doctor: selectedDoctor,
                date: selectedDate.key,
                startTime: selectedAvailability.start_time,
                endTime: selectedAvailability.end_time,
              });
              setBookingMessage("");
              setView("confirmation");
            } else {
              setConfirmedTelemedicineBooking({
                appointmentId: bookingResult.appointment_id,
                amountPaid: bookingResult.amount_rupees,
                doctor: selectedDoctor,
                date: selectedDate.key,
                startTime: selectedAvailability.start_time,
                endTime: selectedAvailability.end_time,
              });
              setBookingMessage("");
              setView("confirmation");
            }
          } catch (error) {
            setBookingMessage("");
            setBookingError(
              error instanceof Error
                ? error.message
                : "Payment verification failed. Please contact support before paying again.",
            );
          } finally {
            if (isTelemedicineBooking) {
              telemedicineBookingAttempt.current = false;
            }
            setBookingLoading(false);
          }
        },

        modal: {
          ondismiss: () => {
            if (verificationStarted || paymentFailureHandled) return;

            setBookingMessage("");
            setBookingError(
              "Payment was not completed. Retry payment to continue with this appointment.",
            );
            if (isTelemedicineBooking) {
              telemedicineBookingAttempt.current = false;
            }
            setBookingLoading(false);
          },
        },
      });

      checkout.on("payment.failed", (response) => {
        if (verificationStarted || paymentFailureHandled) return;
        paymentFailureHandled = true;
        setBookingMessage("");
        setBookingError(razorpayFailureMessage(response));
        if (isTelemedicineBooking) {
          telemedicineBookingAttempt.current = false;
        }
        setBookingLoading(false);
      });

      checkout.open();
    } catch (error) {
      setBookingError(
        error instanceof Error
          ? error.message
          : "Unable to start payment. Please try again.",
      );

      if (isTelemedicineBooking) {
        telemedicineBookingAttempt.current = false;
      }
      setBookingLoading(false);
    }
  }


  function headerTitle() {
    if (view === "mobile") return "Mobile Clinics";
    if (view === "clinics") return "Clinics";
    if (view === "telemedicine") return "Telemedicine";
    if (view === "labs") return "Diagnostic Labs";
    if (view === "book") return selectedDoctor?.activePracticeType === "clinic" ? "Book Clinic Visit" : "Book Telemedicine";
    if (view === "confirmation") return "Appointment Confirmed";
    if (view === "doctor") return "Doctor Profile";
    if (view === "appointments") return "My Appointments";
    if (view === "appointment-details") return "Appointment Details";
    return "";
  }

  function handleBack() {
    if (view === "book" && bookingLoading) {
      return;
    }

    if (view === "hub") {
      navigate("/");
      return;
    }

    if (view === "book" || view === "doctor") {
      setPendingPaymentOrder(null);
      setView(selectedDoctor?.activePracticeType === "clinic" ? "clinics" : "telemedicine");
      setSelectedSlot("");
      setBookingMessage("");
      return;
    }

    if (view === "confirmation") {
      setAppointmentOrigin(confirmedTelemedicineBooking ? "telemedicine" : "clinics");
      setView("appointments");
      return;
    }

    if (view === "appointments") {
      setView(appointmentOrigin);
      return;
    }

    if (view === "appointment-details") {
      setSelectedAppointment(null);
      setView("appointments");
      return;
    }

    openHub();
  }

  function openAppointmentDetails(appointment: PatientAppointment) {
    setSelectedAppointment(appointment);
    setView("appointment-details");
  }

  function openAppointmentCall(appointment: PatientAppointment) {
    setSelectedCallAppointment({
      id: appointment.id,
      doctorName: appointment.doctorName || "Doctor",
      appointmentStart: appointmentDateTimeIST(
        appointment.appointmentDate,
        appointment.startTime,
      ),
      appointmentEnd: appointmentDateTimeIST(
        appointment.appointmentDate,
        appointment.endTime,
      ),
    });
    setIsCallOpen(true);
  }

  function renderAppointmentCard(appointment: PatientAppointment) {
    const statusClass = normalizedAppointmentStatus(appointment.status).replace(/[^a-z0-9]+/g, "-");
    return (
      <article
        key={appointment.id}
        className="clinic-patient-appointment-card"
      >
        <div className="clinic-appointment-heading">
          <span className="clinic-appointment-avatar">
            {appointment.doctorProfilePhotoUrl ? (
              <img
                src={appointment.doctorProfilePhotoUrl}
                alt=""
                loading="lazy"
                decoding="async"
              />
            ) : (
              <UserRound size={25} aria-hidden="true" />
            )}
          </span>
          <div>
            <h3>{appointment.doctorName || "Doctor name not available"}</h3>
            <p>{appointment.specialty || "Specialty not available"}</p>
          </div>
        </div>
        <div className="clinic-appointment-details">
          <span><CalendarDays size={15} aria-hidden="true" />{appointmentDateLabel(appointment.appointmentDate)}</span>
          <span><Clock3 size={15} aria-hidden="true" />{formatSlotTime(appointment.startTime)}–{formatSlotTime(appointment.endTime)} IST</span>
          <span><Stethoscope size={15} aria-hidden="true" />{practiceTypeLabel(appointment.appointmentType)}</span>
        </div>
        <div className="clinic-appointment-footer">
          <span className="clinic-appointment-fee">{formatFee(appointment.consultationFee)}</span>
          <span className={`clinic-appointment-status ${statusClass}`}>{appointment.status}</span>
        </div>
        <p className="clinic-payment-status">Payment: {appointment.paymentStatus}</p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
          <button
            type="button"
            onClick={() => openAppointmentDetails(appointment)}
            className="clinic-profile-button"
          >
            View details
          </button>
          {canJoinAppointment(appointment) && (
            <button
              type="button"
              onClick={() => openAppointmentCall(appointment)}
              className="clinics-primary-button"
            >
              Join consultation
            </button>
          )}
        </div>
      </article>
    );
  }

  function scrollToHubSection(sectionId: string) {
    document.getElementById(sectionId)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  return (
    <div
      className={
        view === "hub"
          ? "clinics-page clinics-page-hub"
          : `clinics-page clinics-page-${view}`
      }
    >
      <style>{`
        .clinics-page {
          min-height: 100vh;
          background: #edf3ee;
          color: #192d20;
          font-family: Inter, Arial, sans-serif;
        }

        .clinics-header {
          max-width: 1440px;
          margin: 0 auto;
          padding: 24px 36px;
          display: grid;
          grid-template-columns: 48px minmax(0, 1fr) 48px;
          align-items: center;
          gap: 16px;
        }

        .clinics-back,
        .clinics-settings {
          width: 48px;
          height: 48px;
          border: 0;
          border-radius: 16px;
          background: white;
          color: #193b29;
          cursor: pointer;
          box-shadow: 0 2px 5px #173b2810;
          display: grid;
          place-items: center;
        }

        .clinics-settings {
          border-radius: 50%;
          background: #dce3de;
        }

        .clinics-header h1 {
          margin: 0;
          text-align: center;
          font-size: 26px;
          font-weight: 850;
        }

        .clinics-page-mobile .clinics-header,
        .clinics-page-clinics .clinics-header,
        .clinics-page-telemedicine .clinics-header {
          width: min(1280px, calc(100% - 48px));
          max-width: 1280px;
          margin: 0 auto 34px;
          padding: 36px 0 0;
          grid-template-columns: 60px minmax(0, 1fr) 60px;
          gap: 16px;
        }

        .clinics-page-mobile .clinics-header h1,
        .clinics-page-clinics .clinics-header h1,
        .clinics-page-telemedicine .clinics-header h1 {
          font-size: clamp(24px, 2.4vw, 34px);
        }

        .clinics-page-mobile .clinics-back,
        .clinics-page-mobile .clinics-settings,
        .clinics-page-clinics .clinics-back,
        .clinics-page-clinics .clinics-settings,
        .clinics-page-telemedicine .clinics-back,
        .clinics-page-telemedicine .clinics-settings {
          width: 60px;
          height: 60px;
        }

        .clinics-page-mobile .clinics-back,
        .clinics-page-clinics .clinics-back,
        .clinics-page-telemedicine .clinics-back {
          border-radius: 20px;
        }

        .clinics-content {
          width: 100%;
          max-width: 1440px;
          margin: 0 auto;
          padding: 0 36px 50px;
        }

        .clinics-content-hub {
          padding-top: 28px;
        }

        .clinics-hero {
          position: relative;
          isolation: isolate;
          display: block;
          width: min(1256px, calc(100vw - 32px));
          aspect-ratio: 1774 / 887;
          margin: 0 0 30px 50%;
          padding: 0;
          transform: translateX(-50%);
          overflow: hidden;
          border: 1px solid #e1eadb;
          border-radius: 24px;
          background-color: #173b29;
          color: #fff;
          box-shadow: 0 16px 38px rgba(22, 68, 42, .16);
        }

        .clinics-hero > img {
          position: absolute;
          inset: 0;
          display: block;
          width: 100%;
          height: 100%;
          object-fit: contain;
          object-position: center;
          opacity: 1;
        }

        #medihub-services,
        #medihub-hospitals {
          scroll-margin-top: 110px;
        }

        .clinics-services {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 16px;
          width: min(1256px, calc(100vw - 64px));
          margin: 34px 0 0 50%;
          transform: translateX(-50%);
        }

        .clinics-services-heading {
          grid-column: 1 / -1;
          margin-bottom: 3px;
        }

        .clinics-services-heading span,
        .clinics-listing-heading span {
          color: var(--alakart-primary-green);
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1.2px;
          text-transform: uppercase;
        }

        .clinics-services-heading h2,
        .clinics-listing-heading h2 {
          margin: 6px 0 5px;
          color: #173d2b;
          font-size: clamp(21px, 2.5vw, 27px);
          font-weight: 800;
          letter-spacing: -.5px;
        }

        .clinics-services-heading p,
        .clinics-listing-heading p {
          margin: 0;
          color: #718078;
          font-size: 13px;
          line-height: 1.6;
        }

        .clinics-service-card {
          --service-tint: #f4faf6;
          --service-accent: var(--alakart-primary-green);
          --service-border: #dcebe1;
          width: 100%;
          display: grid;
          grid-column: auto;
          grid-template-columns: minmax(0, 1fr);
          grid-template-rows: auto 1fr auto;
          min-height: 350px;
          padding: 0;
          position: relative;
          overflow: hidden;
          border: 1px solid #e2ebe5;
          border-radius: 20px;
          background: linear-gradient(145deg, #fff 0%, #f8fcf9 100%);
          box-shadow: 0 7px 22px rgba(20, 70, 43, .055);
          text-align: left;
          cursor: pointer;
          transition: transform .2s ease, box-shadow .2s ease, border-color .2s ease;
          color: #1d3023;
        }

        .clinics-service-card.mobile {
          --service-tint: #e9f7ed;
          --service-accent: #205b35;
          --service-border: #cfe7d5;
        }

        .clinics-service-card.clinic {
          --service-tint: #f3edfa;
          --service-accent: #70518f;
          --service-border: #e2d5f0;
        }

        .clinics-service-card.telemedicine {
          --service-tint: #edf4ff;
          --service-accent: #3d669b;
          --service-border: #d3e2f5;
        }

        .clinics-service-card.labs {
          --service-tint: #eaf6f4;
          --service-accent: #287a70;
          --service-border: #cfe7e2;
        }

        .clinics-service-card.hospital {
          --service-tint: #faeeee;
          --service-accent: #a45454;
          --service-border: #efd4d4;
        }

        .clinics-service-card.pharmacy {
          --service-tint: #eaf5f2;
          --service-accent: #347969;
          --service-border: #cfe5df;
        }

        .clinics-service-card:hover {
          transform: translateY(-4px);
          border-color: var(--service-border);
          box-shadow: 0 14px 30px rgba(25, 64, 39, .11);
        }

        .clinics-service-card:focus-visible {
          outline: 3px solid rgba(57, 132, 90, .28);
          outline-offset: 3px;
        }

        .clinics-service-visual {
          position: relative;
          display: block;
          grid-row: 1;
          grid-column: 1;
          overflow: hidden;
          width: 100%;
          aspect-ratio: 1.8;
          background: #edf3ee;
        }

        .clinics-service-visual::after {
          position: absolute;
          inset: 52% 0 0;
          background: linear-gradient(180deg, transparent, rgba(14, 43, 26, .18));
          content: "";
          pointer-events: none;
        }

        .clinics-service-visual img {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform .45s cubic-bezier(.2, .7, .2, 1);
        }

        .clinics-service-card:hover .clinics-service-visual img {
          transform: scale(1.045);
        }

        .clinics-service-icon {
          position: absolute;
          z-index: 1;
          top: 12px;
          left: 12px;
          width: 38px;
          height: 38px;
          display: grid;
          place-items: center;
          border: 1px solid var(--service-border);
          border-radius: 13px;
          background: var(--service-tint);
          box-shadow: 0 4px 12px rgba(25, 50, 31, .12);
          color: var(--service-accent);
          backdrop-filter: blur(8px);
        }

        .clinics-service-info h2 {
          margin: 0 0 7px;
          color: #193d2d;
          font-size: 18px;
          font-weight: 780;
          line-height: 1.3;
          letter-spacing: -.3px;
        }

        .clinics-service-info p {
          margin: 0;
          color: #718078;
          font-size: 13px;
          line-height: 1.55;
        }

        .clinics-service-info {
          grid-row: 2;
          grid-column: 1;
          padding: 16px 18px 8px;
        }

        .clinics-arrow {
          grid-row: 3;
          grid-column: 1;
          display: inline-flex;
          align-items: center;
          gap: 5px;
          width: fit-content;
          padding: 8px 11px;
          margin: 0 18px 17px;
          border: 1px solid var(--service-border);
          border-radius: 999px;
          background: var(--service-tint);
          color: var(--service-accent);
          font-size: 11px;
          font-weight: 750;
          white-space: nowrap;
          opacity: 0;
          transition: background .18s ease, border-color .18s ease, opacity .18s ease;
        }

        .clinics-arrow svg {
          transition: transform .18s ease;
        }

        .clinics-service-card:hover .clinics-arrow {
          border-color: var(--service-accent);
          filter: brightness(.97);
          opacity: 1;
        }

        .clinics-service-card:focus-visible .clinics-arrow {
          opacity: 1;
        }

        @media (hover: none) {
          .clinics-arrow {
            opacity: 1;
          }
        }

        .clinics-service-card:hover .clinics-arrow svg {
          transform: translateX(3px);
        }

        .clinics-listing-heading {
          margin-bottom: 17px;
          padding: 20px 22px;
          border: 1px solid #e2ebe5;
          border-radius: 18px;
          background: linear-gradient(135deg, #fff, #f7fbf8);
          box-shadow: 0 4px 14px rgba(20, 70, 43, .035);
        }

        .clinics-listing-heading h2 {
          margin-top: 5px;
        }

        .clinics-listing-heading p {
          max-width: 650px;
        }

        .clinics-subhead .clinics-listing-heading {
          flex: 1;
          margin: 0;
        }

        .clinics-page-clinics .clinics-card-list,
        .clinics-page-telemedicine .clinics-card-list {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }

        .clinics-page-mobile .clinics-card-list {
          grid-template-columns: repeat(auto-fit, minmax(min(100%, 270px), 1fr));
        }

        .clinics-doctor-card,
        .clinics-place-card {
          border: 1px solid #e2ebe5;
          border-radius: 18px;
          box-shadow: 0 4px 14px rgba(20, 70, 43, .035);
          transition: transform .18s ease, box-shadow .18s ease, border-color .18s ease;
        }

        .clinics-doctor-card:hover,
        .clinics-place-card:hover {
          transform: translateY(-2px);
          border-color: #d3e6d8;
          box-shadow: 0 10px 23px rgba(25, 64, 39, .075);
        }

        .clinics-place-card {
          display: flex;
          min-height: 170px;
          flex-direction: column;
          justify-content: center;
        }

        .clinics-place-card .clinics-avatar {
          width: 60px;
          height: 60px;
          border-radius: 16px;
          background: #eaf5ee;
          color: var(--alakart-primary-green);
        }

        .clinics-camp-meta {
          display: flex;
          align-items: flex-start;
          gap: 7px;
          margin: 9px 0 0;
          color: #718078;
          font-size: 13px;
          line-height: 1.5;
        }

        .clinics-camp-meta svg {
          flex: 0 0 auto;
          margin-top: 2px;
          color: var(--alakart-primary-green);
        }

        .clinics-subhead {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 16px;
          margin-bottom: 18px;
        }

        .clinics-subhead p {
          margin: 0;
          color: #5c6d62;
          font-size: 15px;
          line-height: 1.5;
          max-width: 420px;
        }

        .clinics-appointments-chip {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 10px 14px;
          border-radius: 999px;
          border: 1px solid #c9e2cf;
          background: #eef8f0;
          color: var(--alakart-primary-green);
          font-weight: 750;
          white-space: nowrap;
        }

        .clinics-search {
          display: flex;
          align-items: center;
          gap: 10px;
          background: white;
          border: 1px solid #dce6de;
          border-radius: 16px;
          padding: 14px 16px;
          margin-bottom: 16px;
        }

        .clinics-search input {
          width: 100%;
          border: 0;
          outline: none;
          background: transparent;
          font: inherit;
          color: inherit;
        }

        .clinics-filters {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          margin-bottom: 18px;
        }

        .clinics-filter {
          padding: 8px 14px;
          border-radius: 999px;
          background: white;
          color: #3d5144;
          border: 1px solid #d7e2da;
          font-weight: 700;
        }

        .clinics-filter.active {
          background: var(--alakart-primary-green);
          color: white;
          border-color: var(--alakart-primary-green);
        }

        .clinics-card-list {
          display: grid;
          gap: 16px;
        }

        .clinics-doctor-card,
        .clinics-place-card,
        .clinics-empty,
        .clinics-profile-card {
          background: white;
          border-radius: 24px;
          padding: 20px;
          box-shadow: 0 8px 20px #173b280c;
        }

        .clinics-doctor-top {
          display: grid;
          grid-template-columns: 72px minmax(0, 1fr);
          gap: 16px;
          align-items: start;
        }

        .clinics-avatar {
          width: 72px;
          height: 72px;
          border-radius: 50%;
          background: #eef3ef;
          color: #5d7264;
          display: grid;
          place-items: center;
        }

        .clinics-avatar img {
          width: 100%;
          height: 100%;
          border-radius: inherit;
          object-fit: cover;
        }

        .clinics-doctor-top h2,
        .clinics-place-card h2,
        .clinics-profile-card h2 {
          margin: 0 0 4px;
          font-size: 22px;
        }

        .clinics-specialty {
          margin: 0;
          color: var(--alakart-primary-green);
          font-weight: 700;
        }

        .clinics-muted {
          margin: 6px 0 0;
          color: #66786c;
          font-size: 14px;
        }

        .clinics-meta-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
          margin-top: 10px;
        }

        .clinics-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 4px 10px;
          border-radius: 999px;
          background: #eef8f0;
          color: var(--alakart-primary-green);
          font-size: 12px;
          font-weight: 750;
        }

        .clinics-consult-row {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          margin: 18px 0 14px;
          color: var(--alakart-primary-green);
          font-weight: 750;
        }

        .clinics-fee {
          color: #1d3023;
        }

        .clinics-card-actions {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
        }

        .clinics-outline,
        .clinics-primary {
          min-height: 48px;
          border-radius: 14px;
          font-weight: 750;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
        }

        .clinics-outline {
          background: white;
          color: var(--alakart-primary-green);
          border: 1.5px solid #c9d9ce;
        }

        .clinics-primary {
          background: var(--alakart-primary-green);
          color: white;
        }

        .clinics-primary:hover {
          background: var(--alakart-primary-green-hover);
        }

        .clinics-primary:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }

        .clinics-section-title {
          margin: 8px 0 14px;
          font-size: 20px;
          font-weight: 800;
        }

        .clinics-date-row {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 12px;
          margin-bottom: 24px;
        }

        .clinics-date-chip {
          min-height: 86px;
          border-radius: 18px;
          background: white;
          border: 1px solid #d7e2da;
          color: #1d3023;
          padding: 12px 8px;
        }

        .clinics-date-chip strong,
        .clinics-date-chip span {
          display: block;
        }

        .clinics-date-chip span {
          margin-top: 6px;
          color: #66786c;
          font-size: 13px;
        }

        .clinics-date-chip.active {
          background: var(--alakart-primary-green);
          color: white;
          border-color: var(--alakart-primary-green);
        }

        .clinics-date-chip.active span {
          color: #d7eadc;
        }

        .clinics-slot-head {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
        }

        .clinics-slot-head small {
          color: #66786c;
          font-weight: 700;
        }

        .clinics-slot-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
          gap: 10px;
        }

        .clinics-slot {
          min-height: 44px;
          border-radius: 12px;
          background: white;
          border: 1px solid #d7e2da;
          color: var(--alakart-primary-green);
          font-weight: 750;
        }

        .clinics-slot.active {
          background: var(--alakart-primary-green);
          color: white;
          border-color: var(--alakart-primary-green);
        }

        .clinics-empty {
          text-align: center;
          padding: 42px 20px;
        }

        .clinics-empty h3 {
          margin: 14px 0 8px;
          font-size: 22px;
        }

        .clinics-empty p {
          margin: 0 auto;
          max-width: 420px;
          color: #66786c;
          line-height: 1.6;
        }

        .clinics-book-footer {
          position: sticky;
          bottom: 0;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 16px;
          margin-top: 24px;
          padding: 16px 0 8px;
          background: linear-gradient(180deg, transparent, #edf3ee 18%);
        }

        .clinics-book-footer strong {
          display: block;
          margin-top: 4px;
          font-size: 22px;
          color: var(--alakart-primary-green);
        }

        .clinics-success {
          background: #eef8f0;
          border: 1px solid #c9e2cf;
          color: var(--alakart-primary-green);
          border-radius: 16px;
          padding: 14px 16px;
          margin-bottom: 16px;
          line-height: 1.55;
        }

        .clinics-doctor-card {
          border: 1px solid #e2ebe5;
        }

        .clinics-location-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          border-top: 1px solid #dce5de;
          margin-top: 16px;
          padding-top: 14px;
          color: #5c6d62;
        }

        .clinics-location-row > span {
          display: inline-flex;
          align-items: center;
          gap: 8px;
        }

        .clinics-directions {
          min-height: 44px;
          padding: 0 14px;
          border: 1.5px solid var(--alakart-primary-green);
          border-radius: 14px;
          color: var(--alakart-primary-green);
          background: #eef8f0;
          font: inherit;
          font-weight: 750;
          text-decoration: none;
          display: inline-flex;
          justify-content: center;
          align-items: center;
          gap: 7px;
          white-space: nowrap;
        }

        .clinics-booking-review {
          margin-top: 22px;
          padding: 18px 20px;
          border: 1px solid #dce5de;
          border-radius: 20px;
          background: white;
        }

        .clinics-review-row {
          display: flex;
          justify-content: space-between;
          gap: 16px;
          padding: 12px 0;
          border-bottom: 1px solid #edf1ee;
          color: #66786c;
        }

        .clinics-review-row:last-child {
          border-bottom: 0;
        }

        .clinics-review-row strong {
          color: #192d20;
          text-align: right;
        }

        .clinics-unavailable {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-top: 10px;
          padding: 18px;
          border: 1px solid #efb6b8;
          border-radius: 18px;
          background: #fff2f2;
          color: #863a3d;
          line-height: 1.45;
        }

        .clinics-telemedicine-profile {
          padding-bottom: 118px;
        }

        .clinics-telemedicine-doctor {
          display: grid;
          grid-template-columns: 116px minmax(0, 1fr);
          align-items: center;
          gap: 20px;
          min-height: 186px;
          padding: 24px 28px;
          border-radius: 26px;
          background: white;
        }

        .clinics-telemedicine-doctor .clinics-avatar {
          width: 112px;
          height: 112px;
          border: 2px solid #e7ece8;
          background: #f5f7f5;
        }

        .clinics-telemedicine-doctor h2 {
          margin: 0 0 8px;
          font-size: 26px;
        }

        .clinics-telemedicine-doctor .clinics-specialty {
          font-size: 19px;
        }

        .clinics-telemedicine-doctor .clinics-muted {
          font-size: 16px;
        }

        .clinics-verified-badge {
          background: #cce8d2;
          color: var(--alakart-primary-green);
        }

        .clinics-telemedicine-section-title {
          margin: 30px 0 14px;
          font-size: 21px;
          font-weight: 800;
        }

        .clinics-telemedicine-panel {
          padding: 18px 20px;
          border: 1px solid #d7e2da;
          border-radius: 24px;
          background: white;
        }

        .clinics-feature-row {
          display: grid;
          grid-template-columns: 70px minmax(0, 1fr);
          align-items: center;
          gap: 16px;
          padding: 12px 6px;
        }

        .clinics-feature-row + .clinics-feature-row {
          border-top: 1px solid #e1e8e3;
          margin-top: 8px;
          padding-top: 20px;
        }

        .clinics-feature-icon {
          width: 64px;
          height: 64px;
          display: grid;
          place-items: center;
          border-radius: 50%;
          background: #eff5ff;
          color: var(--alakart-primary-green);
        }

        .clinics-feature-icon.vault {
          background: #eaf9f1;
        }

        .clinics-feature-row h3 {
          margin: 0 0 8px;
          font-size: 18px;
        }

        .clinics-feature-row p {
          margin: 0;
          color: #66786c;
          line-height: 1.5;
        }

        .clinics-credential-row {
          display: grid;
          grid-template-columns: 44px minmax(0, 1fr);
          align-items: center;
          gap: 14px;
          padding: 12px 8px;
        }

        .clinics-credential-row + .clinics-credential-row {
          margin-top: 8px;
        }

        .clinics-credential-row > svg {
          color: var(--alakart-primary-green);
        }

        .clinics-credential-row span,
        .clinics-charge-copy span {
          display: block;
          color: #66786c;
          margin-bottom: 5px;
        }

        .clinics-credential-row strong {
          font-size: 17px;
        }

        .clinics-charge-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 14px;
        }

        .clinics-charge-copy strong {
          display: block;
          margin-bottom: 8px;
          font-size: 17px;
        }

        .clinics-charge-row > strong {
          flex: 0 0 auto;
          color: var(--alakart-primary-green);
          font-size: 24px;
        }

        .clinics-verification-note {
          display: flex;
          align-items: center;
          gap: 10px;
          margin: 22px 8px 0;
          color: #66786c;
          line-height: 1.45;
        }

        .clinics-verification-note svg {
          flex: 0 0 auto;
        }

        .clinics-clinic-profile {
          padding-bottom: 118px;
        }

        .clinics-clinic-profile .clinics-telemedicine-section-title {
          margin-top: 28px;
        }

        .clinics-clinic-profile .clinics-credential-row + .clinics-credential-row {
          margin-top: 0;
          border-top: 1px solid #edf1ee;
          padding-top: 18px;
        }

        .clinics-clinic-location {
          display: grid;
          gap: 18px;
        }

        .clinics-clinic-address {
          display: grid;
          grid-template-columns: 44px minmax(0, 1fr);
          align-items: center;
          gap: 14px;
          padding: 10px 8px 18px;
          border-bottom: 1px solid #edf1ee;
        }

        .clinics-clinic-address svg {
          color: var(--alakart-primary-green);
        }

        .clinics-clinic-address span {
          display: block;
          margin-bottom: 5px;
          color: #66786c;
        }

        .clinics-clinic-address strong {
          font-size: 17px;
        }

        .clinics-clinic-directions {
          width: 100%;
          min-height: 54px;
          border-radius: 18px;
          font-size: 16px;
        }

        .clinics-telemedicine-bookbar {
          position: fixed;
          z-index: 40;
          right: 0;
          bottom: 0;
          left: 0;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 24px;
          padding: 16px max(24px, calc((100vw - 1368px) / 2));
          border-top: 1px solid #dce5de;
          background: white;
          box-shadow: 0 -4px 18px #173b280c;
        }

        .clinics-telemedicine-bookbar span {
          display: block;
          margin-bottom: 5px;
          color: #66786c;
        }

        .clinics-telemedicine-bookbar strong {
          color: var(--alakart-primary-green);
          font-size: 22px;
        }

        .clinics-telemedicine-bookbar .clinics-primary {
          min-width: 280px;
          min-height: 64px;
          border-radius: 999px;
          font-size: 17px;
        }

        @media (min-width: 900px) {
          .clinics-services {
            gap: 16px;
          }

          .clinics-service-card {
            max-width: 100%;
          }
        }

        @media (max-width: 1000px) {
          .clinics-hero {
            width: calc(100vw - 32px);
          }
        }

        @media (max-width: 950px) {
          .clinics-hero {
            width: calc(100vw - 32px);
          }

          .clinics-services {
            width: calc(100vw - 48px);
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .clinics-service-card {
            grid-column: auto;
          }

        }

        @media (max-width: 600px) {
          .clinics-page:not(.clinics-page-hub) > .abp-header {
            display: none;
          }

          .clinics-header {
            padding: 22px 16px;
            grid-template-columns: 40px minmax(0, 1fr) 40px;
            gap: 8px;
          }

          .clinics-back,
          .clinics-settings {
            width: 40px;
            height: 40px;
          }

          .clinics-back {
            border-radius: 13px;
          }

          .clinics-settings {
            border-radius: 50%;
          }

          .clinics-header h1 {
            font-size: 19px;
          }

          .clinics-content {
            padding: 0 16px 35px;
          }

          .clinics-content-hub {
            padding-top: 18px;
          }

          .clinics-hero {
            width: calc(100vw - 16px);
            min-height: auto;
            margin-bottom: 22px;
            padding: 0;
            border-radius: 20px;
          }

          .clinics-services {
            width: calc(100vw - 32px);
            grid-template-columns: 1fr;
            gap: 13px;
            margin-top: 25px;
          }

          .clinics-service-card {
            grid-template-columns: minmax(0, 1fr);
            grid-template-rows: auto 1fr auto;
            min-height: 0;
            border-radius: 16px;
          }

          .clinics-service-icon {
            width: 36px;
            height: 36px;
            border-radius: 12px;
          }

          .clinics-service-info h2 {
            font-size: 17px;
            margin-bottom: 5px;
          }

          .clinics-service-info p {
            font-size: 12px;
          }

          .clinics-service-info {
            padding: 15px 16px 8px;
          }

          .clinics-arrow {
            justify-self: start;
            font-size: 11px;
            padding: 7px 10px;
            margin: 0 16px 15px;
          }

          .clinics-subhead {
            align-items: flex-start;
            flex-direction: column;
            width: 100%;
          }

          .clinics-subhead .clinics-listing-heading {
            width: 100%;
          }

          .clinics-appointments-chip {
            align-self: stretch;
            justify-content: center;
          }

          .clinics-page-clinics .clinics-card-list,
          .clinics-page-telemedicine .clinics-card-list {
            grid-template-columns: 1fr;
          }

          .clinics-telemedicine-profile {
            padding-bottom: 118px;
          }

          .clinics-telemedicine-doctor {
            grid-template-columns: 116px minmax(0, 1fr);
            gap: 16px;
            padding: 20px 18px;
          }

          .clinics-telemedicine-doctor h2 {
            font-size: 22px;
          }

          .clinics-telemedicine-doctor .clinics-specialty {
            font-size: 17px;
          }

          .clinics-telemedicine-doctor .clinics-avatar {
            width: 96px;
            height: 96px;
          }

          .clinics-telemedicine-section-title {
            margin-top: 26px;
            font-size: 19px;
          }

          .clinics-telemedicine-panel {
            padding: 14px;
            border-radius: 22px;
          }

          .clinics-feature-row {
            grid-template-columns: 70px minmax(0, 1fr);
            gap: 12px;
            padding-right: 0;
            padding-left: 0;
          }

          .clinics-feature-row h3 {
            font-size: 16px;
          }

          .clinics-feature-row p {
            font-size: 14px;
          }

          .clinics-telemedicine-bookbar {
            gap: 14px;
            padding: 14px 16px calc(14px + env(safe-area-inset-bottom));
          }

          .clinics-telemedicine-bookbar .clinics-primary {
            min-width: 0;
            min-height: 58px;
            flex: 1;
            padding: 0 18px;
            font-size: 15px;
          }

          .clinics-date-row {
            gap: 8px;
          }
        }

        .clinics-page-clinics {
          background: #f5f7f5;
        }

        .clinics-page-mobile .clinics-content,
        .clinics-page-clinics .clinics-content,
        .clinics-page-telemedicine .clinics-content {
          max-width: 1328px;
          padding-right: 24px;
          padding-left: 24px;
        }

        .clinic-discovery-hero {
          position: relative;
          isolation: isolate;
          display: flex;
          min-height: 430px;
          align-items: center;
          overflow: hidden;
          margin: 4px 0 24px;
          padding: 48px;
          border: 1px solid #dfe9e1;
          border-radius: 28px;
          background: #173d2b;
          box-shadow: 0 18px 42px rgba(27, 62, 42, .12);
          color: #fff;
        }

        .clinic-discovery-hero::before,
        .clinic-discovery-hero::after {
          position: absolute;
          z-index: -1;
          inset: 0;
          content: "";
          pointer-events: none;
        }

        .clinic-discovery-hero::before {
          background-image: url(${clinicsServiceImage});
          background-position: center 24%;
          background-size: cover;
        }

        .clinics-page-telemedicine .clinic-discovery-hero::before {
          background-image: url(${medihubTelemedicineImage});
          background-position: center 12%;
        }

        .clinic-discovery-hero::after {
          background: linear-gradient(90deg, rgba(10, 43, 29, .96) 0%, rgba(12, 49, 33, .9) 42%, rgba(14, 53, 36, .55) 70%, rgba(14, 53, 36, .18) 100%);
        }

        .clinic-discovery-copy {
          position: relative;
          z-index: 1;
          width: min(840px, 100%);
        }

        .clinic-eyebrow {
          color: rgba(255, 255, 255, .86);
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1.5px;
          text-transform: uppercase;
        }

        .clinic-eyebrow-green {
          color: #32754f;
        }

        .clinic-discovery-copy h2 {
          max-width: 700px;
          margin: 12px 0 10px;
          color: #fff;
          font-size: clamp(32px, 4vw, 48px);
          font-weight: 760;
          letter-spacing: -1.6px;
          line-height: 1.08;
        }

        .clinic-discovery-copy > p {
          max-width: 620px;
          margin: 0;
          color: rgba(255, 255, 255, .88);
          font-size: 15px;
          line-height: 1.65;
        }

        .clinic-search-panel {
          display: grid;
          grid-template-columns: minmax(150px, .75fr) minmax(200px, 1fr) auto;
          gap: 8px;
          max-width: 800px;
          margin-top: 24px;
          padding: 8px;
          border: 1px solid rgba(255, 255, 255, .6);
          border-radius: 17px;
          background: rgba(255, 255, 255, .97);
          box-shadow: 0 12px 30px rgba(0, 0, 0, .17);
        }

        .clinic-search-field {
          display: flex;
          min-width: 0;
          min-height: 50px;
          align-items: center;
          gap: 10px;
          padding: 0 13px;
          border-right: 1px solid #e6ece7;
          color: #538166;
        }

        .clinic-search-field input,
        .clinic-search-field select,
        .clinic-directory-search input {
          width: 100%;
          min-width: 0;
          border: 0;
          outline: 0;
          background: transparent;
          color: #1d3828;
          font: inherit;
          font-size: 13px;
        }

        .clinic-search-field select {
          appearance: none;
          cursor: pointer;
        }

        .clinic-search-field input::placeholder,
        .clinic-directory-search input::placeholder {
          color: #89968d;
          opacity: 1;
        }

        .clinic-find-button,
        .clinic-book-button {
          display: inline-flex;
          min-height: 50px;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 0 19px;
          border: 0;
          border-radius: 12px;
          background: #1c6a42;
          color: #fff;
          font: inherit;
          font-size: 13px;
          font-weight: 750;
          cursor: pointer;
          transition: background .18s ease, transform .18s ease, box-shadow .18s ease;
        }

        .clinic-find-button:hover,
        .clinic-book-button:not(:disabled):hover {
          transform: translateY(-1px);
          background: #155735;
          box-shadow: 0 7px 16px rgba(21, 87, 53, .2);
        }

        .clinic-hero-caption {
          position: absolute;
          right: 24px;
          bottom: 22px;
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 9px 12px;
          border: 1px solid rgba(255, 255, 255, .34);
          border-radius: 999px;
          background: rgba(18, 54, 36, .54);
          color: rgba(255, 255, 255, .94);
          font-size: 11px;
          font-weight: 650;
          backdrop-filter: blur(8px);
        }

        .clinic-section-container {
          margin-bottom: 24px;
          padding: 24px;
          border: 1px solid #e2eae4;
          border-radius: 22px;
          background: #fff;
          box-shadow: 0 10px 32px rgba(24, 57, 37, .055);
        }

        .clinic-specialty-section,
        .clinic-directory-section {
          margin: 0;
        }

        .clinic-section-heading {
          display: flex;
          align-items: end;
          justify-content: space-between;
          gap: 24px;
          margin-bottom: 20px;
        }

        .clinic-section-heading h2,
        .clinic-appointments-intro h2 {
          margin: 7px 0 5px;
          color: #183c2a;
          font-size: clamp(24px, 3vw, 31px);
          font-weight: 760;
          letter-spacing: -.8px;
        }

        .clinic-section-heading p,
        .clinic-appointments-intro p {
          margin: 0;
          color: #748178;
          font-size: 14px;
          line-height: 1.6;
        }

        .clinic-system-filters {
          display: flex;
          flex-wrap: wrap;
          gap: 7px;
          padding: 4px;
          border: 1px solid #e1e9e3;
          border-radius: 999px;
          background: #fff;
        }

        .clinic-system-filter {
          min-height: 35px;
          padding: 0 13px;
          border: 0;
          border-radius: 999px;
          background: transparent;
          color: #5e6f64;
          font: inherit;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          transition: background .18s ease, color .18s ease;
        }

        .clinic-system-filter.active {
          background: #1c6842;
          color: #fff;
        }

        .clinic-specialty-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
          gap: 12px;
        }

        .clinic-specialty-card {
          display: grid;
          min-height: 112px;
          grid-template-columns: 38px minmax(0, 1fr);
          grid-template-rows: 1fr auto;
          align-items: center;
          column-gap: 11px;
          padding: 16px;
          border: 1px solid #e2eae4;
          border-radius: 16px;
          background: #fff;
          color: #1d3828;
          text-align: left;
          cursor: pointer;
          box-shadow: 0 4px 16px rgba(28, 61, 41, .035);
          transition: transform .18s ease, border-color .18s ease, box-shadow .18s ease;
        }

        .clinic-specialty-card:hover,
        .clinic-specialty-card.active {
          transform: translateY(-2px);
          border-color: #8db79a;
          box-shadow: 0 10px 24px rgba(28, 61, 41, .09);
        }

        .clinic-specialty-icon {
          display: grid;
          width: 38px;
          height: 38px;
          grid-row: 1 / span 2;
          place-items: center;
          border-radius: 12px;
          background: #eaf4ed;
          color: #267049;
        }

        .clinic-specialty-name {
          align-self: end;
          overflow: hidden;
          font-size: 13px;
          font-weight: 750;
          text-overflow: ellipsis;
        }

        .clinic-specialty-count {
          align-self: start;
          margin-top: 4px;
          color: #7b8980;
          font-size: 11px;
        }

        .clinic-specialty-empty,
        .clinic-appointment-empty {
          margin: 0;
          padding: 20px;
          border: 1px dashed #d4dfd6;
          border-radius: 15px;
          color: #718078;
          font-size: 13px;
          text-align: center;
        }

        .clinic-directory-heading {
          align-items: center;
        }

        .clinic-results-count {
          flex: 0 0 auto;
          padding: 8px 12px;
          border-radius: 999px;
          background: #e8f2eb;
          color: #286343;
          font-size: 12px;
          font-weight: 750;
        }

        .clinic-directory-tools {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 10px;
          margin-bottom: 18px;
        }

        .clinic-directory-search {
          display: flex;
          min-width: min(260px, 100%);
          min-height: 44px;
          flex: 1 1 250px;
          align-items: center;
          gap: 9px;
          padding: 0 13px;
          border: 1px solid #e1e9e3;
          border-radius: 12px;
          background: #fff;
          color: #62806c;
        }

        .clinic-clear-specialty {
          display: inline-flex;
          min-height: 40px;
          align-items: center;
          gap: 9px;
          padding: 0 12px;
          border: 1px solid #cfe0d3;
          border-radius: 999px;
          background: #eef6f0;
          color: #276344;
          font: inherit;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }

        .clinic-clear-specialty span {
          font-size: 18px;
          line-height: 1;
        }

        .clinic-doctor-grid,
        .clinic-appointment-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
          gap: 16px;
        }

        .clinic-doctor-card {
          position: relative;
          overflow: hidden;
          border: 1px solid #dfe8e1;
          border-radius: 21px;
          background: #fff;
          box-shadow: 0 8px 26px rgba(24, 57, 37, .065);
          transition: transform .2s ease, box-shadow .2s ease, border-color .2s ease;
        }

        .clinic-doctor-card:hover {
          transform: translateY(-4px);
          border-color: #b7d0bd;
          box-shadow: 0 18px 36px rgba(24, 57, 37, .13);
        }

        .clinic-doctor-card-content {
          display: flex;
          align-items: center;
          gap: 16px;
          padding: 21px 21px 17px;
          border-bottom: 1px solid #e8eee9;
          background: linear-gradient(115deg, #f1f7f3 0%, #fbfdfb 54%, #fff 100%);
        }

        .clinic-doctor-avatar,
        .clinic-appointment-avatar {
          display: grid;
          flex: 0 0 auto;
          place-items: center;
          overflow: hidden;
          border: 2px solid #fff;
          border-radius: 50%;
          background: #eaf2ec;
          color: #4a7458;
          box-shadow: 0 0 0 1px #e0e9e2;
        }

        .clinic-doctor-avatar {
          width: 72px;
          height: 72px;
          border: 3px solid #fff;
          box-shadow: 0 0 0 1px #dce8df, 0 5px 14px rgba(29, 65, 43, .12);
        }

        .clinic-doctor-identity {
          min-width: 0;
          flex: 1;
        }

        .clinic-doctor-labels {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 8px;
        }

        .clinic-doctor-avatar img,
        .clinic-appointment-avatar img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .clinic-verified {
          display: inline-flex;
          flex: 0 0 auto;
          align-items: center;
          gap: 5px;
          padding: 6px 9px;
          border: 1px solid #dcecdf;
          border-radius: 999px;
          background: #f1f8f2;
          color: #34704c;
          font-size: 10px;
          font-weight: 750;
        }

        .clinic-doctor-card-details {
          padding: 16px 21px 0;
        }

        .clinic-doctor-system {
          display: inline-flex;
          margin: 0;
          padding: 5px 9px;
          border-radius: 999px;
          background: #edf5ef;
          color: #3b6b4c;
          font-size: 10px;
          font-weight: 750;
        }

        .clinic-doctor-card-content h3 {
          margin: 0;
          color: #1c3828;
          font-size: 21px;
          font-weight: 760;
          letter-spacing: -.3px;
          line-height: 1.2;
        }

        .clinic-doctor-specialty {
          margin: 5px 0 0;
          color: #28714a;
          font-size: 14px;
          font-weight: 700;
        }

        .clinic-doctor-qualification-row {
          display: flex;
          align-items: center;
          gap: 10px;
          margin-bottom: 15px;
        }

        .clinic-credential-icon {
          display: grid;
          width: 34px;
          height: 34px;
          flex: 0 0 auto;
          place-items: center;
          border: 1px solid #e3ebe5;
          border-radius: 10px;
          background: #f6f9f6;
          color: #538164;
        }

        .clinic-doctor-qualification-row small {
          display: block;
          margin-bottom: 2px;
          color: #849087;
          font-size: 9px;
          font-weight: 750;
          letter-spacing: .5px;
          text-transform: uppercase;
        }

        .clinic-doctor-qualification {
          display: -webkit-box;
          overflow: hidden;
          margin: 0;
          color: #324c3b;
          font-size: 12px;
          font-weight: 650;
          line-height: 1.4;
          -webkit-box-orient: vertical;
          -webkit-line-clamp: 2;
        }

        .clinic-doctor-facts {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: stretch;
          gap: 8px 16px;
          padding: 12px 0 0;
          border-top: 1px solid #edf1ed;
        }

        .clinic-doctor-facts > span,
        .clinic-appointment-details span {
          display: flex;
          align-items: center;
          gap: 7px;
          color: #53675a;
          font-size: 11px;
        }

        .clinic-doctor-facts > span {
          min-height: 40px;
          flex: 1 1 145px;
          padding: 0 10px;
          border: 1px solid #e8eee9;
          border-radius: 11px;
          background: #f8faf8;
        }

        .clinic-doctor-facts > span > span {
          overflow-wrap: anywhere;
        }

        .clinic-doctor-facts > span > svg,
        .clinic-appointment-details svg {
          flex: 0 0 auto;
          color: #588368;
        }

        .clinic-availability {
          display: flex;
          align-items: center;
          gap: 10px;
          margin: 12px 0 0;
          padding: 10px 12px;
          border: 1px solid #dcecdf;
          border-radius: 11px;
          background: #f1f8f2;
          color: #286844;
        }

        .clinic-availability.available {
          color: #286844;
        }

        .clinic-availability-dot {
          width: 7px;
          height: 7px;
          flex: 0 0 auto;
          border-radius: 50%;
          background: #31a061;
        }

        .clinic-availability small,
        .clinic-availability strong {
          display: block;
        }

        .clinic-availability small {
          margin-bottom: 2px;
          color: #6a8571;
          font-size: 9px;
          font-weight: 700;
          text-transform: uppercase;
        }

        .clinic-availability strong {
          color: #286844;
          font-size: 11px;
          font-weight: 750;
        }

        .clinic-doctor-availability-note {
          margin: 12px 0 0;
          padding: 10px 12px;
          border: 1px solid #e7e1d3;
          border-radius: 11px;
          background: #faf8f1;
          color: #756a50;
          font-size: 12px;
        }

        .clinic-doctor-card-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin: 16px -21px 0;
          padding: 15px 21px 18px;
          border-top: 1px solid #e7eee8;
          background: linear-gradient(100deg, #f6faf7, #fff);
        }

        .clinic-doctor-fee {
          display: grid;
          flex: 0 0 auto;
          gap: 4px;
        }

        .clinic-doctor-fee small {
          color: #77877b;
          font-size: 9px;
          font-weight: 750;
          letter-spacing: .6px;
          text-transform: uppercase;
        }

        .clinic-doctor-fee strong {
          color: #1d432e;
          font-size: 20px;
          font-weight: 800;
        }

        .clinic-doctor-actions {
          display: flex;
          flex-wrap: wrap;
          justify-content: end;
          gap: 7px;
        }

        .clinic-profile-button {
          min-height: 42px;
          padding: 0 14px;
          border: 1px solid #ccdbcf;
          border-radius: 11px;
          background: #fff;
          color: #2e6141;
          font: inherit;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          transition: background .18s ease, border-color .18s ease, transform .18s ease;
        }

        .clinic-profile-button:hover {
          transform: translateY(-1px);
          border-color: #a9c5b0;
          background: #f2f7f3;
        }

        .clinic-book-button {
          min-height: 42px;
          padding: 0 14px;
          border-radius: 11px;
          font-size: 12px;
        }

        .clinic-book-button:disabled {
          background: #e5e9e5;
          color: #8a958d;
          cursor: not-allowed;
          box-shadow: none;
        }

        .clinic-directory-empty {
          display: grid;
          justify-items: center;
          padding: 42px 22px;
          border: 1px dashed #d5e0d7;
          border-radius: 18px;
          background: rgba(255, 255, 255, .72);
          text-align: center;
        }

        .clinic-directory-warning {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px;
          margin-bottom: 16px;
          padding: 14px 16px;
          border: 1px solid #eadcae;
          border-radius: 12px;
          background: #fff9e8;
          color: #66572e;
        }

        .clinic-directory-warning p {
          margin: 0;
          font-size: 13px;
        }

        .clinic-directory-warning button {
          padding: 8px 13px;
          border: 1px solid #dfcf9a;
          border-radius: 9px;
          background: #fff;
          color: #66572e;
          font: inherit;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }

        .clinic-empty-icon {
          display: grid;
          width: 48px;
          height: 48px;
          place-items: center;
          border-radius: 15px;
          background: #eaf3ec;
          color: #35704d;
        }

        .clinic-directory-empty h3 {
          margin: 12px 0 5px;
          color: #234631;
          font-size: 17px;
        }

        .clinic-directory-empty p {
          margin: 0;
          color: #77847a;
          font-size: 13px;
        }

        .clinic-directory-empty button {
          margin-top: 14px;
          padding: 8px 13px;
          border: 1px solid #cbdccf;
          border-radius: 9px;
          background: #fff;
          color: #286343;
          font: inherit;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }

        .clinic-sr-only {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip: rect(0, 0, 0, 0);
          white-space: nowrap;
          clip-path: inset(50%);
        }

        .clinic-search-field:focus-within,
        .clinic-directory-search:focus-within {
          outline: 3px solid rgba(93, 150, 112, .35);
          outline-offset: 2px;
        }

        .clinic-find-button:focus-visible,
        .clinic-system-filter:focus-visible,
        .clinic-specialty-card:focus-visible,
        .clinic-profile-button:focus-visible,
        .clinic-book-button:focus-visible,
        .clinic-clear-specialty:focus-visible {
          outline: 3px solid #70a981;
          outline-offset: 3px;
        }

        .clinics-patient-profile {
          max-width: 1080px;
          margin: 0 auto;
          padding-bottom: 130px;
        }

        .clinic-profile-hero {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 250px;
          align-items: center;
          gap: 30px;
          padding: 30px;
          border: 1px solid #dce8df;
          border-radius: 24px;
          background:
            radial-gradient(circle at 5% 0%, rgba(226, 242, 230, .9), transparent 38%),
            linear-gradient(120deg, #f8fbf8 0%, #fff 65%, #f4f9f5 100%);
          box-shadow: 0 12px 34px rgba(24, 57, 37, .07);
        }

        .clinic-profile-hero-main {
          display: flex;
          min-width: 0;
          align-items: center;
          gap: 22px;
        }

        .clinic-profile-avatar {
          display: grid;
          width: 112px;
          height: 112px;
          flex: 0 0 auto;
          place-items: center;
          overflow: hidden;
          border: 4px solid #fff;
          border-radius: 50%;
          background: #e6f0e8;
          color: #43805a;
          box-shadow: 0 0 0 1px #dce8df, 0 8px 22px rgba(26, 68, 42, .13);
        }

        .clinic-profile-avatar img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .clinic-profile-hero-copy {
          min-width: 0;
        }

        .clinic-profile-badges {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
          margin-bottom: 12px;
        }

        .clinic-profile-system,
        .clinic-profile-verified {
          display: inline-flex;
          min-height: 28px;
          align-items: center;
          gap: 6px;
          padding: 0 10px;
          border-radius: 999px;
          font-size: 10px;
          font-weight: 750;
        }

        .clinic-profile-system {
          background: #e8f2ea;
          color: #326b47;
        }

        .clinic-profile-verified {
          border: 1px solid #d9e9dc;
          background: #fff;
          color: #32704a;
        }

        .clinic-profile-hero-copy h2 {
          margin: 0;
          color: #193d2b;
          font-size: clamp(26px, 3vw, 35px);
          font-weight: 780;
          letter-spacing: -.8px;
          line-height: 1.15;
          overflow-wrap: anywhere;
        }

        .clinic-profile-specialty {
          margin: 6px 0 12px;
          color: #28714a;
          font-size: 17px;
          font-weight: 700;
        }

        .clinic-profile-mode {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          color: #6b7b70;
          font-size: 12px;
          font-weight: 600;
        }

        .clinic-profile-mode svg {
          color: #4b805e;
        }

        .clinic-profile-stat-grid {
          display: grid;
          gap: 10px;
        }

        .clinic-profile-stat-grid > div {
          display: grid;
          gap: 5px;
          padding: 14px 16px;
          border: 1px solid #e1ebe3;
          border-radius: 14px;
          background: rgba(255, 255, 255, .86);
        }

        .clinic-profile-stat-grid span {
          color: #78877c;
          font-size: 10px;
          font-weight: 750;
          letter-spacing: .5px;
          text-transform: uppercase;
        }

        .clinic-profile-stat-grid strong {
          color: #1d482f;
          font-size: 18px;
          font-weight: 800;
        }

        .clinic-profile-content-grid {
          display: grid;
          grid-template-columns: minmax(0, .9fr) minmax(0, 1.1fr);
          align-items: start;
          gap: 18px;
          margin-top: 18px;
        }

        .clinic-profile-side-grid {
          display: grid;
          gap: 18px;
        }

        .clinic-profile-panel {
          min-width: 0;
          padding: 22px;
          border: 1px solid #e0e9e2;
          border-radius: 19px;
          background: #fff;
          box-shadow: 0 7px 22px rgba(24, 57, 37, .045);
        }

        .clinic-profile-panel-heading {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 18px;
        }

        .clinic-profile-panel-icon {
          display: grid;
          width: 42px;
          height: 42px;
          flex: 0 0 auto;
          place-items: center;
          border-radius: 13px;
          background: #eaf3ec;
          color: #34704d;
        }

        .clinic-profile-panel-heading h3 {
          margin: 0;
          color: #214832;
          font-size: 16px;
          font-weight: 760;
        }

        .clinic-profile-panel-heading p {
          margin: 4px 0 0;
          color: #829087;
          font-size: 11px;
          line-height: 1.4;
        }

        .clinic-profile-qualification {
          display: grid;
          gap: 6px;
          padding: 15px;
          border: 1px solid #e5eee7;
          border-radius: 13px;
          background: #f7faf7;
        }

        .clinic-profile-qualification > span,
        .clinic-profile-detail-row > span {
          color: #849087;
          font-size: 10px;
          font-weight: 750;
          letter-spacing: .5px;
          text-transform: uppercase;
        }

        .clinic-profile-qualification strong,
        .clinic-profile-detail-row strong {
          color: #284934;
          font-size: 13px;
          font-weight: 700;
          line-height: 1.5;
        }

        .clinic-profile-detail-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 14px 2px;
          border-bottom: 1px solid #edf1ed;
        }

        .clinic-profile-detail-row:last-child {
          padding-bottom: 0;
          border-bottom: 0;
        }

        .clinic-profile-detail-row strong {
          text-align: right;
        }

        .clinic-profile-location {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 14px;
          border: 1px solid #e6eee8;
          border-radius: 13px;
          background: #f8faf8;
        }

        .clinic-profile-location svg {
          flex: 0 0 auto;
          color: #43805a;
        }

        .clinic-profile-location strong {
          color: #294a35;
          font-size: 13px;
          line-height: 1.5;
        }

        .clinic-profile-slot-list {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 9px;
        }

        .clinic-profile-slot {
          display: grid;
          gap: 5px;
          padding: 12px;
          border: 1px solid #e0ebe2;
          border-radius: 12px;
          background: #f8fbf8;
        }

        .clinic-profile-slot span {
          color: #748278;
          font-size: 10px;
        }

        .clinic-profile-slot strong {
          color: #276344;
          font-size: 11px;
          font-weight: 750;
        }

        .clinic-profile-no-slots {
          display: flex;
          align-items: center;
          gap: 9px;
          padding: 13px;
          border: 1px dashed #dce6de;
          border-radius: 12px;
          color: #77847a;
          font-size: 12px;
        }

        .clinic-profile-no-slots svg {
          flex: 0 0 auto;
          color: #75897a;
        }

        .clinics-patient-profile .clinics-telemedicine-section-title {
          color: #244b34;
          font-size: 17px;
          letter-spacing: -.2px;
        }

        .clinics-patient-profile .clinics-telemedicine-bookbar {
          border: 1px solid #dce8df;
          border-radius: 16px;
          background: rgba(255, 255, 255, .97);
          box-shadow: 0 10px 30px rgba(22, 61, 39, .1);
          padding-right: max(24px, calc((100vw - 1080px) / 2));
          padding-left: max(24px, calc((100vw - 1080px) / 2));
        }

        .clinics-patient-profile .clinics-telemedicine-bookbar .clinics-primary {
          min-width: 230px;
          min-height: 54px;
          border-radius: 12px;
          background: #1c6842;
          font-size: 14px;
        }

        @media (max-width: 900px) {
          .clinic-profile-hero {
            grid-template-columns: minmax(0, 1fr) 210px;
            gap: 18px;
            padding: 24px;
          }

          .clinic-profile-avatar {
            width: 92px;
            height: 92px;
          }

          .clinic-profile-content-grid {
            grid-template-columns: 1fr;
          }

          .clinic-profile-side-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            align-items: stretch;
          }
        }

        @media (max-width: 620px) {
          .clinic-profile-hero {
            grid-template-columns: 1fr;
            gap: 20px;
            padding: 20px;
            border-radius: 19px;
          }

          .clinic-profile-hero-main {
            align-items: flex-start;
            gap: 14px;
          }

          .clinic-profile-avatar {
            width: 72px;
            height: 72px;
          }

          .clinic-profile-badges {
            gap: 6px;
            margin-bottom: 8px;
          }

          .clinic-profile-system,
          .clinic-profile-verified {
            min-height: 25px;
            padding: 0 8px;
            font-size: 9px;
          }

          .clinic-profile-hero-copy h2 {
            font-size: 24px;
          }

          .clinic-profile-specialty {
            margin: 4px 0 8px;
            font-size: 15px;
          }

          .clinic-profile-mode {
            font-size: 10px;
          }

          .clinic-profile-stat-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .clinic-profile-stat-grid > div {
            padding: 12px;
          }

          .clinic-profile-stat-grid strong {
            font-size: 15px;
          }

          .clinic-profile-content-grid {
            gap: 12px;
            margin-top: 12px;
          }

          .clinic-profile-side-grid {
            grid-template-columns: 1fr;
            gap: 12px;
          }

          .clinic-profile-panel {
            padding: 17px;
            border-radius: 16px;
          }

          .clinic-profile-slot-list {
            grid-template-columns: 1fr;
          }

          .clinics-patient-profile .clinics-telemedicine-bookbar {
            gap: 12px;
            padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
          }

          .clinics-patient-profile .clinics-telemedicine-bookbar .clinics-primary {
            min-width: 0;
            flex: 1;
          }
        }

        .clinics-patient-profile {
          max-width: 1080px;
          padding-bottom: 30px;
        }

        .clinics-telemedicine-patient-profile {
          padding: clamp(14px, 2vw, 24px);
          border: 1px solid #dfe9e1;
          border-radius: 28px;
          background: #f7faf8;
          box-shadow: 0 12px 32px rgba(24, 57, 37, .07);
        }

        .clinics-patient-profile .clinic-profile-hero {
          grid-template-columns: minmax(0, 1fr);
          gap: 0;
          padding: 34px;
        }

        .clinics-patient-profile .clinic-profile-hero-main {
          gap: 24px;
        }

        .clinic-profile-overview-label {
          display: block;
          margin-bottom: 9px;
          color: #668070;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1.2px;
          text-transform: uppercase;
        }

        .clinics-patient-profile .clinic-profile-badges {
          margin-bottom: 10px;
        }

        .clinic-profile-overview-qualification {
          margin: 0;
          color: #66786c;
          font-size: 13px;
          line-height: 1.55;
        }

        .clinic-profile-sections {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(min(100%, 250px), 1fr));
          gap: 16px;
          margin-top: 18px;
        }

        .clinic-profile-info-card {
          display: flex;
          min-width: 0;
          align-items: flex-start;
          gap: 13px;
          padding: 20px;
          border: 1px solid #e0e9e2;
          border-radius: 17px;
          background: #fff;
          box-shadow: 0 7px 22px rgba(24, 57, 37, .045);
        }

        .clinic-profile-info-card > div {
          min-width: 0;
          padding-top: 3px;
        }

        .clinic-profile-info-card h3 {
          margin: 0 0 7px;
          color: #214832;
          font-size: 14px;
          font-weight: 760;
        }

        .clinic-profile-info-card p {
          margin: 0;
          color: #617468;
          font-size: 13px;
          line-height: 1.5;
        }

        .clinic-profile-location-card p + p {
          margin-top: 5px;
        }

        .clinic-profile-location-card p span {
          display: inline-block;
          min-width: 42px;
          margin-right: 7px;
          color: #89968d;
          font-size: 10px;
          font-weight: 750;
          text-transform: uppercase;
        }

        @media (max-width: 620px) {
          .clinics-patient-profile {
            padding-bottom: 20px;
          }

          .clinics-telemedicine-patient-profile {
            padding: 12px;
            border-radius: 22px;
          }

          .clinics-patient-profile .clinic-profile-hero {
            padding: 22px 18px;
            border-radius: 19px;
          }

          .clinics-patient-profile .clinic-profile-hero-main {
            align-items: flex-start;
            gap: 15px;
          }

          .clinics-patient-profile .clinic-profile-avatar {
            width: 76px;
            height: 76px;
          }

          .clinics-patient-profile .clinic-profile-sections {
            grid-template-columns: 1fr;
            gap: 11px;
            margin-top: 12px;
          }

          .clinic-profile-info-card {
            padding: 16px;
          }
        }

        .clinics-patient-booking {
          max-width: 900px;
          margin: 0 auto;
        }

        .clinics-patient-booking .clinics-profile-card,
        .clinics-patient-booking .clinics-booking-review {
          border: 1px solid #e0e9e2;
          border-radius: 18px;
          background: #fff;
          box-shadow: 0 7px 22px rgba(24, 57, 37, .05);
        }

        .clinics-patient-booking .clinics-section-title {
          margin-top: 28px;
          color: #214832;
          font-size: 19px;
        }

        .clinics-patient-booking .clinics-date-chip,
        .clinics-patient-booking .clinics-slot {
          border-radius: 13px;
        }

        .clinics-patient-booking .clinics-date-chip.active,
        .clinics-patient-booking .clinics-slot.active {
          border-color: #236a43;
          background: #eaf4ed;
          color: #1d5737;
        }

        .clinics-patient-booking .clinics-book-footer {
          border: 1px solid #dce8df;
          border-radius: 16px;
          background: rgba(255, 255, 255, .98);
          box-shadow: 0 10px 30px rgba(22, 61, 39, .1);
        }

        .clinics-patient-booking .clinics-book-footer .clinics-primary {
          border-radius: 11px;
          background: #1c6842;
        }

        .clinics-patient-appointments {
          max-width: 1100px;
          margin: 0 auto 28px;
          padding: clamp(20px, 3vw, 34px);
          border: 1px solid #e1ebe4;
          border-radius: 24px;
          background: #fff;
          box-shadow: 0 14px 36px rgba(27, 62, 40, .07);
        }

        .clinic-appointments-intro {
          margin: 0 0 28px;
        }

        .clinic-appointment-group {
          margin: 0 0 32px;
        }

        .clinic-appointment-tabs {
          display: flex;
          gap: 8px;
          margin: 0 0 22px;
          overflow-x: auto;
          padding: 2px 2px 10px;
          scrollbar-width: thin;
        }

        .clinic-appointment-tab {
          display: inline-flex;
          flex: 0 0 auto;
          align-items: center;
          gap: 9px;
          min-height: 42px;
          padding: 8px 14px;
          border: 1px solid #dce8df;
          border-radius: 999px;
          background: #fff;
          color: #355342;
          font: inherit;
          font-size: 14px;
          font-weight: 700;
          cursor: pointer;
          white-space: nowrap;
        }

        .clinic-appointment-tab.active {
          border-color: #1c6842;
          background: #1c6842;
          color: #fff;
        }

        .clinic-appointment-tab-count {
          display: inline-grid;
          min-width: 22px;
          height: 22px;
          padding: 0 5px;
          place-items: center;
          border-radius: 999px;
          background: #e7f1e9;
          color: #286343;
          font-size: 12px;
          line-height: 1;
        }

        .clinic-appointment-tab.active .clinic-appointment-tab-count {
          background: rgba(255, 255, 255, .2);
          color: #fff;
        }

        .clinic-appointment-tab:focus-visible {
          outline: 3px solid #8fc5a3;
          outline-offset: 2px;
        }

        @media (max-width: 620px) {
          .clinics-patient-appointments {
            padding: 20px 15px;
            border-radius: 19px;
          }
        }

        .clinic-appointment-group-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          margin-bottom: 14px;
        }

        .clinic-appointment-group-heading h3 {
          margin: 5px 0 0;
          color: #214832;
          font-size: 21px;
        }

        .clinic-appointment-group-heading > span {
          display: grid;
          width: 32px;
          height: 32px;
          place-items: center;
          border-radius: 50%;
          background: #e7f1e9;
          color: #286343;
          font-size: 12px;
          font-weight: 750;
        }

        .clinic-patient-appointment-card {
          padding: 18px;
          border: 1px solid #e1e9e3;
          border-radius: 17px;
          background: #fff;
          box-shadow: 0 6px 20px rgba(24, 57, 37, .045);
        }

        .clinic-appointment-heading {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .clinic-appointment-avatar {
          width: 46px;
          height: 46px;
        }

        .clinic-appointment-heading h3 {
          margin: 0;
          color: #1f402d;
          font-size: 15px;
        }

        .clinic-appointment-heading p {
          margin: 3px 0 0;
          color: #39704e;
          font-size: 12px;
        }

        .clinic-appointment-details {
          display: grid;
          gap: 9px;
          margin: 16px 0;
          padding: 13px 0;
          border-top: 1px solid #edf1ed;
          border-bottom: 1px solid #edf1ed;
        }

        .clinic-appointment-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }

        .clinic-appointment-fee {
          color: #1d432e;
          font-size: 16px;
          font-weight: 780;
        }

        .clinic-appointment-status {
          padding: 6px 9px;
          border-radius: 999px;
          background: #edf3ee;
          color: #53675a;
          font-size: 10px;
          font-weight: 750;
          text-transform: capitalize;
        }

        .clinic-appointment-status.approved,
        .clinic-appointment-status.confirmed,
        .clinic-appointment-status.scheduled {
          background: #e7f4eb;
          color: #286343;
        }

        .clinic-appointment-status.cancelled,
        .clinic-appointment-status.rejected {
          background: #f9ecea;
          color: #9a5147;
        }

        .clinic-payment-status {
          margin: 10px 0 0;
          color: #78847b;
          font-size: 11px;
        }

        @media (max-width: 900px) {
          .clinic-section-container {
            padding: 24px;
          }

          .clinic-section-heading {
            align-items: flex-start;
            flex-direction: column;
          }

          .clinic-system-filters {
            border-radius: 14px;
          }

          .clinic-directory-heading {
            flex-direction: row;
          }
        }

        @media (max-width: 760px) {
          .clinic-discovery-hero {
            min-height: 400px;
            padding: 36px;
          }

          .clinics-page-mobile .clinics-header,
          .clinics-page-clinics .clinics-header,
          .clinics-page-telemedicine .clinics-header {
            width: calc(100% - 30px);
            max-width: none;
            margin-bottom: 25px;
            padding: 20px 0 22px;
            grid-template-columns: 44px minmax(0, 1fr) 44px;
            gap: 12px;
          }

          .clinics-page-mobile .clinics-header h1,
          .clinics-page-clinics .clinics-header h1,
          .clinics-page-telemedicine .clinics-header h1 {
            font-size: 24px;
          }

          .clinics-page-mobile .clinics-back,
          .clinics-page-mobile .clinics-settings,
          .clinics-page-clinics .clinics-back,
          .clinics-page-clinics .clinics-settings,
          .clinics-page-telemedicine .clinics-back,
          .clinics-page-telemedicine .clinics-settings {
            width: 44px;
            height: 44px;
          }

          .clinics-page-mobile .clinics-back,
          .clinics-page-clinics .clinics-back,
          .clinics-page-telemedicine .clinics-back {
            border-radius: 15px;
          }

          .clinics-page-mobile .clinics-content,
          .clinics-page-clinics .clinics-content,
          .clinics-page-telemedicine .clinics-content {
            padding-right: 15px;
            padding-left: 15px;
          }
        }

        @media (max-width: 620px) {
          .clinic-discovery-hero::before {
            background-position: 62% center;
          }

          .clinics-page-telemedicine .clinic-discovery-hero::before {
            background-position: 62% center;
          }

          .clinic-discovery-hero::after {
            background: linear-gradient(90deg, rgba(10, 43, 29, .94), rgba(12, 49, 33, .82) 75%, rgba(14, 53, 36, .58));
          }

          .clinic-search-panel {
            grid-template-columns: 1fr;
            gap: 4px;
            margin-top: 20px;
            padding: 8px;
            border-radius: 14px;
          }

          .clinic-search-field {
            min-height: 45px;
            border-right: 0;
            border-bottom: 1px solid #e6ece7;
          }

          .clinic-find-button {
            min-height: 46px;
          }

          .clinic-hero-caption {
            right: 14px;
            bottom: 13px;
            padding: 7px 9px;
            font-size: 9px;
          }

          .clinic-specialty-section,
          .clinic-directory-section {
            margin: 0;
          }

          .clinic-section-container {
            padding: 17px;
            border-radius: 18px;
          }

          .clinic-specialty-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 8px;
          }

          .clinic-specialty-card {
            min-height: 98px;
            grid-template-columns: 32px minmax(0, 1fr);
            gap: 8px;
            padding: 12px 10px;
            border-radius: 13px;
          }

          .clinic-specialty-icon {
            width: 32px;
            height: 32px;
          }

          .clinic-specialty-name {
            font-size: 11px;
          }

          .clinic-specialty-count {
            font-size: 10px;
          }

          .clinic-system-filter {
            min-height: 32px;
            padding: 0 10px;
            font-size: 10px;
          }

          .clinic-directory-heading {
            align-items: flex-start;
          }

          .clinic-directory-heading h2 {
            font-size: 24px;
          }

          .clinic-results-count {
            padding: 6px 9px;
            font-size: 10px;
          }

          .clinic-directory-search {
            min-width: 100%;
            flex-basis: 100%;
          }

          .clinic-doctor-grid,
          .clinic-appointment-grid {
            grid-template-columns: 1fr;
          }

          .clinic-doctor-card-content {
            gap: 12px;
            padding: 18px 15px 15px;
          }

          .clinic-doctor-avatar {
            width: 58px;
            height: 58px;
          }

          .clinic-doctor-card-details {
            padding: 14px 15px 0;
          }

          .clinic-doctor-card-footer {
            align-items: flex-start;
            flex-direction: column;
            margin: 15px -15px 0;
            padding: 14px 15px 15px;
          }

          .clinic-doctor-actions {
            width: 100%;
            justify-content: stretch;
          }

          .clinic-profile-button,
          .clinic-book-button {
            min-height: 42px;
            flex: 1;
          }

          .clinics-patient-profile .clinics-telemedicine-doctor {
            grid-template-columns: 76px minmax(0, 1fr);
            gap: 14px;
            padding: 18px;
          }

          .clinics-patient-profile .clinics-telemedicine-doctor .clinics-avatar {
            width: 68px;
            height: 68px;
          }

          .clinics-patient-booking .clinics-book-footer {
            align-items: stretch;
            flex-direction: column;
          }
        }

        @media (max-width: 560px) {
          .clinics-page-mobile .clinics-header,
          .clinics-page-clinics .clinics-header,
          .clinics-page-telemedicine .clinics-header {
            padding-bottom: 18px;
            grid-template-columns: 38px minmax(0, 1fr) 38px;
            gap: 8px;
          }

          .clinics-page-mobile .clinics-header h1,
          .clinics-page-clinics .clinics-header h1,
          .clinics-page-telemedicine .clinics-header h1 {
            font-size: 19px;
            letter-spacing: -.35px;
          }

          .clinics-page-mobile .clinics-back,
          .clinics-page-mobile .clinics-settings,
          .clinics-page-clinics .clinics-back,
          .clinics-page-clinics .clinics-settings,
          .clinics-page-telemedicine .clinics-back,
          .clinics-page-telemedicine .clinics-settings {
            width: 38px;
            height: 38px;
          }

          .clinics-page-mobile .clinics-back,
          .clinics-page-clinics .clinics-back,
          .clinics-page-telemedicine .clinics-back {
            border-radius: 12px;
          }

          .clinic-discovery-hero {
            min-height: 430px;
            align-items: flex-start;
            margin-top: 0;
            padding: 30px 20px;
            border-radius: 20px;
          }

          .clinic-discovery-copy h2 {
            font-size: clamp(30px, 9vw, 39px);
            letter-spacing: -1.1px;
          }

          .clinic-discovery-copy > p {
            font-size: 13px;
          }
        }

        .clinic-booking-page {
          width: min(100%, 1080px);
          margin: 0 auto 36px;
          padding: clamp(20px, 3.2vw, 36px);
          border: 1px solid #e1ebe4;
          border-radius: 26px;
          background: #fbfdfb;
          box-shadow: 0 16px 42px rgba(27, 62, 40, .07);
        }

        .clinic-booking-intro {
          margin-bottom: 24px;
        }

        .clinic-booking-intro h2 {
          margin: 8px 0 6px;
          color: #173c28;
          font-size: clamp(25px, 3vw, 34px);
          letter-spacing: -.7px;
        }

        .clinic-booking-intro p,
        .clinic-booking-panel-heading p {
          margin: 0;
          color: #627568;
          line-height: 1.6;
        }

        .clinic-booking-doctor {
          display: flex;
          align-items: center;
          gap: 18px;
          padding: 18px;
          border: 1px solid #e2ebe5;
          border-radius: 20px;
          background: #fff;
        }

        .clinic-booking-doctor-photo {
          display: grid;
          width: 76px;
          height: 76px;
          flex: 0 0 76px;
          place-items: center;
          overflow: hidden;
          border-radius: 19px;
          background: #edf5ef;
          color: #39734d;
        }

        .clinic-booking-doctor-photo img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .clinic-booking-doctor-details {
          display: grid;
          min-width: 0;
          gap: 4px;
        }

        .clinic-booking-doctor-label,
        .clinic-booking-panel-heading > span {
          color: #64816d;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1px;
        }

        .clinic-booking-doctor-details h3 {
          margin: 0;
          color: #1c3e2b;
          font-size: 19px;
        }

        .clinic-booking-doctor-details p {
          margin: 0;
          color: #267041;
          font-size: 14px;
          font-weight: 700;
        }

        .clinic-booking-doctor-details > span:not(.clinic-booking-doctor-label) {
          color: #66776b;
          font-size: 12px;
          line-height: 1.5;
        }

        .clinic-booking-doctor-details .clinic-booking-doctor-location {
          display: inline-flex;
          align-items: center;
          gap: 5px;
        }

        .clinic-booking-doctor-fee {
          display: grid;
          gap: 5px;
          margin-left: auto;
          padding-left: 18px;
          border-left: 1px solid #e5ece7;
        }

        .clinic-booking-doctor-fee span {
          color: #687a6d;
          font-size: 12px;
        }

        .clinic-booking-doctor-fee strong {
          color: #1d5e36;
          font-size: 20px;
        }

        .clinic-booking-steps {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 10px;
          margin: 24px 0;
          padding: 0;
          list-style: none;
        }

        .clinic-telemedicine-steps {
          grid-template-columns: repeat(6, minmax(0, 1fr));
        }

        .clinic-booking-steps li {
          display: flex;
          align-items: center;
          gap: 9px;
          min-width: 0;
          color: #829087;
          font-size: 12px;
        }

        .clinic-booking-steps li > span {
          display: grid;
          width: 30px;
          height: 30px;
          flex: 0 0 30px;
          place-items: center;
          border: 1px solid #d5e0d8;
          border-radius: 50%;
          background: #fff;
          color: #687a6d;
          font-weight: 800;
        }

        .clinic-booking-steps li strong {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          font-weight: 700;
        }

        .clinic-booking-steps li.active {
          color: #185b32;
        }

        .clinic-booking-steps li.active > span,
        .clinic-booking-steps li.complete > span {
          border-color: #207543;
          background: #207543;
          color: #fff;
        }

        .clinic-booking-step-panel {
          min-height: 250px;
          padding: clamp(18px, 2.5vw, 28px);
          border: 1px solid #e3ebe5;
          border-radius: 20px;
          background: #fff;
        }

        .clinic-booking-panel-heading {
          margin-bottom: 22px;
        }

        .clinic-booking-panel-heading h3 {
          margin: 5px 0 6px;
          color: #1c3e2b;
          font-size: 21px;
        }

        .clinic-booking-panel-heading p {
          font-size: 13px;
        }

        .clinic-booking-date-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
          gap: 11px;
        }

        .clinic-booking-date,
        .clinic-booking-slot {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 5px;
          min-height: 72px;
          flex-direction: column;
          border: 1px solid #dce7df;
          border-radius: 14px;
          background: #fff;
          color: #244b32;
          cursor: pointer;
          transition: border-color .16s ease, background .16s ease, color .16s ease, transform .16s ease;
        }

        .clinic-booking-date:hover,
        .clinic-booking-slot:hover {
          border-color: #378153;
          transform: translateY(-1px);
        }

        .clinic-booking-date > span {
          color: #6c7f71;
          font-size: 11px;
        }

        .clinic-booking-date strong {
          font-size: 15px;
        }

        .clinic-booking-date small {
          color: #687a6d;
          font-size: 12px;
        }

        .clinic-booking-date.active,
        .clinic-booking-slot.active {
          border-color: #207543;
          background: #207543;
          color: #fff;
        }

        .clinic-booking-date.active > span,
        .clinic-booking-date.active small {
          color: #e0f0e5;
        }

        .clinic-booking-date:disabled,
        .clinic-booking-slot:disabled {
          cursor: not-allowed;
          opacity: .55;
          transform: none;
        }

        .clinic-booking-slot-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
          gap: 10px;
        }

        .clinic-booking-slot {
          min-height: 54px;
          flex-direction: row;
          font-size: 13px;
          font-weight: 750;
        }

        .clinic-booking-empty {
          display: flex;
          align-items: center;
          gap: 13px;
          padding: 18px;
          border: 1px solid #e6ece7;
          border-radius: 14px;
          background: #f7faf7;
          color: #54705d;
        }

        .clinic-booking-empty p {
          margin: 0;
          line-height: 1.55;
        }

        .clinic-booking-patient-details {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
          gap: 12px;
        }

        .clinic-booking-patient-details > div {
          display: grid;
          gap: 6px;
          min-width: 0;
          padding: 15px;
          border: 1px solid #e5ece7;
          border-radius: 13px;
          background: #fbfdfb;
        }

        .clinic-booking-patient-details span,
        .clinic-booking-summary span {
          color: #718075;
          font-size: 12px;
        }

        .clinic-booking-patient-details strong,
        .clinic-booking-summary strong {
          overflow-wrap: anywhere;
          color: #244b32;
          font-size: 14px;
        }

        .clinic-booking-no-profile,
        .clinic-booking-profile-status,
        .clinic-booking-profile-error,
        .clinic-booking-retry-note {
          margin: 0;
          padding: 14px 16px;
          border-radius: 12px;
          background: #f5f8f5;
          color: #607466;
          line-height: 1.55;
        }

        .clinic-booking-profile-error,
        .clinic-booking-error {
          border: 1px solid #f0d1cb;
          background: #fff7f5;
          color: #a34537;
        }

        .clinic-booking-summary {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          border: 1px solid #e4ece6;
          border-radius: 15px;
          overflow: hidden;
        }

        .clinic-booking-summary > div {
          display: grid;
          gap: 6px;
          padding: 15px 17px;
          border-bottom: 1px solid #e9efeb;
        }

        .clinic-booking-summary > div:nth-child(odd) {
          border-right: 1px solid #e9efeb;
        }

        .clinic-booking-summary > .clinic-booking-total {
          grid-column: 1 / -1;
          display: flex;
          align-items: center;
          justify-content: space-between;
          border: 0;
          background: #f0f7f1;
        }

        .clinic-booking-total strong {
          color: #185b32;
          font-size: 18px;
        }

        .clinic-booking-retry-note {
          margin-top: 14px;
          border: 1px solid #d9e8dc;
          background: #f2f8f3;
          color: #315d3d;
          font-size: 13px;
        }

        .clinic-booking-error,
        .clinic-booking-message {
          margin-top: 14px;
          padding: 13px 15px;
          border: 1px solid #e9d8bd;
          border-radius: 12px;
          background: #fffaf1;
          color: #805c24;
          line-height: 1.5;
        }

        .clinic-booking-message {
          border-color: #cfe4d3;
          background: #f0f8f1;
          color: #28603a;
        }

        .clinic-booking-actions {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-top: 20px;
        }

        .clinic-booking-back,
        .clinic-booking-continue {
          display: inline-flex;
          min-height: 48px;
          align-items: center;
          justify-content: center;
          gap: 7px;
          padding: 0 19px;
          border: 1px solid #d7e3da;
          border-radius: 13px;
          background: #fff;
          color: #315840;
          font-weight: 750;
        }

        .clinic-booking-continue {
          min-width: 150px;
          border-color: #207543;
          background: #207543;
          color: #fff;
        }

        .clinic-booking-back:disabled,
        .clinic-booking-continue:disabled {
          cursor: not-allowed;
          opacity: .55;
        }

        .clinic-booking-confirmation {
          width: min(100%, 760px);
          margin: 0 auto 36px;
          padding: clamp(22px, 4vw, 42px);
          border: 1px solid #dfeae2;
          border-radius: 26px;
          background: #fff;
          box-shadow: 0 16px 42px rgba(27, 62, 40, .07);
          text-align: center;
        }

        .clinic-booking-confirmation-icon {
          display: grid;
          width: 66px;
          height: 66px;
          margin: 0 auto 18px;
          place-items: center;
          border-radius: 50%;
          background: #eaf5ec;
          color: #207543;
        }

        .clinic-booking-confirmation h2 {
          margin: 8px 0;
          color: #1c3e2b;
          font-size: clamp(25px, 4vw, 34px);
        }

        .clinic-booking-confirmation > p {
          margin: 0 auto 22px;
          max-width: 540px;
          color: #66786c;
          line-height: 1.6;
        }

        .clinic-booking-confirmation-details {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
          padding: 17px;
          border: 1px solid #e4ece6;
          border-radius: 16px;
          text-align: left;
        }

        .clinic-booking-confirmation-details > div {
          display: grid;
          gap: 5px;
          padding: 8px;
        }

        .clinic-booking-confirmation-details span {
          color: #718075;
          font-size: 12px;
        }

        .clinic-booking-confirmation-details strong {
          overflow-wrap: anywhere;
          color: #244b32;
          font-size: 14px;
        }

        .clinic-booking-confirmation-actions {
          display: flex;
          justify-content: center;
          gap: 11px;
          margin-top: 22px;
        }

        @media (max-width: 680px) {
          .clinic-booking-page {
            padding: 19px 15px;
            border-radius: 20px;
          }

          .clinic-booking-doctor {
            align-items: flex-start;
            flex-wrap: wrap;
            gap: 13px;
            padding: 14px;
          }

          .clinic-booking-doctor-photo {
            width: 62px;
            height: 62px;
            flex-basis: 62px;
            border-radius: 15px;
          }

          .clinic-booking-doctor-details {
            flex: 1;
          }

          .clinic-booking-doctor-fee {
            width: 100%;
            grid-template-columns: 1fr auto;
            align-items: center;
            margin: 2px 0 0;
            padding: 12px 0 0;
            border-top: 1px solid #e5ece7;
            border-left: 0;
          }

          .clinic-booking-steps {
            gap: 6px;
          }

          .clinic-telemedicine-steps {
            grid-template-columns: repeat(3, minmax(0, 1fr));
          }

          .clinic-booking-steps li {
            flex-direction: column;
            align-items: flex-start;
            gap: 5px;
            font-size: 10px;
          }

          .clinic-booking-steps li strong {
            max-width: 100%;
            white-space: normal;
          }

          .clinic-booking-date-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .clinic-booking-summary,
          .clinic-booking-confirmation-details {
            grid-template-columns: 1fr;
          }

          .clinic-booking-summary > div:nth-child(odd) {
            border-right: 0;
          }

          .clinic-booking-actions,
          .clinic-booking-confirmation-actions {
            flex-direction: column-reverse;
            align-items: stretch;
          }

          .clinic-booking-back,
          .clinic-booking-continue {
            width: 100%;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .clinics-service-card,
          .clinics-doctor-card,
          .clinics-place-card,
          .clinics-arrow svg,
          .clinics-service-visual img,
          .clinic-specialty-card,
          .clinic-doctor-card,
          .clinic-find-button,
          .clinic-book-button,
          .clinic-booking-date,
          .clinic-booking-slot {
            transition: none;
          }
        }
      `}</style>

      <Navbar />

      {view !== "hub" && (
        <header className="clinics-header">
          <button
            className="clinics-back"
            type="button"
            onClick={handleBack}
            disabled={view === "book" && bookingLoading}
            aria-label="Go back"
            title="Go back"
          >
            {view === "mobile" || view === "clinics" || view === "telemedicine" ? (
              <ArrowLeft size={20} aria-hidden="true" />
            ) : (
              <ChevronLeft size={24} aria-hidden="true" />
            )}
          </button>

          <h1>{headerTitle()}</h1>

          {view === "telemedicine" || view === "clinics" || view === "mobile" ? (
            <button
              className="clinics-settings"
              type="button"
              onClick={() => {
                setAppointmentOrigin(
                  view === "telemedicine"
                    ? "telemedicine"
                    : view === "mobile"
                      ? "mobile"
                      : "clinics",
                );
                setView("appointments");
              }}
              aria-label={view === "telemedicine" ? "My Telemedicine Appointments" : "My appointments"}
              title={view === "telemedicine" ? "My Telemedicine Appointments" : "My appointments"}
            >
              <CalendarDays size={20} />
            </button>
          ) : (
            <div aria-hidden="true" />
          )}
        </header>
      )}

      <main
        className={
          view === "hub"
            ? "clinics-content clinics-content-hub"
            : "clinics-content"
        }
      >
        {view === "hub" && (
          <>
            <section
              className="clinics-hero"
              aria-label="Connected Healthcare Services banner"
              aria-busy={medihubBannerStatus === "loading"}
            >
              {medihubBannerUrl && medihubBannerStatus !== "error" && (
                <img
                  src={medihubBannerUrl}
                  alt="Connected Healthcare Services"
                  width={1774}
                  height={887}
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  onLoad={() => setMedihubBannerStatus("ready")}
                  onError={() => {
                    console.error(
                      `Failed to load MediHub hero banner from Supabase Storage: ${MEDIHUB_HERO_BANNER}`,
                    );
                    setMedihubBannerStatus("error");
                  }}
                />
              )}
            </section>

            <section className="clinics-services" id="medihub-services">
              <div className="clinics-services-heading">
                <span>CARE THAT FITS YOUR NEEDS</span>
                <h2>Explore MediHub services</h2>
                <p>Choose a service to find the healthcare support you need.</p>
              </div>
              {services.map((service) => {
                const Icon = service.icon;

                return (
                  <button
                    key={service.title}
                    id={
                      service.view === "hospitals"
                        ? "medihub-hospitals"
                        : undefined
                    }
                    type="button"
                    className={`clinics-service-card ${service.className}`}
                    onClick={() => {
                      if (service.view === "labs") {
                        navigate('/clinics/labs');
                      } else if (service.view === "hospitals") {
                        navigate('/clinics/hospitals');
                      } else if (service.view === "pharmacy") {
                        navigate("/pharmacy");
                      } else {
                        if (service.view === "telemedicine") {
                          setSearch("");
                          setFilter("All");
                          setSelectedTelemedicineSpecialty("");
                        }
                        setView(service.view);
                      }
                    }}
                  >
                    <span className="clinics-service-visual">
                      <img
                        src={service.image}
                        alt={service.imageAlt}
                        loading="lazy"
                        decoding="async"
                      />
                      <span className="clinics-service-icon" aria-hidden="true">
                        <Icon size={19} />
                      </span>
                    </span>

                    <span className="clinics-service-info">
                      <h2>{service.title}</h2>
                      <p>{service.description}</p>
                    </span>

                    <span className="clinics-arrow">
                      Explore <ChevronRight size={16} aria-hidden="true" />
                    </span>
                  </button>
                );
              })}
            </section>
          </>
        )}

        {view === "mobile" && (
          <MobileClinicsExperience />
        )}
        {view === "clinics" && (
          <>
            <section className="clinic-discovery-hero" aria-labelledby="clinic-hero-title">
              <div className="clinic-discovery-copy">
                <span className="clinic-eyebrow">IN-PERSON CARE, MADE EASIER</span>
                <h2 id="clinic-hero-title">Find the Right Doctor for Your Health</h2>
                <p>Explore verified doctors by specialty, compare consultation fees and choose from real upcoming clinic appointments.</p>
                <div className="clinic-search-panel">
                  <label className="clinic-search-field">
                    <MapPin size={19} aria-hidden="true" />
                    <span className="clinic-sr-only">Search clinics by city or state</span>
                    <input
                      value={clinicLocationSearch}
                      onChange={(event) => setClinicLocationSearch(event.target.value)}
                      placeholder="City or state"
                    />
                  </label>
                  <label className="clinic-search-field">
                    <Search size={19} aria-hidden="true" />
                    <span className="clinic-sr-only">Search doctors or specialties</span>
                    <input
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Doctor or specialty"
                    />
                  </label>
                  <button
                    className="clinic-find-button"
                    type="button"
                    onClick={() => scrollToHubSection("clinic-directory")}
                  >
                    Find Doctors <ChevronRight size={17} aria-hidden="true" />
                  </button>
                </div>
              </div>
              <span className="clinic-hero-caption">
                <ShieldCheck size={16} aria-hidden="true" />
                Browse verified in-person care
              </span>
            </section>

            <div className="clinic-section-container">
            <section className="clinic-specialty-section" aria-labelledby="clinic-specialties-title">
              <div className="clinic-section-heading">
                <div>
                  <span className="clinic-eyebrow clinic-eyebrow-green">START WITH A SPECIALTY</span>
                  <h2 id="clinic-specialties-title">Find Your Specialist</h2>
                  <p>Choose from specialties listed by verified in-person doctors.</p>
                </div>
                <div className="clinic-system-filters" aria-label="Filter by medical system">
                  {CLINIC_FILTERS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      className={`clinic-system-filter${clinicFilter === item ? " active" : ""}`}
                      aria-pressed={clinicFilter === item}
                      onClick={() => {
                        setClinicFilter(item);
                        setSelectedClinicSpecialty("");
                      }}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
              {clinicSpecialties.length > 0 ? (
                <div className="clinic-specialty-grid">
                  {clinicSpecialties.map((specialty) => {
                    const count = clinicSystemDoctors.filter(
                      (doctor) => doctor.primarySpecialty?.trim() === specialty,
                    ).length;
                    const active = selectedClinicSpecialty === specialty;
                    return (
                      <button
                        key={specialty}
                        type="button"
                        className={`clinic-specialty-card${active ? " active" : ""}`}
                        aria-pressed={active}
                        onClick={() => setSelectedClinicSpecialty(active ? "" : specialty)}
                      >
                        <span className="clinic-specialty-icon"><Stethoscope size={19} aria-hidden="true" /></span>
                        <span className="clinic-specialty-name">{specialty}</span>
                        <span className="clinic-specialty-count">{count} {count === 1 ? "doctor" : "doctors"}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="clinic-specialty-empty">
                  {isLoadingDoctors || doctorLoadError
                    ? "Specialties will appear when clinic doctor records are available."
                    : "No specialties are listed for the selected medical system yet."}
                </p>
              )}
            </section>

            </div>
            <div className="clinic-section-container">
            <section className="clinic-directory-section" id="clinic-directory" aria-labelledby="clinic-directory-title">
              <div className="clinic-section-heading clinic-directory-heading">
                <div>
                  <span className="clinic-eyebrow clinic-eyebrow-green">YOUR IN-PERSON CARE</span>
                  <h2 id="clinic-directory-title">Nearby Clinics &amp; Doctors</h2>
                  <p>Review doctor credentials, location and actual upcoming appointment slots.</p>
                </div>
                <span className="clinic-results-count">
                  {isLoadingDoctors ? "Loading" : `${filteredClinicDoctors.length} ${filteredClinicDoctors.length === 1 ? "doctor" : "doctors"}`}
                </span>
              </div>

              <div className="clinic-directory-tools">
                <label className="clinic-directory-search">
                  <Search size={18} aria-hidden="true" />
                  <span className="clinic-sr-only">Search doctors and specialties</span>
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search doctor or specialty"
                  />
                </label>
                <label className="clinic-directory-search">
                  <MapPin size={18} aria-hidden="true" />
                  <span className="clinic-sr-only">Filter by city or state</span>
                  <input
                    value={clinicLocationSearch}
                    onChange={(event) => setClinicLocationSearch(event.target.value)}
                    placeholder="Filter by city or state"
                  />
                </label>
                {selectedClinicSpecialty && (
                  <button
                    className="clinic-clear-specialty"
                    type="button"
                    onClick={() => setSelectedClinicSpecialty("")}
                  >
                    {selectedClinicSpecialty} <span aria-hidden="true">×</span>
                  </button>
                )}
              </div>

              {directoryStatus ?? (filteredClinicDoctors.length === 0 ? (
                <div className="clinic-directory-empty">
                  <span className="clinic-empty-icon"><Stethoscope size={24} aria-hidden="true" /></span>
                  <h3>No clinic doctors found</h3>
                  <p>Try another specialty, medical system or location.</p>
                  {(search || clinicLocationSearch || selectedClinicSpecialty) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearch("");
                        setClinicLocationSearch("");
                        setSelectedClinicSpecialty("");
                      }}
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              ) : (
                <div className="clinic-doctor-grid">
                  {filteredClinicDoctors.map((doctor) => {
                    const nextSlot = getUpcomingSlotsInIST(
                      doctor.availability.filter((slot) => slot.practice_type === "clinic"),
                    )[0];
                    const location = [doctor.city, doctor.state].filter(Boolean).join(", ");
                    return (
                      <article key={doctor.id} className="clinic-doctor-card">
                        <div className="clinic-doctor-card-content">
                          <span className="clinic-doctor-avatar">
                            {doctor.profilePhotoUrl ? (
                              <img
                                src={doctor.profilePhotoUrl}
                                alt=""
                                loading="lazy"
                                decoding="async"
                              />
                            ) : (
                              <UserRound size={34} aria-hidden="true" />
                            )}
                          </span>
                          <div className="clinic-doctor-identity">
                            <div className="clinic-doctor-labels">
                              <span className="clinic-doctor-system">{medicalSystemLabel(doctor.medicalSystem)}</span>
                              <span className="clinic-verified">
                                <ShieldCheck size={14} aria-hidden="true" />
                                {verificationLabel(doctor.verificationStatus)}
                              </span>
                            </div>
                            <h3>{doctorName(doctor)}</h3>
                            <p className="clinic-doctor-specialty">{doctorSpecialty(doctor)}</p>
                          </div>
                        </div>
                        <div className="clinic-doctor-card-details">
                          <div className="clinic-doctor-qualification-row">
                            <span className="clinic-credential-icon"><GraduationCap size={17} aria-hidden="true" /></span>
                            <div>
                              <small>Qualifications</small>
                              <p className="clinic-doctor-qualification">{doctorQualifications(doctor)}</p>
                            </div>
                          </div>
                          <div className="clinic-doctor-facts">
                            <span><MapPin size={15} aria-hidden="true" /><span>{location || "Location not provided"}</span></span>
                            <span><BriefcaseBusiness size={15} aria-hidden="true" /><span>{doctor.yearsOfExperience} {doctor.yearsOfExperience === 1 ? "year" : "years"} experience</span></span>
                          </div>
                          {nextSlot && (
                            <div className="clinic-availability available">
                              <span className="clinic-availability-dot" aria-hidden="true" />
                              <span>
                                <small>Next available</small>
                                <strong>{appointmentDateLabel(nextSlot.slot_date)} · {formatSlotTime(nextSlot.start_time)}</strong>
                              </span>
                            </div>
                          )}
                          <div className="clinic-doctor-card-footer">
                            <span className="clinic-doctor-fee">
                              <small>Consultation fee</small>
                              <strong>{formatFee(doctor.consultationFee)}</strong>
                            </span>
                            <div className="clinic-doctor-actions">
                              <button
                                className="clinic-profile-button"
                                type="button"
                                onClick={() => openDoctorProfile(doctor, "clinic")}
                              >
                                View Profile
                              </button>
                              <button
                                className="clinic-book-button"
                                type="button"
                                onClick={() => openBooking(doctor, "clinic")}
                              >
                                <CalendarDays size={15} aria-hidden="true" />
                                Book Appointment
                              </button>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ))}
            </section>
            </div>
          </>
        )}

        {view === "telemedicine" && (
          <>
            <section className="clinic-discovery-hero" aria-labelledby="telemedicine-hero-title">
              <div className="clinic-discovery-copy">
                <span className="clinic-eyebrow">QUALIFIED CARE, FROM HOME</span>
                <h2 id="telemedicine-hero-title">Consult Doctors Online</h2>
                <p>Connect with qualified doctors from the comfort of your home.</p>
                <div className="clinic-search-panel">
                  <label className="clinic-search-field">
                    <Search size={19} aria-hidden="true" />
                    <span className="clinic-sr-only">Search telemedicine doctors and specialties</span>
                    <input
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Search doctors, specialties..."
                    />
                  </label>
                  <label className="clinic-search-field">
                    <Stethoscope size={19} aria-hidden="true" />
                    <span className="clinic-sr-only">Filter by telemedicine specialty</span>
                    <select
                      value={selectedTelemedicineSpecialty}
                      onChange={(event) => setSelectedTelemedicineSpecialty(event.target.value)}
                    >
                      <option value="">All specialties</option>
                      {telemedicineSpecialties.map((specialty) => (
                        <option key={specialty} value={specialty}>{specialty}</option>
                      ))}
                    </select>
                  </label>
                  <button
                    className="clinic-find-button"
                    type="button"
                    onClick={() => scrollToHubSection("telemedicine-directory")}
                  >
                    Find Online Doctors <ChevronRight size={17} aria-hidden="true" />
                  </button>
                </div>
              </div>
              <span className="clinic-hero-caption">
                <Video size={16} aria-hidden="true" />
                Online consultations with verified doctors
              </span>
            </section>

            <div className="clinic-section-container">
              <section className="clinic-specialty-section" aria-labelledby="telemedicine-specialties-title">
                <div className="clinic-section-heading">
                  <div>
                    <span className="clinic-eyebrow clinic-eyebrow-green">START WITH A SPECIALTY</span>
                    <h2 id="telemedicine-specialties-title">Find Your Specialist</h2>
                    <p>Choose from specialties listed by verified telemedicine doctors.</p>
                  </div>
                  <div className="clinic-system-filters" aria-label="Filter by medical system">
                    {FILTERS.map((item) => (
                      <button
                        key={item}
                        type="button"
                        className={`clinic-system-filter${filter === item ? " active" : ""}`}
                        aria-pressed={filter === item}
                        onClick={() => {
                          setFilter(item);
                          setSelectedTelemedicineSpecialty("");
                        }}
                      >
                        {item === "All" ? "All Systems" : item}
                      </button>
                    ))}
                  </div>
                </div>
                {telemedicineSpecialties.length > 0 ? (
                  <div className="clinic-specialty-grid">
                    {telemedicineSpecialties.map((specialty) => {
                      const count = telemedicineSystemDoctors.filter(
                        (doctor) => doctor.primarySpecialty?.trim() === specialty,
                      ).length;
                      const active = selectedTelemedicineSpecialty === specialty;
                      return (
                        <button
                          key={specialty}
                          type="button"
                          className={`clinic-specialty-card${active ? " active" : ""}`}
                          aria-pressed={active}
                          onClick={() => setSelectedTelemedicineSpecialty(active ? "" : specialty)}
                        >
                          <span className="clinic-specialty-icon"><Stethoscope size={19} aria-hidden="true" /></span>
                          <span className="clinic-specialty-name">{specialty}</span>
                          <span className="clinic-specialty-count">{count} {count === 1 ? "doctor" : "doctors"}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="clinic-specialty-empty">
                    {isLoadingDoctors || doctorLoadError
                      ? "Specialties will appear when telemedicine doctor records are available."
                      : "No specialties are listed for the selected medical system yet."}
                  </p>
                )}
              </section>
            </div>

            <div className="clinic-section-container">
              <section className="clinic-directory-section" id="telemedicine-directory" aria-labelledby="telemedicine-directory-title">
                <div className="clinic-section-heading clinic-directory-heading">
                  <div>
                    <span className="clinic-eyebrow clinic-eyebrow-green">ONLINE CARE, ON YOUR SCHEDULE</span>
                    <h2 id="telemedicine-directory-title">Find Online Doctors</h2>
                    <p>Review doctor credentials, consultation fees and upcoming appointment times.</p>
                  </div>
                  <span className="clinic-results-count">
                    {isLoadingDoctors ? "Loading" : `${filteredDoctors.length} ${filteredDoctors.length === 1 ? "doctor" : "doctors"}`}
                  </span>
                </div>

                {selectedTelemedicineSpecialty && (
                  <div className="clinic-directory-tools">
                    <button
                      className="clinic-clear-specialty"
                      type="button"
                      onClick={() => setSelectedTelemedicineSpecialty("")}
                    >
                      {selectedTelemedicineSpecialty} <span aria-hidden="true">×</span>
                    </button>
                  </div>
                )}

                {telemedicineAvailabilityLoadError && !directoryStatus && (
                  <div className="clinic-directory-warning" role="alert">
                    <p>
                      Doctor profiles loaded, but telemedicine availability could not be fetched.
                      Appointment times may be unavailable.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setIsLoadingDoctors(true);
                        setReloadDoctorsKey((key) => key + 1);
                      }}
                    >
                      Retry loading
                    </button>
                  </div>
                )}

                {directoryStatus ?? (filteredDoctors.length === 0 ? (
                  <div className="clinic-directory-empty">
                    <span className="clinic-empty-icon"><Video size={24} aria-hidden="true" /></span>
                    <h3>
                      {telemedicineDoctors.length === 0
                        ? "No approved telemedicine doctors available"
                        : "No online doctors match your filters"}
                    </h3>
                    <p>
                      {telemedicineDoctors.length === 0
                        ? "No approved doctors offering telemedicine were returned."
                        : "Try a different doctor search, specialty or medical system."}
                    </p>
                    {(search || selectedTelemedicineSpecialty || filter !== "All") && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearch("");
                          setSelectedTelemedicineSpecialty("");
                          setFilter("All");
                        }}
                      >
                        Clear filters
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="clinic-doctor-grid">
                    {filteredDoctors.map((doctor) => {
                      const nextSlot = getUpcomingSlotsInIST(
                        doctor.availability.filter((slot) =>
                          slotSupportsPracticeMode(slot, "telemedicine"),
                        ),
                      )[0];
                      const location = [doctor.city, doctor.state].filter(Boolean).join(", ");
                      return (
                        <article key={doctor.id} className="clinic-doctor-card">
                          <div className="clinic-doctor-card-content">
                            <span className="clinic-doctor-avatar">
                              {doctor.profilePhotoUrl ? (
                                <img
                                  src={doctor.profilePhotoUrl}
                                  alt=""
                                  loading="lazy"
                                  decoding="async"
                                />
                              ) : (
                                <UserRound size={34} aria-hidden="true" />
                              )}
                            </span>
                            <div className="clinic-doctor-identity">
                              <div className="clinic-doctor-labels">
                                <span className="clinic-doctor-system">{medicalSystemLabel(doctor.medicalSystem)}</span>
                                <span className="clinic-verified">
                                  <ShieldCheck size={14} aria-hidden="true" />
                                  {verificationLabel(doctor.verificationStatus)}
                                </span>
                              </div>
                              <h3>{doctorName(doctor)}</h3>
                              <p className="clinic-doctor-specialty">{doctorSpecialty(doctor)}</p>
                            </div>
                          </div>
                          <div className="clinic-doctor-card-details">
                            {(doctor.primaryDegree?.trim() ||
                              doctor.pgQualification?.trim() ||
                              doctor.additionalQualifications?.trim()) && (
                                <div className="clinic-doctor-qualification-row">
                                  <span className="clinic-credential-icon"><GraduationCap size={17} aria-hidden="true" /></span>
                                  <div>
                                    <small>Qualifications</small>
                                    <p className="clinic-doctor-qualification">{doctorQualifications(doctor)}</p>
                                  </div>
                                </div>
                              )}
                            <div className="clinic-doctor-facts">
                              {location && (
                                <span><MapPin size={15} aria-hidden="true" /><span>{location}</span></span>
                              )}
                              {Number.isFinite(doctor.yearsOfExperience) && (
                                <span>
                                  <BriefcaseBusiness size={15} aria-hidden="true" />
                                  <span>{doctor.yearsOfExperience} {doctor.yearsOfExperience === 1 ? "year" : "years"} experience</span>
                                </span>
                              )}
                              <span><Video size={15} aria-hidden="true" /><span>Telemedicine</span></span>
                            </div>
                            {nextSlot && (
                              <div className="clinic-availability available">
                                <span className="clinic-availability-dot" aria-hidden="true" />
                                <span>
                                  <small>Next available</small>
                                  <strong>{appointmentDateLabel(nextSlot.slot_date)} · {formatClinicSlotTime(nextSlot.start_time)} IST</strong>
                                </span>
                              </div>
                            )}
                            {!nextSlot && (
                              <p className="clinic-doctor-availability-note">
                                {doctor.availabilityLoadError
                                  ? "Appointment availability could not be loaded."
                                  : "No upcoming telemedicine slots."}
                              </p>
                            )}
                            <div className="clinic-doctor-card-footer">
                              <span className="clinic-doctor-fee">
                                <small>Consultation fee</small>
                                <strong>{formatFee(doctor.consultationFee)}</strong>
                              </span>
                              <div className="clinic-doctor-actions">
                                <button
                                  className="clinic-profile-button"
                                  type="button"
                                  onClick={() => openDoctorProfile(doctor, "telemedicine")}
                                >
                                  View Profile
                                </button>
                                <button
                                  className="clinic-book-button"
                                  type="button"
                                  onClick={() => openBooking(doctor, "telemedicine")}
                                >
                                  <CalendarDays size={15} aria-hidden="true" />
                                  Book Appointment
                                </button>
                              </div>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                ))}
              </section>
            </div>

          </>
        )}

        {view === "doctor" && selectedDoctor && (
          selectedDoctor.activePracticeType === "clinic" ? (
            <div className="clinics-clinic-profile clinics-patient-profile">
              <section className="clinic-profile-hero">
                <div className="clinic-profile-hero-main">
                  <span className="clinic-profile-avatar">
                    {selectedDoctor.profilePhotoUrl ? (
                      <img
                        src={selectedDoctor.profilePhotoUrl}
                        alt=""
                        loading="eager"
                        fetchPriority="high"
                        decoding="async"
                      />
                    ) : (
                      <UserRound size={46} aria-hidden="true" />
                    )}
                  </span>
                  <div className="clinic-profile-hero-copy">
                    <span className="clinic-profile-overview-label">Doctor overview</span>
                    {selectedDoctor.medicalSystem?.trim() && (
                      <div className="clinic-profile-badges">
                        <span className="clinic-profile-system">{medicalSystemLabel(selectedDoctor.medicalSystem)}</span>
                      </div>
                    )}
                    {selectedDoctor.name?.trim() && <h2>{selectedDoctor.name.trim()}</h2>}
                    {selectedDoctor.primarySpecialty?.trim() && (
                      <p className="clinic-profile-specialty">{selectedDoctor.primarySpecialty.trim()}</p>
                    )}
                    {(selectedDoctor.primaryDegree?.trim() ||
                      selectedDoctor.pgQualification?.trim() ||
                      selectedDoctor.additionalQualifications?.trim()) && (
                        <p className="clinic-profile-overview-qualification">
                          {doctorQualifications(selectedDoctor)}
                        </p>
                      )}
                  </div>
                </div>
              </section>

              <div className="clinic-profile-sections">
                {Number.isFinite(selectedDoctor.yearsOfExperience) && (
                  <section className="clinic-profile-info-card">
                    <span className="clinic-profile-panel-icon"><BriefcaseBusiness size={19} aria-hidden="true" /></span>
                    <div>
                      <h3>Experience</h3>
                      <p>{selectedDoctor.yearsOfExperience} {selectedDoctor.yearsOfExperience === 1 ? "year" : "years"}</p>
                    </div>
                  </section>
                )}
                {(selectedDoctor.city?.trim() || selectedDoctor.state?.trim()) && (
                  <section className="clinic-profile-info-card clinic-profile-location-card">
                    <span className="clinic-profile-panel-icon"><MapPin size={19} aria-hidden="true" /></span>
                    <div>
                      <h3>Clinic / Hospital Information</h3>
                      {selectedDoctor.city?.trim() && (
                        <p><span>City</span>{selectedDoctor.city.trim()}</p>
                      )}
                      {selectedDoctor.state?.trim() && (
                        <p><span>State</span>{selectedDoctor.state.trim()}</p>
                      )}
                    </div>
                  </section>
                )}
                {Number.isFinite(selectedDoctor.consultationFee) && selectedDoctor.consultationFee > 0 && (
                  <section className="clinic-profile-info-card">
                    <span className="clinic-profile-panel-icon"><Banknote size={19} aria-hidden="true" /></span>
                    <div>
                      <h3>Consultation Fee</h3>
                      <p>{formatFee(selectedDoctor.consultationFee)}</p>
                    </div>
                  </section>
                )}
              </div>
            </div>
          ) : (
            <div className="clinics-clinic-profile clinics-patient-profile clinics-telemedicine-patient-profile">
              <section className="clinic-profile-hero">
                <div className="clinic-profile-hero-main">
                  <span className="clinic-profile-avatar">
                    {selectedDoctor.profilePhotoUrl ? (
                      <img
                        src={selectedDoctor.profilePhotoUrl}
                        alt=""
                        loading="eager"
                        fetchPriority="high"
                        decoding="async"
                      />
                    ) : (
                      <UserRound size={46} aria-hidden="true" />
                    )}
                  </span>
                  <div className="clinic-profile-hero-copy">
                    <span className="clinic-profile-overview-label">Doctor overview · Telemedicine</span>
                    <div className="clinic-profile-badges">
                      <span className="clinic-profile-system">{medicalSystemLabel(selectedDoctor.medicalSystem)}</span>
                    </div>
                    {selectedDoctor.name?.trim() && <h2>{selectedDoctor.name.trim()}</h2>}
                    {selectedDoctor.primarySpecialty?.trim() && (
                      <p className="clinic-profile-specialty">{selectedDoctor.primarySpecialty.trim()}</p>
                    )}
                    {(selectedDoctor.primaryDegree?.trim() ||
                      selectedDoctor.pgQualification?.trim() ||
                      selectedDoctor.additionalQualifications?.trim()) && (
                        <p className="clinic-profile-overview-qualification">
                          {doctorQualifications(selectedDoctor)}
                        </p>
                      )}
                  </div>
                </div>
              </section>

              <div className="clinic-profile-sections">
                {Number.isFinite(selectedDoctor.yearsOfExperience) && (
                  <section className="clinic-profile-info-card">
                    <span className="clinic-profile-panel-icon"><BriefcaseBusiness size={19} aria-hidden="true" /></span>
                    <div>
                      <h3>Experience</h3>
                      <p>{selectedDoctor.yearsOfExperience} {selectedDoctor.yearsOfExperience === 1 ? "year" : "years"}</p>
                    </div>
                  </section>
                )}
                {(selectedDoctor.city?.trim() || selectedDoctor.state?.trim()) && (
                  <section className="clinic-profile-info-card clinic-profile-location-card">
                    <span className="clinic-profile-panel-icon"><MapPin size={19} aria-hidden="true" /></span>
                    <div>
                      <h3>Location</h3>
                      {selectedDoctor.city?.trim() && (
                        <p><span>City</span>{selectedDoctor.city.trim()}</p>
                      )}
                      {selectedDoctor.state?.trim() && (
                        <p><span>State</span>{selectedDoctor.state.trim()}</p>
                      )}
                    </div>
                  </section>
                )}
                {Number.isFinite(selectedDoctor.consultationFee) && selectedDoctor.consultationFee > 0 && (
                  <section className="clinic-profile-info-card">
                    <span className="clinic-profile-panel-icon"><Banknote size={19} aria-hidden="true" /></span>
                    <div>
                      <h3>Consultation Fee</h3>
                      <p>{formatFee(selectedDoctor.consultationFee)}</p>
                    </div>
                  </section>
                )}
              </div>
            </div>
          )
        )}

        {view === "book" && selectedDoctor && (
          selectedDoctor.activePracticeType === "clinic" ? (
            <section className="clinic-booking-page" aria-labelledby="clinic-booking-title">
              <div className="clinic-booking-intro">
                <span className="clinic-eyebrow clinic-eyebrow-green">IN-PERSON CONSULTATION</span>
                <h2 id="clinic-booking-title">Book your appointment</h2>
                <p>Choose an available date and time, then review your appointment before payment.</p>
              </div>

              <section className="clinic-booking-doctor" aria-label="Selected doctor">
                <span className="clinic-booking-doctor-photo">
                  {selectedDoctor.profilePhotoUrl ? (
                    <img
                      src={selectedDoctor.profilePhotoUrl}
                      alt=""
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <UserRound size={34} aria-hidden="true" />
                  )}
                </span>
                <div className="clinic-booking-doctor-details">
                  <span className="clinic-booking-doctor-label">YOUR DOCTOR</span>
                  <h3>{doctorName(selectedDoctor)}</h3>
                  <p>{doctorSpecialty(selectedDoctor)}</p>
                  <span>{doctorQualifications(selectedDoctor)}</span>
                  {(selectedDoctor.city?.trim() || selectedDoctor.state?.trim()) && (
                    <span className="clinic-booking-doctor-location">
                      <MapPin size={15} aria-hidden="true" />
                      {[selectedDoctor.city, selectedDoctor.state].filter(Boolean).join(", ")}
                    </span>
                  )}
                </div>
                {Number.isFinite(selectedDoctor.consultationFee) && selectedDoctor.consultationFee > 0 && (
                  <div className="clinic-booking-doctor-fee">
                    <span>Consultation fee</span>
                    <strong>{formatFee(selectedDoctor.consultationFee)}</strong>
                  </div>
                )}
              </section>

              <ol className="clinic-booking-steps" aria-label="Appointment booking steps">
                {[
                  "Select date",
                  "Select time",
                  "Patient details",
                  "Review & payment",
                ].map((label, index) => {
                  const step = (index + 1) as 1 | 2 | 3 | 4;
                  return (
                    <li
                      key={label}
                      className={clinicBookingStep === step ? "active" : clinicBookingStep > step ? "complete" : ""}
                      aria-current={clinicBookingStep === step ? "step" : undefined}
                    >
                      <span>{index + 1}</span>
                      <strong>{label}</strong>
                    </li>
                  );
                })}
              </ol>

              <div className="clinic-booking-step-panel">
                {clinicBookingStep === 1 && (
                  <section aria-labelledby="clinic-select-date-title">
                    <div className="clinic-booking-panel-heading">
                      <span>STEP 1</span>
                      <h3 id="clinic-select-date-title">Select an appointment date</h3>
                      <p>Only dates with actual availability are shown.</p>
                    </div>
                    {dateOptions.length ? (
                      <div className="clinic-booking-date-grid">
                        {dateOptions.map((option) => (
                          <button
                            key={option.key}
                            type="button"
                            className={`clinic-booking-date${selectedDateKey === option.key ? " active" : ""}`}
                            disabled={option.key < getISTDateKey() || Boolean(pendingPaymentOrder)}
                            aria-pressed={selectedDateKey === option.key}
                            onClick={() => {
                              setSelectedDateKey(option.key);
                              setSelectedSlot("");
                              setBookingError("");
                            }}
                          >
                            <span>{option.label}</span>
                            <strong>{option.weekday}</strong>
                            <small>{option.dateText}</small>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="clinic-booking-empty" role="status">
                        <CalendarDays size={25} aria-hidden="true" />
                        <p>No appointment dates are currently available for this doctor.</p>
                      </div>
                    )}
                  </section>
                )}

                {clinicBookingStep === 2 && (
                  <section aria-labelledby="clinic-select-time-title">
                    <div className="clinic-booking-panel-heading">
                      <span>STEP 2</span>
                      <h3 id="clinic-select-time-title">Select an available time</h3>
                      <p>All appointment times are shown in Indian Standard Time (IST).</p>
                    </div>
                    {selectedDateKey && availableSlots.length ? (
                      <div className="clinic-booking-slot-grid">
                        {availableSlots.map((slot) => (
                          <button
                            key={slot.id}
                            type="button"
                            className={`clinic-booking-slot${selectedSlot === slot.id ? " active" : ""}`}
                            disabled={Boolean(pendingPaymentOrder)}
                            aria-pressed={selectedSlot === slot.id}
                            onClick={() => {
                              setSelectedSlot(slot.id);
                              setBookingError("");
                            }}
                          >
                            <Clock3 size={16} aria-hidden="true" />
                            {formatClinicSlotTime(slot.start_time)} – {formatClinicSlotTime(slot.end_time)}
                            {slotDurationMinutes(slot.start_time, slot.end_time) !== null &&
                              ` · ${slotDurationMinutes(slot.start_time, slot.end_time)} min`}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="clinic-booking-empty" role="status">
                        <Clock3 size={25} aria-hidden="true" />
                        <p>No appointment slots are currently available for this date. Please select another date.</p>
                      </div>
                    )}
                  </section>
                )}

                {clinicBookingStep === 3 && (
                  <section aria-labelledby="clinic-patient-details-title">
                    <div className="clinic-booking-panel-heading">
                      <span>STEP 3</span>
                      <h3 id="clinic-patient-details-title">Patient details</h3>
                      <p>These details are shown from your existing profile.</p>
                    </div>
                    {isLoadingPatientProfile ? (
                      <p className="clinic-booking-profile-status" role="status">Loading your profile details…</p>
                    ) : (
                      <>
                        {patientProfileError && (
                          <p className="clinic-booking-profile-error" role="alert">
                            Unable to load profile details: {patientProfileError}
                          </p>
                        )}
                        <div className="clinic-booking-patient-details">
                          {patientProfile?.full_name?.trim() && (
                            <div><span>Full name</span><strong>{patientProfile.full_name.trim()}</strong></div>
                          )}
                          {patientProfile?.phone?.trim() && (
                            <div><span>Phone number</span><strong>{patientProfile.phone.trim()}</strong></div>
                          )}
                          {(patientProfile?.email?.trim() || user?.email?.trim()) && (
                            <div><span>Email</span><strong>{patientProfile?.email?.trim() || user?.email?.trim()}</strong></div>
                          )}
                          {!patientProfile?.full_name?.trim() &&
                            !patientProfile?.phone?.trim() &&
                            !patientProfile?.email?.trim() &&
                            !user?.email?.trim() && (
                              <p className="clinic-booking-no-profile">No patient contact details are available in your profile.</p>
                            )}
                        </div>
                      </>
                    )}
                  </section>
                )}

                {clinicBookingStep === 4 && selectedDate && selectedAvailability && (
                  <section aria-labelledby="clinic-review-title">
                    <div className="clinic-booking-panel-heading">
                      <span>STEP 4</span>
                      <h3 id="clinic-review-title">Review &amp; payment</h3>
                      <p>Confirm the appointment details before continuing to secure checkout.</p>
                    </div>
                    <section className="clinic-booking-summary" aria-label="Appointment summary">
                      <div><span>Doctor</span><strong>{doctorName(selectedDoctor)}</strong></div>
                      <div><span>Specialization</span><strong>{doctorSpecialty(selectedDoctor)}</strong></div>
                      {(selectedDoctor.city?.trim() || selectedDoctor.state?.trim()) && (
                        <div><span>Clinic location</span><strong>{[selectedDoctor.city, selectedDoctor.state].filter(Boolean).join(", ")}</strong></div>
                      )}
                      <div><span>Consultation type</span><strong>In-person</strong></div>
                      <div><span>Date</span><strong>{appointmentDateLabel(selectedDate.key)}</strong></div>
                      <div><span>Time (IST)</span><strong>{formatClinicSlotTime(selectedAvailability.start_time)} – {formatClinicSlotTime(selectedAvailability.end_time)}</strong></div>
                      {slotDurationMinutes(selectedAvailability.start_time, selectedAvailability.end_time) !== null && (
                        <div><span>Slot duration</span><strong>{slotDurationMinutes(selectedAvailability.start_time, selectedAvailability.end_time)} minutes</strong></div>
                      )}
                      <div><span>Consultation fee</span><strong>{formatFee(selectedDoctor.consultationFee)}</strong></div>
                      <div className="clinic-booking-total"><span>Total amount</span><strong>{formatFee(pendingPaymentOrder?.amount_rupees ?? selectedDoctor.consultationFee)}</strong></div>
                    </section>
                    {pendingPaymentOrder && (
                      <p className="clinic-booking-retry-note">
                        Your appointment is ready for payment. Retry will reuse the existing appointment and payment order.
                      </p>
                    )}
                  </section>
                )}
              </div>

              {bookingError && (
                <div className="clinic-booking-error" role="alert">{bookingError}</div>
              )}
              {bookingMessage && (
                <div className="clinic-booking-message" role="status">{bookingMessage}</div>
              )}

              <div className="clinic-booking-actions">
                <button
                  type="button"
                  className="clinic-booking-back"
                  disabled={bookingLoading}
                  onClick={() => {
                    setPendingPaymentOrder(null);
                    if (clinicBookingStep === 1) {
                      setView("clinics");
                    } else {
                      setClinicBookingStep((step) => (step - 1) as 1 | 2 | 3);
                    }
                  }}
                >
                  <ChevronLeft size={17} aria-hidden="true" />
                  {clinicBookingStep === 1 ? "Back to doctors" : "Back"}
                </button>
                {clinicBookingStep < 4 ? (
                  <button
                    type="button"
                    className="clinic-booking-continue"
                    disabled={
                      bookingLoading ||
                      Boolean(pendingPaymentOrder) ||
                      (clinicBookingStep === 1 && (!selectedDate || dateOptions.length === 0)) ||
                      (clinicBookingStep === 2 && !selectedAvailability) ||
                      (clinicBookingStep === 3 && isLoadingPatientProfile)
                    }
                    onClick={() => setClinicBookingStep((step) => (step + 1) as 2 | 3 | 4)}
                  >
                    Continue <ChevronRight size={17} aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="clinic-booking-continue"
                    disabled={!canConfirm || bookingLoading}
                    onClick={confirmBooking}
                  >
                    {bookingLoading
                      ? "Processing payment…"
                      : pendingPaymentOrder
                        ? "Retry Payment"
                        : "Confirm & Pay"}
                  </button>
                )}
              </div>
            </section>
          ) : (
            <section className="clinic-booking-page clinic-telemedicine-booking" aria-labelledby="telemedicine-booking-title">
              <div className="clinic-booking-intro">
                <span className="clinic-eyebrow clinic-eyebrow-green">ONLINE TELEMEDICINE</span>
                <h2 id="telemedicine-booking-title">Book an online consultation</h2>
                <p>Review your doctor, choose an actual available time, and confirm through secure payment.</p>
              </div>

              <section className="clinic-booking-doctor" aria-label="Selected telemedicine doctor">
                <span className="clinic-booking-doctor-photo">
                  {selectedDoctor.profilePhotoUrl ? (
                    <img
                      src={selectedDoctor.profilePhotoUrl}
                      alt=""
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <UserRound size={34} aria-hidden="true" />
                  )}
                </span>
                <div className="clinic-booking-doctor-details">
                  <span className="clinic-booking-doctor-label">YOUR ONLINE DOCTOR</span>
                  <h3>{doctorName(selectedDoctor)}</h3>
                  <p>{doctorSpecialty(selectedDoctor)}</p>
                  {(selectedDoctor.primaryDegree?.trim() ||
                    selectedDoctor.pgQualification?.trim() ||
                    selectedDoctor.additionalQualifications?.trim()) && (
                      <span>{doctorQualifications(selectedDoctor)}</span>
                    )}
                  <span>{medicalSystemLabel(selectedDoctor.medicalSystem)} · Telemedicine</span>
                </div>
                {Number.isFinite(selectedDoctor.consultationFee) && selectedDoctor.consultationFee > 0 && (
                  <div className="clinic-booking-doctor-fee">
                    <span>Consultation fee</span>
                    <strong>{formatFee(selectedDoctor.consultationFee)}</strong>
                  </div>
                )}
              </section>

              <ol className="clinic-booking-steps clinic-telemedicine-steps" aria-label="Telemedicine booking steps">
                {[
                  "Doctor",
                  "Date",
                  "Time",
                  "Patient details",
                  "Summary",
                  "Payment",
                ].map((label, index) => {
                  const step = (index + 1) as TelemedicineBookingStep;
                  return (
                    <li
                      key={label}
                      className={telemedicineBookingStep === step ? "active" : telemedicineBookingStep > step ? "complete" : ""}
                      aria-current={telemedicineBookingStep === step ? "step" : undefined}
                    >
                      <span>{index + 1}</span>
                      <strong>{label}</strong>
                    </li>
                  );
                })}
              </ol>

              <div className="clinic-booking-step-panel">
                {telemedicineBookingStep === 1 && (
                  <section aria-labelledby="telemedicine-doctor-details-title">
                    <div className="clinic-booking-panel-heading">
                      <span>STEP 1</span>
                      <h3 id="telemedicine-doctor-details-title">Selected doctor details</h3>
                      <p>Confirm the doctor and online consultation details before choosing a time.</p>
                    </div>
                    <div className="clinic-booking-summary">
                      <div><span>Doctor</span><strong>{doctorName(selectedDoctor)}</strong></div>
                      <div><span>Specialization</span><strong>{doctorSpecialty(selectedDoctor)}</strong></div>
                      {(selectedDoctor.primaryDegree?.trim() ||
                        selectedDoctor.pgQualification?.trim() ||
                        selectedDoctor.additionalQualifications?.trim()) && (
                          <div><span>Qualification</span><strong>{doctorQualifications(selectedDoctor)}</strong></div>
                        )}
                      <div><span>Medical system</span><strong>{medicalSystemLabel(selectedDoctor.medicalSystem)}</strong></div>
                      <div><span>Consultation type</span><strong>Telemedicine (online)</strong></div>
                      {Number.isFinite(selectedDoctor.yearsOfExperience) && (
                        <div><span>Experience</span><strong>{selectedDoctor.yearsOfExperience} {selectedDoctor.yearsOfExperience === 1 ? "year" : "years"}</strong></div>
                      )}
                      <div><span>Duration</span><strong>{selectedDoctor.consultationDurationMinutes} minutes</strong></div>
                      {Number.isFinite(selectedDoctor.consultationFee) && selectedDoctor.consultationFee > 0 && (
                        <div><span>Consultation fee</span><strong>{formatFee(selectedDoctor.consultationFee)}</strong></div>
                      )}
                    </div>
                  </section>
                )}

                {telemedicineBookingStep === 2 && (
                  <section aria-labelledby="telemedicine-select-date-title">
                    <div className="clinic-booking-panel-heading">
                      <span>STEP 2</span>
                      <h3 id="telemedicine-select-date-title">Select an appointment date</h3>
                      <p>Only future dates with actual available slots are shown.</p>
                    </div>
                    {dateOptions.length ? (
                      <div className="clinic-booking-date-grid">
                        {dateOptions.map((option) => (
                          <button
                            key={option.key}
                            type="button"
                            className={`clinic-booking-date${selectedDateKey === option.key ? " active" : ""}`}
                            disabled={option.key < getISTDateKey() || Boolean(pendingPaymentOrder)}
                            aria-pressed={selectedDateKey === option.key}
                            onClick={() => {
                              setSelectedDateKey(option.key);
                              setSelectedSlot("");
                              setBookingError("");
                            }}
                          >
                            <span>{option.label}</span>
                            <strong>{option.weekday}</strong>
                            <small>{option.dateText}</small>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="clinic-booking-empty" role="status">
                        <CalendarDays size={25} aria-hidden="true" />
                        <p>No appointment dates are currently available for this doctor.</p>
                      </div>
                    )}
                  </section>
                )}

                {telemedicineBookingStep === 3 && (
                  <section aria-labelledby="telemedicine-select-time-title">
                    <div className="clinic-booking-panel-heading">
                      <span>STEP 3</span>
                      <h3 id="telemedicine-select-time-title">Select an available time</h3>
                      <p>All appointment times are shown in Indian Standard Time (IST).</p>
                    </div>
                    {selectedDateKey && availableSlots.length ? (
                      <div className="clinic-booking-slot-grid">
                        {availableSlots.map((slot) => (
                          <button
                            key={slot.id}
                            type="button"
                            className={`clinic-booking-slot${selectedSlot === slot.id ? " active" : ""}`}
                            disabled={Boolean(pendingPaymentOrder)}
                            aria-pressed={selectedSlot === slot.id}
                            onClick={() => {
                              setSelectedSlot(slot.id);
                              setBookingError("");
                            }}
                          >
                            <Clock3 size={16} aria-hidden="true" />
                            {formatClinicSlotTime(slot.start_time)} – {formatClinicSlotTime(slot.end_time)}
                            {slotDurationMinutes(slot.start_time, slot.end_time) !== null &&
                              ` · ${slotDurationMinutes(slot.start_time, slot.end_time)} min`}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="clinic-booking-empty" role="status">
                        <Clock3 size={25} aria-hidden="true" />
                        <p>No appointment slots are currently available for this date. Please select another date.</p>
                      </div>
                    )}
                  </section>
                )}

                {telemedicineBookingStep === 4 && (
                  <section aria-labelledby="telemedicine-patient-details-title">
                    <div className="clinic-booking-panel-heading">
                      <span>STEP 4</span>
                      <h3 id="telemedicine-patient-details-title">Patient details</h3>
                      <p>These details are shown from your existing profile.</p>
                    </div>
                    {isLoadingPatientProfile ? (
                      <p className="clinic-booking-profile-status" role="status">Loading your profile details…</p>
                    ) : (
                      <>
                        {patientProfileError && (
                          <p className="clinic-booking-profile-error" role="alert">
                            Unable to load profile details: {patientProfileError}
                          </p>
                        )}
                        <div className="clinic-booking-patient-details">
                          {patientProfile?.full_name?.trim() && (
                            <div><span>Full name</span><strong>{patientProfile.full_name.trim()}</strong></div>
                          )}
                          {patientProfile?.phone?.trim() && (
                            <div><span>Phone number</span><strong>{patientProfile.phone.trim()}</strong></div>
                          )}
                          {(patientProfile?.email?.trim() || user?.email?.trim()) && (
                            <div><span>Email</span><strong>{patientProfile?.email?.trim() || user?.email?.trim()}</strong></div>
                          )}
                          {!patientProfile?.full_name?.trim() &&
                            !patientProfile?.phone?.trim() &&
                            !patientProfile?.email?.trim() &&
                            !user?.email?.trim() && (
                              <p className="clinic-booking-no-profile">No patient contact details are available in your profile.</p>
                            )}
                        </div>
                      </>
                    )}
                  </section>
                )}

                {telemedicineBookingStep === 5 && selectedDate && selectedAvailability && (
                  <section aria-labelledby="telemedicine-review-title">
                    <div className="clinic-booking-panel-heading">
                      <span>STEP 5</span>
                      <h3 id="telemedicine-review-title">Appointment summary</h3>
                      <p>Review your online consultation details before payment.</p>
                    </div>
                    <div className="clinic-booking-summary">
                      <div><span>Doctor</span><strong>{doctorName(selectedDoctor)}</strong></div>
                      <div><span>Specialization</span><strong>{doctorSpecialty(selectedDoctor)}</strong></div>
                      <div><span>Consultation type</span><strong>Telemedicine (online)</strong></div>
                      <div><span>Date</span><strong>{appointmentDateLabel(selectedDate.key)}</strong></div>
                      <div><span>Time (IST)</span><strong>{formatClinicSlotTime(selectedAvailability.start_time)} – {formatClinicSlotTime(selectedAvailability.end_time)}</strong></div>
                      {slotDurationMinutes(selectedAvailability.start_time, selectedAvailability.end_time) !== null && (
                        <div><span>Slot duration</span><strong>{slotDurationMinutes(selectedAvailability.start_time, selectedAvailability.end_time)} minutes</strong></div>
                      )}
                      <div><span>Consultation fee</span><strong>{formatFee(selectedDoctor.consultationFee)}</strong></div>
                      <div className="clinic-booking-total"><span>Total amount</span><strong>{formatFee(pendingPaymentOrder?.amount_rupees ?? selectedDoctor.consultationFee)}</strong></div>
                    </div>
                  </section>
                )}

                {telemedicineBookingStep === 6 && selectedDate && selectedAvailability && (
                  <section aria-labelledby="telemedicine-payment-title">
                    <div className="clinic-booking-panel-heading">
                      <span>STEP 6</span>
                      <h3 id="telemedicine-payment-title">Confirm &amp; payment</h3>
                      <p>Your appointment will only be confirmed after payment verification.</p>
                    </div>
                    <div className="clinic-booking-summary">
                      <div><span>Doctor</span><strong>{doctorName(selectedDoctor)}</strong></div>
                      <div><span>Consultation type</span><strong>Telemedicine (online)</strong></div>
                      <div><span>Date and time (IST)</span><strong>{appointmentDateLabel(selectedDate.key)} · {formatClinicSlotTime(selectedAvailability.start_time)} – {formatClinicSlotTime(selectedAvailability.end_time)}</strong></div>
                      <div className="clinic-booking-total"><span>Total amount</span><strong>{formatFee(pendingPaymentOrder?.amount_rupees ?? selectedDoctor.consultationFee)}</strong></div>
                    </div>
                    <p className="clinic-booking-retry-note">
                      Payment is handled by the existing Razorpay checkout and verified before confirmation.
                      {pendingPaymentOrder && " Retry will reuse the existing appointment and payment order."}
                    </p>
                  </section>
                )}
              </div>

              {bookingError && <div className="clinic-booking-error" role="alert">{bookingError}</div>}
              {bookingMessage && <div className="clinic-booking-message" role="status">{bookingMessage}</div>}

              <div className="clinic-booking-actions">
                <button
                  type="button"
                  className="clinic-booking-back"
                  disabled={bookingLoading}
                  onClick={() => {
                    setPendingPaymentOrder(null);
                    if (telemedicineBookingStep === 1) {
                      setView("telemedicine");
                    } else {
                      setTelemedicineBookingStep((step) => (step - 1) as TelemedicineBookingStep);
                    }
                  }}
                >
                  <ChevronLeft size={17} aria-hidden="true" />
                  {telemedicineBookingStep === 1 ? "Back to doctors" : "Back"}
                </button>
                {telemedicineBookingStep < 6 ? (
                  <button
                    type="button"
                    className="clinic-booking-continue"
                    disabled={
                      bookingLoading ||
                      Boolean(pendingPaymentOrder) ||
                      (telemedicineBookingStep === 2 && (!selectedDate || dateOptions.length === 0)) ||
                      (telemedicineBookingStep === 3 && !selectedAvailability) ||
                      (telemedicineBookingStep === 4 && isLoadingPatientProfile) ||
                      (telemedicineBookingStep === 5 && !canConfirm)
                    }
                    onClick={() => setTelemedicineBookingStep((step) => (step + 1) as TelemedicineBookingStep)}
                  >
                    Continue <ChevronRight size={17} aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="clinic-booking-continue"
                    disabled={!canConfirm || bookingLoading}
                    onClick={confirmBooking}
                  >
                    {bookingLoading
                      ? "Processing payment…"
                      : pendingPaymentOrder
                        ? "Retry Payment"
                        : "Confirm & Pay"}
                  </button>
                )}
              </div>
            </section>
          )
        )}

        {view === "confirmation" && confirmedClinicBooking && (
          <section className="clinic-booking-confirmation" aria-labelledby="clinic-booking-confirmation-title">
            <span className="clinic-booking-confirmation-icon">
              <ShieldCheck size={34} aria-hidden="true" />
            </span>
            <span className="clinic-eyebrow clinic-eyebrow-green">PAYMENT VERIFIED</span>
            <h2 id="clinic-booking-confirmation-title">Your appointment is confirmed</h2>
            <p>Your payment was successfully verified. Your in-person consultation details are below.</p>
            <div className="clinic-booking-confirmation-details">
              <div><span>Doctor</span><strong>{doctorName(confirmedClinicBooking.doctor)}</strong></div>
              <div><span>Specialization</span><strong>{doctorSpecialty(confirmedClinicBooking.doctor)}</strong></div>
              {(confirmedClinicBooking.doctor.city?.trim() || confirmedClinicBooking.doctor.state?.trim()) && (
                <div><span>Clinic location</span><strong>{[confirmedClinicBooking.doctor.city, confirmedClinicBooking.doctor.state].filter(Boolean).join(", ")}</strong></div>
              )}
              <div><span>Date</span><strong>{appointmentDateLabel(confirmedClinicBooking.date)}</strong></div>
              <div><span>Time (IST)</span><strong>{formatClinicSlotTime(confirmedClinicBooking.startTime)} – {formatClinicSlotTime(confirmedClinicBooking.endTime)}</strong></div>
              <div><span>Payment status</span><strong>Paid and verified</strong></div>
              <div><span>Total paid</span><strong>{formatFee(confirmedClinicBooking.amountPaid)}</strong></div>
              {confirmedClinicBooking.appointmentId && (
                <div><span>Appointment reference</span><strong>{confirmedClinicBooking.appointmentId}</strong></div>
              )}
            </div>
            <div className="clinic-booking-confirmation-actions">
              <button
                type="button"
                className="clinic-booking-back"
                onClick={() => {
                  setConfirmedClinicBooking(null);
                  setSelectedDoctor(null);
                  setView("clinics");
                }}
              >
                Find another doctor
              </button>
              <button
                type="button"
                className="clinic-booking-continue"
                onClick={() => {
                  setAppointmentOrigin("clinics");
                  setAppointmentsReloadKey((key) => key + 1);
                  setView("appointments");
                }}
              >
                View my appointments
              </button>
            </div>
          </section>
        )}

        {view === "confirmation" && confirmedTelemedicineBooking && (
          <section className="clinic-booking-confirmation" aria-labelledby="telemedicine-booking-confirmation-title">
            <span className="clinic-booking-confirmation-icon">
              <ShieldCheck size={34} aria-hidden="true" />
            </span>
            <span className="clinic-eyebrow clinic-eyebrow-green">PAYMENT VERIFIED</span>
            <h2 id="telemedicine-booking-confirmation-title">Your online appointment is confirmed</h2>
            <p>Your payment was successfully verified. Your telemedicine consultation details are below.</p>
            <div className="clinic-booking-confirmation-details">
              <div><span>Doctor</span><strong>{doctorName(confirmedTelemedicineBooking.doctor)}</strong></div>
              <div><span>Specialization</span><strong>{doctorSpecialty(confirmedTelemedicineBooking.doctor)}</strong></div>
              <div><span>Consultation type</span><strong>Telemedicine (online)</strong></div>
              <div><span>Date</span><strong>{appointmentDateLabel(confirmedTelemedicineBooking.date)}</strong></div>
              <div><span>Time (IST)</span><strong>{formatClinicSlotTime(confirmedTelemedicineBooking.startTime)} – {formatClinicSlotTime(confirmedTelemedicineBooking.endTime)}</strong></div>
              <div><span>Payment status</span><strong>Paid and verified</strong></div>
              <div><span>Total paid</span><strong>{formatFee(confirmedTelemedicineBooking.amountPaid)}</strong></div>
              {confirmedTelemedicineBooking.appointmentId && (
                <div><span>Appointment reference</span><strong>{confirmedTelemedicineBooking.appointmentId}</strong></div>
              )}
            </div>
            <p className="clinic-booking-retry-note">
              For appointments with an eligible status, use the existing Join Call action from My Appointments.
            </p>
            <div className="clinic-booking-confirmation-actions">
              <button
                type="button"
                className="clinic-booking-back"
                onClick={() => {
                  setConfirmedTelemedicineBooking(null);
                  setSelectedDoctor(null);
                  setView("telemedicine");
                }}
              >
                Find another doctor
              </button>
              <button
                type="button"
                className="clinic-booking-continue"
                onClick={() => {
                  setAppointmentOrigin("telemedicine");
                  setAppointmentsReloadKey((key) => key + 1);
                  setView("appointments");
                }}
              >
                View my appointments
              </button>
            </div>
          </section>
        )}

        {view === "appointment-details" && selectedAppointment && (
          <section className="clinics-patient-appointments" aria-labelledby="appointment-details-title">
            <button
              type="button"
              className="clinic-booking-back"
              onClick={handleBack}
            >
              <ChevronLeft size={17} aria-hidden="true" />
              Back to appointments
            </button>
            <div className="clinic-appointments-intro">
              <span className="clinic-eyebrow clinic-eyebrow-green">APPOINTMENT INFORMATION</span>
              <h2 id="appointment-details-title">Appointment details</h2>
              <p>Review your consultation, schedule, payment and current status.</p>
            </div>
            <section className="clinic-booking-doctor" aria-label="Appointment doctor">
              <span className="clinic-booking-doctor-photo">
                {selectedAppointment.doctorProfilePhotoUrl ? (
                  <img
                    src={selectedAppointment.doctorProfilePhotoUrl}
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  <UserRound size={34} aria-hidden="true" />
                )}
              </span>
              <div className="clinic-booking-doctor-details">
                <span className="clinic-booking-doctor-label">YOUR DOCTOR</span>
                <h3>{selectedAppointment.doctorName || "Doctor name not available"}</h3>
                <p>{selectedAppointment.specialty || "Specialty not available"}</p>
              </div>
            </section>
            <div className="clinic-booking-summary">
              <div>
                <span>Appointment date</span>
                <strong>{appointmentDateLabel(selectedAppointment.appointmentDate)}</strong>
              </div>
              <div>
                <span>Appointment time (IST)</span>
                <strong>
                  {formatClinicSlotTime(selectedAppointment.startTime)} – {formatClinicSlotTime(selectedAppointment.endTime)}
                </strong>
              </div>
              {appointmentDurationMinutes(selectedAppointment) !== null && (
                <div>
                  <span>Slot duration</span>
                  <strong>{appointmentDurationMinutes(selectedAppointment)} minutes</strong>
                </div>
              )}
              <div>
                <span>Consultation type</span>
                <strong>{practiceTypeLabel(selectedAppointment.appointmentType)}</strong>
              </div>
              <div>
                <span>Consultation fee</span>
                <strong>{formatFee(selectedAppointment.consultationFee)}</strong>
              </div>
              <div>
                <span>Payment status</span>
                <strong>{selectedAppointment.paymentStatus}</strong>
              </div>
              <div>
                <span>Appointment status</span>
                <strong>{selectedAppointment.status}</strong>
              </div>
              <div>
                <span>Appointment reference</span>
                <strong>{selectedAppointment.id}</strong>
              </div>
            </div>
            {canJoinAppointment(selectedAppointment) && (
              <div className="clinic-booking-actions">
                <button
                  type="button"
                  className="clinic-booking-continue"
                  onClick={() => openAppointmentCall(selectedAppointment)}
                >
                  <Video size={16} aria-hidden="true" />
                  Join consultation
                </button>
              </div>
            )}
          </section>
        )}

        {view === "appointments" && (
          appointmentOrigin === "mobile" ? (
            <section className="clinics-patient-appointments" aria-labelledby="mobile-appointments-title">
              <div className="clinic-appointments-intro">
                <span className="clinic-eyebrow clinic-eyebrow-green">YOUR MOBILE CLINIC VISITS</span>
                <h2 id="mobile-appointments-title">My Appointments</h2>
                <p>Review your saved mobile camp visits and their current status.</p>
              </div>
              <section className="clinic-appointment-group" aria-labelledby="mobile-upcoming-appointments">
                <div className="clinic-appointment-group-heading">
                  <div>
                    <span className="clinic-eyebrow clinic-eyebrow-green">YOUR MOBILE CAMP BOOKINGS</span>
                    <h3 id="mobile-upcoming-appointments">All appointments</h3>
                  </div>
                </div>
                <MobileCampAppointments />
              </section>
            </section>
          ) : appointmentOrigin === "clinics" ? (
            <section className="clinics-patient-appointments" aria-labelledby="clinic-appointments-title">
              <div className="clinic-appointments-intro">
                <span className="clinic-eyebrow clinic-eyebrow-green">YOUR CARE, IN ONE PLACE</span>
                <h2 id="clinic-appointments-title">My Appointments</h2>
                <p>Review your appointment schedule, payment and current status.</p>
              </div>
              {bookingMessage && <p className="clinics-success">{bookingMessage}</p>}

              {appointmentsLoading ? (
                <div className="clinics-empty" role="status">
                  <Clock3 size={32} />
                  <h3>Loading appointments</h3>
                  <p>Fetching your saved appointments.</p>
                </div>
              ) : appointmentsError ? (
                <div className="clinics-empty" role="alert">
                  <Clock3 size={32} />
                  <h3>Could not load appointments</h3>
                  <p>{appointmentsError}</p>
                  <button
                    className="clinics-primary"
                    type="button"
                    onClick={() => setAppointmentsReloadKey((key) => key + 1)}
                  >
                    Try again
                  </button>
                </div>
              ) : (
                <>
                  <nav className="clinic-appointment-tabs" aria-label="Appointment status">
                    {clinicAppointmentTabs.map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        className={`clinic-appointment-tab${selectedClinicAppointmentTab === tab.id ? " active" : ""}`}
                        aria-pressed={selectedClinicAppointmentTab === tab.id}
                        onClick={() => setSelectedClinicAppointmentTab(tab.id)}
                      >
                        <span>{tab.label}</span>
                        <span className="clinic-appointment-tab-count">{tab.appointments.length}</span>
                      </button>
                    ))}
                  </nav>
                  {activeClinicAppointmentTab.appointments.length ? (
                    <div className="clinic-appointment-grid">
                      {activeClinicAppointmentTab.appointments.map(renderAppointmentCard)}
                    </div>
                  ) : (
                    <p className="clinic-appointment-empty">
                      {activeClinicAppointmentTab.emptyMessage}
                    </p>
                  )}
                </>
              )}
            </section>
          ) : (
            <>
              <section className="clinics-patient-appointments" aria-labelledby="telemedicine-appointments-title">
                <div className="clinic-appointments-intro">
                  <span className="clinic-eyebrow clinic-eyebrow-green">YOUR ONLINE CARE</span>
                  <h2 id="telemedicine-appointments-title">My Telemedicine Appointments</h2>
                  <p>Review your online consultation schedule, appointment status and payment.</p>
                </div>
                {bookingMessage && <p className="clinics-success">{bookingMessage}</p>}

                {appointmentsLoading ? (
                  <div className="clinics-empty" role="status">
                    <Clock3 size={32} />
                    <h3>Loading telemedicine appointments</h3>
                    <p>Fetching your saved online appointments.</p>
                  </div>
                ) : appointmentsError ? (
                  <div className="clinics-empty" role="alert">
                    <Clock3 size={32} />
                    <h3>Could not load telemedicine appointments</h3>
                    <p>{appointmentsError}</p>
                    <button
                      className="clinics-primary"
                      type="button"
                      onClick={() => setAppointmentsReloadKey((key) => key + 1)}
                    >
                      Try again
                    </button>
                  </div>
                ) : (
                  <>
                    <nav className="clinic-appointment-tabs" aria-label="Telemedicine appointment status">
                      {telemedicineAppointmentTabs.map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          className={`clinic-appointment-tab${selectedTelemedicineAppointmentTab === tab.id ? " active" : ""}`}
                          aria-pressed={selectedTelemedicineAppointmentTab === tab.id}
                          onClick={() => setSelectedTelemedicineAppointmentTab(tab.id)}
                        >
                          <span>{tab.label}</span>
                          <span className="clinic-appointment-tab-count">{tab.appointments.length}</span>
                        </button>
                      ))}
                    </nav>
                    {activeTelemedicineAppointmentTab.appointments.length ? (
                      <div className="clinic-appointment-grid">
                        {activeTelemedicineAppointmentTab.appointments.map(renderAppointmentCard)}
                      </div>
                    ) : (
                      <p className="clinic-appointment-empty">
                        {activeTelemedicineAppointmentTab.emptyMessage}
                      </p>
                    )}
                  </>
                )}
              </section>
            </>
          )
        )}
      </main>

      {selectedCallAppointment && (
        <AgoraDoctorCallModal
          isOpen={isCallOpen}
          appointmentId={selectedCallAppointment.id}
          doctorName={selectedCallAppointment.doctorName}
          appointmentStart={selectedCallAppointment.appointmentStart}
          appointmentEnd={selectedCallAppointment.appointmentEnd}
          onClose={() => {
            setIsCallOpen(false);
            setSelectedCallAppointment(null);
          }}
          onCallEnded={() => {
            setIsCallOpen(false);
            setSelectedCallAppointment(null);
          }}
        />
      )}

    </div>
  );
}