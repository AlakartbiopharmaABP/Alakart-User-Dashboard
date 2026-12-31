import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import PasswordRecoveryLayout from "../components/PasswordRecoveryLayout";
import { useAuth } from "../context/AuthContext";
import { updatePassword } from "../services/authService";

export default function ResetPasswordScreen() {
  const { isAuthenticated, isLoading, isPasswordRecovery, signOut } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [passwordUpdated, setPasswordUpdated] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const submitting = useRef(false);
  const redirectTimerRef = useRef<number | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);
  async function finishRecovery() {
    if (submitting.current) return;
    submitting.current = true;
    setLoading(true);
    try {
      await signOut();
      navigate("/login", { replace: true });
    } catch (signOutError) {
      console.error("Unable to end the password recovery session:", signOutError);
      setError(t("auth.recoveryFinishFailed"));
    } finally {
      setLoading(false);
      submitting.current = false;
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || passwordUpdated) return;
    if (!password) {
      setError(t("auth.passwordRequired"));
      return;
    }
    if (password.length < 6) {
      setError(t("auth.passwordLength"));
      return;
    }
    if (!confirmPassword) {
      setError(t("auth.confirmPasswordRequired"));
      return;
    }
    if (password !== confirmPassword) {
      setError(t("auth.passwordMismatch"));
      return;
    }

    submitting.current = true;
    let updated = false;
    try {
      setLoading(true);
      setError("");
      await updatePassword(password);
      updated = true;
      setPasswordUpdated(true);
      setSuccess(t("auth.passwordUpdated"));
      await new Promise<void>((resolve) => {
        redirectTimerRef.current = window.setTimeout(() => {
          redirectTimerRef.current = null;
          resolve();
        }, 800);
      });
      if (!isMountedRef.current) return;
      await signOut();
      if (!isMountedRef.current) return;
      navigate("/login", { replace: true });
    } catch (updateError) {
      if (updated) {
        setError(t("auth.recoveryFinishFailed"));
      } else {
        console.error("Password update failed:", updateError);
        setError(t("auth.passwordUpdateFailed"));
      }
    } finally {
      setLoading(false);
      submitting.current = false;
    }
  }

  if (isLoading) {
    return (
      <PasswordRecoveryLayout
        title={t("auth.newPasswordTitle")}
        description={t("auth.recoveryCheckingSession")}
      >
        <p role="status">{t("auth.recoveryCheckingSession")}</p>
      </PasswordRecoveryLayout>
    );
  }

  if ((!isAuthenticated || !isPasswordRecovery) && !passwordUpdated) {
    return (
      <PasswordRecoveryLayout
        title={t("auth.newPasswordTitle")}
        description={t("auth.recoverySessionInvalid")}
      >
        <p className="password-recovery-message is-error" role="alert">
          {t("auth.recoverySessionInvalid")}
        </p>
      </PasswordRecoveryLayout>
    );
  }

  return (
    <PasswordRecoveryLayout
      title={t("auth.newPasswordTitle")}
      description={t("auth.newPasswordDescription")}
    >
      <form onSubmit={(event) => void handleSubmit(event)} noValidate>
        <label className="password-recovery-label" htmlFor="recovery-password">
          {t("auth.newPassword")}
        </label>
        <div className="password-recovery-input-wrap">
          <input
            id="recovery-password"
            className="password-recovery-input"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setError("");
            }}
            placeholder={t("auth.newPassword")}
            disabled={loading || passwordUpdated}
          />
          <button
            className="password-recovery-visibility"
            type="button"
            onClick={() => setShowPassword((visible) => !visible)}
            aria-label={showPassword ? t("auth.hidePassword") : t("auth.showPassword")}
            disabled={loading || passwordUpdated}
          >
            {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
          </button>
        </div>

        <label className="password-recovery-label" htmlFor="confirm-recovery-password">
          {t("auth.confirmNewPassword")}
        </label>
        <div className="password-recovery-input-wrap">
          <input
            id="confirm-recovery-password"
            className="password-recovery-input"
            type={showConfirmPassword ? "text" : "password"}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(event) => {
              setConfirmPassword(event.target.value);
              setError("");
            }}
            placeholder={t("auth.confirmNewPassword")}
            disabled={loading || passwordUpdated}
          />
          <button
            className="password-recovery-visibility"
            type="button"
            onClick={() => setShowConfirmPassword((visible) => !visible)}
            aria-label={showConfirmPassword ? t("auth.hidePassword") : t("auth.showPassword")}
            disabled={loading || passwordUpdated}
          >
            {showConfirmPassword ? <EyeOff size={19} /> : <Eye size={19} />}
          </button>
        </div>

        {error && (
          <p className="password-recovery-message is-error" role="alert">
            {error}
          </p>
        )}
        {success && (
          <p className="password-recovery-message is-success" role="status">
            {success}
          </p>
        )}
        {passwordUpdated ? (
          <button
            className="password-recovery-action"
            type="button"
            onClick={() => void finishRecovery()}
            disabled={loading}
          >
            {t("auth.backToLogin")}
          </button>
        ) : (
          <button
            className="password-recovery-action"
            type="submit"
            disabled={loading}
          >
            {loading && <LoaderCircle size={18} className="abp-loading-icon" />}
            {loading ? t("auth.passwordUpdating") : t("auth.updatePassword")}
          </button>
        )}
      </form>
    </PasswordRecoveryLayout>
  );
}
