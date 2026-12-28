import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { LazyMotion, domAnimation, m, useReducedMotion } from "motion/react";
import { Link, useLocation } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import {
  ArrowDown,
  ArrowRight,
  Activity,
  CalendarDays,
  Check,
  Clock3,
  FlaskConical,
  Globe2,
  Heart,
  HeartPulse,
  Hospital,
  Mail,
  Menu,
  Phone,
  Search,
  ShieldCheck,
  ShoppingBag,
  Stethoscope,
  UserRound,
  Wind,
  X,
} from "lucide-react";
import logo from "../assets/abap-logo-transparent.png";
import aboutPhoto from "../assets/public-landing-about.jpg";
import breatheServiceImage from "../assets/landing-service-breathe.webp";
import vaultServiceImage from "../assets/landing-service-vault.webp";
import shopServiceImage from "../assets/landing-service-shop.webp";
import clinicsServiceImage from "../assets/landing-service-clinics.webp";
import labsServiceImage from "../assets/landing-service-labs.webp";
import hospitalsServiceImage from "../assets/landing-service-hospitals.webp";
import { preloadHeroImage } from "../lib/preloadHeroImage";
import healthcareVideo from "../assets/public-landing-healthcare.mp4";
import healthcareVideoPoster from "../assets/public-landing-video-poster.jpg";

type ContactField = "fullName" | "email" | "phone" | "subject" | "message";
type ContactErrors = Partial<Record<ContactField, string>>;

function LandingReveal({
  as = "div",
  children,
  className,
  delay = 0,
}: {
  as?: "div" | "article";
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const shouldReduceMotion = useReducedMotion();
  const animationProps = {
    initial: shouldReduceMotion ? false : { opacity: 0, y: 18 },
    whileInView: shouldReduceMotion ? undefined : { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.16 },
    transition: { duration: 0.55, delay, ease: "easeOut" as const },
  };

  if (as === "article") {
    return (
      <m.article
        className={className}
        whileHover={shouldReduceMotion ? undefined : { y: -3 }}
        {...animationProps}
      >
        {children}
      </m.article>
    );
  }

  return (
    <m.div className={className} {...animationProps}>
      {children}
    </m.div>
  );
}

function ServiceArtwork({
  image,
  alt,
  icon: Icon,
  tone,
  category,
}: {
  image: string;
  alt: string;
  icon: LucideIcon;
  tone: string;
  category: string;
}) {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <div className={`landing-service-art ${tone}${imageFailed ? " is-fallback" : ""}`}>
      {!imageFailed && (
        <img
          src={image}
          alt={alt}
          width="960"
          height="600"
          loading="lazy"
          decoding="async"
          onError={() => setImageFailed(true)}
        />
      )}
      {imageFailed ? (
        <Icon className="landing-service-fallback-icon" aria-hidden="true" />
      ) : (
        <span className="landing-service-icon" aria-hidden="true">
          <Icon size={19} />
        </span>
      )}
      <span className="landing-service-category">{category}</span>
    </div>
  );
}

const services = [
  {
    title: "Breathe Better",
    description: "Explore tools and support for your breathing wellness.",
    icon: Wind,
    image: breatheServiceImage,
    imageAlt: "Woman practicing a calm breathing exercise outdoors",
    href: "/breathe-better",
    tone: "mint",
    category: "Breathing wellness",
  },
  {
    title: "Health Vault",
    description: "Keep your health information together in one place.",
    icon: ShieldCheck,
    image: vaultServiceImage,
    imageAlt: "Healthcare professional reviewing a digital medical image and notes",
    href: "/vault",
    tone: "blue",
    category: "Health information",
  },
  {
    title: "Shop",
    description: "Browse the products available through Alakart.",
    icon: ShoppingBag,
    image: shopServiceImage,
    imageAlt: "Amber wellness bottles arranged with dried herbs",
    href: "/shop",
    tone: "peach",
    category: "Wellness products",
  },
  {
    title: "Clinics",
    description: "Find clinic services within the Alakart experience.",
    icon: Stethoscope,
    image: clinicsServiceImage,
    imageAlt: "Doctor reviewing a medical file with a patient in a clinic",
    href: "/clinics",
    tone: "lavender",
    category: "Clinic services",
  },
  {
    title: "Labs",
    description: "Access lab services through your account.",
    icon: FlaskConical,
    image: labsServiceImage,
    imageAlt: "Laboratory professional examining a medical sample beside test tubes",
    href: "/labs",
    tone: "yellow",
    category: "Diagnostic labs",
  },
  {
    title: "Hospitals",
    description: "Explore hospital services in one connected experience.",
    icon: Hospital,
    image: hospitalsServiceImage,
    imageAlt: "Patient receiving care in a modern hospital room",
    href: "/hospitals",
    tone: "rose",
    category: "Hospital services",
  },
];

const benefits = [
  {
    title: "Easy access to care",
    text: "Reach the services you need from one convenient digital home.",
    icon: HeartPulse,
  },
  {
    title: "A connected experience",
    text: "Move between wellness, records, shopping, and care services.",
    icon: Activity,
  },
  {
    title: "Support for your wellbeing",
    text: "Discover tools designed to support everyday health and wellness.",
    icon: Heart,
  },
  {
    title: "Services that fit your day",
    text: "Use Alakart online whenever it works for you.",
    icon: CalendarDays,
  },
];

const experienceTabs = [
  {
    label: "Wellness",
    title: "Make room for everyday wellbeing",
    text: "Explore wellness support such as Breathe Better from one convenient place.",
    icon: Wind,
    services: [{ title: "Breathe Better", href: "/breathe-better" }],
  },
  {
    label: "Care options",
    title: "Explore care services in one journey",
    text: "Find the clinics, labs, and hospitals available through the Alakart platform.",
    icon: Stethoscope,
    services: [
      { title: "Clinics", href: "/clinics" },
      { title: "Labs", href: "/labs" },
      { title: "Hospitals", href: "/hospitals" },
    ],
  },
  {
    label: "Health & everyday",
    title: "Keep useful services within reach",
    text: "Visit Health Vault and Shop from your Alakart experience.",
    icon: ShieldCheck,
    services: [
      { title: "Health Vault", href: "/vault" },
      { title: "Shop", href: "/shop" },
    ],
  },
];

