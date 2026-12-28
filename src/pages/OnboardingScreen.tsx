import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  LoaderCircle,
  ShieldCheck,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import PrivacyPolicyModal from "../components/PrivacyPolicyModal";
import { useAuth } from "../context/AuthContext";
import {
  getUserProfile,
  updateUserProfile,
} from "../services/homeService";
import {
  calculateDoshaResult,
  DOSHA_QUESTIONS,
  saveDoshaResult,
  type Dosha,
  type DoshaAnswers,
  type DoshaQuestionId,
} from "../services/doshaAssessment";
import type { UserProfile } from "../types/home";

const WELLNESS_GOALS = [
  { id: "sleep", translationKey: "goalSleep" },
  { id: "energy", translationKey: "goalEnergy" },
  { id: "stress", translationKey: "goalStress" },
  { id: "nutrition", translationKey: "goalNutrition" },
  { id: "fitness", translationKey: "goalFitness" },
  { id: "healthyHabits", translationKey: "goalHealthyHabits" },
] as const;

function getBirthMonth(dateOfBirth: unknown) {
  if (typeof dateOfBirth !== "string") return "";
  const dateParts = dateOfBirth.slice(0, 10).match(/^\d{4}-(\d{2})-\d{2}$/);
  const month = Number(dateParts?.[1]);
  return month >= 1 && month <= 12 ? String(month) : "";
}

function withBirthMonth(dateOfBirth: unknown, birthMonth: string) {
  if (typeof dateOfBirth !== "string") return null;
  const dateParts = dateOfBirth.slice(0, 10).match(
    /^(\d{4})-(\d{2})-(\d{2})$/
  );
  if (!dateParts) return null;

  const [, yearText, , dayText] = dateParts;
  const year = Number(yearText);
  const month = Number(birthMonth);
  const day = Number(dayText);
  if (!Number.isInteger(month) || month < 1 || month > 12) return null;

  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(0, 0, 0, 0);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return `${yearText}-${String(month).padStart(2, "0")}-${dayText}`;
}

function getMetadataString(value: unknown) {
  return typeof value === "string" ? value : "";
}

