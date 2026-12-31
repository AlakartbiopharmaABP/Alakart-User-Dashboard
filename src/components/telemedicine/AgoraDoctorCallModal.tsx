
import { useEffect, useRef, useState } from "react";
import AgoraRTC, {
    type IAgoraRTCClient,
    type ICameraVideoTrack,
    type IMicrophoneAudioTrack,
    type IAgoraRTCRemoteUser,
} from "agora-rtc-sdk-ng";
import { supabase } from "../../lib/supabase";

type Props = {
    isOpen: boolean;
    appointmentId: string;
    doctorName?: string;
    appointmentStart: string;
    appointmentEnd: string;
    onClose: () => void;
    onCallEnded?: () => void;
};

type TokenResponse = {
    appId: string;
    token: string;
    uid: number;
    channelName: string;
};

export default function AgoraDoctorCallModal({
    isOpen,
    appointmentId,
    doctorName = "Doctor",
    appointmentStart,
    appointmentEnd,
    onClose,
    onCallEnded,
}: Props) {
    const clientRef = useRef<IAgoraRTCClient | null>(null);
    const micRef = useRef<IMicrophoneAudioTrack | null>(null);
    const cameraRef = useRef<ICameraVideoTrack | null>(null);
    const localVideoRef = useRef<HTMLDivElement | null>(null);
    const remoteVideoRef = useRef<HTMLDivElement | null>(null);
    const endingRef = useRef(false);
    const mountedRef = useRef(true);
    const attemptRef = useRef(0);
    const leaveCallRef = useRef<((notify?: boolean) => Promise<void>) | null>(null);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [joined, setJoined] = useState(false);
    const [micOn, setMicOn] = useState(true);
    const [cameraOn, setCameraOn] = useState(true);
    const [seconds, setSeconds] = useState(0);
    const [now, setNow] = useState(() => Date.now());

    const startMs = new Date(appointmentStart).getTime();
    const endMs = new Date(appointmentEnd).getTime();

    const validSlot =
        Number.isFinite(startMs) &&
        Number.isFinite(endMs) &&
        endMs > startMs;

    const canJoin =
        validSlot && now >= startMs && now < endMs;

    useEffect(() => {
        mountedRef.current = true;

        return () => {
            mountedRef.current = false;
            attemptRef.current += 1;
            if (leaveCallRef.current) {
                void leaveCallRef.current(false);
            }
        };
    }, []);

    useEffect(() => {
        if (!isOpen) {
            attemptRef.current += 1;
            if (leaveCallRef.current) {
                void leaveCallRef.current(false);
            }
            return;
        }

        const updateTime = () => setNow(Date.now());
        updateTime();

        const timer = window.setInterval(updateTime, 1000);

        return () => window.clearInterval(timer);
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen || !joined) return;

        const timer = window.setInterval(() => {
            setSeconds((value) => value + 1);
        }, 1000);

        return () => window.clearInterval(timer);
    }, [isOpen, joined]);

    async function leaveCall(notify = true) {
        if (endingRef.current) return;

        endingRef.current = true;
        attemptRef.current += 1;

        const client = clientRef.current;
        const mic = micRef.current;
        const camera = cameraRef.current;

        clientRef.current = null;
        micRef.current = null;
        cameraRef.current = null;

        try {
            if (client) {
                client.removeAllListeners();
            }

            if (mic) {
                mic.stop();
                mic.close();
            }

            if (camera) {
                camera.stop();
                camera.close();
            }

            if (client) {
                await client.leave();
            }
        } catch (err) {
            console.error("Agora cleanup error:", err);
        } finally {
            if (localVideoRef.current) {
                localVideoRef.current.innerHTML = "";
            }

            if (remoteVideoRef.current) {
                remoteVideoRef.current.innerHTML = "";
            }

            if (mountedRef.current) {
                setJoined(false);
                setLoading(false);
                setSeconds(0);
                setMicOn(true);
                setCameraOn(true);
            }

            endingRef.current = false;

            if (notify) {
                onCallEnded?.();
                onClose();
            }
        }
    }

    useEffect(() => {
        leaveCallRef.current = leaveCall;
    });

    useEffect(() => {
        if (!isOpen || !joined || !validSlot) return;

        if (now >= endMs) {
            if (leaveCallRef.current) {
                void leaveCallRef.current();
            }
        }
    }, [isOpen, joined, validSlot, now, endMs]);

    async function startCall() {
        if (loading || joined || endingRef.current) return;

        if (!appointmentId.trim()) {
            setError("Appointment ID missing.");
            return;
        }

        if (!validSlot) {
            setError("Invalid appointment start or end time.");
            return;
        }

        if (Date.now() < startMs) {
            setError("Your appointment has not started yet.");
            return;
        }

        if (Date.now() >= endMs) {
            setError("Your appointment time has ended.");
            return;
        }

        const attemptId = ++attemptRef.current;

        const attemptIsActive = () =>
            mountedRef.current &&
            isOpen &&
            attemptRef.current === attemptId &&
            !endingRef.current;

        setLoading(true);
        setError("");

        let client: IAgoraRTCClient | null = null;
        let mic: IMicrophoneAudioTrack | null = null;
        let camera: ICameraVideoTrack | null = null;

        try {
            const { data, error: tokenError } =
                await supabase.functions.invoke("generate-agora-token", {
                    body: { appointment_id: appointmentId },
                });

            if (tokenError) throw tokenError;

            if (!attemptIsActive()) return;

            const tokenData = data as TokenResponse;

            if (
                !tokenData?.appId ||
                !tokenData?.token ||
                !tokenData?.channelName ||
                tokenData.uid == null
            ) {
                throw new Error(
                    "Invalid token response. Check generate-agora-token response fields."
                );
            }

            if (Date.now() >= endMs) {
                throw new Error("Your appointment time has ended.");
            }

            client = AgoraRTC.createClient({
                mode: "rtc",
                codec: "vp8",
            });

            clientRef.current = client;

            client.on("user-published", async (user, mediaType) => {
                try {
                    await client!.subscribe(user, mediaType);

                    if (!attemptIsActive()) return;

                    if (mediaType === "video" && remoteVideoRef.current) {
                        user.videoTrack?.play(remoteVideoRef.current);
                    }

                    if (mediaType === "audio") {
                        user.audioTrack?.play();
                    }
                } catch (err) {
                    console.error("Unable to subscribe to remote user:", err);
                }
            });

            client.on("user-unpublished", (_user, mediaType) => {
                if (mediaType === "video" && remoteVideoRef.current) {
                    remoteVideoRef.current.innerHTML = "";
                }
            });

            client.on("user-left", (_user: IAgoraRTCRemoteUser) => {
                if (remoteVideoRef.current) {
                    remoteVideoRef.current.innerHTML = "";
                }
            });

            await client.join(
                tokenData.appId,
                tokenData.channelName,
                tokenData.token,
                tokenData.uid
            );

            if (!attemptIsActive()) {
                await client.leave();
                return;
            }

            if (Date.now() >= endMs) {
                throw new Error("Your appointment time has ended.");
            }

            [mic, camera] = await AgoraRTC.createMicrophoneAndCameraTracks();

            if (!attemptIsActive()) {
                mic.stop();
                mic.close();
                camera.stop();
                camera.close();
                await client.leave();
                return;
            }

            micRef.current = mic;
            cameraRef.current = camera;

            await client.publish([mic, camera]);

            if (!attemptIsActive()) return;

            if (localVideoRef.current) {
                localVideoRef.current.innerHTML = "";
                localVideoRef.current.style.width = "100%";
                localVideoRef.current.style.height = "240px";

                camera.play(localVideoRef.current);
            }

            if (Date.now() >= endMs) {
                throw new Error("Your appointment time has ended.");
            }

            setJoined(true);
            setNow(Date.now());
        } catch (err) {
            console.error("Agora start call error:", err);

            const message =
                err instanceof Error ? err.message : "Unable to start the call.";

            if (mountedRef.current && attemptRef.current === attemptId) {
                setError(message);
            }

            if (clientRef.current === client) {
                await leaveCall(false);
            } else {
                if (mic) {
                    mic.stop();
                    mic.close();
                }

                if (camera) {
                    camera.stop();
                    camera.close();
                }

                if (client) {
                    try {
                        client.removeAllListeners();
                        await client.leave();
                    } catch (cleanupError) {
                        console.error("Agora cleanup error:", cleanupError);
                    }
                }
            }
        } finally {
            if (mountedRef.current && attemptRef.current === attemptId) {
                setLoading(false);
            }
        }
    }

    async function toggleMic() {
        const mic = micRef.current;
        if (!mic || !joined) return;

        try {
            const next = !micOn;
            await mic.setEnabled(next);
            setMicOn(next);
        } catch (err) {
            console.error("Unable to toggle microphone:", err);
            setError("Unable to change microphone settings.");
        }
    }

    async function toggleCamera() {
        const camera = cameraRef.current;
        if (!camera || !joined) return;

        try {
            const next = !cameraOn;
            await camera.setEnabled(next);
            setCameraOn(next);
        } catch (err) {
            console.error("Unable to toggle camera:", err);
            setError("Unable to change camera settings.");
        }
    }

    function formatTime(totalSeconds: number) {
        const minutes = Math.floor(totalSeconds / 60)
            .toString()
            .padStart(2, "0");

        const secondsPart = (totalSeconds % 60)
            .toString()
            .padStart(2, "0");

        return `${minutes}:${secondsPart}`;
    }

    function formatAppointmentTime(timestamp: number) {
        return new Intl.DateTimeFormat("en-IN", {
            hour: "numeric",
            minute: "2-digit",
            timeZone: "Asia/Kolkata",
        }).format(timestamp);
    }

    const remainingSeconds = validSlot
        ? Math.max(0, Math.ceil((endMs - now) / 1000))
        : 0;
    const showEndWarning = joined && remainingSeconds > 0 && remainingSeconds <= 120;

    if (!isOpen) return null;

    return (
        <div
            style={{
                position: "fixed",
                inset: 0,
                zIndex: 999999,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: "rgba(0,0,0,0.85)",
                padding: "16px",
                boxSizing: "border-box",
            }}
        >
            <div
                style={{
                    width: "100%",
                    maxWidth: "1024px",
                    maxHeight: "90vh",
                    overflowY: "auto",
                    borderRadius: "16px",
                    backgroundColor: "#ffffff",
                    color: "#111111",
                    boxShadow: "0 25px 50px rgba(0,0,0,0.25)",
                }}
            >
                <div
                    style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        borderBottom: "1px solid #e5e7eb",
                        padding: "16px",
                    }}
                >
                    <div>
                        <h2 style={{ fontSize: "20px", fontWeight: 600, margin: 0 }}>
                            Telemedicine Consultation
                        </h2>
                        <p style={{ fontSize: "14px", color: "#6b7280", marginTop: "6px" }}>
                            Doctor: {doctorName}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={() => void leaveCall()}
                        style={{
                            border: "1px solid #d1d5db",
                            borderRadius: "8px",
                            padding: "8px 12px",
                            backgroundColor: "white",
                            cursor: "pointer",
                        }}
                    >
                        Close
                    </button>
                </div>

                <div
                    style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
                        gap: "12px",
                        backgroundColor: "#f3f4f6",
                        padding: "16px",
                    }}
                >
                    <div>
                        <p style={{ margin: "0 0 8px", fontSize: "14px", fontWeight: 500 }}>
                            Remote participant video
                        </p>
                        <div
                            ref={remoteVideoRef}
                            style={{
                                minHeight: "240px",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                overflow: "hidden",
                                borderRadius: "12px",
                                backgroundColor: "#111827",
                                color: "white",
                                fontSize: "14px",
                            }}
                        >
                            Remote video will appear here
                        </div>
                    </div>

                    <div>
                        <p style={{ margin: "0 0 8px", fontSize: "14px", fontWeight: 500 }}>
                            Your video
                        </p>
                        <div
                            ref={localVideoRef}
                            style={{
                                width: "100%",
                                height: "240px",
                                minHeight: "240px",
                                position: "relative",
                                overflow: "hidden",
                                borderRadius: "12px",
                                backgroundColor: "#111827",
                                color: "white",
                                fontSize: "14px",
                            }}
                        >
                            Your camera preview will appear here
                        </div>
                    </div>
                </div>

                <div style={{ padding: "16px" }}>
                    <p
                        style={{
                            textAlign: "center",
                            fontFamily: "monospace",
                            fontSize: "18px",
                        }}
                    >
                        Call duration: {formatTime(seconds)}
                    </p>

                    {validSlot && (
                        <p
                            style={{
                                textAlign: "center",
                                fontSize: "14px",
                                color: "#6b7280",
                            }}
                        >
                            {now < startMs
                                ? `Appointment starts at ${formatAppointmentTime(startMs)} IST`
                                : now >= endMs
                                    ? "Appointment time has ended."
                                    : `Appointment ends at ${formatAppointmentTime(endMs)} IST`}
                        </p>
                    )}

                    {joined && (
                        <p
                            role="timer"
                            aria-live="off"
                            style={{
                                textAlign: "center",
                                fontSize: "16px",
                                fontWeight: 600,
                            }}
                        >
                            Time remaining: {formatTime(remainingSeconds)}
                        </p>
                    )}

                    {showEndWarning && (
                        <p
                            role="status"
                            style={{
                                borderRadius: "8px",
                                backgroundColor: "#fff7ed",
                                color: "#9a3412",
                                padding: "12px",
                                textAlign: "center",
                                fontSize: "14px",
                                fontWeight: 600,
                            }}
                        >
                            Your consultation ends in {formatTime(remainingSeconds)}.
                        </p>
                    )}

                    {error && (
                        <p
                            role="alert"
                            style={{
                                borderRadius: "8px",
                                backgroundColor: "#fef2f2",
                                color: "#b91c1c",
                                padding: "12px",
                                fontSize: "14px",
                            }}
                        >
                            {error}
                        </p>
                    )}

                    <div
                        style={{
                            display: "flex",
                            flexWrap: "wrap",
                            justifyContent: "center",
                            gap: "12px",
                        }}
                    >
                        {!joined ? (
                            <button
                                type="button"
                                disabled={loading || !canJoin}
                                onClick={() => void startCall()}
                                style={{
                                    border: "none",
                                    borderRadius: "12px",
                                    backgroundColor:
                                        loading || !canJoin ? "#9ca3af" : "var(--alakart-primary-green)",
                                    color: "white",
                                    padding: "12px 20px",
                                    fontWeight: 500,
                                    cursor: loading || !canJoin ? "not-allowed" : "pointer",
                                }}
                            >
                                {loading
                                    ? "Connecting..."
                                    : !validSlot
                                        ? "Invalid appointment time"
                                        : now < startMs
                                            ? "Call not started yet"
                                            : now >= endMs
                                                ? "Appointment ended"
                                                : "Join Call"}
                            </button>
                        ) : (
                            <>
                                <button
                                    type="button"
                                    onClick={() => void toggleMic()}
                                    style={{
                                        border: "1px solid #d1d5db",
                                        borderRadius: "12px",
                                        padding: "12px 16px",
                                        backgroundColor: "white",
                                        cursor: "pointer",
                                    }}
                                >
                                    {micOn ? "Mute Microphone" : "Unmute Microphone"}
                                </button>

                                <button
                                    type="button"
                                    onClick={() => void toggleCamera()}
                                    style={{
                                        border: "1px solid #d1d5db",
                                        borderRadius: "12px",
                                        padding: "12px 16px",
                                        backgroundColor: "white",
                                        cursor: "pointer",
                                    }}
                                >
                                    {cameraOn ? "Turn Camera Off" : "Turn Camera On"}
                                </button>

                                <button
                                    type="button"
                                    onClick={() => void leaveCall()}
                                    style={{
                                        border: "none",
                                        borderRadius: "12px",
                                        backgroundColor: "#dc2626",
                                        color: "white",
                                        padding: "12px 20px",
                                        fontWeight: 500,
                                        cursor: "pointer",
                                    }}
                                >
                                    End Call
                                </button>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}











// import { useEffect, useRef, useState } from "react";
// import AgoraRTC, {
//   type IAgoraRTCClient,
//   type ICameraVideoTrack,
//   type IMicrophoneAudioTrack,
//   type IAgoraRTCRemoteUser,
// } from "agora-rtc-sdk-ng";
// import { supabase } from "../../lib/supabase";

// type Props = {
//   isOpen: boolean;
//   appointmentId: string;
//   patientName?: string;
//   appointmentStart: string;
//   appointmentEnd: string;
//   onClose: () => void;
//   onCallEnded?: () => void;
// };

// type TokenResponse = {
//   appId: string;
//   token: string;
//   uid: number;
//   channelName: string;
// };

// export default function AgoraDoctorCallModal({
//   isOpen,
//   appointmentId,
//   patientName = "Patient",
//   appointmentStart,
//   appointmentEnd,
//   onClose,
//   onCallEnded,
// }: Props) {
//   const clientRef = useRef<IAgoraRTCClient | null>(null);
//   const micRef = useRef<IMicrophoneAudioTrack | null>(null);
//   const cameraRef = useRef<ICameraVideoTrack | null>(null);
//   const localVideoRef = useRef<HTMLDivElement | null>(null);
//   const remoteVideoRef = useRef<HTMLDivElement | null>(null);
//   const endingRef = useRef(false);

//   const [loading, setLoading] = useState(false);
//   const [error, setError] = useState("");
//   const [joined, setJoined] = useState(false);
//   const [micOn, setMicOn] = useState(true);
//   const [cameraOn, setCameraOn] = useState(true);
//   const [seconds, setSeconds] = useState(0);
//   const [now, setNow] = useState(() => Date.now());

//   const startMs = new Date(appointmentStart).getTime();
//   const endMs = new Date(appointmentEnd).getTime();

//   const validSlot =
//     Number.isFinite(startMs) &&
//     Number.isFinite(endMs) &&
//     endMs > startMs;

//   const canJoin =
//     validSlot && now >= startMs && now < endMs;

//   useEffect(() => {
//     if (!isOpen) return;

//     const updateTime = () => setNow(Date.now());

//     updateTime();

//     const timer = window.setInterval(updateTime, 1000);

//     return () => window.clearInterval(timer);
//   }, [isOpen]);

//   useEffect(() => {
//     if (!isOpen || !joined) return;

//     const timer = window.setInterval(() => {
//       setSeconds((value) => value + 1);
//     }, 1000);

//     return () => window.clearInterval(timer);
//   }, [isOpen, joined]);

//   async function leaveCall(notify = true) {
//     if (endingRef.current) return;

//     endingRef.current = true;

//     const client = clientRef.current;
//     const mic = micRef.current;
//     const camera = cameraRef.current;

//     clientRef.current = null;
//     micRef.current = null;
//     cameraRef.current = null;

//     try {
//       if (client) {
//         client.removeAllListeners();
//       }

//       if (mic) {
//         mic.stop();
//         mic.close();
//       }

//       if (camera) {
//         camera.stop();
//         camera.close();
//       }

//       if (client) {
//         await client.leave();
//       }
//     } catch (err) {
//       console.error("Agora cleanup error:", err);
//     } finally {
//       if (localVideoRef.current) {
//         localVideoRef.current.innerHTML = "";
//       }

//       if (remoteVideoRef.current) {
//         remoteVideoRef.current.innerHTML = "";
//       }

//       setJoined(false);
//       setLoading(false);
//       setSeconds(0);
//       setMicOn(true);
//       setCameraOn(true);

//       if (notify) {
//         onCallEnded?.();
//         onClose();
//       }

//       endingRef.current = false;
//     }
//   }

//   useEffect(() => {
//     if (!isOpen || !joined || !validSlot) return;

//     if (now >= endMs) {
//       void leaveCall();
//     }
//   }, [isOpen, joined, validSlot, now, endMs]);

//   async function startCall() {
//     if (loading || joined || endingRef.current) return;

//     if (!appointmentId.trim()) {
//       setError("Appointment ID missing.");
//       return;
//     }

//     if (!validSlot) {
//       setError("Invalid appointment start or end time.");
//       return;
//     }

//     if (Date.now() < startMs) {
//       setError("Your appointment has not started yet.");
//       return;
//     }

//     if (Date.now() >= endMs) {
//       setError("Your appointment time has ended.");
//       return;
//     }

//     setLoading(true);
//     setError("");

//     try {
//       const { data, error: tokenError } =
//         await supabase.functions.invoke("generate-agora-token", {
//           body: { appointment_id: appointmentId },
//         });

//       if (tokenError) throw tokenError;

//       const tokenData = data as TokenResponse;

//       if (
//         !tokenData?.appId ||
//         !tokenData?.token ||
//         !tokenData?.channelName ||
//         tokenData.uid == null
//       ) {
//         throw new Error(
//           "Invalid token response. Check generate-agora-token response fields."
//         );
//       }

//       // Do not continue if the slot expired while fetching the token.
//       if (Date.now() >= endMs) {
//         throw new Error("Your appointment time has ended.");
//       }

//       const client = AgoraRTC.createClient({
//         mode: "rtc",
//         codec: "vp8",
//       });

//       clientRef.current = client;

//       client.on("user-published", async (user, mediaType) => {
//         try {
//           await client.subscribe(user, mediaType);

//           if (mediaType === "video" && remoteVideoRef.current) {
//             user.videoTrack?.play(remoteVideoRef.current);
//           }

//           if (mediaType === "audio") {
//             user.audioTrack?.play();
//           }
//         } catch (err) {
//           console.error("Unable to subscribe to remote user:", err);
//         }
//       });

//       client.on("user-unpublished", (_user, mediaType) => {
//         if (mediaType === "video" && remoteVideoRef.current) {
//           remoteVideoRef.current.innerHTML = "";
//         }
//       });

//       client.on("user-left", (_user: IAgoraRTCRemoteUser) => {
//         if (remoteVideoRef.current) {
//           remoteVideoRef.current.innerHTML = "";
//         }
//       });

//       await client.join(
//         tokenData.appId,
//         tokenData.channelName,
//         tokenData.token,
//         tokenData.uid
//       );

//       // Check again after joining Agora.
//       if (Date.now() >= endMs) {
//         throw new Error("Your appointment time has ended.");
//       }

//       const [mic, camera] =
//         await AgoraRTC.createMicrophoneAndCameraTracks();

//       micRef.current = mic;
//       cameraRef.current = camera;

//       await client.publish([mic, camera]);

//       if (localVideoRef.current) {
//         camera.play(localVideoRef.current);
//       }

//       if (Date.now() >= endMs) {
//         throw new Error("Your appointment time has ended.");
//       }

//       setJoined(true);
//       setNow(Date.now());
//     } catch (err) {
//       console.error("Agora start call error:", err);

//       const message =
//         err instanceof Error ? err.message : "Unable to start the call.";

//       setError(message);
//       await leaveCall(false);
//     } finally {
//       setLoading(false);
//     }
//   }

//   async function toggleMic() {
//     const mic = micRef.current;
//     if (!mic || !joined) return;

//     try {
//       const next = !micOn;
//       await mic.setEnabled(next);
//       setMicOn(next);
//     } catch (err) {
//       console.error("Unable to toggle microphone:", err);
//       setError("Unable to change microphone settings.");
//     }
//   }

//   async function toggleCamera() {
//     const camera = cameraRef.current;
//     if (!camera || !joined) return;

//     try {
//       const next = !cameraOn;
//       await camera.setEnabled(next);
//       setCameraOn(next);
//     } catch (err) {
//       console.error("Unable to toggle camera:", err);
//       setError("Unable to change camera settings.");
//     }
//   }

//   function formatTime(totalSeconds: number) {
//     const minutes = Math.floor(totalSeconds / 60)
//       .toString()
//       .padStart(2, "0");

//     const secondsPart = (totalSeconds % 60)
//       .toString()
//       .padStart(2, "0");

//     return `${minutes}:${secondsPart}`;
//   }

//   if (!isOpen) return null;
//   console.log("Agora modal:", {
//   isOpen,
//   appointmentId,
//   appointmentStart,
//   appointmentEnd,
// });

//   return (
//     <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
//       <div className="w-full max-w-5xl overflow-hidden rounded-2xl bg-white shadow-2xl">
//         <div className="flex items-center justify-between border-b p-4">
//           <div>
//             <h2 className="text-lg font-semibold">
//               Telemedicine Consultation
//             </h2>
//             <p className="text-sm text-gray-500">
//               Patient: {patientName}
//             </p>
//           </div>

//           <button
//             type="button"
//             onClick={() => void leaveCall()}
//             className="rounded-lg border px-3 py-2"
//           >
//             Close
//           </button>
//         </div>

//         <div className="grid gap-3 bg-gray-100 p-4 md:grid-cols-2">
//           <div>
//             <p className="mb-2 text-sm font-medium">Patient video</p>
//             <div
//               ref={remoteVideoRef}
//               className="flex min-h-64 items-center justify-center overflow-hidden rounded-xl bg-gray-900 text-sm text-white"
//             >
//               Patient video will appear here
//             </div>
//           </div>

//           <div>
//             <p className="mb-2 text-sm font-medium">Your video</p>
//             <div
//               ref={localVideoRef}
//               className="flex min-h-64 items-center justify-center overflow-hidden rounded-xl bg-gray-900 text-sm text-white"
//             >
//               Your camera preview will appear here
//             </div>
//           </div>
//         </div>

//         <div className="space-y-4 p-4">
//           <p className="text-center font-mono text-lg">
//             Call duration: {formatTime(seconds)}
//           </p>

//           {validSlot && (
//             <p className="text-center text-sm text-gray-500">
//               {now < startMs
//                 ? `Appointment starts at ${new Date(startMs).toLocaleTimeString()}`
//                 : now >= endMs
//                   ? "Appointment time has ended."
//                   : `Appointment ends at ${new Date(endMs).toLocaleTimeString()}`}
//             </p>
//           )}

//           {error && (
//             <p
//               role="alert"
//               className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
//             >
//               {error}
//             </p>
//           )}

//           <div className="flex flex-wrap justify-center gap-3">
//             {!joined ? (
//               <button
//                 type="button"
//                 disabled={loading || !canJoin}
//                 onClick={() => void startCall()}
//                 className="rounded-xl bg-blue-600 px-5 py-3 font-medium text-white disabled:opacity-50"
//               >
//                 {loading
//                   ? "Connecting..."
//                   : !validSlot
//                     ? "Invalid appointment time"
//                     : now < startMs
//                       ? "Call not started yet"
//                       : now >= endMs
//                         ? "Appointment ended"
//                         : "Join Call"}
//               </button>
//             ) : (
//               <>
//                 <button
//                   type="button"
//                   onClick={() => void toggleMic()}
//                   className="rounded-xl border px-4 py-3"
//                 >
//                   {micOn ? "Mute Microphone" : "Unmute Microphone"}
//                 </button>

//                 <button
//                   type="button"
//                   onClick={() => void toggleCamera()}
//                   className="rounded-xl border px-4 py-3"
//                 >
//                   {cameraOn ? "Turn Camera Off" : "Turn Camera On"}
//                 </button>

//                 <button
//                   type="button"
//                   onClick={() => void leaveCall()}
//                   className="rounded-xl bg-red-600 px-5 py-3 font-medium text-white"
//                 >
//                   End Call
//                 </button>
//               </>
//             )}
//           </div>
//         </div>
//       </div>
//     </div>
//   );
// }

