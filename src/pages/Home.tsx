import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import sitaIcon from "../assets/sita-icon.png";
import {
    Cloud,
    CloudDrizzle,
    CloudFog,
    CloudLightning,
    CloudRain,
    CloudSnow,
    CloudSun,
    MapPin,
    Moon,
    Sun,
    type LucideIcon,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import Navbar from "../components/Navbar";
import SitaChat from "../pages/SitaChat";


import {
    getCurrentUser,
    getUserProfile,
    getPromotionalBanners,
    getBenefitCategories,
} from "../services/homeService";

import { loginWithEmail } from "../services/authService";
import {
    findCityLocation,
    getAyurvedicRemedy,
    getCurrentCoordinates,
    getCurrentWeather,
    getLocationName,
    type CurrentWeather,
    type WeatherIconName,
    type WeatherLocation,
} from "../services/weatherService";

import type {
    UserProfile,
    StorageBanner,
    BenefitCategory,
} from "../types/home";

const WEATHER_ICONS: Record<WeatherIconName, LucideIcon> = {
    sun: Sun,
    moon: Moon,
    "partly-cloudy": CloudSun,
    cloud: Cloud,
    fog: CloudFog,
    drizzle: CloudDrizzle,
    rain: CloudRain,
    snow: CloudSnow,
    thunderstorm: CloudLightning,
};

export default function Home() {
    const navigate = useNavigate();
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [banners, setBanners] = useState<StorageBanner[]>([]);
    const [categories, setCategories] = useState<BenefitCategory[]>([]);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [activeBanner, setActiveBanner] = useState(0);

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
    }, []);




    // Load Home page data from Supabase
    const loadHomeData = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const user = await getCurrentUser();

            const [bannerData, categoryData] = await Promise.all([
                getPromotionalBanners(),
                getBenefitCategories(),
            ]);

            setBanners(bannerData);
            setCategories(categoryData ?? []);
            setActiveBanner(0);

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

        // Listen for category changes in the database.
        // Storage banner files are fetched separately by getPromotionalBanners().
        const channel = supabase
            .channel("abp-home-live-updates")
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "benefit_categories",
                },
                () => {
                    void loadHomeData();
                }
            )
            .subscribe();

        return () => {
            subscription.unsubscribe();
            void supabase.removeChannel(channel);
        };
    }, [loadHomeData]);

    // Automatically change banners every 4 seconds
    useEffect(() => {
        if (banners.length <= 1) {
            return;
        }

        const timer = window.setInterval(() => {
            setActiveBanner((current) => (current + 1) % banners.length);
        }, 4000);

        return () => window.clearInterval(timer);
    }, [banners.length]);

    // Manual banner navigation
    function showPreviousBanner() {
        if (banners.length <= 1) return;

        setActiveBanner(
            (current) => (current - 1 + banners.length) % banners.length
        );
    }

    function showNextBanner() {
        if (banners.length <= 1) return;

        setActiveBanner((current) => (current + 1) % banners.length);
    }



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
        setEmail("");
        setPassword("");
        setLoginError("");
        setShowLogin(false);
    }

    const WeatherIcon = weather ? WEATHER_ICONS[weather.icon] : CloudSun;
    const remedy = weather ? getAyurvedicRemedy(weather) : null;

    function openLogin() {
        setLoginError("");
        setShowLogin(true);
    }

    // Category image or fallback icon
    function categoryIcon(category: BenefitCategory, index: number) {
        if (category.image_url) {
            return (
                <img
                    src={category.image_url}
                    alt={category.name}
                    className="abp-category-image"
                />
            );
        }

        const icons = ["💧", "💜", "🍃", "🧴"];

        return (
            <span className="abp-category-emoji">
                {icons[index % icons.length]}
            </span>
        );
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

                /* Hero banner slider */
.abp-hero {
    position: relative;
    width: 100%;
    max-width: 1180px;
    margin-inline: auto;
}

.abp-banner-slider {
    position: relative;
    width: 100%;
    height: auto;
    max-height: 560px;
    min-height: 0;
    overflow: hidden;
    border-radius: 22px;
    background: transparent;
    display: grid;
    place-items: center;
}

.abp-banner-slide {
    grid-area: 1 / 1;
    display: block;
    width: 100%;
    height: auto;
    max-height: 560px;
    object-fit: contain;
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
    transition: opacity 0.6s ease;
}

.abp-banner-slide.active {
    opacity: 1;
    visibility: visible;
    pointer-events: auto;
}

/* Banner navigation arrows */
.abp-banner-arrow {
    position: absolute;
    top: 50%;
    z-index: 2;
    transform: translateY(-50%);
    width: 42px;
    height: 42px;
    border: 0;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.9);
    color: var(--alakart-primary-green);
    font-size: 20px;
    cursor: pointer;
    display: grid;
    place-items: center;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
}

