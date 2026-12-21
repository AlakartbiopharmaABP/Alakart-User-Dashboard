import { useCallback, useEffect, useRef, useState } from "react";
import {
    Brain,
    Check,
    Clock3,
    Flame,
    Flower2,
    Pause,
    Play,
    Plus,
    Search,
    Wind,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import Navbar from "../components/Navbar";
import BreatheHero from "../components/BreatheHero";

import {
    getBreathingExercises,
    getExerciseCompletionDates,
    markExerciseCompleted,
    type BreathingExercise,
    type PracticeCategory,
} from "../services/breatheBetterService";

// const GREEN = "var(--alakart-primary-green)";
// const LIGHT_GREEN = "#e7f4df";
// const NAVY = "#061832";
// const BLUE = "#2865ed";

function formatTime(seconds: number) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${String(secs).padStart(2, "0")}`;
}

function getLocalDateKey(date: Date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function offsetDateKey(dateKey: string, offset: number) {
    const [year, month, day] = dateKey.split("-").map(Number);
    const date = new Date(year, month - 1, day, 12);
    date.setDate(date.getDate() + offset);
    return getLocalDateKey(date);
}

function calculateStreaks(completionDates: string[], today: Date) {
    const completedDayKeys = new Set(
        completionDates.map((completionDate) =>
            getLocalDateKey(new Date(completionDate))
        )
    );
    const orderedDays = [...completedDayKeys].sort();
    let bestStreak = 0;
    let runningStreak = 0;
    let previousDay: string | null = null;

    for (const day of orderedDays) {
        runningStreak =
            previousDay && offsetDateKey(previousDay, 1) === day
                ? runningStreak + 1
                : 1;
        bestStreak = Math.max(bestStreak, runningStreak);
        previousDay = day;
    }

    const todayKey = getLocalDateKey(today);
    let currentDay = completedDayKeys.has(todayKey)
        ? todayKey
        : offsetDateKey(todayKey, -1);
    let currentStreak = 0;

    while (completedDayKeys.has(currentDay)) {
        currentStreak += 1;
        currentDay = offsetDateKey(currentDay, -1);
    }

    return { bestStreak, completedDayKeys, currentStreak };
}

function getCurrentWeekDates(today: Date) {
    const weekStart = new Date(today);
    weekStart.setHours(12, 0, 0, 0);
    weekStart.setDate(weekStart.getDate() - weekStart.getDay());

    return Array.from({ length: 7 }, (_, index) => {
        const date = new Date(weekStart);
        date.setDate(weekStart.getDate() + index);
        return date;
    });
}

function getYouTubeVideoId(url: string | null) {
    if (!url) return "";

    try {
        const parsed = new URL(url);
        const hostname = parsed.hostname.toLowerCase();
        const isYouTubeHost =
            hostname === "youtube.com" ||
            hostname.endsWith(".youtube.com") ||
            hostname === "youtube-nocookie.com" ||
            hostname.endsWith(".youtube-nocookie.com");
        let videoId = "";

        if (hostname === "youtu.be") {
            videoId = parsed.pathname.split("/").filter(Boolean)[0] || "";
        } else if (isYouTubeHost) {
            const pathSegments = parsed.pathname.split("/").filter(Boolean);
            videoId = parsed.searchParams.get("v") || "";

            if (!videoId && ["embed", "shorts", "live", "v"].includes(pathSegments[0] || "")) {
                videoId = pathSegments[1] || "";
            }
        }

        return /^[A-Za-z0-9_-]{6,}$/.test(videoId) ? videoId : "";
    } catch {
        return "";
    }
}

function getVideoEmbedUrl(url: string | null) {
    const videoId = getYouTubeVideoId(url);
    return videoId
        ? `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1&playsinline=1`
        : "";
}

function getYouTubeThumbnailUrl(url: string | null) {
    const videoId = getYouTubeVideoId(url);
    return videoId ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` : "";
}

function getDirectVideoUrl(url: string | null) {
    if (!url) return "";

    try {
        const parsed = new URL(url);
        const isHttpUrl = parsed.protocol === "https:" || parsed.protocol === "http:";
        const isVideoFile = /\.(mp4|webm|ogg)$/i.test(parsed.pathname);
        return isHttpUrl && isVideoFile ? parsed.href : "";
    } catch {
        return "";
    }
}

// function getVideoEmbedUrl(url: string | null) {
//     if (!url) return "";

//     try {
//         const parsed = new URL(url);
//         let videoId = "";

//         if (
//             parsed.hostname === "youtu.be" ||
//             parsed.hostname.endsWith(".youtu.be")
//         ) {
//             videoId = parsed.pathname.split("/").filter(Boolean)[0] || "";
//         } else if (
//             parsed.hostname.includes("youtube.com") ||
//             parsed.hostname === "youtube-nocookie.com"
//         ) {
//             videoId =
//                 parsed.searchParams.get("v") ||
//                 parsed.pathname.split("/").filter(Boolean).pop() ||
//                 "";
//         }

//         if (videoId) {
//             return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1&playsinline=1`;
//         }

//         return "";
//     } catch {
//         return "";
//     }
// }

function ExerciseThumbnail({
    title,
    previewImageUrl,
    directVideoUrl,
    hasPlayableVideo,
    isCompleted,
    onOpen,
}: {
    title: string;
    previewImageUrl: string;
    directVideoUrl: string;
    hasPlayableVideo: boolean;
    isCompleted: boolean;
    onOpen: () => void;
}) {
    const [previewStatus, setPreviewStatus] = useState<
        "loading" | "ready" | "error" | "unavailable"
    >(previewImageUrl || directVideoUrl ? "loading" : "unavailable");

    return (
        <button
            type="button"
            className="bb-video-thumb"
            onClick={onOpen}
            disabled={isCompleted}
            aria-label={`Open ${title} practice`}
        >
            {previewImageUrl && previewStatus !== "error" ? (
                <img
                    src={previewImageUrl}
                    alt={title}
                    onLoad={() => setPreviewStatus("ready")}
                    onError={() => setPreviewStatus("error")}
                />
            ) : !previewImageUrl && directVideoUrl ? (
                <video
                    src={directVideoUrl}
                    preload="metadata"
                    muted
                    playsInline
                    aria-hidden="true"
                    onLoadedData={() => setPreviewStatus("ready")}
                    onError={() => setPreviewStatus("error")}
                />
            ) : null}
            {previewStatus === "loading" && (
                <span className="bb-thumb-message" role="status">
                    Loading preview...
                </span>
            )}
            {(previewStatus === "error" ||
                previewStatus === "unavailable") && (
                <span className="bb-thumb-message" role="status">
                    {previewStatus === "error"
                        ? "Preview unavailable"
                        : "Video unavailable"}
                </span>
            )}
            {hasPlayableVideo && !isCompleted && (
                <span className="bb-play" aria-hidden="true">
                    <Play size={16} fill="currentColor" />
                </span>
            )}
        </button>
    );
}


