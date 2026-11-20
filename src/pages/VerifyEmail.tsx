
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  verifySignupOtp,
  resendSignupOtp,
} from "../services/authService";

export default function VerifyEmail() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const email = searchParams.get("email") ?? "";

  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleVerify(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!/^\d{8}$/.test(otp)) {
      setError("Please enter all 8 digits.");
      return;
    }

    try {
      setLoading(true);

      await verifySignupOtp(email, otp);

      setSuccess("Email verified successfully. Please login.");

      window.setTimeout(() => {
        navigate("/login", { replace: true });
      }, 1200);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Verification failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    setError("");
    setSuccess("");

    try {
      setResending(true);
      await resendSignupOtp(email);
      setSuccess("A new verification code has been sent to your email.");
      setOtp("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to resend verification code."
      );
    } finally {
      setResending(false);
    }
  }

  if (!email) {
    return (
      <div style={{ padding: 30, textAlign: "center" }}>
        Email address missing. Please register again.
        <br />
        <button onClick={() => navigate("/register")}>
          Go to Registration
        </button>
      </div>
    );
  }

  const maskedEmail = email.replace(
    /^(.{2})[^@]*(@.*)$/,
    "$1****$2"
  );

  return (
    <div className="verify-page">
      <style>{`
        .verify-page {
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          background: linear-gradient(145deg, #eaf8ee, #fbfdf9, #eff9ef);
          font-family: Inter, Arial, sans-serif;
          color: #173d29;
        }

        .verify-card {
          width: 100%;
          max-width: 480px;
          padding: 38px 30px;
          border-radius: 24px;
          background: rgba(255,255,255,.94);
          box-shadow: 0 10px 35px rgba(34,75,48,.09);
          text-align: center;
        }

        .verify-icon {
          width: 90px;
          height: 90px;
          margin: 0 auto 24px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 50%;
          background: #e4f7e9;
          color: var(--alakart-primary-green);
          font-size: 42px;
        }

        .verify-card h1 {
          margin: 0 0 14px;
          font-size: 29px;
          color: #102f20;
        }

        .verify-description {
          color: #587263;
          line-height: 1.7;
          font-size: 15px;
        }

        .verify-email {
          display: block;
          margin: 12px 0;
          color: var(--alakart-primary-green);
          font-size: 19px;
          font-weight: 800;
          overflow-wrap: anywhere;
        }

        .verify-hint {
          color: #8aa99a;
          font-size: 13px;
          font-style: italic;
        }

        .verify-input {
          width: 100%;
          height: 64px;
          margin: 28px 0 20px;
          padding: 10px;
          border: 1.5px solid #d4e2d9;
          border-radius: 14px;
          outline: none;
          background: white;
          color: #173d29;
          text-align: center;
          font-size: 27px;
          font-weight: 800;
          letter-spacing: 12px;
          box-sizing: border-box;
        }

        .verify-input:focus {
          border-color: var(--alakart-primary-green);
          box-shadow: 0 0 0 3px rgba(22,128,68,.09);
        }

        .verify-button {
          width: 100%;
          height: 58px;
          border: 0;
          border-radius: 16px;
          background: linear-gradient(100deg, var(--alakart-primary-green-hover), var(--alakart-primary-green));
          color: white;
          font-size: 17px;
          font-weight: 800;
          cursor: pointer;
        }

        .verify-button:disabled {
          opacity: .6;
          cursor: not-allowed;
        }

        .verify-resend {
          margin-top: 22px;
          color: #587263;
          font-size: 14px;
        }

        .verify-resend button {
          border: 0;
          background: transparent;
          color: var(--alakart-primary-green);
          font-weight: 800;
          cursor: pointer;
        }

        .verify-message {
          margin: 14px 0;
          padding: 11px;
          border-radius: 9px;
          font-size: 13px;
          overflow-wrap: anywhere;
        }

        .verify-error {
          background: #fff0f0;
          color: #bf2525;
        }

        .verify-success {
          background: #eaf8ee;
          color: var(--alakart-primary-green);
        }

        @media (max-width: 480px) {
          .verify-card {
            padding: 30px 20px;
          }

          .verify-card h1 {
            font-size: 25px;
          }

          .verify-input {
            letter-spacing: 8px;
          }
        }
      `}</style>

      <form className="verify-card" onSubmit={handleVerify}>
        <div className="verify-icon">✉</div>

        <h1>Verify Your Email</h1>

        <div className="verify-description">
          We've sent an 8-digit verification code to
          <span className="verify-email">{maskedEmail}</span>
          <span className="verify-hint">
            Check your inbox and spam folder
          </span>
        </div>

        <input
          className="verify-input"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={8}
          value={otp}
          onChange={(event) =>
            setOtp(event.target.value.replace(/\D/g, "").slice(0, 8))
          }
          placeholder="••••••••"
          aria-label="8-digit verification code"
          required
        />

        {error && (
          <div className="verify-message verify-error" role="alert">
            {error}
          </div>
        )}

        {success && (
          <div className="verify-message verify-success" role="status">
            {success}
          </div>
        )}

        <button
          className="verify-button"
          type="submit"
          disabled={loading || otp.length !== 8}
        >
          {loading ? "Verifying..." : "Verify & Continue  →"}
        </button>

        <div className="verify-resend">
          Didn't receive the code?{" "}
          <button
            type="button"
            onClick={() => void handleResend()}
            disabled={resending}
          >
            {resending ? "Sending..." : "Resend Code"}
          </button>
        </div>
      </form>
    </div>
  );
}
