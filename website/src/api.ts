import { Capacitor } from "@capacitor/core";
import { getPersistedAuthToken } from "./components/Auth/authStorage";

export type ApiEnvironment =
  | "web-dev"
  | "android-emulator"
  | "android-device"
  | "production";

export interface ResolvedApiConfig {
  baseUrl: string;
  environment: ApiEnvironment;
  configError: string | null;
}

const RAW_VITE_API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "")
  .trim()
  .replace(/\/+$/, "");

function isLoopbackHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower === "localhost" ||
    lower === "127.0.0.1" ||
    lower === "::1" ||
    lower === "[::1]"
  );
}

function isPrivateLanHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (lower === "10.0.2.2" || lower.endsWith(".local")) {
    return true;
  }
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(lower)) {
    return true;
  }
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(lower)) {
    return true;
  }
  const match172 = /^172\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(lower);
  if (match172) {
    const secondOctet = Number(match172[1]);
    return secondOctet >= 16 && secondOctet <= 31;
  }
  return false;
}

export function isNativePlatform(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  try {
    if (Capacitor.isNativePlatform()) {
      return true;
    }
    if (Capacitor.getPlatform() !== "web") {
      return true;
    }
  } catch {
    // Fall through to the window-global / protocol heuristics below.
  }
  const capacitor = (
    window as unknown as {
      Capacitor?: { isNativePlatform?: () => boolean };
    }
  ).Capacitor;

  return (
    capacitor?.isNativePlatform?.() === true ||
    window.location.protocol === "capacitor:"
  );
}

function isCapacitorNativePlatform(): boolean {
  return isNativePlatform();
}

export const BACKEND_NOT_REACHABLE_MESSAGE =
  "Backend server not reachable — continue in Guest Mode or configure live API URL";

export interface BackendConfigState {
  isNative: boolean;
  isReachableConfig: boolean;
  baseUrl: string;
  environment: ApiEnvironment;
  configError: string | null;
  userMessage: string | null;
}

/**
 * Static (build-time URL) reachability check for the login UI.
 * On native Android this reports "not reachable" when VITE_API_BASE_URL
 * is unset, invalid, or points at localhost on a real device — the cases
 * where Email OTP / username login can never succeed from the APK.
 */
export function getBackendConfigState(): BackendConfigState {
  const { baseUrl, environment, configError } = resolveApiConfig();
  const isNative = isNativePlatform();
  const isReachableConfig = !configError && Boolean(baseUrl);
  return {
    isNative,
    isReachableConfig,
    baseUrl,
    environment,
    configError,
    userMessage: isReachableConfig
      ? null
      : configError
        ? `${BACKEND_NOT_REACHABLE_MESSAGE}. ${configError} You can continue in Guest Mode — core features stay available.`
        : `${BACKEND_NOT_REACHABLE_MESSAGE}.`,
  };
}

function isAndroidEmulatorAgent(): boolean {
  if (typeof navigator === "undefined") {
    return false;
  }
  return /sdk_gphone|emulator|android sdk built for|genymotion/i.test(
    navigator.userAgent
  );
}

function parseUrlSafely(rawUrl: string): URL | null {
  try {
    return new URL(rawUrl);
  } catch {
    return null;
  }
}

