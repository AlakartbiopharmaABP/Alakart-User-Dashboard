
import { useState } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import { loginWithEmail } from "../services/authService";
import { supabase } from "../lib/supabase";
import abpLogo from "../assets/abp-logo.png";

function getSafeRedirectPath(fromPath?: string) {
  if (
    !fromPath ||
    !fromPath.startsWith("/") ||
    fromPath.startsWith("//") ||
    fromPath === "/login" ||
    fromPath === "/register"
  ) {
    return "/";
  }

  return fromPath;
}

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  const fromPath = (
    location.state as { from?: { pathname?: string } } | null
  )?.from?.pathname;

  async function handleLogin() {
    if (!email.trim() || !password) {
      setLoginError("Please enter your email and password.");
      return;
    }

    try {
      setLoginLoading(true);
      setLoginError("");
      setSuccessMessage("");

      await loginWithEmail(email.trim(), password);

      navigate(getSafeRedirectPath(fromPath), {
        replace: true,
      });
    } catch (err) {
      setLoginError(
        err instanceof Error
          ? err.message
          : "Unable to log in. Please try again."
      );
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleForgotPassword() {
    if (!email.trim()) {
      setLoginError("Please enter your email address first.");
      return;
    }

    try {
      setResetLoading(true);
      setLoginError("");
      setSuccessMessage("");

      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        {
          redirectTo: `${window.location.origin}/reset-password`,
        }
      );

      if (error) throw error;

      setSuccessMessage("Password reset link sent. Please check your email.");
    } catch (err) {
      setLoginError(
        err instanceof Error
          ? err.message
          : "Unable to send password reset email."
      );
    } finally {
      setResetLoading(false);
    }
  }

  return (
    <div className="abp-login-page">
      <style>{`
        * {
          box-sizing: border-box;
        }

        html, body, #root {
          width: 100%;
          min-height: 100%;
          margin: 0;
          padding: 0;
        }

        body {
          margin: 0;
          font-family: Inter, Arial, Helvetica, sans-serif;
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

        .abp-language {
          position: absolute;
          top: 28px;
          right: 5%;
          height: 48px;
          min-width: 150px;
          padding: 0 17px;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          border: 1px solid #dce8df;
          border-radius: 30px;
          background: rgba(255,255,255,.94);
          box-shadow: 0 3px 12px rgba(30,70,45,.10);
          color: #183d29;
          font-size: 14px;
          font-weight: 700;
        }

        .abp-language select {
          border: none;
          outline: none;
          background: transparent;
          color: inherit;
          font: inherit;
          cursor: pointer;
        }

        .abp-brand {
          width: 100%;
          display: flex;
          flex-direction: column;
          align-items: center;
          margin: 0;
          text-align: center;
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
          .abp-login-card {
            padding-left: 18px;
            padding-right: 18px;
          }

          .abp-tagline {
            font-size: 10px;
          }
        }
      `}</style>

      <div className="abp-language">
        <span>文A</span>
        <select aria-label="Language" defaultValue="English">
          <option>English</option>
        </select>
        <span>⌄</span>
      </div>

      <header className="abp-brand">
        <div className="abp-logo-container">
        <img
          src={abpLogo}
          alt="Alakart Bio Pharma"
          className="abp-logo"
        />
        </div>

        <div className="abp-tagline">
          <span className="abp-tagline-line" />
          <span>Ancient Wisdom with Modern Care</span>
          <span className="abp-tagline-line" />
        </div>
      </header>

      <main className="abp-login-card">
        <h1 className="abp-login-heading">Welcome Back</h1>
        <p className="abp-login-subtitle">
          Sign in to your account
        </p>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            void handleLogin();
          }}
        >
          <label className="abp-field-label" htmlFor="abp-email">
            Email Address
          </label>

          <div className="abp-input-wrap">
            <svg className="abp-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="m3 7 9 7 9-7" />
            </svg>

            <input
              id="abp-email"
              className="abp-input"
              type="email"
              autoComplete="email"
              required
              value={email}
              disabled={loginLoading}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Enter your email"
            />
          </div>

          <label className="abp-field-label" htmlFor="abp-password">
            Password
          </label>

          <div className="abp-input-wrap">
            <svg className="abp-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="4" y="10" width="16" height="11" rx="2" />
              <path d="M8 10V7a4 4 0 0 1 8 0v3" />
            </svg>

            <input
              id="abp-password"
              className="abp-input"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              disabled={loginLoading}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
            />

            <button
              type="button"
              className="abp-eye-button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? "Hide" : (
                <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              )}
            </button>
          </div>

          <div className="abp-forgot-row">
            <button
              type="button"
              className="abp-forgot"
              onClick={() => void handleForgotPassword()}
              disabled={resetLoading}
            >
              {resetLoading ? "Sending..." : "Forgot Password?"}
            </button>
          </div>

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
            {loginLoading ? "Signing In..." : "Sign In  →"}
          </button>
        </form>

        <div className="abp-or">OR</div>

        <Link to="/register" className="abp-create-account">
          <span>♙</span>
          Create Account
        </Link>
      </main>

      <footer className="abp-bottom">
        <div className="abp-badges">
          <div className="abp-badge">
            <span className="abp-badge-icon">🌿</span>
            AYUSH
          </div>
          <div className="abp-badge">
            <span className="abp-badge-icon">⬟</span>
            WHO-GMP
          </div>
          <div className="abp-badge">
            <span className="abp-badge-icon">▦</span>
            ISO 9001
          </div>
        </div>

        <p className="abp-copyright">
          © 2026 Alakart Bio Pharma Pvt. Ltd.
        </p>
      </footer>
    </div>
  );
}
