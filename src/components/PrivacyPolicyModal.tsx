import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  getActivePrivacyPolicies,
  type PrivacyPolicy,
} from "../services/privacyPolicyService";

export default function PrivacyPolicyModal({
  onClose,
}: {
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [policies, setPolicies] = useState<PrivacyPolicy[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let isCurrent = true;

    async function loadPolicies() {
      setLoading(true);
      setError("");
      try {
        const activePolicies = await getActivePrivacyPolicies();
        if (isCurrent) setPolicies(activePolicies);
      } catch (loadError) {
        if (!isCurrent) return;
        console.error("Privacy policy modal fetch error:", loadError);
        setError(t("onboarding.privacyLoadError"));
      } finally {
        if (isCurrent) setLoading(false);
      }
    }

    void loadPolicies();
    return () => {
      isCurrent = false;
    };
  }, [retryCount, t]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="onboarding-policy-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="onboarding-policy-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-policy-title"
      >
        <header className="onboarding-policy-header">
          <h2 id="onboarding-policy-title">{t("onboarding.privacyTitle")}</h2>
          <button type="button" onClick={onClose} aria-label={t("onboarding.close")}>
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        <div className="onboarding-policy-content">
          {loading && <p role="status">{t("onboarding.privacyLoading")}</p>}
          {!loading && error && (
            <div className="onboarding-policy-error" role="alert">
              <p>{error}</p>
              <button
                type="button"
                onClick={() => setRetryCount((current) => current + 1)}
              >
                {t("onboarding.tryAgain")}
              </button>
            </div>
          )}
          {!loading && !error && policies.length === 0 && (
            <p role="status">{t("onboarding.noPrivacyContent")}</p>
          )}
          {!loading &&
            !error &&
            policies.map((policy) => (
              <article className="onboarding-policy-article" key={policy.id}>
                <h3>{policy.title}</h3>
                <p>{policy.content}</p>
              </article>
            ))}
        </div>
        <style>{`
          .onboarding-policy-backdrop {
            position: fixed;
            z-index: 1100;
            inset: 0;
            display: grid;
            place-items: center;
            padding: 20px;
            background: rgb(12 32 19 / 55%);
          }
          .onboarding-policy-modal {
            width: min(100%, 760px);
            max-height: min(86vh, 780px);
            display: flex;
            flex-direction: column;
            overflow: hidden;
            border: 1px solid #dfe9e2;
            border-radius: 20px;
            background: #fff;
            box-shadow: 0 24px 80px rgb(0 0 0 / 24%);
            color: #17352a;
          }
          .onboarding-policy-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 16px;
            padding: 20px 24px;
            border-bottom: 1px solid #e8eee9;
          }
          .onboarding-policy-header h2 {
            margin: 0;
            color: #102e1d;
            font-size: 21px;
          }
          .onboarding-policy-header button {
            display: grid;
            width: 40px;
            height: 40px;
            flex: 0 0 40px;
            place-items: center;
            border: 0;
            border-radius: 11px;
            background: #eef5ef;
            color: #17352a;
            cursor: pointer;
          }
          .onboarding-policy-content {
            overflow: auto;
            padding: 20px 24px 26px;
            line-height: 1.65;
          }
          .onboarding-policy-article + .onboarding-policy-article {
            margin-top: 24px;
            padding-top: 20px;
            border-top: 1px solid #e8eee9;
          }
          .onboarding-policy-article h3 {
            margin: 0 0 10px;
            color: #17652a;
            font-size: 17px;
          }
          .onboarding-policy-article p {
            margin: 0;
            white-space: pre-wrap;
            overflow-wrap: anywhere;
          }
          .onboarding-policy-error {
            color: #8b2525;
            text-align: center;
          }
          .onboarding-policy-error button {
            min-height: 42px;
            padding: 0 16px;
            border: 0;
            border-radius: 10px;
            background: #17652a;
            color: white;
            font: inherit;
            font-weight: 700;
            cursor: pointer;
          }
          @media (max-width: 520px) {
            .onboarding-policy-header {
              padding: 16px 18px;
            }
            .onboarding-policy-content {
              padding: 16px 18px 22px;
            }
          }
        `}</style>
      </section>
    </div>
  );
}