.abp-banner-prev {
    left: 14px;
}

.abp-banner-next {
    right: 14px;
}

                

                /* Discover More static image */
                .abp-discover-banner {
                    display: block;
                    width: 100%;
                    max-width: 1120px;
                    height: auto;
                    margin-inline: auto;
                    border-radius: 22px;
                    object-fit: contain;
                    background: #e9f1e3;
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

                .abp-disclaimer {
                    margin: 30px auto 0;
                    max-width: 780px;
                    text-align: center;
                    color: #859087;
                    font-size: 12px;
                    line-height: 1.65;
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
                    inset: 0;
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

                .abp-weather-dialog {
                    width: 100%;
                    max-width: 640px;
                    max-height: calc(100vh - 48px);
                    overflow-y: auto;
                    border: 1px solid #e2e9e2;
                    border-radius: 28px;
                    background: white;
                    box-shadow: 0 20px 60px #0003;
                }

                .abp-weather-current {
                    display: grid;
                    grid-template-columns: 112px minmax(0, 1fr);
                    align-items: center;
                    gap: 22px;
                    padding: 34px 40px;
                    background: #fff2e8;
                }

                .abp-weather-current-icon {
                    display: grid;
                    place-items: center;
                    color: #edae1e;
                }

                .abp-weather-temperature {
                    margin: 0;
                    color: #193b2a;
                    font-size: 42px;
                    line-height: 1.1;
                }

                .abp-weather-condition {
                    margin: 10px 0 0;
                    color: #52665a;
                    font-size: 17px;
                    font-weight: 600;
                    line-height: 1.5;
                }

                .abp-weather-location {
                    display: flex;
                    align-items: center;
                    gap: 6px;
                    margin: 7px 0 0;
                    color: #52665a;
                    font-size: 13px;
                }

                .abp-weather-body {
                    padding: 28px 40px 34px;
                }

                .abp-weather-body h3 {
                    margin: 0 0 14px;
                    color: var(--alakart-primary-green);
                    font-size: 20px;
                }

                .abp-weather-remedy-text {
                    margin: 0;
                    color: #25372c;
                    font-size: 16px;
                    line-height: 1.65;
                }

                .abp-weather-tags {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 12px;
                    margin: 22px 0 26px;
                }

                .abp-weather-tag {
                    display: inline-flex;
                    align-items: center;
                    gap: 7px;
                    padding: 10px 15px;
                    border-radius: 999px;
                    background: #fff0e4;
                    color: #ad571e;
                    font-size: 14px;
                    font-weight: 700;
                }

                .abp-weather-tag-herb {
                    background: #edf5ed;
                    color: var(--alakart-primary-green);
                }

                .abp-weather-disclaimer {
                    margin: 16px 0 0;
                    color: #758178;
                    font-size: 12px;
                    line-height: 1.5;
                }

                .abp-weather-message {
                    margin: 0 0 16px;
                    color: #66786c;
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
                    margin-top: 14px;
                }

                .abp-weather-city-form .abp-input {
                    flex: 1;
                    min-width: 0;
                }

                .abp-weather-city-submit {
                    flex: 0 0 auto;
                    min-height: 48px;
                    padding: 0 16px;
                    border: 0;
                    border-radius: 11px;
                    background: var(--alakart-primary-green);
                    color: white;
                    font: inherit;
                    font-weight: 700;
                    cursor: pointer;
                }

                .abp-weather-city-submit:disabled {
                    opacity: .6;
                    cursor: not-allowed;
                }

                .abp-weather-done {
                    display: block;
                    width: 96%;
                    min-height: 64px;
                    margin-right: auto;
                    margin-left: auto;
                    border: 0;
                    border-radius: 18px;
                    background: var(--alakart-primary-green);
                    color: white;
                    font: inherit;
                    font-size: 16px;
                    font-weight: 800;
                    cursor: pointer;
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

                    .abp-banner-slider {
                        max-height: 480px;
                    }

                    .abp-banner-slide {
                        max-height: 480px;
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

                    .abp-banner-slider {
                        aspect-ratio: 1.7 / 1;
                        border-radius: 15px;
                    }

                    .abp-banner-slide {
                        height: 100%;
                        max-height: none;
                    }

                    .abp-banner-arrow {
                        width: 34px;
                        height: 34px;
                        font-size: 16px;
                    }
                    .abp-chat-icon {
                    width: 100%;
                    height: 100%;
                    object-fit: contain;
                    display: block;
                    }

                    .abp-banner-prev {
                        left: 8px;
                    }

                    .abp-banner-next {
                        right: 8px;
                    }

                    .abp-banner-placeholder {
                        min-height: 190px;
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

                    .abp-disclaimer {
                        margin-top: 22px;
                        font-size: 11px;
                        line-height: 1.55;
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

                    .abp-weather {
                        width: 52px;
                        height: 52px;
                    }

                    .abp-weather-overlay {
                        padding: 16px;
                    }

                    .abp-weather-dialog {
                        max-height: calc(100vh - 32px);
                        border-radius: 24px;
                    }

                    .abp-weather-current {
                        grid-template-columns: 72px minmax(0, 1fr);
                        gap: 14px;
                        padding: 24px 20px;
                    }

                    .abp-weather-current-icon svg {
                        width: 60px;
                        height: 60px;
                    }

                    .abp-weather-temperature {
                        font-size: 34px;
                    }

                    .abp-weather-condition {
                        font-size: 14px;
                    }

                    .abp-weather-body {
                        padding: 22px 20px 24px;
                    }

                    .abp-weather-body h3 {
                        font-size: 19px;
                    }

                    .abp-weather-remedy-text {
                        font-size: 14px;
                    }

                    .abp-weather-tags {
                        gap: 8px;
                        margin: 18px 0 20px;
                    }

                    .abp-weather-tag {
                        padding: 8px 11px;
                        font-size: 12px;
                    }

                    .abp-weather-done {
                        width: 100%;
                        min-height: 54px;
                        border-radius: 15px;
                        font-size: 15px;
                    }

                    .abp-weather-city-form {
                        flex-direction: column;
                    }

                    .abp-weather-city-submit {
                        width: 100%;
                    }
                }
            `}</style>

            <Navbar
                isLoggedIn={!!profile}
                onLogin={openLogin}
                onLogout={() => void handleLogout()}
            />

            <main className="abp-main">
                <section className="abp-welcome">
                    <div>
                        <h1>
                            🍃 Good Afternoon,
                            <br />
                            {profile?.full_name || "Welcome to ABP"}
                        </h1>
                        <p>Stay healthy, stay happy!</p>
                    </div>

                    <button
                        type="button"
                        className="abp-weather"
                        title="Open current weather"
                        aria-label={weather
                            ? `Open weather details: ${Math.round(weather.temperatureC)} degrees Celsius, ${weather.condition}, ${weather.location.name}`
                            : "Detect current location and open weather"}
                        aria-haspopup="dialog"
                        aria-controls="abp-weather-dialog"
                        aria-busy={weatherLoading}
                        onClick={openWeatherModal}
                    >
                        <span className="abp-weather-icon"><WeatherIcon size={25} /></span>
                    </button>
                </section>

                {/* Promotional banner slider */}
                <section
                    className="abp-hero"
                    aria-label="Promotional banners"
                >
                    {banners.length > 0 ? (
                        <div className="abp-banner-slider">
                            {banners.map((item, index) => (
                                <img
                                    key={item.id}
                                    src={item.image_url}
                                    alt={
                                        item.title ||
                                        `ABP Banner ${index + 1}`
                                    }
                                    className={`abp-banner-slide ${index === activeBanner ? "active" : ""
                                        }`}
                                    onError={(event) => {
                                        console.error(
                                            "Banner image failed:",
                                            item.image_url
                                        );
                                        event.currentTarget.style.display =
                                            "none";
                                    }}
                                />
                            ))}
                        </div>
                    ) : (
                        <div className="abp-banner-placeholder">
                            <div>
                                <h2>ABP Health &amp; Wellness</h2>
                                <p>
                                    Discover wellness products for your
                                    everyday life.
                                </p>
                            </div>
                        </div>
                    )}

                    {banners.length > 1 && (
                        <>
                            <button
                                type="button"
                                className="abp-banner-arrow abp-banner-prev"
                                onClick={showPreviousBanner}
                                aria-label="Previous banner"
                            >
                                &#10094;
                            </button>

                            <button
                                type="button"
                                className="abp-banner-arrow abp-banner-next"
                                onClick={showNextBanner}
                                aria-label="Next banner"
                            >
                                &#10095;
                            </button>

                            <div className="abp-banner-controls">
                                {banners.map((item, index) => (
                                    <button
                                        key={item.id}
                                        type="button"
                                        className={`abp-dot ${index === activeBanner
                                            ? "active"
                                            : ""
                                            }`}
                                        onClick={() =>
                                            setActiveBanner(index)
                                        }
                                        aria-label={`Show banner ${index + 1}`}
                                        title={
                                            item.title ||
                                            `Banner ${index + 1}`
                                        }
                                    />
                                ))}
                            </div>
                        </>
                    )}
                </section>

                {/* Benefit categories */}
                <section className="abp-section">
                    <div className="abp-section-heading">
                        <h2>Shop by Categories</h2>

                        <button
                            type="button"
                            className="abp-link"
                            onClick={() =>
                                window.location.assign("/shop")
                            }
                        >
                            View all →
                        </button>
                    </div>

                    {categories.length > 0 ? (
                        <div className="abp-category-grid">
                            {categories.map((category, index) => {
                                const backgrounds = [
                                    "#e4f2ff",
                                    "#f2e4f8",
                                    "#e5f5e8",
                                    "#fff0da",
                                ];

                                return (
                                    <button
                                        type="button"
                                        key={category.id}
                                        className="abp-category"
                                        onClick={() =>
                                            window.location.assign("/shop")
                                        }
                                    >
                                        <span
                                            className="abp-category-circle"
                                            style={{
                                                background:
                                                    backgrounds[
                                                    index %
                                                    backgrounds.length
                                                    ],
                                            }}
                                        >
                                            {categoryIcon(category, index)}
                                        </span>

                                        <span className="abp-category-name">
                                            {category.name}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="abp-card">
                            No active categories found. Check your Supabase
                            table and access policies.
                        </div>
                    )}
                </section>

                {/* Third banner displayed statically */}
                {banners.length >= 3 && (
                    <section className="abp-section">
                        <div className="abp-section-heading">
                            <h2>Discover More</h2>
                        </div>

                        <img
                            className="abp-discover-banner"
                            src={banners[2].image_url}
                            alt={
                                banners[2].title ||
                                "Discover More from ABP"
                            }
                            onError={(event) => {
                                console.error(
                                    "Discover More image failed:",
                                    banners[2].image_url
                                );
                                event.currentTarget.style.display = "none";
                            }}
                        />
                    </section>
                )}

                {/* Medicine reminders */}
                <section
                    id="medicine-reminders"
                    className="abp-section"
                >
                    <div className="abp-reminder">
                        <div>
                            <h2>💊 Medicine Reminders</h2>
                            <p>Never miss your dose.</p>
                        </div>



                        <button
                            type="button"
                            className="abp-button"
                            onClick={() => {
                                if (profile) {
                                    navigate("/reminders");
                                } else {
                                    openLogin();
                                }
                            }}
                        >
                            {profile
                                ? "Manage Reminders →"
                                : "Login to Set Reminder →"}
                        </button>


                    </div>
                </section>

                {/* Patient profile */}
                {profile && (
                    <section className="abp-section abp-card">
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

                <p className="abp-disclaimer">
                    Please consult a qualified doctor or healthcare
                    professional before taking any further action. The
                    information provided through this website is for general
                    informational purposes only and is not a substitute for
                    professional medical advice.
                </p>
            </main>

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
                <div
                    className="abp-weather-overlay"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) setShowWeatherModal(false);
                    }}
                >
                    <section
                        className="abp-weather-dialog"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="abp-weather-title"
                        id="abp-weather-dialog"
                    >
                        <div className="abp-weather-current">
                            <span className="abp-weather-current-icon"><WeatherIcon size={82} /></span>
                            <div>
                                <h2 className="abp-weather-temperature" id="abp-weather-title">
                                    {weather ? `${Math.round(weather.temperatureC)}°C` : weatherLoading ? "…" : "Weather"}
                                </h2>
                                <p className="abp-weather-condition">
                                    {weather?.condition || (weatherLoading ? "Getting current conditions…" : "Current conditions unavailable")}
                                </p>
                                <p className="abp-weather-location">
                                    <MapPin size={16} /> {weather?.location.name || "Location not set"}
                                </p>
                                {weather?.location.attribution && (
                                    <p className="abp-weather-disclaimer">
                                        Location data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">{weather.location.attribution}</a>
                                    </p>
                                )}
                            </div>
                        </div>

                        <div className="abp-weather-body">
                            <h3>Ayurvedic Remedy for Today</h3>
                            {weatherLoading && <p className="abp-weather-message" role="status">Detecting location and fetching current conditions…</p>}
                            {weatherError && <p className="abp-weather-message error" role="alert">{weatherError}</p>}
                            {weatherNotice && <p className="abp-weather-message">{weatherNotice}</p>}

                            {weather && remedy && (
                                <>
                                    <p className="abp-weather-remedy-text">{remedy.text}</p>
                                    <div className="abp-weather-tags">
                                        <span className="abp-weather-tag">{remedy.dosha} · Weather focus</span>
                                        <span className="abp-weather-tag abp-weather-tag-herb">Herb: {remedy.herb}</span>
                                    </div>
                                    <p className="abp-weather-disclaimer">
                                        General wellness suggestion only, not medical advice or a personal dosha assessment.
                                    </p>
                                </>
                            )}

                            {showCityPicker && (
                                <form className="abp-weather-city-form" onSubmit={(event) => void handleCitySearch(event)}>
                                    <input
                                        className="abp-input"
                                        aria-label="City for weather"
                                        placeholder="Enter a city"
                                        value={citySearch}
                                        onChange={(event) => setCitySearch(event.target.value)}
                                        required
                                    />
                                    <button className="abp-weather-city-submit" type="submit" disabled={citySearchLoading}>
                                        {citySearchLoading ? "Searching…" : "Use this city"}
                                    </button>
                                </form>
                            )}

                            <button
                                className="abp-weather-done"
                                type="button"
                                onClick={() => setShowWeatherModal(false)}
                                style={{ marginTop: 20 }}
                            >
                                Got it, thanks!
                            </button>
                        </div>
                    </section>
                </div>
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






