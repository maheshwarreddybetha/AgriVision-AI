import {
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { AuthContext } from "./authContext";
import {
  createAuthSessionStorage,
  type AuthFarmer,
  type AuthSession,
} from "./authStorage";

function getSessionStorage() {
  if (typeof window === "undefined") return null;
  try {
    return createAuthSessionStorage(window.localStorage);
  } catch (error) {
    console.error("Could not access AYVAM account storage:", error);
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSessionState] = useState<AuthSession | null>(() =>
    getSessionStorage()?.read() ?? null
  );

  const setSession = useCallback(
    (farmer: AuthFarmer, token?: string | null) => {
      setSessionState((current) => {
        const next: AuthSession = {
          farmer,
          token:
            token ??
            (current?.farmer.id === farmer.id ? current.token : null),
          language: farmer.language || current?.language || "en",
        };
        try {
          getSessionStorage()?.write(next);
        } catch (error) {
          console.error("Could not persist the AYVAM account session:", error);
        }
        return next;
      });
    },
    []
  );

  const updateFarmer = useCallback((farmer: AuthFarmer) => {
    setSessionState((current) => {
      if (!current) return current;
      const next = { ...current, farmer, language: farmer.language || current.language };
      try {
        getSessionStorage()?.write(next);
      } catch (error) {
        console.error("Could not update the saved AYVAM profile:", error);
      }
      return next;
    });
  }, []);

  const clearSession = useCallback(() => {
    setSessionState(null);
    try {
      getSessionStorage()?.clear();
    } catch (error) {
      console.error("Could not clear the saved AYVAM account session:", error);
    }
  }, []);

  const setLanguagePreference = useCallback((language: string) => {
    try {
      getSessionStorage()?.writeLanguage(language);
      setSessionState((current) =>
        current ? { ...current, language } : current
      );
    } catch (error) {
      console.error("Could not save the selected AYVAM language:", error);
    }
  }, []);

  const value = useMemo(
    () => ({ session, setSession, updateFarmer, clearSession, setLanguagePreference }),
    [session, setSession, updateFarmer, clearSession, setLanguagePreference]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
