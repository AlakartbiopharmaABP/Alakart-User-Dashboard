import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  BookOpenCheck,
  Files,
  FlaskConical,
  RefreshCw,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import {
  getBookingReports,
  getPatientLabBookings,
  type LabReport,
} from "../services/Labs";
import {
  getVaultDocuments,
  type VaultDocument,
} from "../services/vaultService";

type LabData = {
  reports: LabReport[];
};

type HealthRecordsResult = {
  userId: string;
  reloadKey: number;
  documents: VaultDocument[] | null;
  labData: LabData | null;
  errors: {
    documents: string;
    labData: string;
  };
};

function errorMessage(error: unknown, fallback: string) {
  if (error instanceof Error) return error.message;
  if (typeof error === "string" && error) return error;
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }
  return fallback;
}

function normalizedDocumentType(document: VaultDocument) {
  return document.document_type.trim().toLowerCase().replace(/[\s-]+/g, "_");
}

async function loadLabData(userId: string): Promise<LabData> {
  const bookings = await getPatientLabBookings(userId);
  const reports = await getBookingReports(bookings.map((booking) => booking.id));
  return { reports };
}

function CategoryCard({
  title,
  description,
  count,
  icon: Icon,
  error,
  onRetry,
}: {
  title: string;
  description: string;
  count: number | null;
  icon: LucideIcon;
  error: string;
  onRetry: () => void;
}) {
  return (
    <article className="dashboard-record-category">
      <Link
        to="/vault"
        className="dashboard-record-category-link"
        aria-label={`Open ${title} in Health Vault`}
      >
        <header className="dashboard-record-category-header">
          <span className="dashboard-record-category-icon" aria-hidden="true">
            <Icon size={19} />
          </span>
          <div className="dashboard-record-category-heading">
            <h3>{title}</h3>
            <p>{description}</p>
          </div>
        </header>
        <div className="dashboard-record-count-summary">
          <strong aria-label={count === null ? "Record count unavailable" : `${count} records`}>
            {count ?? "—"}
          </strong>
          <span>
            {count === null
              ? "count unavailable"
              : count === 1
                ? "record available"
                : "records available"}
          </span>
        </div>
        <span className="dashboard-record-open">
          Open Health Vault <ArrowUpRight size={15} aria-hidden="true" />
        </span>
      </Link>
      {error && (
        <div className="dashboard-record-notice" role="status">
          <span>Count unavailable. Please try again.</span>
          <button type="button" onClick={onRetry}>
            <RefreshCw size={13} aria-hidden="true" />
            Retry
          </button>
        </div>
      )}
    </article>
  );
}

