import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { logout as logoutWithSupabase } from "../services/authService";
import {
  getDoshaProfile,
  type DoshaProfile,
} from "../services/doshaAssessment";
import i18n, {
  getLanguagePreferenceRevision,
  isSupportedLanguage,
} from "../i18n";

type DoshaAssessmentStatus =
  | "idle"
  | "loading"
  | "completed"
  | "incomplete"
  | "error";

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isPasswordRecovery: boolean;
  markPasswordRecovery: () => void;
  doshaAssessmentStatus: DoshaAssessmentStatus;
  doshaAssessmentError: string;
  retryDoshaAssessmentStatus: () => void;
  markDoshaAssessmentCompleted: (profile: DoshaProfile) => void;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const [doshaAssessmentState, setDoshaAssessmentState] = useState<{
    userId: string | null;
    status: DoshaAssessmentStatus;
    error: string;
  }>({ userId: null, status: "idle", error: "" });
  const [doshaAssessmentRetry, setDoshaAssessmentRetry] = useState(0);
  const sessionUserId = useRef<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!isMounted) return;

        if (error) {
          console.error("Auth session error:", error.message);
          sessionUserId.current = null;
          setSession(null);
        } else {
          sessionUserId.current = data.session?.user.id ?? null;
          setSession(data.session);
        }

        setIsLoading(false);
      })
      .catch((error) => {
        if (!isMounted) return;
        console.error("Auth session error:", error);
        sessionUserId.current = null;
        setSession(null);
        setIsLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!isMounted) return;
      if (event === "PASSWORD_RECOVERY") {
        setIsPasswordRecovery(Boolean(nextSession));
      } else if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
        setIsPasswordRecovery(false);
      }
      const nextUserId = nextSession?.user.id ?? null;
      if (sessionUserId.current !== nextUserId) {
        sessionUserId.current = nextUserId;
        setDoshaAssessmentState({
          userId: null,
          status: "idle",
          error: "",
        });
      }
      setSession(nextSession);
      setIsLoading(false);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const userId = session?.user.id;
    if (!userId) return;

    let isCurrent = true;

    void getDoshaProfile(userId)
      .then((profile) => {
        if (!isCurrent) return;
        setDoshaAssessmentState({
          userId,
          status: profile.primary_dosha ? "completed" : "incomplete",
          error: "",
        });
      })
      .catch((error: unknown) => {
        if (!isCurrent) return;
        console.error("Dosha assessment status load error:", error);
        setDoshaAssessmentState({
          userId,
          status: "error",
          error:
            error instanceof Error && error.message
              ? error.message
              : "Unable to verify your Dosha assessment. Please try again.",
        });
      });

    return () => {
      isCurrent = false;
    };
  }, [session?.user.id, doshaAssessmentRetry]);

  useEffect(() => {
    const userId = session?.user.id;
    if (!userId) return;

    let isCurrent = true;

    async function loadPreferredLanguage() {
      const requestRevision = getLanguagePreferenceRevision();
      const { data, error } = await supabase
        .from("user_profiles")
        .select("preferred_language")
        .eq("id", userId)
        .maybeSingle();

      if (!isCurrent || requestRevision !== getLanguagePreferenceRevision()) {
        return;
      }
      if (error) {
        console.error("Profile language load error:", error.message);
        return;
      }

      const language = data?.preferred_language;
      if (!isSupportedLanguage(language)) return;

      try {
        await i18n.changeLanguage(language);
        window.localStorage.setItem("user-language", language);
      } catch (languageError) {
        console.error("Unable to apply the profile language preference:", languageError);
      }
    }

    void loadPreferredLanguage().catch((error: unknown) => {
      if (isCurrent) {
        console.error("Profile language load error:", error);
      }
    });

    return () => {
      isCurrent = false;
    };
  }, [session?.user.id]);

  const currentUserId = session?.user.id ?? null;
  const doshaAssessmentStatus =
    currentUserId && doshaAssessmentState.userId !== currentUserId
      ? "loading"
      : doshaAssessmentState.status;

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      isAuthenticated: Boolean(session?.user),
      isLoading,
      isPasswordRecovery,
      markPasswordRecovery: () => setIsPasswordRecovery(true),
      doshaAssessmentStatus,
      doshaAssessmentError:
        doshaAssessmentState.userId === currentUserId
          ? doshaAssessmentState.error
          : "",
      retryDoshaAssessmentStatus: () => {
        if (currentUserId) {
          setDoshaAssessmentState({
            userId: currentUserId,
            status: "loading",
            error: "",
          });
        }
        setDoshaAssessmentRetry((current) => current + 1);
      },
      markDoshaAssessmentCompleted: (profile) => {
        if (!currentUserId) return;
        setDoshaAssessmentState({
          userId: currentUserId,
          status: profile.primary_dosha ? "completed" : "incomplete",
          error: "",
        });
      },
      signOut: logoutWithSupabase,
    }),
    [
      session,
      isLoading,
      isPasswordRecovery,
      doshaAssessmentStatus,
      doshaAssessmentState,
      currentUserId,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }

  return context;
}
