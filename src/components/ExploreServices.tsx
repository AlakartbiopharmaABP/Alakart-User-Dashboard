import { useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  FlaskConical,
  Hospital,
  Leaf,
  ShieldCheck,
  Stethoscope,
  Truck,
  Video,
  Wind,
  type LucideIcon,
} from "lucide-react";
import breatheImage from "../assets/landing-service-breathe.webp";
import vaultImage from "../assets/landing-service-vault.webp";
import shopImage from "../assets/landing-service-shop.webp";
import clinicsImage from "../assets/landing-service-clinics.webp";
import labsImage from "../assets/landing-service-labs.webp";
import hospitalsImage from "../assets/landing-service-hospitals.webp";
import mobileClinicsImage from "../assets/medihub-mobile-clinic.jpg";
import telemedicineImage from "../assets/medihub-telemedicine.jpg";

type ServiceCard = {
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  path: string;
  icon: LucideIcon;
  tone: string;
};

const services: ServiceCard[] = [
  {
    title: "Breathe Better",
    description: "Improve your breathing and support your respiratory wellness.",
    image: breatheImage,
    imageAlt: "A person practicing a calm breathing exercise outdoors",
    path: "/breathe-better",
    icon: Wind,
    tone: "mint",
  },
  {
    title: "Health Vault",
    description: "Keep your medical records, reports and prescriptions organized in one place.",
    image: vaultImage,
    imageAlt: "A healthcare professional reviewing digital medical records",
    path: "/vault",
    icon: ShieldCheck,
    tone: "blue",
  },
  {
    title: "Shop",
    description: "Explore healthcare, Ayurvedic and wellness products.",
    image: shopImage,
    imageAlt: "Wellness products arranged with natural herbs",
    path: "/shop",
    icon: Leaf,
    tone: "peach",
  },
  {
    title: "Clinics",
    description: "Discover clinics and access healthcare consultations.",
    image: clinicsImage,
    imageAlt: "A doctor consulting with a patient in a clinic",
    path: "/clinics",
    icon: Stethoscope,
    tone: "lavender",
  },
  {
    title: "Mobile Clinics",
    description: "Find nearby mobile healthcare vans and book convenient medical appointments.",
    image: mobileClinicsImage,
    imageAlt: "Mobile COVID-19 testing clinic van parked at an outdoor testing site",
    path: "/clinics",
    icon: Truck,
    tone: "mint",
  },
  {
    title: "Telemedicine",
    description: "Connect with doctors remotely through convenient online video and audio consultations.",
    image: telemedicineImage,
    imageAlt: "Doctor on a tablet during a video consultation",
    path: "/clinics",
    icon: Video,
    tone: "blue",
  },
  {
    title: "Labs",
    description: "Access diagnostic laboratory services and testing.",
    image: labsImage,
    imageAlt: "A laboratory professional examining medical samples",
    path: "/labs",
    icon: FlaskConical,
    tone: "aqua",
  },
  {
    title: "Hospitals",
    description: "Explore hospitals and available healthcare facilities.",
    image: hospitalsImage,
    imageAlt: "A patient receiving care in a modern hospital room",
    path: "/hospitals",
    icon: Hospital,
    tone: "rose",
  },
];

