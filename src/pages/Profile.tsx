import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  Activity,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Droplet,
  Map,
  MapPin,
  Languages,
  LogOut,
  MessageCircle,
  Phone,
  Send,
  ShieldCheck,
  SquarePen,
  UserRound,
  Wind,
  X,
  type LucideIcon,
} from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../context/AuthContext";
import ProfileSupportTickets from "../components/ProfileSupportTickets";
import {
  getUserProfile,
  updateUserProfile,
  updatePreferredLanguage,
  type EditableUserProfileFields,
} from "../services/homeService";
import { formatDosha } from "../services/doshaAssessment";
import type { UserProfile } from "../types/home";
import abpLogo from "../assets/abp-logo.png";
import i18n, { markLanguagePreferenceChanged } from "../i18n";

const APP_VERSION = "0.0.0";
const CURRENT_YEAR = new Date().getFullYear();

const LANGUAGES = [
  { code: "en", native: "English", region: "All India" },
  { code: "hi", native: "हिन्दी", region: "North India" },
  { code: "ta", native: "தமிழ்", region: "Tamil Nadu" },
  { code: "te", native: "తెలుగు", region: "Andhra Pradesh" },
  { code: "kn", native: "ಕನ್ನಡ", region: "Karnataka" },
  { code: "ml", native: "മലയാളം", region: "Kerala" },
  { code: "bn", native: "বাংলা", region: "Bengal" },
  { code: "mr", native: "मराठी", region: "Maharashtra" },
  { code: "gu", native: "ગુજરાતી", region: "Gujarat" },
  { code: "as", native: "অসমীয়া", region: "Assam" },
  { code: "or", native: "ଓଡ଼ିଆ", region: "Odisha" },
] as const;

