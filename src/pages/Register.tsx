import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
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
import {
  getGeoDistricts,
  getGeoGramPanchayats,
  getGeoMandals,
  getGeoStates,
} from "../services/geoLocationService";
import LanguagePicker from "../components/LanguagePicker";
import brandLogo from "../assets/abap-logo-transparent.png";

type RegistrationField =
  | "fullName"
  | "dateOfBirth"
  | "state"
  | "district"
  | "phone"
  | "email"
  | "gender"
  | "password"
  | "confirmPassword";

type GeographyLevel = "states" | "districts" | "mandals" | "gramPanchayats";

const INITIAL_GEOGRAPHY_LOADING: Record<GeographyLevel, boolean> = {
  states: true,
  districts: false,
  mandals: false,
  gramPanchayats: false,
};

function getTodayDateString() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

function getAgeFromDateOfBirth(dateOfBirth: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOfBirth);
  if (!match) return null;

  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const birthDate = new Date(year, month - 1, day);

  if (
    birthDate.getFullYear() !== year ||
    birthDate.getMonth() !== month - 1 ||
    birthDate.getDate() !== day
  ) {
    return null;
  }

  const today = new Date();
  let age = today.getFullYear() - year;
  if (
    today.getMonth() < month - 1 ||
    (today.getMonth() === month - 1 && today.getDate() < day)
  ) {
    age -= 1;
  }
  return age;
}

function getDateOfBirthError(dateOfBirth: string, t: TFunction) {
  if (!dateOfBirth) return t("auth.dateRequired");
  if (dateOfBirth > getTodayDateString()) {
    return t("auth.dateFuture");
  }

  const age = getAgeFromDateOfBirth(dateOfBirth);
  if (age === null) return t("auth.dateInvalid");
  if (age < 1 || age > 120) {
    return t("auth.ageRange");
  }
  return "";
}

function getEmailError(email: string, t: TFunction) {
  const cleanEmail = email.trim();
  if (!cleanEmail) return t("auth.emailRequired");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
    return t("auth.emailInvalid");
  }
  return "";
}

