import { useRef, useState, useEffect } from "react";
import type { ChangeEvent, KeyboardEvent } from "react";
import { getCurrentUser } from "../services/authService";
import {
  X,
  Send,
  Paperclip,
  FileText,
  Loader2,
  Bot,
  AlertCircle,
  Mic,
} from "lucide-react";

interface SitaChatProps {
  onClose: () => void;
  userId: string;
}

interface Biomarker {
  name: string;
  value: number;
  unit: string;
  status: string;
  reference_min?: number;
  reference_max?: number;
}

interface OCRResponse {
  success?: boolean;
  user_id?: string;
  report_id?: string;
  report_type?: string;
  processing_status?: string;
  processing_time_ms?: number;
  report?: {
    overall_status?: string;
    abnormal_count?: number;
  };
  biomarkers?: Biomarker[];
  detail?: string;
  message?: string;
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

interface ChatAPIResponse {
  response?: string;
  message?: string;
  answer?: string;
  reply?: string;
  result?: {
    response?: string;
    message?: string;
    answer?: string;
  };
}

const CHAT_API_URL = import.meta.env.VITE_CHATBOT_API_URL;
const OCR_API_URL = import.meta.env.VITE_OCR_API_URL;

export default function SitaChat({ onClose, userId }: SitaChatProps) {
  const [input, setInput] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<OCRResponse | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [userName, setUserName] = useState("there");

useEffect(() => {
  let isMounted = true;

  async function loadUserName() {
    try {
      const user = await getCurrentUser();
      if (!isMounted || !user) return;

      const metadata = user.user_metadata;

      const name =
        metadata?.full_name ||
        metadata?.name ||
        metadata?.display_name ||
        user.email?.split("@")[0] ||
        "there";

      setUserName(name);
    } catch (err) {
      console.error("Failed to load user name:", err);
    }
  }

  void loadUserName();
  return () => {
    isMounted = false;
  };
}, []);

  // Select and validate medical report
  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];

    if (!selectedFile) return;

    const allowedTypes = [
      "application/pdf",
      "image/png",
      "image/jpeg",
      "image/webp",
    ];

    if (!allowedTypes.includes(selectedFile.type)) {
      setError("PDF, PNG, JPG or WEBP files matrame upload cheyyandi.");
      event.target.value = "";
      return;
    }

    if (selectedFile.size > 20 * 1024 * 1024) {
      setError("File size 20 MB kanna takkuva undali.");
      event.target.value = "";
      return;
    }

