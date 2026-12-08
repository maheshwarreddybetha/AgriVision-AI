import { useEffect, useState, type FormEvent } from "react";
import { apiFetch, buildApiUrl, formatBackendError } from "../api";
import AlertsDashboard from "./AlertsDashboard";

type AlertCategory = "weather" | "disease" | "dailyReports" | "reminders";
type AlertFrequency = "immediate" | "daily" | "weekly";
type Preferences = {
  enabled: boolean;
  phoneNumber: string;
  frequency: AlertFrequency;
  categories: AlertCategory[];
  language: "en" | "te" | "hi" | "ta";
};
type AlertFarm = {
  id: number;
  name: string;
  crop: string;
  district: string;
  latitude: number | null;
  longitude: number | null;
};
type Props = {
  farmerId: string;
  darkMode: boolean;
  farms: AlertFarm[];
  language: string;
  onClose: () => void;
};

const countryCodes = [
  { code: "+91", country: "India" },
  { code: "+1", country: "United States / Canada" },
  { code: "+44", country: "United Kingdom" },
  { code: "+61", country: "Australia" },
  { code: "+971", country: "United Arab Emirates" },
];

const categoryOptions: {
  id: AlertCategory;
  label: string;
  description: string;
}[] = [
  {
    id: "weather",
    label: "Pre-Spray Weather Warnings",
    description: "Rain threshold and sustained humidity alerts for farm conditions.",
  },
  {
    id: "disease",
    label: "Outbreak Alerts (30km Radius)",
    description: "Nearby anonymized disease clusters with at least 3 recent reports.",
  },
  {
    id: "dailyReports",
    label: "Daily farm reports",
    description: "A concise summary of farm conditions and activities.",
  },
  {
    id: "reminders",
    label: "Fertilizer and irrigation reminders",
    description: "Scheduled farm tasks and timely reminders.",
  },
];

const emptyPreferences: Preferences = {
  enabled: false,
  phoneNumber: "",
  frequency: "immediate",
  categories: [],
  language: "en",
};

function splitPhoneNumber(phoneNumber: string) {
  const matchingCode = countryCodes
    .map((option) => option.code)
    .sort((left, right) => right.length - left.length)
    .find((code) => phoneNumber.startsWith(code));
  const countryCode = matchingCode || "+91";
  return {
    countryCode,
    localNumber: matchingCode
      ? phoneNumber.slice(matchingCode.length).replace(/\D/g, "")
      : phoneNumber.replace(/\D/g, ""),
  };
}