export default function MyHealthRecords() {
  const navigate = useNavigate();
  const { user, isLoading: authLoading } = useAuth();
  const [result, setResult] = useState<HealthRecordsResult | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (authLoading || !user?.id) return;

    let isCurrent = true;
    const userId = user.id;

    Promise.allSettled([getVaultDocuments(), loadLabData(userId)]).then(
      ([documentsResult, labDataResult]) => {
        if (!isCurrent) return;

        const documentsError =
          documentsResult.status === "rejected"
            ? errorMessage(
                documentsResult.reason,
                "Unable to load Vault documents.",
              )
            : "";
        const labDataError =
          labDataResult.status === "rejected"
            ? errorMessage(
                labDataResult.reason,
                "Unable to load published lab reports.",
              )
            : "";

        if (documentsError) {
          console.error("Health records Vault documents unavailable:", documentsError);
        }
        if (labDataError) {
          console.error("Health records lab reports unavailable:", labDataError);
        }

        setResult({
          userId,
          reloadKey,
          documents:
            documentsResult.status === "fulfilled"
              ? documentsResult.value
              : null,
          labData:
            labDataResult.status === "fulfilled"
              ? labDataResult.value
              : null,
          errors: {
            documents: documentsError,
            labData: labDataError,
          },
        });
      },
    );

    return () => {
      isCurrent = false;
    };
  }, [authLoading, user?.id, reloadKey]);

  const currentResult =
    result && user?.id === result.userId && result.reloadKey === reloadKey
      ? result
      : null;
  const isLoading = authLoading || (Boolean(user?.id) && !currentResult);

  const recordCounts = useMemo(() => {
    if (!currentResult) {
      return { labReports: null, prescriptions: null, medicalDocuments: null };
    }

    const vaultDocuments = currentResult.documents;
    const currentLabData = currentResult.labData;
    let labReports: number | null = null;

    if (vaultDocuments && currentLabData) {
      const vaultLabReports = vaultDocuments.filter(
        (document) => normalizedDocumentType(document) === "lab_report",
      );
      const vaultLabReportPaths = new Set(
        vaultLabReports
          .map((document) => document.file_path?.trim())
          .filter((path): path is string => Boolean(path)),
      );
      const additionalLabReports = currentLabData.reports.filter(
        (report) => !vaultLabReportPaths.has(report.report_file_path.trim()),
      );
      labReports = vaultLabReports.length + additionalLabReports.length;
    }

    return {
      labReports,
      prescriptions:
        vaultDocuments?.filter(
          (document) => normalizedDocumentType(document) === "prescription",
        ).length ?? null,
      medicalDocuments:
        vaultDocuments?.filter((document) => {
          const type = normalizedDocumentType(document);
          return type !== "prescription" && type !== "lab_report";
        }).length ?? null,
    };
  }, [currentResult]);

  const labCategoryError = [
    currentResult?.errors.documents,
    currentResult?.errors.labData,
  ]
    .filter(Boolean)
    .join(" ");
  const medicalCategoryError = currentResult?.errors.documents ?? "";

  const retry = () => {
    setReloadKey((key) => key + 1);
  };

  return (
    <section
      className="dashboard-health-records"
      aria-labelledby="dashboard-health-records-title"
    >
      <style>{`
        .dashboard-health-records {
          margin: 0 0 34px;
          padding: clamp(18px, 2.4vw, 26px);
          border: 1px solid #e3ece4;
          border-radius: 24px;
          background:
            radial-gradient(ellipse at 95% 0%, rgba(221, 240, 224, .52), transparent 38%),
            linear-gradient(145deg, #f5faf6, #fbfcfa 65%);
        }

        .dashboard-health-records-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          margin-bottom: 22px;
        }

        .dashboard-health-records-eyebrow {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          margin-bottom: 7px;
          color: #43835a;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 1.25px;
          text-transform: uppercase;
        }

        .dashboard-health-records-eyebrow::before {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #64aa76;
          content: "";
        }

        .dashboard-health-records-heading h2 {
          margin: 0;
          color: #183d26;
          font-size: clamp(23px, 2.4vw, 29px);
          font-weight: 750;
          letter-spacing: -.6px;
        }

        .dashboard-health-records-heading p {
          max-width: 560px;
          margin: 7px 0 0;
          color: #68786d;
          font-size: 13px;
          line-height: 1.55;
        }

        .dashboard-health-records-all {
          display: inline-flex;
          flex: 0 0 auto;
          align-items: center;
          gap: 6px;
          padding: 11px 15px;
          border: 1px solid #175532;
          border-radius: 12px;
          background: #175532;
          color: #fff;
          cursor: pointer;
          font: inherit;
          font-size: 12px;
          font-weight: 740;
          box-shadow: 0 5px 12px rgba(23, 85, 50, .12);
          transition: background .2s ease, border-color .2s ease, transform .2s ease;
        }

        .dashboard-health-records-all:hover {
          transform: translateY(-2px);
          border-color: #0c4220;
          background: #0c4220;
        }

        .dashboard-health-records-all:focus-visible,
        .dashboard-record-category-link:focus-visible,
        .dashboard-record-notice button:focus-visible {
          outline: 3px solid #78ad82;
          outline-offset: 3px;
        }

        .dashboard-record-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          align-items: stretch;
          gap: 16px;
        }

        .dashboard-record-category {
          position: relative;
          display: flex;
          flex-direction: column;
          min-width: 0;
          min-height: 216px;
          overflow: hidden;
          padding: 0;
          border: 1px solid #e2ebe3;
          border-radius: 19px;
          background: #fff;
          box-shadow: 0 8px 22px rgba(29, 52, 35, .055);
          transition: transform .2s ease, box-shadow .2s ease, border-color .2s ease;
        }

        .dashboard-record-category::before {
          position: absolute;
          inset: 0 0 auto;
          height: 3px;
          background: linear-gradient(90deg, #4a9b67, #b6dfbc);
          content: "";
        }

        .dashboard-record-category-link {
          display: flex;
          flex: 1;
          flex-direction: column;
          justify-content: space-between;
          min-width: 0;
          padding: 19px;
          color: inherit;
          text-decoration: none;
        }

        .dashboard-record-category:nth-child(2)::before {
          background: linear-gradient(90deg, #7866b3, #d0c3f1);
        }

        .dashboard-record-category:nth-child(3)::before {
          background: linear-gradient(90deg, #5285ae, #bdd8ec);
        }

        .dashboard-record-category:hover,
        .dashboard-record-category:focus-within {
          transform: translateY(-3px);
          border-color: #ccdfcf;
          box-shadow: 0 13px 28px rgba(29, 52, 35, .09);
        }

        .dashboard-record-category-header {
          display: flex;
          min-width: 0;
          align-items: center;
          gap: 12px;
        }

        .dashboard-record-category-icon {
          display: grid;
          flex: 0 0 44px;
          width: 44px;
          height: 44px;
          place-items: center;
          border: 1px solid #dceee0;
          border-radius: 14px;
          background: linear-gradient(145deg, #edf8ef, #e1f1e5);
          color: #267044;
        }

        .dashboard-record-category:nth-child(2) .dashboard-record-category-icon {
          border-color: #e5def5;
          background: linear-gradient(145deg, #f5f1fc, #eae4f8);
          color: #62529a;
        }

        .dashboard-record-category:nth-child(3) .dashboard-record-category-icon {
          border-color: #dce8f4;
          background: linear-gradient(145deg, #f0f6fc, #e4eef8);
          color: #456f9c;
        }

        .dashboard-record-category-heading {
          flex: 1;
          min-width: 0;
        }

        .dashboard-record-category-heading h3 {
          overflow: hidden;
          margin: 0;
          color: #21422f;
          font-size: 14px;
          font-weight: 750;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .dashboard-record-category-heading p {
          overflow: hidden;
          margin: 4px 0 0;
          color: #748178;
          font-size: 11px;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .dashboard-record-count-summary {
          display: flex;
          align-items: center;
          gap: 9px;
          margin: 22px 0 18px;
        }

        .dashboard-record-count-summary strong {
          color: #1c5a35;
          font-size: 38px;
          font-weight: 780;
          letter-spacing: -1.5px;
          line-height: 1;
        }

        .dashboard-record-count-summary span {
          color: #748178;
          font-size: 12px;
          font-weight: 600;
        }

        .dashboard-record-open {
          display: inline-flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding-top: 12px;
          border-top: 1px solid #edf2ed;
          color: #24633b;
          font-size: 12px;
          font-weight: 730;
          transition: color .18s ease;
        }

        .dashboard-record-category-link:hover .dashboard-record-open {
          color: #0c4220;
        }

        .dashboard-record-unavailable {
          display: flex;
          min-height: 90px;
          align-items: center;
          justify-content: center;
          color: #8c4a3e;
          font-size: 12px;
        }

        .dashboard-record-notice {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin: 0 16px 14px;
          padding: 9px 10px;
          border: 1px solid #f0e2c4;
          border-radius: 9px;
          background: #fff8e9;
          color: #7c612c;
          font-size: 10px;
          line-height: 1.4;
        }

        .dashboard-record-notice button {
          display: inline-flex;
          flex: 0 0 auto;
          align-items: center;
          gap: 4px;
          padding: 5px 7px;
          border: 0;
          border-radius: 7px;
          background: #f3ead5;
          color: #604b1d;
          cursor: pointer;
          font: inherit;
          font-size: 10px;
          font-weight: 700;
        }

        .dashboard-record-skeleton-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 14px;
        }

        .dashboard-record-skeleton {
          height: 216px;
          border: 1px solid #e2ebe3;
          border-radius: 19px;
          background: linear-gradient(100deg, #edf3ef 30%, #f7faf8 50%, #edf3ef 70%);
          background-size: 220% 100%;
          animation: dashboard-record-shimmer 1.35s linear infinite;
        }

        @keyframes dashboard-record-shimmer {
          to { background-position-x: -220%; }
        }

        @media (max-width: 980px) {
          .dashboard-record-grid,
          .dashboard-record-skeleton-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 620px) {
          .dashboard-health-records {
            padding: 17px;
            border-radius: 20px;
          }

          .dashboard-health-records-heading {
            align-items: flex-start;
            flex-direction: column;
            gap: 13px;
          }

          .dashboard-health-records-all {
            padding: 9px 12px;
            font-size: 11px;
          }

          .dashboard-record-grid,
          .dashboard-record-skeleton-grid {
            grid-template-columns: minmax(0, 1fr);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .dashboard-record-category,
          .dashboard-health-records-all,
          .dashboard-record-open {
            transition: none;
          }

          .dashboard-record-category:hover,
          .dashboard-record-category:focus-within {
            transform: none;
          }

          .dashboard-record-skeleton {
            animation: none;
          }
        }
      `}</style>

      <header className="dashboard-health-records-heading">
        <div>
          <span className="dashboard-health-records-eyebrow">Personal Health Vault</span>
          <h2 id="dashboard-health-records-title">My Health Records</h2>
          <p>Your medical reports, prescriptions and health documents in one place.</p>
        </div>
        <button
          className="dashboard-health-records-all"
          type="button"
          onClick={() => navigate("/vault")}
        >
          View All Records <ArrowUpRight size={15} aria-hidden="true" />
        </button>
      </header>

      {isLoading ? (
        <div
          className="dashboard-record-skeleton-grid"
          role="status"
          aria-label="Loading health records"
        >
          <span className="dashboard-record-skeleton" />
          <span className="dashboard-record-skeleton" />
          <span className="dashboard-record-skeleton" />
        </div>
      ) : !user?.id ? (
        <div className="dashboard-record-unavailable">
          Sign in to view your health records.
        </div>
      ) : (
        <>
          <div className="dashboard-record-grid">
            <CategoryCard
              title="Lab Reports"
              description="Published reports and test results"
              count={recordCounts.labReports}
              icon={FlaskConical}
              error={labCategoryError}
              onRetry={retry}
            />
            <CategoryCard
              title="Medical Prescriptions"
              description="Prescriptions saved in Health Vault"
              count={recordCounts.prescriptions}
              icon={BookOpenCheck}
              error={medicalCategoryError}
              onRetry={retry}
            />
            <CategoryCard
              title="Medical Documents"
              description="Scans, summaries and other records"
              count={recordCounts.medicalDocuments}
              icon={Files}
              error={medicalCategoryError}
              onRetry={retry}
            />
          </div>
        </>
      )}
    </section>
  );
}
