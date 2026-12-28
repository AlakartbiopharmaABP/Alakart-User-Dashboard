import { CircleHelp, Mail, MessageCircle, Phone } from "lucide-react";
import { Link } from "react-router-dom";
import abpLogo from "../assets/abp-logo.png";

const QUICK_LINKS = [
  { label: "Home", to: "/" },
  { label: "Clinics", to: "/clinics" },
  { label: "Hospitals", to: "/hospitals" },
  { label: "Labs", to: "/labs" },
  { label: "Shop", to: "/shop" },
];

const SERVICE_LINKS = [
  { label: "Breathe Better", to: "/breathe-better" },
  { label: "Health Vault", to: "/vault" },
  { label: "Clinics", to: "/clinics" },
  { label: "Hospitals", to: "/hospitals" },
  { label: "Diagnostic Labs", to: "/labs" },
];

export default function DashboardFooter() {
  return (
    <footer className="dashboard-footer">
      <style>{`
        .dashboard-footer {
          width: 100%;
          background: #123b2b;
          color: #e7f1e9;
        }

        .dashboard-footer-inner {
          width: min(100% - 40px, 1200px);
          margin: 0 auto;
        }

        .dashboard-footer-main {
          display: grid;
          grid-template-columns: minmax(210px, 1.35fr) repeat(3, minmax(0, 1fr));
          gap: 38px;
          padding: 38px 0 30px;
        }

        .dashboard-footer-brand-link {
          display: inline-flex;
          align-items: center;
          width: fit-content;
          padding: 5px 9px;
          border-radius: 9px;
          background: #fff;
        }

        .dashboard-footer-brand-link img {
          display: block;
          width: 150px;
          height: 46px;
          object-fit: contain;
        }

        .dashboard-footer-brand p {
          max-width: 250px;
          margin: 14px 0 0;
          color: #c4d6ca;
          font-size: 13px;
          line-height: 1.65;
        }

        .dashboard-footer-column h2 {
          margin: 4px 0 15px;
          color: #fff;
          font-size: 14px;
          font-weight: 750;
          letter-spacing: .15px;
        }

        .dashboard-footer-links,
        .dashboard-footer-contact {
          display: grid;
          justify-items: start;
          gap: 10px;
        }

        .dashboard-footer a {
          color: #cbdcd0;
          font-size: 12px;
          line-height: 1.5;
          text-decoration: none;
          transition: color .18s ease;
        }

        .dashboard-footer a:hover {
          color: #fff;
        }

        .dashboard-footer a:focus-visible {
          outline: 2px solid #a6d9af;
          outline-offset: 3px;
          border-radius: 3px;
        }

        .dashboard-footer-contact a {
          display: inline-flex;
          align-items: center;
          gap: 8px;
        }

        .dashboard-footer-contact svg {
          flex: 0 0 auto;
          color: #a6d9af;
        }

        .dashboard-footer-bottom {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          min-height: 52px;
          border-top: 1px solid rgba(226, 242, 230, .17);
          color: #b7cdbd;
          font-size: 11px;
        }

        .dashboard-footer-legal {
          display: flex;
          align-items: center;
          gap: 20px;
        }

        .dashboard-footer-legal a {
          font-size: 11px;
        }

        @media (max-width: 900px) {
          .dashboard-footer-main {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 28px 36px;
          }
        }

        @media (max-width: 560px) {
          .dashboard-footer-inner {
            width: min(100% - 32px, 420px);
          }

          .dashboard-footer-main {
            grid-template-columns: minmax(0, 1fr);
            gap: 23px;
            padding: 30px 0 24px;
          }

          .dashboard-footer-column h2 {
            margin-bottom: 10px;
          }

          .dashboard-footer-bottom {
            align-items: flex-start;
            flex-direction: column;
            justify-content: center;
            gap: 8px;
            padding: 13px 0;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .dashboard-footer a {
            transition: none;
          }
        }
      `}</style>

      <div className="dashboard-footer-inner">
        <div className="dashboard-footer-main">
          <div className="dashboard-footer-brand">
            <Link
              className="dashboard-footer-brand-link"
              to="/"
              aria-label="Alakart home"
            >
              <img src={abpLogo} alt="Alakart Bio Pharma" loading="lazy" decoding="async" />
            </Link>
            <p>
              Connected access to healthcare services, wellness support, and
              your health records.
            </p>
          </div>

          <nav className="dashboard-footer-column" aria-label="Quick links">
            <h2>Quick Links</h2>
            <div className="dashboard-footer-links">
              {QUICK_LINKS.map(({ label, to }) => (
                <Link to={to} key={label}>
                  {label}
                </Link>
              ))}
            </div>
          </nav>

          <nav className="dashboard-footer-column" aria-label="Our services">
            <h2>Our Services</h2>
            <div className="dashboard-footer-links">
              {SERVICE_LINKS.map(({ label, to }) => (
                <Link to={to} key={label}>
                  {label}
                </Link>
              ))}
            </div>
          </nav>

          <div className="dashboard-footer-column">
            <h2>Contact &amp; Support</h2>
            <div className="dashboard-footer-contact">
              <a href="mailto:info@alakartbiopharma.com">
                <Mail size={14} aria-hidden="true" />
                info@alakartbiopharma.com
              </a>
              <a href="tel:9849110259">
                <Phone size={14} aria-hidden="true" />
                9849110259
              </a>
              <Link to="/contact-us">
                <MessageCircle size={14} aria-hidden="true" />
                Contact Support
              </Link>
              <Link to="/help-faq">
                <CircleHelp size={14} aria-hidden="true" />
                FAQs
              </Link>
            </div>
          </div>
        </div>

        <div className="dashboard-footer-bottom">
          <span>© 2026 Alakart. All rights reserved.</span>
          <nav className="dashboard-footer-legal" aria-label="Legal links">
            <Link to="/privacy-data">Privacy Policy</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