export default function WhatsAppAlertsModal({
  farmerId,
  darkMode,
  farms,
  language: activeLanguage,
  onClose,
}: Props) {
  const [preferences, setPreferences] = useState<Preferences>(emptyPreferences);
  const [countryCode, setCountryCode] = useState("+91");
  const [localNumber, setLocalNumber] = useState("");
  const [optInConsent, setOptInConsent] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [notice, setNotice] = useState<{
    kind: "success" | "error";
    message: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    const loadPreferences = async () => {
      try {
        const response = await apiFetch(
          buildApiUrl(
            `/api/whatsapp/settings/${encodeURIComponent(farmerId)}`
          ),
          { credentials: "include" }
        );
        const data = await response.json();
        if (!response.ok || !data.success) {
          throw new Error(data.message || "Unable to load WhatsApp settings.");
        }
        if (!active) return;
        const loaded = data.preferences as Preferences;
        loaded.language =
          ["en", "te", "hi", "ta"].includes(loaded.language)
            ? loaded.language
            : ["en", "te", "hi", "ta"].includes(activeLanguage)
              ? (activeLanguage as Preferences["language"])
              : "en";
        const phone = splitPhoneNumber(loaded.phoneNumber || "");
        setPreferences(loaded);
        setCountryCode(phone.countryCode);
        setLocalNumber(phone.localNumber);
        setOptInConsent(Boolean(loaded.enabled));
      } catch (error) {
        if (active) {
          setNotice({
            kind: "error",
            message: formatBackendError(
              error,
              "Unable to load WhatsApp settings."
            ),
          });
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void loadPreferences();
    return () => {
      active = false;
    };
  }, [farmerId, activeLanguage]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(null), 6000);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const updatePreferences = (update: Partial<Preferences>) => {
    setPreferences((current) => ({ ...current, ...update }));
    setIsDirty(true);
    setNotice(null);
  };

  const savePreferences = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const phoneNumber = `${countryCode}${localNumber.replace(/\D/g, "")}`;
    if (preferences.enabled && !optInConsent) {
      setNotice({
        kind: "error",
        message: "Confirm your consent before enabling WhatsApp alerts.",
      });
      return;
    }
    setIsSaving(true);
    setNotice(null);
    try {
      const response = await apiFetch(buildApiUrl("/api/whatsapp/toggle-alerts"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled: preferences.enabled,
          phoneNumber: localNumber ? phoneNumber : "",
          frequency: preferences.frequency,
          categories: preferences.categories,
          language: preferences.language,
          optInConsent,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to save WhatsApp settings.");
      }
      setPreferences(data.preferences);
      setIsDirty(false);
      setNotice({ kind: "success", message: data.message });
    } catch (error) {
      setNotice({
        kind: "error",
        message: formatBackendError(error, "Unable to save WhatsApp settings."),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const sendTestAlert = async () => {
    setIsSendingTest(true);
    setNotice(null);
    try {
      const response = await apiFetch(
        buildApiUrl("/api/whatsapp/send-test-alert"),
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
        }
      );
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to send a test alert.");
      }
      setNotice({ kind: "success", message: data.message });
    } catch (error) {
      setNotice({
        kind: "error",
        message: formatBackendError(error, "Unable to send a test alert."),
      });
    } finally {
      setIsSendingTest(false);
    }
  };

  const cardClass =
    "rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900";
  const labelClass =
    "mb-2 block text-sm font-semibold text-slate-800 dark:text-slate-100";
  const controlClass =
    "w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-800 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:ring-emerald-950";

  return (
    <div
      className={`fixed inset-0 z-[2100] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm ${
        darkMode ? "dark" : ""
      }`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="whatsapp-alerts-title"
        className="my-auto max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-white/50 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-950 sm:p-8"
      >
        <header className="mb-6 flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              Farm notifications
            </p>
            <h2
              id="whatsapp-alerts-title"
              className="mt-1 text-2xl font-bold text-slate-900 dark:text-white"
            >
              WhatsApp Alerts
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Choose what AYVAM AI can send to your WhatsApp.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close WhatsApp alerts settings"
            onClick={onClose}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-xl text-slate-500 transition hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            ×
          </button>
        </header>

        {isLoading ? (
          <p role="status" className="py-10 text-center text-slate-500">
            Loading notification settings…
          </p>
        ) : (
          <form onSubmit={(event) => void savePreferences(event)}>
            <div className={cardClass}>
              <label className="flex cursor-pointer items-center justify-between gap-4">
                <span>
                  <span className="block font-semibold text-slate-900 dark:text-white">
                    Enable WhatsApp Farm Alerts
                  </span>
                  <span className="mt-1 block text-sm text-slate-500 dark:text-slate-400">
                    Turn notifications on or off at any time.
                  </span>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  aria-label="Enable WhatsApp Farm Alerts"
                  checked={preferences.enabled}
                  onChange={(event) => {
                    updatePreferences({ enabled: event.target.checked });
                    if (!event.target.checked) setOptInConsent(false);
                  }}
                  className="h-5 w-5 accent-emerald-600"
                />
              </label>

              <div className="mt-5 grid gap-3 sm:grid-cols-[minmax(150px,0.8fr)_2fr]">
                <div>
                  <label htmlFor="whatsapp-country-code" className={labelClass}>
                    Country code
                  </label>
                  <select
                    id="whatsapp-country-code"
                    value={countryCode}
                    onChange={(event) => {
                      setCountryCode(event.target.value);
                      setIsDirty(true);
                    }}
                    className={controlClass}
                  >
                    {countryCodes.map((option) => (
                      <option key={option.code} value={option.code}>
                        {option.code} {option.country}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="whatsapp-phone" className={labelClass}>
                    WhatsApp phone number
                  </label>
                  <input
                    id="whatsapp-phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    placeholder="9876543210"
                    value={localNumber}
                    onChange={(event) => {
                      setLocalNumber(
                        event.target.value.replace(/\D/g, "").slice(0, 14)
                      );
                      setIsDirty(true);
                    }}
                    className={controlClass}
                  />
                </div>

                <div className="mt-5">
                  <label htmlFor="whatsapp-language" className={labelClass}>
                    Language Preference for WhatsApp
                  </label>
                  <select
                    id="whatsapp-language"
                    value={preferences.language}
                    onChange={(event) =>
                      updatePreferences({
                        language: event.target.value as Preferences["language"],
                      })
                    }
                    className={controlClass}
                  >
                    <option value="en">English</option>
                    <option value="te">తెలుగు — Telugu</option>
                    <option value="hi">हिन्दी — Hindi</option>
                    <option value="ta">தமிழ் — Tamil</option>
                  </select>
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Include a reachable number. We combine it with the selected country code.
              </p>

              <div className="mt-5">
                <label htmlFor="whatsapp-frequency" className={labelClass}>
                  Preferred alert frequency
                </label>
                <select
                  id="whatsapp-frequency"
                  value={preferences.frequency}
                  onChange={(event) =>
                    updatePreferences({
                      frequency: event.target.value as AlertFrequency,
                    })
                  }
                  className={controlClass}
                >
                  <option value="immediate">Immediately</option>
                  <option value="daily">Daily digest</option>
                  <option value="weekly">Weekly summary</option>
                </select>
              </div>
            </div>

            <fieldset className={`${cardClass} mt-4`}>
              <legend className="px-1 text-sm font-semibold text-slate-900 dark:text-white">
                Alert categories
              </legend>
              <div className="mt-2 space-y-4">
                {categoryOptions.map((option) => (
                  <label
                    key={option.id}
                    className="flex cursor-pointer items-start gap-3"
                  >
                    <input
                      type="checkbox"
                      checked={preferences.categories.includes(option.id)}
                      onChange={(event) => {
                        const categories = event.target.checked
                          ? [...preferences.categories, option.id]
                          : preferences.categories.filter(
                              (category) => category !== option.id
                            );
                        updatePreferences({ categories });
                      }}
                      className="mt-1 h-4 w-4 accent-emerald-600"
                    />
                    <span>
                      <span className="block text-sm font-semibold text-slate-800 dark:text-slate-100">
                        {option.label}
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                        {option.description}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <AlertsDashboard farmerId={farmerId} farms={farms} />

            <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl px-1 py-2 text-sm text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={optInConsent}
                onChange={(event) => {
                  setOptInConsent(event.target.checked);
                  setIsDirty(true);
                }}
                className="mt-0.5 h-4 w-4 accent-emerald-600"
              />
              <span>
                I agree to receive the selected farm alerts on WhatsApp. I can
                opt out at any time.
              </span>
            </label>

            <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5 dark:border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={isSaving || !isDirty}
                className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSaving ? "Saving…" : "Save preferences"}
              </button>
              <button
                type="button"
                disabled={
                  isSendingTest ||
                  isDirty ||
                  !preferences.enabled ||
                  !preferences.phoneNumber
                }
                onClick={() => void sendTestAlert()}
                className="rounded-xl border border-emerald-700 px-5 py-2.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-emerald-500 dark:text-emerald-200 dark:hover:bg-emerald-950/50"
              >
                {isSendingTest
                  ? "Sending…"
                  : "Send Test WhatsApp Alert"}
              </button>
            </div>
          </form>
        )}
      </section>
      {notice && (
        <div
          role={notice.kind === "error" ? "alert" : "status"}
          aria-live={notice.kind === "error" ? "assertive" : "polite"}
          className={`fixed bottom-5 right-5 z-[2201] flex max-w-sm items-start gap-3 rounded-xl px-4 py-3 text-sm shadow-xl ${
            notice.kind === "error"
              ? "bg-rose-700 text-white"
              : "bg-emerald-700 text-white"
          }`}
        >
          <span>{notice.message}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setNotice(null)}
            className="ml-auto -mt-1 text-lg leading-6 opacity-80 hover:opacity-100"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}