export default function OnboardingScreen() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const { user, markDoshaAssessmentCompleted } = useAuth();
  const userId = user?.id;

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileLoadFailed, setProfileLoadFailed] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [step, setStep] = useState(0);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);
  const [patientName, setPatientName] = useState(() =>
    getMetadataString(user?.user_metadata?.full_name)
  );
  const [birthMonth, setBirthMonth] = useState("");
  const [goals, setGoals] = useState<string[]>([]);
  const [answers, setAnswers] = useState<DoshaAnswers>({});
  const [validationError, setValidationError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const savingRef = useRef(false);
  const redirectTimeoutRef = useRef<number | null>(null);
  const profileName = profile?.full_name?.trim() ?? "";
  const metadataDateOfBirth = getMetadataString(
    user?.user_metadata?.date_of_birth
  );

  useEffect(() => {
    let isCurrent = true;

    async function loadProfile() {
      if (!userId) {
        setProfileLoadFailed(true);
        setProfileLoading(false);
        return;
      }

      setProfileLoading(true);
      setProfileLoadFailed(false);
      try {
        const loadedProfile = await getUserProfile(userId);
        if (!isCurrent) return;
        setProfile(loadedProfile);
        setPatientName((current) =>
          current.trim()
            ? current
            : loadedProfile?.full_name?.trim() ??
              getMetadataString(user?.user_metadata?.full_name)
        );
        setBirthMonth(
          getBirthMonth(loadedProfile?.date_of_birth) ||
            getBirthMonth(metadataDateOfBirth)
        );
      } catch (error) {
        if (!isCurrent) return;
        console.error("Onboarding profile load error:", error);
        setProfileLoadFailed(true);
      } finally {
        if (isCurrent) setProfileLoading(false);
      }
    }

    void loadProfile();
    return () => {
      isCurrent = false;
    };
  }, [metadataDateOfBirth, retryCount, user?.user_metadata?.full_name, userId]);

  useEffect(() => {
    return () => {
      if (redirectTimeoutRef.current !== null) {
        window.clearTimeout(redirectTimeoutRef.current);
      }
    };
  }, []);

  const allQuestionsAnswered = DOSHA_QUESTIONS.every(
    (question) => answers[question.id] !== undefined
  );
  const result = allQuestionsAnswered
    ? calculateDoshaResult(answers)
    : null;

  function handleContinue() {
    setValidationError("");
    if (step === 0 && !privacyAccepted) {
      setValidationError(t("onboarding.consentRequired"));
      return;
    }
    if (step === 1 && !patientName.trim()) {
      setValidationError(t("onboarding.nameRequired"));
      return;
    }
    if (step === 2) {
      const month = Number(birthMonth);
      if (!Number.isInteger(month) || month < 1 || month > 12) {
        setValidationError(t("onboarding.birthMonthRequired"));
        return;
      }
    }
    if (step === 3 && goals.length === 0) {
      setValidationError(t("onboarding.goalsRequired"));
      return;
    }
    setStep((current) => Math.min(current + 1, 4));
  }

  function handleBack() {
    setValidationError("");
    setStep((current) => Math.max(current - 1, 0));
  }

  function toggleGoal(goalId: string) {
    setGoals((current) => {
      if (current.includes(goalId)) {
        setValidationError("");
        return current.filter((goal) => goal !== goalId);
      }
      if (current.length >= 3) {
        setValidationError(t("onboarding.goalsMaximum"));
        return current;
      }
      setValidationError("");
      return [...current, goalId];
    });
  }

  function chooseAnswer(questionId: DoshaQuestionId, dosha: Dosha) {
    setAnswers((current) => ({ ...current, [questionId]: dosha }));
    setValidationError("");
    setSaveError("");
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current) return;
    if (!userId || !result) {
      setValidationError(t("onboarding.doshaRequired"));
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setSaveError("");
    setValidationError("");
    try {
      let updatedProfile = profile;
      const updates: {
        full_name?: string;
        date_of_birth?: string;
      } = {};
      if (patientName.trim() !== profileName) {
        updates.full_name = patientName.trim();
      }

      const existingDateOfBirth =
        profile?.date_of_birth || metadataDateOfBirth;
      const updatedDateOfBirth = withBirthMonth(
        existingDateOfBirth,
        birthMonth
      );
      if (
        updatedDateOfBirth &&
        updatedDateOfBirth !== profile?.date_of_birth
      ) {
        updates.date_of_birth = updatedDateOfBirth;
      }

      if (Object.keys(updates).length > 0) {
        updatedProfile = await updateUserProfile(userId, updates);
      }

      const savedProfile = await saveDoshaResult(userId, result);
      setProfile(updatedProfile);
      markDoshaAssessmentCompleted(savedProfile);
      setSaveSuccess(true);
      redirectTimeoutRef.current = window.setTimeout(() => {
        navigate("/", { replace: true });
      }, 900);
    } catch (error) {
      console.error("Onboarding save error:", error);
      setSaveError(t("onboarding.saveFailed"));
    } finally {
      setSaving(false);
      savingRef.current = false;
    }
  }

  if (profileLoading) {
    return (
      <main className="onboarding-page" role="status">
        <p>{t("onboarding.loadingProfile")}</p>
        <style>{onboardingStyles}</style>
      </main>
    );
  }

  if (profileLoadFailed) {
    return (
      <main className="onboarding-page">
        <section className="onboarding-card onboarding-error-card">
          <p className="onboarding-error" role="alert">
            {t("onboarding.profileLoadFailed")}
          </p>
          <button
            className="onboarding-primary"
            type="button"
            onClick={() => setRetryCount((current) => current + 1)}
          >
            {t("onboarding.retry")}
          </button>
        </section>
        <style>{onboardingStyles}</style>
      </main>
    );
  }

  return (
    <main className="onboarding-page">
      <style>{onboardingStyles}</style>
      <section className="onboarding-card" aria-labelledby="onboarding-title">
        <header className="onboarding-header">
          <div className="onboarding-shield" aria-hidden="true">
            <ShieldCheck size={23} />
          </div>
          <p className="onboarding-step-count">
            {t("onboarding.stepOf", { step: step + 1 })}
          </p>
          <div
            className="onboarding-progress"
            role="progressbar"
            aria-valuemin={1}
            aria-valuemax={5}
            aria-valuenow={step + 1}
            aria-label={t("onboarding.stepOf", { step: step + 1 })}
          >
            <span style={{ width: `${((step + 1) / 5) * 100}%` }} />
          </div>
          <h1 id="onboarding-title">
            {step === 0
              ? t("onboarding.welcomeTitle")
              : step === 1
                ? t("onboarding.nameTitle")
                : step === 2
                  ? t("onboarding.birthMonthTitle")
                  : step === 3
                    ? t("onboarding.wellnessGoalsTitle")
                    : t("onboarding.doshaTitle")}
          </h1>
          <p className="onboarding-description">
            {step === 0
              ? t("onboarding.welcomeDescription")
              : step === 1
                ? t("onboarding.nameDescription")
                : step === 2
                  ? t("onboarding.birthMonthDescription")
                  : step === 3
                    ? t("onboarding.wellnessGoalsDescription")
                    : t("onboarding.doshaDescription")}
          </p>
        </header>

        {step === 0 && (
          <div className="onboarding-step-content">
            <div className="onboarding-welcome-mark" aria-hidden="true">
              <CheckCircle2 size={30} />
            </div>
            <div className="onboarding-privacy-control">
              <input
                id="onboarding-privacy-consent"
                type="checkbox"
                checked={privacyAccepted}
                onChange={(event) => {
                  setPrivacyAccepted(event.target.checked);
                  setValidationError("");
                }}
              />
              <label htmlFor="onboarding-privacy-consent">
                {t("onboarding.privacyConsent")}
              </label>
            </div>
            <button
              className="onboarding-policy-link"
              type="button"
              onClick={() => setPrivacyModalOpen(true)}
            >
              {t("onboarding.privacyLink")}
            </button>
            <p className="onboarding-note">{t("onboarding.consentNotPersisted")}</p>
          </div>
        )}

        {step === 1 && (
          <div className="onboarding-step-content">
            <label className="onboarding-label" htmlFor="onboarding-patient-name">
              {t("onboarding.patientName")}
            </label>
            <input
              id="onboarding-patient-name"
              className="onboarding-input"
              type="text"
              autoComplete="name"
              maxLength={120}
              value={patientName}
              onChange={(event) => {
                setPatientName(event.target.value);
                setValidationError("");
              }}
              placeholder={t("onboarding.patientNamePlaceholder")}
            />
          </div>
        )}

        {step === 2 && (
          <div className="onboarding-step-content">
            <label className="onboarding-label" htmlFor="onboarding-birth-month">
              {t("onboarding.birthMonth")}
            </label>
            <select
              id="onboarding-birth-month"
              className="onboarding-input"
              value={birthMonth}
              onChange={(event) => {
                setBirthMonth(event.target.value);
                setValidationError("");
              }}
            >
              <option value="">{t("onboarding.birthMonthPlaceholder")}</option>
              {Array.from({ length: 12 }, (_, index) => {
                const month = index + 1;
                const monthName = new Intl.DateTimeFormat(
                  i18n.resolvedLanguage || "en",
                  { month: "long" }
                ).format(new Date(2024, index, 1));
                return (
                  <option key={month} value={String(month)}>
                    {monthName}
                  </option>
                );
              })}
            </select>
            <p className="onboarding-note">
              {t("onboarding.birthMonthNotPersisted")}
            </p>
          </div>
        )}

        {step === 3 && (
          <div className="onboarding-step-content">
            <div className="onboarding-goal-list">
              {WELLNESS_GOALS.map((goal) => {
                const selected = goals.includes(goal.id);
                const maximumReached = goals.length >= 3 && !selected;
                return (
                  <button
                    className={`onboarding-goal${selected ? " is-selected" : ""}`}
                    type="button"
                    key={goal.id}
                    aria-pressed={selected}
                    disabled={maximumReached}
                    onClick={() => toggleGoal(goal.id)}
                  >
                    <span>{t(`onboarding.${goal.translationKey}`)}</span>
                    <span className="onboarding-goal-check" aria-hidden="true">
                      {selected && <Check size={17} />}
                    </span>
                  </button>
                );
              })}
            </div>
            {goals.length === 3 && (
              <p className="onboarding-error" role="status">
                {t("onboarding.goalsMaximum")}
              </p>
            )}
            <p className="onboarding-note">
              {t("onboarding.goalsNotPersisted")}
            </p>
          </div>
        )}

        {step === 4 && (
          <form className="onboarding-step-content" onSubmit={(event) => void handleSave(event)}>
            <div className="onboarding-question-list">
              {DOSHA_QUESTIONS.map((question, index) => (
                <fieldset className="onboarding-question" key={question.id}>
                  <legend>
                    {index + 1}. {t(`onboarding.${question.id}`)}
                  </legend>
                  <div className="onboarding-answer-list">
                    {question.options.map((option) => {
                      const labelKey = `${question.id}${option.dosha[0].toUpperCase()}${option.dosha.slice(1)}`;
                      return (
                        <button
                          className={`onboarding-answer${answers[question.id] === option.dosha ? " is-selected" : ""}`}
                          type="button"
                          key={option.dosha}
                          aria-pressed={answers[question.id] === option.dosha}
                          onClick={() => chooseAnswer(question.id, option.dosha)}
                        >
                          <span>{t(`onboarding.${option.dosha}`)}</span>
                          <small>{t(`onboarding.${labelKey}`)}</small>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              ))}
            </div>
            {result && (
              <div className="onboarding-result" role="status">
                <strong>
                  {t("onboarding.primaryDosha")}:{" "}
                  {t(`onboarding.${result.primaryDosha}`)}
                </strong>
                {result.secondaryDosha && (
                  <span>
                    {t("onboarding.secondaryDosha")}:{" "}
                    {t(`onboarding.${result.secondaryDosha}`)}
                  </span>
                )}
              </div>
            )}
            <p className="onboarding-note">
              {t("onboarding.skipUnavailable")}
            </p>
            {validationError && (
              <p className="onboarding-error" role="alert">{validationError}</p>
            )}
            {saveError && (
              <p className="onboarding-error" role="alert">{saveError}</p>
            )}
            {saveSuccess && (
              <p className="onboarding-success" role="status">
                {t("onboarding.saved")}
              </p>
            )}
            <button
              className="onboarding-primary"
              type="submit"
              disabled={saving || saveSuccess}
            >
              {saving && <LoaderCircle size={18} className="onboarding-spinner" />}
              {saving ? t("onboarding.saving") : t("onboarding.saveOnboarding")}
              {!saving && <CheckCircle2 size={19} aria-hidden="true" />}
            </button>
          </form>
        )}

        {step < 4 && (
          <>
            {validationError && (
              <p className="onboarding-error" role="alert">{validationError}</p>
            )}
            <div className="onboarding-actions">
              {step > 0 && (
                <button
                  className="onboarding-secondary"
                  type="button"
                  onClick={handleBack}
                >
                  <ArrowLeft size={18} aria-hidden="true" />
                  {t("onboarding.back")}
                </button>
              )}
              <button
                className="onboarding-primary"
                type="button"
                onClick={handleContinue}
              >
                {t("onboarding.continue")}
                <ArrowRight size={18} aria-hidden="true" />
              </button>
            </div>
          </>
        )}
      </section>
      {privacyModalOpen && (
        <PrivacyPolicyModal onClose={() => setPrivacyModalOpen(false)} />
      )}
    </main>
  );
}

const onboardingStyles = `
  .onboarding-page,
  .onboarding-page * {
    box-sizing: border-box;
  }
  .onboarding-page {
    min-height: 100vh;
    display: grid;
    place-items: center;
    padding: 32px 18px;
    background:
      radial-gradient(circle at 95% 5%, rgb(204 231 211 / 55%) 0 150px, transparent 151px),
      linear-gradient(145deg, #eaf8ee 0%, #fbfdf9 55%, #eff9ef 100%);
    color: #173d29;
    font-family: Inter, Arial, sans-serif;
  }
  .onboarding-card {
    width: min(100%, 760px);
    padding: clamp(24px, 5vw, 46px);
    border: 1px solid #e1ebe4;
    border-radius: 26px;
    background: rgb(255 255 255 / 96%);
    box-shadow: 0 12px 40px rgb(34 75 48 / 9%);
  }
  .onboarding-header {
    margin-bottom: 26px;
    text-align: center;
  }
  .onboarding-shield {
    width: 54px;
    height: 54px;
    display: grid;
    place-items: center;
    margin: 0 auto 12px;
    border-radius: 17px;
    background: #e8f6eb;
    color: #168044;
  }
  .onboarding-step-count {
    margin: 0 0 8px;
    color: #648070;
    font-size: 12px;
    font-weight: 750;
    letter-spacing: .04em;
  }
  .onboarding-progress {
    height: 6px;
    overflow: hidden;
    margin: 0 auto 22px;
    border-radius: 99px;
    background: #e9f0eb;
  }
  .onboarding-progress span {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: #168044;
    transition: width 180ms ease;
  }
  .onboarding-header h1 {
    margin: 0;
    color: #102f20;
    font-size: clamp(25px, 4vw, 33px);
    line-height: 1.2;
  }
  .onboarding-description {
    max-width: 520px;
    margin: 10px auto 0;
    color: #587263;
    font-size: 14px;
    line-height: 1.55;
  }
  .onboarding-step-content {
    margin: 0;
  }
  .onboarding-welcome-mark {
    width: 66px;
    height: 66px;
    display: grid;
    place-items: center;
    margin: 0 auto 24px;
    border-radius: 50%;
    background: #eaf8ee;
    color: #168044;
  }
  .onboarding-privacy-control {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    padding: 17px;
    border: 1px solid #e1ebe4;
    border-radius: 14px;
    background: #fbfdfb;
  }
  .onboarding-privacy-control input {
    width: 19px;
    height: 19px;
    flex: 0 0 19px;
    margin: 1px 0 0;
    accent-color: #168044;
    cursor: pointer;
  }
  .onboarding-privacy-control label {
    color: #294d37;
    font-size: 14px;
    font-weight: 650;
    line-height: 1.5;
    cursor: pointer;
  }
  .onboarding-policy-link {
    display: inline-block;
    margin: 15px 0 0 49px;
    padding: 0;
    border: 0;
    background: none;
    color: #168044;
    font: inherit;
    font-size: 14px;
    font-weight: 750;
    text-decoration: underline;
    cursor: pointer;
  }
  .onboarding-label {
    display: block;
    margin: 0 0 8px;
    color: #244b34;
    font-size: 14px;
    font-weight: 750;
  }
  .onboarding-input {
    width: 100%;
    min-height: 54px;
    padding: 13px 15px;
    border: 1px solid #d5e3d9;
    border-radius: 13px;
    outline: none;
    background: #fff;
    color: #173d29;
    font: inherit;
  }
  .onboarding-input:focus {
    border-color: #168044;
    box-shadow: 0 0 0 3px rgb(22 128 68 / 10%);
  }
  .onboarding-note {
    margin: 14px 0 0;
    padding: 12px 14px;
    border-radius: 11px;
    background: #f4f7f4;
    color: #607466;
    font-size: 12px;
    line-height: 1.55;
  }
  .onboarding-goal-list {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .onboarding-goal {
    min-height: 62px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 14px;
    border: 1px solid #e1ebe4;
    border-radius: 13px;
    background: #fff;
    color: #294d37;
    font: inherit;
    font-size: 13px;
    font-weight: 650;
    text-align: left;
    cursor: pointer;
  }
  .onboarding-goal.is-selected {
    border-color: #168044;
    background: #f2faf4;
  }
  .onboarding-goal:disabled {
    opacity: .52;
    cursor: not-allowed;
  }
  .onboarding-goal-check {
    width: 22px;
    height: 22px;
    flex: 0 0 22px;
    display: grid;
    place-items: center;
    border: 1px solid #cbd9cf;
    border-radius: 7px;
    color: #168044;
  }
  .onboarding-goal.is-selected .onboarding-goal-check {
    border-color: #168044;
  }
  .onboarding-question-list {
    display: grid;
    gap: 15px;
  }
  .onboarding-question {
    min-width: 0;
    margin: 0;
    padding: 16px;
    border: 1px solid #e1ebe4;
    border-radius: 15px;
    background: #fbfdfb;
  }
  .onboarding-question legend {
    padding: 0 7px;
    color: #244b34;
    font-size: 14px;
    font-weight: 800;
  }
  .onboarding-answer-list {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  .onboarding-answer {
    min-height: 74px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 5px;
    padding: 9px;
    border: 1px solid #e1ebe4;
    border-radius: 11px;
    background: #fff;
    color: #294d37;
    font: inherit;
    cursor: pointer;
  }
  .onboarding-answer span {
    font-size: 13px;
    font-weight: 800;
  }
  .onboarding-answer small {
    color: #65796c;
    font-size: 11px;
    text-align: center;
  }
  .onboarding-answer.is-selected {
    border-color: #168044;
    background: #f0f9f2;
    box-shadow: 0 0 0 2px rgb(22 128 68 / 8%);
  }
  .onboarding-result {
    display: grid;
    gap: 5px;
    margin-top: 16px;
    padding: 15px;
    border-radius: 12px;
    background: #eaf8ee;
    color: #17652a;
    font-size: 14px;
  }
  .onboarding-error,
  .onboarding-success {
    margin: 14px 0 0;
    padding: 12px 14px;
    border-radius: 11px;
    font-size: 13px;
    line-height: 1.5;
  }
  .onboarding-error {
    background: #fff0f0;
    color: #a82020;
  }
  .onboarding-success {
    background: #eaf8ee;
    color: #17652a;
  }
  .onboarding-actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    margin-top: 26px;
  }
  .onboarding-primary,
  .onboarding-secondary {
    min-height: 50px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    padding: 0 19px;
    border-radius: 12px;
    font: inherit;
    font-size: 14px;
    font-weight: 800;
    cursor: pointer;
  }
  .onboarding-primary {
    border: 0;
    background: linear-gradient(100deg, #126b38, #168044);
    color: white;
  }
  .onboarding-step-content > .onboarding-primary {
    width: 100%;
    margin-top: 16px;
  }
  .onboarding-primary:disabled {
    opacity: .6;
    cursor: not-allowed;
  }
  .onboarding-secondary {
    border: 1px solid #d9e5dc;
    background: white;
    color: #355a42;
  }
  .onboarding-spinner {
    animation: onboarding-spin .8s linear infinite;
  }
  @keyframes onboarding-spin {
    to { transform: rotate(360deg); }
  }
  @media (max-width: 600px) {
    .onboarding-card {
      padding: 24px 18px;
      border-radius: 20px;
    }
    .onboarding-goal-list {
      grid-template-columns: 1fr;
    }
    .onboarding-question {
      padding: 13px 10px;
    }
    .onboarding-answer-list {
      gap: 5px;
    }
    .onboarding-answer {
      min-height: 70px;
      padding: 7px 4px;
    }
    .onboarding-answer span {
      font-size: 12px;
    }
    .onboarding-answer small {
      font-size: 10px;
    }
    .onboarding-actions {
      justify-content: stretch;
    }
    .onboarding-actions button {
      flex: 1;
      padding: 0 12px;
    }
  }
`;