const steps = [
  {
    number: "01",
    title: "Explore Services",
    text: "Discover the healthcare and wellness services available through Alakart.",
    icon: Search,
  },
  {
    number: "02",
    title: "Register or Login",
    text: "Create an account or sign in to continue to your Alakart dashboard.",
    icon: UserRound,
  },
  {
    number: "03",
    title: "Access Healthcare Services",
    text: "Choose from the services and tools available in your account.",
    icon: Stethoscope,
  },
  {
    number: "04",
    title: "Manage Your Wellness",
    text: "Return to your dashboard to keep your Alakart experience close at hand.",
    icon: HeartPulse,
  },
];

export default function PublicLanding() {
  preloadHeroImage(healthcareVideoPoster);
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("home");
  const [activeExperience, setActiveExperience] = useState(0);
  const [videoEnabled, setVideoEnabled] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [contactErrors, setContactErrors] = useState<ContactErrors>({});
  const [contactStatus, setContactStatus] = useState("");
  const loginState = location.state;

  function closeMenu() {
    setMenuOpen(false);
  }

  function clearContactError(field: ContactField) {
    setContactErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
    setContactStatus("");
  }

  function handleContactSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const fullName = String(formData.get("fullName") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const phone = String(formData.get("phone") ?? "").trim();
    const subject = String(formData.get("subject") ?? "").trim();
    const message = String(formData.get("message") ?? "").trim();
    const nextErrors: ContactErrors = {};

    if (fullName.length < 2) {
      nextErrors.fullName = "Enter your full name.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (!subject) {
      nextErrors.subject = "Enter a subject for your message.";
    }
    if (message.length < 10) {
      nextErrors.message = "Please enter at least 10 characters.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setContactErrors(nextErrors);
      setContactStatus("");
      return;
    }

    setContactErrors({});
    setContactStatus(
      "Your email app should open with a draft. It has not been sent until you send it there."
    );
    const emailBody = [
      `Name: ${fullName}`,
      `Email: ${email}`,
      `Phone: ${phone || "Not provided"}`,
      "",
      message,
    ].join("\n");
    const mailto = `mailto:info@alakartbiopharma.com?subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(emailBody)}`;
    window.location.href = mailto;
  }

  useEffect(() => {
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const compactViewport = window.matchMedia("(max-width: 760px)");
    const updateVideoPreference = () => {
      const shouldPlay = !motionPreference.matches && !compactViewport.matches;
      setVideoEnabled(shouldPlay);
      if (!shouldPlay) setVideoReady(false);
    };

    updateVideoPreference();
    motionPreference.addEventListener("change", updateVideoPreference);
    compactViewport.addEventListener("change", updateVideoPreference);

    return () => {
      motionPreference.removeEventListener("change", updateVideoPreference);
      compactViewport.removeEventListener("change", updateVideoPreference);
    };
  }, []);

  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;

    const sections = [
      "home",
      "about",
      "services",
      "why-alakart",
      "contact",
    ]
      .map((id) => document.getElementById(id))
      .filter((section): section is HTMLElement => section !== null);

    const sectionObserver = new IntersectionObserver(
      (entries) => {
        const currentSection = entries
          .filter((entry) => entry.isIntersecting)
          .sort((left, right) => left.boundingClientRect.top - right.boundingClientRect.top)[0];
        if (currentSection) setActiveSection(currentSection.target.id);
      },
      { rootMargin: "-25% 0px -62% 0px", threshold: 0 }
    );

    sections.forEach((section) => sectionObserver.observe(section));
    return () => sectionObserver.disconnect();
  }, []);

  const selectedExperience = experienceTabs[activeExperience];
  const ExperienceIcon = selectedExperience.icon;

  return (
    <LazyMotion features={domAnimation}>
    <main className="alakart-landing">
      <style>{`
        html {
          scroll-behavior: smooth;
          scroll-padding-top: 92px;
        }
        .alakart-landing {
          --landing-green: #1b6844;
          --landing-dark: #183d2e;
          --landing-muted: #64746b;
          --landing-line: #e4ede7;
          min-height: 100vh;
          overflow-x: clip;
          background: #fff;
          color: var(--landing-dark);
          font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        }
        .alakart-landing * { box-sizing: border-box; }
        .alakart-landing a:focus-visible,
        .alakart-landing button:focus-visible {
          outline: 3px solid #65a779;
          outline-offset: 3px;
        }
        .landing-shell { width: min(1180px, calc(100% - 48px)); margin: 0 auto; }
        .landing-header {
          position: sticky;
          top: 0;
          z-index: 20;
          border-bottom: 1px solid rgba(228, 237, 231, .72);
          background: rgba(255, 255, 255, .88);
          backdrop-filter: blur(18px);
        }
        .landing-nav {
          min-height: 82px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 30px;
        }
        .landing-brand { display: inline-flex; align-items: center; flex: 0 0 auto; }
        .landing-brand img { display: block; width: 138px; height: auto; }
        .landing-links { display: flex; align-items: center; gap: clamp(18px, 2.4vw, 34px); }
        .landing-links a, .landing-footer-links a {
          position: relative;
          color: #53665b;
          font-size: 13px;
          font-weight: 650;
          text-decoration: none;
          transition: color .18s ease;
        }
        .landing-links a { padding: 11px 0; }
        .landing-links a::after {
          position: absolute;
          right: 0;
          bottom: 3px;
          left: 0;
          height: 2px;
          border-radius: 2px;
          background: var(--landing-green);
          content: "";
          transform: scaleX(0);
          transform-origin: left;
          transition: transform .2s ease;
        }
        .landing-links a:hover,
        .landing-links a.is-active,
        .landing-footer-links a:hover { color: var(--landing-green); }
        .landing-links a:hover::after,
        .landing-links a.is-active::after { transform: scaleX(1); }
        .landing-actions { display: flex; align-items: center; gap: 10px; }
        .landing-button {
          min-height: 44px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          padding: 0 19px;
          border: 1px solid transparent;
          border-radius: 999px;
          font-size: 13px;
          font-weight: 750;
          text-decoration: none;
          transition: transform .18s ease, box-shadow .18s ease, background .18s ease;
        }
        .landing-button:hover { transform: translateY(-2px); }
        .landing-button-primary { background: var(--landing-green); color: #fff; box-shadow: 0 8px 18px rgba(21, 93, 59, .15); }
        .landing-button-primary:hover { background: #104c30; box-shadow: 0 11px 22px rgba(21, 93, 59, .2); }
        .landing-button-outline { border-color: #d7e5dc; background: #fff; color: var(--landing-dark); }
        .landing-button-outline:hover { background: #f5faf6; }
        .landing-menu-toggle { display: none; width: 42px; height: 42px; place-items: center; border: 1px solid var(--landing-line); border-radius: 50%; background: #fff; color: var(--landing-dark); }
        .landing-hero {
          position: relative;
          isolation: isolate;
          overflow: hidden;
          min-height: min(760px, calc(100vh - 82px));
          display: flex;
          align-items: center;
          padding: 70px 0 62px;
          background: #edf4ee;
        }
        .landing-hero-media {
          position: absolute;
          z-index: -1;
          inset: 0;
          overflow: hidden;
          background: #e8f1e9;
        }
        .landing-hero-poster,
        .landing-hero-video {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center 42%;
        }
        .landing-hero-poster { opacity: 1; }
        .landing-hero-video {
          opacity: 0;
          filter: saturate(.78) brightness(1.02);
          transition: opacity .7s ease;
        }
        .landing-hero-video.is-ready { opacity: 1; }
        .landing-hero-overlay {
          position: absolute;
          inset: 0;
          background:
            linear-gradient(90deg, rgba(248, 251, 248, .97) 0%, rgba(246, 250, 246, .91) 43%, rgba(241, 248, 242, .42) 72%, rgba(240, 247, 241, .18) 100%),
            linear-gradient(0deg, rgba(246, 250, 246, .34), rgba(246, 250, 246, .12));
        }
        .landing-hero-grid { position: relative; z-index: 1; display: grid; grid-template-columns: minmax(0, 1fr); align-items: center; }
        .landing-eyebrow { display: inline-flex; align-items: center; gap: 9px; color: #3d8358; font-size: 11px; font-weight: 800; letter-spacing: .13em; text-transform: uppercase; }
        .landing-eyebrow::before { width: 25px; height: 2px; border-radius: 3px; background: #74ad83; content: ""; }
        .landing-hero h1 { max-width: 620px; margin: 20px 0 18px; color: #183d2e; font-size: clamp(40px, 4.35vw, 56px); font-weight: 740; letter-spacing: -.05em; line-height: 1.1; }
        .landing-hero h1 span { color: #286f48; background: linear-gradient(100deg, #286f48 6%, #57966a 93%); background-clip: text; -webkit-text-fill-color: transparent; }
        .landing-hero-copy { max-width: 515px; color: #5f7167; font-size: 15px; line-height: 1.8; }
        .landing-hero-actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 30px; }
        .landing-trust-line { display: flex; align-items: center; gap: 10px; margin-top: 25px; color: #52685a; font-size: 12px; }
        .landing-trust-icon { width: 27px; height: 27px; display: grid; place-items: center; border-radius: 50%; background: #e1f0e4; color: #317b4f; }
        .landing-section { padding: 94px 0; }
        .landing-section-soft { background: #f7faf7; }
        .landing-section-heading { max-width: 650px; margin: 0 auto 46px; text-align: center; }
        .landing-kicker { color: #4a9165; font-size: 11px; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; }
        .landing-section-heading h2 { margin: 13px 0 12px; color: var(--landing-dark); font-size: clamp(30px, 4vw, 43px); font-weight: 740; letter-spacing: -.04em; line-height: 1.14; }
        .landing-section-heading p { color: var(--landing-muted); font-size: 14px; line-height: 1.8; }
        .landing-about-grid { display: grid; grid-template-columns: .9fr 1.1fr; align-items: center; gap: 66px; }
        .landing-about-art { position: relative; min-height: 390px; overflow: hidden; border: 1px solid #e1ebe3; border-radius: 25px; background: #eaf3ec; box-shadow: 0 18px 42px rgba(36, 75, 48, .1); }
        .landing-about-photo { display: block; width: 100%; height: 390px; object-fit: cover; object-position: center; }
        .landing-about-art::after { position: absolute; inset: 35% 0 0; background: linear-gradient(180deg, transparent, rgba(20, 52, 35, .38)); content: ""; pointer-events: none; }
        .landing-about-caption { position: absolute; z-index: 1; right: 20px; bottom: 20px; left: 20px; display: flex; align-items: center; gap: 9px; padding: 13px 15px; border: 1px solid rgba(255,255,255,.7); border-radius: 13px; background: rgba(255,255,255,.94); color: #385e46; font-size: 12px; font-weight: 700; box-shadow: 0 8px 20px rgba(30, 71, 46, .08); }
        .landing-about-caption svg { flex: 0 0 auto; color: #348052; }
        .landing-about-copy h2 { max-width: 510px; margin: 14px 0 17px; color: var(--landing-dark); font-size: clamp(31px, 4vw, 43px); letter-spacing: -.045em; line-height: 1.12; }
        .landing-about-copy > p { max-width: 530px; color: var(--landing-muted); font-size: 14px; line-height: 1.9; }
        .landing-about-points { display: grid; grid-template-columns: 1fr 1fr; gap: 13px 20px; margin-top: 25px; }
        .landing-about-point { display: flex; align-items: center; gap: 9px; color: #395c48; font-size: 12px; font-weight: 650; }
        .landing-about-point svg { flex: 0 0 auto; color: #3e9762; }
        .landing-services-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); align-items: stretch; gap: 18px; }
        .landing-service-card { min-height: 380px; height: 100%; display: flex; flex-direction: column; align-items: flex-start; padding: 14px; border: 1px solid #e8eee9; border-radius: 23px; background: #fff; box-shadow: 0 6px 20px rgba(34, 79, 49, .025); transition: transform .24s ease, box-shadow .24s ease, border-color .24s ease; }
        .landing-service-card:hover { transform: translateY(-5px); border-color: #cfe2d4; box-shadow: 0 20px 40px rgba(34, 79, 49, .1); }
        .landing-service-art { position: relative; width: 100%; aspect-ratio: 16 / 10; overflow: hidden; border-radius: 16px; background: #eaf3ec; box-shadow: 0 8px 20px rgba(34, 79, 49, .08); }
        .landing-service-art img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: center; transition: transform .45s ease; }
        .landing-service-art::before { position: absolute; z-index: 1; right: 0; bottom: 0; left: 0; height: 55%; background: linear-gradient(180deg, transparent, rgba(17, 47, 31, .62)); content: ""; pointer-events: none; }
        .landing-service-card:hover .landing-service-art:not(.is-fallback) img { transform: scale(1.05); }
        .landing-service-art.mint { background: linear-gradient(125deg, #e5f5e9, #f4fbf5); color: #26734b; }
        .landing-service-art.blue { background: linear-gradient(125deg, #e7f1f7, #f4f9fb); color: #447c9d; }
        .landing-service-art.peach { background: linear-gradient(125deg, #fff0e6, #fff8f2); color: #c27646; }
        .landing-service-art.lavender { background: linear-gradient(125deg, #eeeafa, #f8f6fc); color: #7965a8; }
        .landing-service-art.yellow { background: linear-gradient(125deg, #f9f2d9, #fdf9ed); color: #9c8134; }
        .landing-service-art.rose { background: linear-gradient(125deg, #f8e9eb, #fcf5f5); color: #b15d6d; }
        .landing-service-art.is-fallback::before { display: none; }
        .landing-service-icon { position: absolute; z-index: 2; top: 12px; right: 12px; width: 38px; height: 38px; display: grid; place-items: center; border: 1px solid rgba(255,255,255,.8); border-radius: 12px; background: rgba(255,255,255,.92); color: #26734b; box-shadow: 0 4px 12px rgba(20, 52, 35, .13); }
        .landing-service-fallback-icon { position: absolute; top: 50%; left: 50%; width: 48px; height: 48px; transform: translate(-50%, -50%); }
        .landing-service-category { position: absolute; z-index: 2; bottom: 13px; left: 14px; color: #fff; font-size: 9px; font-weight: 800; letter-spacing: .1em; text-shadow: 0 1px 5px rgba(0,0,0,.28); text-transform: uppercase; }
        .landing-service-art.is-fallback .landing-service-category { color: currentColor; text-shadow: none; }
        .landing-service-card h3 { margin: 19px 9px 7px; color: var(--landing-dark); font-size: 17px; }
        .landing-service-card p { min-height: 40px; margin: 0 9px 18px; color: var(--landing-muted); font-size: 12px; line-height: 1.7; }
        .landing-service-link { display: inline-flex; align-items: center; gap: 6px; margin: auto 0 0 9px; padding: 7px 0; color: #26734b; font-size: 12px; font-weight: 750; text-decoration: none; }
        .landing-service-link svg { transition: transform .18s ease; }
        .landing-service-link:hover { color: #104c30; }
        .landing-service-link:hover svg { transform: translateX(4px); }
        .landing-experience-section { position: relative; overflow: hidden; padding: 96px 0; background: linear-gradient(120deg, #f2f8f3 0%, #fbfdfb 54%, #eef6f0 100%); }
        .landing-experience-grid { position: relative; display: grid; grid-template-columns: .9fr 1.1fr; align-items: center; gap: 68px; }
        .landing-experience-copy h2 { max-width: 500px; margin: 14px 0 16px; color: var(--landing-dark); font-size: clamp(31px, 4vw, 44px); letter-spacing: -.045em; line-height: 1.12; }
        .landing-experience-copy > p { max-width: 480px; color: var(--landing-muted); font-size: 14px; line-height: 1.85; }
        .landing-experience-choices { display: grid; gap: 9px; margin-top: 27px; }
        .landing-experience-choices button { min-height: 51px; display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 0 16px; border: 1px solid #e1ebe3; border-radius: 13px; background: rgba(255,255,255,.72); color: #4d6755; font-size: 12px; font-weight: 720; text-align: left; transition: background .2s ease, color .2s ease, border-color .2s ease, transform .2s ease; }
        .landing-experience-choices button:hover { transform: translateX(3px); border-color: #b7d6bf; }
        .landing-experience-choices button.is-selected { border-color: #155d3b; background: #155d3b; color: #fff; box-shadow: 0 8px 18px rgba(21, 93, 59, .14); }
        .landing-experience-choices button svg { transition: transform .2s ease; }
        .landing-experience-choices button.is-selected svg { transform: rotate(45deg); }
        .landing-experience-preview { position: relative; min-height: 410px; display: grid; place-items: center; overflow: hidden; border: 1px solid #deebe1; border-radius: 28px; background: linear-gradient(145deg, #e6f3e9, #f7fbf7 65%, #eaf5ec); }
        .landing-experience-card { position: relative; z-index: 1; width: min(84%, 430px); padding: 30px; border: 1px solid rgba(255,255,255,.92); border-radius: 25px; background: rgba(255,255,255,.9); box-shadow: 0 20px 55px rgba(35, 83, 49, .12); animation: landing-experience-enter .35s ease both; }
        .landing-experience-card-icon { width: 54px; height: 54px; display: grid; place-items: center; border-radius: 17px; background: #e7f4e9; color: #26734b; }
        .landing-experience-card-label { display: block; margin-top: 22px; color: #4a9165; font-size: 10px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; }
        .landing-experience-card h3 { margin: 8px 0 10px; color: var(--landing-dark); font-size: 22px; letter-spacing: -.03em; }
        .landing-experience-card p { color: var(--landing-muted); font-size: 12px; line-height: 1.8; }
        .landing-experience-service-links { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 21px; }
        .landing-experience-service-links a { display: inline-flex; align-items: center; gap: 6px; padding: 9px 11px; border: 1px solid #e2ece4; border-radius: 999px; background: #fbfdfb; color: #376448; font-size: 10px; font-weight: 720; text-decoration: none; transition: border-color .18s ease, background .18s ease; }
        .landing-experience-service-links a:hover { border-color: #a9cfb2; background: #f0f8f1; }
        .landing-benefit-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 18px; }
        .landing-benefit { padding: 22px 18px; border: 1px solid #e5ede7; border-radius: 18px; background: #fff; transition: transform .2s ease, box-shadow .2s ease, border-color .2s ease; }
        .landing-benefit:hover { transform: translateY(-3px); border-color: #d3e6d8; box-shadow: 0 13px 28px rgba(34, 79, 49, .07); }
        .landing-benefit-icon { width: 43px; height: 43px; display: grid; place-items: center; border-radius: 14px; background: #e9f5ec; color: #2d8051; }
        .landing-benefit h3 { margin: 17px 0 8px; color: var(--landing-dark); font-size: 15px; }
        .landing-benefit p { color: var(--landing-muted); font-size: 12px; line-height: 1.7; }
        .landing-steps { display: grid; grid-template-columns: repeat(4, 1fr); gap: 24px; position: relative; }
        .landing-step { position: relative; padding: 0 15px; text-align: center; }
        .landing-step-icon { position: relative; z-index: 1; width: 70px; height: 70px; display: grid; place-items: center; margin: 0 auto 18px; border: 7px solid #f7faf7; border-radius: 50%; background: #e6f3e9; color: #26734b; }
        .landing-step-icon svg { transition: transform .2s ease; }
        .landing-step:hover .landing-step-icon svg { transform: scale(1.12) rotate(-5deg); }
        .landing-step-number { color: #6ea77e; font-size: 10px; font-weight: 850; letter-spacing: .12em; }
        .landing-step h3 { margin: 8px 0; font-size: 17px; }
        .landing-step p { max-width: 280px; margin: 0 auto; color: var(--landing-muted); font-size: 12px; line-height: 1.75; }
        .landing-step-line { position: absolute; top: 34px; left: 64%; width: 72%; border-top: 1px dashed #b6d2be; }
        .landing-step-action { display: inline-flex; align-items: center; gap: 5px; margin-top: 13px; color: #28764a; font-size: 11px; font-weight: 750; text-decoration: none; }
        .landing-step-action:hover { color: #104c30; }
        .landing-step-auth-links { display: flex; align-items: center; justify-content: center; gap: 8px; margin-top: 13px; color: #89978e; font-size: 11px; }
        .landing-step-auth-links a { color: #28764a; font-weight: 750; text-decoration: none; }
        .landing-contact { padding: 96px 0; background: #f5f8f4; color: var(--landing-dark); }
        .landing-contact-grid { display: grid; grid-template-columns: .82fr 1.18fr; align-items: start; gap: 64px; }
        .landing-contact-copy { padding-top: 15px; }
        .landing-contact h2 { margin: 12px 0 13px; color: var(--landing-dark); font-size: clamp(32px, 4vw, 44px); letter-spacing: -.045em; line-height: 1.12; }
        .landing-contact-copy > p { max-width: 430px; margin: 0; color: var(--landing-muted); font-size: 14px; line-height: 1.8; }
        .landing-contact-details { display: grid; gap: 13px; margin-top: 30px; }
        .landing-contact-item { display: flex; align-items: center; gap: 13px; color: #405d4a; text-decoration: none; }
        .landing-contact-item:hover .landing-contact-item-copy strong { color: #1b6844; }
        .landing-contact-item-icon { width: 42px; height: 42px; display: grid; flex: 0 0 auto; place-items: center; border: 1px solid #e1ebe3; border-radius: 13px; background: #fff; color: #347e51; }
        .landing-contact-item-copy { display: flex; flex-direction: column; gap: 3px; }
        .landing-contact-item-copy span { color: #819087; font-size: 10px; font-weight: 750; letter-spacing: .07em; text-transform: uppercase; }
        .landing-contact-item-copy strong { color: #385945; font-size: 12px; font-weight: 650; transition: color .18s ease; }
        .landing-contact-hours { display: flex; align-items: flex-start; gap: 11px; margin-top: 27px; padding-top: 20px; border-top: 1px solid #e1e9e2; color: #6b7b71; font-size: 11px; line-height: 1.65; }
        .landing-contact-hours svg { flex: 0 0 auto; margin-top: 2px; color: #4a8960; }
        .landing-contact-form { padding: 30px; border: 1px solid #e5ece6; border-radius: 22px; background: #fff; box-shadow: 0 14px 40px rgba(34, 79, 49, .07); }
        .landing-contact-form h3 { margin: 0 0 6px; color: var(--landing-dark); font-size: 20px; letter-spacing: -.025em; }
        .landing-contact-form-intro { margin: 0 0 22px; color: var(--landing-muted); font-size: 12px; line-height: 1.7; }
        .landing-contact-fields { display: grid; grid-template-columns: 1fr 1fr; gap: 15px 14px; }
        .landing-contact-field { min-width: 0; display: flex; flex-direction: column; gap: 7px; }
        .landing-contact-field-full { grid-column: 1 / -1; }
        .landing-contact-field label { color: #395845; font-size: 11px; font-weight: 700; }
        .landing-contact-field input,
        .landing-contact-field textarea { width: 100%; min-height: 46px; padding: 11px 13px; border: 1px solid #dfe8e1; border-radius: 10px; background: #fcfdfc; color: var(--landing-dark); font: inherit; font-size: 12px; outline: none; transition: border-color .18s ease, box-shadow .18s ease, background .18s ease; }
        .landing-contact-field textarea { min-height: 116px; resize: vertical; }
        .landing-contact-field input::placeholder,
        .landing-contact-field textarea::placeholder { color: #9aa79e; }
        .landing-contact-field input:focus,
        .landing-contact-field textarea:focus { border-color: #64a078; background: #fff; box-shadow: 0 0 0 3px rgba(77, 145, 98, .13); }
        .landing-contact-field input[aria-invalid="true"],
        .landing-contact-field textarea[aria-invalid="true"] { border-color: #c75c57; }
        .landing-contact-error { color: #b33d38; font-size: 10px; }
        .landing-contact-submit { min-height: 46px; margin-top: 17px; cursor: pointer; }
        .landing-contact-status { margin: 12px 0 0; color: #536c5a; font-size: 11px; line-height: 1.65; }
        .landing-contact-form-note { margin: 12px 0 0; color: #7a8980; font-size: 10px; line-height: 1.6; }
        .landing-footer { padding: 32px 0; background: #103c2a; color: rgba(255,255,255,.68); }
        .landing-footer-main { display: flex; align-items: center; justify-content: space-between; gap: 28px; }
        .landing-footer-brand { display: flex; flex-direction: column; gap: 8px; }
        .landing-footer-brand img { width: 111px; height: auto; filter: brightness(0) invert(1); }
        .landing-footer-brand p { font-size: 10px; }
        .landing-footer-links { display: flex; flex-wrap: wrap; gap: 20px; }
        .landing-footer-links a { color: rgba(255,255,255,.75); font-size: 11px; }
        .landing-copyright { margin-top: 25px; padding-top: 18px; border-top: 1px solid rgba(255,255,255,.12); font-size: 10px; text-align: center; }
        .landing-landing-anchor { scroll-margin-top: 92px; }
        .landing-links a:focus-visible::after { transform: scaleX(1); }
        @keyframes landing-menu-enter { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes landing-experience-enter { from { opacity: 0; transform: translateY(11px); } to { opacity: 1; transform: translateY(0); } }
        @media (max-width: 960px) {
          .landing-nav { gap: 18px; }
          .landing-links { gap: 15px; }
          .landing-links a { font-size: 11px; }
          .landing-hero-grid { gap: 0; }
          .landing-experience-grid { gap: 38px; }
          .landing-benefit-grid { grid-template-columns: repeat(2, 1fr); }
          .landing-steps { grid-template-columns: repeat(2, 1fr); row-gap: 38px; }
          .landing-step-line { display: none; }
          .landing-contact-grid { gap: 38px; }
        }
        @media (max-width: 760px) {
          .landing-shell { width: min(100% - 36px, 560px); }
          .landing-nav { min-height: 70px; }
          .landing-brand img { width: 118px; }
          .landing-menu-toggle { display: grid; }
          .landing-links {
            position: absolute;
            top: calc(100% + 1px);
            right: 0;
            left: 0;
            display: none;
            align-items: stretch;
            flex-direction: column;
            gap: 0;
            padding: 10px 24px 18px;
            border-bottom: 1px solid var(--landing-line);
            background: #fff;
            box-shadow: 0 14px 22px rgba(24, 63, 39, .07);
          }
          .landing-links.is-open { display: flex; animation: landing-menu-enter .24s ease both; }
          .landing-links a { padding: 13px 0; font-size: 13px; }
          .landing-actions { margin-left: auto; }
          .landing-actions .landing-button { min-height: 39px; padding: 0 13px; font-size: 11px; }
          .landing-hero { min-height: auto; padding: 58px 0 52px; }
          .landing-hero-grid { grid-template-columns: 1fr; gap: 0; }
          .landing-hero h1 { max-width: 560px; font-size: clamp(41px, 9vw, 59px); }
          .landing-hero-copy { font-size: 14px; }
          .landing-hero-overlay { background: linear-gradient(90deg, rgba(248, 251, 248, .95), rgba(244, 249, 245, .83)); }
          .landing-section { padding: 70px 0; }
          .landing-about-grid { grid-template-columns: 1fr; gap: 32px; }
          .landing-about-art, .landing-about-photo { min-height: 0; height: 330px; }
          .landing-services-grid { grid-template-columns: repeat(2, 1fr); }
          .landing-experience-section { padding: 70px 0; }
          .landing-experience-grid { grid-template-columns: 1fr; gap: 30px; }
          .landing-experience-preview { min-height: 380px; }
          .landing-steps { gap: 22px; }
          .landing-step { padding: 0 8px; }
          .landing-step-line { left: 67%; width: 68%; }
          .landing-contact-grid { grid-template-columns: 1fr; gap: 32px; }
          .landing-footer-main { align-items: flex-start; flex-direction: column; }
        }
        @media (max-width: 480px) {
          .landing-shell { width: calc(100% - 30px); }
          .landing-actions { gap: 6px; }
          .landing-actions .landing-button { min-height: 36px; padding: 0 10px; font-size: 10px; }
          .landing-menu-toggle { width: 37px; height: 37px; }
          .landing-hero { padding-top: 44px; }
          .landing-hero h1 { font-size: 42px; }
          .landing-hero-actions { gap: 9px; }
          .landing-hero-actions .landing-button { min-height: 43px; padding: 0 14px; font-size: 11px; }
          .landing-trust-line { font-size: 10px; }
          .landing-section { padding: 58px 0; }
          .landing-section-heading { margin-bottom: 30px; }
          .landing-services-grid { grid-template-columns: 1fr; gap: 12px; }
          .landing-service-card { min-height: 0; }
          .landing-benefit-grid { grid-template-columns: 1fr 1fr; gap: 10px; }
          .landing-benefit { padding: 17px 13px; }
          .landing-experience-preview { min-height: 355px; border-radius: 24px; }
          .landing-experience-card { width: calc(100% - 34px); padding: 22px; }
          .landing-experience-card h3 { font-size: 19px; }
          .landing-benefit h3 { font-size: 13px; }
          .landing-benefit p { font-size: 11px; }
          .landing-about-points { grid-template-columns: 1fr; }
          .landing-about-art, .landing-about-photo { height: 270px; }
          .landing-about-caption { right: 12px; bottom: 12px; left: 12px; padding: 11px 12px; font-size: 10px; }
          .landing-steps { grid-template-columns: 1fr; gap: 30px; }
          .landing-step-icon { margin-bottom: 11px; }
          .landing-contact { padding: 62px 0; }
          .landing-contact-form { padding: 21px; border-radius: 18px; }
          .landing-contact-fields { grid-template-columns: 1fr; gap: 13px; }
          .landing-contact-field-full { grid-column: auto; }
          .landing-footer-links { gap: 14px; }
        }
        @media (prefers-reduced-motion: reduce) {
          html { scroll-behavior: auto; }
          .alakart-landing *, .alakart-landing *::before, .alakart-landing *::after {
            animation-duration: .01ms !important;
            animation-iteration-count: 1 !important;
            scroll-behavior: auto !important;
            transition-duration: .01ms !important;
          }
        }
      `}</style>

      <header className="landing-header">
        <div className="landing-shell landing-nav">
          <a className="landing-brand" href="#home" aria-label="Alakart home">
            <img src={logo} alt="Alakart Bio Pharma" loading="eager" decoding="async" />
          </a>
          <nav
            className={`landing-links${menuOpen ? " is-open" : ""}`}
            aria-label="Main navigation"
          >
            <a className={activeSection === "home" ? "is-active" : ""} aria-current={activeSection === "home" ? "location" : undefined} href="#home" onClick={closeMenu}>Home</a>
            <a className={activeSection === "about" ? "is-active" : ""} aria-current={activeSection === "about" ? "location" : undefined} href="#about" onClick={closeMenu}>About Us</a>
            <a className={activeSection === "services" ? "is-active" : ""} aria-current={activeSection === "services" ? "location" : undefined} href="#services" onClick={closeMenu}>Our Services</a>
            <a className={activeSection === "why-alakart" ? "is-active" : ""} aria-current={activeSection === "why-alakart" ? "location" : undefined} href="#why-alakart" onClick={closeMenu}>Why Alakart</a>
            <a className={activeSection === "contact" ? "is-active" : ""} aria-current={activeSection === "contact" ? "location" : undefined} href="#contact" onClick={closeMenu}>Contact Us</a>
          </nav>
          <div className="landing-actions">
            <Link className="landing-button landing-button-primary" to="/login" state={loginState}>Sign in</Link>
            <button
              className="landing-menu-toggle"
              type="button"
              aria-label={menuOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
          </div>
        </div>
      </header>

      <section className="landing-hero landing-landing-anchor" id="home">
        <div className="landing-hero-media" aria-hidden="true">
          <img
            className="landing-hero-poster"
            src={healthcareVideoPoster}
            alt=""
            width="1200"
            height="675"
            loading="eager"
            fetchPriority="high"
            decoding="async"
          />
          {videoEnabled && (
            <video
              className={`landing-hero-video${videoReady ? " is-ready" : ""}`}
              autoPlay
              muted
              loop
              playsInline
              preload="none"
              onCanPlay={() => setVideoReady(true)}
              onError={() => setVideoReady(false)}
              poster={healthcareVideoPoster}
            >
              <source src={healthcareVideo} type="video/mp4" />
            </video>
          )}
          <div className="landing-hero-overlay" />
        </div>
        <div className="landing-shell landing-hero-grid">
          <LandingReveal>
            <span className="landing-eyebrow">A healthier you, made simpler</span>
            <h1>Your Health. Your Wellness. <span>All in One Place.</span></h1>
            <p className="landing-hero-copy">
              Alakart brings wellness tools and healthcare services together in one
              convenient digital experience, so you can focus on what matters most.
            </p>
            <div className="landing-hero-actions">
              <Link className="landing-button landing-button-primary" to="/register">
                Get Started <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <a className="landing-button landing-button-outline" href="#services">
                Explore Services <ArrowDown size={15} aria-hidden="true" />
              </a>
            </div>
            <div className="landing-trust-line">
              <span className="landing-trust-icon"><Check size={15} aria-hidden="true" /></span>
              One connected experience for your health and wellness
            </div>
          </LandingReveal>
        </div>
      </section>

      <section className="landing-section landing-landing-anchor" id="about">
        <div className="landing-shell landing-about-grid">
          <LandingReveal className="landing-about-art">
            <img
              className="landing-about-photo"
              src={aboutPhoto}
              alt="A doctor reviewing diagnostic information with a patient"
              width="1200"
              height="675"
              loading="lazy"
              decoding="async"
            />
            <span className="landing-about-caption">
              <Activity size={16} aria-hidden="true" />
              Care and diagnostic services, connected
            </span>
          </LandingReveal>
          <LandingReveal className="landing-about-copy" delay={0.08}>
            <span className="landing-kicker">About Alakart</span>
            <h2>Healthcare that feels more connected.</h2>
            <p>
              Alakart is a digital healthcare and wellness platform designed to bring
              useful services closer together. From everyday wellbeing to health
              information and care options, explore what you need through one
              convenient experience.
            </p>
            <div className="landing-about-points">
              <span className="landing-about-point"><Check size={16} /> Services in one place</span>
              <span className="landing-about-point"><Check size={16} /> Simple digital access</span>
              <span className="landing-about-point"><Check size={16} /> Wellness-focused tools</span>
              <span className="landing-about-point"><Check size={16} /> Made for everyday use</span>
            </div>
          </LandingReveal>
        </div>
      </section>

      <section className="landing-section landing-section-soft landing-landing-anchor" id="services">
        <div className="landing-shell">
          <LandingReveal className="landing-section-heading">
            <span className="landing-kicker">Featured Services</span>
            <h2>Explore the Alakart experience</h2>
            <p>Discover the tools and services available across the Alakart platform.</p>
          </LandingReveal>
          <div className="landing-services-grid">
            {services.map(({ title, description, icon: Icon, image, imageAlt, href, tone, category }, index) => (
              <LandingReveal
                as="article"
                className="landing-service-card"
                delay={(index % 3) * 0.06}
                key={title}
              >
                <ServiceArtwork
                  image={image}
                  alt={imageAlt}
                  icon={Icon}
                  tone={tone}
                  category={category}
                />
                <h3>{title}</h3>
                <p>{description}</p>
                <Link className="landing-service-link" to={href}>
                  Explore <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </LandingReveal>
            ))}
          </div>
        </div>
      </section>

      <section className="landing-experience-section landing-landing-anchor" id="experience">
        <div className="landing-shell landing-experience-grid">
          <LandingReveal className="landing-experience-copy">
            <span className="landing-kicker">Healthcare &amp; Wellness Experience</span>
            <h2>One platform. Different ways to care for your wellbeing.</h2>
            <p>
              Explore the Alakart services that fit what you are looking for,
              from everyday wellness to care options and health information.
            </p>
            <div className="landing-experience-choices" role="group" aria-label="Explore Alakart services">
              {experienceTabs.map(({ label }, index) => (
                <button
                  className={activeExperience === index ? "is-selected" : ""}
                  type="button"
                  key={label}
                  aria-pressed={activeExperience === index}
                  onClick={() => setActiveExperience(index)}
                >
                  {label}
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              ))}
            </div>
          </LandingReveal>
          <LandingReveal className="landing-experience-preview" delay={0.08}>
            <article
              className="landing-experience-card"
              key={selectedExperience.label}
              aria-live="polite"
            >
              <span className="landing-experience-card-icon">
                <ExperienceIcon size={25} aria-hidden="true" />
              </span>
              <span className="landing-experience-card-label">{selectedExperience.label}</span>
              <h3>{selectedExperience.title}</h3>
              <p>{selectedExperience.text}</p>
              <div className="landing-experience-service-links">
                {selectedExperience.services.map(({ title, href }) => (
                  <Link to={href} key={title}>
                    {title} <ArrowRight size={13} aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </article>
          </LandingReveal>
        </div>
      </section>

      <section className="landing-section landing-landing-anchor" id="why-alakart">
        <div className="landing-shell">
          <LandingReveal className="landing-section-heading">
            <span className="landing-kicker">Why Alakart</span>
            <h2>More convenient care starts here</h2>
            <p>Bring everyday health and wellness tools into a more connected digital experience.</p>
          </LandingReveal>
          <div className="landing-benefit-grid">
            {benefits.map(({ title, text, icon: Icon }, index) => (
              <LandingReveal
                as="article"
                className="landing-benefit"
                delay={(index % 3) * 0.06}
                key={title}
              >
                <span className="landing-benefit-icon"><Icon size={21} aria-hidden="true" /></span>
                <h3>{title}</h3>
                <p>{text}</p>
              </LandingReveal>
            ))}
          </div>
        </div>
      </section>

      <section className="landing-section landing-section-soft landing-landing-anchor" id="how-it-works">
        <div className="landing-shell">
          <LandingReveal className="landing-section-heading">
            <span className="landing-kicker">How It Works</span>
            <h2>Your next step, made simple</h2>
            <p>Start with an account and find your way to the services that matter to you.</p>
          </LandingReveal>
          <div className="landing-steps">
            {steps.map(({ number, title, text, icon: Icon }, index) => (
              <LandingReveal
                as="article"
                className="landing-step"
                delay={(index % 4) * 0.06}
                key={number}
              >
                <span className="landing-step-icon"><Icon size={25} aria-hidden="true" /></span>
                {index < steps.length - 1 && <span className="landing-step-line" aria-hidden="true" />}
                <span className="landing-step-number">STEP {number}</span>
                <h3>{title}</h3>
                <p>{text}</p>
                {index === 0 && (
                  <a className="landing-step-action" href="#services">
                    Browse services <ArrowRight size={14} aria-hidden="true" />
                  </a>
                )}
                {index === 1 && (
                  <div className="landing-step-auth-links">
                    <Link to="/register">Register</Link>
                    <span>or</span>
                    <Link to="/login" state={loginState}>Login</Link>
                  </div>
                )}
                {index === 2 && (
                  <Link className="landing-step-action" to="/clinics">
                    Explore care <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                )}
                {index === 3 && (
                  <Link className="landing-step-action" to="/login" state={loginState}>
                    Sign in to your dashboard <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                )}
              </LandingReveal>
            ))}
          </div>
        </div>
      </section>

      <section className="landing-contact landing-landing-anchor" id="contact">
        <div className="landing-shell landing-contact-grid">
          <div className="landing-contact-copy">
            <span className="landing-kicker">Contact Us</span>
            <h2>Let&apos;s Connect</h2>
            <p>
              Have a question about Alakart? Reach out to our support team and
              we&apos;ll be glad to help.
            </p>
            <div className="landing-contact-details">
              <a className="landing-contact-item" href="mailto:info@alakartbiopharma.com">
                <span className="landing-contact-item-icon"><Mail size={18} aria-hidden="true" /></span>
                <span className="landing-contact-item-copy">
                  <span>Email</span>
                  <strong>info@alakartbiopharma.com</strong>
                </span>
              </a>
              <a className="landing-contact-item" href="tel:9849110259">
                <span className="landing-contact-item-icon"><Phone size={18} aria-hidden="true" /></span>
                <span className="landing-contact-item-copy">
                  <span>Phone</span>
                  <strong>9849110259</strong>
                </span>
              </a>
              <a
                className="landing-contact-item"
                href="https://alakartbiopharma.com/"
                target="_blank"
                rel="noopener noreferrer"
              >
                <span className="landing-contact-item-icon"><Globe2 size={18} aria-hidden="true" /></span>
                <span className="landing-contact-item-copy">
                  <span>Website</span>
                  <strong>alakartbiopharma.com</strong>
                </span>
              </a>
            </div>
            <div className="landing-contact-hours">
              <Clock3 size={17} aria-hidden="true" />
              <span><strong>Support hours</strong><br />Monday–Saturday, 9:00 AM–6:00 PM IST</span>
            </div>
          </div>
          <form
            className="landing-contact-form"
            noValidate
            onSubmit={handleContactSubmit}
          >
            <h3>Send us a message</h3>
            <p className="landing-contact-form-intro">
              Complete the form to prepare an email to our support team.
            </p>
            <div className="landing-contact-fields">
              <div className="landing-contact-field">
                <label htmlFor="landing-contact-name">Full Name</label>
                <input
                  id="landing-contact-name"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  placeholder="Your name"
                  required
                  minLength={2}
                  maxLength={100}
                  aria-invalid={Boolean(contactErrors.fullName)}
                  aria-describedby={contactErrors.fullName ? "landing-contact-name-error" : undefined}
                  onChange={() => clearContactError("fullName")}
                />
                {contactErrors.fullName && (
                  <span className="landing-contact-error" id="landing-contact-name-error">
                    {contactErrors.fullName}
                  </span>
                )}
              </div>
              <div className="landing-contact-field">
                <label htmlFor="landing-contact-email">Email Address</label>
                <input
                  id="landing-contact-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  required
                  maxLength={254}
                  aria-invalid={Boolean(contactErrors.email)}
                  aria-describedby={contactErrors.email ? "landing-contact-email-error" : undefined}
                  onChange={() => clearContactError("email")}
                />
                {contactErrors.email && (
                  <span className="landing-contact-error" id="landing-contact-email-error">
                    {contactErrors.email}
                  </span>
                )}
              </div>
              <div className="landing-contact-field">
                <label htmlFor="landing-contact-phone">Phone Number <span>(optional)</span></label>
                <input
                  id="landing-contact-phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="Your phone number"
                  maxLength={40}
                  onChange={() => clearContactError("phone")}
                />
              </div>
              <div className="landing-contact-field">
                <label htmlFor="landing-contact-subject">Subject</label>
                <input
                  id="landing-contact-subject"
                  name="subject"
                  type="text"
                  placeholder="How can we help?"
                  required
                  maxLength={120}
                  aria-invalid={Boolean(contactErrors.subject)}
                  aria-describedby={contactErrors.subject ? "landing-contact-subject-error" : undefined}
                  onChange={() => clearContactError("subject")}
                />
                {contactErrors.subject && (
                  <span className="landing-contact-error" id="landing-contact-subject-error">
                    {contactErrors.subject}
                  </span>
                )}
              </div>
              <div className="landing-contact-field landing-contact-field-full">
                <label htmlFor="landing-contact-message">Message</label>
                <textarea
                  id="landing-contact-message"
                  name="message"
                  placeholder="Write your message..."
                  required
                  minLength={10}
                  maxLength={2000}
                  aria-invalid={Boolean(contactErrors.message)}
                  aria-describedby={contactErrors.message ? "landing-contact-message-error" : undefined}
                  onChange={() => clearContactError("message")}
                />
                {contactErrors.message && (
                  <span className="landing-contact-error" id="landing-contact-message-error">
                    {contactErrors.message}
                  </span>
                )}
              </div>
            </div>
            <button className="landing-button landing-button-primary landing-contact-submit" type="submit">
              Submit Message <ArrowRight size={15} aria-hidden="true" />
            </button>
            <p className="landing-contact-status" role="status" aria-live="polite">
              {contactStatus}
            </p>
            <p className="landing-contact-form-note">
              This opens your email app with a draft. Your message is only sent when you send it from there.
            </p>
          </form>
        </div>
      </section>

      <footer className="landing-footer">
        <div className="landing-shell">
          <div className="landing-footer-main">
            <div className="landing-footer-brand">
              <img src={logo} alt="Alakart Bio Pharma" loading="lazy" decoding="async" />
              <p>Ancient wisdom with modern care.</p>
            </div>
            <nav className="landing-footer-links" aria-label="Footer navigation">
              <a href="#home">Home</a>
              <a href="#about">About Us</a>
              <a href="#services">Our Services</a>
              <a href="#contact">Contact Us</a>
              <Link to="/privacy-data" state={loginState}>Privacy Policy</Link>
            </nav>
          </div>
          <p className="landing-copyright">
            © 2026 Alakart Bio Pharma Pvt. Ltd. All rights reserved.
          </p>
        </div>
      </footer>
    </main>
    </LazyMotion>
  );
}
