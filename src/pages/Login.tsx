import { useRef, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  Mail,
  UserRound,
} from "lucide-react";
import { LazyMotion, domAnimation, m, useReducedMotion } from "motion/react";
import {
  loginWithEmail,
  sendLoginOtp,
  verifyLoginOtp,
} from "../services/authService";
import userLoginBg from "../assets/user-login-bg.jpg";
import brandLogo from "../assets/abap-logo-transparent.png";
import LanguagePicker from "../components/LanguagePicker";
import { preloadHeroImage } from "../lib/preloadHeroImage";

export default function Login() {
  preloadHeroImage(userLoginBg);
  const navigate = useNavigate();
  const { t } = useTranslation();
  const shouldReduceMotion = useReducedMotion();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [loginMethod, setLoginMethod] = useState<"password" | "code">("password");
  const [codeSent, setCodeSent] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const loginInProgress = useRef(false);
  const emailIsValid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());

  async function handleLogin() {
    if (loginInProgress.current) return;
    if (!email.trim()) {
      setLoginError(t("auth.emailRequired"));
      return;
    }
    if (!emailIsValid) {
      setLoginError(t("auth.emailInvalid"));
      return;
    }
    if (!password) {
      setLoginError(t("auth.passwordRequired"));
      return;
    }

    loginInProgress.current = true;
    try {
      setLoginLoading(true);
      setLoginError("");
      setSuccessMessage("");

      await loginWithEmail(email.trim(), password);

      navigate("/", { replace: true });
    } catch (err) {
      setLoginError(
        err instanceof Error
          ? err.message.includes("separate email")
            ? err.message
            : err.message.toLowerCase().includes("email not confirmed") ||
                err.message.toLowerCase().includes("verify your email")
            ? t("auth.emailNotConfirmed")
            : err.message.toLowerCase().includes("invalid login credentials")
              ? t("auth.credentialsInvalid")
              : err.message.toLowerCase().includes("valid email")
                ? t("auth.emailInvalid")
                : err.message.toLowerCase().includes("password")
                  ? t("auth.passwordRequired")
                  : t("auth.unableLogin")
          : t("auth.unableLogin")
      );
    } finally {
      setLoginLoading(false);
      loginInProgress.current = false;
    }
  }

  async function handleSendCode() {
    if (loginInProgress.current) return;
    if (!email.trim()) {
      setLoginError(t("auth.emailRequired"));
      return;
    }
    if (!emailIsValid) {
      setLoginError(t("auth.emailInvalid"));
      return;
    }

    loginInProgress.current = true;
    try {
      setLoginLoading(true);
      setLoginError("");
      setSuccessMessage("");
      await sendLoginOtp(email);
      setCodeSent(true);
      setOtp("");
      setSuccessMessage(t("auth.codeSent"));
    } catch (err) {
      setLoginError(
        err instanceof Error &&
          err.message.toLowerCase().includes("valid email")
          ? t("auth.emailInvalid")
          : t("auth.codeSendFailed")
      );
    } finally {
      setLoginLoading(false);
      loginInProgress.current = false;
    }
  }

  async function handleVerifyCode() {
    if (loginInProgress.current) return;
    if (!otp) {
      setLoginError(t("auth.codeRequired"));
      return;
    }
    if (!/^\d{8}$/.test(otp)) {
      setLoginError(t("auth.codeRequired"));
      return;
    }

    loginInProgress.current = true;
    try {
      setLoginLoading(true);
      setLoginError("");
      setSuccessMessage("");
      await verifyLoginOtp(email, otp);
      navigate("/", { replace: true });
    } catch (err) {
      setLoginError(
        err instanceof Error && err.message.includes("separate email")
          ? err.message
          : t("auth.codeInvalid")
      );
    } finally {
      setLoginLoading(false);
      loginInProgress.current = false;
    }
  }

  return (
    <LazyMotion features={domAnimation}>
      <div className="flex min-h-screen w-full items-center justify-center bg-[#E8F3FB]">
        <style>{`
          .abp-user-stage {
            background: linear-gradient(160deg, #EFF8F3 0%, #E8F3FB 55%, #DCFCE7 100%);
          }
          @media (min-width: 1024px) {
            .abp-user-stage {
              background-image: url(${userLoginBg});
              background-size: 100% 100%;
              background-position: center;
              background-repeat: no-repeat;
            }
          }
        `}</style>
        <div className="abp-user-stage relative flex min-h-screen w-full max-w-[1536px] items-center justify-center overflow-x-hidden px-4 py-6 lg:min-h-[min(100vh,864px)] lg:px-8 lg:py-8">
        <div className="relative z-20 flex w-full flex-col items-center justify-center gap-5 lg:flex-row lg:justify-end lg:pr-[7.5%]">
          {/* Mobile-only Responsive Hero Banner + Brand Header */}
          <div className="flex w-full max-w-[400px] flex-col items-center gap-3 text-center lg:hidden">
            <img
              src={brandLogo}
              alt="Alakart Bio Pharma"
              className="h-11 w-auto object-contain"
            />
            <div className="w-full overflow-hidden rounded-2xl border border-white/80 bg-white shadow-md">
              <img
                src={userLoginBg}
                alt="Care That Connects — Alakart Bio Pharma"
                className="aspect-[16/9] w-full object-cover object-center"
              />
            </div>
          </div>

          {/* Right Side: Frosted ABP USER Login Card */}
          <m.main
            initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="w-full max-w-[400px] shrink-0"
            aria-label={t("auth.signInToAlakart")}
          >
            <div
              className="relative overflow-hidden rounded-[26px] border border-white backdrop-blur-xl"
              style={{
                backgroundColor: "rgba(255, 255, 255, 0.97)",
                padding: "22px 26px 18px",
                boxShadow: "0 24px 60px rgba(15, 41, 74, 0.16)",
              }}
            >
              {/* Subtle mint corner wave accents */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -top-10 h-28 w-40 rounded-full bg-emerald-100/60 blur-xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-10 -left-10 h-24 w-40 rounded-full bg-teal-100/60 blur-xl"
              />

              <div className="relative text-center" style={{ marginBottom: 14 }}>
                <div
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-[#bbf7d0] bg-[#ecfdf5] text-[#096C31] shadow-xs"
                  style={{ margin: "0 auto 8px" }}
                >
                  <UserRound className="h-5 w-5" />
                </div>
                <h2 className="text-[23px] font-extrabold tracking-tight text-[#0F294A]">
                  ABP USER <span className="text-[#096C31]">Login</span>
                </h2>
                <p className="text-xs text-slate-500" style={{ marginTop: 2 }}>
                  {t("auth.signInSubtitle")}
                </p>
              </div>

              {/* Pill-shaped Password / Email Code Toggle */}
              <div
                className="relative grid grid-cols-2 gap-1 rounded-full bg-[#F1F5F9]"
                style={{ marginBottom: 14, padding: 3 }}
                role="group"
                aria-label={t("auth.signInToAlakart")}
              >
                <button
                  type="button"
                  aria-pressed={loginMethod === "password"}
                  onClick={() => {
                    setLoginMethod("password");
                    setLoginError("");
                    setSuccessMessage("");
                  }}
                  style={{
                    padding: "7px 10px",
                    backgroundColor: loginMethod === "password" ? "#096C31" : "transparent",
                    color: loginMethod === "password" ? "#FFFFFF" : "#0F294A",
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full text-xs font-bold transition-all"
                >
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t("auth.passwordMethod")}</span>
                </button>
                <button
                  type="button"
                  aria-pressed={loginMethod === "code"}
                  onClick={() => {
                    setLoginMethod("code");
                    setLoginError("");
                    setSuccessMessage("");
                  }}
                  style={{
                    padding: "7px 10px",
                    backgroundColor: loginMethod === "code" ? "#096C31" : "transparent",
                    color: loginMethod === "code" ? "#FFFFFF" : "#0F294A",
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full text-xs font-bold transition-all"
                >
                  <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t("auth.codeMethod")}</span>
                </button>
              </div>

              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  if (loginMethod === "password") {
                    void handleLogin();
                  } else if (codeSent) {
                    void handleVerifyCode();
                  } else {
                    void handleSendCode();
                  }
                }}
                noValidate
                className="relative"
                style={{ display: "flex", flexDirection: "column", gap: 10 }}
              >
                <div>
                  <label
                    className="block text-xs font-semibold text-[#0F294A]"
                    style={{ marginBottom: 4 }}
                    htmlFor="abp-email"
                  >
                    {t("auth.emailAddress")}
                  </label>
                  <div className="relative rounded-xl border border-slate-200 bg-white transition-all focus-within:border-[#096C31] focus-within:ring-2 focus-within:ring-[#096C31]/15">
                    <Mail
                      className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                      style={{ left: 13 }}
                      aria-hidden="true"
                    />
                    <input
                      id="abp-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      disabled={loginLoading}
                      onChange={(event) => {
                        setEmail(event.target.value);
                        setCodeSent(false);
                        setOtp("");
                        setLoginError("");
                        setSuccessMessage("");
                      }}
                      placeholder={t("auth.emailPlaceholder")}
                      style={{ paddingLeft: 40, paddingRight: 14, paddingTop: 9, paddingBottom: 9 }}
                      className="w-full rounded-xl bg-transparent text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none"
                    />
                  </div>
                </div>

                {loginMethod === "password" ? (
                  <div>
                    <label
                      className="block text-xs font-semibold text-[#0F294A]"
                      style={{ marginBottom: 4 }}
                      htmlFor="abp-password"
                    >
                      {t("auth.password")}
                    </label>
                    <div className="relative rounded-xl border border-slate-200 bg-white transition-all focus-within:border-[#096C31] focus-within:ring-2 focus-within:ring-[#096C31]/15">
                      <LockKeyhole
                        className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                        style={{ left: 13 }}
                        aria-hidden="true"
                      />
                      <input
                        id="abp-password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        value={password}
                        disabled={loginLoading}
                        onChange={(event) => {
                          setPassword(event.target.value);
                          setLoginError("");
                        }}
                        placeholder={t("auth.passwordPlaceholder")}
                        style={{ paddingLeft: 40, paddingRight: 40, paddingTop: 9, paddingBottom: 9 }}
                        className="w-full rounded-xl bg-transparent text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={
                          showPassword
                            ? t("auth.hidePassword")
                            : t("auth.showPassword")
                        }
                        style={{ right: 13 }}
                        className="absolute top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none"
                      >
                        {showPassword ? (
                          <EyeOff size={16} aria-hidden="true" />
                        ) : (
                          <Eye size={16} aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <p className="text-xs text-slate-500">
                      {t("auth.loginCodeDescription")}
                    </p>
                    {codeSent && (
                      <div>
                        <label
                          className="block text-xs font-semibold text-[#0F294A]"
                          style={{ marginBottom: 6 }}
                          htmlFor="abp-login-code"
                        >
                          {t("auth.enterCode")}
                        </label>
                        <input
                          id="abp-login-code"
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={8}
                          value={otp}
                          disabled={loginLoading}
                          onChange={(event) => {
                            setOtp(
                              event.target.value.replace(/\D/g, "").slice(0, 8)
                            );
                            setLoginError("");
                          }}
                          placeholder="••••••••"
                          aria-label={t("auth.enterCode")}
                          style={{ padding: "11px 16px" }}
                          className="w-full rounded-xl border border-slate-200 bg-white text-center font-mono text-2xl font-bold tracking-[0.35em] text-slate-800 focus:border-[#096C31] focus:outline-none focus:ring-2 focus:ring-[#096C31]/15"
                        />
                        <div className="flex justify-end" style={{ marginTop: 8 }}>
                          <button
                            type="button"
                            onClick={() => void handleSendCode()}
                            disabled={loginLoading}
                            className="text-xs font-bold text-[#096C31] hover:underline disabled:opacity-50"
                          >
                            {loginLoading ? t("auth.sending") : t("auth.resendCode")}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {loginMethod === "password" && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        navigate("/forgot-password", { state: { email } })
                      }
                      className="text-xs font-bold text-[#096C31] hover:underline"
                    >
                      {t("auth.forgotPassword")}
                    </button>
                  </div>
                )}

                {loginError && (
                  <div
                    role="alert"
                    style={{ padding: "10px 14px" }}
                    className="rounded-xl border border-rose-200 bg-rose-50 text-xs font-medium text-rose-700"
                  >
                    {loginError}
                  </div>
                )}

                {successMessage && (
                  <div
                    role="status"
                    style={{ padding: "10px 14px" }}
                    className="rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-medium text-emerald-700"
                  >
                    {successMessage}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loginLoading}
                  style={{
                    padding: "11px 18px",
                    marginTop: 2,
                    backgroundColor: "#096C31",
                    color: "#FFFFFF",
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-full text-sm font-bold shadow-lg shadow-emerald-900/20 transition-all hover:opacity-95 active:scale-[0.99] disabled:opacity-60"
                >
                  {loginLoading && (
                    <LoaderCircle
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {loginLoading
                      ? loginMethod === "password"
                        ? t("auth.signingIn")
                        : t("auth.verifyingCode")
                      : loginMethod === "password"
                        ? t("auth.signIn")
                        : codeSent
                          ? t("auth.verifyCode")
                          : t("auth.sendCode")}
                  </span>
                  {!loginLoading && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
                </button>
              </form>

              <p className="relative text-center text-xs font-medium text-slate-500" style={{ marginTop: 12 }}>
                {t("auth.newToAlakart")}{" "}
                <Link
                  to="/register"
                  className="font-bold text-[#096C31] hover:underline"
                >
                  {t("auth.createAccount")}
                </Link>
              </p>

              <div className="relative flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-slate-400" style={{ marginTop: 10 }}>
                <span>© 2026 Alakart Bio Pharma Pvt. Ltd.</span>
                <LanguagePicker />
              </div>
            </div>
          </m.main>
        </div>
        </div>
      </div>
    </LazyMotion>
  );
}