export default function BreatheBetter() {
    const [exercises, setExercises] = useState<BreathingExercise[]>([]);
    const [completionDates, setCompletionDates] = useState<string[]>([]);
    const [category, setCategory] = useState<PracticeCategory>("yoga");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [isLoggedIn, setIsLoggedIn] = useState(false);

    const [selectedExercise, setSelectedExercise] =
        useState<BreathingExercise | null>(null);
    const [secondsLeft, setSecondsLeft] = useState(120);
    const [sessionStarted, setSessionStarted] = useState(false);
    const [sessionSaving, setSessionSaving] = useState(false);
    const [sessionMessage, setSessionMessage] = useState("");
    const [sessionMediaLoading, setSessionMediaLoading] = useState(false);
    const [sessionMediaError, setSessionMediaError] = useState("");
    const [showInstructions, setShowInstructions] = useState(false);
    const [finishClickCount, setFinishClickCount] = useState(0);
    const [sessionHasStarted, setSessionHasStarted] = useState(false);
    const youtubeFrameRef = useRef<HTMLIFrameElement | null>(null);
    const directVideoRef = useRef<HTMLVideoElement | null>(null);

    const [search, setSearch] = useState("");

    const loadExercises = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const [data, dates] = await Promise.all([
                getBreathingExercises(),
                getExerciseCompletionDates(),
            ]);
            setExercises(data ?? []);
            setCompletionDates(dates);
        } catch (err) {
            console.error("Unable to load breathing exercises:", err);
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load exercises. Please try again."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadExercises();

        let mounted = true;

        async function checkSession() {
            const { data, error: sessionError } =
                await supabase.auth.getSession();

            if (!mounted) return;

            if (sessionError) {
                console.error("Auth session error:", sessionError.message);
                return;
            }

            setIsLoggedIn(Boolean(data.session?.user));
        }

        void checkSession();

        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((_event, session) => {
            setIsLoggedIn(Boolean(session?.user));
        });

        return () => {
            mounted = false;
            subscription.unsubscribe();
        };
    }, [loadExercises]);

    useEffect(() => {
        if (!selectedExercise) return;

        const command = sessionStarted ? "playVideo" : "pauseVideo";
        if (getVideoEmbedUrl(selectedExercise.video_url)) {
            youtubeFrameRef.current?.contentWindow?.postMessage(
                JSON.stringify({ event: "command", func: command, args: [] }),
                "https://www.youtube-nocookie.com"
            );
        }

        const video = directVideoRef.current;
        if (video) {
            if (sessionStarted) {
                void video.play().catch(() => {
                    setSessionStarted(false);
                    setSessionMessage("Unable to play this video. Please try again.");
                });
            } else {
                video.pause();
            }
        }
    }, [selectedExercise, sessionStarted]);

    useEffect(() => {
        if (!selectedExercise || !sessionMediaLoading) return;

        const timeout = window.setTimeout(() => {
            setSessionMediaLoading(false);
            setSessionMediaError(
                "The video is taking too long to load. Please check the video source or try again later."
            );
        }, 15000);

        return () => window.clearTimeout(timeout);
    }, [selectedExercise, sessionMediaLoading]);

    // Timer runs only while the selected session is started.

    useEffect(() => {
        if (!selectedExercise || !sessionStarted || sessionSaving) {
            return;
        }

        const timer = window.setInterval(() => {
            setSecondsLeft((current) => {
                if (current <= 1) {
                    setSessionStarted(false);
                    return 0;
                }

                return current - 1;
            });
        }, 1000);

        return () => window.clearInterval(timer);
    }, [selectedExercise, sessionStarted, sessionSaving]);


    // Complete the exercise when the timer reaches zero.
    useEffect(() => {
        if (
            selectedExercise &&
            secondsLeft === 0 &&
            !sessionSaving &&
            !sessionMessage &&
            !selectedExercise.is_completed
        ) {
            void completeSession();
        }
        // completeSession uses the currently selected exercise.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
        secondsLeft,
        selectedExercise,
        sessionSaving,
        sessionMessage,
    ]);

    const filteredExercises = exercises.filter((exercise) => {
        const matchesCategory =
            (exercise.category || "").toLowerCase() === category;

        const matchesSearch = exercise.title
            .toLowerCase()
            .includes(search.trim().toLowerCase());

        return matchesCategory && matchesSearch;
    });

    const completedCount = exercises.filter(
        (exercise) => exercise.is_completed
    ).length;
    const today = new Date();
    const todayKey = getLocalDateKey(today);
    const { bestStreak, completedDayKeys, currentStreak } = calculateStreaks(
        completionDates,
        today
    );
    const weekActivity = getCurrentWeekDates(today).map((date) => {
        const dateKey = getLocalDateKey(date);
        return {
            date,
            dateKey,
            isCompleted: completedDayKeys.has(dateKey),
            isToday: dateKey === todayKey,
            label: new Intl.DateTimeFormat("en-US", {
                weekday: "short",
            }).format(date),
        };
    });
    const weekPracticeDays = weekActivity.filter((day) => day.isCompleted).length;

    function startExercise(exercise: BreathingExercise) {
        if (exercise.is_completed) return;

        const hasVideo =
            Boolean(getVideoEmbedUrl(exercise.video_url)) ||
            Boolean(getDirectVideoUrl(exercise.video_url));
        setSelectedExercise(exercise);
        setSecondsLeft(
            Math.max(1, exercise.default_duration_seconds || 120)
        );
        setSessionStarted(false);
        setSessionHasStarted(false);
        setSessionMessage("");
        setSessionMediaLoading(hasVideo);
        setSessionMediaError("");
        setShowInstructions(false);
    }

    function exploreTechniques() {
        document.getElementById("bb-library")?.scrollIntoView({
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
                ? "auto"
                : "smooth",
            block: "start",
        });
    }

    function startHeroPractice() {
        const nextExercise = exercises.find((exercise) => !exercise.is_completed);
        if (nextExercise) {
            startExercise(nextExercise);
            return;
        }

        exploreTechniques();
    }

    function closeSession() {
        setSelectedExercise(null);
        setSessionStarted(false);
        setSessionSaving(false);
        setSessionMessage("");
        setShowInstructions(false);
        setSessionHasStarted(false);
        setSessionMediaLoading(false);
        setSessionMediaError("");
    }

    async function completeSession() {
        if (!selectedExercise || sessionSaving) return;

        try {
            setSessionSaving(true);
            setSessionMessage("");

            const duration = Math.max(
                1,
                selectedExercise.default_duration_seconds || 120
            );

            const completedAt = await markExerciseCompleted({
                exerciseId: selectedExercise.id,
                startedAt: new Date(
                    Date.now() - duration * 1000
                ).toISOString(),
                durationSeconds: duration,
            });

            setCompletionDates((current) => [...current, completedAt]);
            setExercises((current) =>
                current.map((exercise) =>
                    exercise.id === selectedExercise.id
                        ? { ...exercise, is_completed: true }
                        : exercise
                )
            );

            setSelectedExercise((current) =>
                current
                    ? { ...current, is_completed: true }
                    : current
            );

            setSessionStarted(false);
            setSessionMessage("Practice completed successfully! 🎉");
        } catch (err) {
            console.error("Exercise completion error:", err);
            setSessionMessage(
                err instanceof Error
                    ? err.message
                    : "Unable to save your completion. Please try again."
            );
        } finally {
            setSessionSaving(false);
        }
    }

    async function handleLogout() {
        const { error: logoutError } = await supabase.auth.signOut();

        if (logoutError) {
            console.error("Logout failed:", logoutError.message);
            return;
        }

        setIsLoggedIn(false);
    }

    function getDuration(exercise: BreathingExercise) {
        const seconds = exercise.default_duration_seconds || 120;
        const mins = Math.max(1, Math.round(seconds / 60));
        return `${mins} min${mins === 1 ? "" : "s"}`;
    }

    // The active session screen.
    if (selectedExercise) {
        const videoUrl = getVideoEmbedUrl(selectedExercise.video_url);
        const directVideoUrl = getDirectVideoUrl(selectedExercise.video_url);

        return (
            <div className="bb-session-page">
                <style>{styles}</style>

                <header className="bb-session-header">
                    <button
                        className="bb-round-button"
                        type="button"
                        onClick={closeSession}
                        aria-label="Close session"
                    >
                        ×
                    </button>

                    <div className="bb-session-title">
                        <h1>{selectedExercise.title}</h1>
                        <p>
                            {selectedExercise.description ||
                                "Calm your mind. Breathe with awareness."}
                        </p>
                    </div>

                    <button
                        className="bb-round-button"
                        type="button"
                        onClick={() => setShowInstructions((value) => !value)}
                        aria-label="Show instructions"
                    >
                        ?
                    </button>
                </header>

                {showInstructions && (
                    <div className="bb-instructions-panel">
                        <strong>Practice instructions</strong>
                        {selectedExercise.instructions?.length ? (
                            <ol>
                                {selectedExercise.instructions.map(
                                    (instruction, index) => (
                                        <li key={index}>{instruction}</li>
                                    )
                                )}
                            </ol>
                        ) : (
                            <p>
                                Find a comfortable position and breathe
                                slowly. Stop if you feel discomfort.
                            </p>
                        )}
                    </div>
                )}

                <div className="bb-timer">
                    {formatTime(secondsLeft)}
                </div>

                <div className="bb-round-indicator">
                    {sessionMessage
                        ? "Session status"
                        : sessionStarted
                            ? "Round 1 · Practice in progress"
                            : sessionHasStarted
                                ? "Round 1 · Practice paused"
                                : "Round 1 · Ready to begin"}
                </div>

                {sessionMediaError ? (
                    <div className="bb-session-video-placeholder" role="alert">
                        <strong>Video unavailable</strong>
                        <p>{sessionMediaError}</p>
                    </div>
                ) : videoUrl ? (
                    <div className="bb-session-video">
                        {sessionMediaLoading && (
                            <div className="bb-session-media-loading" role="status">
                                Loading video...
                            </div>
                        )}
                        <iframe
                            key={selectedExercise.id}
                            ref={youtubeFrameRef}
                            src={`${videoUrl}&autoplay=0&mute=1&controls=1&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}`}
                            title={`${selectedExercise.title} video`}
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                            onLoad={() => setSessionMediaLoading(false)}
                            onError={() => {
                                setSessionMediaLoading(false);
                                setSessionMediaError(
                                    "The video could not be loaded. Please try again later."
                                );
                            }}
                        />
                    </div>
                ) : directVideoUrl ? (
                    <div className="bb-session-video">
                        {sessionMediaLoading && (
                            <div className="bb-session-media-loading" role="status">
                                Loading video...
                            </div>
                        )}
                        <video
                            key={selectedExercise.id}
                            ref={directVideoRef}
                            src={directVideoUrl}
                            controls
                            playsInline
                            onLoadedData={() => setSessionMediaLoading(false)}
                            onError={() => {
                                setSessionMediaLoading(false);
                                setSessionMediaError(
                                    "The video could not be loaded. Please check the media URL and try again later."
                                );
                            }}
                        />
                    </div>
                ) : selectedExercise.thumbnail_url ||
                    selectedExercise.image_url ? (
                    <>
                        <img
                            className="bb-session-image"
                            src={
                                selectedExercise.thumbnail_url ||
                                selectedExercise.image_url ||
                                ""
                            }
                            alt={selectedExercise.title}
                        />
                        <div className="bb-session-media-notice" role="status">
                            Video unavailable for this exercise. You can still
                            follow the breathing timer.
                        </div>
                    </>
                ) : (
                    <div className="bb-session-video-placeholder" role="status">
                        <strong>Video unavailable</strong>
                        <p>
                            No valid video URL is available for this exercise.
                            You can still follow the breathing timer.
                        </p>
                    </div>
                )}

                {sessionMessage && (
                    <div
                        className={`bb-session-message ${selectedExercise.is_completed ? "success" : ""
                            }`}
                        role="status"
                    >
                        {sessionMessage}
                    </div>
                )}

                <div className="bb-breathing-area">
                    <div className="bb-breath-label inhale">
                        <strong>INHALE</strong>
                        <span>4 sec</span>
                    </div>

                    <div
                        className={`bb-breath-orb ${sessionStarted ? "breathing" : ""
                            }`}
                    >
                        <span>❋</span>
                    </div>

                    <div className="bb-breath-label exhale">
                        <strong>EXHALE</strong>
                        <span>6 sec</span>
                    </div>
                </div>

                <div className="bb-session-actions">
                    {!selectedExercise.is_completed && (
                        <>


                            <button
                                className="bb-start-button"
                                type="button"
                                disabled={sessionSaving}
                                onClick={() => {
                                    if (sessionStarted) {
                                        setSessionStarted(false);
                                    } else {
                                        setSessionMessage("");
                                        setSecondsLeft((current) =>
                                            current > 0
                                                ? current
                                                : Math.max(
                                                    1,
                                                    selectedExercise.default_duration_seconds || 120
                                                )
                                        );
                                        setSessionHasStarted(true);
                                        setSessionStarted(true);
                                    }
                                }}
                                aria-label={
                                    sessionStarted
                                        ? "Pause breathing practice"
                                        : sessionHasStarted
                                            ? "Resume breathing practice"
                                            : "Start breathing practice"
                                }
                            >
                                {sessionStarted ? (
                                    <><Pause size={18} fill="currentColor" /> Pause</>
                                ) : sessionHasStarted ? (
                                    <><Play size={18} fill="currentColor" /> Resume</>
                                ) : (
                                    <><Play size={18} fill="currentColor" /> Start practice</>
                                )}
                            </button>

                            <button
                                className="bb-finish-button"
                                type="button"
                                disabled={sessionSaving}
                                onClick={() => {
                                    const nextCount = finishClickCount + 1;

                                    if (nextCount >= 3) {
                                        setFinishClickCount(0);
                                        completeSession();
                                    } else {
                                        setFinishClickCount(nextCount);
                                    }
                                }}
                            >
                                Finish Early
                            </button>


                        </>
                    )}

                    {selectedExercise.is_completed && (
                        <button
                            className="bb-start-button"
                            type="button"
                            onClick={closeSession}
                        >
                            ✓ Done
                        </button>
                    )}
                </div>

                {sessionSaving && (
                    <p className="bb-saving">Saving your practice...</p>
                )}
            </div>
        );
    }

    // Main Breathe library page.
    return (
        <div className="bb-page">
            <style>{styles}</style>

            <Navbar
                isLoggedIn={isLoggedIn}
                onLogin={() => window.location.assign("/")}
                onLogout={() => void handleLogout()}
            />

            <main className="bb-main">
                <BreatheHero
                    onStart={startHeroPractice}
                    onExplore={exploreTechniques}
                />

                {/* Streak card */}
                <section className="bb-streak-card" aria-labelledby="bb-streak-title">
                    <div className="bb-streak-top">
                        <div className="bb-streak-heading">
                            <div className="bb-breath-icon" aria-hidden="true">
                                <Wind size={27} strokeWidth={2.2} />
                            </div>
                            <div className="bb-streak-copy">
                                <span className="bb-streak-eyebrow">YOUR WELLNESS JOURNEY</span>
                                <h2 id="bb-streak-title">
                                    {completedCount > 0
                                        ? `${completedCount} Practice${completedCount === 1 ? "" : "s"} Completed`
                                        : "Start your streak today"}
                                </h2>
                                <p>
                                    {currentStreak > 0
                                        ? "Great consistency. Keep your mindful breathing routine going."
                                        : "Complete a mindful practice today to begin your streak."}
                                </p>
                            </div>
                        </div>

                        <div className="bb-streak-metrics">
                            <div className="bb-best">
                                <span>Current streak</span>
                                <strong>
                                    {currentStreak}
                                    <small>{currentStreak === 1 ? "day" : "days"}</small>
                                </strong>
                            </div>
                            <div className="bb-best">
                                <span>Best streak</span>
                                <strong>
                                    {bestStreak}
                                    <small>{bestStreak === 1 ? "day" : "days"}</small>
                                </strong>
                            </div>
                        </div>
                    </div>

                    <div className="bb-week-section">
                        <div className="bb-week-heading">
                            <h3>Weekly activity</h3>
                            <span>{weekPracticeDays} of 7 days</span>
                        </div>
                        <div className="bb-week" role="list" aria-label="Practice activity this week">
                            {weekActivity.map((day) => (
                                <div
                                    key={day.dateKey}
                                    className={`bb-week-day${day.isCompleted ? " completed" : ""}${day.isToday ? " today" : ""}`}
                                    role="listitem"
                                    aria-label={`${day.date.toLocaleDateString("en-US", {
                                        weekday: "long",
                                        month: "long",
                                        day: "numeric",
                                    })}: ${day.isCompleted ? "practice completed" : "no practice recorded"}`}
                                    aria-current={day.isToday ? "date" : undefined}
                                >
                                    <span className="bb-week-label" aria-hidden="true">
                                        {day.label}
                                    </span>
                                    <span className="bb-week-marker" aria-hidden="true">
                                        {day.isCompleted
                                            ? <Check size={17} strokeWidth={3} />
                                            : day.date.getDate()}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                {/* Practice library */}
                <section className="bb-library" id="bb-library">
                    <div className="bb-library-heading">
                        <div>
                            <h2>Practice Library</h2>
                            <p>Find a guided practice for your day.</p>
                        </div>
                        <span>{filteredExercises.length} practices</span>
                    </div>

                    <div className="bb-library-toolbar">
                        <div
                            className="bb-tabs"
                            role="group"
                            aria-label="Practice category"
                        >
                            <button
                                type="button"
                                className={`bb-tab ${category === "yoga" ? "active" : ""
                                    }`}
                                aria-pressed={category === "yoga"}
                                onClick={() => setCategory("yoga")}
                            >
                                <Flower2 size={18} aria-hidden="true" />
                                Yoga
                            </button>

                            <button
                                type="button"
                                className={`bb-tab ${category === "meditation" ? "active" : ""
                                    }`}
                                aria-pressed={category === "meditation"}
                                onClick={() => setCategory("meditation")}
                            >
                                <Brain size={18} aria-hidden="true" />
                                Meditation
                            </button>
                        </div>

                        <div className="bb-search-field">
                            <Search size={18} aria-hidden="true" />
                            <input
                                className="bb-search"
                                type="search"
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                placeholder="Search yoga or meditation..."
                                aria-label="Search exercises"
                            />
                        </div>
                    </div>

                    {loading ? (
                        <div className="bb-state">
                            <div className="bb-spinner" />
                            <p>Loading practices...</p>
                        </div>
                    ) : error ? (
                        <div className="bb-state bb-error">
                            <p>{error}</p>
                            <button
                                type="button"
                                className="bb-retry"
                                onClick={() => void loadExercises()}
                            >
                                Try Again
                            </button>
                        </div>
                    ) : filteredExercises.length === 0 ? (
                        <div className="bb-empty">
                            <span>🍃</span>
                            <h3>No practices found</h3>
                            <p>
                                Check the category values in your
                                breathing_exercises table or try another
                                search.
                            </p>
                        </div>
                    ) : (
                        <div className="bb-exercise-list">
                            {filteredExercises.map((exercise) => {
                                const videoThumbnailUrl =
                                    getYouTubeThumbnailUrl(exercise.video_url);
                                const previewImageUrl =
                                    exercise.thumbnail_url ||
                                    exercise.image_url ||
                                    videoThumbnailUrl;
                                const directVideoUrl =
                                    getDirectVideoUrl(exercise.video_url);
                                const hasPlayableVideo =
                                    Boolean(getVideoEmbedUrl(exercise.video_url)) ||
                                    Boolean(directVideoUrl);

                                return (
                                    <article
                                        className={`bb-exercise-card ${exercise.is_completed ? "completed" : ""
                                            }`}
                                        key={exercise.id}
                                    >
                                        <div
                                            className={`bb-completion-icon ${exercise.is_completed ? "done" : ""
                                                }`}
                                        >
                                            {exercise.is_completed ? (
                                                <Check size={23} strokeWidth={2.5} />
                                            ) : (
                                                <Plus size={23} strokeWidth={2.2} />
                                            )}
                                        </div>

                                        <button
                                            type="button"
                                            className="bb-exercise-details"
                                            onClick={() => startExercise(exercise)}
                                            disabled={exercise.is_completed}
                                        >
                                            <h3>{exercise.title}</h3>
                                            <div className="bb-exercise-meta">
                                                <span>
                                                    <Clock3 size={15} aria-hidden="true" />
                                                    {getDuration(exercise)}
                                                </span>
                                                <span className="bb-meta-divider" aria-hidden="true" />
                                                <span>
                                                    <Flame size={15} aria-hidden="true" />
                                                    10 Cal
                                                </span>
                                            </div>
                                            {exercise.is_completed && (
                                                <span className="bb-completed-label">
                                                    <Check size={13} strokeWidth={3} aria-hidden="true" />
                                                    Completed
                                                </span>
                                            )}
                                        </button>

                                        <ExerciseThumbnail
                                            key={`${exercise.id}-${previewImageUrl}-${directVideoUrl}`}
                                            title={exercise.title}
                                            previewImageUrl={previewImageUrl}
                                            directVideoUrl={directVideoUrl}
                                            hasPlayableVideo={hasPlayableVideo}
                                            isCompleted={exercise.is_completed}
                                            onOpen={() => startExercise(exercise)}
                                        />
                                    </article>
                                );
                            })}
                        </div>
                    )}
                </section>

                <p className="bb-disclaimer">
                    Practice at your own pace. Stop if you feel discomfort
                    and consult a qualified healthcare professional if needed.
                </p>
            </main>
        </div>
    );
}

const styles = `
* {
    box-sizing: border-box;
}

.bb-page {
    min-height: 100vh;
    background: #fafbf9;
    color: #172b20;
    font-family: Inter, Arial, Helvetica, sans-serif;
}

.bb-main {
    width: 100%;
    max-width: 1050px;
    margin: 0 auto;
    padding: 28px 24px 48px;
}

.bb-streak-card {
    width: min(1256px, calc(100vw - 64px));
    padding: 24px 30px 22px;
    border-radius: 24px;
    background: linear-gradient(135deg, #ffffff, #f3f8f2);
    border: 1px solid #e1eadb;
    box-shadow: 0 10px 28px rgba(29, 52, 35, .055);
    margin: 0 0 32px 50%;
    transform: translateX(-50%);
}

.bb-streak-top {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 24px;
}

.bb-streak-heading {
    display: flex;
    min-width: 0;
    align-items: center;
    gap: 16px;
}

.bb-breath-icon {
    display: grid;
    place-items: center;
    width: 64px;
    height: 64px;
    flex: 0 0 auto;
    border-radius: 50%;
    background: #e8f4e6;
    color: #1d6840;
}

.bb-streak-copy {
    min-width: 0;
}

.bb-streak-eyebrow {
    color: #63836a;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 1.4px;
}

.bb-streak-copy h2 {
    margin: 5px 0 7px;
    color: #183d26;
    font-size: clamp(22px, 2.5vw, 28px);
}

.bb-streak-copy p {
    max-width: 540px;
    margin: 0;
    color: #5e7264;
    font-size: clamp(14px, 1.6vw, 16px);
    line-height: 1.5;
}

.bb-streak-metrics {
    display: flex;
    align-items: center;
    gap: 10px;
}

.bb-best {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    min-width: 126px;
    gap: 6px;
    padding: 12px 15px;
    border: 1px solid #e4ece2;
    border-radius: 16px;
    background: #f7faf6;
    color: #617267;
    font-size: 13px;
}

.bb-best:first-child {
    border-color: #dceadd;
    background: #eef6ee;
}

.bb-best:last-child {
    background: #fff;
}

.bb-best strong {
    display: flex;
    align-items: baseline;
    gap: 5px;
    font-size: 23px;
    color: var(--alakart-primary-green);
}

.bb-best small {
    color: #617267;
    font-size: 12px;
    font-weight: 600;
}

.bb-week-section {
    margin-top: 20px;
    padding: 16px 18px 14px;
    border: 1px solid #e7eee6;
    border-radius: 18px;
    background: #f8faf7;
}

.bb-week-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 12px;
}

.bb-week-heading h3 {
    margin: 0;
    color: #294b35;
    font-size: 14px;
    font-weight: 750;
}

.bb-week-heading > span {
    padding: 5px 10px;
    border-radius: 999px;
    background: #edf4eb;
    color: #42634a;
    font-size: 12px;
    font-weight: 650;
}

.bb-week {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    gap: 10px;
}

.bb-week-day {
    display: grid;
    justify-items: center;
    gap: 6px;
    min-width: 0;
    color: #526457;
    justify-self: center;
}

.bb-week-label {
    color: #708174;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: .2px;
}

.bb-week-marker {
    display: grid;
    width: 44px;
    height: 44px;
    max-width: 100%;
    place-items: center;
    border: 1px solid #e3ebe2;
    border-radius: 50%;
    background: #f4f8ef;
    color: #526457;
    font-size: 13px;
    font-weight: 750;
}

.bb-week-day.completed .bb-week-marker {
    border-color: #1d6840;
    background: #1d6840;
    color: white;
}

.bb-week-day.today .bb-week-label {
    color: #155632;
}

.bb-week-day.today:not(.completed) .bb-week-marker {
    border: 2px solid #1d6840;
    background: #fff;
    color: #155632;
}

.bb-library {
    width: min(1256px, calc(100vw - 64px));
    margin-left: 50%;
    transform: translateX(-50%);
}

.bb-library-heading {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 18px;
    margin-bottom: 20px;
}

.bb-library-heading h2 {
    margin: 0;
    color: #183d26;
    font-size: clamp(24px, 2.7vw, 30px);
    letter-spacing: -.5px;
}

.bb-library-heading p {
    margin: 5px 0 0;
    color: #708174;
    font-size: 14px;
}

.bb-library-heading > span {
    flex: 0 0 auto;
    padding: 7px 12px;
    border: 1px solid #dce8dd;
    border-radius: 999px;
    background: #edf5ee;
    color: #285d3b;
    font-size: 12px;
    font-weight: 700;
}

.bb-library-toolbar {
    display: grid;
    grid-template-columns: minmax(320px, .9fr) minmax(280px, 1.1fr);
    gap: 14px;
    margin-bottom: 18px;
}

.bb-tabs {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 4px;
    padding: 4px;
    border: 1px solid #dce6dc;
    border-radius: 15px;
    background: #eaf1e9;
}

.bb-tab {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 9px;
    min-width: 0;
    min-height: 46px;
    border: 1px solid transparent;
    border-radius: 11px;
    background: transparent;
    color: #53665a;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    transition: background .2s, color .2s, box-shadow .2s;
}

.bb-tab.active {
    border-color: #174b2d;
    background: #174b2d;
    box-shadow: 0 3px 8px rgba(23, 75, 45, .2);
    color: #fff;
}

.bb-tab:not(.active):hover {
    background: rgba(255, 255, 255, .72);
    color: #245c39;
}

.bb-search-field {
    display: flex;
    min-width: 0;
    align-items: center;
    gap: 11px;
    padding: 0 15px;
    border: 1px solid #d9e4da;
    border-radius: 14px;
    background: white;
    color: #718075;
    transition: border-color .2s, box-shadow .2s;
}

.bb-search-field:focus-within {
    border-color: #83aa8a;
    box-shadow: 0 0 0 3px rgba(66, 122, 76, .1);
}

.bb-search-field > svg {
    flex: 0 0 auto;
}

.bb-search {
    width: 100%;
    min-width: 0;
    height: 48px;
    padding: 0;
    border: 0;
    outline: 0;
    background: transparent;
    color: #203a2a;
    font-size: 14px;
}

.bb-search:focus {
    outline: 0;
}

.bb-exercise-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
}

.bb-exercise-card {
    display: grid;
    grid-template-columns: 54px minmax(0, 1fr) 156px;
    align-items: center;
    gap: 16px;
    padding: 15px 17px;
    min-height: 120px;
    border: 1px solid #dfe8df;
    border-radius: 20px;
    background: #fff;
    box-shadow: 0 4px 14px rgba(31, 57, 39, .035);
    transition: border-color .2s, box-shadow .2s, transform .2s;
}

.bb-exercise-card:hover {
    transform: translateY(-1px);
    border-color: #c7ddca;
    box-shadow: 0 8px 20px rgba(31, 57, 39, .07);
}

.bb-exercise-card.completed {
    border-color: #d4e4d7;
    background: linear-gradient(110deg, #ffffff 40%, #f5faf6);
}

.bb-completion-icon {
    display: grid;
    width: 48px;
    height: 48px;
    place-items: center;
    border-radius: 50%;
    background: #f0f5ef;
    color: #52705a;
}

.bb-completion-icon.done {
    background: #deeee0;
    color: #1d6840;
}

.bb-exercise-details {
    min-width: 0;
    text-align: left;
    border: 0;
    background: transparent;
    padding: 0;
    color: inherit;
    cursor: pointer;
}

.bb-exercise-details:disabled {
    cursor: default;
}

.bb-exercise-details h3 {
    margin: 0 0 9px;
    color: #1c3826;
    font-size: clamp(18px, 2vw, 22px);
    font-weight: 700;
    line-height: 1.3;
    overflow-wrap: anywhere;
}

.bb-exercise-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 9px;
    color: #58625d;
    font-size: 13px;
    font-weight: 600;
}

.bb-exercise-meta > span {
    display: inline-flex;
    align-items: center;
    gap: 5px;
}

.bb-meta-divider {
    width: 1px;
    height: 14px;
    background: #d7e0d7;
}

.bb-exercise-meta svg {
    color: #6f8874;
}

.bb-completed-label {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    margin-top: 10px;
    padding: 5px 9px;
    border-radius: 999px;
    background: #e3f0e5;
    color: #1c5b35;
    font-size: 11px;
    font-weight: 750;
}

.bb-video-thumb {
    position: relative;
    display: block;
    width: 100%;
    height: auto;
    aspect-ratio: 16 / 9;
    padding: 0;
    overflow: hidden;
    border: 0;
    border-radius: 14px;
    background: #dceadd;
    cursor: pointer;
}

.bb-video-thumb:disabled {
    cursor: default;
}

.bb-video-thumb img,
.bb-video-thumb video {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
}

.bb-thumb-message {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    padding: 10px;
    background: linear-gradient(135deg, #e4efe5, #c3dbc7);
    color: #356a46;
    font-size: 12px;
    font-weight: 700;
    text-align: center;
}

.bb-play {
    position: absolute;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    background: rgba(255, 255, 255, .94);
    color: #1d6840;
    box-shadow: 0 2px 8px rgba(0, 0, 0, .15);
}

.bb-state, .bb-empty {
    padding: 34px 18px;
    text-align: center;
    border: 1px solid #e6ebe5;
    border-radius: 18px;
    background: white;
    color: #657369;
}

.bb-empty > span {
    font-size: 36px;
}

.bb-empty h3 {
    color: #1e3c29;
}

.bb-spinner {
    width: 32px;
    height: 32px;
    border: 3px solid #dce9df;
    border-top-color: var(--alakart-primary-green);
    border-radius: 50%;
    margin: 0 auto;
    animation: bb-spin .8s linear infinite;
}

.bb-retry {
    border: 0;
    border-radius: 10px;
    padding: 10px 16px;
    background: var(--alakart-primary-green);
    color: white;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
}

.bb-disclaimer {
    max-width: 780px;
    margin: 32px auto 0;
    color: #8a958d;
    font-size: 12px;
    line-height: 1.65;
    text-align: center;
}

/* Full-screen practice session */

.bb-session-page {
    min-height: 100vh;
    background:
        radial-gradient(ellipse at 50% 30%, #12315a 0, transparent 42%),
        linear-gradient(160deg, #061329, #0a203c);
    color: white;
    padding: 28px clamp(16px, 4vw, 48px) 40px;
    font-family: Inter, Arial, Helvetica, sans-serif;
}

.bb-session-header {
    display: grid;
    grid-template-columns: 58px minmax(0, 1fr) 58px;
    align-items: center;
    gap: 12px;
    width: 100%;
    max-width: 900px;
    margin: 0 auto;
    padding: 12px 16px;
    border: 1px solid #ffffff1a;
    border-radius: 20px;
    background: #ffffff08;
    backdrop-filter: blur(12px);
}

.bb-round-button {
    display: grid;
    place-items: center;
    width: 52px;
    height: 52px;
    border: 1px solid #ffffff27;
    border-radius: 50%;
    background: #ffffff10;
    color: white;
    font-size: 30px;
    cursor: pointer;
    transition: background .2s ease, border-color .2s ease, transform .2s ease;
}

.bb-round-button:hover {
    transform: translateY(-1px);
    border-color: #ffffff55;
    background: #ffffff1b;
}

.bb-session-title {
    text-align: center;
    min-width: 0;
}

.bb-session-title h1 {
    margin: 0;
    font-size: clamp(22px, 3.6vw, 34px);
    overflow-wrap: anywhere;
}

.bb-session-title p {
    margin: 6px 0 0;
    color: #aab8ce;
    font-size: 14px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.bb-instructions-panel {
    max-width: 650px;
    margin: 18px auto 0;
    padding: 16px 18px;
    border: 1px solid #ffffff20;
    border-radius: 16px;
    background: #ffffff0c;
    color: #dbe6f6;
    line-height: 1.6;
}

.bb-instructions-panel ol {
    padding-left: 20px;
}

.bb-timer {
    margin-top: 22px;
    text-align: center;
    font-size: clamp(58px, 11vw, 100px);
    line-height: 1.15;
    font-weight: 800;
    letter-spacing: -3px;
    font-variant-numeric: tabular-nums;
}

.bb-round-indicator {
    width: fit-content;
    max-width: 100%;
    margin: 12px auto 24px;
    padding: 10px 20px;
    border: 1px solid #9dbbe43b;
    border-radius: 40px;
    background: #ffffff0d;
    color: #dce8f8;
    text-align: center;
    font-size: 15px;
    font-weight: 700;
}

.bb-session-video {
    position: relative;
    width: 100%;
    max-width: 700px;
    aspect-ratio: 16 / 9;
    margin: 0 auto;
    overflow: hidden;
    border: 1px solid #ffffff2b;
    border-radius: 22px;
    background: black;
    box-shadow: 0 24px 60px #00000035;
}

.bb-session-video iframe,
.bb-session-video video {
    width: 100%;
    height: 100%;
    border: 0;
}

.bb-session-media-loading {
    position: absolute;
    z-index: 1;
    inset: 0;
    display: grid;
    place-items: center;
    background: #07182acc;
    color: #fff;
    font-size: 15px;
    font-weight: 700;
}

.bb-session-media-notice {
    max-width: 700px;
    margin: 12px auto 0;
    color: #f3d9a1;
    font-size: 13px;
    line-height: 1.5;
    text-align: center;
}

.bb-session-image {
    display: block;
    width: 100%;
    max-width: 700px;
    max-height: 340px;
    aspect-ratio: 16 / 9;
    object-fit: cover;
    margin: 0 auto;
    border-radius: 30px;
}

.bb-session-video-placeholder {
    max-width: 700px;
    min-height: 230px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    padding: 20px;
    border: 1px solid #ffffff20;
    border-radius: 25px;
    background: #ffffff0b;
}

.bb-session-video-placeholder span {
    font-size: 40px;
}

.bb-session-video-placeholder strong {
    margin-top: 10px;
    font-size: 22px;
}

.bb-session-video-placeholder p {
    color: #aab8ce;
    font-size: 14px;
}

.bb-session-message {
    max-width: 650px;
    margin: 16px auto 0;
    padding: 11px 14px;
    border-radius: 12px;
    background: #502b30;
    color: #ffe1e1;
    text-align: center;
    overflow-wrap: anywhere;
    font-size: 14px;
}

.bb-session-message.success {
    background: #163e2c;
    color: #c8ffda;
}

.bb-breathing-area {
    display: grid;
    grid-template-columns: 1fr 112px 1fr;
    align-items: center;
    gap: 16px;
    max-width: 700px;
    margin: 34px auto 32px;
}

.bb-breath-label {
    display: flex;
    flex-direction: column;
    gap: 5px;
    font-size: 18px;
    font-weight: 800;
}

.bb-breath-label span {
    font-size: 15px;
}

.bb-breath-label.inhale {
    color: #4ee59a;
    text-align: left;
}

.bb-breath-label.exhale {
    color: #72b1ff;
    text-align: right;
}

.bb-breath-orb {
    display: grid;
    place-items: center;
    width: 100px;
    height: 100px;
    margin: 0 auto;
    border-radius: 50%;
    background: radial-gradient(circle, #376be8, #173777);
    box-shadow: 0 0 0 12px #4276e326, 0 0 40px #3975ed4d;
    color: white;
    font-size: 38px;
}

.bb-breath-orb.breathing {
    animation: bb-breathe 10s ease-in-out infinite;
}

.bb-session-actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 18px;
    max-width: 650px;
    margin: 0 auto;
}

.bb-start-button, .bb-finish-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    min-height: 62px;
    border-radius: 45px;
    padding: 12px 18px;
    color: white;
    font-size: 20px;
    font-weight: 800;
    cursor: pointer;
    transition: background .2s ease, border-color .2s ease, transform .2s ease;
}

.bb-start-button:focus-visible, .bb-finish-button:focus-visible, .bb-round-button:focus-visible {
    outline: 3px solid #9fc2ff;
    outline-offset: 3px;
}

.bb-start-button:hover:not(:disabled), .bb-finish-button:hover:not(:disabled) {
    transform: translateY(-2px);
}

.bb-start-button {
    background: var(--alakart-primary-green);
    border: 1px solid var(--alakart-primary-green);
}

.bb-start-button:hover:not(:disabled) {
    background: var(--alakart-primary-green-hover);
    border-color: var(--alakart-primary-green-hover);
}

.bb-finish-button {
    background: #ffffff0d;
    border: 1px solid #ffffff3d;
}

.bb-finish-button:hover:not(:disabled) {
    border-color: #ffffff75;
    background: #ffffff18;
}

.bb-start-button:disabled, .bb-finish-button:disabled {
    opacity: .6;
    cursor: not-allowed;
}

.bb-saving {
    color: #b8c9e2;
    text-align: center;
    font-size: 14px;
}

@keyframes bb-spin {
    to { transform: rotate(360deg); }
}

@keyframes bb-breathe {
    0%, 100% { transform: scale(.85); }
    40%, 60% { transform: scale(1.08); }
}

@media (min-width: 1400px) {
    .bb-main {
        max-width: 1080px;
    }
}

@media (min-width: 651px) and (max-width: 1000px) {
    .bb-main {
        padding: 26px 22px 44px;
    }

    .bb-streak-card {
        width: calc(100vw - 48px);
        padding: 22px 24px 20px;
        margin-bottom: 28px;
    }

    .bb-library {
        width: calc(100vw - 48px);
    }

    .bb-streak-top {
        grid-template-columns: minmax(0, 1fr);
        gap: 18px;
    }

    .bb-streak-metrics {
        margin-left: 80px;
    }

    .bb-week-marker {
        width: 42px;
        height: 42px;
    }

    .bb-exercise-card {
        grid-template-columns: 48px minmax(0, 1fr) 140px;
        gap: 13px;
    }

    .bb-library-toolbar {
        grid-template-columns: minmax(0, .95fr) minmax(0, 1.05fr);
    }

    .bb-completion-icon {
        width: 44px;
        height: 44px;
    }

    .bb-week {
        gap: 8px;
    }

    .bb-session-page {
        padding: 22px 24px 36px;
    }

    .bb-session-video,
    .bb-session-image {
        max-width: 660px;
    }
}

@media (max-width: 650px) {
    .bb-main {
        padding: 20px 14px 34px;
    }

    .bb-streak-card {
        width: calc(100vw - 32px);
        padding: 19px 17px;
        border-radius: 24px;
        margin-bottom: 24px;
    }

    .bb-library {
        width: calc(100vw - 32px);
    }

    .bb-streak-top {
        grid-template-columns: minmax(0, 1fr);
        gap: 16px;
    }

    .bb-streak-heading {
        gap: 12px;
    }

    .bb-breath-icon {
        width: 58px;
        height: 58px;
    }

    .bb-streak-metrics {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px;
        margin-left: 0;
    }

    .bb-best {
        min-width: 0;
        font-size: 11px;
        padding: 10px 12px;
    }

    .bb-best strong {
        gap: 3px;
        font-size: 19px;
    }

    .bb-best small {
        font-size: 10px;
    }

    .bb-streak-copy h2 {
        margin-top: 5px;
        font-size: 22px;
    }

    .bb-streak-copy p {
        font-size: 14px;
    }

    .bb-week-section {
        margin-top: 16px;
        padding: 14px 7px 12px;
    }

    .bb-week {
        gap: 4px;
    }

    .bb-week-day {
        gap: 6px;
    }

    .bb-week-label {
        font-size: 10px;
    }

    .bb-week-marker {
        width: 36px;
        height: 36px;
        border-radius: 50%;
        font-size: 11px;
    }

    .bb-library-heading {
        align-items: flex-start;
        gap: 10px;
        margin-bottom: 14px;
    }

    .bb-library-heading h2 {
        font-size: 23px;
    }

    .bb-library-heading p {
        margin-top: 4px;
        font-size: 12px;
    }

    .bb-library-heading > span {
        padding: 6px 9px;
        font-size: 11px;
    }

    .bb-library-toolbar {
        grid-template-columns: minmax(0, 1fr);
        gap: 10px;
        margin-bottom: 14px;
    }

    .bb-tabs {
        gap: 3px;
    }

    .bb-tab {
        min-height: 44px;
        gap: 6px;
        font-size: 13px;
    }

    .bb-search-field {
        min-height: 44px;
    }

    .bb-search {
        height: 42px;
        font-size: 13px;
    }

    .bb-exercise-list {
        gap: 11px;
    }

    .bb-exercise-card {
        grid-template-columns: 42px minmax(0, 1fr) 88px;
        gap: 10px;
        min-height: 104px;
        padding: 12px 11px;
        border-radius: 17px;
    }

    .bb-completion-icon {
        width: 40px;
        height: 40px;
    }

    .bb-exercise-details h3 {
        font-size: 17px;
        margin-bottom: 7px;
    }

    .bb-exercise-meta {
        gap: 4px;
        font-size: 11px;
    }

    .bb-completed-label {
        margin-top: 7px;
        padding: 4px 7px;
        font-size: 10px;
    }

    .bb-video-thumb {
        border-radius: 14px;
    }

    .bb-play {
        width: 31px;
        height: 31px;
        font-size: 15px;
    }

    .bb-session-page {
        padding: 20px 14px 30px;
    }

    .bb-session-header {
        grid-template-columns: 40px minmax(0, 1fr) 40px;
        gap: 6px;
        padding: 9px;
        border-radius: 16px;
    }

    .bb-round-button {
        width: 40px;
        height: 40px;
        font-size: 24px;
    }

    .bb-session-title h1 {
        font-size: 22px;
    }

    .bb-session-title p {
        font-size: 12px;
    }

    .bb-timer {
        margin-top: 34px;
    }

    .bb-round-indicator {
        margin: 18px auto 22px;
        padding: 9px 14px;
        font-size: 13px;
    }

    .bb-session-video, .bb-session-image {
        border-radius: 18px;
    }

    .bb-session-actions {
        gap: 10px;
    }

    .bb-start-button, .bb-finish-button {
        min-height: 54px;
        padding: 10px 8px;
        font-size: 15px;
    }

    .bb-instructions-panel {
        margin-top: 16px;
        padding: 14px 16px;
        font-size: 14px;
    }

    .bb-breathing-area {
        grid-template-columns: 1fr 68px 1fr;
        gap: 6px;
        margin: 30px auto 28px;
    }

    .bb-breath-orb {
        width: 64px;
        height: 64px;
        font-size: 28px;
        box-shadow: 0 0 0 7px #4276e326, 0 0 24px #3975ed4d;
    }

    .bb-breath-label {
        font-size: 13px;
    }

    .bb-breath-label span {
        font-size: 12px;
    }

    .bb-session-actions {
        gap: 10px;
    }

    .bb-start-button, .bb-finish-button {
        min-height: 52px;
        padding: 10px 8px;
        font-size: 14px;
    }
}

@media (max-width: 380px) {
    .bb-exercise-card {
        grid-template-columns: 36px minmax(0, 1fr) 66px;
        gap: 6px;
        padding: 10px 8px;
        min-height: 96px;
    }

    .bb-completion-icon {
        width: 34px;
        height: 34px;
    }

    .bb-exercise-details h3 {
        font-size: 15px;
    }

    .bb-exercise-meta {
        font-size: 10px;
    }

    .bb-video-thumb {
        border-radius: 10px;
    }
}
`;


