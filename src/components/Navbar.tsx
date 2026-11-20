
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import abpLogo from "../assets/abp-logo.png";

type NavbarProps = {
    isLoggedIn?: boolean;
    unreadCount?: number;
    onLogin?: () => void;
    onLogout?: () => void;
};

export default function Navbar({
    isLoggedIn = false,
    unreadCount = 0,
    onLogin,
    onLogout,
}: NavbarProps) {
    const navigate = useNavigate();
    const location = useLocation();
    const { isAuthenticated, signOut } = useAuth();
    const loggedIn = isLoggedIn || isAuthenticated;

    const links = [
        { label: "Home", path: "/" },
        { label: "Breathe Better", path: "/breathe-better" },
        { label: "Vault", path: "/vault" },
        { label: "Shop", path: "/shop" },
        { label: "Clinics", path: "/clinics" },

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
          align-items: center;
          gap: 10px;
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
        .abp-count {
          position: absolute;
          top: -4px;
          right: -4px;
          background: #d93636;
          color: white;
          border-radius: 50%;
          min-width: 18px;
          height: 18px;
          font-size: 10px;
          display: grid;
          place-items: center;
          padding: 2px;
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
                            className="abp-icon-button"
                            title="Medicine reminders"
                            aria-label="Medicine reminders"
                            onClick={() => {
                                if (location.pathname === "/") {
                                    document
                                        .getElementById("medicine-reminders")
                                        ?.scrollIntoView({ behavior: "smooth" });
                                } else {
                                    navigate("/");
                                    window.setTimeout(() => {
                                        document
                                            .getElementById("medicine-reminders")
                                            ?.scrollIntoView({ behavior: "smooth" });
                                    }, 100);
                                }
                            }}
                        >
                            ⏰
                        </button>

                        <button
                            className="abp-icon-button"
                            title="Notifications"
                            aria-label="Notifications"
                            onClick={() =>
                                alert(
                                    unreadCount > 0
                                        ? `${unreadCount} unread notification(s)`
                                        : "No new notifications"
                                )
                            }
                        >
                            ♧
                            {unreadCount > 0 && (
                                <span className="abp-count">{unreadCount}</span>
                            )}
                        </button>

                        {loggedIn ? (
                            <button
                                className="abp-button"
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
        </>
    );
}