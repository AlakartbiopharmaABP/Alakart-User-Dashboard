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

    // Main Breathe Better library page.
    return (
        <div className="bb-page">
            <style>{styles}</style>

            <Navbar
                isLoggedIn={isLoggedIn}
                unreadCount={0}
                onLogin={() => window.location.assign("/")}
                onLogout={() => void handleLogout()}
            />

            <main className="bb-main">
                <section className="bb-heading">
                    <div>
                        <h1>Breathe Better</h1>
                        <p>Breathe deep. Stay calm. Live better. 🍃</p>
                    </div>
                </section>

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
    max-width: 1100px;
    margin: 0 auto;
    padding: 32px 28px 60px;
}

.bb-heading {
    margin: 10px 0 38px;
    text-align: center;
}

.bb-heading h1 {
    margin: 0;
    font-size: clamp(30px, 4vw, 44px);
    line-height: 1.2;
    font-weight: 850;
    color: #193c27;
}

.bb-heading p {
    margin: 12px 0 0;
    color: #68776d;
    font-size: clamp(15px, 2vw, 20px);
}

.bb-streak-card {
    padding: 32px 36px 30px;
    border-radius: 36px;
    background: linear-gradient(135deg, #eff8e8, #dff1d8);
    border: 1px solid #e1eadb;
    box-shadow: 0 5px 14px #172b2017;
    margin-bottom: 42px;
}

.bb-streak-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.bb-flame {
    display: grid;
    place-items: center;
    width: 88px;
    height: 88px;
    border-radius: 50%;
    background: #fff0dd;
    font-size: 36px;
}

.bb-best {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 5px;
    color: #617267;
    font-size: 17px;
}

.bb-best strong {
    font-size: 29px;
    color: var(--alakart-primary-green);
}

.bb-streak-card h2 {
    margin: 25px 0 12px;
    color: var(--alakart-primary-green);
    font-size: clamp(24px, 3vw, 32px);
}

.bb-streak-card > p {
    max-width: 650px;
    margin: 0;
    color: #405b48;
    font-size: clamp(16px, 2vw, 20px);
    line-height: 1.55;
}

.bb-week {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 12px;
    margin-top: 26px;
}

.bb-week-day {
    display: grid;
    place-items: center;
    width: 54px;
    height: 54px;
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
    margin-bottom: 24px;
}

.bb-library-heading h2 {
    margin: 0;
    font-size: clamp(25px, 3vw, 34px);
    color: #111c2d;
}

.bb-library-heading > span {
    color: #78857c;
    font-size: 14px;
}

.bb-tabs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
    margin-bottom: 24px;
}

.bb-tab {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 10px;
    min-height: 66px;
    border: 1px solid #e3e7e2;
    border-radius: 40px;
    background: white;
    color: #5c665f;
    font-size: 20px;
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
    height: 46px;
    margin-bottom: 20px;
    padding: 0 15px;
    border: 1px solid #e0e6df;
    border-radius: 12px;
    background: white;
    color: #203a2a;
    font-size: 15px;
}

.bb-search:focus {
    outline: 2px solid #b6d8bd;
    border-color: var(--alakart-primary-green);
}

.bb-exercise-list {
    display: flex;
    flex-direction: column;
    gap: 20px;
}

.bb-exercise-card {
    display: grid;
    grid-template-columns: 82px minmax(0, 1fr) 160px;
    align-items: center;
    gap: 20px;
    padding: 22px 24px;
    min-height: 166px;
    background: white;
    border: 1px solid #e8eae7;
    border-radius: 30px;
    box-shadow: 0 2px 5px #00000008;
}

.bb-exercise-card.completed {
    background: #fbfdfb;
}

.bb-completion-icon {
    width: 76px;
    height: 76px;
    display: grid;
    place-items: center;
    border-radius: 50%;
    background: #e1eaf1;
    color: #24633a;
    font-size: 39px;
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
    margin: 0 0 12px;
    color: #1c3826;
    font-size: clamp(19px, 2.4vw, 27px);
    line-height: 1.3;
    overflow-wrap: anywhere;
}

.bb-exercise-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 9px;
    color: #58625d;
    font-size: 16px;
    font-weight: 650;
}

.bb-meta-dot {
    color: #a5aca6;
}

.bb-completed-label {
    display: inline-block;
    margin-top: 9px;
    color: var(--alakart-primary-green);
    font-size: 13px;
    font-weight: 800;
}

