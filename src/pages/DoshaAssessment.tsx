import { useEffect, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Droplet,
  Flame,
  Wind,
} from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  calculateDoshaResult,
  DOSHA_QUESTIONS,
  formatDosha,
  getDoshaProfile,
  saveDoshaResult,
  type Dosha,
  type DoshaAnswers,
  type DoshaProfile,
  type DoshaQuestionId,
} from "../services/doshaAssessment";

export default function DoshaAssessment() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, markDoshaAssessmentCompleted } = useAuth();
  const userId = user?.id;
  const backTo = getAssessmentReturnPath(location.state);
  const [answers, setAnswers] = useState<DoshaAnswers>({});
  const [savedProfile, setSavedProfile] = useState<DoshaProfile | null>(null);
  const [profileLoadError, setProfileLoadError] = useState("");
  const [isLoadingProfile, setIsLoadingProfile] = useState(Boolean(userId));
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    let isCurrent = true;

    async function loadDoshaProfile() {
      if (!userId) {
        setSavedProfile(null);
        setIsLoadingProfile(false);
        return;
      }

      setIsLoadingProfile(true);
      setProfileLoadError("");
      try {
        const profile = await getDoshaProfile(userId);
        if (isCurrent) setSavedProfile(profile);
      } catch (error) {
        if (!isCurrent) return;
        console.error("Dosha profile load error:", error);
        setProfileLoadError(
          error instanceof Error
            ? error.message
            : "Unable to load your Dosha profile. Please try again."
        );
      } finally {
        if (isCurrent) setIsLoadingProfile(false);
      }
    }

    void loadDoshaProfile();
    return () => {
      isCurrent = false;
    };
  }, [userId]);

  const allQuestionsAnswered = DOSHA_QUESTIONS.every(
    (question) => answers[question.id] !== undefined
  );
  const currentResult = allQuestionsAnswered
    ? calculateDoshaResult(answers)
    : null;

  function chooseAnswer(questionId: DoshaQuestionId, dosha: Dosha) {
    setAnswers((current) => ({
      ...current,
      [questionId]: dosha,
    }));
    setSaveError("");
  }

  async function handleSave() {
    if (!userId || !currentResult || isSaving) return;

    setSaveError("");
    setIsSaving(true);
    try {
      const profile = await saveDoshaResult(userId, currentResult);
      setSavedProfile(profile);
      markDoshaAssessmentCompleted(profile);
      navigate("/", { replace: true });
    } catch (error) {
      console.error("Dosha result save error:", error);
      setSaveError(
        error instanceof Error
          ? error.message
          : "Unable to save your Dosha result. Please try again."
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <>
      <style>{`
        .dosha-page {
          min-height: 100vh;
          padding-bottom: 102px;
          background: #edf4ef;
          color: #17352a;
        }
        .dosha-header {
          position: sticky;
          top: 0;
          z-index: 20;
          border-bottom: 1px solid #e0e9e2;
          background: rgba(237, 244, 239, .97);
          backdrop-filter: blur(10px);
        }
        .dosha-header-inner {
          display: grid;
          width: min(1180px, 100%);
          min-height: 80px;
          grid-template-columns: 1fr auto 1fr;
          align-items: center;
          gap: 16px;
          margin: 0 auto;
          padding: 12px 24px;
        }
        .dosha-back {
          display: inline-flex;
          width: fit-content;
          min-width: 46px;
          min-height: 46px;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 0 14px;
          border: 1px solid #e3ebe5;
          border-radius: 14px;
          background: white;
          box-shadow: 0 3px 10px rgba(20, 55, 34, .07);
          color: #17352a;
          font-size: 15px;
          font-weight: 700;
          cursor: pointer;
        }
        .dosha-back:hover {
          background: #f8fbf8;
        }
        .dosha-header-title {
          margin: 0;
          color: #17352a;
          font-size: clamp(20px, 2.5vw, 29px);
          font-weight: 800;
          text-align: center;
        }
        .dosha-content {
          width: min(1000px, 100%);
          margin: 0 auto;
          padding: 28px 24px 24px;
        }
        .dosha-intro {
          display: grid;
          grid-template-columns: 58px minmax(0, 1fr);
          align-items: center;
          gap: 0 16px;
          margin-bottom: 20px;
          padding: 22px 24px;
          border: 1px solid #dfe9e2;
          border-radius: 18px;
          background: linear-gradient(120deg, #fff, #f3f8f4);
          box-shadow: 0 5px 16px rgba(25, 61, 39, .045);
          text-align: left;
        }
        .dosha-intro-icon {
          display: grid;
          width: 54px;
          height: 54px;
          grid-row: 1 / span 3;
          place-items: center;
          margin: 0;
          border-radius: 15px;
          background: #fffbe4;
          color: #ed801d;
          font-size: 34px;
          line-height: 1;
        }
        .dosha-intro h2 {
          margin: 0;
          color: #17352a;
          font-size: clamp(21px, 2.5vw, 25px);
          font-weight: 800;
          letter-spacing: -.025em;
        }
        .dosha-intro p {
          max-width: 760px;
          margin: 5px 0 0;
          color: #5d7467;
          font-size: 14px;
          line-height: 1.5;
        }
        .dosha-disclaimer {
          max-width: 760px;
          margin: 7px 0 0 !important;
          color: #788c80 !important;
          font-size: 12px !important;
        }
        .dosha-saved,
        .dosha-error,
        .dosha-success {
          margin: 0 0 14px;
          padding: 13px 16px;
          border: 1px solid #e2eae4;
          border-radius: 14px;
          background: white;
          box-shadow: 0 3px 12px rgba(25, 61, 39, .06);
          font-size: 14px;
        }
        .dosha-saved {
          color: #28673f;
        }
        .dosha-error {
          color: #a52c2c;
        }
        .dosha-success {
          color: #176238;
        }
        .dosha-question {
          min-width: 0;
          margin: 0 0 12px;
          padding: 18px;
          border: 1px solid #e2eae4;
          border-radius: 16px;
          background: white;
          box-shadow: 0 4px 14px rgba(25, 61, 39, .04);
        }
        .dosha-question legend {
          margin-bottom: 13px;
          color: #1b3c2b;
          font-size: clamp(16px, 2vw, 19px);
          font-weight: 750;
        }
        .dosha-options {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 12px;
        }
        .dosha-option {
          display: flex;
          min-height: 112px;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 14px 12px;
          border: 1px solid #e6ece7;
          border-radius: 14px;
          background: white;
          box-shadow: 0 3px 12px rgba(25, 61, 39, .04);
          color: #50695b;
          font-size: 14px;
          line-height: 1.35;
          text-align: center;
          cursor: pointer;
          transition: border-color .15s ease, background .15s ease, transform .15s ease;
        }
        .dosha-option:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 18px rgba(25, 61, 39, .09);
        }
        .dosha-option[aria-pressed="true"] {
          border: 2px solid #3b8050;
          background: #f3faf4;
          color: #1f6335;
          box-shadow: 0 0 0 3px rgba(59, 128, 80, .1);
        }
        .dosha-option-icon {
          color: #536f5f;
        }
        .dosha-option[aria-pressed="true"] .dosha-option-icon {
          color: #1f6335;
        }
        .dosha-result {
          margin: 6px 0 18px;
          padding: 18px;
          border: 1px solid #cfe4d2;
          border-radius: 16px;
          background: linear-gradient(110deg, #e6f4e8, #f8fcf8);
          color: #1f6335;
          text-align: center;
        }
        .dosha-result-label {
          font-size: 13px;
          font-weight: 750;
          letter-spacing: .12em;
          text-transform: uppercase;
        }
        .dosha-result-value {
          display: block;
          margin-top: 6px;
          font-size: clamp(24px, 4vw, 34px);
          font-weight: 800;
        }
        .dosha-footer {
          position: fixed;
          right: 0;
          bottom: 0;
          left: 0;
          z-index: 15;
          padding: 10px 22px max(12px, env(safe-area-inset-bottom));
          border-top: 1px solid #e2eae4;
          background: rgba(255, 255, 255, .96);
          box-shadow: 0 -5px 18px rgba(25, 61, 39, .06);
        }
        .dosha-save {
          display: flex;
          width: min(900px, 100%);
          min-height: 50px;
          align-items: center;
          justify-content: center;
          gap: 10px;
          margin: 0 auto;
          border-radius: 14px;
          background: #176238;
          color: white;
          font-size: 15px;
          font-weight: 750;
          cursor: pointer;
          transition: background .15s ease, opacity .15s ease;
        }
        .dosha-save:hover:not(:disabled) {
          background: #0c4220;
        }
        .dosha-save:disabled {
          cursor: not-allowed;
          opacity: .48;
        }
        @media (max-width: 700px) {
          .dosha-header-inner {
            min-height: 76px;
            gap: 8px;
            padding: 10px 14px;
          }
          .dosha-back {
            min-width: 46px;
            min-height: 46px;
            padding: 0 11px;
            border-radius: 15px;
            font-size: 14px;
          }
          .dosha-header-title {
            font-size: 19px;
          }
          .dosha-header-spacer {
            min-width: 46px;
          }
          .dosha-content {
            padding: 20px 16px 18px;
          }
          .dosha-intro {
            grid-template-columns: 46px minmax(0, 1fr);
            gap: 0 12px;
            margin-bottom: 14px;
            padding: 16px;
            border-radius: 15px;
          }
          .dosha-intro-icon {
            width: 44px;
            height: 44px;
            border-radius: 12px;
            font-size: 28px;
          }
          .dosha-question {
            margin-bottom: 10px;
            padding: 15px;
            border-radius: 14px;
          }
          .dosha-question legend {
            margin-bottom: 11px;
          }
          .dosha-options {
            gap: 8px;
          }
          .dosha-option {
            min-height: 98px;
            gap: 7px;
            padding: 12px 6px;
            border-radius: 12px;
            font-size: 12px;
          }
          .dosha-footer {
            padding: 9px 16px max(11px, env(safe-area-inset-bottom));
          }
          .dosha-save {
            min-height: 48px;
            border-radius: 12px;
            font-size: 14px;
          }
        }
        @media (max-width: 370px) {
          .dosha-content {
            padding-right: 12px;
            padding-left: 12px;
          }
          .dosha-options {
            gap: 5px;
          }
          .dosha-option {
            min-height: 92px;
            padding: 10px 4px;
            font-size: 11px;
          }
        }
      `}</style>

      <div className="dosha-page">
        <header className="dosha-header">
          <div className="dosha-header-inner">
            <button
              className="dosha-back"
              type="button"
              onClick={() => navigate(backTo)}
            >
              <ArrowLeft size={20} aria-hidden="true" />
              Back
            </button>
            <h1 className="dosha-header-title">Dosha Assessment</h1>
            <span className="dosha-header-spacer" aria-hidden="true" />
          </div>
        </header>

        <main className="dosha-content">
          <section className="dosha-intro" aria-labelledby="dosha-intro-title">
            <div className="dosha-intro-icon" aria-hidden="true">
              ☯
            </div>
            <h2 id="dosha-intro-title">Discover Your Dosha</h2>
            <p>
              Answer these quick questions to learn more about your mind-body
              constitution.
            </p>
            <p className="dosha-disclaimer">
              This self-assessment is for general wellness information only and
              is not medical advice or a diagnosis.
            </p>
          </section>

          {isLoadingProfile && (
            <p className="dosha-saved" role="status">
              Loading your saved Dosha profile…
            </p>
          )}
          {savedProfile?.primary_dosha && (
            <p className="dosha-saved" role="status">
              Saved result: {formatDosha(savedProfile.primary_dosha)}
              {savedProfile.secondary_dosha
                ? ` + ${formatDosha(savedProfile.secondary_dosha)}`
                : ""}
            </p>
          )}
          {profileLoadError && (
            <p className="dosha-error" role="alert">
              {profileLoadError}
            </p>
          )}
          {DOSHA_QUESTIONS.map((question, index) => (
            <fieldset className="dosha-question" key={question.id}>
              <legend>
                {index + 1}. {question.title}
              </legend>
              <div className="dosha-options">
                {question.options.map((option) => (
                  <button
                    className="dosha-option"
                    type="button"
                    key={option.dosha}
                    aria-pressed={answers[question.id] === option.dosha}
                    onClick={() => chooseAnswer(question.id, option.dosha)}
                  >
                    <DoshaOptionIcon dosha={option.dosha} />
                    <span>{option.label}</span>
                  </button>
                ))}
              </div>
            </fieldset>
          ))}

          {currentResult && (
            <section className="dosha-result" aria-live="polite">
              <span className="dosha-result-label">Your Dosha profile</span>
              <strong className="dosha-result-value">
                {formatDosha(currentResult.primaryDosha)}
                {currentResult.secondaryDosha
                  ? ` + ${formatDosha(currentResult.secondaryDosha)}`
                  : ""}
              </strong>
            </section>
          )}
        </main>

        <footer className="dosha-footer">
          {saveError && (
            <p className="dosha-error" role="alert">
              {saveError}
            </p>
          )}
          <button
            className="dosha-save"
            type="button"
            disabled={!userId || !currentResult || isSaving}
            onClick={handleSave}
          >
            <CheckCircle2 size={21} aria-hidden="true" />
            {isSaving ? "Saving Dosha Profile…" : "Save Dosha Profile"}
          </button>
        </footer>
      </div>
    </>
  );
}

function getAssessmentReturnPath(state: unknown): string {
  if (
    typeof state !== "object" ||
    state === null ||
    !("from" in state) ||
    typeof state.from !== "string"
  ) {
    return "/profile";
  }

  const from = state.from;
  const pathname = from.split(/[?#]/, 1)[0];
  return from.startsWith("/") && !from.startsWith("//") && pathname !== "/dosha-assessment"
    ? from
    : "/profile";
}

function DoshaOptionIcon({ dosha }: { dosha: Dosha }) {
  if (dosha === "vata") return <Wind className="dosha-option-icon" size={28} aria-hidden="true" />;
  if (dosha === "pitta") return <Flame className="dosha-option-icon" size={28} aria-hidden="true" />;
  return <Droplet className="dosha-option-icon" size={28} aria-hidden="true" />;
}
