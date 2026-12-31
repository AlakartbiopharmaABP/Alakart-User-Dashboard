import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
    ArrowRight,
    CalendarDays,
    Clock3,
    MapPin,
    Megaphone,
    Newspaper,
    type LucideIcon,
} from "lucide-react";
import sitaIcon from "../assets/sita-icon.png";
import { supabase } from "../lib/supabase";
import { preloadHeroImage } from "../lib/preloadHeroImage";
import Navbar from "../components/Navbar";
import WeatherWellnessModal from "../components/WeatherWellnessModal";
import HealthOverview from "../components/HealthOverview";
import ExploreServices from "../components/ExploreServices";
import MyHealthRecords from "../components/MyHealthRecords";
import WellnessDailyHealth from "../components/WellnessDailyHealth";
import RecommendedForYou from "../components/RecommendedForYou";
import NeedHelp from "../components/NeedHelp";
import DashboardFooter from "../components/DashboardFooter";
import SitaChat from "../pages/SitaChat";


import {
    getCurrentUser,
    getCachedPromotionalBannerUrl,
    getHealthHubItems,
    getPromotionalBanners,
    getUserProfile,
    type HealthHubContentType,
    type HealthHubItem,
} from "../services/homeService";

import { loginWithEmail } from "../services/authService";
import {
    findCityLocation,
    getCurrentCoordinates,
    getCurrentWeather,
    getLocationName,
    type CurrentWeather,
    type WeatherLocation,
} from "../services/weatherService";

import type {
    UserProfile,
} from "../types/home";

const HOME_HERO_BANNER_OBJECT =
    "banner_1797229652445_ABP_Diabcare_Ayurvedic_Wellness_Poster_(1).webp";

type HealthHubCategoryState = {
    status: "loading" | "ready" | "error";
    items: HealthHubItem[];
};

type HealthHubState = Record<HealthHubContentType, HealthHubCategoryState>;

const HEALTH_HUB_CATEGORIES: Array<{
    contentType: HealthHubContentType;
    title: string;
    subtitle: string;
    Icon: LucideIcon;
}> = [
    {
        contentType: "article",
        title: "Articles",
        subtitle: "Health tips, wellness guides and more",
        Icon: Newspaper,
    },
    {
        contentType: "event",
        title: "Events",
        subtitle: "Join our upcoming events",
        Icon: CalendarDays,
    },
    {
        contentType: "update",
        title: "Updates",
        subtitle: "Latest news and announcements",
        Icon: Megaphone,
    },
];

function getHealthHubCategoryState(
    result: PromiseSettledResult<HealthHubItem[]>,
): HealthHubCategoryState {
    return result.status === "fulfilled"
        ? { status: "ready", items: result.value }
        : { status: "error", items: [] };
}

function formatHealthHubDate(value: string) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;

    return new Intl.DateTimeFormat(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
    }).format(date);
}

function getHealthHubActionUrl(value: string | null) {
    const href = value?.trim();
    if (!href) return null;

    try {
        const url = new URL(href, window.location.origin);
        return ["http:", "https:", "mailto:", "tel:"].includes(url.protocol)
            ? href
            : null;
    } catch {
        return null;
    }
}

function HealthHubItemImage({
    imageUrl,
    title,
    Icon,
}: {
    imageUrl: string | null;
    title: string;
    Icon: LucideIcon;
}) {
    const [imageFailed, setImageFailed] = useState(false);
    const src = imageUrl?.trim();

    return (
        <div className="dashboard-health-hub-item-image">
            {!src || imageFailed ? (
                <Icon size={24} aria-hidden="true" />
            ) : (
                <img
                    src={src}
                    alt={title}
                    loading="lazy"
                    decoding="async"
                    onError={() => setImageFailed(true)}
                />
            )}
        </div>
    );
}

function HealthHubItemCard({
    item,
    contentType,
    Icon,
}: {
    item: HealthHubItem;
    contentType: HealthHubContentType;
    Icon: LucideIcon;
}) {
    const title = item.title?.trim() || "Untitled";
    const actionUrl = getHealthHubActionUrl(item.action_url);
    const isExternalAction = actionUrl
        ? (() => {
            const url = new URL(actionUrl, window.location.origin);
            return (
                (url.protocol === "http:" || url.protocol === "https:") &&
                url.origin !== window.location.origin
            );
        })()
        : false;
    const actionLabel = {
        article: "Read article",
        event: "Register Now",
        update: "View update",
    }[contentType];

    const content = (
        <div className={`dashboard-health-hub-item dashboard-health-hub-item-${contentType}`}>
            <HealthHubItemImage
                imageUrl={item.image_url}
                title={title}
                Icon={Icon}
            />
            <div className="dashboard-health-hub-item-body">
                <h4>{title}</h4>
                {item.content?.trim() && <p>{item.content}</p>}
                {contentType === "event" &&
                    (item.event_date || item.location?.trim() || item.time_label?.trim()) && (
                    <div className="dashboard-health-hub-item-meta">
                        {item.event_date && (
                            <span>
                                <CalendarDays size={13} aria-hidden="true" />
                                Date: {formatHealthHubDate(item.event_date)}
                            </span>
                        )}
                        {item.location?.trim() && (
                            <span>
                                <MapPin size={13} aria-hidden="true" />
                                Location: {item.location}
                            </span>
                        )}
                        {item.time_label?.trim() && (
                            <span>
                                <Clock3 size={13} aria-hidden="true" />
                                Time: {item.time_label}
                            </span>
                        )}
                    </div>
                )}
                {actionUrl && (
                    <span className="dashboard-health-hub-item-action">
                        {actionLabel}
                        <ArrowRight size={14} aria-hidden="true" />
                    </span>
                )}
            </div>
        </div>
    );

    return actionUrl ? (
        <a
            className="dashboard-health-hub-link"
            href={actionUrl}
            target={isExternalAction ? "_blank" : undefined}
            rel={isExternalAction ? "noopener noreferrer" : undefined}
        >
            {content}
        </a>
    ) : (
        <div className="dashboard-health-hub-link">
            {content}
        </div>
    );
}

function HealthHubCategoryCard({
    contentType,
    title,
    subtitle,
    Icon,
    category,
}: {
    contentType: HealthHubContentType;
    title: string;
    subtitle: string;
    Icon: LucideIcon;
    category: HealthHubCategoryState;
}) {
    const pluralTitle = title.toLowerCase();

    return (
        <article className={`dashboard-health-hub-card dashboard-health-hub-card-${contentType}`}>
            <header className="dashboard-health-hub-card-header">
                <div className="dashboard-health-hub-card-heading">
                    <span className="dashboard-health-hub-icon" aria-hidden="true">
                        <Icon size={20} />
                    </span>
                    <div className="dashboard-health-hub-card-heading-copy">
                        <h3>{title}</h3>
                        <p>{subtitle}</p>
                    </div>
                </div>
            </header>
            {category.status === "loading" ? (
                <p className="dashboard-health-hub-state" role="status">
                    Loading {pluralTitle}...
                </p>
            ) : category.status === "error" ? (
                <p className="dashboard-health-hub-state is-error" role="alert">
                    Could not load {pluralTitle}. Please try again later.
                </p>
            ) : category.items.length === 0 ? (
                <p className="dashboard-health-hub-state">
                    No {pluralTitle} available yet.
                </p>
            ) : (
                <div className="dashboard-health-hub-items" aria-live="polite">
                    {category.items.map((item) => (
                        <HealthHubItemCard
                            key={item.id}
                            item={item}
                            contentType={contentType}
                            Icon={Icon}
                        />
                    ))}
                </div>
            )}
        </article>
    );
}

