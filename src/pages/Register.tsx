import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Shield,
  UserRound,
} from "lucide-react";
import { registerWithEmail } from "../services/authService";

const INDIAN_STATES_AND_UTS = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
];

export default function Register() {
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [age, setAge] = useState("");
  const [state, setState] = useState("");
  const [gender, setGender] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  async function handleRegister(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setError("");
    setSuccess("");

    const ageNumber = Number(age);

    if (!Number.isInteger(ageNumber) || ageNumber < 1 || ageNumber > 120) {
      setError("Please enter a valid age between 1 and 120.");
      return;
    }

    if (!state) {
      setError("Please select your State / Union Territory.");
      return;
    }

    if (!gender) {
      setError("Please select your gender.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    try {
      setLoading(true);
      const cleanEmail = email.trim().toLowerCase();

      await registerWithEmail(
        fullName,
        cleanEmail,
        phone.trim().startsWith("+91") ? phone.trim() : `+91${phone.trim()}`,
        ageNumber,
        state,
        gender,
        password
      );


navigate(
  `/verify-email?email=${encodeURIComponent(cleanEmail)}`,
  { replace: true }
);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Registration failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="register-page">
      <style>{`
        .register-page {
          min-height: 100vh;
          display: flex;
          align-items: center;
          padding: 12px 24px;
          background: linear-gradient(145deg, #f1f8e9 0%, #e8f4ed 100%);
          color: #17352a;
        }

        .register-shell {
          width: min(980px, 100%);
          margin: 0 auto;
        }

        .register-header {
          position: relative;
          display: flex;
          min-height: 72px;
          align-items: center;
          justify-content: center;
          text-align: center;
        }

        .register-back {
          position: absolute;
          left: 0;
          top: 50%;
          display: grid;
          width: 58px;
          height: 58px;
          place-items: center;
          transform: translateY(-50%);
          border: 1px solid #e1ebe4;
          border-radius: 20px;
          background: #fff;
          color: #173d2b;
          box-shadow: 0 2px 6px rgb(22 57 39 / 8%);
          cursor: pointer;
          transition: box-shadow 160ms ease, transform 160ms ease;
        }

        .register-back:hover {
          transform: translateY(calc(-50% - 1px));
          box-shadow: 0 5px 14px rgb(22 57 39 / 12%);
        }

        .register-heading h1 {
          color: #102e20;
          font-size: clamp(26px, 3vw, 32px);
          font-weight: 750;
          letter-spacing: -0.035em;
        }

        .register-heading p {
          margin-top: 5px;
          color: #63796c;
          font-size: 14px;
        }

        .register-progress {
          margin: 4px 10px 12px;
        }

        .register-progress span {
          display: block;
          height: 6px;
          border-radius: 99px;
          background: var(--alakart-primary-green);
        }

        .register-progress p {
          margin-top: 6px;
          color: #789784;
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 0.06em;
        }

        .register-card {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px 22px;
          padding: 24px 36px;
          border: 1px solid rgb(255 255 255 / 75%);
          border-radius: 28px;
          background: rgb(255 255 255 / 88%);
          box-shadow: 0 16px 48px rgb(40 79 54 / 5%);
        }

        .register-field {
          min-width: 0;
          margin-bottom: 0;
        }

        .register-field label {
          display: block;
          margin-bottom: 6px;
          color: #476655;
          font-size: 14px;
          font-weight: 700;
        }

        .register-field label span {
          color: var(--alakart-primary-green);
        }

        .register-input-wrap {
          display: flex;
          min-width: 0;
          height: 50px;
          align-items: center;
          gap: 12px;
          padding: 0 16px;
          border: 1.5px solid #d5e1d9;
          border-radius: 18px;
          background: #fff;
          color: var(--alakart-primary-green);
          transition: border-color 150ms ease, box-shadow 150ms ease;
        }

        .register-input-wrap:focus-within {
          border-color: var(--alakart-primary-green);
          box-shadow: 0 0 0 4px rgb(22 132 72 / 9%);
        }

        .register-input-wrap > svg {
          width: 22px;
          height: 22px;
          flex: 0 0 auto;
          stroke-width: 2;
        }

        .register-input-wrap input,
        .register-input-wrap select {
          width: 100%;
          min-width: 0;
          height: 100%;
          padding: 0;
          border: 0;
          outline: 0;
          background: transparent;
          color: #294a36;
          font: inherit;
          font-size: 15px;
        }

        .register-input-wrap input::placeholder {
          color: #91aa9c;
          opacity: 1;
        }

        .register-input-wrap select {
          appearance: none;
          cursor: pointer;
        }

        .register-select-wrap {
          gap: 10px;
        }

        .register-select-wrap select:invalid {
          color: #91aa9c;
        }

        .register-select-wrap > svg {
          width: 19px;
          height: 19px;
          color: #84a293;
        }

        .register-field-row {
          display: contents;
        }

        .register-card > .register-field:first-child,
        .register-gender-field,
        .register-error,
        .register-success,
        .register-submit,
        .register-login-link {
          grid-column: 1 / -1;
        }

        .register-phone-wrap {
          gap: 16px;
        }

        .register-country-code {
          display: flex;
          height: 32px;
          flex: 0 0 auto;
          align-items: center;
          gap: 8px;
          padding-right: 17px;
          border-right: 1px solid #e2e9e4;
          color: #18392a;
          font-size: 16px;
          font-weight: 700;
        }

        .register-country-code span {
          font-size: 19px;
        }

        .register-visibility {
          display: grid;
          flex: 0 0 auto;
          place-items: center;
          padding: 4px;
          background: transparent;
          color: #82a393;
          cursor: pointer;
        }

        .register-visibility svg {
          width: 22px;
          height: 22px;
        }

        .register-submit {
          display: flex;
          width: 100%;
          min-height: 62px;
          align-items: center;
          justify-content: center;
          gap: 12px;
          margin-top: 6px;
          border-radius: 19px;
          background: linear-gradient(105deg, var(--alakart-primary-green-hover), var(--alakart-primary-green));
          color: #fff;
          font-size: 17px;
          font-weight: 750;
          box-shadow: 0 10px 20px rgb(0 104 37 / 17%);
          cursor: pointer;
          transition: transform 150ms ease, box-shadow 150ms ease;
        }

        .register-submit:hover:not(:disabled) {
          transform: translateY(-1px);
          box-shadow: 0 13px 24px rgb(0 104 37 / 23%);
        }

        .register-submit:disabled {
          opacity: 0.65;
          cursor: not-allowed;
        }

        .register-submit svg {
          width: 23px;
          height: 23px;
        }

        .register-error,
        .register-success {
          margin-top: 16px;
          padding: 12px 14px;
          border-radius: 12px;
          font-size: 14px;
          overflow-wrap: anywhere;
        }

        .register-error {
          background: #fff0f0;
          color: #bf2525;
        }

        .register-success {
          background: #eaf7ed;
          color: var(--alakart-primary-green);
        }

        .register-login-link {
          margin-top: 1px;
          color: #63796c;
          font-size: 15px;
          text-align: center;
        }

        .register-login-link a {
          color: var(--alakart-primary-green);
          font-weight: 750;
          text-decoration: none;
        }

        .register-login-link a:hover {
          text-decoration: underline;
        }

        .register-footer {
          padding: 12px 0 0;
          color: #8ca399;
          font-size: 13px;
          text-align: center;
        }

        @media (max-width: 700px) {
          .register-page {
            display: block;
            padding: 20px 14px 18px;
          }

          .register-header {
            min-height: 104px;
            padding-left: 52px;
          }

          .register-back {
            left: 0;
            width: 50px;
            height: 54px;
            border-radius: 17px;
          }

          .register-heading h1 {
            font-size: 25px;
          }

          .register-heading p {
            margin-top: 6px;
            font-size: 13px;
          }

          .register-progress {
            margin: 6px 5px 22px;
          }

          .register-progress span {
            height: 6px;
          }

          .register-card {
            grid-template-columns: minmax(0, 1fr);
            gap: 18px;
            padding: 29px 22px 30px;
            border-radius: 30px;
          }

          .register-field label {
            margin-bottom: 9px;
            font-size: 14px;
          }

          .register-field-row {
            display: grid;
            grid-template-columns: minmax(100px, 0.58fr) minmax(0, 1.42fr);
            gap: 12px;
          }

          .register-input-wrap {
            height: 58px;
            gap: 13px;
            padding: 0 15px;
            border-radius: 20px;
          }

          .register-input-wrap input,
          .register-input-wrap select {
            font-size: 15px;
          }

          .register-input-wrap > svg {
            width: 20px;
            height: 20px;
          }

          .register-country-code {
            gap: 6px;
            padding-right: 12px;
            font-size: 14px;
          }

          .register-country-code span {
            font-size: 17px;
          }

          .register-submit {
            min-height: 62px;
            margin-top: 25px;
            border-radius: 21px;
            font-size: 17px;
          }

          .register-login-link {
            font-size: 14px;
          }

          .register-footer {
            padding-top: 25px;
            font-size: 12px;
          }
        }

        @media (max-width: 360px) {
          .register-page {
            padding-right: 10px;
            padding-left: 10px;
          }

          .register-card {
            padding-right: 16px;
            padding-left: 16px;
          }

          .register-field-row {
            grid-template-columns: 0.65fr 1.35fr;
            gap: 9px;
          }
        }

        @media (min-width: 701px) and (max-height: 720px) {
          .register-page {
            align-items: flex-start;
          }

          .register-header {
            min-height: 64px;
          }

          .register-card {
            gap: 8px 18px;
            padding: 18px 30px;
          }

          .register-input-wrap {
            height: 46px;
          }

          .register-footer {
            padding-top: 8px;
          }
        }
      `}</style>
      <div className="register-shell">
        <header className="register-header">
          <button
            className="register-back"
            type="button"
            aria-label="Go back"
            onClick={() => navigate(-1)}
          >
            <ArrowLeft size={24} strokeWidth={2.2} />
          </button>
          <div className="register-heading">
            <h1>Create Account</h1>
            <p>Join us for a personalized wellness journey</p>
          </div>
        </header>

        <div className="register-progress" aria-label="Registration step 1: Profile">
          <span />
          <p>PROFILE</p>
        </div>

        <form className="register-card" onSubmit={handleRegister}>
          <div className="register-field">
            <label htmlFor="register-name">Full Name <span>*</span></label>
            <div className="register-input-wrap">
              <UserRound aria-hidden="true" />
              <input
                id="register-name"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your full name"
                required
                disabled={loading}
              />
            </div>
          </div>

          <div className="register-field-row">
            <div className="register-field register-age-field">
              <label htmlFor="register-age">Age <span>*</span></label>
              <div className="register-input-wrap">
                <input
                  id="register-age"
                  type="number"
                  min="1"
                  max="120"
                  step="1"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="Enter"
                  required
                  disabled={loading}
                />
              </div>
            </div>

            <div className="register-field register-state-field">
              <label htmlFor="register-state">State / Union Territory <span>*</span></label>
              <div className="register-input-wrap register-select-wrap">
                <select
                  id="register-state"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  required
                  disabled={loading}
                >
                  <option value="">Select your state</option>
                  {INDIAN_STATES_AND_UTS.map((item) => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
                <ChevronDown aria-hidden="true" />
              </div>
            </div>
          </div>

          <div className="register-field">
            <label htmlFor="register-phone">Phone Number <span>*</span></label>
            <div className="register-input-wrap register-phone-wrap">
              <span className="register-country-code" aria-hidden="true">
                <span>🇮🇳</span> +91
              </span>
              <input
                id="register-phone"
                type="tel"
                autoComplete="tel-national"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone Number"
                required
                disabled={loading}
              />
            </div>
          </div>

          <div className="register-field">
            <label htmlFor="register-email">Email Address <span>*</span></label>
            <div className="register-input-wrap">
              <Mail aria-hidden="true" />
              <input
                id="register-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                required
                disabled={loading}
              />
            </div>
          </div>

          <div className="register-field register-gender-field">
            <label htmlFor="register-gender">Gender <span>*</span></label>
            <div className="register-input-wrap register-select-wrap">
              <select
                id="register-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                required
                disabled={loading}
              >
                <option value="">Select your gender</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
                <option value="prefer_not_to_say">Prefer not to say</option>
              </select>
              <ChevronDown aria-hidden="true" />
            </div>
          </div>

          <div className="register-field">
            <label htmlFor="register-password">Password <span>*</span></label>
            <div className="register-input-wrap">
              <LockKeyhole aria-hidden="true" />
              <input
                id="register-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                minLength={8}
                required
                disabled={loading}
              />
              <button
                className="register-visibility"
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((visible) => !visible)}
              >
                {showPassword ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </div>

          <div className="register-field">
            <label htmlFor="register-confirm-password">Confirm Password <span>*</span></label>
            <div className="register-input-wrap">
              <Shield aria-hidden="true" />
              <input
                id="register-confirm-password"
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm your password"
                minLength={8}
                required
                disabled={loading}
              />
              <button
                className="register-visibility"
                type="button"
                aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                onClick={() => setShowConfirmPassword((visible) => !visible)}
              >
                {showConfirmPassword ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </div>

          {error && <div className="register-error" role="alert">{error}</div>}
          {success && <div className="register-success" role="status">{success}</div>}

          <button className="register-submit" type="submit" disabled={loading}>
            {loading ? "Creating Account..." : <>Create Account <ArrowRight aria-hidden="true" /></>}
          </button>

          <div className="register-login-link">
            Already have an account? <Link to="/login">Sign In</Link>
          </div>
        </form>

        <footer className="register-footer">© 2026 Alakart Bio Pharma Pvt. Ltd.</footer>
      </div>
    </div>
  );
}
