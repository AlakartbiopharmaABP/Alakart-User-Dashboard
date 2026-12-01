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

      <style>{`
        .contact-page {
          min-height: 100vh;
          background: #edf4ef;
          color: #17352a;
          padding: 0 24px 64px;
        }
        .contact-header {
          width: min(100%, 800px);
          min-height: 120px;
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
          font-size: clamp(24px, 4vw, 34px);
          font-weight: 750;
          letter-spacing: -.7px;
          text-align: center;
        }
        .contact-back {
          width: 56px;
          height: 56px;
          position: absolute;
          left: 0;
          display: grid;
          place-items: center;
          border: 0;
          border-radius: 20px;
          background: white;
          color: #17352a;
          box-shadow: 0 2px 6px rgba(20, 50, 34, .12);
          cursor: pointer;
        }
        .contact-back:focus-visible {
          outline: 3px solid #30934d;
          outline-offset: 3px;
        }
        .contact-hero {
          width: min(100%, 800px);
          min-height: 360px;
          margin: 40px auto 28px;
          padding: 48px 36px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          border-radius: 44px;
          background: linear-gradient(135deg, #17652a, #084719);
          box-shadow: 0 8px 20px rgba(16, 62, 31, .14);
          color: white;
          text-align: center;
        }
        .contact-hero-icon {
          margin-bottom: 28px;
          fill: white;
          stroke: #17652a;
        }
        .contact-hero h2 {
          margin: 0 0 18px;
          color: white;
          font-size: clamp(30px, 5vw, 42px);
          font-weight: 750;
          line-height: 1.2;
        }
        .contact-hero p {
          max-width: 520px;
          margin: 0 auto;
          color: rgba(255, 255, 255, .82);
          font-size: clamp(18px, 2.5vw, 22px);
          line-height: 1.6;
        }
        .contact-methods {
          width: min(100%, 800px);
          margin: 0 auto;
          display: grid;
          gap: 18px;
        }
        .contact-method {
          min-height: 112px;
          padding: 22px 28px;
          display: flex;
          align-items: center;
          gap: 22px;
          border-radius: 28px;
          background: white;
          color: #17352a;
          text-decoration: none;
          box-shadow: 0 3px 14px rgba(25, 61, 39, .04);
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
          width: 72px;
          height: 72px;
          flex: 0 0 auto;
          display: grid;
          place-items: center;
          border-radius: 50%;
          background: #e5eee7;
          color: #17652a;
        }
        .contact-method-copy {
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 5px;
        }
        .contact-method-label {
          color: #8aa397;
          font-size: 17px;
        }
        .contact-method-value {
          color: #17352a;
          font-size: clamp(19px, 2.8vw, 26px);
          line-height: 1.35;
          overflow-wrap: anywhere;
        }
        .contact-method-chevron {
          flex: 0 0 auto;
          margin-left: auto;
          color: #c9d6ce;
        }
        .contact-hours {
          margin: 56px auto 0;
          text-align: center;
        }
        .contact-hours h2 {
          margin: 0 0 18px;
          color: #8aa397;
          font-size: 17px;
          font-weight: 750;
          letter-spacing: .08em;
          text-transform: uppercase;
        }
        .contact-hours p {
          margin: 0;
          color: #17352a;
          font-size: clamp(18px, 2.5vw, 22px);
          line-height: 1.8;
        }
        @media (max-width: 600px) {
          .contact-page {
            padding: 0 20px 40px;
          }
          .contact-header {
            min-height: 152px;
            padding-top: 32px;
          }
          .contact-hero {
            min-height: 300px;
            margin-top: 40px;
            padding: 40px 24px;
            border-radius: 38px;
          }
          .contact-method {
            min-height: 104px;
            padding: 20px 18px;
            gap: 16px;
            border-radius: 26px;
          }
          .contact-method-icon {
            width: 64px;
            height: 64px;
          }
          .contact-method-label {
            font-size: 16px;
          }
          .contact-method-value {
            font-size: clamp(18px, 5vw, 22px);
          }
          .contact-hours {
            margin-top: 44px;
          }
        }
        @media (max-width: 390px) {
          .contact-page {
            padding-right: 14px;
            padding-left: 14px;
          }
          .contact-header h1 {
            font-size: 23px;
          }
          .contact-back {
            width: 48px;
            height: 48px;
          }
          .contact-hero {
            padding-right: 20px;
            padding-left: 20px;
            border-radius: 32px;
          }
          .contact-method {
            padding-right: 14px;
            padding-left: 14px;
            gap: 12px;
          }
          .contact-method-icon {
            width: 56px;
            height: 56px;
          }
          .contact-method-icon svg {
            width: 24px;
            height: 24px;
          }
          .contact-method-chevron {
            width: 22px;
            height: 22px;
          }
          .contact-method-value {
            font-size: 17px;
          }
        }
      `}</style>
    </main>
  );
}
