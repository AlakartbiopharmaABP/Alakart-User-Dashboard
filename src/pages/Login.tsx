
import { useRef, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  HeartPulse,
  LoaderCircle,
  LockKeyhole,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { LazyMotion, domAnimation, m, useReducedMotion } from "motion/react";
import {
  loginWithEmail,
  sendLoginOtp,
  verifyLoginOtp,
} from "../services/authService";
import loginHealthcarePhoto from "../assets/login-healthcare-professional.webp";
import brandLogo from "../assets/abap-logo-transparent.png";
import LanguagePicker from "../components/LanguagePicker";
import { preloadHeroImage } from "../lib/preloadHeroImage";

export default function Login() {
  preloadHeroImage(loginHealthcarePhoto);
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
          ? err.message.toLowerCase().includes("email not confirmed")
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
    } catch {
      setLoginError(t("auth.codeInvalid"));
    } finally {
      setLoginLoading(false);
      loginInProgress.current = false;
    }
  }

  return (
    <LazyMotion features={domAnimation}>
    <div className="abp-login-page">
      <style>{`
        .abp-login-page,
        .abp-login-page * {
          box-sizing: border-box;
        }

        .abp-login-page {
  position: relative;
  width: 100%;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  padding: 12px 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  background:
    radial-gradient(circle at 95% 5%, rgba(204, 231, 211, .55) 0 150px, transparent 151px),
    radial-gradient(circle at 2% 75%, rgba(218, 240, 224, .55) 0 170px, transparent 171px),
    linear-gradient(145deg, #eaf8ee 0%, #fbfdf9 55%, #eff9ef 100%);
  color: #173d29;
}

        .abp-brand {
          position: relative;
          width: 100%;
          display: flex;
          flex-direction: column;
          align-items: center;
          margin: 0;
          text-align: center;
        }

        .abp-back-button {
          position: absolute;
          top: 20px;
          left: 0;
          width: 48px;
          height: 48px;
          display: grid;
          place-items: center;
          transform: translateY(-50%);
          border: 1px solid #e1ebe4;
          border-radius: 17px;
          background: #fff;
          color: #173d2b;
          box-shadow: 0 2px 6px rgb(22 57 39 / 8%);
          cursor: pointer;
          transition: box-shadow 160ms ease, transform 160ms ease;
        }

        .abp-back-button:hover {
          transform: translateY(calc(-50% - 1px));
          box-shadow: 0 5px 14px rgb(22 57 39 / 12%);
        }

        .abp-back-button:focus-visible {
          outline: 3px solid rgba(22, 128, 68, .35);
          outline-offset: 3px;
        }

          .abp-logo-container {
  width: 240px;
  height: 120px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px 18px;
  border: 1px solid rgba(27, 94, 32, 0.10);
  border-radius: 36px;
  background: #ffffff;
  box-shadow:
    0 5px 15px rgba(34, 75, 48, 0.12),
    0 2px 5px rgba(34, 75, 48, 0.06);
}

        .abp-logo {
          width: 200px;
          height: 200px;
          object-fit: contain;
          border-radius: 0;
          filter: none;
        }

        .abp-tagline {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          margin-top: 5px;
          color: #405e4d;
          font-size: 13px;
          font-weight: 600;
          letter-spacing: 1px;
        }

        .abp-tagline-line {
          width: 42px;
          height: 3px;
          border-radius: 5px;
          background: var(--alakart-primary-green);
        }

        .abp-login-card {
          width: 100%;
          max-width: 470px;
          padding: 22px 32px;
          border-radius: 25px;
          background: rgba(255,255,255,.94);
          box-shadow: 0 8px 35px rgba(34,75,48,.045);
        }

        .abp-login-heading {
          margin: 0;
          text-align: center;
          color: #102f20;
          font-size: 27px;
          line-height: 1.2;
          font-weight: 800;
        }

        .abp-login-subtitle {
          margin: 7px 0 15px;
          text-align: center;
          color: #587263;
          font-size: 14px;
        }

        .abp-field-label {
          display: block;
          margin: 12px 0 6px;
          color: #456451;
          font-size: 13px;
          font-weight: 700;
        }

        .abp-input-wrap {
          height: 48px;
          width: 100%;
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 0 14px;
          border: 1.5px solid #d4e2d9;
          border-radius: 14px;
          background: #fff;
        }

        .abp-input-wrap:focus-within {
          border-color: var(--alakart-primary-green);
          box-shadow: 0 0 0 3px rgba(22,128,68,.09);
        }

        .abp-input-icon {
          width: 23px;
          height: 23px;
          flex-shrink: 0;
          color: #83a596;
        }

        .abp-input {
          width: 100%;
          min-width: 0;
          height: 100%;
          border: none;
          outline: none;
          background: transparent;
          color: #183d29;
          font-size: 14px;
        }

        .abp-input::placeholder {
          color: #91b0a1;
        }

        .abp-eye-button {
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          border: none;
          background: transparent;
          color: #83a596;
          cursor: pointer;
        }

        .abp-forgot-row {
          display: flex;
          justify-content: flex-end;
          margin-top: 14px;
        }

        .abp-forgot {
          border: none;
          background: transparent;
          color: var(--alakart-primary-green);
          font-size: 14px;
          font-weight: 700;
          cursor: pointer;
        }

        .abp-message {
          margin-top: 16px;
          padding: 12px 14px;
          border-radius: 10px;
          font-size: 13px;
          line-height: 1.5;
          overflow-wrap: anywhere;
        }

        .abp-error {
          background: #fff0f0;
          color: #bf2525;
        }

        .abp-success {
          background: #eaf8ee;
          color: var(--alakart-primary-green);
        }

        .abp-signin {
          width: 100%;
          height: 52px;
          margin-top: 17px;
          border: none;
          border-radius: 14px;
          background: linear-gradient(100deg, var(--alakart-primary-green-hover), var(--alakart-primary-green));
          color: #fff;
          font-size: 16px;
          font-weight: 800;
          cursor: pointer;
        }

        .abp-signin:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 15px 25px rgba(0,105,35,.22);
        }

        .abp-signin:disabled {
          opacity: .65;
          cursor: not-allowed;
        }

        .abp-or {
          display: flex;
          align-items: center;
          gap: 15px;
          margin: 13px 0;
          color: #8aa99a;
          font-size: 12px;
          font-weight: 800;
        }

        .abp-or::before,
        .abp-or::after {
          content: "";
          flex: 1;
          height: 1px;
          background: #e4ebe5;
        }

        .abp-create-account {
          width: 100%;
          height: 50px;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 13px;
          border: 2px solid var(--alakart-primary-green);
          border-radius: 14px;
          background: #fff;
          color: var(--alakart-primary-green);
          font-size: 15px;
          font-weight: 800;
          text-decoration: none;
        }

        .abp-create-account:hover {
          background: #eff9f1;
        }

        .abp-bottom {
          width: 100%;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
          margin: 0;
        }

        .abp-badges {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: center;
          gap: 8px;
        }

        .abp-badge {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 7px 12px;
          border: 1px solid #d5e8d8;
          border-radius: 30px;
          background: rgba(231,245,231,.85);
          color: #456c50;
          font-size: 10px;
          font-weight: 800;
        }

        .abp-badge-icon {
          color: var(--alakart-primary-green);
          font-size: 17px;
        }

        .abp-copyright {
          margin: 0;
          color: #83a995;
          font-size: 11px;
          text-align: center;
        }

        @media (min-height: 750px) {
          .abp-login-page {
            padding-top: 6px;
            padding-bottom: 6px;
  
          }

          .abp-logo {
            height: 48px;
          }

          .abp-tagline {
            margin-top: 2px;
            font-size: 11px;
          }

          .abp-login-card {
            padding: 15px;
            padding-bottom: 15px;
          }

          .abp-login-heading {
            font-size: 31px;
          }

          .abp-login-subtitle {
            margin-bottom: 30px;
            font-size: 15px;
          }

          .abp-input-wrap {
            height: 60px;
            border-radius: 19px;
          }

          .abp-input {
            font-size: 15px;
          }

          .abp-signin,
          .abp-create-account {
            height: 64px;
            font-size: 18px;
            border-radius: 20px;
          }

          .abp-bottom {
            margin-top: 32px;
            gap: 28px;
          }

          .abp-badges {
            gap: 9px;
          }

          .abp-badge {
            padding: 10px 13px;
            font-size: 11px;
          }
        }

        @media (max-width: 380px) {
          .abp-back-button {
            top: 18px;
            left: -16px;
            width: 36px;
            height: 36px;
            border-radius: 14px;
          }

          .abp-login-card {
            padding-left: 18px;
            padding-right: 18px;
          }

          .abp-tagline {
            font-size: 10px;
          }
        }

        .abp-login-page {
          --login-green: #1b6844;
          --login-green-dark: #15583a;
          --login-ink: #183d2e;
          --login-muted: #687970;
          --login-border: #e2ebe5;
          min-height: 100vh;
          min-height: 100dvh;
          height: auto;
          overflow-x: hidden;
          overflow-y: auto;
          padding: 24px;
          display: block;
          background: #f3f7f4;
          color: var(--login-ink);
          font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        }

        .abp-login-layout {
          width: min(1440px, 100%);
          min-height: calc(100vh - 48px);
          min-height: calc(100dvh - 48px);
          margin: 0 auto;
          display: grid;
          grid-template-columns: minmax(0, 1.08fr) minmax(400px, .92fr);
          overflow: hidden;
          border: 1px solid rgba(226, 235, 229, .8);
          border-radius: 30px;
          background: #fff;
          box-shadow: 0 24px 80px rgba(34, 79, 49, .09);
        }

        .abp-brand {
          position: relative;
          isolation: isolate;
          min-height: 680px;
          display: flex;
          flex-direction: column;
          align-items: stretch;
          justify-content: space-between;
          padding: clamp(36px, 5vw, 68px);
          overflow: hidden;
          text-align: left;
          background: #174e36;
        }

        .abp-visual-image {
          position: absolute;
          z-index: -2;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: 80% center;
        }

        .abp-brand::before {
          position: absolute;
          z-index: -1;
          inset: 0;
          background:
            linear-gradient(180deg, rgba(10, 48, 31, .08) 0%, rgba(12, 57, 37, .22) 48%, rgba(9, 47, 31, .72) 100%),
            linear-gradient(90deg, rgba(20, 91, 57, .68), rgba(20, 91, 57, .28) 52%, rgba(20, 91, 57, .02) 100%);
          content: "";
        }

        .abp-visual-content {
          position: relative;
          z-index: 1;
          min-height: 100%;
          display: flex;
          flex: 1;
          flex-direction: column;
          align-items: flex-start;
        }

        .abp-visual-brand {
          display: inline-flex;
          align-items: center;
          gap: 12px;
          padding: 9px 16px 9px 10px;
          border: 1px solid rgba(255,255,255,.62);
          border-radius: 17px;
          background: rgba(255,255,255,.94);
          box-shadow: 0 8px 24px rgba(10, 42, 27, .12);
          color: #173d2d;
        }

        .abp-visual-brand img {
          width: 58px;
          height: 36px;
          object-fit: contain;
        }

        .abp-visual-brand-copy {
          display: grid;
          gap: 2px;
        }

        .abp-visual-brand-copy strong {
          font-size: 16px;
          line-height: 1.1;
          letter-spacing: -.02em;
        }

        .abp-visual-brand-copy span {
          color: #66776c;
          font-size: 9px;
          font-weight: 750;
          letter-spacing: .12em;
          text-transform: uppercase;
        }

        .abp-visual-copy {
          max-width: 540px;
          margin: auto 0;
          padding: 72px 0 60px;
          color: #fff;
          animation: abp-login-enter .6s ease both;
        }

        .abp-visual-eyebrow {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 20px;
          color: rgba(255,255,255,.9);
          font-size: 11px;
          font-weight: 800;
          letter-spacing: .16em;
          text-transform: uppercase;
        }

        .abp-visual-eyebrow svg { color: #b6e2c2; }

        .abp-visual-copy h1 {
          max-width: 540px;
          margin: 0;
          font-size: clamp(40px, 5vw, 66px);
          font-weight: 650;
          letter-spacing: -.055em;
          line-height: 1.04;
        }

        .abp-visual-copy p {
          max-width: 400px;
          margin: 20px 0 0;
          color: rgba(255,255,255,.85);
          font-size: clamp(15px, 1.5vw, 18px);
          line-height: 1.7;
        }

        .abp-visual-note {
          display: flex;
          align-items: center;
          gap: 12px;
          color: rgba(255,255,255,.88);
          font-size: 13px;
          font-weight: 600;
        }

        .abp-visual-note-icon {
          width: 38px;
          height: 38px;
          display: grid;
          flex: 0 0 auto;
          place-items: center;
          border: 1px solid rgba(255,255,255,.28);
          border-radius: 12px;
          background: rgba(255,255,255,.12);
          color: #d3efda;
        }

        .abp-login-panel {
          position: relative;
          min-width: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 88px clamp(36px, 5vw, 72px) 42px;
          background:
            radial-gradient(circle at 100% 0, rgba(235, 245, 237, .78), transparent 230px),
            #fff;
        }

        .abp-language-picker {
          position: absolute;
          top: 28px;
          right: clamp(30px, 5vw, 64px);
          z-index: 2;
        }

        .abp-auth-methods {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 8px;
          margin: 0 0 18px;
          padding: 4px;
          border-radius: 13px;
          background: #edf4ef;
        }

        .abp-auth-methods button {
          min-height: 40px;
          border: 0;
          border-radius: 10px;
          background: transparent;
          color: #536d5d;
          font: inherit;
          font-size: 13px;
          font-weight: 750;
          cursor: pointer;
        }

        .abp-auth-methods button[aria-pressed="true"] {
          background: white;
          color: var(--login-green);
          box-shadow: 0 2px 7px rgb(34 75 48 / 9%);
        }

        .abp-code-description {
          margin: -4px 0 16px;
          color: #587263;
          font-size: 13px;
          line-height: 1.5;
        }

        .abp-otp-input {
          letter-spacing: .45em;
          text-align: center;
          font-weight: 750;
        }

        .abp-back-button {
          top: 28px;
          left: clamp(30px, 5vw, 64px);
          width: auto;
          height: 42px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 0 13px;
          transform: none;
          border: 1px solid var(--login-border);
          border-radius: 13px;
          background: #fff;
          color: #4a6656;
          font-size: 12px;
          font-weight: 700;
          box-shadow: 0 4px 12px rgba(34, 79, 49, .04);
        }

        .abp-back-button:hover {
          transform: translateY(-1px);
          box-shadow: 0 7px 16px rgba(34, 79, 49, .1);
        }

        .abp-login-card {
          width: min(100%, 430px);
          max-width: none;
          padding: 0;
          border-radius: 0;
          background: transparent;
          box-shadow: none;
          animation: abp-login-enter .55s .08s ease both;
        }

        .abp-login-kicker {
          margin-bottom: 12px;
          color: var(--login-green);
          font-size: 11px;
          font-weight: 800;
          letter-spacing: .14em;
          text-transform: uppercase;
        }

        .abp-login-heading {
          text-align: left;
          color: #183d2e;
          font-size: clamp(30px, 3vw, 38px);
          font-weight: 720;
          letter-spacing: -.045em;
          line-height: 1.12;
        }

        .abp-login-subtitle {
          margin: 10px 0 30px;
          text-align: left;
          color: var(--login-muted);
          font-size: 14px;
          line-height: 1.6;
        }

        .abp-field-label {
          margin: 18px 0 8px;
          color: #344f40;
          font-size: 12px;
          font-weight: 750;
        }

        .abp-input-wrap {
          height: 54px;
          gap: 11px;
          padding: 0 15px;
          border: 1px solid #dfe9e2;
          border-radius: 14px;
          background: #fff;
          transition: border-color .18s ease, box-shadow .18s ease;
        }

        .abp-input-wrap:focus-within {
          border-color: #6ea983;
          box-shadow: 0 0 0 4px rgba(27, 104, 68, .09);
        }

        .abp-input-icon {
          width: 19px;
          height: 19px;
          color: #789183;
          stroke-width: 1.8;
        }

        .abp-input {
          color: #183d2e;
          font-family: inherit;
          font-size: 14px;
        }

        .abp-input::placeholder { color: #9aa9a0; }

        .abp-eye-button {
          padding: 5px;
          color: #70877a;
        }

        .abp-eye-button:hover { color: var(--login-green); }

        .abp-forgot-row { margin-top: 12px; }

        .abp-forgot {
          padding: 4px 0;
          color: var(--login-green);
          font-size: 12px;
          font-weight: 750;
        }

        .abp-forgot:hover { color: var(--login-green-dark); text-decoration: underline; }

        .abp-message {
          margin-top: 15px;
          border: 1px solid transparent;
          border-radius: 12px;
          font-size: 13px;
        }

        .abp-error {
          border-color: #f2d5d4;
          background: #fff5f4;
          color: #a62e2a;
        }

        .abp-success {
          border-color: #d4e9d8;
          background: #f0f8f1;
          color: var(--login-green);
        }

        .abp-signin {
          height: 54px;
          margin-top: 22px;
          border-radius: 14px;
          background: var(--login-green);
          box-shadow: 0 9px 20px rgba(27, 104, 68, .16);
          font-family: inherit;
          font-size: 14px;
          transition: transform .18s ease, box-shadow .18s ease, background .18s ease;
        }

        .abp-signin:hover:not(:disabled) {
          transform: translateY(-2px);
          background: var(--login-green-dark);
          box-shadow: 0 13px 24px rgba(27, 104, 68, .22);
        }

        .abp-signin:focus-visible,
        .abp-eye-button:focus-visible,
        .abp-forgot:focus-visible,
        .abp-create-account:focus-visible,
        .abp-back-button:focus-visible {
          outline: 3px solid rgba(27, 104, 68, .24);
          outline-offset: 3px;
        }

        .abp-or { display: none; }

        .abp-create-account {
          width: auto;
          height: auto;
          display: inline;
          padding: 0;
          border: 0;
          background: transparent;
          color: var(--login-green);
          font-size: 13px;
          font-weight: 750;
          text-decoration: none;
        }

        .abp-create-account:hover {
          background: transparent;
          color: var(--login-green-dark);
          text-decoration: underline;
        }

        .abp-signup-prompt {
          margin: 22px 0 0;
          color: var(--login-muted);
          font-size: 13px;
          text-align: center;
        }

        .abp-bottom {
          width: min(100%, 430px);
          margin-top: 36px;
        }

        .abp-copyright {
          color: #89978e;
          font-size: 11px;
        }

        .abp-badges { display: none; }

        .abp-loading-icon { animation: abp-login-spin .9s linear infinite; }

        @keyframes abp-login-enter {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @keyframes abp-login-spin { to { transform: rotate(360deg); } }

        @media (max-width: 1024px) and (min-width: 761px) {
          .abp-login-page { padding: 16px; }
          .abp-login-layout {
            min-height: calc(100dvh - 32px);
            grid-template-columns: minmax(0, .85fr) minmax(380px, 1.15fr);
          }
          .abp-brand { min-height: 650px; padding: 34px; }
          .abp-login-panel { padding-right: 38px; padding-left: 38px; }
          .abp-back-button { left: 38px; }
        }

        @media (max-width: 760px) {
          .abp-login-page { padding: 0; }
          .abp-login-layout {
            width: 100%;
            min-height: 100vh;
            min-height: 100dvh;
            display: flex;
            flex-direction: column;
            overflow: visible;
            border: 0;
            border-radius: 0;
            box-shadow: none;
          }
          .abp-brand {
            min-height: 260px;
            flex: 0 0 auto;
            padding: 24px 26px 26px;
            border-radius: 0 0 26px 26px;
          }
          .abp-visual-image { object-position: center top; }
          .abp-visual-content { min-height: 210px; }
          .abp-visual-copy { margin: auto 0 0; padding: 25px 0 0; }
          .abp-visual-copy h1 { font-size: clamp(30px, 8vw, 42px); }
          .abp-visual-copy p { margin-top: 10px; font-size: 14px; }
          .abp-visual-eyebrow { margin-bottom: 11px; font-size: 9px; }
          .abp-visual-note { display: none; }
          .abp-login-panel {
            min-height: 520px;
            flex: 1 0 auto;
            padding: 76px 26px 30px;
          }
          .abp-back-button { top: 20px; left: 26px; }
          .abp-login-card { width: min(100%, 430px); }
          .abp-bottom { margin-top: 28px; }
        }

        @media (max-width: 480px) {
          .abp-brand { min-height: 236px; padding: 20px 21px 23px; }
          .abp-visual-content { min-height: 193px; }
          .abp-visual-brand { gap: 9px; padding: 7px 12px 7px 8px; border-radius: 14px; }
          .abp-visual-brand img { width: 48px; height: 31px; }
          .abp-visual-brand-copy strong { font-size: 14px; }
          .abp-visual-copy { padding-top: 20px; }
          .abp-visual-copy h1 { font-size: 31px; }
          .abp-visual-copy p { max-width: 300px; font-size: 13px; }
          .abp-login-panel { min-height: 510px; padding: 68px 22px 26px; }
          .abp-back-button { top: 18px; left: 22px; height: 38px; }
          .abp-login-subtitle { margin-bottom: 24px; }
          .abp-bottom { margin-top: 24px; }
        }

        @media (prefers-reduced-motion: reduce) {
          .abp-login-page *,
          .abp-login-page *::before,
          .abp-login-page *::after {
            animation-duration: .01ms !important;
            animation-iteration-count: 1 !important;
            scroll-behavior: auto !important;
            transition-duration: .01ms !important;
          }
        }
      `}</style>

      <div className="abp-login-layout">
        <m.section
          className="abp-brand"
          aria-labelledby="abp-visual-heading"
          initial={shouldReduceMotion ? false : { opacity: 0, x: -18 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.55, ease: "easeOut" }}
        >
          <img
            className="abp-visual-image"
            src={loginHealthcarePhoto}
            alt=""
            aria-hidden="true"
            loading="eager"
            fetchPriority="high"
            decoding="async"
          />
          <div className="abp-visual-content">
            <div className="abp-visual-brand">
              <img src={brandLogo} alt="" aria-hidden="true" />
              <span className="abp-visual-brand-copy">
                <strong>Alakart</strong>
                <span>{t("auth.wellnessTagline")}</span>
              </span>
            </div>
            <div className="abp-visual-copy">
              <span className="abp-visual-eyebrow">
                <HeartPulse size={15} aria-hidden="true" />
                {t("auth.careEyebrow")}
              </span>
              <h1 id="abp-visual-heading">{t("auth.welcome")}</h1>
              <p>{t("auth.healthJourney")}</p>
            </div>
            <div className="abp-visual-note">
              <span className="abp-visual-note-icon">
                <ShieldCheck size={19} aria-hidden="true" />
              </span>
              {t("auth.connectedExperience")}
            </div>
          </div>
        </m.section>

        <section className="abp-login-panel" aria-label={t("auth.signInToAlakart")}>
          <div className="abp-language-picker">
            <LanguagePicker />
          </div>
          <button
            className="abp-back-button"
            type="button"
            aria-label={t("auth.back")}
            onClick={() => navigate(-1)}
          >
            <ArrowLeft size={17} strokeWidth={2.2} aria-hidden="true" />
            <span>{t("auth.back")}</span>
          </button>

          <m.main
            className="abp-login-card"
            initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08, ease: "easeOut" }}
          >
            <p className="abp-login-kicker">{t("auth.accountKicker")}</p>
            <h2 className="abp-login-heading">{t("auth.welcomeBack")}</h2>
            <p className="abp-login-subtitle">
              {t("auth.signInSubtitle")}
            </p>

            <div className="abp-auth-methods" role="group" aria-label={t("auth.signInToAlakart")}>
              <button
                type="button"
                aria-pressed={loginMethod === "password"}
                onClick={() => {
                  setLoginMethod("password");
                  setLoginError("");
                  setSuccessMessage("");
                }}
              >
                {t("auth.passwordMethod")}
              </button>
              <button
                type="button"
                aria-pressed={loginMethod === "code"}
                onClick={() => {
                  setLoginMethod("code");
                  setLoginError("");
                  setSuccessMessage("");
                }}
              >
                {t("auth.codeMethod")}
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
            >
              <label className="abp-field-label" htmlFor="abp-email">
                {t("auth.emailAddress")}
              </label>

              <div className="abp-input-wrap">
                <Mail className="abp-input-icon" aria-hidden="true" />
                <input
                  id="abp-email"
                  className="abp-input"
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
                />
              </div>

              {loginMethod === "password" ? (
                <>
                  <label className="abp-field-label" htmlFor="abp-password">
                    {t("auth.password")}
                  </label>

                  <div className="abp-input-wrap">
                    <LockKeyhole className="abp-input-icon" aria-hidden="true" />
                    <input
                      id="abp-password"
                      className="abp-input"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      disabled={loginLoading}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        setLoginError("");
                      }}
                      placeholder={t("auth.passwordPlaceholder")}
                    />

                    <button
                      type="button"
                      className="abp-eye-button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? t("auth.hidePassword") : t("auth.showPassword")}
                    >
                      {showPassword ? (
                        <EyeOff size={19} aria-hidden="true" />
                      ) : (
                        <Eye size={19} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <h3 className="abp-field-label">{t("auth.loginCodeTitle")}</h3>
                  <p className="abp-code-description">{t("auth.loginCodeDescription")}</p>
                  {codeSent && (
                    <>
                      <label className="abp-field-label" htmlFor="abp-login-code">
                        {t("auth.enterCode")}
                      </label>
                      <div className="abp-input-wrap">
                        <input
                          id="abp-login-code"
                          className="abp-input abp-otp-input"
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={8}
                          value={otp}
                          disabled={loginLoading}
                          onChange={(event) => {
                            setOtp(event.target.value.replace(/\D/g, "").slice(0, 8));
                            setLoginError("");
                          }}
                          placeholder="••••••••"
                          aria-label={t("auth.enterCode")}
                        />
                      </div>
                    </>
                  )}
                  {codeSent && (
                    <div className="abp-forgot-row">
                      <button
                        type="button"
                        className="abp-forgot"
                        onClick={() => void handleSendCode()}
                        disabled={loginLoading}
                      >
                        {loginLoading ? t("auth.sending") : t("auth.resendCode")}
                      </button>
                    </div>
                  )}
                </>
              )}

              {loginMethod === "password" && (
                <div className="abp-forgot-row">
                <button
                  type="button"
                  className="abp-forgot"
                  onClick={() => navigate("/forgot-password", { state: { email } })}
                >
                  {t("auth.forgotPassword")}
                </button>
                </div>
              )}

              {loginError && (
                <div className="abp-message abp-error" role="alert">
                  {loginError}
                </div>
              )}

              {successMessage && (
                <div className="abp-message abp-success" role="status">
                  {successMessage}
                </div>
              )}

              <button
                className="abp-signin"
                type="submit"
                disabled={loginLoading}
              >
                {loginLoading && (
                  <LoaderCircle className="abp-loading-icon" size={18} aria-hidden="true" />
                )}
                {loginLoading
                  ? loginMethod === "password"
                    ? t("auth.signingIn")
                    : t("auth.verifyingCode")
                  : loginMethod === "password"
                    ? t("auth.signIn")
                    : codeSent
                      ? t("auth.verifyCode")
                      : t("auth.sendCode")}
              </button>
            </form>

            <p className="abp-signup-prompt">
              {t("auth.newToAlakart")}{" "}
              <Link to="/register" className="abp-create-account">
                {t("auth.createAccount")}
              </Link>
            </p>
          </m.main>

          <footer className="abp-bottom">
            <p className="abp-copyright">
              © 2026 Alakart Bio Pharma Pvt. Ltd.
            </p>
          </footer>
        </section>
      </div>
    </div>
    </LazyMotion>
  );
}
