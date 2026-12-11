import { useEffect, useState } from "react";
import { ArrowLeft, Info, ShieldCheck } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

type PrivacyPolicy = {
  id: string;
  title: string;
  content: string;
  sort_order: number | null;
};

export default function PrivacyData() {
  const navigate = useNavigate();
  const location = useLocation();
  const [policies, setPolicies] = useState<PrivacyPolicy[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const requestedFrom = (location.state as { from?: unknown } | null)?.from;
  const backTo =
    typeof requestedFrom === "string" &&
    requestedFrom.startsWith("/") &&
    !requestedFrom.startsWith("//")
      ? requestedFrom
      : "/profile";

  useEffect(() => {
    let isCurrent = true;

    async function loadPolicies() {
      setLoading(true);
      setError("");

      try {
        const { data, error: queryError } = await supabase
          .from("privacy_policies")
          .select("*")
          .eq("is_active", true)
          .order("sort_order", { ascending: false });

        if (queryError) throw queryError;
        if (isCurrent) setPolicies(data ?? []);
      } catch (loadError) {
        if (!isCurrent) return;
        console.error("Privacy policies fetch error:", loadError);
        setError("We couldn’t load privacy information. Please try again.");
      } finally {
        if (isCurrent) setLoading(false);
      }
    }

    void loadPolicies();
    return () => {
      isCurrent = false;
    };
  }, [retryCount]);

  return (
    <main className="privacy-page">
      <header className="privacy-header">
        <button
          className="privacy-back"
          type="button"
          aria-label="Back to previous page"
          onClick={() => navigate(backTo)}
        >
          <ArrowLeft size={25} aria-hidden="true" />
        </button>
        <h1>Privacy &amp; Data</h1>
      </header>

      <section className="privacy-hero" aria-label="Privacy and data policies">
        <ShieldCheck className="privacy-hero-icon" aria-hidden="true" />
        <p>
          At Alakart, your privacy is our priority. We are committed to
          protecting your personal information and ensuring your health data
          is handled securely and responsibly.
        </p>
      </section>

      <div className="privacy-content">
        {loading && (
          <p className="privacy-message" role="status">
            Loading privacy information…
          </p>
        )}

        {!loading && error && (
          <div className="privacy-message privacy-error" role="alert">
            <p>{error}</p>
            <button
              type="button"
              onClick={() => setRetryCount((count) => count + 1)}
            >
              Try again
            </button>
          </div>
        )}

        {!loading && !error && policies.length === 0 && (
          <p className="privacy-message" role="status">
            No privacy information is available right now.
          </p>
        )}

        {!loading &&
          !error &&
          policies.map((policy) => (
            <article className="privacy-card" key={policy.id}>
              <div className="privacy-card-heading">
                <span className="privacy-info-icon">
                  <Info size={25} aria-hidden="true" />
                </span>
                <h2>{policy.title}</h2>
              </div>
              <p className="privacy-policy-content">{policy.content}</p>
            </article>
          ))}
      </div>

      <style>{`
        .privacy-page {
          min-height: 100vh;
          background: #edf4ef;
          color: #17352a;
          padding: 0 clamp(16px, 2.4vw, 30px) 48px;
        }
        .privacy-header {
          width: min(100%, 1180px);
          min-height: 88px;
          margin: 0 auto;
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
          border-bottom: 1px solid rgba(23, 53, 42, .08);
        }
        .privacy-header h1 {
          margin: 0;
          color: #102e1d;
          font-size: clamp(26px, 3vw, 34px);
          font-weight: 750;
          letter-spacing: -.7px;
          text-align: center;
        }
        .privacy-back {
          width: 46px;
          height: 46px;
          position: absolute;
          left: 0;
          display: grid;
          place-items: center;
          border: 1px solid #e1e8df;
          border-radius: 14px;
          background: white;
          color: #17352a;
          box-shadow: 0 2px 6px rgba(20, 50, 34, .12);
          cursor: pointer;
        }
        .privacy-back:focus-visible {
          outline: 3px solid #30934d;
          outline-offset: 3px;
        }
        .privacy-content {
          width: min(100%, 1000px);
          margin: 0 auto;
        }
        .privacy-hero {
          display: flex;
          width: min(100%, 1000px);
          align-items: center;
          gap: 16px;
          margin: 22px auto 18px;
          padding: 22px 24px;
          border: 1px solid #dfe9e2;
          border-radius: 18px;
          background: linear-gradient(120deg, #fff, #f3f8f4);
          box-shadow: 0 5px 16px rgba(25, 61, 39, .045);
          color: #17652a;
          text-align: left;
        }
        .privacy-hero-icon {
          width: 52px;
          height: 52px;
          flex: 0 0 52px;
          padding: 12px;
          border-radius: 15px;
          background: #eaf5ee;
          fill: #17652a;
          stroke: white;
        }
        .privacy-hero p {
          width: auto;
          margin: 0;
          color: #52695d;
          font-size: 15px;
          font-weight: 500;
          line-height: 1.6;
        }
        .privacy-message {
          margin: 24px auto;
          padding: 18px;
          border: 1px solid #e2ebe5;
          border-radius: 16px;
          background: white;
          text-align: center;
          font-size: 15px;
          line-height: 1.5;
          box-shadow: 0 3px 12px rgba(25, 61, 39, .045);
        }
        .privacy-error {
          color: #8b2525;
        }
        .privacy-error button {
          min-height: 42px;
          margin-top: 12px;
          padding: 0 16px;
          border-radius: 10px;
          background: #17652a;
          color: white;
          font-size: 14px;
          font-weight: 650;
        }
        .privacy-card {
          margin: 14px 0;
          padding: 24px;
          border: 1px solid #e2eae4;
          border-radius: 18px;
          background: #fff;
          box-shadow: 0 5px 16px rgba(25, 61, 39, .05);
          font-size: 15px;
          line-height: 1.65;
        }
        .privacy-card-heading {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 16px;
        }
        .privacy-info-icon {
          width: 48px;
          height: 48px;
          flex: 0 0 auto;
          display: grid;
          place-items: center;
          border-radius: 14px;
          background: #eaf5ee;
          color: #17652a;
        }
        .privacy-info-icon svg {
          fill: #17652a;
          stroke: white;
        }
        .privacy-card h2 {
          margin: 0;
          color: #17652a;
          font-size: clamp(19px, 2.4vw, 23px);
          line-height: 1.3;
          font-weight: 750;
        }
        .privacy-policy-content {
          margin: 0;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }
        @media (max-width: 600px) {
          .privacy-page {
            padding: 0 16px 40px;
          }
          .privacy-header {
            min-height: 76px;
          }
          .privacy-back {
            width: 44px;
            height: 44px;
            border-radius: 13px;
          }
          .privacy-hero {
            align-items: flex-start;
            gap: 12px;
            margin: 18px auto 14px;
            padding: 17px;
            border-radius: 16px;
          }
          .privacy-hero-icon {
            width: 44px;
            height: 44px;
            flex-basis: 44px;
            padding: 10px;
            border-radius: 12px;
          }
          .privacy-hero p {
            font-size: 14px;
          }
          .privacy-card {
            padding: 18px;
            border-radius: 16px;
            font-size: 14px;
          }
          .privacy-card-heading {
            gap: 10px;
            margin-bottom: 13px;
          }
          .privacy-info-icon {
            width: 42px;
            height: 42px;
            flex-basis: 42px;
            border-radius: 12px;
          }
        }
        @media (max-width: 390px) {
          .privacy-page {
            padding-right: 14px;
            padding-left: 14px;
          }
          .privacy-header h1 {
            font-size: 21px;
          }
          .privacy-back {
            width: 40px;
            height: 40px;
          }
          .privacy-card {
            padding: 16px;
            border-radius: 14px;
          }
        }
      `}</style>
    </main>
  );
}
