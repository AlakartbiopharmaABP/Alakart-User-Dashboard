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
          padding: 0 24px 64px;
        }
        .help-header {
          width: min(100%, 800px);
          min-height: 120px;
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
          font-size: clamp(24px, 4vw, 34px);
          font-weight: 750;
          letter-spacing: -.7px;
          text-align: center;
        }
        .help-back {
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
        .help-back:focus-visible {
          outline: 3px solid #30934d;
          outline-offset: 3px;
        }
        .help-hero {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 20px;
          margin: 48px auto 44px;
          text-align: center;
        }
        .help-hero-icon {
          width: 80px;
          height: 80px;
          display: grid;
          place-items: center;
          border-radius: 50%;
          background: #dceade;
          color: #17652a;
        }
        .help-hero h2 {
          margin: 0;
          color: #17352a;
          font-size: clamp(25px, 4vw, 34px);
          font-weight: 750;
          letter-spacing: -.5px;
        }
        .help-content {
          width: min(100%, 800px);
          margin: 0 auto;
        }
        .help-card {
          margin: 0 0 28px;
          padding: 30px 40px;
          border-radius: 48px;
          background: white;
          box-shadow: 0 4px 18px rgba(25, 61, 39, .04);
        }
        .help-question {
          display: flex;
          align-items: flex-start;
          gap: 22px;
        }
        .help-question-icon {
          width: 48px;
          height: 48px;
          flex: 0 0 auto;
          display: grid;
          place-items: center;
          border-radius: 50%;
          background: #edf4ef;
          color: #17652a;
          font-size: 24px;
          font-weight: 800;
        }
        .help-question h3 {
          margin: 0;
          padding-top: 3px;
          color: #17352a;
          font-size: clamp(20px, 2.8vw, 27px);
          font-weight: 750;
          line-height: 1.35;
        }
        .help-answer {
          margin: 24px 0 0 70px;
          padding-top: 22px;
          border-top: 1px solid #e4e9e5;
        }
        .help-answer p {
          margin: 0;
          color: #5c7063;
          font-size: clamp(17px, 2.2vw, 21px);
          line-height: 1.6;
          overflow-wrap: anywhere;
        }
        .help-support-card {
          width: min(100%, 800px);
          margin: 48px auto 0;
          padding: 44px 48px;
          border-radius: 44px;
          background: #cbe9ce;
          color: #17352a;
          text-align: center;
        }
        .help-support-icon {
          color: #17652a;
        }
        .help-support-card h2 {
          margin: 24px 0 18px;
          color: #17652a;
          font-size: clamp(24px, 3.5vw, 30px);
          font-weight: 750;
        }
        .help-support-card p {
          max-width: 620px;
          margin: 0 auto;
          font-size: clamp(17px, 2.2vw, 21px);
          line-height: 1.55;
        }
        .help-support-card button {
          min-height: 56px;
          margin-top: 28px;
          padding: 0 34px;
          border: 2px solid #17652a;
          border-radius: 999px;
          background: transparent;
          color: #17652a;
          font: inherit;
          font-size: 18px;
          font-weight: 700;
          cursor: pointer;
        }
        .help-support-card button:hover {
          background: rgba(255, 255, 255, .4);
        }
        .help-support-card button:focus-visible {
          outline: 3px solid #17652a;
          outline-offset: 3px;
        }
        @media (max-width: 600px) {
          .help-page {
            padding: 0 20px 40px;
          }
          .help-header {
            min-height: 152px;
            padding-top: 32px;
          }
          .help-hero {
            margin: 40px auto 42px;
          }
          .help-card {
            padding: 28px 22px;
            border-radius: 40px;
          }
          .help-question {
            gap: 16px;
          }
          .help-question-icon {
            width: 44px;
            height: 44px;
            font-size: 22px;
          }
          .help-answer {
            margin-left: 60px;
            padding-top: 18px;
          }
          .help-support-card {
            margin-top: 40px;
            padding: 36px 24px;
            border-radius: 36px;
          }
          .help-support-card button {
            padding: 0 28px;
          }
        }
        @media (max-width: 390px) {
          .help-page {
            padding-right: 14px;
            padding-left: 14px;
          }
          .help-header h1 {
            font-size: 23px;
          }
          .help-back {
            width: 48px;
            height: 48px;
          }
          .help-card {
            padding: 24px 18px;
            border-radius: 34px;
          }
          .help-question {
            gap: 12px;
          }
          .help-answer {
            margin-left: 54px;
          }
          .help-support-card {
            padding-right: 20px;
            padding-left: 20px;
          }
        }
      `}</style>
    </main>
  );
}
