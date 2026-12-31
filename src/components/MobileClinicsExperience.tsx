import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUpRight,
  CalendarDays,
  Clock3,
  ExternalLink,
  LoaderCircle,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  Stethoscope,
  Truck,
  X,
} from "lucide-react";
import mobileVanImage from "../assets/medihub-mobile-clinic.jpg";
import { preloadHeroImage } from "../lib/preloadHeroImage";
import { useAuth } from "../context/AuthContext";
import { getUserProfile } from "../services/homeService";
import {
  getGeoDistricts,
  getGeoGramPanchayats,
  getGeoMandals,
  getGeoStates,
} from "../services/geoLocationService";
import {
  bookMobileCampAppointment,
  getMyMobileCampAppointments,
  getScheduledMobileCamps,
  type MobileCampAppointment,
  type MobileCampAppointmentStatus,
  type MobileCamp,
} from "../services/mobileCampReadService";

type AppointmentSlot = {
  value: string;
  label: string;
};

const requestedServices = [
  "BP Test",
  "Sugar Test",
  "ECG",
  "General Consultation",
];
const NO_MOBILE_CAMP_APPOINTMENTS: MobileCampAppointment[] = [];

type GeographyLoadingState = {
  states: boolean;
  districts: boolean;
  mandals: boolean;
  gramPanchayats: boolean;
};

type GeographyErrors = Partial<Record<keyof GeographyLoadingState, string>>;

function parseTime(value: string) {
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(value.trim());
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function formatTime(totalMinutes: number) {
  const date = new Date();
  date.setHours(Math.floor(totalMinutes / 60), totalMinutes % 60, 0, 0);
  return date.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatCampTime(value: string) {
  const minutes = parseTime(value);
  return minutes === null ? value : formatTime(minutes);
}

function getAppointmentSlots(
  startTime: string,
  endTime: string,
  scheduledDate?: string,
): AppointmentSlot[] {
  const start = parseTime(startTime);
  const end = parseTime(endTime);
  if (start === null || end === null || end <= start) return [];

  let minMinute = start;
  if (scheduledDate) {
    const now = new Date();
    const istToday = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
    if (scheduledDate === istToday) {
      const istTimeParts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).formatToParts(now);
      const hour = Number(istTimeParts.find((p) => p.type === "hour")?.value ?? 0);
      const minute = Number(istTimeParts.find((p) => p.type === "minute")?.value ?? 0);
      minMinute = Math.max(start, hour * 60 + minute + 1);
    }
  }

  const slots: AppointmentSlot[] = [];
  for (let minute = start; minute + 15 <= end; minute += 15) {
    if (minute < minMinute) continue;
    slots.push({
      value: `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`,
      label: `${formatTime(minute)} – ${formatTime(minute + 15)}`,
    });
  }
  return slots;
}

function formatCampDate(value: string) {
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}

function normalizeLocation(value: string) {
  return value.trim().toLocaleLowerCase("en");
}

function normalizeTimeSlot(value: string) {
  const match = /^(\d{1,2}):(\d{2})/.exec(value.trim());
  return match
    ? `${match[1].padStart(2, "0")}:${match[2]}`
    : value.trim();
}

function getErrorCode(error: unknown): string | null {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string"
  ) {
    return error.code;
  }
  return null;
}

function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="mc-empty-state">
      <span className="mc-empty-icon">
        <Truck size={25} aria-hidden="true" />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  );
}

