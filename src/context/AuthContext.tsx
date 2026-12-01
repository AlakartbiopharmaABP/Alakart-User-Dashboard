import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { logout as logoutWithSupabase } from "../services/authService";
import i18n, {
  getLanguagePreferenceRevision,
  isSupportedLanguage,
} from "../i18n";

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!isMounted) return;

        if (error) {
          console.error("Auth session error:", error.message);
          setSession(null);
        } else {
          setSession(data.session);
        }

        setIsLoading(false);
      })
      .catch((error) => {
        if (!isMounted) return;
        console.error("Auth session error:", error);
        setSession(null);
        setIsLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!isMounted) return;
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

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      isAuthenticated: Boolean(session?.user),
      isLoading,
      signOut: logoutWithSupabase,
    }),
    [session, isLoading]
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
