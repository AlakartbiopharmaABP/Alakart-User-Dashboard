import { ArrowLeft, LifeBuoy, MessageCircle } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";

const FAQ_ITEMS = [
  {
    question: "How do I create an account?",
    answer:
      "Open Register and enter your name, email, phone number, age, state, and gender. Create a password with at least 8 characters, then verify your email with the 8-digit code we send you.",
  },
  {
    question: "I didn't receive the verification code. What should I do?",
    answer:
      "Check that your email address is correct, then look in your inbox and spam folder. You can request another code using Resend Code on the email verification screen.",
  },
  {
    question: "How do I sign in?",
    answer:
      "Use the email address and password you registered with. If you haven't verified your email yet, enter the 8-digit code first.",
  },
  {
    question: "How can I reset my password?",
    answer:
      "On the Login page, enter your email address and choose Forgot Password. Check your email for the password reset link.",
  },
  {
    question: "How do I update my profile?",
    answer:
      "Open Profile, choose Edit Profile, update your details, and select Save Account Profile.",
  },
  {
    question: "How do I delete my account?",
    answer:
      "For help with an account deletion request, use the Contact Support option below.",
  },
];

export default function HelpFAQ() {
  const navigate = useNavigate();
  const location = useLocation();
  const requestedFrom = (location.state as { from?: unknown } | null)?.from;
  const backTo =
    typeof requestedFrom === "string" &&
    requestedFrom.startsWith("/") &&
    !requestedFrom.startsWith("//")
      ? requestedFrom
      : "/profile";

  return (
    <main className="help-page">
      <header className="help-header">
        <button
          className="help-back"
          type="button"
          aria-label="Back to previous page"
          onClick={() => navigate(backTo)}
        >
          <ArrowLeft size={25} aria-hidden="true" />
        </button>
        <h1>Help &amp; FAQ</h1>
      </header>

      <section className="help-hero" aria-labelledby="help-hero-title">
        <span className="help-hero-icon">
          <LifeBuoy size={54} strokeWidth={2.5} aria-hidden="true" />
        </span>
        <h2 id="help-hero-title">How can we help?</h2>
      </section>

      <div className="help-content">
        {FAQ_ITEMS.map(({ question, answer }) => (
          <article className="help-card" key={question}>
            <div className="help-question">
              <span className="help-question-icon" aria-hidden="true">
                Q
              </span>
              <h3>{question}</h3>
            </div>
            <div className="help-answer">
              <p>{answer}</p>
            </div>
          </article>
        ))}
      </div>

      <section className="help-support-card" aria-labelledby="help-support-title">
        <MessageCircle
          className="help-support-icon"
          size={52}
          strokeWidth={1.8}
          aria-hidden="true"
        />
        <h2 id="help-support-title">Need More Help?</h2>
        <p>
          If you couldn’t find the answer you’re looking for, visit the Contact
          Us page. Support contact details are not currently available in the
          Web app.
        </p>
        <button
          type="button"
          onClick={() =>
            navigate("/contact-us", {
              state: { from: location.pathname },
            })
          }
        >
          Contact Support
        </button>
      </section>

      <style>{`
        .help-page {
          min-height: 100vh;
          background: #edf4ef;
          color: #17352a;
          padding: 0 clamp(16px, 2.4vw, 30px) 48px;
        }
        .help-header {
          width: min(100%, 1180px);
          min-height: 88px;
          margin: 0 auto;
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
          border-bottom: 1px solid rgba(23, 53, 42, .08);
        }
        .help-header h1 {
          margin: 0;
          color: #102e1d;
          font-size: clamp(26px, 3vw, 34px);
          font-weight: 750;
          letter-spacing: -.7px;
          text-align: center;
        }
        .help-back {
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
        .help-back:focus-visible {
          outline: 3px solid #30934d;
          outline-offset: 3px;
        }
        .help-hero {
          display: flex;
          width: min(100%, 1000px);
          align-items: center;
          gap: 14px;
          margin: 22px auto 18px;
          padding: 20px 24px;
          border: 1px solid #dfe9e2;
          border-radius: 18px;
          background: linear-gradient(120deg, #fff, #f3f8f4);
          box-shadow: 0 5px 16px rgba(25, 61, 39, .045);
        }
        .help-hero-icon {
          width: 52px;
          height: 52px;
          flex: 0 0 52px;
          display: grid;
          place-items: center;
          border-radius: 15px;
          background: #eaf5ee;
          color: #17652a;
        }
        .help-hero-icon svg {
          width: 28px;
          height: 28px;
        }
        .help-hero h2 {
          margin: 0;
          color: #17352a;
          font-size: clamp(20px, 2.5vw, 24px);
          font-weight: 750;
          letter-spacing: -.5px;
        }
        .help-content {
          width: min(100%, 1000px);
          margin: 0 auto;
        }
        .help-card {
          margin: 0 0 12px;
          padding: 22px 24px;
          border: 1px solid #e2eae4;
          border-radius: 17px;
          background: white;
          box-shadow: 0 4px 14px rgba(25, 61, 39, .045);
        }
        .help-question {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .help-question-icon {
          width: 34px;
          height: 34px;
          flex: 0 0 auto;
          display: grid;
          place-items: center;
          border-radius: 11px;
          background: #eaf5ee;
          color: #17652a;
          font-size: 17px;
          font-weight: 800;
        }
        .help-question h3 {
          margin: 0;
          color: #17352a;
          font-size: clamp(16px, 2vw, 18px);
          font-weight: 750;
          line-height: 1.4;
        }
        .help-answer {
          margin: 13px 0 0 46px;
          padding-top: 12px;
          border-top: 1px solid #e4e9e5;
        }
        .help-answer p {
          margin: 0;
          color: #5c7063;
          font-size: 14px;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }
        .help-support-card {
          width: min(100%, 1000px);
          margin: 22px auto 0;
          padding: 26px 30px;
          border: 1px solid #d5e7d8;
          border-radius: 18px;
          background: linear-gradient(120deg, #e5f2e7, #f1f8f2);
          color: #17352a;
          text-align: center;
        }
        .help-support-icon {
          width: 38px;
          height: 38px;
          color: #17652a;
        }
        .help-support-card h2 {
          margin: 8px 0 8px;
          color: #17652a;
          font-size: 21px;
          font-weight: 750;
        }
        .help-support-card p {
          max-width: 720px;
          margin: 0 auto;
          font-size: 14px;
          line-height: 1.55;
        }
        .help-support-card button {
          min-height: 44px;
          margin-top: 16px;
          padding: 0 20px;
          border: 1px solid #17652a;
          border-radius: 12px;
          background: #17652a;
          color: white;
          font: inherit;
          font-size: 14px;
          font-weight: 700;
          cursor: pointer;
        }
        .help-support-card button:hover {
          background: #0c4220;
        }
        .help-support-card button:focus-visible {
          outline: 3px solid #17652a;
          outline-offset: 3px;
        }
        @media (max-width: 600px) {
          .help-page {
            padding: 0 16px 40px;
          }
          .help-header {
            min-height: 76px;
          }
          .help-hero {
            gap: 11px;
            margin: 18px auto 14px;
            padding: 16px;
            border-radius: 15px;
          }
          .help-card {
            padding: 17px;
            border-radius: 15px;
          }
          .help-question {
            gap: 10px;
          }
          .help-question-icon {
            width: 32px;
            height: 32px;
            flex-basis: 32px;
            font-size: 16px;
          }
          .help-answer {
            margin-left: 42px;
            padding-top: 11px;
          }
          .help-support-card {
            margin-top: 16px;
            padding: 20px 17px;
            border-radius: 16px;
          }
          .help-support-card button {
            padding: 0 18px;
          }
        }
        @media (max-width: 390px) {
          .help-page {
            padding-right: 14px;
            padding-left: 14px;
          }
          .help-header h1 {
            font-size: 21px;
          }
          .help-back {
            width: 40px;
            height: 40px;
          }
          .help-card {
            padding: 15px;
            border-radius: 14px;
          }
          .help-answer {
            margin-left: 42px;
          }
        }
      `}</style>
    </main>
  );
}