export function MobileCampAppointments() {
  const { user } = useAuth();
  const [result, setResult] = useState<{
    userId: string;
    reloadKey: number;
    appointments: MobileCampAppointment[];
    error: string;
  } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    const userId = user?.id;
    if (!userId) return () => {
      isCurrent = false;
    };

    getMyMobileCampAppointments()
      .then((appointments) => {
        if (isCurrent) {
          setResult({
            userId,
            reloadKey,
            appointments,
            error: "",
          });
        }
      })
      .catch((fetchError: unknown) => {
        if (!isCurrent) return;
        console.error("Mobile camp appointments lookup failed:", fetchError);
        setResult({
          userId,
          reloadKey,
          appointments: [],
          error:
            fetchError instanceof Error
              ? fetchError.message
              : "Unable to load your mobile camp appointments.",
        });
      });

    return () => {
      isCurrent = false;
    };
  }, [user?.id, reloadKey]);

  const currentResult =
    result && result.userId === user?.id && result.reloadKey === reloadKey
      ? result
      : null;
  const isLoading = Boolean(user?.id) && !currentResult;
  const error = currentResult?.error ?? "";
  const appointments =
    currentResult?.appointments ?? NO_MOBILE_CAMP_APPOINTMENTS;

  return (
    <>
      <style>{`
        .mc-appointments-loading,
        .mc-appointments-empty,
        .mc-appointments-error {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 18px;
          border: 1px solid #e1ebe4;
          border-radius: 14px;
          background: #fbfdfb;
          color: #53675a;
          font-size: 13px;
          line-height: 1.5;
        }

        .mc-appointments-error {
          justify-content: space-between;
          border-color: #f0c8c4;
          background: #fff8f7;
          color: #8c3730;
        }

        .mc-appointments-error button {
          display: inline-flex;
          min-height: 38px;
          align-items: center;
          gap: 7px;
          padding: 0 12px;
          border: 1px solid #e4c2bd;
          border-radius: 9px;
          background: #fff;
          color: #783b35;
          cursor: pointer;
          font: inherit;
          font-weight: 700;
        }

        .mc-appointment-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px;
        }

        .mc-appointment-card {
          min-width: 0;
          padding: 17px;
          border: 1px solid #e1ebe4;
          border-radius: 15px;
          background: #fff;
        }

        .mc-appointment-card-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 12px;
        }

        .mc-appointment-card h3 {
          margin: 0;
          color: #214832;
          font-size: 16px;
          line-height: 1.4;
        }

        .mc-appointment-status {
          flex: 0 0 auto;
          padding: 5px 9px;
          border-radius: 999px;
          background: #edf4ee;
          color: #286343;
          font-size: 11px;
          font-weight: 750;
          text-transform: capitalize;
        }

        .mc-appointment-facts {
          display: grid;
          gap: 8px;
          color: #617267;
          font-size: 12px;
          line-height: 1.5;
        }

        .mc-appointment-fact {
          display: flex;
          align-items: flex-start;
          gap: 8px;
          min-width: 0;
          overflow-wrap: anywhere;
        }

        .mc-appointment-fact svg {
          flex: 0 0 auto;
          margin-top: 1px;
          color: #39734e;
        }

        .mc-appointment-services {
          margin: 12px 0 0;
          padding-top: 11px;
          border-top: 1px solid #edf1ee;
          color: #53675a;
          font-size: 12px;
          line-height: 1.5;
        }

        @media (max-width: 680px) {
          .mc-appointment-grid {
            grid-template-columns: 1fr;
          }
        }

        @media (max-width: 480px) {
          .mc-appointments-error {
            align-items: flex-start;
            flex-direction: column;
          }
        }
      `}</style>

      {isLoading ? (
        <div className="mc-appointments-loading" role="status">
          <LoaderCircle size={18} aria-hidden="true" />
          Loading your mobile camp appointments…
        </div>
      ) : error ? (
        <div className="mc-appointments-error" role="alert">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
          >
            <RefreshCw size={14} aria-hidden="true" />
            Try again
          </button>
        </div>
      ) : !user?.id ? (
        <div className="mc-appointments-empty">
          Sign in to view your mobile camp appointments.
        </div>
      ) : appointments.length === 0 ? (
        <div className="mc-appointments-empty">
          You have not booked any mobile camp appointments yet.
        </div>
      ) : (
        <div className="mc-appointment-grid">
          {appointments.map((appointment) => {
            const camp = appointment.camp;
            return (
              <article className="mc-appointment-card" key={appointment.id}>
                <header className="mc-appointment-card-header">
                  <h3>{camp?.areaName || "Mobile camp"}</h3>
                  <span className="mc-appointment-status">
                    {appointment.status
                      .replace(/[_-]+/g, " ")
                      .toLocaleLowerCase("en")}
                  </span>
                </header>
                <div className="mc-appointment-facts">
                  <div className="mc-appointment-fact">
                    <CalendarDays size={15} aria-hidden="true" />
                    {camp
                      ? formatCampDate(camp.scheduledDate)
                      : "Camp date unavailable"}
                  </div>
                  <div className="mc-appointment-fact">
                    <MapPin size={15} aria-hidden="true" />
                    {camp
                      ? [
                          camp.areaName,
                          camp.district,
                          camp.state,
                        ]
                          .filter(Boolean)
                          .join(", ") || "Location unavailable"
                      : "Camp location unavailable"}
                  </div>
                  <div className="mc-appointment-fact">
                    <Truck size={15} aria-hidden="true" />
                    {camp
                      ? [
                          camp.vanName,
                          camp.registrationNumber,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "Van details unavailable"
                      : "Van details unavailable"}
                  </div>
                  <div className="mc-appointment-fact">
                    <Clock3 size={15} aria-hidden="true" />
                    Selected time: {formatCampTime(appointment.timeSlot)}
                  </div>
                </div>
                <p className="mc-appointment-services">
                  Tests/services:{" "}
                  {appointment.testsRequested.length
                    ? appointment.testsRequested.join(", ")
                    : "None selected"}
                </p>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}

export default function MobileClinicsExperience() {
  preloadHeroImage(mobileVanImage);
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState("");
  const [districtFilter, setDistrictFilter] = useState("");
  const [mandalFilter, setMandalFilter] = useState("");
  const [gramPanchayatFilter, setGramPanchayatFilter] = useState("");
  const [states, setStates] = useState<string[]>([]);
  const [districts, setDistricts] = useState<string[]>([]);
  const [mandals, setMandals] = useState<string[]>([]);
  const [gramPanchayats, setGramPanchayats] = useState<string[]>([]);
  const [geographyLoading, setGeographyLoading] =
    useState<GeographyLoadingState>({
      states: true,
      districts: false,
      mandals: false,
      gramPanchayats: false,
    });
  const [geographyErrors, setGeographyErrors] = useState<GeographyErrors>({});
  const [geographyReloadKey, setGeographyReloadKey] = useState(0);
  const [profileState, setProfileState] = useState("");
  const [profileDistrict, setProfileDistrict] = useState("");
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [profileError, setProfileError] = useState("");
  const [camps, setCamps] = useState<MobileCamp[]>([]);
  const [isLoadingCamps, setIsLoadingCamps] = useState(false);
  const [campsError, setCampsError] = useState("");
  const [vanDetailsError, setVanDetailsError] = useState("");
  const [campReloadKey, setCampReloadKey] = useState(0);
  const [selectedCamp, setSelectedCamp] = useState<MobileCamp | null>(null);
  const [isCampDetailsOpen, setIsCampDetailsOpen] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState("");
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [appointmentsResult, setAppointmentsResult] = useState<{
    userId: string;
    reloadKey: number;
    appointments: MobileCampAppointment[];
    error: string;
  } | null>(null);
  const [appointmentsReloadKey, setAppointmentsReloadKey] = useState(0);
  const [isBooking, setIsBooking] = useState(false);
  const [isBookingConfirmationOpen, setIsBookingConfirmationOpen] =
    useState(false);
  const [bookingError, setBookingError] = useState("");
  const [bookingMessage, setBookingMessage] = useState("");
  const bookingInFlight = useRef(false);

  useEffect(() => {
    let isCurrent = true;

    if (!user?.id) {
      setProfileState("");
      setProfileDistrict("");
      setStateFilter("");
      setDistrictFilter("");
      setMandalFilter("");
      setGramPanchayatFilter("");
      setIsLoadingProfile(false);
      setProfileError("");
      return () => {
        isCurrent = false;
      };
    }

    setIsLoadingProfile(true);
    setProfileError("");

    getUserProfile(user.id)
      .then((profile) => {
        if (!isCurrent) return;
        const state = profile?.state?.trim() ?? "";
        const district = profile?.district?.trim() ?? "";
        setProfileState(state);
        setProfileDistrict(district);
        setStateFilter((current) => current || state);
      })
      .catch((error: unknown) => {
        if (!isCurrent) return;
        console.error("Mobile clinics profile lookup failed:", error);
        setProfileError("Your profile location could not be loaded. Camps are shown without profile-state filtering.");
      })
      .finally(() => {
        if (isCurrent) setIsLoadingProfile(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [user?.id]);

  useEffect(() => {
    let isCurrent = true;
    setGeographyLoading((current) => ({ ...current, states: true }));
    setGeographyErrors((current) => ({ ...current, states: undefined }));

    getGeoStates()
      .then((values) => {
        if (isCurrent) setStates(values);
      })
      .catch((error: unknown) => {
        if (!isCurrent) return;
        console.error("Mobile clinics state lookup failed:", error);
        setGeographyErrors((current) => ({
          ...current,
          states:
            error instanceof Error
              ? error.message
              : "Unable to load states. Please try again.",
        }));
      })
      .finally(() => {
        if (isCurrent) {
          setGeographyLoading((current) => ({ ...current, states: false }));
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [geographyReloadKey]);

  useEffect(() => {
    let isCurrent = true;
    if (!stateFilter) {
      setDistricts([]);
      setGeographyLoading((current) => ({ ...current, districts: false }));
      return () => {
        isCurrent = false;
      };
    }

    setDistricts([]);
    setGeographyLoading((current) => ({ ...current, districts: true }));
    setGeographyErrors((current) => ({ ...current, districts: undefined }));
    getGeoDistricts(stateFilter)
      .then((values) => {
        if (!isCurrent) return;
        setDistricts(values);
        setDistrictFilter((current) => {
          if (!current) return "";
          return (
            values.find(
              (value) => normalizeLocation(value) === normalizeLocation(current),
            ) ?? ""
          );
        });
      })
      .catch((error: unknown) => {
        if (!isCurrent) return;
        console.error("Mobile clinics district lookup failed:", error);
        setGeographyErrors((current) => ({
          ...current,
          districts:
            error instanceof Error
              ? error.message
              : "Unable to load districts. Please try again.",
        }));
      })
      .finally(() => {
        if (isCurrent) {
          setGeographyLoading((current) => ({ ...current, districts: false }));
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [stateFilter, geographyReloadKey]);

  useEffect(() => {
    let isCurrent = true;
    if (!stateFilter || !districtFilter) {
      setMandals([]);
      setGeographyLoading((current) => ({ ...current, mandals: false }));
      return () => {
        isCurrent = false;
      };
    }

    setMandals([]);
    setGeographyLoading((current) => ({ ...current, mandals: true }));
    setGeographyErrors((current) => ({ ...current, mandals: undefined }));
    getGeoMandals(stateFilter, districtFilter)
      .then((values) => {
        if (isCurrent) setMandals(values);
      })
      .catch((error: unknown) => {
        if (!isCurrent) return;
        console.error("Mobile clinics mandal lookup failed:", error);
        setGeographyErrors((current) => ({
          ...current,
          mandals:
            error instanceof Error
              ? error.message
              : "Unable to load mandals. Please try again.",
        }));
      })
      .finally(() => {
        if (isCurrent) {
          setGeographyLoading((current) => ({ ...current, mandals: false }));
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [stateFilter, districtFilter, geographyReloadKey]);

  useEffect(() => {
    let isCurrent = true;
    if (!stateFilter || !districtFilter || !mandalFilter) {
      setGramPanchayats([]);
      setGeographyLoading((current) => ({
        ...current,
        gramPanchayats: false,
      }));
      return () => {
        isCurrent = false;
      };
    }

    setGramPanchayats([]);
    setGeographyLoading((current) => ({
      ...current,
      gramPanchayats: true,
    }));
    setGeographyErrors((current) => ({
      ...current,
      gramPanchayats: undefined,
    }));
    getGeoGramPanchayats(stateFilter, districtFilter, mandalFilter)
      .then((values) => {
        if (isCurrent) setGramPanchayats(values);
      })
      .catch((error: unknown) => {
        if (!isCurrent) return;
        console.error("Mobile clinics Gram Panchayat lookup failed:", error);
        setGeographyErrors((current) => ({
          ...current,
          gramPanchayats:
            error instanceof Error
              ? error.message
              : "Unable to load Gram Panchayats. Please try again.",
        }));
      })
      .finally(() => {
        if (isCurrent) {
          setGeographyLoading((current) => ({
            ...current,
            gramPanchayats: false,
          }));
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [stateFilter, districtFilter, mandalFilter, geographyReloadKey]);

  useEffect(() => {
    let isCurrent = true;
    setIsLoadingCamps(true);
    setCampsError("");
    setVanDetailsError("");

    getScheduledMobileCamps()
      .then((result) => {
        if (!isCurrent) return;
        setCamps(result.camps);
        setVanDetailsError(result.vanDetailsError ?? "");
      })
      .catch((error: unknown) => {
        if (!isCurrent) return;
        console.error("Scheduled mobile camps lookup failed:", error);
        setCampsError(
          error instanceof Error
            ? error.message
            : "Unable to load upcoming mobile camps. Please try again later.",
        );
        setCamps([]);
      })
      .finally(() => {
        if (isCurrent) setIsLoadingCamps(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [campReloadKey]);

  useEffect(() => {
    let isCurrent = true;
    const userId = user?.id;
    if (!userId) return () => {
      isCurrent = false;
    };

    getMyMobileCampAppointments()
      .then((appointments) => {
        if (isCurrent) {
          setAppointmentsResult({
            userId,
            reloadKey: appointmentsReloadKey,
            appointments,
            error: "",
          });
        }
      })
      .catch((error: unknown) => {
        if (!isCurrent) return;
        console.error("Mobile camp appointments lookup failed:", error);
        setAppointmentsResult({
          userId,
          reloadKey: appointmentsReloadKey,
          appointments: [],
          error:
            error instanceof Error
              ? error.message
              : "Unable to load your mobile camp appointments.",
        });
      });

    return () => {
      isCurrent = false;
    };
  }, [user?.id, appointmentsReloadKey]);

  const currentAppointmentsResult =
    appointmentsResult &&
    appointmentsResult.userId === user?.id &&
    appointmentsResult.reloadKey === appointmentsReloadKey
      ? appointmentsResult
      : null;
  const appointments =
    currentAppointmentsResult?.appointments ?? NO_MOBILE_CAMP_APPOINTMENTS;
  const isLoadingAppointments =
    Boolean(user?.id) && !currentAppointmentsResult;
  const appointmentsError =
    currentAppointmentsResult?.error ??
    (!user?.id ? "Sign in to view and book mobile camp appointments." : "");

  const filteredCamps = useMemo(() => {
    const query = search.trim().toLowerCase();
    return camps.filter((camp) => {
      const matchesSearch =
        !query ||
        `${camp.areaName} ${camp.district} ${camp.state} ${camp.vanName ?? ""}`
          .toLowerCase()
          .includes(query);
      const areaName = normalizeLocation(camp.areaName);
      return (
        matchesSearch &&
        (!stateFilter ||
          normalizeLocation(camp.state) === normalizeLocation(stateFilter)) &&
        (!districtFilter ||
          normalizeLocation(camp.district) === normalizeLocation(districtFilter)) &&
        (!mandalFilter ||
          areaName.includes(normalizeLocation(mandalFilter))) &&
        (!gramPanchayatFilter ||
          areaName.includes(normalizeLocation(gramPanchayatFilter)))
      );
    });
  }, [
    camps,
    districtFilter,
    gramPanchayatFilter,
    mandalFilter,
    search,
    stateFilter,
  ]);

  const slots = selectedCamp
    ? getAppointmentSlots(selectedCamp.startTime, selectedCamp.endTime, selectedCamp.scheduledDate)
    : [];
  const knownBookedSlots = useMemo(
    () =>
      new Set(
        appointments
          .filter((appointment) => appointment.campId === selectedCamp?.id)
          .map((appointment) => normalizeTimeSlot(appointment.timeSlot)),
      ),
    [appointments, selectedCamp?.id],
  );

  function scrollToCamps() {
    document.getElementById("mobile-camps-list")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  function closeDetails() {
    setIsCampDetailsOpen(false);
  }

  function selectCamp(camp: MobileCamp) {
    setSelectedCamp(camp);
    setSelectedSlot("");
    setSelectedServices([]);
    setBookingError("");
    setBookingMessage("");
    setIsCampDetailsOpen(true);
  }

  function resetCampSelection() {
    setSelectedCamp(null);
    setSelectedSlot("");
    setSelectedServices([]);
    setIsCampDetailsOpen(false);
    setBookingError("");
    setBookingMessage("");
  }

  function handleStateFilterChange(value: string) {
    setStateFilter(value);
    setDistrictFilter("");
    setMandalFilter("");
    setGramPanchayatFilter("");
    resetCampSelection();
  }

  function handleDistrictFilterChange(value: string) {
    setDistrictFilter(value);
    setMandalFilter("");
    setGramPanchayatFilter("");
    resetCampSelection();
  }

  function handleMandalFilterChange(value: string) {
    setMandalFilter(value);
    setGramPanchayatFilter("");
    resetCampSelection();
  }

  function handleGramPanchayatFilterChange(value: string) {
    setGramPanchayatFilter(value);
    resetCampSelection();
  }

  function scrollToBooking() {
    closeDetails();
    document.getElementById("mobile-camp-booking")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  function handleDialogKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") closeDetails();
  }

  function toggleService(service: string) {
    setSelectedServices((current) =>
      current.includes(service)
        ? current.filter((item) => item !== service)
        : [...current, service],
    );
  }

  function validateAppointment(): boolean {
    setBookingError("");
    setBookingMessage("");

    if (!user?.id) {
      setBookingError("Sign in before booking a mobile camp appointment.");
      return false;
    }
    if (!selectedCamp) {
      setBookingError("Select an upcoming camp before confirming.");
      return false;
    }
    if (!selectedSlot) {
      setBookingError("Select a time slot before confirming.");
      return false;
    }
    if (!profileState.trim() || !selectedCamp.state.trim()) {
      setBookingError(
        "Your profile state and the camp state are required to determine the existing booking status.",
      );
      return false;
    }
    if (isLoadingAppointments || appointmentsError) {
      setBookingError(
        "Your existing mobile camp appointments could not be verified. Reload them before booking.",
      );
      return false;
    }
    if (knownBookedSlots.has(normalizeTimeSlot(selectedSlot))) {
      setBookingError("You already have an appointment for this camp time slot.");
      return false;
    }

    return true;
  }

  function handleOpenBookingConfirmation() {
    if (validateAppointment()) {
      setIsBookingConfirmationOpen(true);
    }
  }

  async function handleConfirmBooking() {
    if (bookingInFlight.current || !validateAppointment()) return;

    const camp = selectedCamp;
    const timeSlot = selectedSlot;
    if (!camp || !timeSlot) return;

    const sameState =
      normalizeLocation(profileState) === normalizeLocation(camp.state);
    const status: MobileCampAppointmentStatus = sameState ? "approved" : "booked";
    bookingInFlight.current = true;
    setIsBooking(true);
    try {
      await bookMobileCampAppointment({
        campId: camp.id,
        timeSlot,
        testsRequested: selectedServices,
        status,
      });
      setBookingMessage(
        status === "approved"
          ? "Appointment created with status Approved."
          : "Appointment created with status Booked. Check My Appointments for any status updates.",
      );
      setSelectedSlot("");
      setSelectedServices([]);
      setIsBookingConfirmationOpen(false);
      setAppointmentsReloadKey((key) => key + 1);
    } catch (error: unknown) {
      if (getErrorCode(error) === "23505") {
        setBookingError(
          "This time slot has already been booked. Choose another slot.",
        );
        setAppointmentsReloadKey((key) => key + 1);
      } else {
        console.error("Mobile camp appointment booking failed:", error);
        setBookingError(
          error instanceof Error
            ? error.message
            : "Unable to book this mobile camp appointment. Please try again.",
        );
      }
    } finally {
      bookingInFlight.current = false;
      setIsBooking(false);
    }
  }

  return (
    <div className="mobile-clinics-experience">
      <style>{`
        .mobile-clinics-experience {
          --mc-green: var(--alakart-primary-green, #17613a);
          --mc-ink: #193d2d;
          --mc-muted: #6d7c73;
          --mc-line: #e1ebe4;
          width: min(1280px, 100%);
          margin: 0 auto;
          padding: 0 0 52px;
          color: var(--mc-ink);
          font-family: Inter, Arial, sans-serif;
        }

        .mc-sr-only {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip: rect(0, 0, 0, 0);
          white-space: nowrap;
          clip-path: inset(50%);
        }

        .mc-hero {
          position: relative;
          isolation: isolate;
          display: flex;
          min-height: 430px;
          align-items: center;
          overflow: hidden;
          padding: 48px;
          border: 1px solid #dfe9e1;
          border-radius: 28px;
          background-position: center 32%;
          background-size: cover;
          box-shadow: 0 14px 36px rgba(28, 62, 40, .1);
        }

        .mc-hero::before {
          position: absolute;
          z-index: -1;
          inset: 0;
          background: linear-gradient(90deg, rgba(7, 42, 25, .92) 0%, rgba(12, 55, 33, .78) 48%, rgba(12, 55, 33, .14) 100%);
          content: "";
        }

        .mc-hero-content {
          width: min(840px, 100%);
          color: #fff;
        }

        .mc-eyebrow {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          color: #d7eddd;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 1.4px;
          text-transform: uppercase;
        }

        .mc-eyebrow::before {
          width: 22px;
          height: 2px;
          border-radius: 2px;
          background: #b7dfc2;
          content: "";
        }

        .mc-hero h2 {
          max-width: 600px;
          margin: 15px 0 12px;
          color: #fff;
          font-size: clamp(32px, 4vw, 48px);
          font-weight: 780;
          letter-spacing: -1.6px;
          line-height: 1.08;
        }

        .mc-hero p {
          max-width: 540px;
          margin: 0;
          color: rgba(255,255,255,.88);
          font-size: 15px;
          line-height: 1.7;
        }

        .mc-location-display {
          display: flex;
          flex-wrap: wrap;
          gap: 9px;
          margin-top: 21px;
        }

        .mc-location-chip {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 8px 11px;
          border: 1px solid rgba(255,255,255,.26);
          border-radius: 999px;
          background: rgba(255,255,255,.12);
          color: #fff;
          font-size: 12px;
          backdrop-filter: blur(8px);
        }

        .mc-location-chip strong {
          color: #e5f4e9;
          font-weight: 750;
        }

        .mc-primary-button {
          display: inline-flex;
          min-height: 46px;
          align-items: center;
          justify-content: center;
          gap: 9px;
          margin-top: 23px;
          padding: 0 18px;
          border: 1px solid #fff;
          border-radius: 12px;
          background: #fff;
          box-shadow: 0 8px 18px rgba(0,0,0,.15);
          color: #174b2d;
          cursor: pointer;
          font: inherit;
          font-size: 13px;
          font-weight: 750;
          transition: transform .18s ease, box-shadow .18s ease, background .18s ease;
        }

        .mc-primary-button:hover:not(:disabled) {
          transform: translateY(-2px);
          background: #f0f7f2;
          box-shadow: 0 11px 22px rgba(0,0,0,.2);
        }

        .mc-primary-button:focus-visible,
        .mc-filter-input:focus-visible,
        .mc-filter-select:focus-visible,
        .mc-search-input:focus-visible,
        .mc-service-option input:focus-visible,
        .mc-slot-button:focus-visible,
        .mc-card-button:focus-visible,
        .mc-dialog-close:focus-visible {
          outline: 3px solid rgba(63, 135, 88, .42);
          outline-offset: 3px;
        }

        .mc-section {
          width: min(1280px, 100%);
          margin: 24px auto 0;
        }

        .mc-alert {
          display: flex;
          align-items: flex-start;
          gap: 9px;
          margin: 0 0 14px;
          padding: 12px 14px;
          border: 1px solid #f0d7c8;
          border-radius: 12px;
          background: #fff8f4;
          color: #854c2f;
          font-size: 12px;
          line-height: 1.55;
        }

        .mc-alert svg {
          flex: 0 0 auto;
          margin-top: 1px;
        }

        .mc-retry-button {
          flex: 0 0 auto;
          margin-left: auto;
          padding: 5px 9px;
          border: 1px solid #e8c7b5;
          border-radius: 8px;
          background: #fff;
          color: #854c2f;
          cursor: pointer;
          font: inherit;
          font-size: 11px;
          font-weight: 750;
        }

        .mc-loading-state {
          display: flex;
          min-height: 180px;
          align-items: center;
          justify-content: center;
          gap: 10px;
          border: 1px solid var(--mc-line);
          border-radius: 19px;
          background: #fff;
          color: #5d7464;
          font-size: 13px;
        }

        .mc-loading-state svg {
          animation: mc-spin .9s linear infinite;
          color: var(--mc-green);
        }

        @keyframes mc-spin {
          to { transform: rotate(360deg); }
        }

        .mc-section-heading {
          margin-bottom: 17px;
        }

        .mc-section-heading span {
          color: var(--mc-green);
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1.2px;
          text-transform: uppercase;
        }

        .mc-section-heading h2 {
          margin: 6px 0 5px;
          color: var(--mc-ink);
          font-size: clamp(22px, 2.5vw, 29px);
          font-weight: 800;
          letter-spacing: -.6px;
        }

        .mc-section-heading p {
          margin: 0;
          color: var(--mc-muted);
          font-size: 13px;
          line-height: 1.6;
        }

        .mc-discovery-tools {
          display: grid;
          grid-template-columns: minmax(220px, 1.4fr) repeat(4, minmax(130px, .75fr));
          gap: 12px;
          margin-bottom: 18px;
          padding: 14px;
          border: 1px solid var(--mc-line);
          border-radius: 17px;
          background: #fff;
          box-shadow: 0 5px 18px rgba(24, 58, 36, .035);
        }

        .mc-filter-note {
          margin: -6px 3px 15px;
          color: var(--mc-muted);
          font-size: 11px;
          line-height: 1.5;
        }

        .mc-search-wrap {
          position: relative;
          display: flex;
          align-items: center;
        }

        .mc-search-wrap > svg {
          position: absolute;
          left: 13px;
          color: #75867b;
          pointer-events: none;
        }

        .mc-search-input,
        .mc-filter-input,
        .mc-filter-select {
          width: 100%;
          height: 44px;
          padding: 0 13px;
          border: 1px solid #e1e9e3;
          border-radius: 11px;
          background: #fbfdfb;
          color: #213d2d;
          font: inherit;
          font-size: 13px;
        }

        .mc-filter-input[readonly] {
          color: #5c7063;
          cursor: default;
        }

        .mc-filter-select:disabled {
         background: #f0f3f1;
         color: #89958d;
         cursor: not-allowed;
        }

        .mc-search-input {
          padding-left: 40px;
        }

        .mc-search-input::placeholder,
        .mc-filter-input::placeholder {
          color: #87948b;
        }

        .mc-camp-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 17px;
        }

        .mc-camp-card {
          overflow: hidden;
          border: 1px solid var(--mc-line);
          border-radius: 19px;
          background: #fff;
          box-shadow: 0 6px 20px rgba(24, 58, 36, .05);
          transition: transform .2s ease, box-shadow .2s ease, border-color .2s ease;
        }

        .mc-camp-card:hover {
          transform: translateY(-4px);
          border-color: #cfe2d4;
          box-shadow: 0 14px 30px rgba(24, 58, 36, .11);
        }

        .mc-camp-image {
          position: relative;
          overflow: hidden;
          aspect-ratio: 1.8;
          background: #eaf2ec;
        }

        .mc-camp-image img {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform .4s ease;
        }

        .mc-camp-card:hover .mc-camp-image img {
          transform: scale(1.04);
        }

        .mc-status {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 6px 9px;
          border: 1px solid #cfe6d4;
          border-radius: 999px;
          background: #edf8ef;
          color: #24663c;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: .3px;
          text-transform: capitalize;
        }

        .mc-camp-image .mc-status {
          position: absolute;
          top: 12px;
          right: 12px;
        }

        .mc-camp-card-body {
          padding: 17px;
        }

        .mc-camp-card h3 {
          margin: 0 0 10px;
          color: var(--mc-ink);
          font-size: 17px;
          font-weight: 780;
        }

        .mc-camp-meta {
          display: flex;
          align-items: flex-start;
          gap: 8px;
          margin: 8px 0;
          color: var(--mc-muted);
          font-size: 12px;
          line-height: 1.5;
        }

        .mc-camp-meta svg {
          flex: 0 0 auto;
          margin-top: 1px;
          color: var(--mc-green);
        }

        .mc-card-button {
          display: inline-flex;
          min-height: 39px;
          align-items: center;
          gap: 7px;
          margin-top: 11px;
          padding: 0 13px;
          border: 1px solid #d5e7da;
          border-radius: 10px;
          background: #f0f8f2;
          color: var(--mc-green);
          cursor: pointer;
          font: inherit;
          font-size: 12px;
          font-weight: 750;
          transition: background .18s ease, border-color .18s ease;
        }

        .mc-card-button:hover {
          border-color: #b9d8c2;
          background: #e6f3e9;
        }

        .mc-empty-state {
          display: flex;
          min-height: 225px;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 30px 20px;
          border: 1px dashed #cfded3;
          border-radius: 19px;
          background: linear-gradient(145deg, #fff, #f8fbf8);
          text-align: center;
        }

        .mc-empty-icon {
          display: grid;
          width: 54px;
          height: 54px;
          place-items: center;
          border: 1px solid #d5e8da;
          border-radius: 17px;
          background: #edf7ef;
          color: var(--mc-green);
        }

        .mc-empty-state h3 {
          margin: 14px 0 6px;
          color: var(--mc-ink);
          font-size: 16px;
          font-weight: 780;
        }

        .mc-empty-state p {
          max-width: 460px;
          margin: 0;
          color: var(--mc-muted);
          font-size: 12px;
          line-height: 1.6;
        }

        .mc-booking-panel {
          display: grid;
          grid-template-columns: minmax(0, 1.2fr) minmax(260px, .8fr);
          gap: 18px;
          padding: 20px;
          border: 1px solid var(--mc-line);
          border-radius: 19px;
          background: #fff;
          box-shadow: 0 6px 20px rgba(24, 58, 36, .045);
        }

        #mobile-camp-booking {
          scroll-margin-top: 24px;
        }

        .mc-selected-camp {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 5px 16px;
          margin: 14px 0 18px;
          padding: 14px;
          border: 1px solid #deebe2;
          border-radius: 13px;
          background: #f7fbf8;
        }

        .mc-selected-camp span {
          display: block;
          margin-bottom: 4px;
          color: var(--mc-muted);
          font-size: 10px;
          font-weight: 700;
          text-transform: uppercase;
        }

        .mc-selected-camp strong {
          color: var(--mc-ink);
          font-size: 12px;
          line-height: 1.5;
          overflow-wrap: anywhere;
        }

        .mc-available-equipment p,
        .mc-details-equipment p {
          margin: 0 0 12px;
          color: var(--mc-muted);
          font-size: 12px;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }

        .mc-details-equipment {
          margin: 12px 0;
          padding: 12px;
          border: 1px solid var(--mc-line);
          border-radius: 12px;
          background: #f8fbf8;
        }

        .mc-details-equipment h3 {
          margin: 0 0 6px;
          color: var(--mc-ink);
          font-size: 11px;
          font-weight: 800;
          letter-spacing: .5px;
          text-transform: uppercase;
        }

        .mc-booking-panel h3 {
          margin: 0 0 6px;
          color: var(--mc-ink);
          font-size: 16px;
          font-weight: 780;
        }

        .mc-booking-note {
          display: flex;
          align-items: flex-start;
          gap: 9px;
          margin: 0 0 17px;
          padding: 11px 12px;
          border: 1px solid #dbe8f5;
          border-radius: 11px;
          background: #f4f8fc;
          color: #506b86;
          font-size: 11px;
          line-height: 1.55;
        }

        .mc-booking-note svg {
          flex: 0 0 auto;
          margin-top: 1px;
        }

        .mc-subheading {
          display: block;
          margin: 15px 0 9px;
          color: #496052;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: .5px;
          text-transform: uppercase;
        }

        .mc-slot-list {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }

        .mc-slot-button {
          min-height: 37px;
          padding: 0 11px;
          border: 1px solid #dce8df;
          border-radius: 9px;
          background: #fff;
          color: #4a6554;
          cursor: pointer;
          font: inherit;
          font-size: 11px;
          font-weight: 650;
        }

        .mc-slot-button[aria-pressed="true"] {
          border-color: var(--mc-green);
          background: #edf7ef;
          color: var(--mc-green);
        }

        .mc-slot-button:disabled {
         border-color: #e4e9e5;
         background: #eef1ef;
         color: #87918a;
         cursor: not-allowed;
         text-decoration: line-through;
        }

        .mc-no-slots {
          margin: 0;
          color: #7a8980;
          font-size: 12px;
          line-height: 1.55;
        }

        .mc-service-options {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 8px;
        }

        .mc-service-option {
          display: flex;
          min-height: 42px;
          align-items: center;
          gap: 8px;
          padding: 8px 10px;
          border: 1px solid #e2ebe5;
          border-radius: 10px;
          background: #fbfdfb;
          color: #40594a;
          cursor: pointer;
          font-size: 11px;
          line-height: 1.3;
        }

        .mc-service-option:has(input:checked) {
          border-color: #bbd9c3;
          background: #eff8f1;
          color: #205b35;
        }

        .mc-service-option input {
          accent-color: var(--mc-green);
        }

        .mc-booking-summary {
          align-self: start;
          padding: 17px;
          border: 1px solid #deebe2;
          border-radius: 15px;
          background: linear-gradient(145deg, #f7fbf8, #fff);
        }

        .mc-summary-line {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          padding: 10px 0;
          border-bottom: 1px solid #e7eee9;
          color: var(--mc-muted);
          font-size: 12px;
        }

        .mc-summary-line strong {
          max-width: 65%;
          color: var(--mc-ink);
          text-align: right;
          overflow-wrap: anywhere;
        }

        .mc-booking-summary .mc-primary-button {
          width: 100%;
          margin-top: 15px;
          border-color: var(--mc-green);
          background: var(--mc-green);
          box-shadow: none;
          color: #fff;
          cursor: pointer;
        }

        .mc-booking-summary .mc-primary-button:disabled {
          border-color: #d6e3d9;
          background: #e8efe9;
          color: #718078;
          cursor: not-allowed;
        }

        .mc-booking-summary .mc-primary-button:hover:disabled {
          transform: none;
        }

        .mc-booking-disabled {
          margin: 10px 0 0;
          color: #7a8980;
          font-size: 10px;
          line-height: 1.5;
          text-align: center;
        }

        .mc-confirmation-backdrop {
          position: fixed;
          z-index: 130;
          inset: 0;
          display: grid;
          place-items: center;
          overflow-y: auto;
          padding: 22px;
          background: rgba(17, 34, 24, .62);
          backdrop-filter: blur(5px);
        }

        .mc-confirmation-dialog {
          width: min(560px, 100%);
          max-height: min(90vh, 760px);
          overflow-y: auto;
          padding: clamp(20px, 4vw, 30px);
          border: 1px solid #e2ebe5;
          border-radius: 22px;
          background: #fff;
          box-shadow: 0 24px 70px rgba(0, 0, 0, .24);
        }

        .mc-confirmation-eyebrow {
          color: var(--mc-green);
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1.2px;
          text-transform: uppercase;
        }

        .mc-confirmation-dialog h2 {
          margin: 7px 0;
          color: var(--mc-ink);
          font-size: clamp(21px, 4vw, 26px);
          font-weight: 800;
        }

        .mc-confirmation-copy {
          margin: 0 0 18px;
          color: var(--mc-muted);
          font-size: 13px;
          line-height: 1.55;
        }

        .mc-confirmation-details {
          display: grid;
          gap: 0;
          margin: 0 0 17px;
          padding: 5px 15px;
          border: 1px solid #e1ebe4;
          border-radius: 14px;
          background: #f8fbf8;
        }

        .mc-confirmation-details > div {
          display: grid;
          grid-template-columns: minmax(110px, .7fr) minmax(0, 1.3fr);
          gap: 12px;
          padding: 11px 0;
          border-bottom: 1px solid #e7eee9;
        }

        .mc-confirmation-details > div:last-child {
          border-bottom: 0;
        }

        .mc-confirmation-details dt {
          color: var(--mc-muted);
          font-size: 12px;
          font-weight: 650;
        }

        .mc-confirmation-details dd {
          margin: 0;
          color: var(--mc-ink);
          font-size: 12px;
          font-weight: 750;
          line-height: 1.5;
          text-align: right;
          overflow-wrap: anywhere;
        }

        .mc-confirmation-actions {
          display: flex;
          justify-content: flex-end;
          gap: 10px;
          margin-top: 20px;
        }

        .mc-confirmation-actions button {
          display: inline-flex;
          min-height: 44px;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 0 18px;
          border: 1px solid transparent;
          border-radius: 11px;
          cursor: pointer;
          font: inherit;
          font-size: 13px;
          font-weight: 750;
          transition: background .18s ease, border-color .18s ease,
            transform .18s ease;
        }

        .mc-confirmation-actions button:focus-visible {
          outline: 3px solid rgba(63, 135, 88, .42);
          outline-offset: 3px;
        }

        .mc-confirmation-cancel {
          border-color: #dce7df !important;
          background: #fff;
          color: #52665a;
        }

        .mc-confirmation-cancel:hover:not(:disabled) {
          background: #f4f8f5;
        }

        .mc-confirmation-submit {
          background: var(--mc-green);
          color: #fff;
        }

        .mc-confirmation-submit:hover:not(:disabled) {
          transform: translateY(-1px);
          background: #104c2b;
        }

        .mc-confirmation-actions button:disabled {
          border-color: #d6e3d9;
          background: #e8efe9;
          color: #718078;
          cursor: not-allowed;
          transform: none;
        }

        .mc-confirmation-spinner {
          animation: mc-spin .9s linear infinite;
        }

        .mc-details-backdrop {
          position: fixed;
          z-index: 120;
          inset: 0;
          display: grid;
          place-items: center;
          overflow-y: auto;
          padding: 22px;
          background: rgba(17, 34, 24, .58);
          backdrop-filter: blur(5px);
        }

        .mc-details-dialog {
          position: relative;
          width: min(760px, 100%);
          max-height: min(90vh, 900px);
          overflow-y: auto;
          padding: 23px;
          border: 1px solid #e2ebe5;
          border-radius: 22px;
          background: #fff;
          box-shadow: 0 24px 70px rgba(0,0,0,.24);
        }

        .mc-dialog-close {
          position: absolute;
          z-index: 2;
          top: 13px;
          right: 13px;
          display: grid;
          width: 38px;
          height: 38px;
          place-items: center;
          border: 1px solid #e0e9e3;
          border-radius: 12px;
          background: rgba(255,255,255,.94);
          color: #355542;
          cursor: pointer;
        }

        .mc-details-image {
          width: 100%;
          max-height: 230px;
          aspect-ratio: 2.2;
          object-fit: cover;
          border-radius: 15px;
          background: #eaf2ec;
        }

        .mc-details-dialog h2 {
          margin: 16px 0 8px;
          color: var(--mc-ink);
          font-size: 23px;
          font-weight: 800;
        }

        .mc-details-meta {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 8px 16px;
          margin: 14px 0;
        }

        .mc-details-dialog .mc-card-button {
          margin: 0 0 8px;
          text-decoration: none;
        }

        @media (max-width: 950px) {
          .mc-camp-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 700px) {
          .mobile-clinics-experience {
            padding: 0 0 36px;
          }

          .mc-hero {
            min-height: 400px;
            padding: 36px;
            background-position: 58% center;
          }

          .mc-hero::before {
            background: linear-gradient(90deg, rgba(7, 42, 25, .93) 0%, rgba(12, 55, 33, .78) 70%, rgba(12, 55, 33, .3) 100%);
          }

          .mc-hero-content {
            width: min(840px, 100%);
          }

          .mc-hero h2 {
            font-size: clamp(32px, 8vw, 48px);
          }

          .mc-discovery-tools {
            grid-template-columns: 1fr 1fr;
          }

          .mc-search-wrap {
            grid-column: 1 / -1;
          }

          .mc-booking-panel {
            grid-template-columns: 1fr;
          }

          .mc-selected-camp {
            grid-template-columns: 1fr;
          }
        }

        @media (max-width: 560px) {
          .mc-hero {
            min-height: 430px;
            align-items: flex-start;
            padding: 30px 20px;
            border-radius: 20px;
          }

          .mc-hero h2 {
            font-size: clamp(30px, 9vw, 39px);
            letter-spacing: -1.1px;
          }

          .mc-hero p {
            font-size: 13px;
          }

          .mc-location-chip {
            font-size: 11px;
          }

          .mc-section {
            width: 100%;
            margin-top: 24px;
          }

          .mc-camp-grid {
            grid-template-columns: 1fr;
          }

          .mc-camp-card {
            border-radius: 16px;
          }

          .mc-discovery-tools {
            gap: 8px;
            padding: 10px;
          }

          .mc-filter-input {
            padding: 0 10px;
            font-size: 12px;
          }

          .mc-filter-select {
            padding: 0 9px;
            font-size: 12px;
          }

          .mc-booking-panel {
            padding: 14px;
          }

          .mc-service-options {
            grid-template-columns: 1fr;
          }

          .mc-details-backdrop {
            align-items: end;
            padding: 0;
          }

          .mc-details-dialog {
            max-height: 92vh;
            padding: 17px;
            border-radius: 20px 20px 0 0;
          }

          .mc-details-meta {
            grid-template-columns: 1fr;
          }

          .mc-confirmation-backdrop {
            align-items: end;
            padding: 0;
          }

          .mc-confirmation-dialog {
            max-height: 92vh;
            padding: 20px 17px;
            border-radius: 20px 20px 0 0;
          }

          .mc-confirmation-details {
            padding: 3px 11px;
          }

          .mc-confirmation-details > div {
            grid-template-columns: minmax(88px, .7fr) minmax(0, 1.3fr);
            gap: 8px;
          }

          .mc-confirmation-actions {
            display: grid;
            grid-template-columns: 1fr 1.4fr;
          }

          .mc-confirmation-actions button {
            padding: 0 10px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .mc-primary-button,
          .mc-camp-card,
          .mc-camp-image img,
          .mc-card-button,
          .mc-confirmation-actions button {
            transition: none;
          }

          .mc-confirmation-spinner {
            animation: none;
          }
        }
      `}</style>

      <section
        className="mc-hero"
        aria-labelledby="mobile-clinics-hero-title"
        style={{
          backgroundImage: `url("${mobileVanImage}")`,
        }}
      >
        <div className="mc-hero-content">
          <span className="mc-eyebrow">Community healthcare, closer to home</span>
          <h2 id="mobile-clinics-hero-title">Healthcare Comes Closer to You</h2>
          <p>
            Discover upcoming mobile healthcare camps near your location. Find
            convenient medical services and book your appointment with ease.
          </p>
          <div className="mc-location-display" aria-label="Profile location">
            <span className="mc-location-chip">
              <MapPin size={14} aria-hidden="true" />
              <strong>State</strong>{" "}
              {isLoadingProfile ? "Loading" : profileState || "Not set in profile"}
            </span>
            <span className="mc-location-chip">
              <MapPin size={14} aria-hidden="true" />
              <strong>District</strong>{" "}
              {isLoadingProfile ? "Loading" : profileDistrict || "Not set in profile"}
            </span>
          </div>
          <button className="mc-primary-button" type="button" onClick={scrollToCamps}>
            Explore Camps <ArrowDown size={16} aria-hidden="true" />
          </button>
        </div>
      </section>

      <section
        className="mc-section"
        id="mobile-camps-list"
        aria-labelledby="mobile-camps-heading"
      >
        <header className="mc-section-heading">
          <span>Find care near you</span>
          <h2 id="mobile-camps-heading">Upcoming Mobile Camps</h2>
          <p>Search upcoming camps by location or area.</p>
        </header>
        <div className="mc-discovery-tools">
          <label className="mc-search-wrap">
            <Search size={17} aria-hidden="true" />
            <input
              className="mc-search-input"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search location or camp area"
              aria-label="Search by location or camp area"
            />
          </label>
          <label>
            <span className="mc-sr-only">Filter by state</span>
            <select
              className="mc-filter-select"
              value={stateFilter}
              disabled={geographyLoading.states}
              onChange={(event) => handleStateFilterChange(event.target.value)}
              aria-label="Filter camps by state"
            >
              <option value="">
                {geographyLoading.states ? "Loading states…" : "All states"}
              </option>
              {profileState &&
                !states.some(
                  (state) =>
                    normalizeLocation(state) === normalizeLocation(profileState),
                ) && <option value={profileState}>{profileState}</option>}
              {states.map((state) => (
                <option key={state} value={state}>
                  {state}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="mc-sr-only">Filter by district</span>
            <select
              className="mc-filter-select"
              value={districtFilter}
              disabled={!stateFilter || geographyLoading.districts}
              onChange={(event) =>
                handleDistrictFilterChange(event.target.value)
              }
              aria-label="Filter camps by district"
            >
              <option value="">
                {geographyLoading.districts
                  ? "Loading districts…"
                  : "All districts"}
              </option>
              {profileDistrict &&
                !districts.some(
                  (district) =>
                    normalizeLocation(district) ===
                    normalizeLocation(profileDistrict),
                ) &&
                normalizeLocation(stateFilter) ===
                  normalizeLocation(profileState) && (
                  <option value={profileDistrict}>{profileDistrict}</option>
                )}
              {districts.map((district) => (
                <option key={district} value={district}>
                  {district}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="mc-sr-only">Filter by Mandal</span>
            <select
              className="mc-filter-select"
              value={mandalFilter}
              disabled={!districtFilter || geographyLoading.mandals}
              onChange={(event) => handleMandalFilterChange(event.target.value)}
              aria-label="Filter camps by Mandal"
            >
              <option value="">
                {geographyLoading.mandals ? "Loading Mandals…" : "All Mandals"}
              </option>
              {mandals.map((mandal) => (
                <option key={mandal} value={mandal}>
                  {mandal}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="mc-sr-only">Filter by Gram Panchayat</span>
            <select
              className="mc-filter-select"
              value={gramPanchayatFilter}
              disabled={!mandalFilter || geographyLoading.gramPanchayats}
              onChange={(event) =>
                handleGramPanchayatFilterChange(event.target.value)
              }
              aria-label="Filter camps by Gram Panchayat"
            >
              <option value="">
                {geographyLoading.gramPanchayats
                  ? "Loading Gram Panchayats…"
                  : "All Gram Panchayats"}
              </option>
              {gramPanchayats.map((gramPanchayat) => (
                <option key={gramPanchayat} value={gramPanchayat}>
                  {gramPanchayat}
                </option>
              ))}
            </select>
          </label>
        </div>

        {Object.values(geographyErrors).some(Boolean) && (
          <div className="mc-alert" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            <span>
              Unable to load location filters:{" "}
              {Object.values(geographyErrors).filter(Boolean).join(" ")}
            </span>
            <button
              className="mc-retry-button"
              type="button"
              onClick={() => {
                setGeographyErrors({});
                setGeographyReloadKey((key) => key + 1);
              }}
            >
              Try again
            </button>
          </div>
        )}
        <p className="mc-filter-note">
          Camps have State and District fields. Mandal and Gram Panchayat filters
          match the camp area name, following the existing mobile app.
        </p>

        {profileError && (
          <div className="mc-alert" role="status">
            <AlertCircle size={16} aria-hidden="true" />
            {profileError}
          </div>
        )}
        {vanDetailsError && (
          <div className="mc-alert" role="status">
            <AlertCircle size={16} aria-hidden="true" />
            Van details could not be loaded ({vanDetailsError}). Camp information is still available.
          </div>
        )}
        {campsError ? (
          <div className="mc-alert" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            <span>{campsError}</span>
            <button
              className="mc-retry-button"
              type="button"
              onClick={() => setCampReloadKey((key) => key + 1)}
            >
              Try again
            </button>
          </div>
        ) : isLoadingProfile || isLoadingCamps ? (
          <div className="mc-loading-state" role="status" aria-live="polite">
            <LoaderCircle size={19} aria-hidden="true" />
            Loading upcoming camps…
          </div>
        ) : filteredCamps.length ? (
          <div className="mc-camp-grid">
            {filteredCamps.map((camp) => (
              <article className="mc-camp-card" key={camp.id}>
                <div className="mc-camp-image">
                  <img
                    src={mobileVanImage}
                    alt={`${camp.areaName} mobile healthcare camp`}
                    loading="lazy"
                    decoding="async"
                  />
                  <span className="mc-status">
                    <span aria-hidden="true">●</span>
                    {camp.status}
                  </span>
                </div>
                <div className="mc-camp-card-body">
                  <h3>{camp.areaName}</h3>
                  <p className="mc-camp-meta">
                    <MapPin size={15} aria-hidden="true" />
                    {camp.district}, {camp.state}
                  </p>
                  <p className="mc-camp-meta">
                    <CalendarDays size={15} aria-hidden="true" />
                    {formatCampDate(camp.scheduledDate)}
                  </p>
                  <p className="mc-camp-meta">
                    <Clock3 size={15} aria-hidden="true" />
                    {formatCampTime(camp.startTime)} – {formatCampTime(camp.endTime)}
                  </p>
                  {camp.vanName && (
                    <p className="mc-camp-meta">
                      <Truck size={15} aria-hidden="true" />
                      {camp.vanName}
                      {camp.registrationNumber ? ` · ${camp.registrationNumber}` : ""}
                    </p>
                  )}
                  {camp.equipmentList.length > 0 && (
                    <p className="mc-camp-meta">
                      <Stethoscope size={15} aria-hidden="true" />
                      {camp.equipmentList.join(", ")}
                    </p>
                  )}
                  {camp.mapsUrl && (
                    <a
                      className="mc-card-button"
                      href={camp.mapsUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Directions <ExternalLink size={14} aria-hidden="true" />
                    </a>
                  )}
                  <button
                    className="mc-card-button"
                    type="button"
                    onClick={() => selectCamp(camp)}
                  >
                    {selectedCamp?.id === camp.id ? "Selected · View Details" : "View Details"}
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            title={camps.length ? "No camps match these filters" : "No upcoming camps found"}
            description={
              camps.length
                ? "Try changing the search or district filter."
                : "There are no scheduled upcoming mobile camps to display for this profile location."
            }
          />
        )}
      </section>

      <section className="mc-section" aria-labelledby="mc-booking-heading">
        <header className="mc-section-heading">
          <span>Plan your visit</span>
          <h2 id="mc-booking-heading">Appointment Booking</h2>
          <p>Select a scheduled camp and review its operating-hour time options.</p>
        </header>
        <div className="mc-booking-panel" id="mobile-camp-booking">
          <div>
            <h3>
              {selectedCamp
                ? selectedCamp.areaName || "Selected mobile camp"
                : "Select a camp to begin"}
            </h3>
            {selectedCamp && (
              <div className="mc-selected-camp" aria-label="Selected camp details">
                <div>
                  <span>Location</span>
                  <strong>
                    {[selectedCamp.district, selectedCamp.state].filter(Boolean).join(", ") ||
                      "Location not provided"}
                  </strong>
                </div>
                <div>
                  <span>Camp date</span>
                  <strong>{formatCampDate(selectedCamp.scheduledDate)}</strong>
                </div>
                <div>
                  <span>Operating hours</span>
                  <strong>
                    {formatCampTime(selectedCamp.startTime)} – {formatCampTime(selectedCamp.endTime)}
                  </strong>
                </div>
                <div>
                  <span>Van</span>
                  <strong>
                    {[selectedCamp.vanName, selectedCamp.registrationNumber]
                      .filter(Boolean)
                      .join(" · ") || "Van details not available"}
                  </strong>
                </div>
              </div>
            )}
            {selectedCamp?.equipmentList.length ? (
              <div className="mc-available-equipment">
                <span className="mc-subheading">Van equipment</span>
                <p>{selectedCamp.equipmentList.join(", ")}</p>
              </div>
            ) : selectedCamp && !vanDetailsError ? (
              <p className="mc-no-slots">
                Equipment details are not available for this van.
              </p>
            ) : null}
            <p className="mc-booking-note">
              <ShieldCheck size={16} aria-hidden="true" />
              Slots already in your appointments are disabled. The backend does
              not expose other patients’ bookings to this screen, so an
              unbooked-looking slot is not guaranteed to be available.
            </p>
            <span className="mc-subheading">15-minute time options</span>
            {slots.length ? (
              <>
                {isLoadingAppointments ? (
                  <p className="mc-no-slots" role="status">
                    Loading your existing camp bookings…
                  </p>
                ) : appointmentsError ? (
                  <div className="mc-alert" role="alert">
                    <AlertCircle size={16} aria-hidden="true" />
                    <span>{appointmentsError}</span>
                    <button
                      className="mc-retry-button"
                      type="button"
                      onClick={() =>
                        setAppointmentsReloadKey((key) => key + 1)
                      }
                    >
                      Try again
                    </button>
                  </div>
                ) : null}
                <div className="mc-slot-list">
                  {slots.map((slot) => {
                    const isBookedByUser = knownBookedSlots.has(slot.value);
                    return (
                      <button
                        className="mc-slot-button"
                        key={slot.value}
                        type="button"
                        disabled={
                          isLoadingAppointments ||
                          Boolean(appointmentsError) ||
                          isBookedByUser
                        }
                        aria-pressed={selectedSlot === slot.value}
                        onClick={() => {
                          setSelectedSlot(slot.value);
                          setBookingError("");
                        }}
                      >
                        {slot.label}
                        {isBookedByUser ? " · Booked" : ""}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <p className="mc-no-slots">
                {selectedCamp
                  ? "Operating hours are missing or invalid for this camp, so time options cannot be shown."
                  : "Select an upcoming camp to view its operating hours and time options."}
              </p>
            )}
            <span className="mc-subheading">Select services (optional)</span>
            <p className="mc-no-slots">
              Test choices use the existing mobile app options. The assigned
              van’s equipment is shown in the camp details when available.
            </p>
            <div className="mc-service-options">
              {requestedServices.map((service) => (
                <label className="mc-service-option" key={service}>
                  <input
                    type="checkbox"
                    disabled={!selectedCamp}
                    checked={selectedServices.includes(service)}
                    onChange={() => toggleService(service)}
                  />
                  {service}
                </label>
              ))}
            </div>
          </div>

          <aside className="mc-booking-summary" aria-label="Booking summary" aria-live="polite">
            <h3>Booking summary</h3>
            <div className="mc-summary-line">
              <span>Camp</span>
              <strong>
                {selectedCamp
                  ? selectedCamp.areaName || "Selected mobile camp"
                  : "Not selected"}
              </strong>
            </div>
            <div className="mc-summary-line">
              <span>Location</span>
              <strong>
                {selectedCamp
                  ? [selectedCamp.district, selectedCamp.state].filter(Boolean).join(", ") ||
                    "Location not provided"
                  : "Not selected"}
              </strong>
            </div>
            <div className="mc-summary-line">
              <span>Date</span>
              <strong>
                {selectedCamp ? formatCampDate(selectedCamp.scheduledDate) : "Not selected"}
              </strong>
            </div>
            <div className="mc-summary-line">
              <span>Time</span>
              <strong>
                {slots.find((slot) => slot.value === selectedSlot)?.label || "Not selected"}
              </strong>
            </div>
            <div className="mc-summary-line">
              <span>Services</span>
              <strong>
                {selectedServices.length ? selectedServices.join(", ") : "None selected"}
              </strong>
            </div>
            {bookingError && (
              <p className="mc-alert" role="alert">
                <AlertCircle size={16} aria-hidden="true" />
                {bookingError}
              </p>
            )}
            {bookingMessage && (
              <p className="mc-alert" role="status">
                <ShieldCheck size={16} aria-hidden="true" />
                {bookingMessage}
              </p>
            )}
            <button
              className="mc-primary-button"
              type="button"
              disabled={
                isBooking ||
                !user?.id ||
                !selectedCamp ||
                !selectedSlot ||
                isLoadingProfile ||
                !profileState.trim() ||
                isLoadingAppointments ||
                Boolean(appointmentsError) ||
                knownBookedSlots.has(normalizeTimeSlot(selectedSlot))
              }
              aria-haspopup="dialog"
              aria-expanded={isBookingConfirmationOpen}
              onClick={handleOpenBookingConfirmation}
            >
              Confirm Appointment
            </button>
            <p className="mc-booking-disabled" id="mc-booking-disabled-reason">
              Existing mobile booking is connected. Slots booked by other patients
              may not be visible under patient access rules; the backend rejects
              duplicate camp/time slots.
            </p>
            <p className="mc-booking-disabled">
              The existing mobile flow saves same-state appointments as Approved
              and other-state appointments as Booked. The backend has no separate
              approval-status field.
            </p>
          </aside>
        </div>
      </section>

      {selectedCamp && isCampDetailsOpen && (
        <div
          className="mc-details-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeDetails();
          }}
        >
          <div
            className="mc-details-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mc-details-title"
            tabIndex={-1}
            onKeyDown={handleDialogKeyDown}
          >
            <button
              className="mc-dialog-close"
              type="button"
              aria-label="Close camp details"
              onClick={closeDetails}
            >
              <X size={19} aria-hidden="true" />
            </button>
            <img
              className="mc-details-image"
              src={mobileVanImage}
              alt={`${selectedCamp.areaName} mobile healthcare camp`}
              loading="lazy"
              decoding="async"
            />
            <span className="mc-status">{selectedCamp.status}</span>
            <h2 id="mc-details-title">{selectedCamp.areaName}</h2>
            <div className="mc-details-meta">
              <p className="mc-camp-meta">
                <MapPin size={15} aria-hidden="true" />
                {selectedCamp.district}, {selectedCamp.state}
              </p>
              <p className="mc-camp-meta">
                <CalendarDays size={15} aria-hidden="true" />
                {formatCampDate(selectedCamp.scheduledDate)}
              </p>
              <p className="mc-camp-meta">
                <Clock3 size={15} aria-hidden="true" />
                {formatCampTime(selectedCamp.startTime)} – {formatCampTime(selectedCamp.endTime)}
              </p>
              {(selectedCamp.vanName || selectedCamp.registrationNumber) && (
                <p className="mc-camp-meta">
                  <Truck size={15} aria-hidden="true" />
                  {[selectedCamp.vanName, selectedCamp.registrationNumber]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
            </div>
            <section className="mc-details-equipment" aria-label="Van equipment">
              <h3>Available equipment</h3>
              {selectedCamp.equipmentList.length ? (
                <p>{selectedCamp.equipmentList.join(", ")}</p>
              ) : (
                <p>Equipment details are not available.</p>
              )}
            </section>
            {selectedCamp.mapsUrl && (
              <a
                className="mc-card-button"
                href={selectedCamp.mapsUrl}
                target="_blank"
                rel="noreferrer"
              >
                Directions <ExternalLink size={14} aria-hidden="true" />
              </a>
            )}
            <button
              className="mc-primary-button"
              type="button"
              onClick={scrollToBooking}
            >
              Continue to booking options
            </button>
            <p className="mc-booking-note">
              <Stethoscope size={16} aria-hidden="true" />
              Requested services can be selected below. Time options are based on operating
              hours; live slot availability is not connected.
            </p>
          </div>
        </div>
      )}

      {selectedCamp && isBookingConfirmationOpen && (
        <div className="mc-confirmation-backdrop">
          <div
            className="mc-confirmation-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mc-confirmation-title"
            aria-describedby="mc-confirmation-description"
            onKeyDown={(event) => {
              if (event.key === "Escape" && !isBooking) {
                setIsBookingConfirmationOpen(false);
              }
            }}
          >
            <span className="mc-confirmation-eyebrow">
              Review your appointment
            </span>
            <h2 id="mc-confirmation-title">Confirm Appointment</h2>
            <p
              className="mc-confirmation-copy"
              id="mc-confirmation-description"
            >
              Please check the details before confirming your mobile camp
              booking.
            </p>
            <dl className="mc-confirmation-details">
              <div>
                <dt>Camp</dt>
                <dd>{selectedCamp.areaName || "Mobile camp"}</dd>
              </div>
              <div>
                <dt>Location</dt>
                <dd>
                  {[
                    selectedCamp.areaName,
                    selectedCamp.district,
                    selectedCamp.state,
                  ]
                    .filter(Boolean)
                    .join(", ") || "Location not provided"}
                </dd>
              </div>
              <div>
                <dt>Appointment date</dt>
                <dd>{formatCampDate(selectedCamp.scheduledDate)}</dd>
              </div>
              <div>
                <dt>15-minute time slot</dt>
                <dd>
                  {slots.find((slot) => slot.value === selectedSlot)?.label ||
                    "Not selected"}
                </dd>
              </div>
              <div>
                <dt>Services</dt>
                <dd>
                  {selectedServices.length
                    ? selectedServices.join(", ")
                    : "None selected"}
                </dd>
              </div>
            </dl>
            {bookingError && (
              <p className="mc-alert" role="alert">
                <AlertCircle size={16} aria-hidden="true" />
                {bookingError}
              </p>
            )}
            <div className="mc-confirmation-actions">
              <button
                className="mc-confirmation-cancel"
                type="button"
                autoFocus
                disabled={isBooking}
                onClick={() => setIsBookingConfirmationOpen(false)}
              >
                Cancel
              </button>
              <button
                className="mc-confirmation-submit"
                type="button"
                disabled={isBooking}
                onClick={() => void handleConfirmBooking()}
              >
                {isBooking ? (
                  <>
                    <LoaderCircle
                      className="mc-confirmation-spinner"
                      size={16}
                      aria-hidden="true"
                    />
                    Booking…
                  </>
                ) : (
                  "Confirm Booking"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
