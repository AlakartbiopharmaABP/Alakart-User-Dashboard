import {
  ArrowLeft,
  ChevronRight,
  Globe2,
  Mail,
  MessageCircle,
  Phone,
} from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";

const CONTACT_METHODS = [
  {
    label: "Email Us",
    value: "info@alakartbiopharma.com",
    href: "mailto:info@alakartbiopharma.com",
    icon: Mail,
  },
  {
    label: "Call Support",
    value: "9849110259",
    href: "tel:9849110259",
    icon: Phone,
  },
  {
    label: "Website",
    value: "https://alakartbiopharma.com/",
    href: "https://alakartbiopharma.com/",
    icon: Globe2,
    external: true,
  },
];

export default function ContactUs() {
  const navigate = useNavigate();
  const location = useLocation();
  const requestedFrom = (location.state as { from?: unknown } | null)?.from;
  const backTo =
    typeof requestedFrom === "string" &&
    requestedFrom.startsWith("/") &&
    !requestedFrom.startsWith("//")
      ? requestedFrom
      : "/help-faq";

  return (
    <main className="contact-page">
      <header className="contact-header">
        <button
          className="contact-back"
          type="button"
          aria-label="Back to previous page"
          onClick={() => navigate(backTo)}
        >
          <ArrowLeft size={25} aria-hidden="true" />
        </button>
        <h1>Contact Us</h1>
      </header>

      <div className="contact-content-container">
        <section className="contact-hero" aria-labelledby="contact-hero-title">
          <MessageCircle
            className="contact-hero-icon"
            size={82}
            strokeWidth={1.8}
            aria-hidden="true"
          />
          <h2 id="contact-hero-title">We&apos;re here to help!</h2>
          <p>Reach out to our support team for any queries.</p>
        </section>

        <div className="contact-methods">
          {CONTACT_METHODS.map(
            ({ label, value, href, icon: Icon, external }) => (
              <a
                className="contact-method"
                href={href}
                key={label}
                target={external ? "_blank" : undefined}
                rel={external ? "noopener noreferrer" : undefined}
              >
                <span className="contact-method-icon">
                  <Icon size={28} strokeWidth={2.2} aria-hidden="true" />
                </span>
                <span className="contact-method-copy">
                  <span className="contact-method-label">{label}</span>
                  <span className="contact-method-value">{value}</span>
                </span>
                <ChevronRight
                  className="contact-method-chevron"
                  size={27}
                  aria-hidden="true"
                />
              </a>
            )
          )}
        </div>

        <section className="contact-hours" aria-labelledby="contact-hours-title">
          <h2 id="contact-hours-title">Support Hours</h2>
          <p>
            Monday – Saturday
            <br />
            9:00 AM – 6:00 PM (IST)
          </p>
        </section>
      </div>

      <style>{`
        .contact-page {
          min-height: 100vh;
          background: #edf4ef;
          color: #17352a;
          padding: 0 clamp(16px, 2.4vw, 30px) 48px;
        }
        .contact-header {
          width: min(100%, 1180px);
          min-height: 88px;
          margin: 0 auto;
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
          border-bottom: 1px solid rgba(23, 53, 42, .08);
        }
        .contact-header h1 {
          margin: 0;
          color: #102e1d;
          font-size: clamp(26px, 3vw, 34px);
          font-weight: 750;
          letter-spacing: -.7px;
          text-align: center;
        }
        .contact-back {
          width: 46px;
          height: 46px;
          position: absolute;
          left: 0;
          display: grid;
          place-items: center;
          border: 0;
          border: 1px solid #e1e8df;
          border-radius: 14px;
          background: white;
          color: #17352a;
          box-shadow: 0 2px 6px rgba(20, 50, 34, .12);
          cursor: pointer;
        }
        .contact-back:focus-visible {
          outline: 3px solid #30934d;
          outline-offset: 3px;
        }
        .contact-content-container {
          display: grid;
          width: min(100%, 1040px);
          box-sizing: border-box;
          gap: 16px;
          margin: 22px auto 0;
          padding: 16px;
          border: 1px solid #dfe9e2;
          border-radius: 22px;
          background: rgba(255, 255, 255, .42);
          box-shadow: 0 10px 28px rgba(25, 61, 39, .045);
        }
        .contact-content-container .contact-hero,
        .contact-content-container .contact-methods,
        .contact-content-container .contact-hours {
          width: 100%;
          margin: 0;
        }
        .contact-hero {
          width: min(100%, 1000px);
          margin: 0;
          padding: 22px 24px;
          display: grid;
          grid-template-columns: 52px minmax(0, 1fr);
          align-items: center;
          column-gap: 16px;
          border: 1px solid #dfe9e2;
          border-radius: 18px;
          background: linear-gradient(120deg, #e5f2e7, #f3f8f4);
          box-shadow: 0 5px 16px rgba(25, 61, 39, .045);
          color: #17352a;
        }
        .contact-hero-icon {
          width: 52px;
          height: 52px;
          grid-row: 1 / span 2;
          padding: 12px;
          border-radius: 15px;
          background: #d7eadb;
          color: #17652a;
        }
        .contact-hero h2 {
          margin: 0 0 4px;
          color: #17352a;
          font-size: clamp(20px, 2.5vw, 24px);
          font-weight: 750;
          line-height: 1.35;
        }
        .contact-hero p {
          margin: 0;
          color: #52695d;
          font-size: 15px;
          line-height: 1.5;
        }
        .contact-methods {
          width: min(100%, 1000px);
          margin: 0;
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 14px;
        }
        .contact-method {
          min-width: 0;
          min-height: 148px;
          position: relative;
          padding: 16px;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 11px;
          border: 1px solid #e2eae4;
          border-radius: 17px;
          background: white;
          color: #17352a;
          text-decoration: none;
          box-shadow: 0 4px 14px rgba(25, 61, 39, .045);
          transition: transform 160ms ease, box-shadow 160ms ease;
        }
        .contact-method:hover {
          transform: translateY(-2px);
          box-shadow: 0 7px 20px rgba(25, 61, 39, .09);
        }
        .contact-method:focus-visible {
          outline: 3px solid #30934d;
          outline-offset: 3px;
        }
        .contact-method-icon {
          width: 44px;
          height: 44px;
          flex: 0 0 auto;
          display: grid;
          place-items: center;
          border-radius: 13px;
          background: #eaf5ee;
          color: #17652a;
        }
        .contact-method-copy {
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 5px;
        }
        .contact-method-label {
          color: #73897c;
          font-size: 13px;
          font-weight: 600;
        }
        .contact-method-value {
          color: #17352a;
          font-size: clamp(14px, 1.45vw, 16px);
          font-weight: 650;
          line-height: 1.35;
          overflow-wrap: anywhere;
        }
        .contact-method-chevron {
          flex: 0 0 auto;
          position: absolute;
          top: 26px;
          right: 15px;
          width: 18px;
          height: 18px;
          color: #94a99a;
        }
        .contact-hours {
          width: min(100%, 1000px);
          margin: 0;
          padding: 18px 22px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          border: 1px solid #e2eae4;
          border-radius: 16px;
          background: white;
          box-shadow: 0 4px 14px rgba(25, 61, 39, .04);
        }
        .contact-hours h2 {
          margin: 0;
          color: #52695d;
          font-size: 14px;
          font-weight: 750;
        }
        .contact-hours p {
          margin: 0;
          color: #17352a;
          font-size: 14px;
          line-height: 1.55;
          text-align: right;
        }
        @media (max-width: 600px) {
          .contact-page {
            padding: 0 16px 40px;
          }
          .contact-content-container {
            gap: 12px;
            margin-top: 16px;
            padding: 12px;
            border-radius: 18px;
          }
          .contact-header {
            min-height: 76px;
          }
          .contact-hero {
            padding: 17px;
            grid-template-columns: 44px minmax(0, 1fr);
            column-gap: 12px;
            border-radius: 16px;
          }
          .contact-hero-icon {
            width: 44px;
            height: 44px;
            padding: 10px;
            border-radius: 12px;
          }
          .contact-hero h2 {
            font-size: 19px;
          }
          .contact-hero p {
            font-size: 13px;
          }
          .contact-methods {
            grid-template-columns: 1fr;
            gap: 10px;
          }
          .contact-method {
            min-height: 82px;
            flex-direction: row;
            align-items: center;
            gap: 13px;
            padding: 14px;
            border-radius: 15px;
          }
          .contact-method-icon {
            width: 42px;
            height: 42px;
          }
          .contact-method-label {
            font-size: 12px;
          }
          .contact-method-value {
            font-size: 14px;
          }
          .contact-method-chevron {
            top: 50%;
            right: 12px;
            transform: translateY(-50%);
          }
          .contact-hours {
            padding: 16px;
          }
        }
        @media (max-width: 390px) {
          .contact-page {
            padding-right: 14px;
            padding-left: 14px;
          }
          .contact-content-container {
            padding: 10px;
          }
          .contact-header h1 {
            font-size: 21px;
          }
          .contact-back {
            width: 40px;
            height: 40px;
          }
          .contact-hero {
            padding: 15px;
          }
          .contact-method {
            padding: 12px;
          }
          .contact-method-icon {
            width: 38px;
            height: 38px;
          }
          .contact-method-icon svg {
            width: 21px;
            height: 21px;
          }
          .contact-method-chevron {
            width: 17px;
            height: 17px;
          }
          .contact-method-value {
            font-size: 13px;
          }
          .contact-hours {
            align-items: flex-start;
            flex-direction: column;
            gap: 6px;
          }
          .contact-hours p {
            text-align: left;
          }
        }
      `}</style>
    </main>
  );
}
