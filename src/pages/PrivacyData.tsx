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
          padding: 0 24px 64px;
        }
        .privacy-header {
          width: min(100%, 800px);
          min-height: 120px;
          margin: 0 auto;
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
          border-bottom: 1px solid rgba(23, 53, 42, .08);
        }
        .privacy-header h1 {
          color: #102e1d;
          font-size: clamp(24px, 4vw, 34px);
          font-weight: 750;
          letter-spacing: -.7px;
          text-align: center;
        }
        .privacy-back {
          width: 56px;
          height: 56px;
          position: absolute;
          left: 0;
          display: grid;
          place-items: center;
          border-radius: 20px;
          background: white;
          color: #17352a;
          box-shadow: 0 2px 6px rgba(20, 50, 34, .12);
        }
        .privacy-back:focus-visible {
          outline: 3px solid #30934d;
          outline-offset: 3px;
        }
        .privacy-content {
          width: min(100%, 800px);
          margin: 0 auto;
        }
        .privacy-hero {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 28px;
          margin: 42px auto 24px;
          color: #17652a;
          text-align: center;
        }
        .privacy-hero-icon {
          width: 96px;
          height: 96px;
          fill: #17652a;
          stroke: white;
        }
        .privacy-hero p {
          width: min(100%, 640px);
          margin: 0;
          color: #17352a;
          font-size: clamp(18px, 2.5vw, 21px);
          font-weight: 500;
          line-height: 1.5;
        }
        .privacy-message {
          margin: 48px auto;
          padding: 24px;
          border-radius: 20px;
          background: white;
          text-align: center;
          font-size: 18px;
          line-height: 1.5;
        }
        .privacy-error {
          color: #8b2525;
        }
        .privacy-error button {
          margin-top: 16px;
          padding: 10px 18px;
          border-radius: 10px;
          background: #17652a;
          color: white;
          font-weight: 650;
        }
        .privacy-card {
          margin: 32px 0;
          padding: 40px;
          border-radius: 52px;
          background: #fff;
          box-shadow: 0 4px 18px rgba(25, 61, 39, .05);
          font-size: 20px;
          line-height: 1.65;
        }
        .privacy-card-heading {
          display: flex;
          align-items: center;
          gap: 22px;
          margin-bottom: 32px;
        }
        .privacy-info-icon {
          width: 72px;
          height: 72px;
          flex: 0 0 auto;
          display: grid;
          place-items: center;
          border-radius: 50%;
          background: #edf4ef;
          color: #17652a;
        }
        .privacy-info-icon svg {
          fill: #17652a;
          stroke: white;
        }
        .privacy-card h2 {
          color: #17652a;
          font-size: clamp(22px, 3.2vw, 32px);
          line-height: 1.2;
          font-weight: 750;
        }
        .privacy-policy-content {
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }
        @media (max-width: 600px) {
          .privacy-page {
            padding: 0 20px 40px;
          }
          .privacy-header {
            min-height: 152px;
            padding-top: 32px;
          }
          .privacy-back {
            left: 0;
            width: 56px;
            height: 56px;
            border-radius: 20px;
          }
          .privacy-card {
            padding: 36px 28px;
            border-radius: 44px;
            font-size: 19px;
            line-height: 1.6;
          }
          .privacy-hero {
            margin-top: 38px;
            margin-bottom: 30px;
          }
          .privacy-hero-icon {
            width: 84px;
            height: 84px;
          }
          .privacy-card-heading {
            gap: 20px;
            margin-bottom: 32px;
          }
          .privacy-info-icon {
            width: 72px;
            height: 72px;
          }
        }
        @media (max-width: 390px) {
          .privacy-page {
            padding-right: 14px;
            padding-left: 14px;
          }
          .privacy-header h1 {
            font-size: 23px;
          }
          .privacy-back {
            width: 48px;
            height: 48px;
          }
          .privacy-card {
            padding: 28px 22px;
            border-radius: 36px;
            font-size: 17px;
          }
          .privacy-card-heading {
            gap: 14px;
          }
          .privacy-info-icon {
            width: 58px;
            height: 58px;
          }
        }
      `}</style>
    </main>
  );
}
