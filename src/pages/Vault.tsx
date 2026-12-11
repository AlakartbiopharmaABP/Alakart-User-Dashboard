import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  Activity,
  BookOpenCheck,
  CalendarDays,
  ChevronDown,
  ExternalLink,
  FileCheck2,
  FileImage,
  Files,
  FlaskConical,
  FolderOpen,
  Heart,
  Search,
  ShieldCheck,
  Star,
  Syringe,
  Upload,
  type LucideIcon,
} from "lucide-react";
import Navbar from "../components/Navbar";
import healthVaultHeroImage from "../assets/health-vault-hero-desk.jpg";
import { getCurrentUser } from "../services/homeService";
import {
  getBookingReports,
  getLabReportUrl,
  getPatientLabBookings,
  type LabBooking,
  type LabReport,
} from "../services/Labs";
import {
  getVaultDocuments,
  type VaultDocument,
} from "../services/vaultService";
import { supabase } from "../lib/supabase";

const categories = [
  { label: "All documents", value: "all", icon: Files },
  { label: "Prescriptions", value: "prescription", icon: BookOpenCheck },
  { label: "Lab reports", value: "lab_report", icon: FlaskConical },
  { label: "Scans & imaging", value: "imaging", icon: FileImage },
  { label: "Discharge summaries", value: "discharge_summary", icon: FileCheck2 },
  { label: "Vaccination", value: "vaccination", icon: Syringe },
  { label: "Other records", value: "other", icon: Activity },
];

const typeLabels: Record<string, string> = {
  prescription: "Prescription",
  lab_report: "Lab Report",
  imaging: "Scan / Imaging",
  discharge_summary: "Discharge Summary",
  vaccination: "Vaccination",
  insurance: "Insurance",
  ayurvedic_record: "Ayurvedic Record",
  receipt: "Receipt",
  other: "Other Record",
};

