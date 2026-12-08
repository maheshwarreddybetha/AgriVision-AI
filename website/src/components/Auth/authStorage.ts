import type { FarmerLocation } from "./authValidation";

export type AuthFarmer = {
  id: string;
  name: string;
  username: string;
  email: string | null;
  mobile: string | null;
  language: string;
  farmLocation: FarmerLocation | Record<string, unknown>;
  createdAt: string;
};

export type AuthSession = {
  farmer: AuthFarmer;
  token: string | null;
  language: string;
};

type KeyValueStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export const AUTH_SESSION_KEY = "ayvam-auth-session";
export const AUTH_LANGUAGE_KEY = "ayvam-language";

export function getPersistedAuthToken() {
  if (typeof window === "undefined") return null;
  try {
    return createAuthSessionStorage(window.localStorage).read()?.token ?? null;
  } catch (error) {
    console.error("Could not read the saved AYVAM session token:", error);
    return null;
  }
}

function isFarmer(value: unknown): value is AuthFarmer {
  if (!value || typeof value !== "object") return false;
  const farmer = value as Partial<AuthFarmer>;
  return (
    typeof farmer.id === "string" &&
    typeof farmer.name === "string" &&
    typeof farmer.username === "string" &&
    typeof farmer.language === "string" &&
    Boolean(farmer.farmLocation) &&
    typeof farmer.farmLocation === "object"
  );
}

export function createAuthSessionStorage(storage: KeyValueStorage) {
  return {
    read(): AuthSession | null {
      try {
        const raw = storage.getItem(AUTH_SESSION_KEY);
        if (!raw) return null;
        const value: unknown = JSON.parse(raw);
        if (!value || typeof value !== "object") return null;
        const record = value as Record<string, unknown>;
        if (!isFarmer(record.farmer)) return null;
        return {
          farmer: record.farmer,
          token: typeof record.token === "string" ? record.token : null,
          language:
            typeof record.language === "string"
              ? record.language
              : record.farmer.language,
        };
      } catch {
        return null;
      }
    },
    write(session: AuthSession) {
      storage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
      storage.setItem(AUTH_LANGUAGE_KEY, session.language);
    },
    clear() {
      storage.removeItem(AUTH_SESSION_KEY);
    },
    writeLanguage(language: string) {
      storage.setItem(AUTH_LANGUAGE_KEY, language);
    },
  };
}
