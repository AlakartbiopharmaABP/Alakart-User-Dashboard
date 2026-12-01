import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import Navbar from "../components/Navbar";

import {
    getBreathingExercises,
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


function getVideoEmbedUrl(url: string | null) {
    if (!url) return "";

    try {
        const parsed = new URL(url);
        let videoId = "";

        if (
            parsed.hostname === "youtu.be" ||
            parsed.hostname.endsWith(".youtu.be")
        ) {
            videoId = parsed.pathname.split("/").filter(Boolean)[0] || "";
        } else if (
            parsed.hostname.includes("youtube.com") ||
            parsed.hostname === "youtube-nocookie.com"
        ) {
            videoId =
                parsed.searchParams.get("v") ||
                parsed.pathname.split("/").filter(Boolean).pop() ||
                "";
        }

        if (videoId) {
            return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1&playsinline=1`;
        }

        return "";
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


export default function BreatheBetter() {
    const [exercises, setExercises] = useState<BreathingExercise[]>([]);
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
    const [showInstructions, setShowInstructions] = useState(false);
    const [finishClickCount, setFinishClickCount] = useState(0);

    const [search, setSearch] = useState("");

    const loadExercises = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const data = await getBreathingExercises();
            setExercises(data ?? []);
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
            sessionStarted &&
            secondsLeft === 0 &&
            !sessionSaving &&
            !selectedExercise.is_completed
        ) {
            void completeSession();
        }
        // completeSession uses the currently selected exercise.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
        secondsLeft,
        selectedExercise,
        sessionStarted,
        sessionSaving,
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

    function startExercise(exercise: BreathingExercise) {
        if (exercise.is_completed) return;

        setSelectedExercise(exercise);
        setSecondsLeft(
            Math.max(1, exercise.default_duration_seconds || 120)
        );
        setSessionStarted(false);
        setSessionMessage("");
        setShowInstructions(false);
    }

    function closeSession() {
        setSelectedExercise(null);
        setSessionStarted(false);
        setSessionSaving(false);
        setSessionMessage("");
        setShowInstructions(false);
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

            await markExerciseCompleted({
                exerciseId: selectedExercise.id,
                startedAt: new Date(
                    Date.now() - duration * 1000
                ).toISOString(),
                durationSeconds: duration,
            });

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
                            : "Round 1 · Ready to begin"}
                </div>

                {videoUrl ? (
                    <div className="bb-session-video">

                        <iframe
                            key={`${selectedExercise.id}-${sessionStarted}-${secondsLeft === 0}`}
                            src={
                                videoUrl
                                    ? `${videoUrl}&autoplay=${sessionStarted && secondsLeft > 0 ? "1" : "0"}&mute=1&controls=1`
                                    : undefined
                            }
                            title={`${selectedExercise.title} video`}
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                        />


                    </div>
                ) : selectedExercise.thumbnail_url ||
                    selectedExercise.image_url ? (
                    <img
                        className="bb-session-image"
                        src={
                            selectedExercise.thumbnail_url ||
                            selectedExercise.image_url ||
                            ""
                        }
                        alt={selectedExercise.title}
                    />
                ) : (
                    <div className="bb-session-video-placeholder">
                        <span>🍃</span>
                        <strong>{selectedExercise.title}</strong>
                        <p>Take a moment to focus on your breathing.</p>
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
                                disabled={sessionSaving || Boolean(sessionMessage)}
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
                                        setSessionStarted(true);
                                     
                                    }
                                }}
                            >
                                {sessionStarted ? "⏸ Stop" : "▶ Start"}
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
                {/* Streak card */}
                <section className="bb-streak-card">
                    <div className="bb-streak-top">
                        <div className="bb-flame">♨️</div>

                        <div className="bb-best">
                            <span>Best</span>
                            <strong>1 day</strong>
                        </div>
                    </div>

                    <h2>
                        {completedCount > 0
                            ? `${completedCount} Practice${completedCount === 1 ? "" : "s"
                            } Completed! 🎉`
                            : "1 Day Streak! 🎉"}
                    </h2>

                    <p>
                        Keep your Pranayama practice going and build a
                        healthier you.
                    </p>

                    <div className="bb-week">
                        {["S", "M", "T", "W", "T", "F", "S"].map(
                            (day, index) => (
                                <div
                                    key={`${day}-${index}`}
                                    className={`bb-week-day ${index === new Date().getDay()
                                        ? "today"
                                        : ""
                                        }`}
                                >
                                    {day}
                                </div>
                            )
                        )}
                    </div>
                </section>

                {/* Practice library */}
                <section className="bb-library">
                    <div className="bb-library-heading">
                        <h2>Practice Library</h2>
                        <span>{filteredExercises.length} practices</span>
                    </div>

                    <div className="bb-tabs">
                        <button
                            type="button"
                            className={`bb-tab ${category === "yoga" ? "active" : ""
                                }`}
                            onClick={() => setCategory("yoga")}
                        >
                            <span>🧘</span> Yoga
                        </button>

                        <button
                            type="button"
                            className={`bb-tab ${category === "meditation" ? "active" : ""
                                }`}
                            onClick={() => setCategory("meditation")}
                        >
                            <span>🧘‍♀️</span> Meditation
                        </button>
                    </div>

                    <input
                        className="bb-search"
                        type="search"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Search yoga or meditation..."
                        aria-label="Search exercises"
                    />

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
                            {filteredExercises.map((exercise) => (
                                <article
                                    className={`bb-exercise-card ${exercise.is_completed ? "completed" : ""
                                        }`}
                                    key={exercise.id}
                                >
                                    <div
                                        className={`bb-completion-icon ${exercise.is_completed ? "done" : ""
                                            }`}
                                    >
                                        {exercise.is_completed ? "✓" : "＋"}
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
                                                ◷ {getDuration(exercise)}
                                            </span>
                                            <span className="bb-meta-dot">·</span>
                                            <span>🔥 10 Cal</span>
                                        </div>
                                        {exercise.is_completed && (
                                            <span className="bb-completed-label">
                                                ✓ Completed
                                            </span>
                                        )}
                                    </button>

                                    <button
                                        type="button"
                                        className="bb-video-thumb"
                                        onClick={() => startExercise(exercise)}
                                        disabled={exercise.is_completed}
                                        aria-label={`Open ${exercise.title}`}
                                    >
                                        {exercise.thumbnail_url ||
                                            exercise.image_url ? (
                                            <img
                                                src={
                                                    exercise.thumbnail_url ||
                                                    exercise.image_url ||
                                                    ""
                                                }
                                                alt={exercise.title}
                                            />
                                        ) : (
                                            <div className="bb-thumb-placeholder">
                                                🧘
                                            </div>
                                        )}
                                        <span className="bb-play">▶</span>
                                        {exercise.is_completed && (
                                            <span className="bb-thumb-done">
                                                ✓
                                            </span>
                                        )}
                                    </button>
                                </article>
                            ))}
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
    padding: 26px 30px 24px;
    border-radius: 30px;
    background: linear-gradient(135deg, #eff8e8, #dff1d8);
    border: 1px solid #e1eadb;
    box-shadow: 0 5px 14px #172b2017;
    margin-bottom: 32px;
}

.bb-streak-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.bb-flame {
    display: grid;
    place-items: center;
    width: 72px;
    height: 72px;
    border-radius: 50%;
    background: #fff0dd;
    font-size: 30px;
}

.bb-best {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 4px;
    color: #617267;
    font-size: 15px;
}

.bb-best strong {
    font-size: 25px;
    color: var(--alakart-primary-green);
}

.bb-streak-card h2 {
    margin: 20px 0 9px;
    color: var(--alakart-primary-green);
    font-size: clamp(22px, 2.7vw, 29px);
}

.bb-streak-card > p {
    max-width: 650px;
    margin: 0;
    color: #405b48;
    font-size: clamp(15px, 1.8vw, 18px);
    line-height: 1.5;
}

.bb-week {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 10px;
    margin-top: 20px;
}

.bb-week-day {
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    max-width: 100%;
    border-radius: 50%;
    background: #f4f8ef;
    color: #526457;
    font-weight: 750;
    justify-self: center;
}

.bb-week-day.today {
    background: var(--alakart-primary-green);
    color: white;
}

.bb-library-heading {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    margin-bottom: 18px;
}

.bb-library-heading h2 {
    margin: 0;
    font-size: clamp(23px, 2.7vw, 30px);
    color: #111c2d;
}

.bb-library-heading > span {
    color: #78857c;
    font-size: 13px;
}

.bb-tabs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    margin-bottom: 18px;
}

.bb-tab {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 8px;
    min-height: 58px;
    border: 1px solid #e3e7e2;
    border-radius: 40px;
    background: white;
    color: #5c665f;
    font-size: 18px;
    font-weight: 750;
    cursor: pointer;
    transition: background .2s, color .2s;
}

.bb-tab.active {
    background: var(--alakart-primary-green);
    color: white;
    border-color: var(--alakart-primary-green);
}

.bb-search {
    display: block;
    width: 100%;
    height: 42px;
    margin-bottom: 16px;
    padding: 0 13px;
    border: 1px solid #e0e6df;
    border-radius: 12px;
    background: white;
    color: #203a2a;
    font-size: 14px;
}

.bb-search:focus {
    outline: 2px solid #b6d8bd;
    border-color: var(--alakart-primary-green);
}

.bb-exercise-list {
    display: flex;
    flex-direction: column;
    gap: 16px;
}

.bb-exercise-card {
    display: grid;
    grid-template-columns: 70px minmax(0, 1fr) 140px;
    align-items: center;
    gap: 16px;
    padding: 18px 20px;
    min-height: 148px;
    background: white;
    border: 1px solid #e8eae7;
    border-radius: 25px;
    box-shadow: 0 2px 5px #00000008;
}

.bb-exercise-card.completed {
    background: #fbfdfb;
}

.bb-completion-icon {
    width: 64px;
    height: 64px;
    display: grid;
    place-items: center;
    border-radius: 50%;
    background: #e1eaf1;
    color: #24633a;
    font-size: 32px;
    box-shadow: 0 2px 5px #0000000b;
}

.bb-completion-icon.done {
    font-weight: 800;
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
    margin: 0 0 8px;
    color: #1c3826;
    font-size: clamp(18px, 2.1vw, 24px);
    line-height: 1.3;
    overflow-wrap: anywhere;
}

.bb-exercise-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    color: #58625d;
    font-size: 14px;
    font-weight: 650;
}

.bb-meta-dot {
    color: #a5aca6;
}

.bb-completed-label {
    display: inline-block;
    margin-top: 9px;
    color: var(--alakart-primary-green);
    font-size: 12px;
    font-weight: 800;
}

.bb-video-thumb {
    position: relative;
    display: block;
    width: 100%;
    height: auto;
    aspect-ratio: 4 / 3;
    padding: 0;
    overflow: hidden;
    border: 0;
    border-radius: 18px;
    background: #dce8df;
    cursor: pointer;
}

.bb-video-thumb:disabled {
    cursor: default;
}

.bb-video-thumb img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
}

.bb-thumb-placeholder {
    display: grid;
    place-items: center;
    height: 100%;
    font-size: 36px;
    background: linear-gradient(135deg, #e2efdf, #c8dfc9);
}

.bb-play {
    position: absolute;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    display: grid;
    place-items: center;
    width: 38px;
    height: 38px;
    border-radius: 50%;
    color: white;
    background: #10251db8;
    padding-left: 3px;
    font-size: 18px;
}

.bb-thumb-done {
    position: absolute;
    right: 8px;
    top: 8px;
    width: 25px;
    height: 25px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: var(--alakart-primary-green);
    color: white;
    font-weight: 800;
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
    background: linear-gradient(160deg, #061329, #0a203c);
    color: white;
    padding: 22px 28px 34px;
    font-family: Inter, Arial, Helvetica, sans-serif;
}

.bb-session-header {
    display: grid;
    grid-template-columns: 58px minmax(0, 1fr) 58px;
    align-items: center;
    gap: 12px;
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
    margin-top: 34px;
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
    margin: 22px auto 28px;
    padding: 11px 23px;
    border: 1px solid #ffffff2b;
    border-radius: 40px;
    background: #ffffff12;
    color: #e4eaf4;
    text-align: center;
    font-size: 15px;
    font-weight: 700;
}

.bb-session-video {
    width: 100%;
    max-width: 700px;
    aspect-ratio: 16 / 9;
    margin: 0 auto;
    overflow: hidden;
    border: 2px solid #ffffff18;
    border-radius: 25px;
    background: black;
}

.bb-session-video iframe {
    width: 100%;
    height: 100%;
    border: 0;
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
    max-width: 700px;
    margin: 0 auto;
}

.bb-start-button, .bb-finish-button {
    min-height: 62px;
    border-radius: 45px;
    padding: 12px 18px;
    color: white;
    font-size: 20px;
    font-weight: 800;
    cursor: pointer;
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
        padding: 24px 26px 22px;
        margin-bottom: 28px;
    }

    .bb-exercise-card {
        grid-template-columns: 64px minmax(0, 1fr) 124px;
        gap: 14px;
        padding: 16px 18px;
        min-height: 138px;
    }

    .bb-completion-icon {
        width: 58px;
        height: 58px;
        font-size: 29px;
    }

    .bb-week {
        gap: 8px;
    }

    .bb-week-day {
        width: 44px;
        height: 44px;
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
        padding: 19px 17px;
        border-radius: 24px;
        margin-bottom: 24px;
    }

    .bb-flame {
        width: 58px;
        height: 58px;
        font-size: 26px;
    }

    .bb-best strong {
        font-size: 21px;
    }

    .bb-streak-card h2 {
        margin-top: 18px;
        font-size: 22px;
    }

    .bb-streak-card > p {
        font-size: 14px;
    }

    .bb-week {
        gap: 4px;
        margin-top: 17px;
    }

    .bb-week-day {
        width: 36px;
        height: 36px;
        font-size: 12px;
    }

    .bb-library-heading {
        margin-bottom: 14px;
    }

    .bb-library-heading h2 {
        font-size: 23px;
    }

    .bb-tabs {
        gap: 8px;
        margin-bottom: 16px;
    }

    .bb-tab {
        min-height: 50px;
        gap: 5px;
        font-size: 15px;
    }

    .bb-search {
        height: 40px;
        margin-bottom: 14px;
        font-size: 13px;
    }

    .bb-exercise-list {
        gap: 11px;
    }

    .bb-exercise-card {
        grid-template-columns: 48px minmax(0, 1fr) 96px;
        gap: 10px;
        min-height: 120px;
        padding: 14px 11px;
        border-radius: 21px;
    }

    .bb-completion-icon {
        width: 46px;
        height: 46px;
        font-size: 26px;
    }

    .bb-exercise-details h3 {
        font-size: 17px;
        margin-bottom: 7px;
    }

    .bb-exercise-meta {
        gap: 4px;
        font-size: 11px;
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
        grid-template-columns: 40px minmax(0, 1fr) 72px;
        gap: 7px;
        padding: 11px 8px;
        min-height: 108px;
    }

    .bb-completion-icon {
        width: 38px;
        height: 38px;
        font-size: 22px;
    }

    .bb-exercise-details h3 {
        font-size: 15px;
    }

    .bb-exercise-meta {
        font-size: 10px;
    }
}
`;