export function resolveApiConfig(): ResolvedApiConfig {
  const isNative = isCapacitorNativePlatform();

  if (isNative) {
    const isEmulator = isAndroidEmulatorAgent();

    if (RAW_VITE_API_BASE_URL) {
      const parsed = parseUrlSafely(RAW_VITE_API_BASE_URL);
      if (!parsed) {
        return {
          baseUrl: "",
          environment: isEmulator ? "android-emulator" : "android-device",
          configError:
            "VITE_API_BASE_URL is not a valid URL. Set a valid LAN IP (dev) or HTTPS backend URL and rebuild.",
        };
      }

      if (isLoopbackHost(parsed.hostname)) {
        if (isEmulator) {
          parsed.hostname = "10.0.2.2";
          return {
            baseUrl: parsed.origin,
            environment: "android-emulator",
            configError: null,
          };
        }

        return {
          baseUrl: "",
          environment: "android-device",
          configError:
            "Backend URL is configured as localhost, which points to this Android device rather than your computer. Set VITE_API_BASE_URL to your development machine's LAN IP (local testing) or an HTTPS API URL before building. You can continue in Guest Mode meanwhile.",
        };
      }

      const isLocalTarget = isPrivateLanHost(parsed.hostname);
      if (import.meta.env.PROD && parsed.protocol === "http:" && !isLocalTarget) {
        return {
          baseUrl: "",
          environment: "production",
          configError:
            "Insecure HTTP API URLs are not allowed for production backends. Configure an HTTPS VITE_API_BASE_URL.",
        };
      }

      return {
        baseUrl: RAW_VITE_API_BASE_URL,
        environment: isLocalTarget
          ? isEmulator
            ? "android-emulator"
            : "android-device"
          : "production",
        configError: null,
      };
    }

    if (isEmulator) {
      return {
        baseUrl: "http://10.0.2.2:5000",
        environment: "android-emulator",
        configError: null,
      };
    }

    return {
      baseUrl: "",
      environment: "android-device",
      configError:
        "No backend URL is configured for this Android device. Set VITE_API_BASE_URL to your computer's LAN IP (for local testing) or an HTTPS backend URL before building. You can continue in Guest Mode meanwhile.",
    };
  }

  // Web environment (local Vite dev/preview or deployed HTTPS web app)
  const pageProtocol =
    typeof window !== "undefined" ? window.location.protocol : "http:";
  const pageHostname =
    typeof window !== "undefined" && window.location.hostname
      ? window.location.hostname
      : "localhost";
  const pageOrigin =
    typeof window !== "undefined" ? window.location.origin : "";
  const pageIsHttps = pageProtocol === "https:";
  const isLocalPage =
    isLoopbackHost(pageHostname) || isPrivateLanHost(pageHostname);
  const isWebProduction = import.meta.env.PROD && !isLocalPage;

  if (RAW_VITE_API_BASE_URL) {
    const parsed = parseUrlSafely(RAW_VITE_API_BASE_URL);
    if (!parsed) {
      return {
        baseUrl: "",
        environment: isWebProduction ? "production" : "web-dev",
        configError:
          "VITE_API_BASE_URL is invalid. Configure a valid URL (HTTPS in production).",
      };
    }

    if ((pageIsHttps || isWebProduction) && parsed.protocol !== "https:") {
      if (isLoopbackHost(parsed.hostname) && pageOrigin.startsWith("https://")) {
        return {
          baseUrl: pageOrigin,
          environment: "production",
          configError: null,
        };
      }
      return {
        baseUrl: "",
        environment: "production",
        configError:
          "Insecure HTTP backend URLs cannot be used in a production/HTTPS deployment. Configure an HTTPS VITE_API_BASE_URL.",
      };
    }

    if (
      isLoopbackHost(parsed.hostname) &&
      !isLoopbackHost(pageHostname) &&
      !pageIsHttps
    ) {
      parsed.hostname = pageHostname;
      return {
        baseUrl: parsed.origin,
        environment: "web-dev",
        configError: null,
      };
    }

    return {
      baseUrl: RAW_VITE_API_BASE_URL,
      environment: isWebProduction ? "production" : "web-dev",
      configError: null,
    };
  }

  if (pageIsHttps || isWebProduction) {
    return {
      baseUrl: pageOrigin,
      environment: "production",
      configError: null,
    };
  }

  return {
    baseUrl: `http://${pageHostname}:5000`,
    environment: "web-dev",
    configError: null,
  };
}

export function buildApiUrl(endpointPath: string): string {
  const { baseUrl, configError } = resolveApiConfig();
  if (configError || !baseUrl) {
    throw new Error(
      configError ||
        "AYVAM AI backend URL is not configured for this environment."
    );
  }
  const normalizedPath = endpointPath.startsWith("/")
    ? endpointPath
    : `/${endpointPath}`;
  return `${baseUrl}${normalizedPath}`;
}

export function apiFetch(
  input: RequestInfo | URL,
  init: RequestInit = {}
): Promise<Response> {
  const headers = new Headers(init.headers);
  const token = getPersistedAuthToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  return fetch(input, { ...init, headers });
}

export function formatBackendError(
  error: unknown,
  fallbackActionMessage: string
): string {
  if (error instanceof DOMException && error.name === "AbortError") {
    return "The request to the AYVAM AI backend timed out. Please try again.";
  }

  const rawMessage =
    error instanceof Error ? error.message : String(error ?? "");

  const isNetworkFailure =
    error instanceof TypeError ||
    /failed to fetch|networkerror|load failed|network request failed/i.test(
      rawMessage
    );

  if (isNetworkFailure) {
    const { baseUrl, environment, configError } = resolveApiConfig();
    if (configError) {
      return configError;
    }
    if (environment === "android-device") {
      return `Unable to reach the AYVAM AI backend at ${baseUrl}. Make sure the backend server is running and this phone is on the same network.`;
    }
    if (environment === "android-emulator") {
      return `Unable to reach the AYVAM AI backend from the Android emulator (${baseUrl}). Make sure the backend server is running on your computer.`;
    }
    return `Unable to connect to the AYVAM AI backend (${baseUrl}). Please verify the backend server is running and reachable.`;
  }

  return rawMessage || fallbackActionMessage;
}
