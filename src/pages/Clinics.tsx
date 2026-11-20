import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FlaskConical } from 'lucide-react';


import {
  Building2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  FileText,
  GraduationCap,
  BriefcaseBusiness,
  Banknote,
  MapPin,
  Hospital,
  Search,
  Settings,
  ShieldCheck,
  Stethoscope,
  Truck,
  UserRound,
  Users,
  Video,
} from "lucide-react";
import Navbar from "../components/Navbar";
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
  type DoctorAvailabilitySlot,
  type PracticeType,
  type PatientAppointment,
} from "../services/clinicService";

type View =
  | "hub"
  | "mobile"
  | "clinics"
  | "telemedicine"
  | "book"
  | "labs"
  | "doctor"
  | "appointments";

type SystemFilter = "All" | "AYUSH" | "Modern Medicine";
type PracticeMode = Exclude<PracticeType, "both">;
type SelectedDoctor = ClinicDoctor & { activePracticeType: PracticeMode };

type MobileCamp = {
  id: string;
  name: string;
  location: string;
  nextDate: string;
};

const MOBILE_CAMPS: MobileCamp[] = [
  {
    id: "van-gachibowli",
    name: "Van Camp — Gachibowli",
    location: "Near Botanical Garden, Hyderabad",
    nextDate: "Next camp: Thu, 15 Oct",
  },
  {
    id: "van-kompally",
    name: "Van Camp — Kompally",
    location: "Community Ground, Kompally",
    nextDate: "Next camp: Sat, 17 Oct",
  },
];

const FILTERS: SystemFilter[] = [
  "All",
  "AYUSH",
  "Modern Medicine",
];

const CLINIC_FILTERS = ["All Systems", "AYUSH", "Modern Medicine"] as const;

function formatFee(fee: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(fee);
}

function formatDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getDateOptions(slots: DoctorAvailabilitySlot[]) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayKey = formatDateKey(today);
  const dateKeys = [...new Set(slots.map((slot) => slot.slot_date))].slice(0, 3);

  return dateKeys.map((key) => {
    const date = new Date(`${key}T12:00:00`);
    const offset = Math.round((date.getTime() - today.getTime()) / 86_400_000);

    return {
      label: key === todayKey ? "Today" : offset === 1 ? "Tomorrow" : date.toLocaleDateString("en-GB", { weekday: "long" }),
      weekday: date.toLocaleDateString("en-GB", { weekday: "short" }),
      dateText: date.toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
      key,
    };
  });
}