    setError("");
    setFile(selectedFile);
    setResult(null);
  };

  // CHAT API: Send normal text message to Sita AI
  const handleSendMessage = async () => {
    const message = input.trim();

    if (!message || loading) return;

    if (!userId) {
      setError("User login details dorakaledu. Please login again.");
      return;
    }

    if (!CHAT_API_URL) {
      setError("Chat API URL .env lo configure cheyyaledu.");
      return;
    }

    setMessages((previous) => [
      ...previous,
      { role: "user", content: message },
    ]);

    setInput("");
    setLoading(true);
    setError("");

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 60000);

      let response: Response;
      try {
        response = await fetch(CHAT_API_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            message,
            user_id: userId,
          }),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeoutId);
      }

      let data: ChatAPIResponse = {};
      try {
        data = (await response.json()) as ChatAPIResponse;
      } catch {
        data = {};
      }

      if (!response.ok) {
        throw new Error(
          data.message || `Chat API Error: ${response.status}`
        );
      }

      const reply =
        data.response ||
        data.answer ||
        data.reply ||
        data.message ||
        data.result?.response ||
        data.result?.message ||
        data.result?.answer;

      if (!reply) {
        throw new Error("Chat API response lo AI reply dorakaledu.");
      }

      setMessages((previous) => [
        ...previous,
        { role: "assistant", content: reply },
      ]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Chat request failed."
      );
    } finally {
      setLoading(false);
    }
  };

  // OCR API: Upload medical report and extract biomarkers
  const handleProcessReport = async () => {
    if (!file || loading) return;

    if (!userId) {
      setError("User login details dorakaledu. Please login again.");
      return;
    }

    if (!OCR_API_URL) {
      setError("OCR API URL .env lo configure cheyyaledu.");
      return;
    }

    setLoading(true);
    setError("");
    setResult(null);

    try {
      const formData = new FormData();

      formData.append("user_id", userId);
      formData.append("file", file);

      const controller = new AbortController();

      const timeoutId = setTimeout(
        () => controller.abort(),
        120000
      );

      let response: Response;

      try {
        response = await fetch(`${OCR_API_URL}/ocr/process`, {
          method: "POST",
          body: formData,
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeoutId);
      }

      let data: OCRResponse = {};
      try {
        data = (await response.json()) as OCRResponse;
      } catch {
        data = {};
      }

      if (!response.ok) {
        throw new Error(
          data.detail ||
            data.message ||
            `OCR Error: ${response.status}`
        );
      }

      if (!data.success) {
        throw new Error(
          data.message || "Report processing failed."
        );
      }

      setResult(data);
      setFile(null);
      setInput("");

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        setError(
          "Request timeout. Please try uploading the report again."
        );
      } else {
        setError(
          err instanceof Error
            ? err.message
            : "Something went wrong."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  // Choose Chat API or OCR API based on selected input
  const handleSend = async () => {
    if (file) {
      await handleProcessReport();
    } else {
      await handleSendMessage();
    }
  };

  const handleKeyDown = (
    event: KeyboardEvent<HTMLInputElement>
  ) => {
    if (event.key === "Enter") {
      event.preventDefault();
      void handleSend();
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        pointerEvents: "none",
        fontFamily: "Inter, Arial, sans-serif",
      }}
    >
      <div
        style={{
          position: "absolute",
          right: 24,
          bottom: 100,
          width: 380,
          height: 560,
          maxHeight: "calc(100vh - 130px)",
          background: "#ffffff",
          borderRadius: 20,
          boxShadow: "0 12px 45px rgba(0,0,0,0.18)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          pointerEvents: "auto",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: 18,
            background: "var(--alakart-primary-green)",
            color: "#ffffff",
          }}
        >
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: "50%",
              background: "#ffffff",
              color: "var(--alakart-primary-green)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Bot size={24} />
          </div>

          <div>
            <h3
              style={{
                margin: 0,
                fontSize: 17,
                fontWeight: 600,
              }}
            >
              Sita AI
            </h3>

            <p
              style={{
                margin: "4px 0 0",
                fontSize: 12,
                opacity: 0.9,
              }}
            >
              Medical Report Assistant
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Sita"
            style={{
              marginLeft: "auto",
              border: "none",
              background: "transparent",
              color: "#ffffff",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
            }}
          >
            <X size={22} />
          </button>
        </div>

        {/* Chat Body */}
        <div
          style={{
            flex: 1,
            padding: 18,
            overflowY: "auto",
            background: "#F8FAF8",
          }}
        >
          {/* Welcome message */}
          <div
            style={{
              background: "#E8F5E9",
              padding: 16,
              borderRadius: 14,
              color: "#244D27",
            }}
          >
            <h4
              style={{
                margin: "0 0 8px",
                fontSize: 15,
              }}
            >
            </h4>

            <p
              style={{
                margin: 0,
                lineHeight: 1.6,
                fontSize: 14,
              }}
            >
             Hi {userName}, welcome to Sita AI! How may I help you today?
            </p>
          </div>

          {/* Chat messages */}
          {messages.map((message, index) => (
            <div
              key={`${message.role}-${index}`}
              style={{
                display: "flex",
                justifyContent:
                  message.role === "user"
                    ? "flex-end"
                    : "flex-start",
                marginTop: 12,
              }}
            >
              <div
                style={{
                  maxWidth: "85%",
                  padding: 12,
                  borderRadius: 12,
                  background:
                    message.role === "user"
                      ? "var(--alakart-primary-green)"
                      : "#E8F5E9",
                  color:
                    message.role === "user"
                      ? "#ffffff"
                      : "#244D27",
                  fontSize: 13,
                  lineHeight: 1.5,
                  whiteSpace: "pre-wrap",
                  overflowWrap: "anywhere",
                }}
              >
                {message.content}
              </div>
            </div>
          ))}

          {/* Selected File */}
          {file && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                marginTop: 16,
                padding: 12,
                background: "#ffffff",
                borderRadius: 10,
                border: "1px solid #E5E7EB",
              }}
            >
              <FileText size={20} color="var(--alakart-primary-green)" />

              <span
                style={{
                  flex: 1,
                  fontSize: 13,
                  overflowWrap: "anywhere",
                }}
              >
                {file.name}
              </span>

              <button
                type="button"
                aria-label="Remove selected file"
                onClick={() => {
                  setFile(null);

                  if (fileInputRef.current) {
                    fileInputRef.current.value = "";
                  }
                }}
                style={{
                  border: "none",
                  background: "transparent",
                  cursor: "pointer",
                }}
              >
                <X size={16} />
              </button>
            </div>
          )}

          {/* Loading */}
          {loading && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                marginTop: 16,
                color: "var(--alakart-primary-green)",
                fontSize: 13,
              }}
            >
              <Loader2
                size={20}
                style={{
                  animation: "sita-spin 1s linear infinite",
                }}
              />

              <span>
                {file
                  ? "Processing your medical report..."
                  : "Sita is thinking..."}
              </span>
            </div>
          )}

          {/* Error */}
          {error && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                marginTop: 14,
                padding: 12,
                background: "#FEE2E2",
                color: "#991B1B",
                borderRadius: 10,
                fontSize: 13,
              }}
            >
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {/* OCR Results */}
          {result && (
            <div
              style={{
                marginTop: 16,
                padding: 14,
                background: "#ffffff",
                borderRadius: 14,
                border: "1px solid #E5E7EB",
              }}
            >
              <h4
                style={{
                  margin: "0 0 12px",
                  color: "var(--alakart-primary-green)",
                }}
              >
                Report Analysis
              </h4>

              <p style={{ fontSize: 13 }}>
                <strong>Report Type:</strong>{" "}
                {result.report_type || "Unknown"}
              </p>

              <p style={{ fontSize: 13 }}>
                <strong>Status:</strong>{" "}
                {result.report?.overall_status || "Processed"}
              </p>

              <p style={{ fontSize: 13 }}>
                <strong>Abnormal Values:</strong>{" "}
                {result.report?.abnormal_count ?? 0}
              </p>

              {result.biomarkers?.map((marker, index) => (
                <div
                  key={`${marker.name}-${index}`}
                  style={{
                    padding: "12px 0",
                    borderTop: "1px solid #E5E7EB",
                  }}
                >
                  <strong
                    style={{
                      fontSize: 14,
                      color: "#1F2937",
                    }}
                  >
                    {marker.name}
                  </strong>

                  <p
                    style={{
                      margin: "6px 0",
                      fontSize: 13,
                    }}
                  >
                    Value: {marker.value} {marker.unit}
                  </p>

                  <p
                    style={{
                      margin: 0,
                      fontSize: 13,
                      color:
                        (marker.status || "").toLowerCase() === "normal"
                          ? "var(--alakart-primary-green)"
                          : "#DC2626",
                    }}
                  >
                    Status: {marker.status || "Unknown"}
                  </p>
                </div>
              ))}

              <p
                style={{
                  marginTop: 14,
                  fontSize: 11,
                  color: "#6B7280",
                }}
              >
                OCR results are for informational purposes. Consult a
                qualified doctor for medical advice.
              </p>
            </div>
          )}
        </div>

        {/* Input Footer */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: 14,
            borderTop: "1px solid #E5E7EB",
            background: "#ffffff",
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp"
            hidden
            onChange={handleFileChange}
          />

          {/* Attach report */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={loading}
            aria-label="Attach medical report"
            style={{
              width: 42,
              height: 42,
              border: "none",
              borderRadius: "50%",
              background: "#E8F5E9",
              color: "var(--alakart-primary-green)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            <Paperclip size={21} />
          </button>

          {/* Text input */}
          <input
            type="text"
            placeholder="Ask Sita or upload a report..."
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={handleKeyDown}
            disabled={loading}
            style={{
              flex: 1,
              minWidth: 0,
              border: "1px solid #D1D5DB",
              borderRadius: 25,
              padding: "12px 14px",
              outline: "none",
              fontSize: 13,
            }}
          />

          {/* Voice button - UI only */}
          <button
            type="button"
            aria-label="Voice input"
            title="Voice input"
            disabled={loading}
            style={{
              width: 42,
              height: 42,
              border: "none",
              borderRadius: "50%",
              background: "#E8F5E9",
              color: "var(--alakart-primary-green)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            <Mic size={20} />
          </button>

          {/* Send button */}
          <button
            type="button"
            onClick={() => void handleSend()}
            disabled={loading || (!file && !input.trim())}
            aria-label={file ? "Process medical report" : "Send message"}
            style={{
              width: 42,
              height: 42,
              border: "none",
              borderRadius: "50%",
              background: "var(--alakart-primary-green)",
              color: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor:
                loading || (!file && !input.trim())
                  ? "not-allowed"
                  : "pointer",
              opacity:
                loading || (!file && !input.trim()) ? 0.5 : 1,
              flexShrink: 0,
            }}
          >
            {loading ? <Loader2 size={20} /> : <Send size={20} />}
          </button>
        </div>
      </div>

      <style>
        {`
          @keyframes sita-spin {
            from {
              transform: rotate(0deg);
            }
            to {
              transform: rotate(360deg);
            }
          }

          @media (max-width: 480px) {
            .sita-chat-window {
              width: auto;
            }
          }
        `}
      </style>
    </div>
  );
}

