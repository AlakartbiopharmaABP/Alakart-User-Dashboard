import { useState } from "react";
import { Languages, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import i18n, {
  markLanguagePreferenceChanged,
  type LanguageCode,
} from "../i18n";

const LANGUAGES: { code: LanguageCode; label: string; native: string }[] = [
  { code: "en", label: "English", native: "English" },
  { code: "hi", label: "Hindi", native: "हिन्दी" },
  { code: "te", label: "Telugu", native: "తెలుగు" },
];

export default function LanguagePicker() {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);

  async function selectLanguage(language: LanguageCode) {
    markLanguagePreferenceChanged();
    try {
      await i18n.changeLanguage(language);
      window.localStorage.setItem("user-language", language);
      setIsOpen(false);
    } catch (error) {
      console.error("Unable to save the selected language:", error);
    }
  }

  return (
    <>
      <button
        className="auth-language-trigger"
        type="button"
        onClick={() => setIsOpen(true)}
        aria-haspopup="dialog"
        aria-label={t("auth.chooseLanguage")}
      >
        <Languages size={17} aria-hidden="true" />
        <span>{t("auth.language")}</span>
      </button>
      {isOpen && (
        <div
          className="auth-language-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsOpen(false);
          }}
        >
          <section
            className="auth-language-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-language-title"
          >
            <button
              className="auth-language-close"
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label={t("auth.close")}
            >
              <X size={20} aria-hidden="true" />
            </button>
            <h2 id="auth-language-title">{t("auth.chooseLanguage")}</h2>
            <div className="auth-language-options">
              {LANGUAGES.map((language) => (
                <button
                  type="button"
                  className="auth-language-option"
                  key={language.code}
                  aria-pressed={i18n.resolvedLanguage === language.code}
                  onClick={() => void selectLanguage(language.code)}
                >
                  <span>{language.native}</span>
                  <small>{language.label}</small>
                  {i18n.resolvedLanguage === language.code && (
                    <span aria-hidden="true">✓</span>
                  )}
                </button>
              ))}
            </div>
          </section>
        </div>
      )}
      <style>{`
        .auth-language-trigger {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          border: 1px solid #dce9df;
          border-radius: 12px;
          padding: 9px 12px;
          background: #fff;
          color: #245c3a;
          font: inherit;
          font-weight: 650;
          cursor: pointer;
        }
        .auth-language-backdrop {
          position: fixed;
          z-index: 1000;
          inset: 0;
          display: grid;
          place-items: center;
          padding: 20px;
          background: rgb(15 35 23 / 42%);
        }
        .auth-language-dialog {
          position: relative;
          width: min(100%, 390px);
          padding: 28px;
          border-radius: 22px;
          background: #fff;
          box-shadow: 0 20px 70px rgb(15 35 23 / 24%);
          color: #173d29;
        }
        .auth-language-dialog h2 {
          margin: 0 36px 20px 0;
          font-size: 21px;
        }
        .auth-language-close {
          position: absolute;
          top: 18px;
          right: 18px;
          display: grid;
          place-items: center;
          width: 36px;
          height: 36px;
          border: 0;
          border-radius: 10px;
          background: #f1f6f2;
          color: inherit;
          cursor: pointer;
        }
        .auth-language-options {
          display: grid;
          gap: 10px;
        }
        .auth-language-option {
          display: grid;
          grid-template-columns: 1fr auto;
          gap: 3px 12px;
          padding: 14px 16px;
          border: 1px solid #e1ebe4;
          border-radius: 13px;
          background: #fff;
          color: inherit;
          text-align: left;
          font: inherit;
          cursor: pointer;
        }
        .auth-language-option[aria-pressed="true"] {
          border-color: #168044;
          background: #f2faf4;
        }
        .auth-language-option span:first-child {
          font-weight: 750;
        }
        .auth-language-option small {
          color: #6a8172;
        }
        .auth-language-option span:last-child {
          grid-column: 2;
          grid-row: 1 / span 2;
          align-self: center;
          color: #168044;
          font-weight: 800;
        }
      `}</style>
    </>
  );
}
