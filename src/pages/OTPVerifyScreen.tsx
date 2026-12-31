import { useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { LoaderCircle } from "lucide-react";
import PasswordRecoveryLayout from "../components/PasswordRecoveryLayout";
import { useAuth } from "../context/AuthContext";
import { verifyPasswordResetOTP } from "../services/authService";

function getNotice(state: unknown) {
  if (
    typeof state === "object" &&
    state !== null &&
    "notice" in state &&
    typeof state.notice === "string"
  ) {
    return state.notice;
  }
  return "";
}

export default function OTPVerifyScreen() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { markPasswordRecovery } = useAuth();
  const email = searchParams.get("email")?.trim().toLowerCase() ?? "";
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(() => getNotice(location.state));
  const submitting = useRef(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    if (!email) {
      setError(t("auth.recoveryEmailMissing"));
      return;
    }
    if (!/^\d{8}$/.test(otp)) {
      setError(t("auth.recoveryOtpInvalid"));
      return;
    }

    submitting.current = true;
    try {
      setLoading(true);
      setError("");
      setNotice("");
      await verifyPasswordResetOTP(email, otp);
      markPasswordRecovery();
      navigate("/reset-password", { replace: true });
    } catch {
      setError(t("auth.recoveryOtpInvalid"));
    } finally {
      setLoading(false);
      submitting.current = false;
    }
  }

  return (
    <PasswordRecoveryLayout
      title={t("auth.recoveryOtpTitle")}
      description={t("auth.recoveryOtpDescription", { email })}
    >
      {notice && (
        <p className="password-recovery-message is-success" role="status">
          {notice}
        </p>
      )}
      <form onSubmit={(event) => void handleSubmit(event)} noValidate>
        <label className="password-recovery-label" htmlFor="recovery-otp">
          {t("auth.recoveryOtpLabel")}
        </label>
        <input
          id="recovery-otp"
          className="password-recovery-input is-otp"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={8}
          value={otp}
          onChange={(event) => {
            setOtp(event.target.value.replace(/\D/g, "").slice(0, 8));
            setError("");
          }}
          placeholder="••••••••"
          disabled={loading}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "recovery-otp-error" : undefined}
          aria-label={t("auth.recoveryOtpLabel")}
        />
        {error && (
          <p
            className="password-recovery-message is-error"
            id="recovery-otp-error"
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
          {loading ? t("auth.recoveryVerifying") : t("auth.recoveryVerifyButton")}
        </button>
        <Link
          className="password-recovery-back"
          to="/forgot-password"
          state={{ email }}
        >
          {t("auth.recoveryRequestNewCode")}
        </Link>
      </form>
    </PasswordRecoveryLayout>
  );
}