function formatSlotTime(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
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
  return new Date(`${dateKey}T12:00:00`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function supportsPracticeType(doctor: ClinicDoctor, practiceType: PracticeMode) {
  return doctor.practiceTypes.includes(practiceType) || doctor.practiceTypes.includes("both");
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

export default function Clinics() {
  const navigate = useNavigate();
  const [view, setView] = useState<View>("hub");
  const [appointmentOrigin, setAppointmentOrigin] = useState<"clinics" | "telemedicine">("clinics");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<SystemFilter>("All");
  const [clinicFilter, setClinicFilter] = useState<(typeof CLINIC_FILTERS)[number]>("All Systems");
  const [doctors, setDoctors] = useState<ClinicDoctor[]>([]);
  const [isLoadingDoctors, setIsLoadingDoctors] = useState(true);
  const [doctorLoadError, setDoctorLoadError] = useState("");
  const [reloadDoctorsKey, setReloadDoctorsKey] = useState(0);
  const [selectedDoctor, setSelectedDoctor] = useState<SelectedDoctor | null>(null);
  const [selectedDateKey, setSelectedDateKey] = useState("");
  const [selectedSlot, setSelectedSlot] = useState("");
  const [appointments, setAppointments] = useState<PatientAppointment[]>([]);
  const [appointmentsLoading, setAppointmentsLoading] = useState(false);
  const [appointmentsError, setAppointmentsError] = useState("");
  const [appointmentsReloadKey, setAppointmentsReloadKey] = useState(0);
  const [bookingMessage, setBookingMessage] = useState("");
  const [bookingError, setBookingError] = useState("");
  const [bookingLoading, setBookingLoading] = useState(false);
  const [isCallOpen, setIsCallOpen] = useState(false);
  const [selectedCallAppointment, setSelectedCallAppointment] =
    useState<{
      id: string;
      patientName: string;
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
    if (view !== "appointments") return;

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
  }, [view, appointmentsReloadKey]);

  const services = [
    {
      title: "Mobile Clinics",
      description: "Find nearby Van Camps and book an appointment",
      className: "mobile",
      view: "mobile" as const,
      icon: Truck,
    },
    {
      title: "Clinics",
      description: "Consult doctors for in-person physical clinic visits",
      className: "clinic",
      view: "clinics" as const,
      icon: Building2,
    },
    {
      title: "Telemedicine",
      description: "Connect with doctors remotely via video & audio call",
      className: "telemedicine",
      view: "telemedicine" as const,
      icon: Video,
    },
    {
      title: "Diagnostic Labs",
      description: "Find verified laboratories and book diagnostic tests",
      className: "labs",
      view: "labs" as const,
      icon: FlaskConical,
    },
    {
      title: "Hospitals",
      description: "Find verified hospitals, departments and doctors",
      className: "hospital",
      view: "hospitals" as const,
      icon: Hospital,
    },
  ];

  const searchTerm = search.trim().toLowerCase();
  const filteredDoctors = doctors.filter((doctor) => {
    const matchesFilter = matchesSystem(doctor, filter);
    const isTelemedicineProvider = supportsPracticeType(doctor, "telemedicine");
    const matchesSearch =
      !searchTerm ||
      [doctor.name, doctor.primarySpecialty, doctor.medicalSystem, doctor.city, doctor.state]
        .join(" ")
        .toLowerCase()
        .includes(searchTerm);

    return isTelemedicineProvider && matchesFilter && matchesSearch;
  });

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

    return supportsPracticeType(doctor, "clinic") && matchesFilter && matchesSearch;
  });

  const bookingSlots = selectedDoctor
    ? selectedDoctor.availability.filter((slot) => slot.practice_type === selectedDoctor.activePracticeType)
    : [];
  const dateOptions = getDateOptions(bookingSlots);
  const selectedDate = dateOptions.find((option) => option.key === selectedDateKey);
  const availableSlots = bookingSlots.filter((slot) => slot.slot_date === selectedDateKey);
  const selectedAvailability = availableSlots.find((slot) => slot.id === selectedSlot);
  const canConfirm = Boolean(selectedDoctor && selectedDate && selectedAvailability);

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
    setSelectedDoctor(null);
    setSelectedDateKey("");
    setSelectedSlot("");
    setBookingMessage("");
  }

  function openDoctorProfile(doctor: ClinicDoctor, practiceType: PracticeMode) {
    setSelectedDoctor({ ...doctor, activePracticeType: practiceType });
    setView("doctor");
  }

  function openBooking(doctor: ClinicDoctor, practiceType: PracticeMode) {
    const selected = { ...doctor, activePracticeType: practiceType };
    const firstDate = getDateOptions(
      selected.availability.filter((slot) => slot.practice_type === practiceType)
    )[0]?.key ?? "";

    setSelectedDoctor(selected);
    setSelectedDateKey(firstDate);
    setSelectedSlot("");
    setBookingMessage("");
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
      selectedAvailability.practice_type !==
      selectedDoctor.activePracticeType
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

      console.log("Booking input:", bookingInput);

      const bookingResult = await createPatientAppointment(bookingInput);

      // 2. Check Razorpay Checkout
      const RazorpayCheckout = (
        window as Window & {
          Razorpay?: new (options: Record<string, unknown>) => {
            open: () => void;
          };
        }
      ).Razorpay;

      if (!RazorpayCheckout) {
        throw new Error(
          "Razorpay Checkout did not load. Please refresh the page and try again.",
        );
      }

      // 3. Open Razorpay checkout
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

            // 7. Show appointments page
            setBookingMessage("Payment verified successfully.");
            setAppointmentsReloadKey((key) => key + 1);
            setView("appointments");
          } catch (error) {
            setBookingError(
              error instanceof Error
                ? error.message
                : "Payment verification failed. Please contact support before paying again.",
            );
          } finally {
            setBookingLoading(false);
          }
        },

        modal: {
          ondismiss: () => {
            setBookingMessage("");
            setBookingError(
              "Payment was not completed. Check your appointments before trying again.",
            );
            setBookingLoading(false);
          },
        },
      });

      checkout.open();
    } catch (error) {
      setBookingError(
        error instanceof Error
          ? error.message
          : "Unable to start payment. Please try again.",
      );

      setBookingLoading(false);
    }
  }


  function headerTitle() {
    if (view === "mobile") return "Mobile Clinics";
    if (view === "clinics") return "Find a Clinic Doctor";
    if (view === "telemedicine") return "Telemedicine";
    if (view === "labs") return "Diagnostic Labs";
    if (view === "book") return selectedDoctor?.activePracticeType === "clinic" ? "Book Clinic Visit" : "Book Telemedicine";
    if (view === "doctor") return "Doctor Profile";
    if (view === "appointments") return "My Appointments";
    return "Clinics & Providers";
  }

  function handleBack() {
    if (view === "hub") {
      navigate("/");
      return;
    }

    if (view === "book" || view === "doctor") {
      setView(selectedDoctor?.activePracticeType === "clinic" ? "clinics" : "telemedicine");
      setSelectedSlot("");
      setBookingMessage("");
      return;
    }

    if (view === "appointments") {
      setView(appointmentOrigin);
      return;
    }

    openHub();
  }

  return (
    <div className="clinics-page">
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

        .clinics-content {
          width: 100%;
          max-width: 1440px;
          margin: 0 auto;
          padding: 0 36px 50px;
        }

        .clinics-hero {
          position: relative;
          overflow: hidden;
          min-height: 370px;
          border: 5px solid white;
          border-radius: 30px;
          background: #dfe9e2;
          display: flex;
          align-items: center;
          padding: 30px;
          isolation: isolate;
        }

        .clinics-hero::before {
          content: "";
          position: absolute;
          inset: 0;
          z-index: -2;
          background-image:
            linear-gradient(
              90deg,
              rgba(255,255,255,.98) 0%,
              rgba(255,255,255,.94) 38%,
              rgba(255,255,255,.12) 100%
            ),
            url("https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=1200&q=85");
          background-position: center, 60% center;
          background-size: cover;
        }

        .clinics-hero-content {
          width: 65%;
          max-width: 570px;
        }

        .clinics-tag {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 8px 12px;
          background: var(--alakart-primary-green-soft);
          color: var(--alakart-primary-green);
          border-radius: 30px;
          font-size: 12px;
          font-weight: 750;
          margin-bottom: 16px;
        }

        .clinics-hero h2 {
          margin: 0 0 12px;
          font-size: clamp(28px, 3vw, 42px);
          line-height: 1.18;
          color: #202720;
          font-weight: 850;
        }

        .clinics-hero h2 span {
          color: var(--alakart-primary-green);
        }

        .clinics-hero p {
          margin: 0 0 20px;
          font-size: 16px;
          line-height: 1.65;
          color: #39463c;
        }

        .clinics-find-button {
          border: 0;
          border-radius: 12px;
          background: var(--alakart-primary-green);
          color: white;
          padding: 14px 18px;
          font-size: 14px;
          font-weight: 750;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 8px;
        }

        .clinics-find-button:hover {
          background: var(--alakart-primary-green-hover);
        }

        .clinics-trust {
          display: flex;
          justify-content: space-around;
          align-items: center;
          gap: 12px;
          margin-top: 25px;
          padding: 15px 10px;
          border-radius: 15px;
          background: white;
          box-shadow: 0 4px 15px #172b2010;
        }

        .clinics-trust span {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 12px;
          font-weight: 750;
          text-align: center;
          line-height: 1.5;
        }

        .clinics-services {
          display: grid;
          grid-template-columns: 1fr;
          gap: 26px;
          margin-top: 55px;
        }

        .clinics-service-card {
          width: 100%;
          display: grid;
          grid-template-columns: 100px minmax(0, 1fr) 50px;
          align-items: center;
          gap: 22px;
          min-height: 190px;
          padding: 25px 35px;
          border: 2px solid transparent;
          border-radius: 38px;
          text-align: left;
          cursor: pointer;
          transition: transform .2s, box-shadow .2s;
          color: #1d3023;
        }

        .clinics-service-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 10px 24px #193b2810;
        }

        .clinics-service-card.mobile {
          background: #e0eee1;
          border-color: #d0e2d2;
        }

        .clinics-service-card.clinic {
          background: #e2edf3;
          border-color: #d0e0ed;
        }

        .clinics-service-card.telemedicine {
          background: #eee7f3;
          border-color: #e1d5eb;
        }

        .clinics-service-icon {
          width: 96px;
          height: 96px;
          display: grid;
          place-items: center;
          border-radius: 50%;
          background: #f1faf0;
          color: var(--alakart-primary-green);
        }

        .clinic .clinics-service-icon {
          background: #f3f7ff;
          color: #2f6f9e;
        }

        .telemedicine .clinics-service-icon {
          background: #f9edff;
          color: #a03bd0;
        }

        .clinics-service-info h2 {
          margin: 0 0 14px;
          font-size: clamp(24px, 3vw, 34px);
          font-weight: 850;
        }

        .clinics-service-info p {
          margin: 0;
          color: #5c6d62;
          font-size: 18px;
          line-height: 1.55;
        }

        .clinics-arrow {
          display: grid;
          place-items: center;
          width: 50px;
          height: 50px;
          border-radius: 50%;
          background: #f2faf0;
          color: var(--alakart-primary-green);
        }

        .clinic .clinics-arrow {
          background: #f3f7ff;
          color: #2f6f9e;
        }

        .telemedicine .clinics-arrow {
          background: #f8eaff;
          color: #a03bd0;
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
          border: 1px solid #e0e8e2;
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
            gap: 24px;
          }

          .clinics-service-card {
            max-width: 100%;
          }
        }

        @media (max-width: 650px) {
          .clinics-page > .abp-header {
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
            border-radius: 13px;
          }

          .clinics-header h1 {
            font-size: 19px;
          }

          .clinics-content {
            padding: 0 16px 35px;
          }

          .clinics-hero {
            min-height: 390px;
            padding: 20px;
            border-radius: 26px;
          }

          .clinics-hero::before {
            background-image:
              linear-gradient(
                90deg,
                rgba(255,255,255,.97) 0%,
                rgba(255,255,255,.88) 48%,
                rgba(255,255,255,.16) 100%
              ),
              url("https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=800&q=80");
          }

          .clinics-hero-content {
            width: 100%;
          }

          .clinics-hero h2 {
            font-size: 27px;
          }

          .clinics-hero p {
            font-size: 15px;
          }

          .clinics-trust {
            gap: 5px;
            padding: 12px 5px;
          }

          .clinics-trust span {
            font-size: 9px;
          }

          .clinics-services {
            gap: 22px;
            margin-top: 35px;
          }

          .clinics-service-card {
            grid-template-columns: 66px minmax(0, 1fr) 34px;
            gap: 12px;
            min-height: 160px;
            padding: 18px 13px;
            border-radius: 30px;
          }

          .clinics-service-icon {
            width: 64px;
            height: 64px;
          }

          .clinics-service-info h2 {
            font-size: 22px;
            margin-bottom: 10px;
          }

          .clinics-service-info p {
            font-size: 14px;
          }

          .clinics-arrow {
            width: 34px;
            height: 34px;
          }

          .clinics-subhead {
            align-items: flex-start;
            flex-direction: column;
          }

          .clinics-appointments-chip {
            align-self: flex-end;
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

        @media (prefers-reduced-motion: reduce) {
          .clinics-service-card {
            transition: none;
          }
        }
      `}</style>

      <Navbar />

      <header className="clinics-header">
        {view === "hub" ? (
          <div aria-hidden="true" />
        ) : (
          <button
            className="clinics-back"
            type="button"
            onClick={handleBack}
            aria-label="Go back"
            title="Go back"
          >
            <ChevronLeft size={24} />
          </button>
        )}

        <h1>{headerTitle()}</h1>

        {view === "telemedicine" || view === "clinics" ? (
          <button
            className="clinics-settings"
            type="button"
            onClick={() => {
              setAppointmentOrigin(view === "clinics" ? "clinics" : "telemedicine");
              setView("appointments");
            }}
            aria-label="My appointments"
            title="My appointments"
          >
            <CalendarDays size={20} />
          </button>
        ) : (
          <button
            className="clinics-settings"
            type="button"
            aria-label="Settings"
            title="Settings"
          >
            <Settings size={20} />
          </button>
        )}
      </header>

      <main className="clinics-content">
        {view === "hub" && (
          <>
            <section className="clinics-hero">
              <div className="clinics-hero-content">
                <span className="clinics-tag">
                  <MapPin size={14} />
                  Care Closer to You
                </span>

                <h2>
                  Quality Healthcare,
                  <br />
                  <span>Wherever You Are</span>
                </h2>

                <p>
                  Hospitals, Mobile Clinics &amp;
                  <br />
                  Doctors at your fingertips.
                </p>

                <button
                  className="clinics-find-button"
                  type="button"
                  onClick={() => setView("clinics")}
                >
                  <Search size={16} />
                  Find Nearest Providers
                </button>

                <div className="clinics-trust">
                  <span>
                    <ShieldCheck size={14} />
                    Trusted Providers
                  </span>
                  <span>
                    <CalendarDays size={14} />
                    Easy Appointments
                  </span>
                  <span>
                    <Users size={14} />
                    Nationwide Access
                  </span>
                </div>
              </div>
            </section>

            <section className="clinics-services">
              {services.map((service) => {
                const Icon = service.icon;

                return (
                  <button
                    key={service.title}
                    type="button"
                    className={`clinics-service-card ${service.className}`}
                    onClick={() => {
                      if (service.view === "labs") {
                        navigate('/clinics/labs');
                      } else if (service.view === "hospitals") {
                        navigate('/clinics/hospitals');
                      } else {
                        setView(service.view);
                      }
                    }}
                  >
                    <span className="clinics-service-icon">
                      <Icon size={36} />
                    </span>

                    <span className="clinics-service-info">
                      <h2>{service.title}</h2>
                      <p>{service.description}</p>
                    </span>

                    <span className="clinics-arrow">
                      <ChevronRight size={22} />
                    </span>
                  </button>
                );
              })}
            </section>
          </>
        )}

        {view === "mobile" && (
          <section className="clinics-card-list">
            {MOBILE_CAMPS.map((camp) => (
              <article key={camp.id} className="clinics-place-card">
                <div className="clinics-doctor-top">
                  <span className="clinics-avatar">
                    <Truck size={28} />
                  </span>
                  <div>
                    <h2>{camp.name}</h2>
                    <p className="clinics-muted">{camp.location}</p>
                    <p className="clinics-muted">{camp.nextDate}</p>
                  </div>
                </div>
              </article>
            ))}
          </section>
        )}
        {view === "clinics" && (
          <>
            <div className="clinics-subhead">
              <p>In-person clinic consultations with verified doctors</p>
              <button
                className="clinics-appointments-chip"
                type="button"
                onClick={() => {
                  setAppointmentOrigin("clinics");
                  setView("appointments");
                }}
              >
                <CalendarDays size={16} />
                My Appointments
              </button>
            </div>

            <label className="clinics-search">
              <Search size={20} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search doctor, specialty, or city..."
                aria-label="Search clinic doctors, specialties, or city"
              />
            </label>

            <div className="clinics-filters" aria-label="Filter doctors by medical system">
              {CLINIC_FILTERS.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`clinics-filter${clinicFilter === item ? " active" : ""}`}
                  onClick={() => setClinicFilter(item)}
                >
                  {item}
                </button>
              ))}
            </div>

            <section className="clinics-card-list">
              {directoryStatus ?? (filteredClinicDoctors.length === 0 ? (
                <div className="clinics-empty">
                  <Stethoscope size={36} />
                  <h3>No clinic doctors found</h3>
                  <p>No providers with clinic practice match this search.</p>
                </div>
              ) : filteredClinicDoctors.map((doctor) => {
                const nextSlot = doctor.availability.find((slot) => slot.practice_type === "clinic");

                return (
                  <article key={doctor.id} className="clinics-doctor-card">
                    <div className="clinics-doctor-top">
                      <span className="clinics-avatar">
                        {doctor.profilePhotoUrl ? (
                          <img src={doctor.profilePhotoUrl} alt="" />
                        ) : (
                          <UserRound size={32} />
                        )}
                      </span>
                      <div>
                        <h2>{doctorName(doctor)}</h2>
                        <p className="clinics-specialty">{doctorSpecialty(doctor)}</p>
                        <p className="clinics-muted">Designation: Not available</p>
                        <div className="clinics-meta-row">
                          <span className="clinics-badge">{medicalSystemLabel(doctor.medicalSystem)}</span>
                          <span className="clinics-badge clinics-verified-badge">
                            {verificationLabel(doctor.verificationStatus)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="clinics-location-row">
                      <span>
                        <MapPin size={19} />
                        {doctor.city || doctor.state
                          ? [doctor.city, doctor.state].filter(Boolean).join(", ")
                          : "Location: Not available"}
                      </span>
                      <span className="clinics-fee">Fee: <strong>{formatFee(doctor.consultationFee)}</strong></span>
                    </div>
                    <p className="clinics-muted">
                      Practice: {doctor.practiceTypes.map(practiceTypeLabel).join(" • ") || "Not available"}
                      {" · "}
                      {nextSlot
                        ? `Next available ${nextSlot.slot_date} at ${formatSlotTime(nextSlot.start_time)}`
                        : "No upcoming availability"}
                    </p>

                    <div className="clinics-card-actions">
                      <button
                        className="clinics-outline"
                        type="button"
                        onClick={() => openDoctorProfile(doctor, "clinic")}
                      >
                        View Profile
                      </button>
                      <button
                        className="clinics-primary"
                        type="button"
                        onClick={() => openBooking(doctor, "clinic")}
                      >
                        <CalendarDays size={16} />
                        Book Visit
                      </button>
                    </div>
                  </article>
                );
              }))}
            </section>
          </>
        )}

        {view === "telemedicine" && (
          <>
            <div className="clinics-subhead">
              <p>Online video and audio consultations with verified doctors</p>
              <button
                className="clinics-appointments-chip"
                type="button"
                onClick={() => {
                  setAppointmentOrigin("telemedicine");
                  setView("appointments");
                }}
              >
                <CalendarDays size={16} />
                My Appointments
              </button>
            </div>

            <label className="clinics-search">
              <Search size={18} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search doctors, specialties..."
                aria-label="Search doctors and specialties"
              />
            </label>

            <div className="clinics-filters">
              {FILTERS.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`clinics-filter${filter === item ? " active" : ""}`}
                  onClick={() => setFilter(item)}
                >
                  {item}
                </button>
              ))}
            </div>

            <section className="clinics-card-list">
              {directoryStatus ?? (filteredDoctors.length === 0 ? (
                <div className="clinics-empty">
                  <Stethoscope size={36} />
                  <h3>No doctors found</h3>
                  <p>No telemedicine providers match this search.</p>
                </div>
              ) : filteredDoctors.map((doctor) => {
                const nextSlot = doctor.availability.find((slot) => slot.practice_type === "telemedicine");

                return (
                  <article key={doctor.id} className="clinics-doctor-card">
                    <div className="clinics-doctor-top">
                      <span className="clinics-avatar">
                        {doctor.profilePhotoUrl ? (
                          <img src={doctor.profilePhotoUrl} alt="" />
                        ) : (
                          <UserRound size={32} />
                        )}
                      </span>
                      <div>
                        <h2>{doctorName(doctor)}</h2>
                        <p className="clinics-specialty">{doctorSpecialty(doctor)}</p>
                        <p className="clinics-muted">Designation: Not available</p>
                        <div className="clinics-meta-row">
                          <span className="clinics-badge">{medicalSystemLabel(doctor.medicalSystem)}</span>
                          <span className="clinics-badge clinics-verified-badge">
                            {verificationLabel(doctor.verificationStatus)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="clinics-consult-row">
                      <span>
                        <Video size={16} /> {doctor.practiceTypes.map(practiceTypeLabel).join(" • ") || "Not available"}
                      </span>
                      <span className="clinics-fee">Fee: {formatFee(doctor.consultationFee)}</span>
                    </div>
                    <p className="clinics-muted">
                      {nextSlot
                        ? `Next available ${nextSlot.slot_date} at ${formatSlotTime(nextSlot.start_time)}`
                        : "No upcoming availability"}
                    </p>

                    <div className="clinics-card-actions">
                      <button
                        className="clinics-outline"
                        type="button"
                        onClick={() => openDoctorProfile(doctor, "telemedicine")}
                      >
                        View Profile
                      </button>
                      <button
                        className="clinics-primary"
                        type="button"
                        onClick={() => openBooking(doctor, "telemedicine")}
                      >
                        <CalendarDays size={16} />
                        Book Visit
                      </button>
                    </div>
                  </article>
                );
              }))}
            </section>
          </>
        )}

        {view === "doctor" && selectedDoctor && (
          selectedDoctor.activePracticeType === "clinic" ? (
            <div className="clinics-clinic-profile">
              <section className="clinics-telemedicine-doctor">
                <span className="clinics-avatar">
                  {selectedDoctor.profilePhotoUrl ? (
                    <img src={selectedDoctor.profilePhotoUrl} alt="" />
                  ) : (
                    <UserRound size={48} />
                  )}
                </span>
                <div>
                  <h2>{doctorName(selectedDoctor)}</h2>
                  <p className="clinics-specialty">{doctorSpecialty(selectedDoctor)}</p>
                  <p className="clinics-muted">
                    Designation: Not available
                  </p>
                  <div className="clinics-meta-row">
                    <span className="clinics-badge">{medicalSystemLabel(selectedDoctor.medicalSystem)}</span>
                    <span className="clinics-badge">
                      <ShieldCheck size={14} /> {verificationLabel(selectedDoctor.verificationStatus)}
                    </span>
                  </div>
                </div>
              </section>

              <h2 className="clinics-telemedicine-section-title">Professional Credentials</h2>
              <section className="clinics-telemedicine-panel">
                <div className="clinics-credential-row">
                  <GraduationCap size={30} />
                  <div>
                    <span>Qualification</span>
                    <strong>{doctorQualifications(selectedDoctor)}</strong>
                  </div>
                </div>
                <div className="clinics-credential-row">
                  <BriefcaseBusiness size={28} />
                  <div>
                    <span>Experience</span>
                    <strong>
                      {selectedDoctor.yearsOfExperience} {selectedDoctor.yearsOfExperience === 1 ? "year" : "years"}
                    </strong>
                  </div>
                </div>
                <div className="clinics-credential-row">
                  <Banknote size={28} />
                  <div>
                    <span>Consultation Fee</span>
                    <strong className="clinics-fee">{formatFee(selectedDoctor.consultationFee)}</strong>
                  </div>
                </div>
              </section>

              <h2 className="clinics-telemedicine-section-title">Clinic &amp; Location</h2>
              <section className="clinics-telemedicine-panel clinics-clinic-location">
                <div className="clinics-clinic-address">
                  <MapPin size={30} />
                  <div>
                    <span>Clinic Address</span>
                    <strong>Not available</strong>
                  </div>
                </div>
                {(selectedDoctor.city || selectedDoctor.state) && (
                  <p className="clinics-muted">
                    City, State: {[selectedDoctor.city, selectedDoctor.state].filter(Boolean).join(", ")}
                  </p>
                )}
              </section>

              <h2 className="clinics-telemedicine-section-title">Availability</h2>
              <section className="clinics-telemedicine-panel">
                {bookingSlots.length === 0 ? (
                  <p className="clinics-muted">No upcoming availability</p>
                ) : (
                  bookingSlots.slice(0, 3).map((slot) => (
                    <p className="clinics-muted" key={slot.id}>
                      {slot.slot_date} · {formatSlotTime(slot.start_time)}–{formatSlotTime(slot.end_time)}
                    </p>
                  ))
                )}
              </section>

              <div className="clinics-telemedicine-bookbar">
                <div>
                  <span>Consultation Fee</span>
                  <strong>{formatFee(selectedDoctor.consultationFee)}</strong>
                </div>
                <button
                  className="clinics-primary"
                  type="button"
                  onClick={() => openBooking(selectedDoctor, selectedDoctor.activePracticeType)}
                >
                  <CalendarDays size={20} />
                  Book Appointment
                </button>
              </div>
            </div>
          ) : (
            <div className="clinics-telemedicine-profile">
              <section className="clinics-telemedicine-doctor">
                <span className="clinics-avatar">
                  {selectedDoctor.profilePhotoUrl ? (
                    <img src={selectedDoctor.profilePhotoUrl} alt="" />
                  ) : (
                    <UserRound size={48} />
                  )}
                </span>
                <div>
                  <h2>{doctorName(selectedDoctor)}</h2>
                  <p className="clinics-specialty">{doctorSpecialty(selectedDoctor)}</p>
                  <p className="clinics-muted">
                    Designation: Not available
                  </p>
                  <div className="clinics-meta-row">
                    <span className="clinics-badge">{medicalSystemLabel(selectedDoctor.medicalSystem)}</span>
                    <span className="clinics-badge">
                      <ShieldCheck size={14} /> {verificationLabel(selectedDoctor.verificationStatus)}
                    </span>
                  </div>
                </div>
              </section>

              <h2 className="clinics-telemedicine-section-title">Consultation Features</h2>
              <section className="clinics-telemedicine-panel">
                <div className="clinics-feature-row">
                  <span className="clinics-feature-icon"><Video size={28} /></span>
                  <div>
                    <h3>HD Video &amp; Audio Consultation</h3>
                    <p>One-on-one private remote session from the comfort of your home.</p>
                  </div>
                </div>
                <div className="clinics-feature-row">
                  <span className="clinics-feature-icon vault"><FileText size={27} /></span>
                  <div>
                    <h3>Digital Health Vault Prescription</h3>
                    <p>Doctor prescriptions are automatically saved directly to your Health Vault.</p>
                  </div>
                </div>
              </section>

              <h2 className="clinics-telemedicine-section-title">Professional Credentials</h2>
              <section className="clinics-telemedicine-panel">
                <div className="clinics-credential-row">
                  <GraduationCap size={30} />
                  <div>
                    <span>Qualification</span>
                    <strong>{doctorQualifications(selectedDoctor)}</strong>
                  </div>
                </div>
                <div className="clinics-credential-row">
                  <BriefcaseBusiness size={28} />
                  <div>
                    <span>Experience</span>
                    <strong>{selectedDoctor.yearsOfExperience} {selectedDoctor.yearsOfExperience === 1 ? "year" : "years"}</strong>
                  </div>
                </div>
              </section>

              <h2 className="clinics-telemedicine-section-title">Consultation Charges</h2>
              <section className="clinics-telemedicine-panel clinics-charge-row">
                <div className="clinics-charge-copy">
                  <strong>Telemedicine Consultation Fee</strong>
                  <span>Includes 20-minute video slot</span>
                </div>
                <strong>{formatFee(selectedDoctor.consultationFee)}</strong>
              </section>

              <p className="clinics-verification-note">
                <ShieldCheck size={22} />
                Verification status: {verificationLabel(selectedDoctor.verificationStatus)}
              </p>

              <div className="clinics-telemedicine-bookbar">
                <div>
                  <span>Consultation</span>
                  <strong>{formatFee(selectedDoctor.consultationFee)}</strong>
                </div>
                <button
                  className="clinics-primary"
                  type="button"
                  onClick={() => openBooking(selectedDoctor, selectedDoctor.activePracticeType)}
                >
                  Book Consultation
                </button>
              </div>
            </div>
          )
        )}

        {view === "book" && selectedDoctor && (
          <>
            <article className="clinics-profile-card">
              <div className="clinics-doctor-top">
                <span className="clinics-avatar">
                  {selectedDoctor.profilePhotoUrl ? (
                    <img src={selectedDoctor.profilePhotoUrl} alt="" />
                  ) : (
                    <UserRound size={32} />
                  )}
                </span>
                <div>
                  <h2>{doctorName(selectedDoctor)}</h2>
                  <p className="clinics-specialty">{doctorSpecialty(selectedDoctor)}</p>
                  <p className="clinics-muted">
                    Designation: Not available
                  </p>
                  <p className="clinics-muted">
                    {doctorQualifications(selectedDoctor)}
                  </p>
                </div>
              </div>
            </article>

            <h2 className="clinics-section-title">1. Select Consultation Date</h2>
            <div className="clinics-date-row">
              {dateOptions.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  className={`clinics-date-chip${selectedDateKey === option.key ? " active" : ""
                    }`}
                  onClick={() => {
                    setSelectedDateKey(option.key);
                    setSelectedSlot("");
                  }}
                >
                  <strong>{option.label}</strong>
                  <span>
                    {option.weekday}, {option.dateText}
                  </span>
                </button>
              ))}
            </div>

            <div className="clinics-slot-head">
              <h2 className="clinics-section-title">
                2. Select Available Time
              </h2>
              <small>{selectedDoctor.consultationDurationMinutes} mins</small>
            </div>

            {availableSlots.length === 0 ? (
              <div className="clinics-unavailable">
                <Clock3 size={24} />
                <span>No available times are listed for this provider and date.</span>
              </div>
            ) : (
              <div className="clinics-slot-grid">
                {availableSlots.map((slot) => (
                  <button
                    key={slot.id}
                    type="button"
                    className={`clinics-slot${selectedSlot === slot.id ? " active" : ""
                      }`}
                    onClick={() => setSelectedSlot(slot.id)}
                  >
                    {formatSlotTime(slot.start_time)}–{formatSlotTime(slot.end_time)}
                  </button>
                ))}
              </div>
            )}

            <h2 className="clinics-section-title">3. Review Appointment Information</h2>
            <section className="clinics-booking-review">
              <div className="clinics-review-row">
                <span>Doctor</span>
                <strong>{doctorName(selectedDoctor)}</strong>
              </div>
              <div className="clinics-review-row">
                <span>Clinic Address</span>
                <strong>{selectedDoctor.activePracticeType === "clinic" ? "Not available" : "Not applicable"}</strong>
              </div>
              <div className="clinics-review-row">
                <span>Consultation Type</span>
                <strong>{practiceTypeLabel(selectedDoctor.activePracticeType)}</strong>
              </div>
              <div className="clinics-review-row">
                <span>Date</span>
                <strong>{selectedDateKey}</strong>
              </div>
              <div className="clinics-review-row">
                <span>Time</span>
                <strong>
                  {selectedAvailability
                    ? `${formatSlotTime(selectedAvailability.start_time)}–${formatSlotTime(selectedAvailability.end_time)}`
                    : "Not selected"}
                </strong>
              </div>
              <div className="clinics-review-row">
                <span>Consultation Fee</span>
                <strong>{formatFee(selectedDoctor.consultationFee)}</strong>
              </div>
            </section>

            <div className="clinics-book-footer">
              <div>
                Consultation Fee
                <strong>{formatFee(selectedDoctor.consultationFee)}</strong>
              </div>
              {bookingError && (
                <div className="clinics-unavailable" role="alert">
                  <span>{bookingError}</span>
                </div>
              )}
              <button
                className="clinics-primary"
                type="button"
                disabled={!canConfirm || bookingLoading}
                onClick={confirmBooking}
              >
                {bookingLoading ? "Saving Booking…" : "Confirm Booking"}
              </button>
            </div>
          </>
        )}

        {view === "appointments" && (
          <>
            {bookingMessage && (
              <p className="clinics-success">{bookingMessage}</p>
            )}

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
            ) : appointments.length === 0 ? (
              <div className="clinics-empty">
                <Clock3 size={36} />
                <h3>No appointments yet</h3>
                <p>Book a consultation to see it listed here.</p>
              </div>
            ) : (
              <section className="clinics-card-list">
                {appointments.map((appointment) => (
                  <article key={appointment.id} className="clinics-place-card">
                    <h2>{appointment.doctorName || "Doctor name not available"}</h2>
                    <p className="clinics-specialty">{appointmentDateLabel(appointment.appointmentDate)}</p>
                    <p className="clinics-muted">
                      {practiceTypeLabel(appointment.appointmentType)} · {formatSlotTime(appointment.startTime)}–{formatSlotTime(appointment.endTime)} · {formatFee(appointment.consultationFee)}
                    </p>
                    <p className="clinics-muted">
                      Status: {appointment.status} · Payment: {appointment.paymentStatus}
                    </p>
                    {appointment.appointmentType === "telemedicine" &&
                      ["approved", "confirmed", "scheduled"].includes(
                        appointment.status.toLowerCase()
                      ) &&
                      appointment.paymentStatus.toLowerCase() === "paid" && (
                        <button
                          type="button"
                          onClick={() => {
                            console.log("Join Call clicked");
                            console.log("Appointment ID:", appointment.id);
                            console.log("Start:", appointment.appointmentDate, appointment.startTime);
                            console.log("End:", appointment.appointmentDate, appointment.endTime);
                            setSelectedCallAppointment({
                              id: appointment.id,
                              patientName: appointment.doctorName || "Doctor",
                              appointmentStart: `${appointment.appointmentDate}T${appointment.startTime}`,
                              appointmentEnd: `${appointment.appointmentDate}T${appointment.endTime}`,
                            });
                            setIsCallOpen(true);
                          }}
                          className="clinics-primary-button"
                        >
                          Join Call
                        </button>
                      )}

                  </article>
                ))}
              </section>
            )}
          </>
        )}
      </main>

      {selectedCallAppointment && (
        <AgoraDoctorCallModal
          isOpen={isCallOpen}
          appointmentId={selectedCallAppointment.id}
          patientName={selectedCallAppointment.patientName}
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