.bb-video-thumb {
    position: relative;
    display: block;
    width: 100%;
    height: 120px;
    padding: 0;
    overflow: hidden;
    border: 0;
    border-radius: 22px;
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
    font-size: 42px;
    background: linear-gradient(135deg, #e2efdf, #c8dfc9);
}

.bb-play {
    position: absolute;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    display: grid;
    place-items: center;
    width: 43px;
    height: 43px;
    border-radius: 50%;
    color: white;
    background: #10251db8;
    padding-left: 3px;
    font-size: 20px;
}

.bb-thumb-done {
    position: absolute;
    right: 8px;
    top: 8px;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: var(--alakart-primary-green);
    color: white;
    font-weight: 800;
}

.bb-state, .bb-empty {
    padding: 42px 20px;
    text-align: center;
    border: 1px solid #e6ebe5;
    border-radius: 20px;
    background: white;
    color: #657369;
}

.bb-empty > span {
    font-size: 42px;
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
    padding: 12px 18px;
    background: var(--alakart-primary-green);
    color: white;
    font-weight: 700;
    cursor: pointer;
}

.bb-disclaimer {
    max-width: 850px;
    margin: 40px auto 0;
    color: #8a958d;
    font-size: 13px;
    line-height: 1.7;
    text-align: center;
}

/* Full-screen practice session */

.bb-session-page {
    min-height: 100vh;
    background: linear-gradient(160deg, #061329, #0a203c);
    color: white;
    padding: 26px 32px 42px;
    font-family: Inter, Arial, Helvetica, sans-serif;
}

.bb-session-header {
    display: grid;
    grid-template-columns: 66px minmax(0, 1fr) 66px;
    align-items: center;
    gap: 15px;
}

.bb-round-button {
    display: grid;
    place-items: center;
    width: 60px;
    height: 60px;
    border: 1px solid #ffffff27;
    border-radius: 50%;
    background: #ffffff10;
    color: white;
    font-size: 34px;
    cursor: pointer;
}

.bb-session-title {
    text-align: center;
    min-width: 0;
}

.bb-session-title h1 {
    margin: 0;
    font-size: clamp(24px, 4vw, 36px);
    overflow-wrap: anywhere;
}

.bb-session-title p {
    margin: 8px 0 0;
    color: #aab8ce;
    font-size: 16px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.bb-instructions-panel {
    max-width: 700px;
    margin: 22px auto 0;
    padding: 18px 22px;
    border: 1px solid #ffffff20;
    border-radius: 16px;
    background: #ffffff0c;
    color: #dbe6f6;
    line-height: 1.7;
}

.bb-instructions-panel ol {
    padding-left: 22px;
}

.bb-timer {
    margin-top: 42px;
    text-align: center;
    font-size: clamp(65px, 12vw, 112px);
    line-height: 1.15;
    font-weight: 800;
    letter-spacing: -3px;
    font-variant-numeric: tabular-nums;
}

.bb-round-indicator {
    width: fit-content;
    max-width: 100%;
    margin: 26px auto 32px;
    padding: 13px 27px;
    border: 1px solid #ffffff2b;
    border-radius: 40px;
    background: #ffffff12;
    color: #e4eaf4;
    text-align: center;
    font-size: 16px;
    font-weight: 700;
}

.bb-session-video {
    width: 100%;
    max-width: 760px;
    aspect-ratio: 16 / 9;
    margin: 0 auto;
    overflow: hidden;
    border: 2px solid #ffffff18;
    border-radius: 30px;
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
    max-width: 760px;
    max-height: 380px;
    aspect-ratio: 16 / 9;
    object-fit: cover;
    margin: 0 auto;
    border-radius: 30px;
}

.bb-session-video-placeholder {
    max-width: 760px;
    min-height: 260px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    padding: 25px;
    border: 1px solid #ffffff20;
    border-radius: 30px;
    background: #ffffff0b;
}

.bb-session-video-placeholder span {
    font-size: 45px;
}

.bb-session-video-placeholder strong {
    margin-top: 10px;
    font-size: 24px;
}

.bb-session-video-placeholder p {
    color: #aab8ce;
}

.bb-session-message {
    max-width: 700px;
    margin: 18px auto 0;
    padding: 13px 16px;
    border-radius: 12px;
    background: #502b30;
    color: #ffe1e1;
    text-align: center;
    overflow-wrap: anywhere;
}

.bb-session-message.success {
    background: #163e2c;
    color: #c8ffda;
}

.bb-breathing-area {
    display: grid;
    grid-template-columns: 1fr 130px 1fr;
    align-items: center;
    gap: 20px;
    max-width: 750px;
    margin: 44px auto 40px;
}

.bb-breath-label {
    display: flex;
    flex-direction: column;
    gap: 5px;
    font-size: 20px;
    font-weight: 800;
}

.bb-breath-label span {
    font-size: 17px;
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
    width: 112px;
    height: 112px;
    margin: 0 auto;
    border-radius: 50%;
    background: radial-gradient(circle, #376be8, #173777);
    box-shadow: 0 0 0 12px #4276e326, 0 0 40px #3975ed4d;
    color: white;
    font-size: 43px;
}

.bb-breath-orb.breathing {
    animation: bb-breathe 10s ease-in-out infinite;
}

.bb-session-actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 22px;
    max-width: 760px;
    margin: 0 auto;
}

.bb-start-button, .bb-finish-button {
    min-height: 70px;
    border-radius: 45px;
    padding: 14px 20px;
    color: white;
    font-size: 23px;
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
        max-width: 1120px;
    }
}

@media (max-width: 650px) {
    .bb-main {
        padding: 22px 15px 40px;
    }

    .bb-heading {
        margin: 16px 0 32px;
    }

    .bb-streak-card {
        padding: 23px 20px;
        border-radius: 28px;
        margin-bottom: 32px;
    }

    .bb-flame {
        width: 68px;
        height: 68px;
        font-size: 29px;
    }

    .bb-best strong {
        font-size: 24px;
    }

    .bb-streak-card h2 {
        margin-top: 22px;
    }

    .bb-week {
        gap: 5px;
    }

    .bb-week-day {
        width: 42px;
        height: 42px;
        font-size: 13px;
    }

    .bb-tabs {
        gap: 10px;
    }

    .bb-tab {
        min-height: 56px;
        gap: 6px;
        font-size: 16px;
    }

    .bb-exercise-list {
        gap: 14px;
    }

    .bb-exercise-card {
        grid-template-columns: 54px minmax(0, 1fr) 108px;
        gap: 12px;
        min-height: 135px;
        padding: 16px 13px;
        border-radius: 24px;
    }

    .bb-completion-icon {
        width: 52px;
        height: 52px;
        font-size: 29px;
    }

    .bb-exercise-details h3 {
        font-size: 18px;
        margin-bottom: 9px;
    }

    .bb-exercise-meta {
        gap: 5px;
        font-size: 12px;
    }

    .bb-video-thumb {
        height: 82px;
        border-radius: 16px;
    }

    .bb-play {
        width: 35px;
        height: 35px;
        font-size: 16px;
    }

    .bb-session-page {
        padding: 24px 16px 35px;
    }

    .bb-session-header {
        grid-template-columns: 46px minmax(0, 1fr) 46px;
        gap: 8px;
    }

    .bb-round-button {
        width: 44px;
        height: 44px;
        font-size: 27px;
    }

    .bb-session-title p {
        font-size: 13px;
    }

    .bb-timer {
        margin-top: 42px;
    }

    .bb-round-indicator {
        margin: 22px auto 28px;
        padding: 11px 18px;
        font-size: 14px;
    }

    .bb-session-video, .bb-session-image {
        border-radius: 23px;
    }

    .bb-breathing-area {
        grid-template-columns: 1fr 82px 1fr;
        gap: 8px;
        margin: 42px auto 38px;
    }

    .bb-breath-orb {
        width: 75px;
        height: 75px;
        font-size: 32px;
        box-shadow: 0 0 0 8px #4276e326, 0 0 28px #3975ed4d;
    }

    .bb-breath-label {
        font-size: 14px;
    }

    .bb-breath-label span {
        font-size: 13px;
    }

    .bb-session-actions {
        gap: 12px;
    }

    .bb-start-button, .bb-finish-button {
        min-height: 58px;
        padding: 12px 8px;
        font-size: 16px;
    }
}

@media (max-width: 380px) {
    .bb-exercise-card {
        grid-template-columns: 44px minmax(0, 1fr) 82px;
        gap: 9px;
        padding: 13px 10px;
    }

    .bb-completion-icon {
        width: 42px;
        height: 42px;
        font-size: 24px;
    }

    .bb-exercise-details h3 {
        font-size: 16px;
    }

    .bb-video-thumb {
        height: 72px;
    }

    .bb-exercise-meta {
        font-size: 11px;
    }
}
`;


