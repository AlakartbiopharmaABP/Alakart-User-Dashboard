
import { useLocation, useNavigate } from "react-router-dom";
import { MapPin, UserRound, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import abpLogo from "../assets/abp-logo.png";

type NavbarProps = {
    isLoggedIn?: boolean;
    onLogin?: () => void;
    onLogout?: () => void;
    onLocationClick?: () => void;
};

export default function Navbar({
    isLoggedIn = false,
    onLogin,
    onLogout,
    onLocationClick,
}: NavbarProps) {
    const navigate = useNavigate();
    const location = useLocation();
    const { isAuthenticated, signOut } = useAuth();
    const loggedIn = isLoggedIn || isAuthenticated;
    const [isDetectingLocation, setIsDetectingLocation] = useState(false);
    const [locationFeedback, setLocationFeedback] = useState("");
    const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);

    useEffect(() => {
        if (!isLocationModalOpen) {
            setIsDetectingLocation(false);
            return;
        }

        function handleKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") setIsLocationModalOpen(false);
        }

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [isLocationModalOpen]);

    function detectLocation() {
        if (!navigator.geolocation) {
            setLocationFeedback("Location is not supported by this browser.");
            return;
        }

        setIsDetectingLocation(true);
        setLocationFeedback("");
        navigator.geolocation.getCurrentPosition(
            ({ coords }) => {
                setIsDetectingLocation(false);
                setLocationFeedback(
                    `Location detected: ${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`
                );
            },
            (error) => {
                setIsDetectingLocation(false);
                setLocationFeedback(
                    error.code === error.PERMISSION_DENIED
                        ? "Location access denied. Enable it in browser settings and retry."
                        : error.code === error.TIMEOUT
                            ? "Location request timed out. Please try again."
                            : "Current location is unavailable. Please try again."
                );
            },
            { enableHighAccuracy: false, maximumAge: 60_000, timeout: 10_000 }
        );
    }

    const links = [
        { label: "Home", path: "/" },
        { label: "Breathe", path: "/breathe-better" },
        { label: "Vault", path: "/vault" },
        { label: "Shop", path: "/shop" },
        { label: "Consult", path: "/clinics" },

    ];

    return (
        <>
            <style>{`
        .abp-header {
          position: sticky;
          top: 0;
          z-index: 50;
          background: rgba(255,255,255,.97);
          border-bottom: 1px solid #e5eae3;
          box-shadow: 0 2px 12px rgba(20,55,34,.04);
        }
        .abp-header-inner {
          max-width: 1440px;
          min-height: 78px;
          margin: auto;
          padding: 12px 36px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 24px;
        }
        .abp-logo {
          display: block;
          width: 120px;
          height: auto;
          padding: 0;
          border: 0;
          background: transparent;
          cursor: pointer;
          flex-shrink: 0;
        }
        .abp-logo img {
          display: block;
          width: 100%;
          height: auto;
          object-fit: contain;
        }
        .abp-nav {
          display: flex;
          align-items: center;
          gap: 25px;
        }
        .abp-nav button {
          border: 0;
          background: transparent;
          color: #47564b;
          font-family: Inter, "Segoe UI", Arial, sans-serif;
          font-size: 14px;
          font-weight: 700;
          font-style: normal;
          line-height: 1.2;
          letter-spacing: normal;
          text-transform: none;
          cursor: pointer;
          padding: 10px 0;
          white-space: nowrap;
          outline: none;
        }
        .abp-nav button:hover,
        .abp-nav button.active {
          color: var(--alakart-primary-green);
        }
        .abp-actions {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 10px;
        }
        .abp-location-status {
          color: #53665a;
          font-size: 14px;
          line-height: 1.5;
        }
        .abp-location-overlay {
          position: fixed;
          inset: 0;
          z-index: 1000;
          display: grid;
          place-items: center;
          padding: 20px;
          background: rgba(15, 30, 20, .48);
        }
        .abp-location-dialog {
          position: relative;
          width: min(100%, 420px);
          padding: 30px;
          border: 1px solid #e1e8df;
          border-radius: 18px;
          background: #fff;
          box-shadow: 0 20px 60px rgba(20, 55, 34, .2);
        }
        .abp-location-dialog h2 {
          margin: 0 38px 10px 0;
          color: #263b2d;
          font-size: 20px;
        }
        .abp-location-dialog p {
          margin: 0;
        }
        .abp-location-close {
          position: absolute;
          top: 14px;
          right: 14px;
          display: grid;
          width: 36px;
          height: 36px;
          place-items: center;
          border: 1px solid #e1e8df;
          border-radius: 50%;
          background: #fff;
          color: #47564b;
          cursor: pointer;
        }
        .abp-icon-button {
          position: relative;
          width: 42px;
          height: 42px;
          border-radius: 50%;
          border: 1px solid #e1e8df;
          background: white;
          cursor: pointer;
          font-size: 18px;
          flex-shrink: 0;
        }
        .abp-icon-button:disabled {
          opacity: .6;
          cursor: wait;
        }
        .abp-profile-button {
          display: grid;
          place-items: center;
          color: var(--alakart-primary-green);
        }
        .abp-button {
          border: 0;
          border-radius: 10px;
          background: var(--alakart-primary-green);
          color: white;
          padding: 12px 20px;
          font-weight: 700;
          cursor: pointer;
          white-space: nowrap;
        }
        .abp-button:disabled {
          opacity: .6;
          cursor: not-allowed;
        }
        @media (max-width: 1000px) {
          .abp-header-inner {
            padding: 12px 20px;
            flex-wrap: wrap;
          }
          .abp-nav {
            order: 3;
            width: 100%;
            justify-content: center;
            gap: 22px;
          }
        }
        @media (max-width: 650px) {
          .abp-header-inner {
            gap: 10px;
            padding: 12px 15px;
          }
          .abp-logo {
            width: 108px;
          }
          .abp-nav {
            overflow-x: auto;
            justify-content: flex-start;
            gap: 18px;
          }
          .abp-actions {
            gap: 6px;
          }
          .abp-icon-button {
            width: 36px;
            height: 36px;
            font-size: 15px;
          }
          .abp-actions .abp-button {
            padding: 10px 12px;
          }
        }
      `}</style>

            <header className="abp-header">
                <div className="abp-header-inner">
                    <button
                        className="abp-logo"
                        onClick={() => navigate("/")}
                        aria-label="ABP Home"
                    >
                        <img src={abpLogo} alt="Alakart Bio Pharma" />
                    </button>

                    <nav className="abp-nav" aria-label="Main navigation">
                        {links.map((link) => {
                            const isActive =
                                location.pathname === link.path ||
                                (link.path !== "/" && location.pathname.startsWith(`${link.path}/`));

                            return (
                                <button
                                    key={link.path}
                                    className={isActive ? "active" : ""}
                                    aria-current={isActive ? "page" : undefined}
                                    onClick={() => {
                                        if ("requiresLogin" in link && link.requiresLogin && !loggedIn) {
                                            onLogin?.();
                                            navigate("/login");
                                            return;
                                        }

                                        navigate(link.path);
                                    }}
                                >
                                    {link.label}
                                </button>
                            );
                        })}
                    </nav>

                    <div className="abp-actions">
                        <button
                            className="abp-icon-button abp-profile-button"
                            type="button"
                            title={onLocationClick ? "Open local weather" : "Detect current location"}
                            aria-label={onLocationClick ? "Open local weather" : "Detect current location"}
                            onClick={() => {
                                if (onLocationClick) {
                                    onLocationClick();
                                    return;
                                }
                                setIsLocationModalOpen(true);
                                detectLocation();
                            }}
                            disabled={isDetectingLocation}
                        >
                            <MapPin size={18} aria-hidden="true" />
                        </button>

                        {loggedIn && (
                            <button
                                className="abp-icon-button abp-profile-button"
                                type="button"
                                title="Profile"
                                aria-label="Profile"
                                onClick={() =>
                                    navigate("/profile", {
                                        state: {
                                            from: `${location.pathname}${location.search}${location.hash}`,
                                        },
                                    })
                                }
                            >
                                <UserRound size={18} aria-hidden="true" />
                            </button>
                        )}

                        {loggedIn ? (
                            <button
                                className="abp-button"
                                type="button"
                                onClick={() => {
                                    if (onLogout) {
                                        onLogout();
                                        return;
                                    }
                                    void signOut();
                                }}
                            >
                                Logout
                            </button>
                        ) : (
                            <button
                                className="abp-button"
                                type="button"
                                onClick={() => {
                                    if (onLogin) {
                                        onLogin();
                                        return;
                                    }
                                    navigate("/login");
                                }}
                            >
                                Login
                            </button>
                        )}
                    </div>
                </div>
            </header>
            {isLocationModalOpen && (
                <div
                    className="abp-location-overlay"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            setIsLocationModalOpen(false);
                        }
                    }}
                >
                    <section
                        className="abp-location-dialog"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="abp-location-title"
                    >
                        <button
                            className="abp-location-close"
                            type="button"
                            aria-label="Close location popup"
                            onClick={() => setIsLocationModalOpen(false)}
                        >
                            <X size={18} aria-hidden="true" />
                        </button>
                        <h2 id="abp-location-title">Your location</h2>
                        {isDetectingLocation ? (
                            <p className="abp-location-status" role="status">
                                Detecting your current location…
                            </p>
                        ) : (
                            <p className="abp-location-status" role="status">
                                {locationFeedback || "Your current location is unavailable."}
                            </p>
                        )}
                    </section>
                </div>
            )}
        </>
    );
}