export default function Register() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [state, setState] = useState("");
  const [district, setDistrict] = useState("");
  const [mandal, setMandal] = useState("");
  const [gramPanchayat, setGramPanchayat] = useState("");
  const [gender, setGender] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [states, setStates] = useState<string[]>([]);
  const [districts, setDistricts] = useState<string[]>([]);
  const [mandals, setMandals] = useState<string[]>([]);
  const [gramPanchayats, setGramPanchayats] = useState<string[]>([]);
  const [geographyLoading, setGeographyLoading] = useState(
    INITIAL_GEOGRAPHY_LOADING
  );
  const [geographyErrors, setGeographyErrors] = useState<
    Partial<Record<GeographyLevel, string>>
  >({});
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<RegistrationField, string>>
  >({});

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const districtRequestId = useRef(0);
  const mandalRequestId = useRef(0);
  const gramPanchayatRequestId = useRef(0);

  useEffect(() => {
    let active = true;

    void getGeoStates()
      .then((values) => {
        if (active) setStates(values);
      })
      .catch((err: unknown) => {
        if (active) {
          setGeographyErrors((current) => ({
            ...current,
            states: err instanceof Error
              ? `Unable to load states: ${err.message}`
              : "Unable to load states. Please try again.",
          }));
        }
      })
      .finally(() => {
        if (active) {
          setGeographyLoading((current) => ({ ...current, states: false }));
        }
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleStateChange(value: string) {
    setState(value);
    setDistrict("");
    setDistricts([]);
    setMandal("");
    setMandals([]);
    setGramPanchayat("");
    setGramPanchayats([]);
    setFieldErrors((current) => ({
      ...current,
      state: value ? undefined : current.state,
      district: undefined,
    }));
    setGeographyErrors((current) => ({
      ...current,
      districts: undefined,
      mandals: undefined,
      gramPanchayats: undefined,
    }));

    districtRequestId.current += 1;
    mandalRequestId.current += 1;
    gramPanchayatRequestId.current += 1;
    setGeographyLoading((current) => ({
      ...current,
      districts: false,
      mandals: false,
      gramPanchayats: false,
    }));
    if (!value) return;

    const requestId = ++districtRequestId.current;
    setGeographyLoading((current) => ({ ...current, districts: true }));
    try {
      const values = await getGeoDistricts(value);
      if (requestId === districtRequestId.current) setDistricts(values);
    } catch (err) {
      if (requestId === districtRequestId.current) {
        setGeographyErrors((current) => ({
          ...current,
          districts: err instanceof Error
            ? `Unable to load districts: ${err.message}`
            : "Unable to load districts. Please try again.",
        }));
      }
    } finally {
      if (requestId === districtRequestId.current) {
        setGeographyLoading((current) => ({ ...current, districts: false }));
      }
    }
  }

  async function handleDistrictChange(value: string) {
    setDistrict(value);
    setMandal("");
    setMandals([]);
    setGramPanchayat("");
    setGramPanchayats([]);
    setFieldErrors((current) => ({
      ...current,
      district: value ? undefined : current.district,
    }));
    setGeographyErrors((current) => ({
      ...current,
      mandals: undefined,
      gramPanchayats: undefined,
    }));

    mandalRequestId.current += 1;
    gramPanchayatRequestId.current += 1;
    setGeographyLoading((current) => ({
      ...current,
      mandals: false,
      gramPanchayats: false,
    }));
    if (!state || !value) return;

    const requestId = ++mandalRequestId.current;
    setGeographyLoading((current) => ({ ...current, mandals: true }));
    try {
      const values = await getGeoMandals(state, value);
      if (requestId === mandalRequestId.current) setMandals(values);
    } catch (err) {
      if (requestId === mandalRequestId.current) {
        setGeographyErrors((current) => ({
          ...current,
          mandals: err instanceof Error
            ? `Unable to load mandals: ${err.message}`
            : "Unable to load mandals. Please try again.",
        }));
      }
    } finally {
      if (requestId === mandalRequestId.current) {
        setGeographyLoading((current) => ({ ...current, mandals: false }));
      }
    }
  }

  async function handleMandalChange(value: string) {
    setMandal(value);
    setGramPanchayat("");
    setGramPanchayats([]);
    setGeographyErrors((current) => ({
      ...current,
      gramPanchayats: undefined,
    }));

    gramPanchayatRequestId.current += 1;
    setGeographyLoading((current) => ({
      ...current,
      gramPanchayats: false,
    }));
    if (!state || !district || !value) return;

    const requestId = ++gramPanchayatRequestId.current;
    setGeographyLoading((current) => ({
      ...current,
      gramPanchayats: true,
    }));
    try {
      const values = await getGeoGramPanchayats(state, district, value);
      if (requestId === gramPanchayatRequestId.current) {
        setGramPanchayats(values);
      }
    } catch (err) {
      if (requestId === gramPanchayatRequestId.current) {
        setGeographyErrors((current) => ({
          ...current,
          gramPanchayats: err instanceof Error
            ? `Unable to load gram panchayats: ${err.message}`
            : "Unable to load gram panchayats. Please try again.",
        }));
      }
    } finally {
      if (requestId === gramPanchayatRequestId.current) {
        setGeographyLoading((current) => ({
          ...current,
          gramPanchayats: false,
        }));
      }
    }
  }

  async function handleRegister(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setError("");
    setSuccess("");

    const ageNumber = getAgeFromDateOfBirth(dateOfBirth);
    const nextFieldErrors: Partial<Record<RegistrationField, string>> = {};

    if (!fullName.trim()) {
      nextFieldErrors.fullName = t("auth.enterFullName");
    }
    if (!state) {
      nextFieldErrors.state = t("auth.selectStateError");
    }
    if (!district) {
      nextFieldErrors.district = t("auth.selectDistrictError");
    }
    if (!gender) {
      nextFieldErrors.gender = t("auth.selectGenderError");
    }
    const dateOfBirthError = getDateOfBirthError(dateOfBirth, t);
    if (dateOfBirthError) {
      nextFieldErrors.dateOfBirth = dateOfBirthError;
    }
    if (!/^\d{10}$/.test(phone)) {
      nextFieldErrors.phone = t("auth.phoneInvalid");
    }
    const emailError = getEmailError(email, t);
    if (emailError) {
      nextFieldErrors.email = emailError;
    }
    if (password.length < 6) {
      nextFieldErrors.password = t("auth.passwordLength");
    }
    if (password !== confirmPassword) {
      nextFieldErrors.confirmPassword = t("auth.passwordMismatch");
    }

    setFieldErrors(nextFieldErrors);
    if (Object.keys(nextFieldErrors).length > 0 || ageNumber === null) return;

    try {
      setLoading(true);
      const cleanEmail = email.trim().toLowerCase();

      await registerWithEmail(
        fullName,
        cleanEmail,
        phone.trim().startsWith("+91") ? phone.trim() : `+91${phone.trim()}`,
        ageNumber,
        state,
        district,
        mandal || null,
        gramPanchayat || null,
        gender,
        password,
        dateOfBirth
      );

      navigate(
        `/verify-email?email=${encodeURIComponent(cleanEmail)}`,
        { replace: true }
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message.toLowerCase().includes("already registered") ||
            err.message.toLowerCase().includes("already exists")
            ? t("auth.emailAlreadyRegistered")
            : err.message.toLowerCase().includes("password")
              ? t("auth.passwordLength")
              : t("auth.registrationFailed")
          : t("auth.registrationFailed")
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="register-page">
      <style>{`
        .register-page {
          height: 100vh;
          height: 100dvh;
          min-height: 100vh;
          min-height: 100dvh;
          display: grid;
          grid-template-columns: minmax(360px, .92fr) minmax(0, 1.08fr);
          gap: 18px;
          overflow: hidden;
          padding: 24px;
          background: #f3f7f4;
          color: #17352a;
          font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        }

        .register-form-panel {
          grid-column: 2;
          grid-row: 1;
          min-width: 0;
          min-height: 0;
          overflow-y: auto;
          overscroll-behavior: contain;
          padding: clamp(18px, 3vw, 44px);
        }

        .register-shell {
          width: min(980px, 100%);
          margin: 0 auto;
        }

        .register-visual {
          grid-column: 1;
          grid-row: 1;
          position: relative;
          isolation: isolate;
          min-width: 0;
          min-height: 0;
          overflow: hidden;
          border-radius: 28px;
          background: #15583f;
          color: #fff;
        }

        .register-visual::after {
          position: absolute;
          z-index: -1;
          inset: 0;
          background:
            linear-gradient(180deg, rgb(9 53 42 / 28%) 0%, rgb(10 54 43 / 38%) 42%, rgb(8 43 37 / 82%) 100%),
            linear-gradient(90deg, rgb(15 83 60 / 42%), rgb(15 83 60 / 18%) 74%);
          content: "";
        }

        .register-visual-image {
          position: absolute;
          z-index: -2;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center;
        }

        .register-visual-content {
          position: relative;
          z-index: 1;
          height: 100%;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          justify-content: space-between;
          padding: clamp(28px, 4vw, 56px);
        }

        .register-visual-brand {
          display: inline-flex;
          align-items: center;
          gap: 12px;
          padding: 9px 16px 9px 10px;
          border: 1px solid rgb(255 255 255 / 62%);
          border-radius: 17px;
          background: rgb(255 255 255 / 94%);
          box-shadow: 0 8px 24px rgb(10 42 27 / 12%);
          color: #173d2d;
        }

        .register-visual-brand img {
          width: 58px;
          height: 36px;
          object-fit: contain;
        }

        .register-visual-brand strong {
          font-size: 16px;
          line-height: 1.1;
          letter-spacing: -.02em;
        }

        .register-visual-copy {
          max-width: 480px;
          margin: auto 0;
          padding: 72px 0 60px;
        }

        .register-visual-copy h2 {
          margin: 0;
          font-size: clamp(40px, 5vw, 66px);
          font-weight: 650;
          letter-spacing: -.055em;
          line-height: 1.04;
        }

        .register-visual-copy p {
          max-width: 390px;
          margin: 20px 0 0;
          color: rgb(255 255 255 / 87%);
          font-size: clamp(15px, 1.5vw, 18px);
          line-height: 1.7;
        }

        .register-header {
          position: relative;
          display: flex;
          min-height: 72px;
          align-items: center;
          justify-content: center;
          text-align: center;
        }

        .register-language-picker {
          position: absolute;
          top: 0;
          right: 0;
          z-index: 2;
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
          color: #183d2e;
          font-size: clamp(30px, 3vw, 38px);
          font-weight: 720;
          letter-spacing: -0.045em;
          line-height: 1.12;
        }

        .register-heading p {
          margin-top: 10px;
          color: #687970;
          font-size: 14px;
          line-height: 1.6;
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
          margin-bottom: 8px;
          color: #344f40;
          font-size: 12px;
          font-weight: 750;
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
          color: #183d2e;
          font: inherit;
          font-size: 14px;
        }

        .register-input-wrap input::placeholder {
          color: #9aa9a0;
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
          color: #9aa9a0;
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
          width: 94%;
          max-width: 520px;
          min-height: 56px;
          align-items: center;
          justify-content: center;
          gap: 10px;
          margin-top: 6px;
          border-radius: 17px;
          background: linear-gradient(105deg, var(--alakart-primary-green-hover), var(--alakart-primary-green));
          color: #fff;
          font-family: inherit;
          font-size: 14px;
          font-weight: 800;
          justify-self: center;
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

        .register-field-error {
          margin: 6px 0 0;
          color: #bf2525;
          font-size: 13px;
          line-height: 1.4;
        }

        .register-age-readout {
          margin: 6px 0 0;
          color: #63796c;
          font-size: 13px;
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
          font-size: 13px;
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

        @media (max-width: 900px) and (min-width: 761px) {
          .register-page {
            grid-template-columns: minmax(260px, .78fr) minmax(0, 1fr);
            gap: 12px;
            padding: 16px;
          }

          .register-form-panel {
            padding: 24px 18px;
          }

          .register-card {
            grid-template-columns: minmax(0, 1fr);
          }

          .register-visual-content {
            padding: 28px;
          }
        }

        @media (max-width: 760px) {
          .register-page {
            display: block;
            height: auto;
            min-height: 100vh;
            min-height: 100dvh;
            overflow: visible;
            padding: 0;
          }

          .register-form-panel {
            min-height: 100vh;
            min-height: 100dvh;
            overflow: visible;
            padding: 20px 14px 18px;
          }

          .register-visual {
            display: none;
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
            margin-bottom: 8px;
            font-size: 12px;
          }

          .register-field-row {
            display: grid;
            grid-template-columns: minmax(0, 1fr);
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
            font-size: 14px;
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
            min-height: 56px;
            margin-top: 25px;
            border-radius: 18px;
            font-size: 14px;
          }

          .register-login-link {
            font-size: 13px;
          }

          .register-footer {
            padding-top: 25px;
            font-size: 12px;
          }
        }

        @media (max-width: 360px) {
          .register-form-panel {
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

        @media (min-width: 761px) and (max-height: 720px) {
          .register-form-panel {
            padding-top: 12px;
            padding-bottom: 12px;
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
      <section className="register-form-panel" aria-label="Registration form">
        <div className="register-shell">
        <header className="register-header">
          <div className="register-language-picker">
            <LanguagePicker />
          </div>
          <button
            className="register-back"
            type="button"
            aria-label={t("auth.back")}
            onClick={() => navigate(-1)}
          >
            <ArrowLeft size={24} strokeWidth={2.2} />
          </button>
          <div className="register-heading">
            <h1>{t("auth.createAccountTitle")}</h1>
            <p>{t("auth.joinWellness")}</p>
          </div>
        </header>

        <div className="register-progress" aria-label={t("auth.registrationStep")}>
          <span />
          <p>{t("auth.profile")}</p>
        </div>

        <form className="register-card" onSubmit={handleRegister} noValidate>
          <div className="register-field">
            <label htmlFor="register-name">{t("auth.fullName")} <span>*</span></label>
            <div className="register-input-wrap">
              <UserRound aria-hidden="true" />
              <input
                id="register-name"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  setFieldErrors((current) => ({
                    ...current,
                    fullName: e.target.value.trim()
                      ? undefined
                      : current.fullName,
                  }));
                }}
                placeholder={t("auth.fullNamePlaceholder")}
                required
                disabled={loading}
                aria-invalid={Boolean(fieldErrors.fullName)}
                aria-describedby={fieldErrors.fullName ? "register-name-error" : undefined}
              />
            </div>
            {fieldErrors.fullName && (
              <p className="register-field-error" id="register-name-error" role="alert">
                {fieldErrors.fullName}
              </p>
            )}
          </div>

          <div className="register-field-row">
            <div className="register-field register-age-field">
              <label htmlFor="register-date-of-birth">{t("auth.dateOfBirth")} <span>*</span></label>
              <div className="register-input-wrap">
                <input
                  id="register-date-of-birth"
                  type="date"
                  max={getTodayDateString()}
                  value={dateOfBirth}
                  onChange={(e) => {
                    setDateOfBirth(e.target.value);
                    setFieldErrors((current) => ({
                      ...current,
                      dateOfBirth: e.target.value
                        ? getDateOfBirthError(e.target.value, t) || undefined
                        : current.dateOfBirth,
                    }));
                  }}
                  required
                  disabled={loading}
                  aria-invalid={Boolean(fieldErrors.dateOfBirth)}
                  aria-describedby={fieldErrors.dateOfBirth ? "register-date-of-birth-error" : undefined}
                />
              </div>
              {!getDateOfBirthError(dateOfBirth, t) &&
                getAgeFromDateOfBirth(dateOfBirth) !== null && (
                <p className="register-age-readout" role="status">
                  {t("auth.ageYears", { age: getAgeFromDateOfBirth(dateOfBirth) })}
                </p>
              )}
              {fieldErrors.dateOfBirth && (
                <p
                  className="register-field-error"
                  id="register-date-of-birth-error"
                  role="alert"
                >
                  {fieldErrors.dateOfBirth}
                </p>
              )}
            </div>

            <div className="register-field register-state-field">
              <label htmlFor="register-state">{t("auth.stateUnionTerritory")} <span>*</span></label>
              <div className="register-input-wrap register-select-wrap">
                <select
                  id="register-state"
                  value={state}
                  onChange={(e) => void handleStateChange(e.target.value)}
                  required
                  disabled={loading || geographyLoading.states}
                  aria-invalid={Boolean(fieldErrors.state)}
                  aria-describedby={fieldErrors.state ? "register-state-error" : undefined}
                >
                  <option value="">
                    {geographyLoading.states ? t("auth.loadingStates") : t("auth.selectState")}
                  </option>
                  {states.map((item) => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
                <ChevronDown aria-hidden="true" />
              </div>
              {geographyLoading.states && (
                <p className="register-age-readout" role="status">{t("auth.loadingStates")}</p>
              )}
              {geographyErrors.states && (
                <p className="register-field-error" role="alert">
                  {geographyErrors.states}
                </p>
              )}
              {fieldErrors.state && (
                <p className="register-field-error" id="register-state-error" role="alert">
                  {fieldErrors.state}
                </p>
              )}
            </div>
          </div>

          <div className="register-field">
            <label htmlFor="register-district">{t("auth.district")} <span>*</span></label>
            <div className="register-input-wrap register-select-wrap">
              <select
                id="register-district"
                value={district}
                onChange={(e) => void handleDistrictChange(e.target.value)}
                required
                disabled={!state || loading || geographyLoading.districts}
                aria-invalid={Boolean(fieldErrors.district)}
                aria-describedby={
                  fieldErrors.district ? "register-district-error" : undefined
                }
              >
                <option value="">
                  {geographyLoading.districts
                    ? t("auth.loadingDistricts")
                    : state
                      ? t("auth.selectDistrict")
                      : t("auth.selectStateFirst")}
                </option>
                {districts.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
              <ChevronDown aria-hidden="true" />
            </div>
            {geographyLoading.districts && (
              <p className="register-age-readout" role="status">{t("auth.loadingDistricts")}</p>
            )}
            {geographyErrors.districts && (
              <p className="register-field-error" role="alert">
                {geographyErrors.districts}
              </p>
            )}
            {fieldErrors.district && (
              <p
                className="register-field-error"
                id="register-district-error"
                role="alert"
              >
                {fieldErrors.district}
              </p>
            )}
          </div>

          <div className="register-field">
            <label htmlFor="register-mandal">{t("auth.mandal")} <span>({t("auth.optional")})</span></label>
            <div className="register-input-wrap register-select-wrap">
              <select
                id="register-mandal"
                value={mandal}
                onChange={(e) => void handleMandalChange(e.target.value)}
                disabled={!district || loading || geographyLoading.mandals}
              >
                <option value="">
                  {geographyLoading.mandals
                    ? t("auth.loadingMandals")
                    : district
                      ? t("auth.selectMandalOptional")
                      : t("auth.selectDistrictFirst")}
                </option>
                {mandals.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
              <ChevronDown aria-hidden="true" />
            </div>
            {geographyLoading.mandals && (
              <p className="register-age-readout" role="status">{t("auth.loadingMandals")}</p>
            )}
            {geographyErrors.mandals && (
              <p className="register-field-error" role="alert">
                {geographyErrors.mandals}
              </p>
            )}
          </div>

          <div className="register-field">
            <label htmlFor="register-gram-panchayat">
              {t("auth.gramaPanchayat")} <span>({t("auth.optional")})</span>
            </label>
            <div className="register-input-wrap register-select-wrap">
              <select
                id="register-gram-panchayat"
                value={gramPanchayat}
                onChange={(e) => setGramPanchayat(e.target.value)}
                disabled={!mandal || loading || geographyLoading.gramPanchayats}
              >
                <option value="">
                  {geographyLoading.gramPanchayats
                    ? t("auth.loadingGramPanchayats")
                    : mandal
                      ? t("auth.selectGramPanchayatOptional")
                      : t("auth.selectMandalFirst")}
                </option>
                {gramPanchayats.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
              <ChevronDown aria-hidden="true" />
            </div>
            {geographyLoading.gramPanchayats && (
              <p className="register-age-readout" role="status">
                {t("auth.loadingGramPanchayats")}
              </p>
            )}
            {geographyErrors.gramPanchayats && (
              <p className="register-field-error" role="alert">
                {geographyErrors.gramPanchayats}
              </p>
            )}
          </div>

          <div className="register-field">
            <label htmlFor="register-phone">{t("auth.phoneNumber")} <span>*</span></label>
            <div className="register-input-wrap register-phone-wrap">
              <span className="register-country-code" aria-hidden="true">
                <span>🇮🇳</span> +91
              </span>
              <input
                id="register-phone"
                type="tel"
                autoComplete="tel-national"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setFieldErrors((current) => ({
                    ...current,
                    phone: /^\d{10}$/.test(e.target.value)
                      ? undefined
                      : current.phone,
                  }));
                }}
                inputMode="numeric"
                placeholder={t("auth.phonePlaceholder")}
                required
                disabled={loading}
                aria-invalid={Boolean(fieldErrors.phone)}
                aria-describedby={fieldErrors.phone ? "register-phone-error" : undefined}
              />
            </div>
            {fieldErrors.phone && (
              <p className="register-field-error" id="register-phone-error" role="alert">
                {fieldErrors.phone}
              </p>
            )}
          </div>

          <div className="register-field">
            <label htmlFor="register-email">{t("auth.emailAddress")} <span>*</span></label>
            <div className="register-input-wrap">
              <Mail aria-hidden="true" />
              <input
                id="register-email"
                type="text"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setFieldErrors((current) => ({
                    ...current,
                    email: e.target.value ? getEmailError(e.target.value, t) || undefined : current.email,
                  }));
                }}
                placeholder={t("auth.emailPlaceholder")}
                required
                disabled={loading}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? "register-email-error" : undefined}
              />
            </div>
            {fieldErrors.email && (
              <p className="register-field-error" id="register-email-error" role="alert">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div className="register-field register-gender-field">
            <label htmlFor="register-gender">{t("auth.gender")} <span>*</span></label>
            <div className="register-input-wrap register-select-wrap">
              <select
                id="register-gender"
                value={gender}
                onChange={(e) => {
                  setGender(e.target.value);
                  setFieldErrors((current) => ({
                    ...current,
                    gender: e.target.value ? undefined : current.gender,
                  }));
                }}
                required
                disabled={loading}
                aria-invalid={Boolean(fieldErrors.gender)}
                aria-describedby={fieldErrors.gender ? "register-gender-error" : undefined}
              >
                <option value="">{t("auth.selectGender")}</option>
                <option value="male">{t("auth.male")}</option>
                <option value="female">{t("auth.female")}</option>
                <option value="other">{t("auth.other")}</option>
                <option value="prefer_not_to_say">{t("auth.preferNotToSay")}</option>
              </select>
              <ChevronDown aria-hidden="true" />
            </div>
            {fieldErrors.gender && (
              <p className="register-field-error" id="register-gender-error" role="alert">
                {fieldErrors.gender}
              </p>
            )}
          </div>

          <div className="register-field">
            <label htmlFor="register-password">{t("auth.password")} <span>*</span></label>
            <div className="register-input-wrap">
              <LockKeyhole aria-hidden="true" />
              <input
                id="register-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setFieldErrors((current) => ({
                    ...current,
                    password:
                      e.target.value.length >= 6 ? undefined : current.password,
                    confirmPassword:
                      confirmPassword && e.target.value !== confirmPassword
                        ? t("auth.passwordMismatch")
                        : undefined,
                  }));
                }}
                placeholder={t("auth.passwordPlaceholder")}
                minLength={6}
                required
                disabled={loading}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={fieldErrors.password ? "register-password-error" : undefined}
              />
              <button
                className="register-visibility"
                type="button"
                aria-label={showPassword ? t("auth.hidePassword") : t("auth.showPassword")}
                onClick={() => setShowPassword((visible) => !visible)}
              >
                {showPassword ? <EyeOff /> : <Eye />}
              </button>
            </div>
            {fieldErrors.password && (
              <p className="register-field-error" id="register-password-error" role="alert">
                {fieldErrors.password}
              </p>
            )}
          </div>

          <div className="register-field">
            <label htmlFor="register-confirm-password">{t("auth.confirmPassword")} <span>*</span></label>
            <div className="register-input-wrap">
              <Shield aria-hidden="true" />
              <input
                id="register-confirm-password"
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setFieldErrors((current) => ({
                    ...current,
                    confirmPassword:
                      e.target.value === password
                        ? undefined
                        : current.confirmPassword,
                  }));
                }}
                placeholder={t("auth.confirmPasswordPlaceholder")}
                minLength={6}
                required
                disabled={loading}
                aria-invalid={Boolean(fieldErrors.confirmPassword)}
                aria-describedby={
                  fieldErrors.confirmPassword
                    ? "register-confirm-password-error"
                    : undefined
                }
              />
              <button
                className="register-visibility"
                type="button"
                aria-label={showConfirmPassword ? t("auth.hidePassword") : t("auth.showPassword")}
                onClick={() => setShowConfirmPassword((visible) => !visible)}
              >
                {showConfirmPassword ? <EyeOff /> : <Eye />}
              </button>
            </div>
            {fieldErrors.confirmPassword && (
              <p
                className="register-field-error"
                id="register-confirm-password-error"
                role="alert"
              >
                {fieldErrors.confirmPassword}
              </p>
            )}
          </div>

          {error && <div className="register-error" role="alert">{error}</div>}
          {success && <div className="register-success" role="status">{success}</div>}

          <button className="register-submit" type="submit" disabled={loading}>
            {loading ? t("auth.registrationLoading") : <>{t("auth.createAccountTitle")} <ArrowRight aria-hidden="true" /></>}
          </button>

          <div className="register-login-link">
            {t("auth.alreadyHaveAccount")} <Link to="/login">{t("auth.signIn")}</Link>
          </div>
        </form>

        <footer className="register-footer">© 2026 Alakart Bio Pharma Pvt. Ltd.</footer>
      </div>
      </section>
      <aside className="register-visual" aria-labelledby="register-visual-heading">
        <img
          className="register-visual-image"
          src="/assets/registration-healthcare.jpg"
          alt="Indian female doctor wearing a white coat and stethoscope"
        />
        <div className="register-visual-content">
          <div className="register-visual-brand">
            <img src={brandLogo} alt="Alakart" />
            <strong>Alakart</strong>
          </div>
          <div className="register-visual-copy">
            <h2 id="register-visual-heading">Join Alakart</h2>
            <p>Your trusted partner for health and everyday wellness.</p>
          </div>
        </div>
      </aside>
    </div>
  );
}
