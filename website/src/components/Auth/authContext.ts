import { createContext, useContext } from "react";
import type { AuthFarmer, AuthSession } from "./authStorage";

export type AuthContextValue = {
  session: AuthSession | null;
  setSession: (farmer: AuthFarmer, token?: string | null) => void;
  updateFarmer: (farmer: AuthFarmer) => void;
  clearSession: () => void;
  setLanguagePreference: (language: string) => void;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider.");
  return context;
}