function formatDate(date?: string | null) {
  if (!date) return "Date not available";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return date;

  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatSize(size?: number | null) {
  if (!size) return "";

  if (size < 1024 * 1024) {
    return `${Math.max(1, Math.round(size / 1024))} KB`;
  }

  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function getDocumentIcon(type: string): LucideIcon {
  switch (type) {
    case "prescription":
      return BookOpenCheck;
    case "lab_report":
      return FlaskConical;
    case "imaging":
      return FileImage;
    case "vaccination":
      return Syringe;
    case "discharge_summary":
      return FileCheck2;
    case "insurance":
      return Heart;
    default:
      return Files;
  }
}

export default function Vault() {
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [activeCategory, setActiveCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [labReports, setLabReports] = useState<LabReport[]>([]);
  const [labBookings, setLabBookings] = useState<LabBooking[]>([]);
  const [labNames, setLabNames] = useState<Record<string, string>>({});
  const [labReportsLoading, setLabReportsLoading] = useState(true);
  const [labReportsError, setLabReportsError] = useState("");
  const [openingReportId, setOpeningReportId] = useState<string | null>(null);
  const [reportActionError, setReportActionError] = useState("");

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const result = await getVaultDocuments();
      setDocuments(result);
    } catch (err) {
      console.error("Vault loading error:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load your medical documents."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const loadPatientLabReports = useCallback(async () => {
    try {
      const user = await getCurrentUser();
      if (!user) {
        setLabReports([]);
        setLabBookings([]);
        setLabNames({});
        return;
      }

      const bookings = await getPatientLabBookings(user.id);
      setLabBookings(bookings);
      const bookingIds = bookings.map((booking) => booking.id);
      const reports = await getBookingReports(bookingIds);
      setLabReports(reports);

      const labIds = [...new Set(bookings.map((booking) => booking.lab_id))];
      if (!labIds.length) {
        setLabNames({});
        return;
      }

      const { data, error: labsError } = await supabase
        .from("labs")
        .select("id, lab_name")
        .in("id", labIds);
      if (labsError) throw labsError;

      const names: Record<string, string> = {};
      (data ?? []).forEach((lab: { id: string; lab_name: string }) => {
        names[lab.id] = lab.lab_name;
      });
      setLabNames(names);
    } catch (err) {
      console.error("Vault lab report loading error:", err);
      setLabReportsError(
        err instanceof Error
          ? err.message
          : "Unable to load your published lab reports.",
      );
    } finally {
      setLabReportsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  useEffect(() => {
    void loadPatientLabReports();
  }, [loadPatientLabReports]);

  const filteredDocuments = useMemo(() => {
    const term = search.trim().toLowerCase();

    return documents.filter((doc) => {
      const matchesCategory =
        activeCategory === "all" ||
        doc.document_type === activeCategory;
      const matchesFavorite = !favoritesOnly || doc.is_favorite === true;

      const searchableText = [
        doc.title,
        doc.description,
        doc.document_type,
        doc.doctor_name,
        doc.hospital_name,
        doc.file_name,
        ...(doc.tags ?? []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return matchesCategory && matchesFavorite &&
        (!term || searchableText.includes(term));
    });
  }, [documents, activeCategory, search, favoritesOnly]).sort((a, b) => {
    const dateA = Date.parse(a.created_at || a.document_date || "") || 0;
    const dateB = Date.parse(b.created_at || b.document_date || "") || 0;
    return sortOrder === "newest" ? dateB - dateA : dateA - dateB;
  });

  const favoriteCount = documents.filter((doc) => doc.is_favorite === true).length;
  const categoryCount = new Set([
    ...documents.map((doc) => doc.document_type).filter(Boolean),
    ...(labReports.length ? ["lab_report"] : []),
  ]).size;
  const activeTab = activeCategory === "prescription" || activeCategory === "lab_report"
    ? activeCategory
    : "all";

  const openDocument = (doc: VaultDocument) => {
    const path = doc.file_path?.trim();

    if (path && /^https?:\/\//i.test(path)) {
      window.open(path, "_blank", "noopener,noreferrer");
      return;
    }

    alert(
      "This document does not have a direct URL. Configure its Supabase Storage bucket to open the file."
    );
  };

  const labBookingById = useMemo(
    () => new Map(labBookings.map((booking) => [booking.id, booking])),
    [labBookings],
  );
  const visibleLabReports = useMemo(() => {
    const term = search.trim().toLowerCase();
    return labReports
      .filter((report) => {
        if (favoritesOnly) return false;
        const booking = labBookingById.get(report.booking_id);
        const labName = booking ? labNames[booking.lab_id] : "";
        return !term || [
          report.report_name,
          report.report_reference,
          report.report_status,
          labName,
        ].some((value) => value?.toLowerCase().includes(term));
      })
      .sort((a, b) => {
        const dateA = Date.parse(a.published_at || "") || 0;
        const dateB = Date.parse(b.published_at || "") || 0;
        return sortOrder === "newest" ? dateB - dateA : dateA - dateB;
      });
  }, [labReports, labBookingById, labNames, search, favoritesOnly, sortOrder]);
  const labReportPaths = useMemo(
    () => new Set(labReports.map((report) => report.report_file_path).filter(Boolean)),
    [labReports],
  );
  const visibleVaultDocuments = activeCategory === "lab_report"
    ? filteredDocuments.filter((doc) => !doc.file_path || !labReportPaths.has(doc.file_path))
    : filteredDocuments;

  const openLabReport = async (report: LabReport) => {
    try {
      setOpeningReportId(report.id);
      setReportActionError("");
      const url = await getLabReportUrl(report.report_file_path);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setReportActionError(
        err instanceof Error ? err.message : "Unable to open the lab report.",
      );
    } finally {
      setOpeningReportId(null);
    }
  };

  return (
    <>
      <Navbar />

      <style>{`
        .vault-page {
          min-height: 100vh;
          background: #f6f8f5;
          color: #24352a;
          font-family: Inter, Arial, sans-serif;
        }

        .vault-container {
          width: min(1240px, calc(100% - 40px));
          margin: 0 auto;
          padding: 34px 0 60px;
        }

        .vault-hero {
          position: relative;
          overflow: hidden;
          padding: 34px;
          border-radius: 24px;
          background: linear-gradient(120deg, var(--alakart-primary-green-hover), var(--alakart-primary-green));
          color: white;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 24px;
        }

        .vault-eyebrow {
          font-size: 12px;
          font-weight: 800;
          letter-spacing: 2px;
          text-transform: uppercase;
          color: #b9e5c6;
        }

        .vault-hero h1 {
          margin: 12px 0;
          font-size: clamp(28px, 4vw, 42px);
          letter-spacing: -1.4px;
        }

        .vault-hero p {
          max-width: 580px;
          margin: 0;
          color: #e0f0e5;
          line-height: 1.7;
          font-size: 15px;
        }

        .vault-stats {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 16px;
          margin: 24px 0 32px;
        }

        .vault-stat {
          background: white;
          border: 1px solid #e6ece5;
          border-radius: 17px;
          padding: 20px;
          display: flex;
          align-items: center;
          gap: 14px;
        }

        .vault-stat-icon {
          width: 46px;
          height: 46px;
          display: grid;
          place-items: center;
          border-radius: 14px;
          background: #eaf5ed;
          color: var(--alakart-primary-green);
          font-size: 23px;
          flex-shrink: 0;
        }

        .vault-stat strong {
          display: block;
          font-size: 25px;
          line-height: 1.2;
        }

        .vault-stat span {
          display: block;
          color: #718075;
          font-size: 12px;
          margin-top: 5px;
        }

        .vault-section-heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 16px;
          margin-bottom: 18px;
        }

        .vault-section-heading h2 {
          margin: 0;
          font-size: 23px;
          letter-spacing: -.5px;
        }

        .vault-section-heading p {
          margin: 6px 0 0;
          color: #77837a;
          font-size: 14px;
        }

        .vault-search {
          width: min(340px, 100%);
          border: 1px solid #dfe7df;
          border-radius: 12px;
          padding: 13px 15px;
          outline: none;
          background: white;
          font-size: 14px;
          box-sizing: border-box;
        }

        .vault-search:focus {
          border-color: var(--alakart-primary-green);
          box-shadow: 0 0 0 3px rgba(57,132,90,.1);
        }

        .vault-categories {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
          margin-bottom: 22px;
        }

        .vault-category {
          border: 1px solid #e1e8e0;
          background: white;
          color: #526256;
          border-radius: 12px;
          padding: 11px 15px;
          font-size: 13px;
          font-weight: 650;
          cursor: pointer;
        }

        .vault-category.active {
          background: var(--alakart-primary-green);
          border-color: var(--alakart-primary-green);
          color: white;
        }

        .vault-results {
          display: flex;
          justify-content: space-between;
          color: #748075;
          font-size: 13px;
          margin-bottom: 14px;
        }

        .vault-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 18px;
        }

        .vault-card {
          background: white;
          border: 1px solid #e5ebe4;
          border-radius: 18px;
          padding: 20px;
          min-width: 0;
          transition: transform .18s, box-shadow .18s;
        }

        .vault-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 12px 28px rgba(25, 64, 39, .08);
        }

        .vault-card-top {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 12px;
        }

        .vault-file-icon {
          width: 52px;
          height: 52px;
          border-radius: 15px;
          background: #edf6ef;
          color: var(--alakart-primary-green);
          display: grid;
          place-items: center;
          font-size: 27px;
          flex-shrink: 0;
        }

        .vault-type {
          display: inline-block;
          background: #eff6f0;
          color: var(--alakart-primary-green);
          border-radius: 7px;
          padding: 6px 9px;
          font-size: 11px;
          font-weight: 750;
        }

        .vault-card h3 {
          font-size: 17px;
          line-height: 1.4;
          margin: 18px 0 7px;
          overflow-wrap: anywhere;
        }

        .vault-description {
          color: #718075;
          font-size: 13px;
          line-height: 1.6;
          margin: 0;
          overflow-wrap: anywhere;
        }

        .vault-meta {
          border-top: 1px solid #edf0ec;
          margin-top: 17px;
          padding-top: 14px;
          display: grid;
          gap: 9px;
          color: #647267;
          font-size: 12px;
        }

        .vault-meta-row {
          display: flex;
          gap: 8px;
          align-items: flex-start;
          overflow-wrap: anywhere;
        }

        .vault-tags {
          display: flex;
          gap: 6px;
          flex-wrap: wrap;
          margin-top: 13px;
        }

        .vault-tag {
          background: #f4f6f3;
          border-radius: 6px;
          padding: 5px 8px;
          color: #667367;
          font-size: 11px;
        }

        .vault-open {
          width: 100%;
          margin-top: 18px;
          border: 1px solid #dce8de;
          border-radius: 10px;
          padding: 11px;
          background: white;
          color: var(--alakart-primary-green);
          font-weight: 750;
          cursor: pointer;
        }

        .vault-open:hover {
          background: #eff7f0;
        }

        .vault-empty {
          grid-column: 1 / -1;
          padding: 50px 20px;
          border: 1px dashed #d4dfd4;
          border-radius: 18px;
          text-align: center;
          background: white;
        }

        .vault-empty-icon {
          font-size: 42px;
          margin-bottom: 12px;
        }

        .vault-empty h3 {
          margin: 0 0 8px;
        }

        .vault-empty p {
          color: #748075;
          line-height: 1.6;
          font-size: 14px;
        }

        .vault-retry {
          border: 0;
          border-radius: 9px;
          background: var(--alakart-primary-green);
          color: white;
          padding: 11px 18px;
          font-weight: 700;
          cursor: pointer;
        }

        .vault-notice {
          background: #fff9e9;
          border: 1px solid #f0e3b8;
          color: #79652d;
          padding: 14px 16px;
          border-radius: 12px;
          font-size: 13px;
          line-height: 1.6;
          margin-top: 24px;
        }

        @media (max-width: 950px) {
          .vault-stats {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .vault-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 600px) {
          .vault-container {
            width: calc(100% - 28px);
            padding-top: 20px;
          }

          .vault-hero {
            padding: 25px 20px;
          }

          .vault-stats {
            gap: 10px;
            margin: 16px 0 28px;
          }

          .vault-stat {
            padding: 14px 11px;
            gap: 9px;
          }

          .vault-stat-icon {
            width: 36px;
            height: 36px;
            font-size: 18px;
          }

          .vault-stat strong {
            font-size: 21px;
          }

          .vault-stat span {
            font-size: 11px;
          }

          .vault-section-heading {
            align-items: stretch;
            flex-direction: column;
          }

          .vault-search {
            width: 100%;
          }

          .vault-grid {
            grid-template-columns: 1fr;
          }

          .vault-category {
            padding: 10px 12px;
          }
        }

        .vault-page {
          min-height: calc(100vh - 72px);
          background: linear-gradient(180deg, #f8fbf8 0, #f3f7f4 420px);
          color: #173a2b;
          font-family: Inter, "Segoe UI", Arial, sans-serif;
        }
        .vault-container {
          width: min(1256px, calc(100vw - 64px));
          padding: 28px 0 48px;
        }
        .vault-hero {
          position: relative;
          isolation: isolate;
          display: grid;
          grid-template-columns: minmax(0, 1.12fr) minmax(310px, .88fr);
          align-items: stretch;
          gap: 26px;
          width: min(1256px, calc(100vw - 64px));
          min-height: 400px;
          margin: 0 0 30px 50%;
          padding: 22px;
          transform: translateX(-50%);
          overflow: hidden;
          border: 1px solid rgba(255, 255, 255, .18);
          border-radius: 24px;
          background-color: #173b29;
          color: #fff;
          box-shadow: 0 16px 38px rgba(22, 68, 42, .16);
        }
        .vault-hero::before,
        .vault-hero::after {
          position: absolute;
          inset: 0;
          content: "";
          pointer-events: none;
        }
        .vault-hero::before {
          z-index: 0;
          background-image: url(${healthVaultHeroImage});
          background-position: center 65%;
          background-size: cover;
        }
        .vault-hero::after {
          z-index: 1;
          background: linear-gradient(
            90deg,
            rgba(8, 39, 25, .95) 0%,
            rgba(9, 43, 27, .9) 36%,
            rgba(12, 48, 30, .44) 60%,
            rgba(10, 39, 24, .1) 100%
          );
        }
        .vault-hero-content {
          position: relative;
          z-index: 2;
          display: flex;
          max-width: 620px;
          flex-direction: column;
          justify-content: center;
          padding: 30px 18px 30px 32px;
        }
        .vault-eyebrow {
          display: inline-flex;
          align-items: center;
          gap: 9px;
          color: rgba(255, 255, 255, .88);
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 1.8px;
          text-transform: uppercase;
        }
        .vault-hero h1 {
          margin: 15px 0 12px;
          color: #fff;
          font-size: clamp(38px, 4.2vw, 53px);
          font-weight: 760;
          letter-spacing: -2px;
          line-height: .98;
        }
        .vault-hero p {
          max-width: 570px;
          margin: 0;
          color: rgba(255, 255, 255, .9);
          font-size: 15px;
          line-height: 1.7;
        }
        .vault-hero-actions {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 12px;
          margin-top: 23px;
        }
        .vault-hero-primary,
        .vault-hero-secondary {
          display: inline-flex;
          min-height: 48px;
          align-items: center;
          justify-content: center;
          gap: 9px;
          padding: 0 18px;
          border: 1px solid transparent;
          border-radius: 999px;
          font: inherit;
          font-size: 13px;
          font-weight: 750;
          text-decoration: none;
          transition: transform .2s ease, box-shadow .2s ease, background .2s ease;
        }
        .vault-hero-primary {
          background: #fff;
          box-shadow: 0 8px 18px rgba(0, 0, 0, .16);
          color: #173b29;
          cursor: pointer;
        }
        .vault-hero-primary:hover {
          transform: translateY(-2px);
          background: #edf5ed;
          box-shadow: 0 11px 22px rgba(0, 0, 0, .2);
        }
        .vault-hero-secondary {
          border-color: rgba(255, 255, 255, .72);
          background: rgba(255, 255, 255, .1);
          color: #fff;
          cursor: not-allowed;
          opacity: .68;
        }
        .vault-hero-primary:focus-visible,
        .vault-hero-secondary:focus-visible {
          outline: 3px solid #fff;
          outline-offset: 3px;
        }
        @media (max-width: 1000px) {
          .vault-container { width: calc(100vw - 48px); }
          .vault-hero {
            width: calc(100vw - 48px);
            grid-template-columns: minmax(0, 1.05fr) minmax(280px, .95fr);
            min-height: 380px;
            gap: 18px;
            padding: 17px;
          }
          .vault-hero-content { padding: 24px 12px 24px 21px; }
          .vault-hero::before { background-position: center 65%; }
          .vault-hero::after {
            background: linear-gradient(
              90deg,
              rgba(8, 39, 25, .94) 0%,
              rgba(9, 43, 27, .86) 40%,
              rgba(12, 48, 30, .5) 70%,
              rgba(10, 39, 24, .2) 100%
            );
          }
        }
        @media (max-width: 650px) {
          .vault-hero {
            width: calc(100vw - 32px);
            grid-template-columns: minmax(0, 1fr);
            align-items: stretch;
            min-height: auto;
            gap: 14px;
            margin-bottom: 22px;
            padding: 14px;
            border-radius: 20px;
          }
          .vault-hero::before { background-position: 25% 50%; }
          .vault-hero::after {
            background: linear-gradient(
              90deg,
              rgba(8, 39, 25, .94) 0%,
              rgba(9, 43, 27, .82) 62%,
              rgba(10, 39, 24, .38) 100%
            );
          }
          .vault-hero-content {
            max-width: clamp(220px, 60%, 420px);
            padding: 18px 10px 20px;
          }
          .vault-hero h1 {
            margin: 12px 0 10px;
            font-size: clamp(34px, 9.5vw, 45px);
            letter-spacing: -1.2px;
          }
          .vault-hero p { max-width: 100%; font-size: 13px; }
          .vault-hero-actions { gap: 9px; margin-top: 18px; }
          .vault-hero-primary,
          .vault-hero-secondary {
            min-height: 42px;
            padding: 0 13px;
            font-size: 11px;
          }
        }
        .vault-stats { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; margin: 18px 0 26px; }
        .vault-stat {
          min-height: 82px; padding: 16px 18px; border: 1px solid #e3ebe5; border-radius: 16px;
          background: #fff; box-shadow: 0 4px 14px rgba(20, 70, 43, .035);
          transition: transform .18s ease, box-shadow .18s ease, border-color .18s ease;
        }
        .vault-stat:hover { transform: translateY(-2px); border-color: #d3e6d8; box-shadow: 0 9px 22px rgba(25,64,39,.07); }
        .vault-stat-icon { width: 44px; height: 44px; border-radius: 14px; }
        .vault-stat-icon.total { color: var(--alakart-primary-green); background: #e8f5ed; }
        .vault-stat-icon.favorites { color: #5884bd; background: #eaf2fc; }
        .vault-stat-icon.categories { color: var(--alakart-primary-green); background: #e8f4f1; }
        .vault-stat strong { color: #183c2c; font-size: 25px; }
        .vault-stat span { color: #728078; font-size: 12px; }
        .vault-records {
          margin-top: 8px; padding: 22px; border: 1px solid #e1ebe4; border-radius: 22px;
          background: linear-gradient(180deg, #f9fcfa 0%, #f4f9f5 100%);
          box-shadow: 0 12px 28px rgba(25,64,39,.045);
        }
        .vault-section-heading { margin: 0 0 20px; align-items: center; }
        .vault-section-heading-title { display: flex; align-items: center; gap: 12px; }
        .vault-section-heading-icon {
          display: grid; flex: 0 0 42px; width: 42px; height: 42px; place-items: center;
          border: 1px solid #dcebe1; border-radius: 13px; background: #eaf5ee;
          color: var(--alakart-primary-green);
        }
        .vault-section-heading-icon svg { width: 20px; height: 20px; }
        .vault-section-heading h2 { color: #173a2b; font-size: 22px; }
        .vault-section-heading p { color: #718078; }
        .vault-tabs {
          display: grid; grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 10px; margin-bottom: 15px; padding: 0;
          border: 0; border-radius: 0; background: transparent;
          overflow: visible;
        }
        .vault-category {
          display: inline-flex; align-items: center; justify-content: flex-start; gap: 9px;
          min-width: 0; min-height: 56px; border: 1px solid #e1ebe4; border-radius: 13px;
          padding: 12px 14px; background: #fff; color: #52665a; font-size: 13px;
          font-weight: 700; text-align: left; white-space: normal;
          box-shadow: 0 4px 13px rgba(25,64,39,.035);
          transition: background .16s ease, color .16s ease, border-color .16s ease, box-shadow .16s ease, transform .16s ease;
        }
        .vault-category svg { width: 16px; height: 16px; }
        .vault-category.active {
          border-color: var(--alakart-primary-green); background: var(--alakart-primary-green);
          color: #fff; box-shadow: 0 7px 16px rgba(14,112,71,.16);
        }
        .vault-category:not(.active):hover {
          transform: translateY(-2px); border-color: #cfe2d4; background: #f8fcf9;
          color: var(--alakart-primary-green); box-shadow: 0 8px 18px rgba(25,64,39,.07);
        }
        .vault-filter-row {
          display: flex; align-items: center; gap: 8px; margin-bottom: 16px;
          padding: 10px; border: 1px solid #e3ebe5; border-radius: 13px; background: #fff;
          box-shadow: 0 4px 12px rgba(25,64,39,.025);
        }
        .vault-search-wrap {
          display: flex; align-items: center; gap: 8px; flex: 1 1 300px; min-width: 160px;
          padding: 0 10px; border: 1px solid #e1e9e3; border-radius: 10px; background: #fff; color: #849188;
        }
        .vault-search-wrap:focus-within { border-color: #71ad86; box-shadow: 0 0 0 3px rgba(57,132,90,.1); }
        .vault-search-wrap svg { flex: 0 0 auto; width: 16px; }
        .vault-search { width: 100%; padding: 10px 0; border: 0; outline: 0; box-shadow: none; font-size: 13px; }
        .vault-search:focus { border: 0; box-shadow: none; }
        .vault-select-wrap { position: relative; display: flex; align-items: center; min-width: 135px; }
        .vault-select-wrap select {
          width: 100%; appearance: none; border: 1px solid #e1e9e3; border-radius: 10px;
          padding: 10px 31px 10px 11px; outline: 0; background: white; color: #42584a;
          font: inherit; font-size: 12px; font-weight: 650;
        }
        .vault-select-wrap svg { position: absolute; right: 11px; pointer-events: none; color: #7d8d82; }
        .vault-favorite-filter {
          display: inline-flex; align-items: center; justify-content: center; gap: 7px;
          min-height: 38px; padding: 0 11px; border: 1px solid #e1e9e3; border-radius: 10px;
          background: white; color: #617269; font-size: 12px; font-weight: 700; white-space: nowrap;
          cursor: pointer;
        }
        .vault-favorite-filter.active { border-color: var(--alakart-primary-green-border); background: var(--alakart-primary-green-soft); color: var(--alakart-primary-green); }
        .vault-favorite-filter svg { width: 16px; height: 16px; }
        .vault-results { margin: 0 2px 10px; color: #78877e; font-size: 12px; }
        .vault-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
        .vault-card {
          display: flex; flex-direction: column; min-height: 248px; padding: 17px;
          border: 1px solid #e2ebe5; border-radius: 16px;
          box-shadow: 0 4px 14px rgba(20,70,43,.035);
        }
        .vault-card:hover { transform: translateY(-2px); border-color: #d3e6d8; box-shadow: 0 10px 23px rgba(25,64,39,.075); }
        .vault-file-icon { width: 44px; height: 44px; border-radius: 13px; background: #eaf5ee; color: var(--alakart-primary-green); }
        .vault-file-icon svg { width: 21px; height: 21px; stroke-width: 1.8; }
        .vault-card-top { align-items: center; }
        .vault-card-top-right { display: flex; align-items: center; gap: 8px; }
        .vault-type { border-radius: 20px; padding: 6px 10px; background: #eff7f1; color: var(--alakart-primary-green); }
        .vault-favorite-mark { color: #d39a34; display: inline-flex; align-items: center; gap: 4px; font-size: 11px; font-weight: 700; }
        .vault-card h3 { margin: 14px 0 6px; color: #193d2d; font-size: 16px; }
        .vault-description { color: #748178; font-size: 12px; }
        .vault-meta { margin-top: 12px; padding-top: 10px; gap: 7px; color: #66776c; }
        .vault-meta-row { align-items: center; font-size: 11px; }
        .vault-meta-row svg { width: 14px; height: 14px; flex: 0 0 auto; color: #72907d; }
        .vault-tags { margin-top: 10px; }
        .vault-open {
          display: inline-flex; align-items: center; justify-content: center; gap: 7px;
          min-height: 40px; margin-top: auto; border-color: #d6e8db; padding: 9px;
          background: #f4faf6; color: var(--alakart-primary-green); font-size: 12px;
          font-weight: 750; transition: background .16s ease, border-color .16s ease, transform .16s ease;
        }
        .vault-open:hover { transform: translateY(-1px); border-color: #bcd9c5; background: #eaf5ee; }
        .vault-open:disabled { opacity: .58; cursor: not-allowed; transform: none; }
        .vault-open svg { flex: 0 0 auto; }
        .vault-category:focus-visible, .vault-open:focus-visible, .vault-favorite-filter:focus-visible, .vault-retry:focus-visible {
          outline: 3px solid rgba(57,132,90,.28); outline-offset: 2px;
        }
        .vault-empty {
          grid-column: 1 / -1; padding: clamp(32px, 5vw, 52px) 18px;
          border: 1px dashed #cfe0d3; border-radius: 17px; background: #fff;
          color: #183d2d;
          box-shadow: 0 5px 16px rgba(25,64,39,.035);
        }
        .vault-empty-icon {
          display: grid; width: 68px; height: 68px; margin: 0 auto 14px; place-items: center;
          border-radius: 50%; background: #e8f5ed; color: var(--alakart-primary-green); font-size: 0;
        }
        .vault-empty-icon svg { width: 31px; height: 31px; stroke-width: 1.6; }
        .vault-empty h3 { color: #173a2b; font-size: 18px; }
        .vault-empty p { max-width: 440px; margin: 8px auto 0; color: #748178; font-size: 13px; }
        .vault-retry { margin-top: 14px; padding: 10px 16px; font-size: 13px; }
        .vault-records-note {
          display: flex; align-items: center; gap: 10px; margin: 18px 2px 0; padding: 13px 15px;
          border: 1px solid #dfeae2; border-radius: 14px; background: #f7fbf8;
          color: #5f7568; font-size: 13px; line-height: 1.55;
        }
        .vault-records-note svg { flex: 0 0 auto; color: var(--alakart-primary-green); }
        .vault-records-note p { margin: 0; }
        .vault-skeleton-grid { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 14px; }
        .vault-skeleton {
          min-height: 210px; border: 1px solid #e6ede8; border-radius: 16px;
          box-shadow: 0 4px 14px rgba(20,70,43,.035);
          background: linear-gradient(100deg,#fff 30%,#f0f5f1 50%,#fff 70%);
          background-size: 220% 100%; animation: vault-shimmer 1.35s linear infinite;
        }
        .vault-report-status {
          display: inline-flex; align-items: center; padding: 5px 9px;
          border-radius: 20px; background: #eaf5ee; color: var(--alakart-primary-green);
          font-size: 11px; font-weight: 750; text-transform: capitalize;
        }
        .vault-report-error {
          grid-column: 1 / -1; padding: 14px; border: 1px solid #f1d9d3; border-radius: 12px;
          background: #fff4f1; color: #9c3d2c; font-size: 12px;
        }
        .vault-report-error p { margin: 0 0 10px; }
        @keyframes vault-shimmer { to { background-position: -220% 0; } }
        @media (max-width: 950px) {
          .vault-grid, .vault-skeleton-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .vault-records { padding: 18px; }
          .vault-stats { gap: 12px; }
          .vault-stat { min-height: 78px; padding: 14px 16px; }
        }
        @media (max-width: 680px) {
          .vault-container { width: calc(100vw - 48px); padding: 16px 0 34px; }
          .vault-records { padding: 13px; border-radius: 17px; }
          .vault-stats { gap: 8px; margin: 12px 0 20px; }
          .vault-stat { min-height: 75px; padding: 10px 8px; gap: 7px; }
          .vault-stat-icon { width: 32px; height: 32px; border-radius: 10px; }
          .vault-stat-icon svg { width: 16px; height: 16px; }
          .vault-stat strong { font-size: 20px; }
          .vault-stat span { font-size: 10px; line-height: 1.3; }
          .vault-section-heading { align-items: flex-start; margin-bottom: 13px; }
          .vault-section-heading-title { gap: 9px; }
          .vault-section-heading-icon { flex-basis: 36px; width: 36px; height: 36px; border-radius: 11px; }
          .vault-section-heading-icon svg { width: 18px; height: 18px; }
          .vault-section-heading h2 { font-size: 19px; }
          .vault-section-heading p { font-size: 13px; }
          .vault-tabs {
            grid-auto-flow: column; grid-auto-columns: minmax(140px, 1fr);
            grid-template-columns: none; gap: 8px; margin-bottom: 13px;
            overflow-x: auto; padding: 2px 2px 7px; scrollbar-width: thin;
          }
          .vault-category { min-height: 52px; padding: 10px 11px; font-size: 12px; }
          .vault-category svg { width: 15px; height: 15px; }
          .vault-filter-row { flex-wrap: wrap; gap: 7px; margin-bottom: 13px; padding: 9px; }
          .vault-search-wrap { flex-basis: 100%; }
          .vault-select-wrap { flex: 1 1 120px; }
          .vault-favorite-filter { flex: 1 1 auto; min-height: 36px; }
          .vault-grid, .vault-skeleton-grid { grid-template-columns: 1fr; gap: 10px; }
          .vault-card { min-height: 0; padding: 14px; }
          .vault-file-icon { width: 42px; height: 42px; }
          .vault-open { min-height: 38px; margin-top: 12px; }
          .vault-empty { padding: 32px 16px; }
          .vault-records-note { margin: 14px 0 0; padding: 12px; font-size: 12px; }
        }
        @media (max-width: 650px) {
          .vault-container { width: calc(100vw - 32px); }
        }
        @media (prefers-reduced-motion: reduce) {
          .vault-card, .vault-category, .vault-skeleton,
          .vault-hero-primary, .vault-hero-secondary {
            animation: none;
            transition: none;
          }
        }
      `}</style>

      <main className="vault-page">
        <div className="vault-container">
          <section className="vault-hero" aria-labelledby="vault-hero-title">
            <div className="vault-hero-content">
              <div className="vault-eyebrow"><ShieldCheck size={15} /> YOUR HEALTH, ORGANIZED</div>
              <h1 id="vault-hero-title">Your Health Vault</h1>
              <p>
                All your important health records, medical reports and prescriptions in one secure place. Access your health information whenever you need it.
              </p>
              <div className="vault-hero-actions">
                <a className="vault-hero-primary" href="#vault-records">
                  <ArrowDown size={16} aria-hidden="true" />
                  View My Records
                </a>
                <button
                  className="vault-hero-secondary"
                  type="button"
                  disabled
                  title="Vault document uploads are not available yet."
                >
                  <Upload size={16} aria-hidden="true" />
                  Upload Document
                </button>
              </div>
            </div>
          </section>

          <section className="vault-stats">
            <div className="vault-stat">
              <div className="vault-stat-icon total"><Files size={21} /></div>
              <div>
                <strong>{loading || labReportsLoading ? "—" : documents.length + labReports.length}</strong>
                <span>Total documents</span>
              </div>
            </div>

            <div className="vault-stat">
              <div className="vault-stat-icon favorites"><Star size={20} /></div>
              <div>
                <strong>{loading ? "—" : favoriteCount}</strong>
                <span>Favorites</span>
              </div>
            </div>

            <div className="vault-stat">
              <div className="vault-stat-icon categories"><FolderOpen size={20} /></div>
              <div>
                <strong>{loading || labReportsLoading ? "—" : categoryCount}</strong>
                <span>Categories</span>
              </div>
            </div>
          </section>

          <section className="vault-records" id="vault-records">
            <div className="vault-section-heading">
              <div className="vault-section-heading-title">
                <span className="vault-section-heading-icon" aria-hidden="true">
                  <FolderOpen />
                </span>
                <div>
                  <h2>Your health records</h2>
                  <p>Keep your important health information together.</p>
                </div>
              </div>
            </div>

            <nav className="vault-tabs" aria-label="Document categories">
              {categories.slice(0, 3).map((category) => {
                const CategoryIcon = category.icon;
                return (
                <button
                  type="button"
                  key={category.value}
                  className={`vault-category ${
                    activeTab === category.value ? "active" : ""
                  }`}
                  onClick={() => setActiveCategory(category.value)}
                  aria-current={activeTab === category.value ? "page" : undefined}
                >
                  <CategoryIcon />
                  {category.value === "all"
                    ? "Your Documents"
                    : category.value === "prescription"
                      ? "Medical Prescriptions"
                      : "Lab Reports"}
                </button>
                );
              })}
            </nav>

            <div className="vault-filter-row">
              <label className="vault-search-wrap">
                <Search size={17} aria-hidden="true" />
                <input
                  className="vault-search"
                  type="search"
                  placeholder="Search your documents"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  aria-label="Search medical documents"
                />
              </label>
              <label className="vault-select-wrap">
                <select
                  value={activeCategory === "all" || activeCategory === "prescription" || activeCategory === "lab_report" ? "all" : activeCategory}
                  onChange={(event) => setActiveCategory(event.target.value)}
                  aria-label="Filter by document category"
                >
                  <option value="all">All categories</option>
                  {categories.slice(3).map((category) => (
                    <option key={category.value} value={category.value}>{category.label}</option>
                  ))}
                </select>
                <ChevronDown size={15} />
              </label>
              <label className="vault-select-wrap">
                <select
                  value={sortOrder}
                  onChange={(event) => setSortOrder(event.target.value as "newest" | "oldest")}
                  aria-label="Sort documents"
                >
                  <option value="newest">Latest first</option>
                  <option value="oldest">Oldest first</option>
                </select>
                <ChevronDown size={15} />
              </label>
              <button
                type="button"
                className={`vault-favorite-filter${favoritesOnly ? " active" : ""}`}
                aria-pressed={favoritesOnly}
                onClick={() => setFavoritesOnly((value) => !value)}
              >
                <Star size={16} /> Favorites
              </button>
            </div>

            {loading ? (
              <div className="vault-skeleton-grid" role="status" aria-label="Loading documents">
                {[0, 1, 2].map((item) => <div className="vault-skeleton" key={item} />)}
              </div>
            ) : error ? (
              <div className="vault-empty">
                <div className="vault-empty-icon"><Activity /></div>
                <h3>Unable to load documents</h3>
                <p>{error}</p>
                <button type="button" className="vault-retry" onClick={() => void loadDocuments()}>
                  Try again
                </button>
              </div>
            ) : (
              <>
                <div className="vault-results">
                  <span>
                    {visibleVaultDocuments.length + (activeCategory === "lab_report" ? visibleLabReports.length : 0)} document(s) found
                  </span>
                  <span>{sortOrder === "newest" ? "Latest first" : "Oldest first"}</span>
                </div>

                <div className="vault-grid">
                  {visibleVaultDocuments.map((doc) => {
                    const DocumentIcon = getDocumentIcon(doc.document_type);
                    const fileExtension = doc.file_name?.includes(".")
                      ? doc.file_name.split(".").pop()?.toUpperCase()
                      : "";
                    const fileType = doc.mime_type || fileExtension;
                    return (
                    <article className="vault-card" key={doc.id}>
                      <div className="vault-card-top">
                        <div className="vault-file-icon">
                          <DocumentIcon />
                        </div>
                        <div className="vault-card-top-right">
                          {doc.is_favorite && <span className="vault-favorite-mark"><Star size={14} fill="currentColor" /> Favorite</span>}
                          <span className="vault-type">
                            {typeLabels[doc.document_type] ?? doc.document_type.replaceAll("_", " ")}
                          </span>
                        </div>
                      </div>

                      <h3>{doc.title}</h3>

                      <p className="vault-description">
                        {doc.description || ""}
                      </p>

                      <div className="vault-meta">
                        <div className="vault-meta-row">
                          <CalendarDays />
                          <span>
                            Date: {formatDate(doc.document_date ?? doc.created_at)}
                          </span>
                        </div>

                        {doc.doctor_name && (
                          <div className="vault-meta-row">
                            <Activity />
                            <span>Doctor: Dr. {doc.doctor_name}</span>
                          </div>
                        )}

                        {doc.hospital_name && (
                          <div className="vault-meta-row">
                            <ShieldCheck />
                            <span>Hospital: {doc.hospital_name}</span>
                          </div>
                        )}

                        {(doc.file_name || fileType || doc.file_size_bytes) && (
                          <div className="vault-meta-row">
                            <Files />
                            <span>
                              File: {[fileType, doc.file_size_bytes ? formatSize(doc.file_size_bytes) : ""].filter(Boolean).join(" · ") || doc.file_name}
                            </span>
                          </div>
                        )}
                      </div>

                      {!!doc.tags?.length && (
                        <div className="vault-tags">
                          {doc.tags.map((tag, index) => (
                            <span className="vault-tag" key={`${tag}-${index}`}>
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}

                      <button
                        type="button"
                        className="vault-open"
                        onClick={() => openDocument(doc)}
                      >
                        <ExternalLink size={15} />
                        Open document
                      </button>
                    </article>
                    );
                  })}

                  {visibleVaultDocuments.length === 0 && activeCategory !== "lab_report" && (
                    <div className="vault-empty">
                      <div className="vault-empty-icon"><FolderOpen /></div>
                      <h3>
                        {documents.length === 0
                          ? "No documents found"
                          : "No documents found"}
                      </h3>
                      <p>
                        {documents.length === 0
                          ? "Upload some health documents to see them here."
                          : "Try a different search or category filter."}
                      </p>

                      {documents.length > 0 && (
                        <button
                          type="button"
                          className="vault-retry"
                          onClick={() => {
                            setSearch("");
                            setActiveCategory("all");
                            setFavoritesOnly(false);
                          }}
                        >
                          Clear filters
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {activeCategory === "lab_report" && (
                  <div className="vault-grid">
                    {labReportsLoading ? (
                      <div className="vault-skeleton-grid" role="status" aria-label="Loading published lab reports">
                        {[0, 1, 2].map((item) => <div className="vault-skeleton" key={item} />)}
                      </div>
                    ) : labReportsError ? (
                      <div className="vault-report-error" role="alert">
                        <p>Unable to load published lab reports: {labReportsError}</p>
                        <button
                          type="button"
                          className="vault-retry"
                          onClick={() => {
                            setLabReportsLoading(true);
                            setLabReportsError("");
                            void loadPatientLabReports();
                          }}
                        >
                          Try again
                        </button>
                      </div>
                    ) : (
                      <>
                        {visibleLabReports.map((report) => {
                          const booking = labBookingById.get(report.booking_id);
                          return (
                            <article className="vault-card" key={`lab-report-${report.id}`}>
                              <div className="vault-card-top">
                                <div className="vault-file-icon"><FlaskConical /></div>
                                <span className="vault-report-status">
                                  {report.report_status.replaceAll("_", " ")}
                                </span>
                              </div>
                              <h3>{report.report_name || report.report_reference}</h3>
                              <p className="vault-description">{report.report_reference}</p>
                              <div className="vault-meta">
                                <div className="vault-meta-row">
                                  <ShieldCheck />
                                  <span>Lab: {booking ? labNames[booking.lab_id] || "Lab name not available" : "Lab name not available"}</span>
                                </div>
                                <div className="vault-meta-row">
                                  <CalendarDays />
                                  <span>Published {formatDate(report.published_at)}</span>
                                </div>
                              </div>
                              <button
                                type="button"
                                className="vault-open"
                                disabled={!report.report_file_path || openingReportId === report.id}
                                onClick={() => void openLabReport(report)}
                              >
                                <ExternalLink size={15} />
                                {openingReportId === report.id ? "Opening report..." : "View report"}
                              </button>
                            </article>
                          );
                        })}

                        {reportActionError && (
                          <p className="vault-report-error" role="alert">{reportActionError}</p>
                        )}

                        {visibleVaultDocuments.length === 0 && visibleLabReports.length === 0 && (
                          <div className="vault-empty">
                            <div className="vault-empty-icon"><FolderOpen /></div>
                            <h3>No lab reports found</h3>
                            <p>
                              {labReports.length === 0
                                ? "Published reports linked to your lab bookings will appear here."
                                : "No published lab reports match the current search or filters."}
                            </p>
                            {labReports.length > 0 && (
                              <button
                                type="button"
                                className="vault-retry"
                                onClick={() => {
                                  setSearch("");
                                  setFavoritesOnly(false);
                                }}
                              >
                                Clear filters
                              </button>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </>
            )}
          </section>

          <div className="vault-records-note">
            <FolderOpen size={18} aria-hidden="true" />
            <p>Keep your health records organized and easy to access.</p>
          </div>
        </div>
      </main>
    </>
  );
}