export default function ExploreServices() {
  const navigate = useNavigate();
  const renderServiceGroup = (duplicate = false) => (
    <div
      className="dashboard-services-group"
      aria-hidden={duplicate || undefined}
    >
      {services.map(({ title, description, image, imageAlt, path, icon: Icon, tone }) => (
        <button
          className="dashboard-service-card"
          key={title}
          type="button"
          aria-label={`Explore ${title}`}
          tabIndex={duplicate ? -1 : undefined}
          onClick={() => navigate(path)}
        >
          <span className="dashboard-service-visual">
            <img src={image} alt={imageAlt} loading="lazy" />
            <span className={`dashboard-service-icon ${tone}`}>
              <Icon size={19} aria-hidden="true" />
            </span>
          </span>
          <span className="dashboard-service-content">
            <strong className="dashboard-service-title">{title}</strong>
            <span className="dashboard-service-description">{description}</span>
            <span className="dashboard-service-action">
              Explore <ArrowUpRight size={15} aria-hidden="true" />
            </span>
          </span>
        </button>
      ))}
    </div>
  );

  return (
    <section className="dashboard-services" aria-labelledby="dashboard-services-title">
      <style>{`
        .dashboard-services {
          margin: 0 0 34px;
        }

        .dashboard-services-heading {
          margin-bottom: 17px;
        }

        .dashboard-services-heading h2 {
          margin: 0;
          color: #183d26;
          font-size: clamp(22px, 2.4vw, 28px);
          font-weight: 750;
          letter-spacing: -.6px;
        }

        .dashboard-services-heading p {
          margin: 6px 0 0;
          color: #68786d;
          font-size: 13px;
          line-height: 1.55;
        }

        .dashboard-services-marquee {
          overflow: hidden;
          padding: 5px 3px 14px;
        }

        .dashboard-services-track {
          display: flex;
          width: max-content;
          flex-wrap: nowrap;
          animation: dashboard-services-scroll 42s linear infinite;
          will-change: transform;
        }

        .dashboard-services-group {
          display: flex;
          flex: 0 0 auto;
          flex-wrap: nowrap;
          gap: 16px;
          padding-right: 16px;
        }

        .dashboard-services-marquee:hover .dashboard-services-track,
        .dashboard-services-marquee:focus-within .dashboard-services-track {
          animation-play-state: paused;
        }

        @keyframes dashboard-services-scroll {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }

        .dashboard-service-card {
          display: flex;
          flex: 0 0 clamp(270px, 29vw, 360px);
          width: clamp(270px, 29vw, 360px);
          flex-direction: column;
          overflow: hidden;
          padding: 0;
          border: 1px solid #e3ebe2;
          border-radius: 17px;
          background: #fff;
          box-shadow: 0 5px 18px rgba(29, 52, 35, .045);
          color: inherit;
          cursor: pointer;
          font: inherit;
          text-align: left;
          transition: transform .2s ease, box-shadow .2s ease, border-color .2s ease;
        }

        .dashboard-service-card:hover {
          transform: translateY(-4px);
          border-color: #c9ddca;
          box-shadow: 0 14px 28px rgba(29, 52, 35, .11);
        }

        .dashboard-service-card:focus-visible {
          outline: 3px solid #78ad82;
          outline-offset: 3px;
        }

        .dashboard-service-visual {
          position: relative;
          overflow: hidden;
          aspect-ratio: 1.8;
          background: #edf3ee;
        }

        .dashboard-service-visual::after {
          position: absolute;
          inset: 45% 0 0;
          background: linear-gradient(180deg, transparent, rgba(14, 43, 26, .2));
          content: "";
          pointer-events: none;
        }

        .dashboard-service-visual img {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform .45s cubic-bezier(.2, .7, .2, 1);
        }

        .dashboard-service-card:hover .dashboard-service-visual img {
          transform: scale(1.045);
        }

        .dashboard-service-icon {
          position: absolute;
          z-index: 1;
          top: 12px;
          left: 12px;
          display: grid;
          width: 36px;
          height: 36px;
          place-items: center;
          border: 1px solid rgba(255, 255, 255, .76);
          border-radius: 12px;
          background: rgba(255, 255, 255, .93);
          box-shadow: 0 4px 12px rgba(25, 50, 31, .12);
          color: #205b35;
          backdrop-filter: blur(8px);
        }

        .dashboard-service-icon.mint { background: #e9f7ed; }
        .dashboard-service-icon.blue { background: #edf4ff; }
        .dashboard-service-icon.peach { background: #fff2e4; }
        .dashboard-service-icon.lavender { background: #f3edfa; }
        .dashboard-service-icon.aqua { background: #eaf6f4; }
        .dashboard-service-icon.rose { background: #faeeee; }

        .dashboard-service-content {
          display: flex;
          flex: 1;
          flex-direction: column;
          padding: 15px 16px 14px;
        }

        .dashboard-service-title {
          display: block;
          margin: 0;
          color: #21422f;
          font-size: 15px;
          font-weight: 760;
          letter-spacing: -.2px;
        }

        .dashboard-service-description {
          display: -webkit-box;
          min-height: 38px;
          overflow: hidden;
          margin: 7px 0 13px;
          color: #6a796f;
          font-size: 12px;
          line-height: 1.55;
          -webkit-box-orient: vertical;
          -webkit-line-clamp: 2;
        }

        .dashboard-service-action {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          margin-top: auto;
          color: #17613a;
          font-size: 11px;
          font-weight: 750;
        }

        .dashboard-service-card:hover .dashboard-service-action {
          color: #0c4220;
        }

        .dashboard-service-action svg {
          transition: transform .2s ease;
        }

        .dashboard-service-card:hover .dashboard-service-action svg {
          transform: translate(2px, -2px);
        }

        @media (max-width: 560px) {
          .dashboard-service-card {
            flex-basis: min(82vw, 320px);
            width: min(82vw, 320px);
          }

          .dashboard-service-visual {
            aspect-ratio: 1.95;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .dashboard-services-marquee {
            overflow-x: auto;
            scrollbar-width: none;
          }

          .dashboard-services-marquee::-webkit-scrollbar {
            display: none;
          }

          .dashboard-services-track {
            animation: none;
          }

          .dashboard-service-card,
          .dashboard-service-visual img,
          .dashboard-service-action svg {
            transition: none;
          }
        }
      `}</style>

      <header className="dashboard-services-heading">
        <h2 id="dashboard-services-title">Explore Our Services</h2>
        <p>Discover care, wellness and health tools available through Alakart.</p>
      </header>

      <div
        className="dashboard-services-marquee"
        role="region"
        aria-label="Explore Alakart services"
      >
        <div className="dashboard-services-track">
          {renderServiceGroup()}
          {renderServiceGroup(true)}
        </div>
      </div>
    </section>
  );
}