export default function Home() {
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [heroBannerUrl, setHeroBannerUrl] = useState<string | null>(() =>
        getCachedPromotionalBannerUrl(HOME_HERO_BANNER_OBJECT)?.replace(/\(/g, "%28").replace(/\)/g, "%29") ?? null,
    );
    const [heroBannerStatus, setHeroBannerStatus] = useState<
        "loading" | "ready" | "failed"
    >("loading");
    if (heroBannerUrl) preloadHeroImage(heroBannerUrl);
    const [healthHubData, setHealthHubData] = useState<HealthHubState>({
        article: { status: "loading", items: [] },
        event: { status: "loading", items: [] },
        update: { status: "loading", items: [] },
    });

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [showLogin, setShowLogin] = useState(false);
    const [showSitaAssistant, setShowSitaAssistant] = useState(false);
    const [weather, setWeather] = useState<CurrentWeather | null>(null);
    const [weatherLoading, setWeatherLoading] = useState(false);
    const [weatherError, setWeatherError] = useState("");
    const [weatherNotice, setWeatherNotice] = useState("");
    const [showWeatherModal, setShowWeatherModal] = useState(false);
    const [showCityPicker, setShowCityPicker] = useState(false);
    const [citySearch, setCitySearch] = useState("");
    const [citySearchLoading, setCitySearchLoading] = useState(false);
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loginLoading, setLoginLoading] = useState(false);
    const [loginError, setLoginError] = useState("");
    const weatherAbortController = useRef<AbortController | null>(null);
    const [userId, setUserId] = useState<string | null>(null);

    useEffect(() => {
        let isActive = true;

        async function loadHeroBanner() {
            try {
                const banners = await getPromotionalBanners();
                const banner = banners.find(
                    (item) => item.title === HOME_HERO_BANNER_OBJECT,
                );

                if (!banner) {
                    console.warn(
                        `Home hero banner was not found in Supabase Storage: ${HOME_HERO_BANNER_OBJECT}`,
                    );
                    if (isActive) setHeroBannerStatus("failed");
                    return;
                }

                if (isActive) {
                    const imageUrl = banner.image_url
                        .replace(/\(/g, "%28")
                        .replace(/\)/g, "%29");
                    preloadHeroImage(imageUrl);
                    setHeroBannerUrl(imageUrl);
                }
            } catch (err) {
                console.error("Failed to load the Home hero banner:", err);
                if (isActive) setHeroBannerStatus("failed");
            }
        }

        void loadHeroBanner();

        return () => {
            isActive = false;
        };
    }, []);

    useEffect(() => {
        let isActive = true;

        async function loadHealthHubData() {
            const results = await Promise.allSettled([
                getHealthHubItems("article"),
                getHealthHubItems("event"),
                getHealthHubItems("update"),
            ]);

            if (!isActive) return;

            const [articles, events, updates] = results;
            setHealthHubData({
                article: getHealthHubCategoryState(articles),
                event: getHealthHubCategoryState(events),
                update: getHealthHubCategoryState(updates),
            });
        }

        void loadHealthHubData();

        return () => {
            isActive = false;
        };
    }, []);

    useEffect(() => {
        const getLoggedInUser = async () => {
            const {
                data: { user },
                error,
            } = await supabase.auth.getUser();

            if (error) {
                console.error("Failed to get logged-in user:", error.message);
                setUserId(null);
                return;
            }

            setUserId(user?.id ?? null);
        };

        void getLoggedInUser();

        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((_event, session) => {
            setUserId(session?.user?.id ?? null);
        });

        return () => {
            subscription.unsubscribe();
        };
    }, []);




    // Load Home page data from Supabase
    const loadHomeData = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const user = await getCurrentUser();

            if (user) {
                const profileData = await getUserProfile(user.id);
                setProfile(profileData ?? null);
            } else {
                setProfile(null);
            }
        } catch (err) {
            console.error("Home data error:", err);

            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load Home page data. Please try again."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    function beginWeatherRequest() {
        weatherAbortController.current?.abort();
        const controller = new AbortController();
        weatherAbortController.current = controller;
        setWeatherLoading(true);
        setWeatherError("");
        setWeatherNotice("");
        setWeather(null);
        setCitySearchLoading(false);
        return controller;
    }

    async function refreshCurrentWeather() {
        const controller = beginWeatherRequest();
        try {
            const coordinates = await getCurrentCoordinates(controller.signal);
            if (controller.signal.aborted) return;

            let location: WeatherLocation = {
                ...coordinates,
                name: "Location name unavailable",
            };
            let locationNameError = "";
            try {
                const resolvedName = await getLocationName(
                    coordinates.latitude,
                    coordinates.longitude,
                    controller.signal,
                );
                location = { ...location, ...resolvedName };
            } catch (err) {
                if (controller.signal.aborted) return;
                locationNameError = err instanceof Error
                    ? err.message
                    : "The area name could not be resolved.";
            }

            const currentWeather = await getCurrentWeather(location, controller.signal);
            if (controller.signal.aborted) return;

            setWeather(currentWeather);
            setWeatherNotice(locationNameError
                ? `${locationNameError} You can search for a city below.`
                : "");
            setShowCityPicker(Boolean(locationNameError));
        } catch (err) {
            if (!controller.signal.aborted) {
                setWeatherError(
                    err instanceof Error
                        ? err.message
                        : "Unable to detect your location or fetch weather. Please try again."
                );
                setShowCityPicker(true);
            }
        } finally {
            if (weatherAbortController.current === controller) {
                weatherAbortController.current = null;
                setWeatherLoading(false);
            }
        }
    }

    useEffect(() => {
        return () => {
            const controller = weatherAbortController.current;
            weatherAbortController.current = null;
            controller?.abort();
        };
    }, []);

    async function handleCitySearch(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!citySearch.trim()) return;

        const controller = beginWeatherRequest();
        setCitySearchLoading(true);
        try {
            const location = await findCityLocation(citySearch, controller.signal);
            const currentWeather = await getCurrentWeather(location, controller.signal);
            if (controller.signal.aborted) return;

            setWeather(currentWeather);
            setWeatherNotice("Weather is shown for the city you selected.");
            setShowCityPicker(false);
        } catch (err) {
            if (!controller.signal.aborted) {
                setWeatherError(
                    err instanceof Error
                        ? err.message
                        : "City search failed. Please try again."
                );
                setShowCityPicker(true);
            }
        } finally {
            if (weatherAbortController.current === controller) {
                weatherAbortController.current = null;
                setWeatherLoading(false);
                setCitySearchLoading(false);
            }
        }
    }

    function openWeatherModal() {
        setShowWeatherModal(true);
        setShowCityPicker(false);
        void refreshCurrentWeather();
    }

    const closeWeatherModal = useCallback(() => {
        setShowWeatherModal(false);
        weatherAbortController.current?.abort();
        weatherAbortController.current = null;
        setWeatherLoading(false);
    }, []);

    // Initial load and authentication/realtime listeners
    useEffect(() => {
        void loadHomeData();

        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((event) => {
            if (event === "INITIAL_SESSION") return;

            window.setTimeout(() => {
                void loadHomeData();
            }, 0);
        });

        return () => {
            subscription.unsubscribe();
        };
    }, [loadHomeData]);

    // Login
    async function handleLogin() {
        if (!email.trim() || !password) {
            setLoginError("Please enter your email and password.");
            return;
        }

        try {
            setLoginLoading(true);
            setLoginError("");

            await loginWithEmail(email.trim(), password);

            setEmail("");
            setPassword("");
            setShowLogin(false);

            await loadHomeData();
        } catch (err) {
            setLoginError(
                err instanceof Error
                    ? err.message
                    : "Unable to log in. Please try again."
            );
        } finally {
            setLoginLoading(false);
        }
    }

    // Logout
    async function handleLogout() {
        const { error: logoutError } = await supabase.auth.signOut();

        if (logoutError) {
            setError(logoutError.message);
            return;
        }

        setProfile(null);
        setUserId(null);
        setEmail("");
        setPassword("");
        setLoginError("");
        setShowLogin(false);
    }

    function openLogin() {
        setLoginError("");
        setShowLogin(true);
    }

    if (error) {
        return (
            <div className="abp-loading">
                <div className="abp-error">
                    <h2>Unable to load Home</h2>
                    <p>{error}</p>
                    <button
                        className="abp-button"
                        onClick={() => void loadHomeData()}
                    >
                        Try Again
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="abp-page" aria-busy={loading}>
            <style>{`
                * {
                    box-sizing: border-box;
                }
                
.abp-reminder-modal {
    width: 100%;
    max-width: 540px;
    max-height: 90vh;
    overflow-y: auto;
    background: white;
    border-radius: 22px;
    padding: 26px;
    box-shadow: 0 20px 60px #0003;
}

.abp-reminder-modal-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 16px;
    padding-bottom: 18px;
    border-bottom: 1px solid #e5ebe4;
}

.abp-reminder-modal-header h2 {
    margin: 0;
    color: var(--alakart-primary-green);
    font-size: 23px;
}

.abp-reminder-modal-header p {
    margin: 8px 0 0;
    color: #758178;
}

.abp-reminder-modal-body h3 {
    margin: 22px 0 14px;
}

.abp-modal-reminder-list {
    display: grid;
    gap: 12px;
}

.abp-modal-reminder-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    padding: 15px;
    border: 1px solid #e2e9e0;
    border-radius: 13px;
    background: #f8faf7;
}

.abp-modal-reminder-item p {
    margin: 7px 0;
    color: #52665a;
}

.abp-modal-reminder-item small {
    color: #718078;
}

.abp-reminder-empty-note {
    color: #718078;
    padding: 12px 0;
}

.abp-reminder-divider {
    border-top: 1px solid #e5ebe4;
    margin-top: 24px;
}

.abp-delete-reminder {
    background: #fff0f0;
    color: #b42323;
    border: 1px solid #f1cccc;
    padding: 9px 12px;
    border-radius: 9px;
    cursor: pointer;
}

.abp-delete-reminder:disabled {
    opacity: 0.6;
    cursor: not-allowed;
}

@media (max-width: 500px) {
    .abp-reminder-modal {
        padding: 20px;
    }

    .abp-reminder-modal-header h2 {
        font-size: 20px;
    }

    .abp-modal-reminder-item {
        align-items: flex-start;
    }
}

                .abp-page {
                    min-height: 100vh;
                    background: #f7f9f4;
                    color: #193b2a;
                    font-family: Inter, Arial, Helvetica, sans-serif;
                }

                .abp-main {
                    max-width: 1320px;
                    margin: auto;
                    padding: 30px 36px 65px;
                }

                .abp-welcome {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 20px;
                    margin-bottom: 30px;
                }

                .abp-welcome h1 {
                    font-size: clamp(25px, 3vw, 36px);
                    line-height: 1.25;
                    margin: 0;
                }

                .abp-welcome p {
                    color: var(--alakart-primary-green);
                    font-size: 17px;
                    margin: 12px 0 0;
                }

                .abp-weather {
                    display: grid;
                    place-items: center;
                    width: 58px;
                    height: 58px;
                    padding: 0;
                    background: white;
                    border: 1px solid #e1e8df;
                    border-radius: 50%;
                    color: #193b2a;
                    cursor: pointer;
                    flex: 0 0 auto;
                }

                .abp-weather-icon {
                    display: grid;
                    place-items: center;
                    color: #eaa91c;
                }

                .abp-section {
                    width: 100%;
                    max-width: 1120px;
                    margin: 30px auto 0;
                }

                .abp-section-heading {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 12px;
                    margin-bottom: 16px;
                }

                .abp-section-heading h2 {
                    margin: 0;
                    font-size: clamp(19px, 1.7vw, 23px);
                }

                .abp-link {
                    color: var(--alakart-primary-green);
                    background: transparent;
                    border: 0;
                    font-weight: 700;
                    cursor: pointer;
                    font-size: 13px;
                }

                .abp-category-grid {
                    display: grid;
                    grid-template-columns: repeat(4, minmax(0, 1fr));
                    gap: 16px;
                }

                .abp-category {
                    border: 1px solid #e9eee7;
                    background: white;
                    border-radius: 18px;
                    padding: 18px 12px;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    gap: 10px;
                    min-height: 140px;
                    cursor: pointer;
                    color: #243a30;
                    font-size: 14px;
                    line-height: 1.35;
                    transition: transform .2s, box-shadow .2s;
                }

                .abp-category:hover {
                    transform: translateY(-3px);
                    box-shadow: 0 8px 22px #183e2910;
                }

                .abp-category-circle {
                    width: 66px;
                    height: 66px;
                    border-radius: 50%;
                    display: grid;
                    place-items: center;
                }

                .abp-category-image {
                    width: 40px;
                    height: 40px;
                    object-fit: contain;
                }

                .abp-category-emoji {
                    font-size: 29px;
                }

                .abp-category-name {
                    font-weight: 700;
                    text-align: center;
                }

                .abp-reminder {
                    border: 1px solid #d6e7f3;
                    border-radius: 20px;
                    background: linear-gradient(105deg, #e8f5ff, #c8e5fa);
                    padding: 18px 22px;
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 16px;
                }

                .abp-reminder h2 {
                    margin: 0;
                    font-size: 20px;
                    color: #15599a;
                }

                .abp-reminder p {
                    margin: 5px 0 0;
                    color: #405d74;
                    font-size: 14px;
                    line-height: 1.45;
                }

                .abp-reminder .abp-button {
                    padding: 10px 15px;
                    border-radius: 9px;
                    font-size: 13px;
                }

                .abp-reminder-list {
                    display: flex;
                    gap: 12px;
                    flex-wrap: wrap;
                    margin-top: 14px;
                }

                .abp-reminder-item {
                    background: white;
                    border: 1px solid #e3e9e4;
                    padding: 13px 16px;
                    border-radius: 12px;
                }

                .abp-card {
                    background: white;
                    border: 1px solid #e5ebe4;
                    border-radius: 20px;
                    padding: 18px;
                    box-shadow: 0 3px 12px rgba(15, 40, 20, .035);
                }

                .abp-profile-heading {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 12px;
                }

                .abp-profile-heading h2 {
                    margin: 0;
                    font-size: 20px;
                }

                .abp-id-box {
                    margin-top: 16px;
                    padding: 16px;
                    text-align: center;
                    border: 1px solid #e2e9e0;
                    background: #fafcf8;
                    border-radius: 15px;
                }

                .abp-id-box span {
                    display: block;
                    color: #738076;
                    font-size: 11px;
                    letter-spacing: 1.5px;
                    font-weight: 800;
                }

                .abp-id-box strong {
                    display: block;
                    margin-top: 6px;
                    color: var(--alakart-primary-green);
                    font-size: 24px;
                    overflow-wrap: anywhere;
                }

                .abp-profile-grid {
                    display: grid;
                    grid-template-columns: repeat(4, minmax(0, 1fr));
                    gap: 14px;
                    margin-top: 16px;
                }

                .abp-profile-label {
                    color: #718078;
                    font-size: 12px;
                }

                .abp-profile-value {
                    margin-top: 4px;
                    font-weight: 700;
                    font-size: 14px;
                    overflow-wrap: anywhere;
                }

                .abp-chat {
                    position: fixed;
                    right: 25px;
                    bottom: 25px;
                    z-index: 30;
                    width: 68px;
                    height: 68px;
                    border-radius: 50%;
                    background: white;
                    border: 1px solid #e1e8df;
                    box-shadow: 0 5px 20px #00000018;
                    color: var(--alakart-primary-green);
                    font-weight: 800;
                    cursor: pointer;
                }

                .abp-chat span {
                    display: block;
                    font-size: 23px;
                    margin-bottom: 2px;
                }

                .abp-chat-open {
                    z-index: 110;
                    background: var(--alakart-primary-green);
                    border: 3px solid white;
                    color: white;
                    box-shadow: 0 5px 20px #00000024;
                }

                .abp-chat-open span {
                    font-size: 34px;
                    font-weight: 400;
                    line-height: 1;
                }

                .abp-loading {
                    min-height: 100vh;
                    display: flex;
                    flex-direction: column;
                    justify-content: center;
                    align-items: center;
                    gap: 12px;
                    color: var(--alakart-primary-green);
                    background: #f7f9f4;
                    padding: 24px;
                    text-align: center;
                }

                .abp-spinner {
                    width: 34px;
                    height: 34px;
                    border: 3px solid #dce9df;
                    border-top-color: var(--alakart-primary-green);
                    border-radius: 50%;
                    animation: abp-spin .8s linear infinite;
                }

                @keyframes abp-spin {
                    to {
                        transform: rotate(360deg);
                    }
                }

                .abp-error {
                    max-width: 550px;
                }

                .abp-button {
                    background: var(--alakart-primary-green);
                    color: white;
                    border: 0;
                    border-radius: 10px;
                    padding: 13px 20px;
                    font-size: 15px;
                    font-weight: 700;
                    cursor: pointer;
                }

                .abp-button:disabled {
                    opacity: .65;
                    cursor: not-allowed;
                }

                .abp-modal-overlay {
                    position: fixed;
                    inset: 0 0 auto;
                    z-index: 100;
                    background: #10271977;
                    backdrop-filter: blur(4px);
                    display: grid;
                    place-items: center;
                    padding: 20px;
                }

                .abp-modal {
                    background: white;
                    border-radius: 22px;
                    padding: 30px;
                    width: 100%;
                    max-width: 430px;
                    box-shadow: 0 20px 60px #0003;
                }

                .abp-weather-overlay {
                    position: fixed;
                    inset: 0;
                    z-index: 110;
                    display: grid;
                    place-items: center;
                    overflow-y: auto;
                    padding: 24px;
                    background: #0008;
                    backdrop-filter: blur(3px);
                }

                .abp-wellness-360-overlay {
                    position: fixed;
                    inset: 0;
                    z-index: 120;
                    display: grid;
                    place-items: center;
                    overflow-y: auto;
                    padding: 16px;
                    background: rgba(15, 29, 19, .48);
                    backdrop-filter: blur(3px);
                }

                .abp-wellness-360-dialog {
                    width: min(100%, 760px);
                    max-height: calc(100dvh - 32px);
                    overflow-y: auto;
                    border: 1px solid #dce8df;
                    border-radius: 17px;
                    background: #fff;
                    box-shadow: 0 24px 70px rgba(13, 36, 20, .25);
                }

                .abp-wellness-360-header {
                    display: flex;
                    min-height: 66px;
                    align-items: center;
                    gap: 12px;
                    padding: 10px 18px;
                    border-bottom: 1px solid #dcece0;
                    background: linear-gradient(110deg, #f1f8f2, #e4f3e8);
                }

                .abp-wellness-360-header h2 {
                    display: flex;
                    flex: 1;
                    align-items: center;
                    gap: 9px;
                    margin: 0;
                    color: #175c35;
                    font-size: 16px;
                    font-weight: 750;
                }

                .abp-wellness-360-close {
                    display: grid;
                    width: 30px;
                    height: 30px;
                    flex: 0 0 30px;
                    place-items: center;
                    border: 0;
                    border-radius: 50%;
                    background: transparent;
                    color: #52665a;
                    cursor: pointer;
                    font: inherit;
                    font-size: 24px;
                    line-height: 1;
                }

                .abp-wellness-360-close:hover {
                    background: #dcece0;
                }

                .abp-wellness-360-content {
                    padding: 16px 20px 18px;
                }

                .abp-wellness-360-location {
                    display: grid;
                    gap: 3px;
                    margin-bottom: 12px;
                    text-align: center;
                }

                .abp-wellness-360-location strong {
                    color: #202b24;
                    font-size: 18px;
                }

                .abp-wellness-360-location span {
                    color: #59665d;
                    font-size: 12px;
                }

                .abp-wellness-360-demo {
                    margin: 0 0 12px;
                    padding: 8px 11px;
                    border: 1px solid #f1e0a6;
                    border-radius: 10px;
                    background: #fff5ce;
                    color: #725b22;
                    font-size: 11px;
                    line-height: 1.4;
                    text-align: center;
                }

                .abp-wellness-360-grid {
                    display: grid;
                    grid-template-columns: repeat(3, minmax(0, 1fr));
                    gap: 10px;
                }

                .abp-wellness-360-card {
                    min-width: 0;
                    min-height: 118px;
                    padding: 11px;
                    border: 1px solid #d5e1d8;
                    border-radius: 11px;
                    background: linear-gradient(145deg, #fff, #fbfdfb);
                }

                .abp-wellness-360-card-icon {
                    display: grid;
                    width: 30px;
                    height: 30px;
                    place-items: center;
                    margin-bottom: 6px;
                    border-radius: 9px;
                    background: #eaf4ec;
                    color: #34704a;
                }

                .abp-wellness-360-card h3 {
                    margin: 0 0 4px;
                    color: #26372c;
                    font-size: 12px;
                    font-weight: 750;
                }

                .abp-wellness-360-card p {
                    margin: 0;
                    color: #3e4b42;
                    font-size: 11px;
                    line-height: 1.4;
                }

                .abp-wellness-360-card-meta {
                    display: block;
                    margin-top: 5px;
                    color: #66776c;
                    font-size: 10px;
                }

                .abp-wellness-360-disclaimer {
                    margin: 10px 0 0;
                    color: #6a776e;
                    font-size: 10px;
                    line-height: 1.4;
                    text-align: center;
                }

                .abp-wellness-360-actions {
                    display: grid;
                    gap: 8px;
                    margin-top: 13px;
                }

                .abp-wellness-360-primary,
                .abp-wellness-360-secondary {
                    display: flex;
                    min-height: 42px;
                    align-items: center;
                    justify-content: center;
                    gap: 7px;
                    border-radius: 9px;
                    cursor: pointer;
                    font: inherit;
                    font-size: 12px;
                    font-weight: 700;
                }

                .abp-wellness-360-primary {
                    border: 0;
                    background: var(--alakart-primary-green);
                    color: white;
                }

                .abp-wellness-360-primary:hover {
                    background: #0c4220;
                }

                .abp-wellness-360-secondary {
                    border: 1px solid #d5ded7;
                    background: #fff;
                    color: #35433a;
                }

                .abp-wellness-360-secondary:hover {
                    background: #f7faf7;
                    border-color: #b7c9bb;
                }

                .abp-wellness-360-close:focus-visible,
                .abp-wellness-360-primary:focus-visible,
                .abp-wellness-360-secondary:focus-visible {
                    outline: 3px solid #8cc99a;
                    outline-offset: 3px;
                }

                .abp-weather-dialog {
                    width: 100%;
                    max-width: 430px;
                    max-height: calc(100vh - 36px);
                    overflow-y: auto;
                    border: 1px solid #e2e9e2;
                    border-radius: 20px;
                    background: white;
                    box-shadow: 0 24px 70px rgba(13, 36, 20, .24);
                }

                .abp-weather-header {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 10px;
                    min-height: 64px;
                    padding: 11px 18px;
                    border-bottom: 1px solid #dcece0;
                    background: linear-gradient(110deg, #f1f8f2, #e4f3e8);
                }

                .abp-weather-live-title {
                    display: inline-flex;
                    align-items: center;
                    gap: 8px;
                    color: #175c35;
                    font-size: 15px;
                    font-weight: 750;
                }

                .abp-weather-pulse {
                    position: relative;
                    display: grid;
                    flex: 0 0 48px;
                    width: 48px;
                    height: 42px;
                    place-items: center;
                    color: #438d61;
                }

                .abp-weather-pulse::before,
                .abp-weather-pulse::after {
                    position: absolute;
                    width: 24px;
                    height: 32px;
                    border: 2px solid currentColor;
                    border-top-color: transparent;
                    border-bottom-color: transparent;
                    border-radius: 50%;
                    content: "";
                    animation: abp-location-pulse 1.8s ease-out infinite;
                }

                .abp-weather-pulse::after {
                    width: 38px;
                    height: 42px;
                    animation-delay: .35s;
                }

                .abp-weather-pulse span {
                    z-index: 1;
                    width: 10px;
                    height: 10px;
                    border-radius: 50%;
                    background: #17653a;
                    box-shadow: 0 0 0 4px #17653a25;
                }

                @keyframes abp-location-pulse {
                    0%, 100% { opacity: .35; transform: scale(.88); }
                    50% { opacity: .9; transform: scale(1); }
                }

                .abp-weather-summary {
                    padding: 17px 20px 5px;
                    text-align: center;
                }

                .abp-weather-summary h2 {
                    margin: 0;
                    color: #202b24;
                    font-size: 19px;
                    font-weight: 750;
                    line-height: 1.35;
                }

                .abp-weather-summary p {
                    margin: 4px 0 0;
                    color: #59665d;
                    font-size: 13px;
                }

                .abp-weather-summary-meta {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 6px;
                }

                .abp-weather-body {
                    padding: 12px 20px 20px;
                    text-align: center;
                }

                .abp-weather-message {
                    margin: 0 0 11px;
                    color: #66786c;
                    font-size: 12px;
                    line-height: 1.5;
                    overflow-wrap: anywhere;
                }

                .abp-weather-message.error {
                    color: #a13636;
                }

                .abp-weather-city-form {
                    display: flex;
                    gap: 9px;
                    width: 100%;
                    margin-top: 12px;
                }

                .abp-weather-city-form .abp-input {
                    flex: 1;
                    min-width: 0;
                }

                .abp-weather-city-submit {
                    flex: 0 0 auto;
                    min-height: 42px;
                    padding: 0 12px;
                    border: 0;
                    border-radius: 10px;
                    background: var(--alakart-primary-green);
                    color: white;
                    font: inherit;
                    font-size: 12px;
                    font-weight: 700;
                    cursor: pointer;
                }

                .abp-weather-city-submit:disabled {
                    opacity: .6;
                    cursor: not-allowed;
                }

                .abp-weather-actions {
                    display: block;
                    margin-top: 15px;
                }

                .abp-weather-primary,
                .abp-weather-secondary {
                    display: flex;
                    width: 100%;
                    align-items: center;
                    justify-content: center;
                    cursor: pointer;
                    font: inherit;
                }

                .abp-weather-primary {
                    min-height: 52px;
                    flex-direction: column;
                    gap: 2px;
                    border: 0;
                    border-radius: 11px;
                    background: var(--alakart-primary-green);
                    color: white;
                    font-size: 13px;
                    font-weight: 750;
                }

                .abp-weather-primary span {
                    display: inline-flex;
                    align-items: center;
                    gap: 5px;
                }

                .abp-weather-primary small {
                    color: #d3e6d9;
                    font-size: 10px;
                    font-weight: 500;
                }

                .abp-weather-secondary {
                    min-height: 42px;
                    margin-top: 9px;
                    border: 1px solid #d5ded7;
                    border-radius: 10px;
                    background: #fff;
                    color: #35433a;
                    font-size: 12px;
                    font-weight: 650;
                }

                .abp-weather-primary:hover {
                    background: #0c4220;
                }

                .abp-weather-secondary:hover {
                    background: #f7faf7;
                    border-color: #b7c9bb;
                }

                .abp-weather-primary:focus-visible,
                .abp-weather-secondary:focus-visible {
                    outline: 3px solid #8cc99a;
                    outline-offset: 3px;
                }

                .abp-modal-head {
                    display: flex;
                    justify-content: space-between;
                    gap: 12px;
                    align-items: flex-start;
                }

                .abp-modal-head h2 {
                    margin: 0;
                    font-size: 27px;
                }

                .abp-modal-head p {
                    margin: 8px 0 22px;
                    color: #758178;
                }

                .abp-close {
                    border: 1px solid #e2e9e2;
                    background: #f8faf7;
                    width: 36px;
                    height: 36px;
                    border-radius: 50%;
                    cursor: pointer;
                    font-size: 23px;
                }

                .abp-close:disabled {
                    opacity: .6;
                    cursor: not-allowed;
                }

                .abp-field {
                    display: block;
                    font-size: 14px;
                    font-weight: 700;
                    margin: 14px 0 7px;
                }

                .abp-input {
                    width: 100%;
                    height: 48px;
                    border: 1px solid #d8e2d9;
                    border-radius: 10px;
                    padding: 0 13px;
                    font-size: 15px;
                    background: white;
                }

                .abp-input:focus {
                    outline: 2px solid #a8d4b5;
                    border-color: var(--alakart-primary-green);
                }

                .abp-login-error {
                    margin: 12px 0;
                    padding: 11px;
                    border-radius: 9px;
                    background: #fff0f0;
                    color: #bf2525;
                    font-size: 13px;
                    overflow-wrap: anywhere;
                }

                @media (min-width: 1500px) {
                    .abp-main {
                        max-width: 1400px;
                    }
                }

                @media (max-width: 1000px) {
                    .abp-main {
                        padding: 25px 22px 55px;
                    }

                    .abp-wellness-360-grid {
                        grid-template-columns: repeat(2, minmax(0, 1fr));
                    }

                    .abp-section {
                        max-width: 100%;
                        margin-top: 26px;
                    }

                    .abp-section-heading {
                        margin-bottom: 14px;
                    }

                    .abp-section-heading h2 {
                        font-size: 20px;
                    }

                    .abp-category-grid {
                        grid-template-columns: repeat(4, minmax(0, 1fr));
                        gap: 10px;
                    }

                    .abp-category {
                        min-height: 132px;
                        padding: 15px 9px;
                    }

                    .abp-category-circle {
                        width: 60px;
                        height: 60px;
                    }

                    .abp-category-image {
                        width: 36px;
                        height: 36px;
                    }

                    .abp-reminder {
                        padding: 16px 18px;
                        gap: 12px;
                    }

                    .abp-card {
                        padding: 16px;
                    }

                    .abp-profile-grid {
                        gap: 12px;
                        margin-top: 14px;
                    }
                }

                @media (max-width: 650px) {
                    .abp-main {
                        padding: 20px 15px 40px;
                    }

                    .abp-welcome {
                        align-items: flex-start;
                        flex-direction: column;
                    }

                    .abp-welcome h1 {
                        font-size: 27px;
                    }

                    .abp-chat-icon {
                    width: 100%;
                    height: 100%;
                    object-fit: contain;
                    display: block;
                    }

                    .abp-section {
                        margin-top: 22px;
                    }

                    .abp-section-heading {
                        gap: 8px;
                        margin-bottom: 12px;
                    }

                    .abp-section-heading h2 {
                        font-size: 18px;
                    }

                    .abp-link {
                        font-size: 12px;
                    }

                    .abp-category-grid {
                        grid-template-columns: repeat(2, minmax(0, 1fr));
                        gap: 10px;
                    }

                    .abp-category {
                        min-height: 118px;
                        gap: 8px;
                        padding: 12px 8px;
                        font-size: 13px;
                    }

                    .abp-category-circle {
                        width: 52px;
                        height: 52px;
                    }

                    .abp-category-image {
                        width: 32px;
                        height: 32px;
                    }

                    .abp-category-emoji {
                        font-size: 25px;
                    }

                    .abp-reminder {
                        padding: 14px;
                        flex-direction: column;
                        align-items: flex-start;
                        gap: 10px;
                    }

                    .abp-reminder h2 {
                        font-size: 18px;
                    }

                    .abp-reminder .abp-button {
                        padding: 9px 12px;
                        font-size: 12px;
                    }

                    .abp-card {
                        padding: 14px;
                    }

                    .abp-profile-heading h2 {
                        font-size: 17px;
                    }

                    .abp-profile-heading {
                        gap: 8px;
                    }

                    .abp-id-box strong {
                        font-size: 20px;
                    }

                    .abp-id-box {
                        margin-top: 14px;
                        padding: 14px;
                    }

                    .abp-profile-grid {
                        grid-template-columns: repeat(2, minmax(0, 1fr));
                        gap: 10px;
                        margin-top: 12px;
                    }

                    .abp-profile-label,
                    .abp-profile-value {
                        font-size: 12px;
                    }

                    .abp-chat {
                        width: 58px;
                        height: 58px;
                        right: 15px;
                        bottom: 15px;
                    }

                    .abp-modal {
                        padding: 23px;
                    }

                    .abp-weather-overlay {
                        padding: 16px;
                    }

                    .abp-weather-dialog {
                        max-height: calc(100dvh - 32px);
                        border-radius: 18px;
                    }

                    .abp-weather-header {
                        min-height: 58px;
                        padding: 9px 14px;
                    }

                    .abp-weather-live-title {
                        font-size: 13px;
                    }

                    .abp-weather-summary {
                        padding: 15px 15px 4px;
                    }

                    .abp-weather-summary h2 {
                        font-size: 14px;
                    }

                    .abp-weather-body {
                        padding: 10px 15px 16px;
                    }

                    .abp-weather-primary {
                        min-height: 48px;
                    }

                    .abp-weather-secondary {
                        min-height: 40px;
                    }

                    .abp-weather-actions {
                        width: 100%;
                    }

                    .abp-weather-city-form {
                        flex-direction: column;
                    }

                    .abp-weather-city-submit {
                        width: 100%;
                    }
                }

                @media (max-width: 420px) {
                    .abp-wellness-360-overlay {
                        padding: 8px;
                    }

                    .abp-wellness-360-content {
                        padding: 12px;
                    }

                    .abp-wellness-360-grid {
                        grid-template-columns: minmax(0, 1fr);
                    }

                    .abp-wellness-360-card {
                        min-height: 0;
                    }
                }

                .abp-page {
                    min-height: 100vh;
                    background: #f5f7f5;
                    color: #20362a;
                }

                .abp-main {
                    width: min(100%, 1320px);
                    padding: clamp(24px, 4vw, 48px) 32px 72px;
                }

                .abp-welcome {
                    position: relative;
                    width: min(1256px, calc(100vw - 32px));
                    height: auto;
                    aspect-ratio: 1536 / 1024;
                    margin: 0 0 30px 50%;
                    transform: translateX(-50%);
                    padding: 0;
                    overflow: hidden;
                    border: 1px solid #e4e9e3;
                    border-radius: 24px;
                    background: #fff;
                    box-shadow: 0 10px 28px rgba(29, 52, 35, .055);
                    color: #20362a;
                }

                @media (max-width: 1000px) {
                    .abp-page .abp-welcome {
                        width: calc(100vw - 32px);
                    }
                }

                .abp-hero-banner {
                    position: absolute;
                    inset: 0;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    background: #f1f5f0;
                }

                .abp-hero-banner-image {
                    display: block;
                    width: 100%;
                    height: 100%;
                    object-fit: contain;
                    object-position: center center;
                    opacity: 1;
                }

                .abp-hero-banner-message {
                    padding: 24px;
                    color: #607066;
                    font-size: 14px;
                    text-align: center;
                }

                .abp-section {
                    max-width: 100%;
                    margin-top: 40px;
                }

                .abp-section-heading {
                    margin-bottom: 18px;
                }

                .abp-section-heading h2 {
                    color: #20362a;
                    font-size: clamp(20px, 2vw, 25px);
                    font-weight: 720;
                    letter-spacing: -.5px;
                }

                .abp-link {
                    padding: 9px 12px;
                    border-radius: 999px;
                    background: #eaf2e9;
                    font-size: 13px;
                    transition: background .2s ease, color .2s ease;
                }

                .abp-link:hover {
                    background: #dcebdd;
                    color: #0c4220;
                }

                .abp-explore {
                    margin: 0 0 8px;
                    scroll-margin-top: 105px;
                    padding: 8px 0 0;
                    border: 0;
                    border-radius: 0;
                    background: transparent;
                    box-shadow: none;
                }

                .abp-explore-heading {
                    margin-bottom: 16px;
                }

                .abp-eyebrow {
                    color: #68796d;
                    font-size: 10px;
                    font-weight: 800;
                    letter-spacing: 1.4px;
                }

                .abp-explore-heading h2 {
                    margin: 7px 0 0;
                    color: #1d3425;
                    font-size: clamp(20px, 2.1vw, 24px);
                    font-weight: 700;
                    letter-spacing: -.4px;
                }

                .abp-explore-heading p {
                    margin: 7px 0 0;
                    color: #738078;
                    font-size: 14px;
                    line-height: 1.5;
                }

                .abp-explore-grid {
                    display: grid;
                    grid-template-columns: repeat(4, minmax(0, 1fr));
                    gap: 14px;
                }

                .abp-explore-card {
                    display: flex;
                    min-width: 0;
                    min-height: 96px;
                    align-items: center;
                    gap: 11px;
                    padding: 14px;
                    border: 1px solid #e2e8e2;
                    border-radius: 14px;
                    background: #fff;
                    color: #20362a;
                    text-align: left;
                    transition: border-color .2s ease, box-shadow .2s ease;
                }

                .abp-explore-card:hover {
                    border-color: #c8d8ca;
                    box-shadow: 0 5px 16px rgba(31, 73, 43, .07);
                }

                .abp-explore-icon {
                    display: grid;
                    width: 40px;
                    height: 40px;
                    flex: 0 0 auto;
                    place-items: center;
                    border-radius: 12px;
                    background: #eef4ed;
                    color: #1c5a32;
                }

                .abp-explore-copy {
                    display: grid;
                    min-width: 0;
                    gap: 5px;
                }

                .abp-explore-copy strong {
                    font-size: 13px;
                    font-weight: 700;
                }

                .abp-explore-copy > span {
                    color: #77847a;
                    font-size: 10px;
                    line-height: 1.45;
                }

                .abp-explore-arrow {
                    flex: 0 0 auto;
                    margin-left: auto;
                    color: #819184;
                    transition: transform .2s ease, color .2s ease;
                }

                .abp-explore-card:hover .abp-explore-arrow {
                    transform: translate(2px, -2px);
                    color: #1c5a32;
                }

                .abp-category-grid {
                    grid-template-columns: repeat(auto-fit, minmax(145px, 1fr));
                    gap: 14px;
                }

                .abp-category {
                    min-height: 136px;
                    padding: 18px 12px;
                    border: 1px solid #e2e8e2;
                    border-radius: 15px;
                    background: #fff;
                    box-shadow: 0 2px 8px rgba(31, 55, 38, .025);
                    color: #253b2d;
                    transition: border-color .2s ease, box-shadow .2s ease;
                }

                .abp-category:hover {
                    border-color: #c4d9c6;
                    box-shadow: 0 6px 16px rgba(31, 73, 43, .07);
                }

                .abp-category-circle {
                    width: 56px;
                    height: 56px;
                    border: 1px solid rgba(37, 59, 45, .05);
                    border-radius: 16px;
                }

                .abp-category-name {
                    font-size: 13px;
                    font-weight: 650;
                }

                .abp-reminder {
                    padding: 21px 23px;
                    border-color: #e1e8e1;
                    border-radius: 16px;
                    background: #eef4ed;
                    box-shadow: none;
                }

                .abp-reminder h2 {
                    color: #1c4429;
                    font-size: 18px;
                }

                .abp-reminder p {
                    color: #647568;
                }

                .abp-reminder .abp-button {
                    padding: 11px 15px;
                    border-radius: 9px;
                    box-shadow: none;
                    transition: background .2s ease;
                }

                .abp-reminder .abp-button:hover {
                    background: #1c5a32;
                }

                .abp-card {
                    padding: 22px;
                    border-color: #e2e8e2;
                    border-radius: 16px;
                    box-shadow: 0 3px 12px rgba(31, 55, 38, .035);
                }

                .abp-profile-heading h2 {
                    color: #20362a;
                    font-size: 21px;
                }

                .abp-id-box {
                    border-color: #e1e9df;
                    background: linear-gradient(120deg, #f6f9f4, #fbfcf9);
                }

                .abp-profile-grid > div {
                    padding: 12px;
                    border: 1px solid #e8ede8;
                    border-radius: 11px;
                    background: #f9fbf9;
                }

                .abp-profile-value {
                    color: #264333;
                }

                .abp-profile-card {
                    display: grid;
                    grid-template-columns: minmax(200px, .75fr) minmax(0, 2fr);
                    align-items: stretch;
                    gap: 16px;
                    padding: 24px;
                    border: 1px solid #e1e9e2;
                    border-radius: 20px;
                    background: #f7faf7;
                    box-shadow: 0 5px 16px rgba(34, 78, 47, .045);
                }

                .abp-profile-card .abp-profile-heading {
                    grid-column: 1 / -1;
                    margin-bottom: 0;
                }

                .abp-profile-card .abp-profile-heading h2 {
                    color: #183d26;
                    font-size: clamp(22px, 2.1vw, 26px);
                    font-weight: 750;
                    letter-spacing: -.5px;
                }

                .abp-profile-card .abp-link {
                    padding: 10px 14px;
                    border-radius: 999px;
                    background: #e8f3e9;
                    color: #175532;
                    transition: background .2s ease, transform .2s ease;
                }

                .abp-profile-card .abp-link:hover {
                    transform: translateY(-1px);
                    background: #dcebdd;
                }

                .abp-profile-card .abp-id-box {
                    display: flex;
                    flex-direction: column;
                    align-items: flex-start;
                    justify-content: center;
                    margin: 0;
                    padding: 20px;
                    border: 1px solid #dce9de;
                    border-radius: 16px;
                    background: linear-gradient(145deg, #eaf4ec, #f5faf6);
                    text-align: left;
                }

                .abp-profile-card .abp-id-box span {
                    color: #647d69;
                    font-size: 10px;
                    letter-spacing: 1.6px;
                }

                .abp-profile-card .abp-id-box strong {
                    margin-top: 8px;
                    color: #1c5a35;
                    font-size: clamp(19px, 2vw, 25px);
                    letter-spacing: 0;
                }

                .abp-profile-card .abp-profile-grid {
                    grid-column: 2;
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                    gap: 12px;
                    margin-top: 0;
                }

                .abp-profile-card .abp-profile-grid > div {
                    min-height: 66px;
                    padding: 13px 15px;
                    border: 1px solid #e3ece4;
                    border-radius: 12px;
                    background: #fff;
                }

                .abp-profile-card .abp-profile-label {
                    color: #748278;
                    font-size: 10px;
                    font-weight: 700;
                    letter-spacing: .65px;
                    text-transform: uppercase;
                }

                .abp-profile-card .abp-profile-value {
                    margin-top: 7px;
                    color: #20432f;
                    font-size: 15px;
                    font-weight: 750;
                }

                .abp-chat {
                    border-color: #dce7dc;
                    box-shadow: 0 8px 24px rgba(24, 57, 34, .18);
                    transition: transform .2s ease, box-shadow .2s ease;
                }

                .abp-chat:hover {
                    transform: translateY(-3px);
                    box-shadow: 0 12px 28px rgba(24, 57, 34, .22);
                }

                .abp-chat .abp-sita-icon {
                    display: block;
                    width: 33px;
                    height: 33px;
                    margin: 0 auto 2px;
                    object-fit: contain;
                }

                .abp-modal,
                .abp-weather-dialog {
                    border: 1px solid rgba(12, 66, 32, .1);
                    box-shadow: 0 24px 70px rgba(13, 36, 20, .22);
                }

                .abp-button:focus-visible,
                .abp-link:focus-visible,
                .abp-hero-primary:focus-visible,
                .abp-hero-secondary:focus-visible,
                .abp-explore-card:focus-visible,
                .abp-category:focus-visible,
                .abp-chat:focus-visible {
                    outline: 3px solid #8cc99a;
                    outline-offset: 3px;
                }

                @media (max-width: 1000px) {
                    .abp-main {
                        padding: 28px 24px 58px;
                    }

                    .abp-section {
                        margin-top: 34px;
                    }

                    .abp-explore-grid {
                        grid-template-columns: repeat(2, minmax(0, 1fr));
                    }
                }

                @media (max-width: 650px) {
                    .abp-main {
                        padding: 22px 16px 44px;
                    }

                    .abp-page .abp-welcome {
                        width: calc(100vw - 16px);
                        height: auto;
                        aspect-ratio: 1536 / 1024;
                        min-height: 0;
                        margin-bottom: 22px;
                        border-radius: 20px;
                    }

                    .abp-section {
                        margin-top: 28px;
                    }

                    .abp-section-heading {
                        margin-bottom: 14px;
                    }

                    .abp-section-heading h2 {
                        font-size: 19px;
                    }

                    .abp-page .abp-category-grid {
                        grid-template-columns: repeat(2, minmax(0, 1fr));
                        gap: 10px;
                    }

                    .abp-category {
                        min-height: 122px;
                        padding: 14px 10px;
                        border-radius: 17px;
                    }

                    .abp-category-circle {
                        width: 50px;
                        height: 50px;
                        border-radius: 16px;
                    }

                    .abp-reminder {
                        padding: 18px;
                        border-radius: 14px;
                    }

                    .abp-reminder .abp-button {
                        width: 100%;
                        justify-content: center;
                        text-align: center;
                    }

                    .abp-card {
                        padding: 17px;
                    }

                    .abp-explore {
                        padding: 5px 0 0;
                        border-radius: 0;
                    }

                    .abp-explore-grid {
                        gap: 10px;
                    }

                    .abp-explore-card {
                        position: relative;
                        min-height: 132px;
                        align-items: flex-start;
                        flex-direction: column;
                        gap: 11px;
                        padding: 14px;
                        border-radius: 12px;
                    }

                    .abp-explore-icon {
                        width: 36px;
                        height: 36px;
                        border-radius: 11px;
                    }

                    .abp-explore-copy {
                        gap: 4px;
                    }

                    .abp-explore-copy strong {
                        font-size: 13px;
                    }

                    .abp-explore-copy > span {
                        font-size: 10px;
                    }

                    .abp-explore-arrow {
                        position: absolute;
                        top: 16px;
                        right: 12px;
                        margin: 0;
                    }

                    .abp-profile-grid > div {
                        padding: 11px;
                    }

                    .abp-profile-card {
                        padding: 17px;
                        border-radius: 18px;
                    }

                    .abp-profile-card .abp-profile-heading {
                        margin-bottom: 16px;
                    }

                    .abp-profile-card .abp-id-box {
                        padding: 17px;
                    }

                    .abp-profile-card .abp-profile-grid > div {
                        min-height: 70px;
                        padding: 12px;
                    }
                }

                @media (max-width: 900px) {
                    .abp-profile-card {
                        grid-template-columns: minmax(0, 1fr);
                    }

                    .abp-profile-card .abp-profile-heading,
                    .abp-profile-card .abp-id-box,
                    .abp-profile-card .abp-profile-grid {
                        grid-column: 1;
                    }
                }

                .abp-page .dashboard-health-records,
                .abp-page .dashboard-wellness-daily,
                .abp-page .dashboard-recommendations,
                .abp-page .dashboard-need-help,
                .abp-page .dashboard-services {
                    border-color: #e1ece3;
                    border-radius: 24px;
                    background:
                        radial-gradient(ellipse at 100% 0%, rgba(218, 239, 222, .58), transparent 40%),
                        linear-gradient(145deg, #f1f8f3, #f9fbf9 68%);
                    box-shadow: 0 8px 24px rgba(34, 78, 47, .045);
                }

                .abp-page .dashboard-services {
                    padding: clamp(16px, 2.2vw, 24px);
                }

                .dashboard-health-hub {
                    margin: 30px 0 0;
                    padding: clamp(16px, 2.2vw, 24px);
                    border: 1px solid #e1ece3;
                    border-radius: 24px;
                    background:
                        radial-gradient(ellipse at 100% 0%, rgba(218, 239, 222, .58), transparent 40%),
                        linear-gradient(145deg, #f1f8f3, #f9fbf9 68%);
                    box-shadow: 0 8px 24px rgba(34, 78, 47, .045);
                }

                .dashboard-health-hub-heading {
                    margin-bottom: 17px;
                }

                .dashboard-health-hub-heading h2 {
                    margin: 0;
                    color: #183d26;
                    font-size: clamp(22px, 2.4vw, 28px);
                    font-weight: 750;
                    letter-spacing: -.6px;
                }

                .dashboard-health-hub-heading p {
                    margin: 6px 0 0;
                    color: #68786d;
                    font-size: 13px;
                    line-height: 1.55;
                }

                .dashboard-health-hub-grid {
                    display: grid;
                    grid-template-columns: repeat(3, minmax(0, 1fr));
                    gap: 14px;
                }

                .dashboard-health-hub-card {
                    --hub-accent: #24784b;
                    --hub-tint: #e4f1e6;
                    --hub-border: #d5e8d8;
                    display: flex;
                    min-width: 0;
                    flex-direction: column;
                    overflow: hidden;
                    padding: 15px;
                    border: 1px solid var(--hub-border);
                    border-radius: 18px;
                    background: linear-gradient(145deg, #eff7f0, #fff 76%);
                    box-shadow: 0 5px 18px rgba(29, 52, 35, .045);
                }

                .dashboard-health-hub-card-event {
                    --hub-accent: #3974a4;
                    --hub-tint: #e2edf6;
                    --hub-border: #d4e3ef;
                    background: linear-gradient(145deg, #eff6fb, #fff 76%);
                }

                .dashboard-health-hub-card-update {
                    --hub-accent: #7259a4;
                    --hub-tint: #eee8f6;
                    --hub-border: #e5dcf0;
                    background: linear-gradient(145deg, #f6f2fa, #fff 76%);
                }

                .dashboard-health-hub-card-header {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 10px;
                }

                .dashboard-health-hub-card-heading {
                    display: flex;
                    min-width: 0;
                    align-items: center;
                    gap: 10px;
                }

                .dashboard-health-hub-icon {
                    display: grid;
                    width: 38px;
                    height: 38px;
                    flex: 0 0 38px;
                    place-items: center;
                    border-radius: 12px;
                    background: var(--hub-tint);
                    color: var(--hub-accent);
                }

                .dashboard-health-hub-card-heading-copy {
                    min-width: 0;
                }

                .dashboard-health-hub-card h3 {
                    margin: 0;
                    color: #21422f;
                    font-size: 15px;
                    font-weight: 750;
                }

                .dashboard-health-hub-card-heading-copy p {
                    margin: 3px 0 0;
                    color: #65756a;
                    font-size: 10px;
                    line-height: 1.4;
                }

                .dashboard-health-hub-items {
                    display: flex;
                    flex: 1 1 auto;
                    flex-direction: column;
                    max-height: 450px;
                    gap: 12px;
                    margin-top: 13px;
                    overflow-y: auto;
                    overscroll-behavior: contain;
                    padding-right: 2px;
                }

                .dashboard-health-hub-link {
                    display: flex;
                    flex: 1 0 auto;
                    min-width: 0;
                    flex-direction: column;
                    color: inherit;
                    text-decoration: none;
                }

                .dashboard-health-hub-item {
                    display: flex;
                    flex: 1 0 auto;
                    min-width: 0;
                    flex-direction: column;
                }

                .dashboard-health-hub-item-image {
                    display: grid;
                    width: 100%;
                    aspect-ratio: 2.4 / 1;
                    place-items: center;
                    overflow: hidden;
                    border-radius: 12px;
                    background: linear-gradient(145deg, #e2f1e5, #f3f8f3);
                    color: #36784b;
                }

                .dashboard-health-hub-card-event .dashboard-health-hub-item-image {
                    background: linear-gradient(145deg, #e2edf6, #f3f7fb);
                    color: #3974a4;
                }

                .dashboard-health-hub-card-update .dashboard-health-hub-item-image {
                    background: linear-gradient(145deg, #eee8f6, #f7f4fb);
                    color: #7259a4;
                }

                .dashboard-health-hub-item-image img {
                    display: block;
                    width: 100%;
                    height: 100%;
                    object-fit: cover;
                    object-position: center;
                }

                .dashboard-health-hub-item-body {
                    display: flex;
                    flex: 1 0 auto;
                    min-width: 0;
                    flex-direction: column;
                    align-items: flex-start;
                    padding: 10px 1px 1px;
                }

                .dashboard-health-hub-item-body h4 {
                    display: -webkit-box;
                    overflow: hidden;
                    margin: 0;
                    color: #21422f;
                    font-size: 14px;
                    font-weight: 750;
                    line-height: 1.4;
                    overflow-wrap: anywhere;
                    -webkit-box-orient: vertical;
                    -webkit-line-clamp: 2;
                }

                .dashboard-health-hub-item-body p {
                    display: -webkit-box;
                    overflow: hidden;
                    margin: 5px 0 0;
                    color: #65756a;
                    font-size: 11px;
                    line-height: 1.5;
                    overflow-wrap: anywhere;
                    -webkit-box-orient: vertical;
                    -webkit-line-clamp: 3;
                }

                .dashboard-health-hub-item-meta {
                    display: flex;
                    width: 100%;
                    align-items: center;
                    gap: 12px;
                    margin-top: 9px;
                    overflow-x: auto;
                    overscroll-behavior-x: contain;
                    padding-bottom: 2px;
                    scrollbar-width: thin;
                }

                .dashboard-health-hub-item-meta span {
                    display: flex;
                    flex: 0 0 auto;
                    align-items: center;
                    gap: 5px;
                    color: #617367;
                    font-size: 10px;
                    line-height: 1.4;
                    white-space: nowrap;
                }

                .dashboard-health-hub-item-meta svg {
                    flex: 0 0 auto;
                    color: var(--hub-accent);
                }

                .dashboard-health-hub-item-action {
                    display: inline-flex;
                    align-items: center;
                    gap: 6px;
                    margin-top: auto;
                    padding: 7px 12px;
                    border: 1px solid var(--hub-accent);
                    border-radius: 999px;
                    color: var(--hub-accent);
                    font-size: 11px;
                    font-weight: 750;
                    transition: background-color .16s ease, color .16s ease;
                }

                .dashboard-health-hub-item-body > p + .dashboard-health-hub-item-meta,
                .dashboard-health-hub-item-body > h4 + .dashboard-health-hub-item-meta {
                    margin-top: 10px;
                }

                .dashboard-health-hub-item-update .dashboard-health-hub-item-action {
                    border-color: #7259a4;
                    color: #7259a4;
                }

                .dashboard-health-hub-link[href]:hover .dashboard-health-hub-item-action,
                .dashboard-health-hub-link[href]:focus-visible .dashboard-health-hub-item-action {
                    background: var(--hub-accent);
                    color: #fff;
                }

                .dashboard-health-hub-link[href]:focus-visible {
                    border-radius: 13px;
                    outline: 2px solid var(--hub-accent);
                    outline-offset: 3px;
                }

                .dashboard-health-hub-card-update .dashboard-health-hub-link[href]:hover .dashboard-health-hub-item-action,
                .dashboard-health-hub-card-update .dashboard-health-hub-link[href]:focus-visible .dashboard-health-hub-item-action {
                    background: #7259a4;
                    color: #fff;
                }

                .dashboard-health-hub-state {
                    margin: 14px 0 0;
                    color: #65756a;
                    font-size: 12px;
                    line-height: 1.5;
                }

                .dashboard-health-hub-state.is-error {
                    color: #9c3d36;
                }

                @media (max-width: 650px) {
                    .dashboard-health-hub {
                        padding: 15px;
                        border-radius: 19px;
                    }

                    .dashboard-health-hub-grid {
                        grid-template-columns: minmax(0, 1fr);
                        gap: 12px;
                    }

                    .dashboard-health-hub-card {
                        min-height: 120px;
                        padding: 14px;
                    }

                    .dashboard-health-hub-items {
                        max-height: 360px;
                    }
                }

                .abp-page .dashboard-record-category,
                .abp-page .dashboard-wellness-card,
                .abp-page .dashboard-recommendation-card,
                .abp-page .dashboard-need-help-card,
                .abp-page .dashboard-service-card {
                    --dashboard-accent: #24784b;
                    --dashboard-tint: #f0f8f2;
                    --dashboard-border: #dceee0;
                    position: relative;
                    border-color: var(--dashboard-border);
                    background: linear-gradient(145deg, var(--dashboard-tint), #fff 78%);
                }

                .abp-page .dashboard-record-category:nth-child(2),
                .abp-page .dashboard-wellness-card:nth-child(2),
                .abp-page .dashboard-recommendation-card:nth-child(2),
                .abp-page .dashboard-need-help-card:nth-child(2),
                .abp-page .dashboard-service-card:nth-child(2) {
                    --dashboard-accent: #3974a4;
                    --dashboard-tint: #f0f6fb;
                    --dashboard-border: #dce9f3;
                }

                .abp-page .dashboard-record-category:nth-child(3),
                .abp-page .dashboard-wellness-card:nth-child(3),
                .abp-page .dashboard-recommendation-card:nth-child(3),
                .abp-page .dashboard-need-help-card:nth-child(3),
                .abp-page .dashboard-service-card:nth-child(3) {
                    --dashboard-accent: #7259a4;
                    --dashboard-tint: #f6f2fb;
                    --dashboard-border: #e8def4;
                }

                .abp-page .dashboard-wellness-card:nth-child(4),
                .abp-page .dashboard-recommendation-card:nth-child(4),
                .abp-page .dashboard-need-help-card:nth-child(4),
                .abp-page .dashboard-service-card:nth-child(4) {
                    --dashboard-accent: #a56a1e;
                    --dashboard-tint: #fff8ed;
                    --dashboard-border: #f1e4ce;
                }

                .abp-page .dashboard-service-card:nth-child(5) {
                    --dashboard-accent: #397b71;
                    --dashboard-tint: #eff8f6;
                    --dashboard-border: #dcefeb;
                }

                .abp-page .dashboard-service-card:nth-child(6) {
                    --dashboard-accent: #a75e5e;
                    --dashboard-tint: #fbf2f1;
                    --dashboard-border: #f0e0df;
                }

                .abp-page .dashboard-wellness-card,
                .abp-page .dashboard-recommendation-card,
                .abp-page .dashboard-need-help-card {
                    overflow: hidden;
                }

                .abp-page .dashboard-record-category::before,
                .abp-page .dashboard-wellness-card::before,
                .abp-page .dashboard-recommendation-card::before,
                .abp-page .dashboard-need-help-card::before,
                .abp-page .dashboard-service-card::before {
                    position: absolute;
                    z-index: 2;
                    inset: 0;
                    height: 3px;
                    background: var(--dashboard-accent);
                    content: "";
                    pointer-events: none;
                }

                .abp-page .dashboard-record-category .dashboard-record-category-icon {
                    border-color: var(--dashboard-border);
                    background: var(--dashboard-border);
                    color: var(--dashboard-accent);
                }

                .abp-page .dashboard-record-count-summary strong,
                .abp-page .dashboard-record-open,
                .abp-page .dashboard-wellness-action,
                .abp-page .dashboard-recommendation-action,
                .abp-page .dashboard-need-help-action,
                .abp-page .dashboard-service-action {
                    color: var(--dashboard-accent);
                }

                @media (hover: hover) and (pointer: fine) {
                    .abp-page .health-overview-link,
                    .abp-page .dashboard-record-open,
                    .abp-page .dashboard-wellness-action,
                    .abp-page .dashboard-recommendation-action,
                    .abp-page .dashboard-need-help-action,
                    .abp-page .dashboard-service-action {
                        opacity: 0;
                        pointer-events: none;
                        transition: opacity .18s ease;
                    }

                    .abp-page .health-overview-card:hover .health-overview-link,
                    .abp-page .health-overview-card:focus-within .health-overview-link,
                    .abp-page .dashboard-record-category:hover .dashboard-record-open,
                    .abp-page .dashboard-record-category:focus-within .dashboard-record-open,
                    .abp-page .dashboard-wellness-card:hover .dashboard-wellness-action,
                    .abp-page .dashboard-wellness-card:focus-within .dashboard-wellness-action,
                    .abp-page .dashboard-recommendation-card:hover .dashboard-recommendation-action,
                    .abp-page .dashboard-recommendation-card:focus-within .dashboard-recommendation-action,
                    .abp-page .dashboard-need-help-card:hover .dashboard-need-help-action,
                    .abp-page .dashboard-need-help-card:focus-within .dashboard-need-help-action,
                    .abp-page .dashboard-service-card:hover .dashboard-service-action,
                    .abp-page .dashboard-service-card:focus-visible .dashboard-service-action {
                        opacity: 1;
                        pointer-events: auto;
                    }
                }

                .abp-page .dashboard-record-category:hover,
                .abp-page .dashboard-record-category:focus-within,
                .abp-page .dashboard-wellness-card:hover,
                .abp-page .dashboard-recommendation-card:hover,
                .abp-page .dashboard-need-help-card:hover,
                .abp-page .dashboard-service-card:hover {
                    border-color: var(--dashboard-accent);
                }

                .abp-page .dashboard-wellness-card .dashboard-wellness-icon,
                .abp-page .dashboard-recommendation-card .dashboard-recommendation-icon,
                .abp-page .dashboard-need-help-card .dashboard-need-help-icon {
                    background: var(--dashboard-border);
                    color: var(--dashboard-accent);
                }

                @media (max-width: 560px) {
                    .abp-page .dashboard-services {
                        padding: 15px;
                        border-radius: 19px;
                    }
                }

                @media (prefers-reduced-motion: reduce) {
                    .abp-page *,
                    .abp-page *::before,
                    .abp-page *::after {
                        scroll-behavior: auto !important;
                        animation-duration: .01ms !important;
                        animation-iteration-count: 1 !important;
                        transition-duration: .01ms !important;
                    }
                }
            `}</style>

            <Navbar
                isLoggedIn={!!profile}
                onLogin={openLogin}
                onLogout={() => void handleLogout()}
                onLocationClick={openWeatherModal}
            />

            <main className="abp-main">
                <section className="abp-welcome abp-hero">
                    <div
                        className="abp-hero-banner"
                        aria-busy={heroBannerStatus === "loading"}
                    >
                        {heroBannerUrl && heroBannerStatus !== "failed" && (
                            <img
                                className="abp-hero-banner-image"
                                src={heroBannerUrl}
                                alt="ABP Diabcare Ayurvedic Wellness poster"
                                width={1536}
                                height={1024}
                                loading="eager"
                                fetchPriority="high"
                                decoding="async"
                                onLoad={() => setHeroBannerStatus("ready")}
                                onError={() => {
                                    console.error(
                                        `Failed to load the Home hero banner from Supabase Storage: ${HOME_HERO_BANNER_OBJECT}`,
                                    );
                                    setHeroBannerStatus("failed");
                                }}
                            />
                        )}
                        {heroBannerStatus === "failed" && (
                            <div className="abp-hero-banner-message" role="status">
                                Promotional banner is temporarily unavailable.
                            </div>
                        )}
                    </div>
                </section>

                <HealthOverview />
                <ExploreServices />
                <MyHealthRecords />
                <WellnessDailyHealth />
                <RecommendedForYou />

                {/* Patient profile */}
                {profile && (
                    <section className="abp-section abp-card abp-profile-card">
                        <div className="abp-profile-heading">
                            <h2>Patient Profile</h2>

                            <button
                                type="button"
                                className="abp-link"
                                onClick={() =>
                                    window.location.assign("/profile")
                                }
                            >
                                Edit Profile →
                            </button>
                        </div>

                        <div className="abp-id-box">
                            <span>ALAKART ID</span>
                            <strong>
                                {profile.alakart_id || "Not available"}
                            </strong>
                        </div>

                        <div className="abp-profile-grid">
                            <ProfileItem
                                label="Age"
                                value={profile.age ?? "N/A"}
                            />

                            <ProfileItem
                                label="Gender"
                                value={profile.gender || "N/A"}
                            />

                            <ProfileItem
                                label="Blood Group"
                                value={profile.blood_group || "N/A"}
                            />

                            <ProfileItem
                                label="City / District"
                                value={
                                    profile.city ||
                                    profile.district ||
                                    "N/A"
                                }
                            />
                        </div>
                    </section>
                )}

                <section className="dashboard-health-hub" aria-labelledby="dashboard-health-hub-title">
                    <header className="dashboard-health-hub-heading">
                        <h2 id="dashboard-health-hub-title">Health Articles &amp; Events</h2>
                        <p>Explore health information, events, and the latest updates.</p>
                    </header>
                    <div className="dashboard-health-hub-grid">
                        {HEALTH_HUB_CATEGORIES.map(
                            ({ contentType, title, subtitle, Icon }) => (
                                <HealthHubCategoryCard
                                    key={contentType}
                                    contentType={contentType}
                                    title={title}
                                    subtitle={subtitle}
                                    Icon={Icon}
                                    category={healthHubData[contentType]}
                                />
                            ),
                        )}
                    </div>
                </section>

                <NeedHelp />
            </main>
            <DashboardFooter />

            {/* Sita assistant placeholder */}


            <button
                type="button"
                className={`abp-chat${showSitaAssistant ? " abp-chat-open" : ""
                    }`}
                onClick={() =>
                    setShowSitaAssistant((open) => !open)
                }
                aria-label={
                    showSitaAssistant
                        ? "Close Sita assistant"
                        : "Open Sita assistant"
                }
            >
                <span>
                    {showSitaAssistant ? ("×"
                    ) : (<img src={sitaIcon}
                        alt="Sita AI"
                        className="abp-sita-icon"
                    />
                    )}
                </span>

                {!showSitaAssistant && "Sita"}
            </button>

            {showSitaAssistant && userId && (
                <SitaChat
                    onClose={() => setShowSitaAssistant(false)}
                    userId={userId}
                />
            )}


            {showWeatherModal && (
                <WeatherWellnessModal
                    weather={weather}
                    weatherLoading={weatherLoading}
                    weatherError={weatherError}
                    weatherNotice={weatherNotice}
                    showCityPicker={showCityPicker}
                    citySearch={citySearch}
                    citySearchLoading={citySearchLoading}
                    onCitySearch={(event) => void handleCitySearch(event)}
                    onCitySearchChange={setCitySearch}
                    onRefresh={refreshCurrentWeather}
                    onClose={closeWeatherModal}
                />
            )}

            {/* Login modal - no web signup */}
            {showLogin && (
                <div
                    className="abp-modal-overlay"
                    onMouseDown={(event) => {
                        if (
                            event.target === event.currentTarget &&
                            !loginLoading
                        ) {
                            setShowLogin(false);
                        }
                    }}
                >
                    <form
                        className="abp-modal"
                        onSubmit={(event) => {
                            event.preventDefault();
                            void handleLogin();
                        }}
                    >
                        <div className="abp-modal-head">
                            <div>
                                <h2>Welcome Back</h2>
                                <p>Login to your Alakart account.</p>
                            </div>

                            <button
                                type="button"
                                className="abp-close"
                                disabled={loginLoading}
                                onClick={() => setShowLogin(false)}
                                aria-label="Close login"
                            >
                                ×
                            </button>
                        </div>

                        <label
                            className="abp-field"
                            htmlFor="abp-email"
                        >
                            Email
                        </label>

                        <input
                            id="abp-email"
                            className="abp-input"
                            type="email"
                            autoComplete="email"
                            required
                            value={email}
                            disabled={loginLoading}
                            onChange={(event) =>
                                setEmail(event.target.value)
                            }
                            placeholder="Enter your email"
                        />

                        <label
                            className="abp-field"
                            htmlFor="abp-password"
                        >
                            Password
                        </label>

                        <input
                            id="abp-password"
                            className="abp-input"
                            type="password"
                            autoComplete="current-password"
                            required
                            value={password}
                            disabled={loginLoading}
                            onChange={(event) =>
                                setPassword(event.target.value)
                            }
                            placeholder="Enter your password"
                        />

                        {loginError && (
                            <div
                                className="abp-login-error"
                                role="alert"
                            >
                                {loginError}
                            </div>
                        )}

                        <button
                            className="abp-button"
                            type="submit"
                            disabled={loginLoading}
                            style={{
                                width: "100%",
                                marginTop: 20,
                            }}
                        >
                            {loginLoading
                                ? "Logging in..."
                                : "Login"}
                        </button>
                    </form>
                </div>
            )}
        </div>
    );
}

function ProfileItem({
    label,
    value,
}: {
    label: string;
    value: string | number;
}) {
    return (
        <div>
            <div className="abp-profile-label">{label}</div>
            <div className="abp-profile-value">{value}</div>
        </div>
    );
}