export default function Profile() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, signOut } = useAuth();
  const { t } = useTranslation();
  const backTo = getProfileReturnPath(location.state);
  const userId = user?.id;
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [signOutError, setSignOutError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [isEditing, setIsEditing] = useState(false);
  const [supportView, setSupportView] = useState<"raise" | "list" | null>(
    () => (shouldOpenSupportTickets(location.state) ? "list" : null),
  );
  const [showLanguages, setShowLanguages] = useState(false);
  const [languageSaving, setLanguageSaving] = useState(false);
  const [languageError, setLanguageError] = useState("");

  useEffect(() => {
    let isCurrent = true;

    async function loadProfile() {
      if (!userId) {
        setProfile(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setLoadError("");

      try {
        const userProfile = await getUserProfile(userId);
        if (isCurrent) setProfile(userProfile);
      } catch (error) {
        if (!isCurrent) return;
        console.error("Profile load error:", error);
        setLoadError(
          error instanceof Error
            ? error.message
            : "Unable to load your profile. Please try again."
        );
      } finally {
        if (isCurrent) setLoading(false);
      }
    }

    void loadProfile();

    return () => {
      isCurrent = false;
    };
  }, [userId, retryCount]);

  const currentLanguage =
    LANGUAGES.find((language) => language.code === i18n.resolvedLanguage) ??
    LANGUAGES.find((language) => language.code === i18n.language) ??
    LANGUAGES[0];

  async function handleLanguageSelect(language: (typeof LANGUAGES)[number]) {
    if (!userId) {
      setLanguageError(t("profile.languageSaveError"));
      return;
    }

    markLanguagePreferenceChanged();
    const previousLanguage = currentLanguage.code;
    setLanguageSaving(true);
    setLanguageError("");

    try {
      await i18n.changeLanguage(language.code);
      window.localStorage.setItem("user-language", language.code);
      const savedLanguage = await updatePreferredLanguage(
        userId,
        language.code
      );
      setProfile((currentProfile) =>
        currentProfile
          ? { ...currentProfile, preferred_language: savedLanguage }
          : currentProfile
      );
      setShowLanguages(false);
    } catch (error) {
      console.error("Language preference update failed:", error);
      try {
        await i18n.changeLanguage(previousLanguage);
        window.localStorage.setItem("user-language", previousLanguage);
      } catch (restoreError) {
        console.error("Unable to restore the previous language preference:", restoreError);
      }
      setLanguageError(t("profile.languageSaveError"));
    } finally {
      setLanguageSaving(false);
    }
  }

  const metadataName = user?.user_metadata?.full_name;
  const displayName =
    profile?.full_name?.trim() ||
    (typeof metadataName === "string" ? metadataName.trim() : "") ||
    "Your Profile";
  const avatarInitial = (
    profile?.full_name?.trim() ||
    (typeof metadataName === "string" ? metadataName.trim() : "") ||
    user?.email?.trim() ||
    "?"
  )
    .charAt(0)
    .toUpperCase();

  async function handleSignOut() {
    setSigningOut(true);
    setSignOutError("");

    try {
      await signOut();
    } catch (error) {
      console.error("Sign out failed:", error);
      setSignOutError(
        error instanceof Error
          ? error.message
          : "Unable to sign out. Please try again."
      );
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <>
      <style>{`
        .profile-page {
          min-height: 100vh;
          padding: 20px clamp(16px, 2.4vw, 30px) 48px;
          background: #edf4ef;
        }
        .profile-edit-screen {
          position: fixed;
          inset: 0;
          z-index: 100;
          display: flex;
          flex-direction: column;
          background: #f3f8f4;
          color: #17352a;
        }
        .profile-edit-header {
          display: flex;
          min-height: 90px;
          align-items: center;
          gap: 16px;
          padding: 14px max(20px, calc((100vw - 980px) / 2));
          border-bottom: 1px solid #e6ece7;
          background: white;
        }
        .profile-edit-heading-icon {
          display: grid;
          width: 56px;
          height: 56px;
          flex: 0 0 56px;
          place-items: center;
          border-radius: 16px;
          background: #e6f1e8;
          color: #176238;
        }
        .profile-edit-heading-copy {
          min-width: 0;
        }
        .profile-edit-heading-copy h1 {
          color: #17352a;
          font-size: clamp(24px, 3vw, 32px);
          font-weight: 750;
        }
        .profile-edit-heading-copy p {
          overflow: hidden;
          margin-top: 5px;
          color: #60766a;
          font-size: 15px;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .profile-edit-close {
          display: grid;
          width: 44px;
          height: 44px;
          flex: 0 0 44px;
          place-items: center;
          margin-left: auto;
          border-radius: 50%;
          background: #f1f5f1;
          color: #263d31;
          cursor: pointer;
        }
        .profile-edit-close:hover {
          background: #e6efe7;
        }
        .profile-edit-content {
          width: min(920px, 100%);
          flex: 1;
          align-self: center;
          overflow-y: auto;
          padding: 24px 22px 32px;
        }
        .profile-edit-section {
          margin-bottom: 24px;
        }
        .profile-edit-section h2 {
          display: flex;
          align-items: center;
          gap: 10px;
          margin: 0 0 16px;
          color: #1b3c2b;
          font-size: 19px;
          font-weight: 750;
        }
        .profile-edit-section h2 svg {
          flex: 0 0 auto;
          color: #276a40;
        }
        .profile-edit-card {
          padding: 24px;
          border: 1px solid #e3ebe5;
          border-radius: 20px;
          background: white;
          box-shadow: 0 5px 16px rgba(25, 61, 39, .09);
        }
        .profile-edit-form-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 18px 20px;
        }
        .profile-edit-field-wide {
          grid-column: 1 / -1;
        }
        .profile-edit-field-label {
          display: block;
          margin-bottom: 9px;
          color: #52695d;
          font-size: 14px;
          font-weight: 600;
        }
        .profile-edit-required {
          color: #b23238;
        }
        .profile-edit-control {
          display: flex;
          min-height: 52px;
          align-items: center;
          gap: 10px;
          padding: 0 14px;
          border: 1px solid #dfe7e0;
          border-radius: 14px;
          background: #f8faf8;
          color: #8aa091;
        }
        .profile-edit-control:focus-within {
          border-color: #77a984;
          box-shadow: 0 0 0 3px rgba(54, 118, 71, .1);
        }
        .profile-edit-control svg {
          flex: 0 0 auto;
        }
        .profile-edit-control input {
          width: 100%;
          min-width: 0;
          border: 0;
          outline: 0;
          background: transparent;
          color: #20382c;
          font: inherit;
          font-size: 15px;
        }
        .profile-edit-date-fields {
          display: grid;
          grid-template-columns: .8fr .8fr 1.2fr;
          gap: 10px;
        }
        .profile-edit-date-fields input {
          width: 100%;
          min-width: 0;
          min-height: 52px;
          border: 1px solid #dfe7e0;
          border-radius: 14px;
          outline: 0;
          background: #f8faf8;
          color: #20382c;
          font: inherit;
          font-size: 15px;
          text-align: center;
        }
        .profile-edit-date-fields input:focus {
          border-color: #77a984;
          box-shadow: 0 0 0 3px rgba(54, 118, 71, .1);
        }
        .profile-edit-footer {
          flex: 0 0 auto;
          padding: 14px 22px 18px;
          border-top: 1px solid #edf1ed;
          background: rgba(255, 255, 255, .98);
          box-shadow: 0 -5px 18px rgba(25, 61, 39, .05);
          text-align: center;
        }
        .profile-edit-save-note {
          margin-bottom: 10px;
          color: #7a8e82;
          font-size: 13px;
        }
        .profile-edit-success,
        .profile-edit-error {
          width: min(900px, 100%);
          margin: 0 auto 10px;
          padding: 9px 12px;
          border-radius: 10px;
          font-size: 14px;
          text-align: left;
        }
        .profile-edit-success {
          background: #edf7ee;
          color: #176238;
        }
        .profile-edit-error {
          background: #fff2f2;
          color: #a52c2c;
        }
        .profile-edit-save {
          display: flex;
          width: min(820px, 100%);
          min-height: 52px;
          align-items: center;
          justify-content: center;
          gap: 10px;
          margin: 0 auto;
          border-radius: 13px;
          background: #176238;
          color: white;
          font-size: 15px;
          font-weight: 750;
        }
        .profile-edit-save:disabled {
          cursor: not-allowed;
          opacity: .58;
        }
        .profile-edit-cancel {
          margin-top: 13px;
          padding: 8px 14px;
          background: transparent;
          color: #52695d;
          font-size: 14px;
          cursor: pointer;
        }
        .profile-edit-cancel:hover {
          color: #17352a;
        }
        .profile-shell {
          width: min(1180px, 100%);
          margin: 0 auto;
        }
        .profile-back {
          display: inline-flex;
          min-height: 44px;
          align-items: center;
          gap: 8px;
          margin-bottom: 22px;
          padding: 0 13px;
          border: 1px solid #e1e8df;
          border-radius: 12px;
          background: white;
          box-shadow: 0 3px 10px rgba(20, 55, 34, .06);
          color: var(--alakart-primary-green);
          font-size: 14px;
          font-weight: 700;
          cursor: pointer;
        }
        .profile-back:hover {
          background: #f7faf7;
        }
        .profile-back:focus-visible {
          outline: 2px solid var(--alakart-primary-green);
          outline-offset: 3px;
        }
        .profile-heading {
          margin-bottom: 22px;
        }
        .profile-heading h1 {
          color: #17352a;
          font-size: clamp(28px, 3vw, 36px);
          font-weight: 750;
          letter-spacing: -.03em;
        }
        .profile-heading p {
          margin-top: 6px;
          color: #6b8175;
          font-size: 15px;
        }
        .profile-hero {
          display: flex;
          align-items: center;
          gap: 24px;
          padding: clamp(24px, 3vw, 34px);
          border: 1px solid #d6e8d9;
          border-radius: 22px;
          background: linear-gradient(115deg, #e1f3e5, #afd9b6);
          box-shadow: 0 10px 24px rgba(24, 67, 39, .12);
        }
        .profile-avatar {
          display: grid;
          width: 96px;
          height: 96px;
          flex: 0 0 96px;
          place-items: center;
          border: 1px solid #e8eee8;
          border-radius: 50%;
          background: white;
          box-shadow: 0 4px 12px rgba(20, 55, 34, .1);
          color: #176238;
          font-size: 40px;
          font-weight: 750;
        }
        .profile-identity {
          min-width: 0;
          flex: 1;
        }
        .profile-identity h2 {
          overflow-wrap: anywhere;
          color: #17352a;
          font-size: clamp(25px, 3vw, 34px);
          font-weight: 750;
          letter-spacing: -.025em;
        }
        .profile-phone {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-top: 7px;
          color: #60766a;
          font-size: 15px;
        }
        .profile-id {
          display: inline-flex;
          align-items: center;
          margin-top: 12px;
          padding: 7px 15px;
          border-radius: 999px;
          background: rgba(91, 157, 103, .2);
          color: #245c37;
          font-size: 12px;
          font-weight: 750;
          letter-spacing: .16em;
        }
        .profile-stats {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          margin-top: 20px;
        }
        .profile-stat {
          display: inline-flex;
          min-height: 40px;
          align-items: center;
          gap: 8px;
          padding: 9px 14px;
          border: 1px solid rgba(255, 255, 255, .72);
          border-radius: 999px;
          background: rgba(255, 255, 255, .78);
          color: #28673f;
          font-size: 14px;
          font-weight: 700;
        }
        .profile-stat-blood {
          color: #b4313a;
        }
        .profile-stat-dosha {
          color: #309fc3;
        }
        .profile-loading,
        .profile-error {
          margin-top: 16px;
          padding: 13px 16px;
          border-radius: 12px;
          background: white;
          color: #64736d;
        }
        .profile-error {
          color: #a52c2c;
        }
        .profile-retry {
          margin-left: 12px;
          padding: 7px 12px;
          border-radius: 8px;
          background: #0c4220;
          color: white;
          font-weight: 700;
        }
        .profile-sections {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          align-items: start;
          gap: 24px;
          margin-top: 28px;
        }
        .profile-section-account {
          grid-column: 1;
          grid-row: 1;
        }
        .profile-section-preferences {
          grid-column: 2;
          grid-row: 1;
        }
        .profile-section h2 {
          margin: 0 0 13px;
          color: #86a091;
          font-size: 12px;
          font-weight: 800;
          letter-spacing: .16em;
          text-transform: uppercase;
        }
        .profile-section-support {
          grid-column: 1 / -1;
        }
        .profile-menu-card {
          overflow: hidden;
          border: 1px solid #e2eae4;
          border-radius: 18px;
          background: white;
          box-shadow: 0 5px 16px rgba(25, 61, 39, .07);
        }
        .profile-menu-row {
          display: flex;
          min-height: 86px;
          align-items: center;
          gap: 14px;
          padding: 16px 20px;
        }
        .profile-menu-row-button {
          width: 100%;
          border: 0;
          background: transparent;
          color: inherit;
          font: inherit;
          text-align: left;
          cursor: pointer;
        }
        .profile-menu-row-button:hover {
          background: #fbfdfb;
        }
        .profile-menu-row-button:focus-visible {
          outline: 2px solid #4f8d60;
          outline-offset: -3px;
        }
        .profile-menu-row + .profile-menu-row {
          border-top: 1px solid #e8eee9;
        }
        .profile-menu-icon {
          display: grid;
          width: 40px;
          height: 40px;
          flex: 0 0 40px;
          place-items: center;
          border-radius: 50%;
          background: #eef6ef;
          color: #176238;
        }
        .profile-menu-icon-telegram {
          background: #e9f6fc;
          color: #138fc0;
        }
        .profile-menu-copy {
          min-width: 0;
          flex: 1;
        }
        .profile-menu-title {
          display: block;
          color: #20382c;
          font-size: 16px;
          font-weight: 650;
          line-height: 1.3;
        }
        .profile-menu-description {
          display: block;
          margin-top: 5px;
          color: #687d71;
          font-size: 13px;
          line-height: 1.45;
          overflow-wrap: anywhere;
        }
        .profile-menu-chevron {
          flex: 0 0 auto;
          color: #8ca397;
        }
        .profile-language-options {
          border-top: 1px solid #e8eee9;
          background: #fafcfa;
        }
        .profile-language-option {
          display: grid;
          width: 100%;
          grid-template-columns: minmax(0, 1.4fr) auto minmax(0, 1fr) 20px;
          align-items: center;
          gap: 12px;
          padding: 13px 22px 13px 78px;
          border: 0;
          border-bottom: 1px solid #e8eee9;
          background: transparent;
          color: #20382c;
          font: inherit;
          text-align: left;
          cursor: pointer;
        }
        .profile-language-option:last-child {
          border-bottom: 0;
        }
        .profile-language-option:hover:not(:disabled) {
          background: #f3f8f3;
        }
        .profile-language-option:focus-visible {
          outline: 2px solid #4f8d60;
          outline-offset: -3px;
        }
        .profile-language-option.is-selected {
          background: #eef6ef;
          color: #176238;
        }
        .profile-language-option:disabled {
          cursor: wait;
          opacity: .7;
        }
        .profile-language-name {
          font-weight: 650;
        }
        .profile-language-code {
          color: #687d71;
          font-size: 13px;
          font-variant: small-caps;
        }
        .profile-language-region {
          color: #687d71;
          font-size: 14px;
        }
        .profile-language-check {
          color: #176238;
        }
        .profile-language-status,
        .profile-language-error {
          margin: 0;
          padding: 9px 22px 9px 78px;
          font-size: 14px;
        }
        .profile-language-status {
          color: #60766a;
        }
        .profile-language-error {
          color: #a52c2c;
        }
        .profile-footer {
          margin-top: 32px;
          text-align: center;
        }
        .profile-sign-out {
          display: flex;
          width: min(100%, 600px);
          min-height: 48px;
          margin: 0 auto;
          align-items: center;
          justify-content: center;
          gap: 8px;
          border: 1px solid #f1d0d2;
          border-radius: 14px;
          background: #fff4f4;
          color: #b23238;
          font-size: 15px;
          font-weight: 750;
          cursor: pointer;
          transition: background .15s ease, transform .15s ease;
        }
        .profile-sign-out:hover:not(:disabled) {
          background: #ffe9e9;
          transform: translateY(-1px);
        }
        .profile-sign-out:disabled {
          cursor: wait;
          opacity: .7;
        }
        .profile-sign-out-error {
          margin-top: 10px;
          color: #a52c2c;
          font-size: 14px;
        }
        .profile-brand {
          display: flex;
          flex-direction: column;
          align-items: center;
          margin-top: 40px;
        }
        .profile-brand img {
          width: min(225px, 60%);
          height: auto;
          object-fit: contain;
          mix-blend-mode: multiply;
        }
        .profile-brand-tagline {
          margin-top: 10px;
          color: #52695d;
          font-size: 16px;
        }
        .profile-version {
          margin-top: 15px;
          color: #8da597;
          font-size: 13px;
        }
        @media (min-width: 900px) {
          .profile-section-support .profile-menu-card {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
          .profile-section-support .profile-menu-row + .profile-menu-row {
            border-top: 0;
          }
          .profile-section-support .profile-menu-row:nth-child(even) {
            border-left: 1px solid #e8eee9;
          }
          .profile-section-support .profile-menu-row:nth-child(n + 3) {
            border-top: 1px solid #e8eee9;
          }
        }
        @media (max-width: 700px) {
          .profile-language-option {
            grid-template-columns: minmax(0, 1fr) auto 20px;
            gap: 7px 10px;
            padding: 12px 16px 12px 68px;
          }
          .profile-language-region {
            grid-column: 1;
            grid-row: 2;
            font-size: 12px;
          }
          .profile-language-code {
            grid-column: 2;
            grid-row: 1;
          }
          .profile-language-check {
            grid-column: 3;
            grid-row: 1 / span 2;
          }
          .profile-language-status,
          .profile-language-error {
            padding-right: 16px;
            padding-left: 68px;
          }
          .profile-edit-header {
            min-height: 82px;
            gap: 10px;
            padding: 12px 14px;
          }
          .profile-edit-heading-icon {
            width: 46px;
            height: 46px;
            flex-basis: 46px;
            border-radius: 13px;
          }
          .profile-edit-heading-copy h1 {
            font-size: 20px;
          }
          .profile-edit-heading-copy p {
            max-width: 55vw;
            font-size: 12px;
          }
          .profile-edit-close {
            width: 40px;
            height: 40px;
            flex-basis: 40px;
          }
          .profile-edit-content {
            padding: 18px 14px 24px;
          }
          .profile-edit-section h2 {
            font-size: 17px;
          }
          .profile-edit-card {
            padding: 18px 16px;
            border-radius: 16px;
          }
          .profile-edit-form-grid {
            grid-template-columns: 1fr;
            gap: 15px;
          }
          .profile-edit-field-wide {
            grid-column: auto;
          }
          .profile-edit-control,
          .profile-edit-date-fields input {
            min-height: 50px;
          }
          .profile-edit-footer {
            padding: 14px 16px max(18px, env(safe-area-inset-bottom));
          }
          .profile-edit-save {
            min-height: 50px;
            font-size: 15px;
          }
          .profile-page {
            padding: 18px 16px 42px;
          }
          .profile-heading {
            margin-bottom: 18px;
          }
          .profile-hero {
            align-items: flex-start;
            gap: 17px;
            padding: 22px 18px;
            border-radius: 22px;
          }
          .profile-avatar {
            width: 78px;
            height: 78px;
            flex-basis: 78px;
            font-size: 34px;
          }
          .profile-phone {
            font-size: 15px;
          }
          .profile-id {
            padding: 7px 11px;
            font-size: 11px;
            letter-spacing: .1em;
          }
          .profile-stats {
            gap: 7px;
            margin-top: 15px;
          }
          .profile-stat {
            min-height: 36px;
            gap: 6px;
            padding: 7px 10px;
            font-size: 13px;
          }
          .profile-sections {
            grid-template-columns: 1fr;
            gap: 23px;
            margin-top: 27px;
          }
          .profile-section-account,
          .profile-section-preferences,
          .profile-section-support {
            grid-column: auto;
            grid-row: auto;
          }
          .profile-menu-row {
            min-height: 82px;
            gap: 13px;
            padding: 15px 16px;
          }
          .profile-menu-title {
            font-size: 16px;
          }
          .profile-menu-description {
            font-size: 13px;
          }
        }
        @media (max-width: 420px) {
          .profile-hero {
            flex-direction: column;
          }
        }
      `}</style>

      {isEditing ? (
        <EditProfileScreen
          profile={profile}
          userId={userId ?? null}
          onSaved={setProfile}
          onClose={() => setIsEditing(false)}
        />
      ) : (
      <main className="profile-page">
        <div className="profile-shell">
          <button
            className="profile-back"
            type="button"
            onClick={() => navigate(backTo)}
          >
            <ArrowLeft size={19} aria-hidden="true" />
            {t("common.back")}
          </button>
          <header className="profile-heading">
            <h1>{t("settings.profile")}</h1>
            <p>Manage your profile and account preferences.</p>
          </header>

          <section className="profile-hero" aria-label="Profile summary">
            <div className="profile-avatar" aria-hidden="true">
              {avatarInitial}
            </div>
            <div className="profile-identity">
              <h2>{displayName}</h2>
              <p className="profile-phone">
                <Phone size={17} aria-hidden="true" />
                {profile?.phone || "Mobile number not available"}
              </p>
              <div className="profile-id">
                {profile?.alakart_id || "Alakart ID not available"}
              </div>
              <div className="profile-stats">
                <span className="profile-stat">
                  <UserRound size={18} aria-hidden="true" />
                  {profile?.age != null ? `${profile.age} Yrs` : "Age unavailable"}
                </span>
                <span className="profile-stat profile-stat-blood">
                  <Droplet size={18} aria-hidden="true" />
                  {profile?.blood_group || "Blood group unavailable"}
                </span>
                <span className="profile-stat profile-stat-dosha">
                  <Wind size={18} aria-hidden="true" />
                  {profile?.primary_dosha
                    ? formatDosha(profile.primary_dosha)
                    : "Dosha unavailable"}
                </span>
              </div>
            </div>
          </section>

          {loading && (
            <p className="profile-loading" role="status">
              Loading your profile…
            </p>
          )}
          {loadError && (
            <div className="profile-error" role="alert">
              {loadError}
              <button
                className="profile-retry"
                type="button"
                onClick={() => setRetryCount((count) => count + 1)}
              >
                Try again
              </button>
            </div>
          )}

          <div className="profile-sections">
            <SettingsSection
              title={t("settings.preferencesSection")}
              className="profile-section-preferences"
            >
              <SettingsRow
                icon={Languages}
                title={t("settings.language")}
                description={`${currentLanguage.native} (${currentLanguage.code}) · ${currentLanguage.region}`}
                expanded={showLanguages}
                ariaControls="profile-language-options"
                onClick={() => setShowLanguages((showing) => !showing)}
              />
              <div
                className="profile-language-options"
                id="profile-language-options"
                role="group"
                aria-label={t("settings.language")}
                hidden={!showLanguages}
              >
                {LANGUAGES.map((language) => {
                  const selected = language.code === currentLanguage.code;

                  return (
                    <button
                      className={`profile-language-option${selected ? " is-selected" : ""}`}
                      key={language.code}
                      type="button"
                      aria-pressed={selected}
                      disabled={languageSaving}
                      onClick={() => void handleLanguageSelect(language)}
                    >
                      <span className="profile-language-name">
                        {language.native}
                      </span>
                      <span className="profile-language-code">
                        {language.code}
                      </span>
                      <span className="profile-language-region">
                        {language.region}
                      </span>
                      {selected && (
                        <CheckCircle2
                          className="profile-language-check"
                          size={18}
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
              {languageSaving && (
                <p className="profile-language-status" role="status">
                  {t("profile.savingLanguage", "Saving language…")}
                </p>
              )}
              {languageError && (
                <p className="profile-language-error" role="alert">
                  {languageError}
                </p>
              )}
              <SettingsRow
                icon={Send}
                iconClassName="profile-menu-icon-telegram"
                title="Telegram Alerts"
                description="Telegram alert settings unavailable in web app"
              />
            </SettingsSection>

            <SettingsSection
              title={t("settings.accountSection")}
              className="profile-section-account"
            >
              <SettingsRow
                icon={SquarePen}
                title={t("settings.editProfile")}
                description="Manage your identity and details"
                onClick={() => setIsEditing(true)}
              />
              <SettingsRow
                icon={Activity}
                title="Dosha Assessment"
                description={
                  profile?.primary_dosha
                    ? `Your Dosha: ${formatDosha(profile.primary_dosha)}`
                    : "Discover your mind-body constitution"
                }
                onClick={() =>
                  navigate("/dosha-assessment", {
                    state: { from: "/profile" },
                  })
                }
              />
              <SettingsRow
                icon={ShieldCheck}
                title={t("settings.privacyData")}
                description="Learn how your information is handled"
                onClick={() =>
                  navigate("/privacy-data", {
                    state: { from: location.pathname },
                  })
                }
              />
            </SettingsSection>

            <SettingsSection
              title={t("settings.supportSection")}
              className="profile-section-support"
            >
              <SettingsRow
                icon={SquarePen}
                title="Raise a Ticket"
                description="Get help from our support team"
                onClick={() => setSupportView("raise")}
              />
              <SettingsRow
                icon={MessageCircle}
                title="My Tickets"
                description="View your support requests"
                onClick={() => setSupportView("list")}
              />
              <SettingsRow
                icon={CircleHelp}
                title={t("settings.helpFaq")}
                description="Find answers to common questions"
                onClick={() =>
                  navigate("/help-faq", {
                    state: { from: location.pathname },
                  })
                }
              />
              <SettingsRow
                icon={Phone}
                title={t("settings.contactUs")}
                description="View support contact information"
                onClick={() =>
                  navigate("/contact-us", {
                    state: { from: location.pathname },
                  })
                }
              />
            </SettingsSection>
          </div>

          <footer className="profile-footer">
            <button
              className="profile-sign-out"
              type="button"
              onClick={() => void handleSignOut()}
              disabled={signingOut}
            >
              <LogOut size={18} aria-hidden="true" />
              {signingOut ? t("profile.signingOut") : t("settings.signOut")}
            </button>
            {signOutError && (
              <p className="profile-sign-out-error" role="alert">
                {signOutError}
              </p>
            )}
            <div className="profile-brand">
              <img src={abpLogo} alt="Alakart Bio Pharma" />
              <p className="profile-brand-tagline">Your Health, Our Priority</p>
              <p className="profile-version">
                Version {APP_VERSION} · © {CURRENT_YEAR} Alakart Bio Pharma
              </p>
            </div>
          </footer>
        </div>
      </main>
      )}
      {supportView && (
        <ProfileSupportTickets
          initialView={supportView}
          onClose={() => setSupportView(null)}
        />
      )}
    </>
  );
}

function getProfileReturnPath(state: unknown): string {
  if (
    typeof state !== "object" ||
    state === null ||
    !("from" in state) ||
    typeof state.from !== "string"
  ) {
    return "/";
  }

  const from = state.from;
  const pathname = from.split(/[?#]/, 1)[0];

  return from.startsWith("/") && !from.startsWith("//") && pathname !== "/profile"
    ? from
    : "/";
}

function shouldOpenSupportTickets(state: unknown): boolean {
  return (
    typeof state === "object" &&
    state !== null &&
    "openSupportTickets" in state &&
    state.openSupportTickets === true
  );
}

function SettingsSection({
  title,
  className = "",
  children,
}: {
  title: string;
  className?: string;
  children: ReactNode;
}) {
  const sectionId = `${className || "profile-section"}-heading`;

  return (
    <section className={`profile-section ${className}`} aria-labelledby={sectionId}>
      <h2 id={sectionId}>{title}</h2>
      <div className="profile-menu-card">{children}</div>
    </section>
  );
}

function SettingsRow({
  icon: Icon,
  iconClassName = "",
  title,
  description,
  onClick,
  expanded,
  ariaControls,
}: {
  icon: LucideIcon;
  iconClassName?: string;
  title: string;
  description: string;
  onClick?: () => void;
  expanded?: boolean;
  ariaControls?: string;
}) {
  const content = (
    <>
      <span className={`profile-menu-icon ${iconClassName}`}>
        <Icon size={20} aria-hidden="true" />
      </span>
      <span className="profile-menu-copy">
        <span className="profile-menu-title">{title}</span>
        <span className="profile-menu-description">{description}</span>
      </span>
      {expanded ? (
        <ChevronDown className="profile-menu-chevron" size={21} aria-hidden="true" />
      ) : (
        <ChevronRight className="profile-menu-chevron" size={21} aria-hidden="true" />
      )}
    </>
  );

  return onClick ? (
    <button
      className="profile-menu-row profile-menu-row-button"
      type="button"
      aria-expanded={expanded}
      aria-controls={ariaControls}
      onClick={onClick}
    >
      {content}
    </button>
  ) : (
    <div className="profile-menu-row" aria-disabled="true">
      {content}
    </div>
  );
}

type ProfileEditFields = {
  fullName: string;
  age: string;
  phone: string;
  birthDay: string;
  birthMonth: string;
  birthYear: string;
  state: string;
  city: string;
  district: string;
};

function getProfileEditFields(profile: UserProfile | null): ProfileEditFields {
  const dateParts = profile?.date_of_birth
    ?.slice(0, 10)
    .match(/^(\d{4})-(\d{2})-(\d{2})$/);

  return {
    fullName: profile?.full_name ?? "",
    age: profile?.age != null ? String(profile.age) : "",
    phone: profile?.phone ?? "",
    birthDay: dateParts?.[3] ?? "",
    birthMonth: dateParts?.[2] ?? "",
    birthYear: dateParts?.[1] ?? "",
    state: profile?.state ?? "",
    city: profile?.city ?? "",
    district: profile?.district ?? "",
  };
}

function getDateOfBirthValue(
  fields: ProfileEditFields
): string | null | undefined {
  const dayText = fields.birthDay.trim();
  const monthText = fields.birthMonth.trim();
  const yearText = fields.birthYear.trim();

  if (!dayText && !monthText && !yearText) return null;
  if (
    !/^\d{1,2}$/.test(dayText) ||
    !/^\d{1,2}$/.test(monthText) ||
    !/^\d{4}$/.test(yearText)
  ) {
    return undefined;
  }

  const day = Number(dayText);
  const month = Number(monthText);
  const year = Number(yearText);
  if (
    year < 1 ||
    year > CURRENT_YEAR ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return undefined;
  }

  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(0, 0, 0, 0);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return undefined;
  }

  return `${yearText}-${monthText.padStart(2, "0")}-${dayText.padStart(2, "0")}`;
}

function buildProfileUpdates(
  initial: ProfileEditFields,
  current: ProfileEditFields
): Partial<EditableUserProfileFields> {
  const updates: Partial<EditableUserProfileFields> = {};
  const fullName = current.fullName.trim();
  const phone = current.phone.trim();

  if (fullName !== initial.fullName.trim()) {
    updates.full_name = fullName;
  }
  if (phone !== initial.phone.trim()) {
    updates.phone = phone;
  }

  const initialAge = initial.age.trim() ? Number(initial.age) : null;
  const currentAge = current.age.trim() ? Number(current.age) : null;
  if (currentAge !== initialAge) {
    updates.age = currentAge;
  }

  const initialDateOfBirth = getDateOfBirthValue(initial);
  const dateOfBirth = getDateOfBirthValue(current);
  if (
    dateOfBirth !== undefined &&
    dateOfBirth !== initialDateOfBirth
  ) {
    updates.date_of_birth = dateOfBirth;
  }

  const state = current.state.trim();
  if (state !== initial.state.trim()) {
    updates.state = state || null;
  }
  const city = current.city.trim();
  if (city !== initial.city.trim()) {
    updates.city = city || null;
  }
  const district = current.district.trim();
  if (district !== initial.district.trim()) {
    updates.district = district || null;
  }

  return updates;
}

function EditProfileScreen({
  profile,
  userId,
  onSaved,
  onClose,
}: {
  profile: UserProfile | null;
  userId: string | null;
  onSaved: (profile: UserProfile) => void;
  onClose: () => void;
}) {
  const [initialFields, setInitialFields] = useState(() =>
    getProfileEditFields(profile)
  );
  const [fields, setFields] = useState(() => getProfileEditFields(profile));
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState("");
  const [saveError, setSaveError] = useState("");
  const syncedProfileIdRef = useRef<string | null>(profile?.id ?? null);

  useEffect(() => {
    if (!profile) return;
    if (syncedProfileIdRef.current !== profile.id) {
      syncedProfileIdRef.current = profile.id;
      const nextFields = getProfileEditFields(profile);
      setInitialFields(nextFields);
      setFields(nextFields);
    }
  }, [profile]);

  const updates = buildProfileUpdates(initialFields, fields);
  const ageValue = fields.age.trim();
  const ageIsValid =
    ageValue === "" ||
    (/^\d+$/.test(ageValue) &&
      Number.isSafeInteger(Number(ageValue)) &&
      Number(ageValue) >= 0);
  const dateOfBirth = getDateOfBirthValue(fields);
  const fieldsAreValid =
    fields.fullName.trim().length > 0 &&
    fields.phone.trim().length > 0 &&
    ageIsValid &&
    dateOfBirth !== undefined;
  const hasChanges = Object.keys(updates).length > 0;
  const canSave =
    profile !== null &&
    userId !== null &&
    hasChanges &&
    fieldsAreValid &&
    !saving;
  const saveNote = !profile
    ? "No existing profile record is available to update."
    : !userId
      ? "A signed-in user is required to save profile changes."
      : !hasChanges
        ? "Edit a profile field to enable saving."
        : !fieldsAreValid
          ? "Enter a valid name, phone number, age, and date of birth."
          : "Only changed fields in your existing profile will be saved.";

  function updateField(field: keyof ProfileEditFields, value: string) {
    setFields((current) => ({ ...current, [field]: value }));
    setSaveSuccess("");
    setSaveError("");
  }

  async function handleSave() {
    if (!profile || !userId || !canSave) return;

    setSaving(true);
    setSaveSuccess("");
    setSaveError("");

    try {
      const updatedProfile = await updateUserProfile(userId, updates);
      const updatedFields = getProfileEditFields(updatedProfile);
      setInitialFields(updatedFields);
      setFields(updatedFields);
      onSaved(updatedProfile);
      setSaveSuccess("Account profile updated successfully.");
    } catch (error) {
      console.error("Profile update error:", error);
      setSaveError(
        error instanceof Error
          ? error.message
          : "Unable to update your profile. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      className="profile-edit-screen"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-edit-title"
    >
      <header className="profile-edit-header">
        <div className="profile-edit-heading-icon" aria-hidden="true">
          <UserRound size={34} />
        </div>
        <div className="profile-edit-heading-copy">
          <h1 id="profile-edit-title">Edit Profile</h1>
          <p>Manage your identity and geographical location</p>
        </div>
        <button
          className="profile-edit-close"
          type="button"
          aria-label="Close Edit Profile"
          onClick={onClose}
        >
          <X size={25} aria-hidden="true" />
        </button>
      </header>

      <main className="profile-edit-content">
        <section className="profile-edit-section" aria-labelledby="personal-details-title">
          <h2 id="personal-details-title">
            <UserRound size={24} aria-hidden="true" />
            Personal &amp; Contact Details
          </h2>
          <div className="profile-edit-card">
            <div className="profile-edit-form-grid">
              <ProfileEditInput
                className="profile-edit-field-wide"
                icon={UserRound}
                label="Full Name"
                required
                value={fields.fullName}
                onChange={(value) => updateField("fullName", value)}
              />
              <ProfileEditInput
                icon={UserRound}
                label="Age (Years)"
                type="number"
                value={fields.age}
                onChange={(value) => updateField("age", value)}
              />
              <ProfileEditInput
                className="profile-edit-field-wide"
                icon={Phone}
                label="Phone Number"
                required
                type="tel"
                value={fields.phone}
                onChange={(value) => updateField("phone", value)}
              />
              <label className="profile-edit-field profile-edit-field-wide">
                <span className="profile-edit-field-label">
                  Date of Birth (DD / MM / YYYY)
                </span>
                <div className="profile-edit-date-fields">
                  <input
                    aria-label="Date of birth day"
                    type="text"
                    inputMode="numeric"
                    maxLength={2}
                    placeholder="DD"
                    value={fields.birthDay}
                    onChange={(event) =>
                      updateField("birthDay", event.target.value)
                    }
                  />
                  <input
                    aria-label="Date of birth month"
                    type="text"
                    inputMode="numeric"
                    maxLength={2}
                    placeholder="MM"
                    value={fields.birthMonth}
                    onChange={(event) =>
                      updateField("birthMonth", event.target.value)
                    }
                  />
                  <input
                    aria-label="Date of birth year"
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="YYYY"
                    value={fields.birthYear}
                    onChange={(event) =>
                      updateField("birthYear", event.target.value)
                    }
                  />
                </div>
              </label>
            </div>
          </div>
        </section>

        <section
          className="profile-edit-section"
          aria-labelledby="location-details-title"
        >
          <h2 id="location-details-title">
            <Map size={24} aria-hidden="true" />
            Regional &amp; Administrative Location
          </h2>
          <div className="profile-edit-card">
            <div className="profile-edit-form-grid">
              <ProfileEditInput
                icon={Map}
                label="State"
                value={fields.state}
                onChange={(value) => updateField("state", value)}
              />
              <ProfileEditInput
                icon={MapPin}
                label="City"
                value={fields.city}
                onChange={(value) => updateField("city", value)}
              />
              <ProfileEditInput
                icon={MapPin}
                label="District"
                value={fields.district}
                onChange={(value) => updateField("district", value)}
              />
            </div>
          </div>
        </section>
      </main>

      <footer className="profile-edit-footer">
        {saveSuccess && (
          <p className="profile-edit-success" role="status">
            {saveSuccess}
          </p>
        )}
        {saveError && (
          <p className="profile-edit-error" role="alert">
            {saveError}
          </p>
        )}
        <p className="profile-edit-save-note" id="profile-save-note">
          {saveNote}
        </p>
        <button
          className="profile-edit-save"
          type="button"
          disabled={!canSave}
          onClick={() => void handleSave()}
          aria-describedby="profile-save-note"
        >
          <CheckCircle2 size={22} aria-hidden="true" />
          {saving ? "Saving Profile…" : "Save Account Profile"}
        </button>
        <button
          className="profile-edit-cancel"
          type="button"
          onClick={onClose}
        >
          Cancel and Discard
        </button>
      </footer>
    </section>
  );
}

function ProfileEditInput({
  className = "",
  icon: Icon,
  label,
  required = false,
  type = "text",
  value,
  onChange,
}: {
  className?: string;
  icon: LucideIcon;
  label: string;
  required?: boolean;
  type?: "text" | "number" | "tel";
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className={`profile-edit-field ${className}`}>
      <span className="profile-edit-field-label">
        {label}
        {required && <span className="profile-edit-required"> *</span>}
      </span>
      <span className="profile-edit-control">
        <Icon size={22} aria-hidden="true" />
        <input
          type={type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          required={required}
        />
      </span>
    </label>
  );
}
