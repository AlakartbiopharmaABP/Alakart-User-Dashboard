import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { HeartPulse } from "lucide-react";
import LanguagePicker from "./LanguagePicker";

export default function PasswordRecoveryLayout({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();

  return (
    <main className="password-recovery-page">
      <div className="password-recovery-language">
        <LanguagePicker />
      </div>
      <section className="password-recovery-card">
        <div className="password-recovery-brand" aria-hidden="true">
          <HeartPulse size={22} />
        </div>
        <h1>{title}</h1>
        <p className="password-recovery-description">{description}</p>
        {children}
        <Link className="password-recovery-back" to="/login">
          {t("auth.backToLogin")}
        </Link>
      </section>
      <style>{`
        .password-recovery-page,
        .password-recovery-page * {
          box-sizing: border-box;
        }
        .password-recovery-page {
          position: relative;
          min-height: 100vh;
          display: grid;
          place-items: center;
          padding: 82px 20px 30px;
          background: linear-gradient(145deg, #eaf8ee, #fbfdf9, #eff9ef);
          color: #173d29;
          font-family: Inter, Arial, sans-serif;
        }
        .password-recovery-language {
          position: absolute;
          top: 20px;
          right: 20px;
        }
        .password-recovery-card {
          width: min(100%, 460px);
          padding: 36px;
          border: 1px solid rgb(221 235 224 / 80%);
          border-radius: 24px;
          background: rgb(255 255 255 / 96%);
          box-shadow: 0 12px 40px rgb(34 75 48 / 9%);
        }
        .password-recovery-brand {
          width: 52px;
          height: 52px;
          display: grid;
          place-items: center;
          margin-bottom: 20px;
          border-radius: 17px;
          background: #e8f6eb;
          color: #168044;
        }
        .password-recovery-card h1 {
          margin: 0;
          color: #102f20;
          font-size: 27px;
          line-height: 1.25;
        }
        .password-recovery-description {
          margin: 10px 0 24px;
          color: #587263;
          font-size: 14px;
          line-height: 1.6;
        }
        .password-recovery-label {
          display: block;
          margin: 0 0 8px;
          color: #244b34;
          font-size: 13px;
          font-weight: 750;
        }
        .password-recovery-input-wrap {
          position: relative;
          margin-bottom: 16px;
        }
        .password-recovery-input {
          width: 100%;
          min-height: 50px;
          padding: 12px 14px;
          border: 1px solid #d5e3d9;
          border-radius: 12px;
          outline: none;
          background: #fff;
          color: #173d29;
          font: inherit;
        }
        .password-recovery-input:focus {
          border-color: #168044;
          box-shadow: 0 0 0 3px rgb(22 128 68 / 10%);
        }
        .password-recovery-input:disabled {
          background: #f4f7f4;
        }
        .password-recovery-input.is-otp {
          text-align: center;
          font-size: 22px;
          font-weight: 800;
          letter-spacing: .45em;
        }
        .password-recovery-visibility {
          position: absolute;
          top: 50%;
          right: 10px;
          display: grid;
          width: 38px;
          height: 38px;
          place-items: center;
          transform: translateY(-50%);
          border: 0;
          border-radius: 9px;
          background: transparent;
          color: #587263;
          cursor: pointer;
        }
        .password-recovery-action {
          width: 100%;
          min-height: 52px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          margin-top: 6px;
          border: 0;
          border-radius: 13px;
          background: linear-gradient(100deg, #126b38, #168044);
          color: white;
          font: inherit;
          font-weight: 800;
          cursor: pointer;
        }
        .password-recovery-action:disabled {
          opacity: .62;
          cursor: not-allowed;
        }
        .password-recovery-message {
          margin: 14px 0;
          padding: 12px;
          border-radius: 10px;
          font-size: 13px;
          line-height: 1.5;
          overflow-wrap: anywhere;
        }
        .password-recovery-message.is-error {
          background: #fff0f0;
          color: #b42323;
        }
        .password-recovery-message.is-success {
          background: #eaf8ee;
          color: #126b38;
        }
        .password-recovery-back {
          display: block;
          margin-top: 22px;
          color: #168044;
          font-size: 13px;
          font-weight: 750;
          text-align: center;
          text-decoration: none;
        }
        .password-recovery-back:hover {
          text-decoration: underline;
        }
        @media (max-width: 520px) {
          .password-recovery-card {
            padding: 28px 22px;
          }
        }
      `}</style>
    </main>
  );
}
