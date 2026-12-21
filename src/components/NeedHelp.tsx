import { useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  CircleHelp,
  FileHeart,
  Headset,
  Ticket,
} from "lucide-react";

const SUPPORT_OPTIONS = [
  {
    title: "Contact Support",
    description: "Reach the team using the existing email, phone, or contact options.",
    action: "Contact Us",
    path: "/contact-us",
    icon: Headset,
    tone: "contact",
  },
  {
    title: "FAQs",
    description: "Find answers to common questions about using Alakart.",
    action: "Browse FAQs",
    path: "/help-faq",
    icon: CircleHelp,
    tone: "faq",
  },
  {
    title: "Support Tickets",
    description: "Raise a support request or review your existing tickets.",
    action: "View Tickets",
    path: "/profile",
    icon: Ticket,
    tone: "tickets",
  },
  {
    title: "Help with Health Records",
    description: "Open Health Vault to review your saved medical records.",
    action: "Open Health Vault",
    path: "/vault",
    icon: FileHeart,
    tone: "records",
  },
];

export default function NeedHelp() {
  const navigate = useNavigate();

  return (
    <section className="dashboard-need-help" aria-labelledby="dashboard-need-help-title">
      <style>{`
        .dashboard-need-help {
          margin: 30px 0 34px;
          padding: clamp(16px, 2.2vw, 24px);
          border: 1px solid #e1ece3;
          border-radius: 24px;
          background:
            radial-gradient(ellipse at 100% 0%, rgba(218, 239, 222, .58), transparent 40%),
            linear-gradient(145deg, #f1f8f3, #f9fbf9 68%);
          box-shadow: 0 8px 24px rgba(34, 78, 47, .045);
        }

        .dashboard-need-help-heading {
          margin-bottom: 17px;
        }

        .dashboard-need-help-heading h2 {
          margin: 0;
          color: #183d26;
          font-size: clamp(22px, 2.4vw, 28px);
          font-weight: 750;
          letter-spacing: -.6px;
        }

        .dashboard-need-help-heading p {
          margin: 6px 0 0;
          color: #68786d;
          font-size: 13px;
          line-height: 1.55;
        }

        .dashboard-need-help-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 14px;
        }

        .dashboard-need-help-card {
          display: flex;
          min-width: 0;
          min-height: 164px;
          flex-direction: column;
          padding: 16px;
          border: 1px solid #e3ebe2;
          border-radius: 16px;
          background: #fff;
          box-shadow: 0 5px 18px rgba(29, 52, 35, .045);
          transition: transform .2s ease, box-shadow .2s ease, border-color .2s ease;
        }

        .dashboard-need-help-card:hover {
          transform: translateY(-3px);
          border-color: #c9ddca;
          box-shadow: 0 12px 25px rgba(29, 52, 35, .09);
        }

        .dashboard-need-help-card-header {
          display: flex;
          align-items: center;
          gap: 10px;
          margin-bottom: 12px;
        }

        .dashboard-need-help-icon {
          display: grid;
          flex: 0 0 38px;
          width: 38px;
          height: 38px;
          place-items: center;
          border-radius: 12px;
          background: #eaf5ed;
          color: #287044;
        }

        .dashboard-need-help-icon.faq {
          background: #eaf2fa;
          color: #456f9c;
        }

        .dashboard-need-help-icon.tickets {
          background: #f2edfa;
          color: #6a5799;
        }

        .dashboard-need-help-icon.records {
          background: #e9f4f3;
          color: #397b71;
        }

        .dashboard-need-help-card h3 {
          margin: 0;
          color: #21422f;
          font-size: 13px;
          font-weight: 750;
          line-height: 1.4;
        }

        .dashboard-need-help-card p {
          flex: 1;
          margin: 0;
          color: #65756a;
          font-size: 11px;
          line-height: 1.55;
        }

        .dashboard-need-help-action {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          align-self: flex-start;
          margin-top: 13px;
          padding: 0;
          border: 0;
          background: transparent;
          color: #17613a;
          cursor: pointer;
          font: inherit;
          font-size: 10px;
          font-weight: 750;
        }

        .dashboard-need-help-action:focus-visible {
          outline: 3px solid #78ad82;
          outline-offset: 3px;
          border-radius: 5px;
        }

        .dashboard-need-help-action svg {
          transition: transform .18s ease;
        }

        .dashboard-need-help-action:hover svg {
          transform: translate(2px, -2px);
        }

        @media (max-width: 1000px) {
          .dashboard-need-help-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 560px) {
          .dashboard-need-help {
            padding: 15px;
            border-radius: 19px;
          }

          .dashboard-need-help-grid {
            grid-template-columns: minmax(0, 1fr);
            gap: 12px;
          }

          .dashboard-need-help-card {
            min-height: 148px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .dashboard-need-help-card,
          .dashboard-need-help-action svg {
            transition: none;
          }
        }
      `}</style>

      <header className="dashboard-need-help-heading">
        <h2 id="dashboard-need-help-title">Need Help?</h2>
        <p>We&apos;re here to support you on your healthcare journey.</p>
      </header>

      <div className="dashboard-need-help-grid">
        {SUPPORT_OPTIONS.map(
          ({ title, description, action, path, icon: Icon, tone }) => (
            <article className="dashboard-need-help-card" key={path}>
              <header className="dashboard-need-help-card-header">
                <span
                  className={`dashboard-need-help-icon ${tone}`}
                  aria-hidden="true"
                >
                  <Icon size={19} />
                </span>
                <h3>{title}</h3>
              </header>
              <p>{description}</p>
              <button
                className="dashboard-need-help-action"
                type="button"
                onClick={() =>
                  path === "/profile"
                    ? navigate(path, {
                        state: { from: "/", openSupportTickets: true },
                      })
                    : navigate(path)
                }
              >
                {action}
                <ArrowUpRight size={14} aria-hidden="true" />
              </button>
            </article>
          ),
        )}
      </div>
    </section>
  );
}
