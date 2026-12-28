import { useRef, useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { LoaderCircle } from "lucide-react";
import PasswordRecoveryLayout from "../components/PasswordRecoveryLayout";
import { sendPasswordResetOTP } from "../services/authService";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function getPrefilledEmail(state: unknown) {
  if (
    typeof state === "object" &&
    state !== null &&
    "email" in state &&
    typeof state.email === "string"
  ) {
    return state.email;
  }
  return "";
}

export default function ForgotPasswordScreen() {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [email, setEmail] = useState(() => getPrefilledEmail(location.state));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setError(t("auth.recoveryEmailRequired"));
      return;
    }
    if (!EMAIL_PATTERN.test(cleanEmail)) {
      setError(t("auth.emailInvalid"));
      return;
    }

    submitting.current = true;
    try {
      setLoading(true);
      setError("");
      await sendPasswordResetOTP(cleanEmail);
      navigate(`/verify-reset-otp?email=${encodeURIComponent(cleanEmail)}`, {
        replace: true,
        state: { notice: t("auth.recoveryCodeSent") },
      });
    } catch (sendError) {
      setError(
        sendError instanceof Error &&
          sendError.message.toLowerCase().includes("valid email")
          ? t("auth.emailInvalid")
          : t("auth.recoverySendFailed")
      );
    } finally {
      setLoading(false);
      submitting.current = false;
    }
  }

  return (
    <PasswordRecoveryLayout
      title={t("auth.recoveryTitle")}
      description={t("auth.recoveryDescription")}
    >
      <form onSubmit={(event) => void handleSubmit(event)} noValidate>
        <label className="password-recovery-label" htmlFor="recovery-email">
          {t("auth.emailAddress")}
        </label>
        <input
          id="recovery-email"
          className="password-recovery-input"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setError("");
          }}
          placeholder={t("auth.emailPlaceholder")}
          disabled={loading}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "recovery-email-error" : undefined}
        />
        {error && (
          <p
            className="password-recovery-message is-error"
            id="recovery-email-error"
            role="alert"
          >
            {error}
          </p>
        )}
        <button
          className="password-recovery-action"
          type="submit"
          disabled={loading}
        >
          {loading && <LoaderCircle size={18} className="abp-loading-icon" />}
          {loading ? t("auth.sending") : t("auth.sendRecoveryCode")}
        </button>
      </form>
    </PasswordRecoveryLayout>
  );
}
