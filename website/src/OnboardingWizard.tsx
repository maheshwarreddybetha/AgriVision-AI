import {
  GoogleAuthProvider,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signInWithPopup,
  type ConfirmationResult,
  type User,
} from "firebase/auth";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { buildApiUrl } from "./api";
import { firebaseAuth, isFirebaseConfigured } from "./firebase";

export type OnboardingLanguage = {
  code: string;
  label: string;
};

export type OnboardingProfile = {
  name: string;
  username: string;
  language: string;
  location: {
    country: string;
    state: string;
    district: string;
    block: string;
    village: string;
    locality: string;
    latitude: number | null;
    longitude: number | null;
  };
};

type FarmerSession = {
  id: string;
  name: string;
  username: string;
  email: string | null;
  mobile: string | null;
  language: string;
  farmLocation: Record<string, unknown>;
  createdAt: string;
};

type Props = {
  languages: OnboardingLanguage[];
  initialLanguage: string;
  darkMode: boolean;
  onLanguageChange: (language: string) => void;
  onComplete: (farmer: FarmerSession, profile: OnboardingProfile) => void;
  onExistingLogin: () => void;
  onDismiss: () => void;
};

type LocationLevel = "state" | "district" | "block" | "village";
type LocationOptions = Record<LocationLevel, string[]>;
type FormLocation = OnboardingProfile["location"];

const emptyOptions: LocationOptions = {
  state: [],
  district: [],
  block: [],
  village: [],
};

const emptyLocation: FormLocation = {
  country: "India",
  state: "",
  district: "",
  block: "",
  village: "",
  locality: "",
  latitude: null,
  longitude: null,
};

function messageForFirebaseError(error: unknown) {
  const code =
    error && typeof error === "object" && "code" in error
      ? String(error.code)
      : "";
  const messages: Record<string, string> = {
    "auth/popup-closed-by-user": "Google sign-in was cancelled.",
    "auth/popup-blocked": "Allow pop-ups for AYVAM AI, then try again.",
    "auth/invalid-phone-number": "Enter a valid phone number in international format, such as +91 9876543210.",
    "auth/too-many-requests": "Too many attempts. Please wait before trying again.",
    "auth/invalid-verification-code": "That OTP is incorrect. Check it and try again.",
    "auth/code-expired": "That OTP has expired. Request a new code.",
    "auth/captcha-check-failed": "Phone verification could not be completed. Refresh and try again.",
    "auth/operation-not-allowed": "Enable this sign-in method in Firebase Authentication settings.",
    "auth/unauthorized-domain": "Add this app domain to Firebase Authentication's authorized domains.",
    "auth/network-request-failed": "Network error. Check your connection and try again.",
  };
  return messages[code] || "Sign-in failed. Please try again.";
}

function normalizeText(value: string) {
  return value.trim().toLocaleLowerCase().replace(/\s+/g, " ");
}

function matchOption(options: string[], candidate: string) {
  const target = normalizeText(candidate);
  if (!target) return "";
  return (
    options.find((option) => normalizeText(option) === target) ||
    options.find((option) => {
      const current = normalizeText(option);
      return current.startsWith(`${target} `) || target.startsWith(`${current} `);
    }) ||
    ""
  );
}

export default function OnboardingWizard({
  languages,
  initialLanguage,
  darkMode,
  onLanguageChange,
  onComplete,
  onExistingLogin,
  onDismiss,
}: Props) {
  const [step, setStep] = useState(0);
  const [language, setLanguage] = useState(initialLanguage);
  const [user, setUser] = useState<User | null>(null);
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [email, setEmail] = useState("");
  const [emailOtp, setEmailOtp] = useState("");
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [emailVerificationToken, setEmailVerificationToken] = useState("");
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
  const [recaptcha, setRecaptcha] = useState<RecaptchaVerifier | null>(null);
  const recaptchaContainerId = `ayvam-recaptcha-${useId().replace(/:/g, "")}`;
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [usernameStatus, setUsernameStatus] = useState<
    "idle" | "checking" | "available" | "taken" | "error"
  >("idle");
  const [location, setLocation] = useState<FormLocation>(emptyLocation);
  const [options, setOptions] = useState<LocationOptions>(emptyOptions);
  const [isLoadingLocations, setIsLoadingLocations] = useState(true);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isSendingEmailOtp, setIsSendingEmailOtp] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const usernameValid = /^[a-z0-9_]{3,24}$/.test(username);
  const canContinueUsername =
    usernameValid &&
    usernameStatus === "available" &&
    password.length >= 8 &&
    password.length <= 128 &&
    password === passwordConfirmation;
  const canCompleteLocation =
    Boolean(
      location.country &&
        location.state &&
        location.district &&
        location.block &&
        location.village
    );

  const fetchLocationOptions = useCallback(async (
    level: LocationLevel,
    parent: Partial<FormLocation>
  ) => {
    const params = new URLSearchParams({ level });
    if (parent.state) params.set("state", parent.state);
    if (parent.district) params.set("district", parent.district);
    if (parent.block) params.set("block", parent.block);
    const response = await fetch(
      buildApiUrl(`/api/locations/india?${params.toString()}`)
    );
    const data = await response.json();
    if (!response.ok || !data.success || !Array.isArray(data.options)) {
      throw new Error(data.message || "Unable to load location options.");
    }
    return data.options as string[];
  }, []);

  useEffect(() => {
    if (step !== 3) return;
    let active = true;
    fetchLocationOptions("state", emptyLocation)
      .then((states) => {
        if (active) setOptions((current) => ({ ...current, state: states }));
      })
      .catch((locationError: unknown) => {
        if (active) {
          setError(
            locationError instanceof Error
              ? locationError.message
              : "Unable to load states."
          );
        }
      })
      .finally(() => {
        if (active) setIsLoadingLocations(false);
      });
    return () => {
      active = false;
    };
  }, [fetchLocationOptions, step]);

  useEffect(() => {
    if (!usernameValid) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setUsernameStatus("checking");
      try {
        const response = await fetch(buildApiUrl("/api/auth/check-username"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username }),
          signal: controller.signal,
        });
        const data = await response.json();
        if (!response.ok || !data.success) {
          throw new Error(data.message || "Username could not be checked.");
        }
        setUsernameStatus(data.available ? "available" : "taken");
      } catch {
        if (!controller.signal.aborted) {
          setUsernameStatus("error");
        }
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [username, usernameValid]);

  useEffect(() => {
    return () => {
      recaptchaRef.current?.clear();
      recaptchaRef.current = null;
    };
  }, []);

  const updateLocationOptions = async (
    level: LocationLevel,
    nextLocation: FormLocation
  ) => {
    setIsLoadingLocations(true);
    setError("");
    try {
      const values = await fetchLocationOptions(level, nextLocation);
      setOptions((current) => ({ ...current, [level]: values }));
    } catch (locationError) {
      setError(
        locationError instanceof Error
          ? locationError.message
          : "Unable to load location options."
      );
    } finally {
      setIsLoadingLocations(false);
    }
  };

  const selectState = (state: string) => {
    const next = { ...location, state, district: "", block: "", village: "" };
    setLocation(next);
    setOptions((current) => ({
      ...current,
      district: [],
      block: [],
      village: [],
    }));
    if (state) void updateLocationOptions("district", next);
  };

  const selectDistrict = (district: string) => {
    const next = { ...location, district, block: "", village: "" };
    setLocation(next);
    setOptions((current) => ({ ...current, block: [], village: [] }));
    if (district) void updateLocationOptions("block", next);
  };

  const selectBlock = (block: string) => {
    const next = { ...location, block, village: "" };
    setLocation(next);
    setOptions((current) => ({ ...current, village: [] }));
    if (block) void updateLocationOptions("village", next);
  };

  const continueWithGoogle = async () => {
    if (!firebaseAuth) {
      setError("Firebase is not configured for this app. See website/.env.example.");
      return;
    }
    setError("");
    setIsSubmitting(true);
    try {
      const result = await signInWithPopup(
        firebaseAuth,
        new GoogleAuthProvider()
      );
      acceptFirebaseUser(result.user);
    } catch (authError) {
      setError(messageForFirebaseError(authError));
    } finally {
      setIsSubmitting(false);
    }
  };

  const acceptFirebaseUser = (firebaseUser: User) => {
    setUser(firebaseUser);
    setEmailVerificationToken("");
    const displayName = firebaseUser.displayName?.trim() || "";
    setName(displayName);
    const suggested = displayName
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 24);
    setUsername(suggested.length >= 3 ? suggested : "");
    setError("");
    setNotice("");
    setStep(2);
  };

  const sendPhoneOtp = async () => {
    if (!firebaseAuth) {
      setError("Firebase is not configured for this app. See website/.env.example.");
      return;
    }
    if (!/^\+[1-9]\d{7,14}$/.test(phone.trim())) {
      setError("Enter a phone number in international format, such as +91 9876543210.");
      return;
    }

    setError("");
    setNotice("");
    setIsSendingOtp(true);
    try {
      recaptchaRef.current?.clear();
      const verifier = new RecaptchaVerifier(firebaseAuth, recaptchaContainerId, {
        size: "invisible",
      });
      recaptchaRef.current = verifier;
      setRecaptcha(verifier);
      const result = await signInWithPhoneNumber(
        firebaseAuth,
        phone.trim(),
        verifier
      );
      setConfirmation(result);
      setNotice("Verification code sent. Check your phone.");
    } catch (authError) {
      setError(messageForFirebaseError(authError));
      recaptchaRef.current?.clear();
      recaptchaRef.current = null;
      setRecaptcha(null);
    } finally {
      setIsSendingOtp(false);
    }
  };

  const verifyPhoneOtp = async () => {
    if (!confirmation || !/^\d{6}$/.test(otp.trim())) {
      setError("Enter the 6-digit code sent to your phone.");
      return;
    }
    setError("");
    setIsSubmitting(true);
    try {
      const result = await confirmation.confirm(otp.trim());
      acceptFirebaseUser(result.user);
    } catch (authError) {
      setError(messageForFirebaseError(authError));
    } finally {
      setIsSubmitting(false);
    }
  };

  const sendEmailOtp = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("Enter a valid email address.");
      return;
    }

    setError("");
    setNotice("");
    setIsSendingEmailOtp(true);
    try {
      const response = await fetch(buildApiUrl("/api/auth/email-otp/request"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: normalizedEmail }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to send a verification email.");
      }
      setEmail(normalizedEmail);
      setEmailOtpSent(true);
      setEmailOtp("");
      const developmentCode = String(data.developmentCode || "");
      setNotice(
        developmentCode
          ? `${data.message} Local development OTP: ${developmentCode}`
          : data.message || "Verification code sent. Check your email."
      );
    } catch (emailError) {
      setError(
        emailError instanceof Error
          ? emailError.message
          : "Unable to send a verification email."
      );
    } finally {
      setIsSendingEmailOtp(false);
    }
  };

  const verifyEmailOtp = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^\d{6}$/.test(emailOtp.trim())) {
      setError("Enter the 6-digit code sent to your email.");
      return;
    }

    setError("");
    setIsSubmitting(true);
    try {
      const response = await fetch(buildApiUrl("/api/auth/email-otp/verify"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: normalizedEmail, code: emailOtp.trim() }),
      });
      const data = await response.json();
      if (!response.ok || !data.success || !data.verificationToken) {
        throw new Error(data.message || "Email verification failed.");
      }
      setEmailVerificationToken(data.verificationToken);
      setEmail(normalizedEmail);
      setName((current) => current || normalizedEmail.split("@")[0]);
      setUser(null);
      setNotice("Email verified. Continue setting up your farmer profile.");
      setStep(2);
    } catch (emailError) {
      setError(
        emailError instanceof Error
          ? emailError.message
          : "Email verification failed."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const requestCurrentLocation = async () => {
    if (!navigator.geolocation) {
      setError("Location access is not available in this browser.");
      return;
    }
    setError("");
    setNotice("");
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const response = await fetch(
            buildApiUrl(
              `/api/locations/reverse?latitude=${encodeURIComponent(
                coords.latitude
              )}&longitude=${encodeURIComponent(coords.longitude)}`
            )
          );
          const data = await response.json();
          if (!response.ok || !data.success) {
            throw new Error(data.message || "Could not look up your location.");
          }

          const address = data.location?.address || {};
          const stateName = String(address.state || "");
          const state = matchOption(options.state, stateName);
          if (!state) {
            setNotice(
              "GPS found your location, but its state was not in the postal directory. Please choose it from the list."
            );
            setLocation((current) => ({
              ...current,
              latitude: coords.latitude,
              longitude: coords.longitude,
            }));
            return;
          }

          const nextState = {
            ...emptyLocation,
            locality: String(
              address.neighbourhood || address.suburb || address.road || ""
            ),
            state,
            latitude: coords.latitude,
            longitude: coords.longitude,
          };
          setLocation(nextState);
          const districts = await fetchLocationOptions("district", nextState);
          setOptions((current) => ({
            ...current,
            district: districts,
            block: [],
            village: [],
          }));

          const districtName = String(
            address.state_district ||
              address.district ||
              address.county ||
              ""
          );
          const district = matchOption(districts, districtName);
          if (!district) {
            setNotice(
              `GPS selected ${state}. Select the matching district to continue.`
            );
            return;
          }

          const nextDistrict = { ...nextState, district };
          setLocation(nextDistrict);
          const blocks = await fetchLocationOptions("block", nextDistrict);
          setOptions((current) => ({ ...current, block: blocks }));
          setNotice(`GPS selected ${state} and ${district}. Confirm the remaining location fields.`);
        } catch (locationError) {
          setError(
            locationError instanceof Error
              ? locationError.message
              : "Unable to resolve your location."
          );
        } finally {
          setIsLocating(false);
        }
      },
      (geoError) => {
        setIsLocating(false);
        setError(
          geoError.code === geoError.PERMISSION_DENIED
            ? "Location permission was denied. You can select your location manually."
            : "Could not detect your location. You can select it manually."
        );
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
    );
  };

  const completeOnboarding = async () => {
    if ((!user && !emailVerificationToken) || !canCompleteLocation) return;
    setError("");
    setIsSubmitting(true);
    try {
      const profile: OnboardingProfile = {
        name: name.trim() || user?.displayName?.trim() || "AYVAM Farmer",
        username,
        language,
        location,
      };
      const registration = user
        ? {
            endpoint: "/api/auth/firebase-session",
            body: {
              idToken: await user.getIdToken(),
              name: profile.name,
              username: profile.username,
              password,
              language: profile.language,
              farmLocation: profile.location,
            },
          }
        : {
            endpoint: "/api/auth/email-register",
            body: {
              email: email.trim().toLowerCase(),
              verificationToken: emailVerificationToken,
              name: profile.name,
              username: profile.username,
              password,
              language: profile.language,
              farmLocation: profile.location,
            },
          };
      const response = await fetch(buildApiUrl(registration.endpoint), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(registration.body),
      });
      const data = await response.json();
      if (!response.ok || !data.success || !data.farmer) {
        throw new Error(data.message || "Unable to save your profile.");
      }

      localStorage.setItem("ayvam-onboarding-complete", "true");
      localStorage.setItem("ayvam-onboarding-profile", JSON.stringify(profile));
      onLanguageChange(language);
      onComplete(data.farmer as FarmerSession, profile);
    } catch (completionError) {
      setError(
        completionError instanceof Error
          ? completionError.message
          : "Unable to finish onboarding. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const nextStep = () => {
    setError("");
    setNotice("");
    setStep((current) => Math.min(current + 1, 3));
  };

  const backStep = () => {
    setError("");
    setNotice("");
    setStep((current) => Math.max(current - 1, 0));
  };

  const selectClass =
    "w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-800 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:ring-emerald-950";
  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:ring-emerald-950";

  return (
    <div
      className={`ayvam-onboarding fixed inset-0 z-[2000] flex items-center justify-center overflow-y-auto p-4 ${
        darkMode ? "dark" : ""
      }`}
    >
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" />
      <section
        aria-label="AYVAM AI onboarding"
        aria-live="polite"
        className="relative my-auto w-full max-w-3xl overflow-hidden rounded-3xl border border-white/60 bg-white shadow-2xl shadow-emerald-950/20 dark:border-slate-700 dark:bg-slate-950"
      >
        <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full bg-emerald-600 transition-all duration-500"
            style={{ width: `${((step + 1) / 4) * 100}%` }}
          />
        </div>
        <div className="flex items-center justify-between gap-4 px-6 pt-5 sm:px-9">
          <div className="flex items-center gap-3">
            <img
              src="/ayvam-ai-logo.png"
              alt=""
              className="h-11 w-11 rounded-xl object-contain"
            />
            <div>
              <p className="text-sm font-bold tracking-wide text-emerald-800 dark:text-emerald-300">
                AYVAM AI
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Farmer account setup
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Step {step + 1} of 4
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {Math.round(((step + 1) / 4) * 100)}% complete
            </p>
          </div>
        </div>

        <div key={step} className="ayvam-onboarding-step px-6 py-6 sm:px-9 sm:py-8">
          {step === 0 && (
            <div>
              <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                Welcome to AYVAM AI
              </p>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
                Choose your language
              </h1>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                Select the language you’re most comfortable using.
              </p>
              <div className="mt-6 grid max-h-[42vh] grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-3">
                {languages.map((option) => {
                  const selected = language === option.code;
                  return (
                    <button
                      key={option.code}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        setLanguage(option.code);
                        onLanguageChange(option.code);
                      }}
                      className={`rounded-2xl border p-4 text-left transition duration-200 hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md ${
                        selected
                          ? "border-emerald-600 bg-emerald-50 shadow-sm ring-2 ring-emerald-500/20 dark:border-emerald-400 dark:bg-emerald-950/50"
                          : "border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900"
                      }`}
                    >
                      <span className="block text-lg font-semibold text-slate-900 dark:text-white">
                        {option.label}
                      </span>
                      <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                        {option.code.toUpperCase()}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 1 && (
            <div>
              <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                Secure sign-in
              </p>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
                Choose how to continue
              </h1>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                Verify your email or phone before creating a new account.
              </p>

              {!isFirebaseConfigured && (
                <div className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                  Google and phone OTP need Firebase web settings. Configure the
                  <code className="mx-1 rounded bg-amber-100 px-1 dark:bg-amber-900">
                    VITE_FIREBASE_*
                  </code>
                  values from <code>website/.env.example</code>, then restart the app.
                  Email OTP is available when backend email delivery is configured.
                </div>
              )}

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={isSubmitting || !isFirebaseConfigured}
                  onClick={() => void continueWithGoogle()}
                  className="flex min-h-36 flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-5 text-center transition hover:border-emerald-500 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900"
                >
                  <span className="mb-3 grid h-12 w-12 place-items-center rounded-full bg-slate-100 text-xl font-bold text-blue-600 dark:bg-slate-800">
                    G
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    Continue with Google
                  </span>
                  <span className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Google account sign-in
                  </span>
                </button>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
                  <label
                    htmlFor="ayvam-onboarding-phone"
                    className="mb-2 block text-sm font-semibold text-slate-800 dark:text-slate-100"
                  >
                    Phone number
                  </label>
                  <input
                    id="ayvam-onboarding-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="+91 9876543210"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    className={inputClass}
                    disabled={Boolean(confirmation) || !isFirebaseConfigured}
                  />
                  {!confirmation ? (
                    <button
                      type="button"
                      disabled={isSendingOtp || !isFirebaseConfigured}
                      onClick={() => void sendPhoneOtp()}
                      className="mt-3 w-full rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isSendingOtp ? "Sending code…" : "Send OTP"}
                    </button>
                  ) : (
                    <>
                      <label
                        htmlFor="ayvam-onboarding-otp"
                        className="mb-2 mt-3 block text-sm font-semibold text-slate-800 dark:text-slate-100"
                      >
                        6-digit verification code
                      </label>
                      <input
                        id="ayvam-onboarding-otp"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        placeholder="123456"
                        value={otp}
                        onChange={(event) =>
                          setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))
                        }
                        className={inputClass}
                      />
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => void verifyPhoneOtp()}
                        className="mt-3 w-full rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-50"
                      >
                        {isSubmitting ? "Verifying…" : "Verify phone"}
                      </button>
                      <button
                        type="button"
                        className="mt-2 w-full text-sm font-medium text-emerald-700 hover:underline dark:text-emerald-300"
                        onClick={() => {
                          setConfirmation(null);
                          setOtp("");
                          setNotice("");
                          setError("");
                        }}
                      >
                        Change phone number
                      </button>
                    </>
                  )}
                  <div id={recaptchaContainerId} />
                  {recaptcha && (
                    <span className="sr-only">Phone verification challenge ready</span>
                  )}
                </div>
              </div>
              <p className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">
                Phone sign-in may send an SMS and incur carrier charges.
              </p>
              <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
                <label
                  htmlFor="ayvam-onboarding-email"
                  className="mb-2 block text-sm font-semibold text-slate-800 dark:text-slate-100"
                >
                  Verify with email
                </label>
                <input
                  id="ayvam-onboarding-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setEmailVerificationToken("");
                  }}
                  disabled={emailOtpSent}
                  className={inputClass}
                />
                {!emailOtpSent ? (
                  <button
                    type="button"
                    disabled={isSendingEmailOtp}
                    onClick={() => void sendEmailOtp()}
                    className="mt-3 w-full rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isSendingEmailOtp ? "Sending code…" : "Send email OTP"}
                  </button>
                ) : (
                  <>
                    <label
                      htmlFor="ayvam-onboarding-email-otp"
                      className="mb-2 mt-3 block text-sm font-semibold text-slate-800 dark:text-slate-100"
                    >
                      6-digit email verification code
                    </label>
                    <input
                      id="ayvam-onboarding-email-otp"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      placeholder="123456"
                      value={emailOtp}
                      onChange={(event) =>
                        setEmailOtp(event.target.value.replace(/\D/g, "").slice(0, 6))
                      }
                      className={inputClass}
                    />
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => void verifyEmailOtp()}
                      className="mt-3 w-full rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-50"
                    >
                      {isSubmitting ? "Verifying…" : "Verify email"}
                    </button>
                    <button
                      type="button"
                      className="mt-2 w-full text-sm font-medium text-emerald-700 hover:underline dark:text-emerald-300"
                      onClick={() => {
                        setEmailOtpSent(false);
                        setEmailOtp("");
                        setEmailVerificationToken("");
                        setNotice("");
                        setError("");
                      }}
                    >
                      Change email address
                    </button>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={onExistingLogin}
                className="mt-3 block w-full text-center text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-300"
              >
                Have an existing AYVAM username and password? Sign in
              </button>
            </div>
          )}

          {step === 2 && (
            <div>
              <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                Your farmer profile
              </p>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
                Choose a username
              </h1>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                Make it easy for your farming community to recognize you.
              </p>
              <div className="mx-auto mt-7 max-w-lg space-y-5">
                <div>
                  <label
                    htmlFor="ayvam-farmer-name"
                    className="mb-2 block text-sm font-semibold text-slate-800 dark:text-slate-100"
                  >
                    Your name
                  </label>
                  <input
                    id="ayvam-farmer-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    autoComplete="name"
                    maxLength={80}
                    placeholder="Farmer name"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label
                    htmlFor="ayvam-username"
                    className="mb-2 block text-sm font-semibold text-slate-800 dark:text-slate-100"
                  >
                    Username
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                      @
                    </span>
                    <input
                      id="ayvam-username"
                      value={username}
                      onChange={(event) =>
                      {
                        setUsername(
                          event.target.value
                            .toLowerCase()
                            .replace(/[^a-z0-9_]/g, "")
                            .slice(0, 24)
                        );
                        setUsernameStatus("idle");
                      }}
                      autoComplete="username"
                      maxLength={24}
                      placeholder="farmer_ramesh"
                      className={`${inputClass} pl-9`}
                    />
                  </div>
                  <div className="mt-2 flex min-h-5 items-center justify-between gap-3 text-xs">
                    <span className="text-slate-500 dark:text-slate-400">
                      3–24 characters: lowercase letters, numbers, underscores.
                    </span>
                    {usernameValid && (
                      <span
                        aria-live="polite"
                        className={
                          usernameStatus === "available"
                            ? "font-semibold text-emerald-700 dark:text-emerald-300"
                            : usernameStatus === "taken"
                              ? "font-semibold text-rose-600"
                              : "text-slate-500"
                        }
                      >
                        {usernameStatus === "checking"
                          ? "Checking…"
                          : usernameStatus === "available"
                            ? "Available"
                            : usernameStatus === "taken"
                              ? "Already taken"
                              : usernameStatus === "error"
                                ? "Could not check"
                                : ""}
                      </span>
                    )}
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="ayvam-new-password"
                    className="mb-2 block text-sm font-semibold text-slate-800 dark:text-slate-100"
                  >
                    Create a password for future username sign-in
                  </label>
                  <input
                    id="ayvam-new-password"
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={128}
                    placeholder="At least 8 characters"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label
                    htmlFor="ayvam-confirm-password"
                    className="mb-2 block text-sm font-semibold text-slate-800 dark:text-slate-100"
                  >
                    Confirm password
                  </label>
                  <input
                    id="ayvam-confirm-password"
                    type="password"
                    value={passwordConfirmation}
                    onChange={(event) =>
                      setPasswordConfirmation(event.target.value)
                    }
                    autoComplete="new-password"
                    maxLength={128}
                    placeholder="Enter the same password again"
                    className={inputClass}
                  />
                  {passwordConfirmation &&
                    password !== passwordConfirmation && (
                      <p className="mt-2 text-xs font-medium text-rose-600" role="alert">
                        Passwords do not match.
                      </p>
                    )}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div>
              <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                Personalize your experience
              </p>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
                Set your farm location
              </h1>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                Select each location from the lists. GPS may fill the state and district for you.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-emerald-50 p-4 dark:bg-emerald-950/30">
                <div>
                  <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                    Use your current location
                  </p>
                  <p className="mt-1 text-xs text-emerald-800/80 dark:text-emerald-300/80">
                    Coordinates are sent to OpenStreetMap to look up your area.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isLocating}
                  onClick={() => void requestCurrentLocation()}
                  className="rounded-xl border border-emerald-700 px-4 py-2.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-500 dark:text-emerald-200 dark:hover:bg-emerald-900/50"
                >
                  {isLocating ? "Finding location…" : "◎ Use Current Location"}
                </button>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <LocationSelect
                  label="Country"
                  value={location.country}
                  options={["India"]}
                  disabled={true}
                  className={selectClass}
                  onChange={() => undefined}
                />
                <LocationSelect
                  label="State"
                  value={location.state}
                  options={options.state}
                  placeholder="Select state"
                  disabled={isLoadingLocations}
                  className={selectClass}
                  onChange={selectState}
                />
                <LocationSelect
                  label="District"
                  value={location.district}
                  options={options.district}
                  placeholder="Select district"
                  disabled={!location.state || isLoadingLocations}
                  className={selectClass}
                  onChange={selectDistrict}
                />
                <LocationSelect
                  label="Mandal / Block"
                  value={location.block}
                  options={options.block}
                  placeholder="Select mandal / block"
                  disabled={!location.district || isLoadingLocations}
                  className={selectClass}
                  onChange={selectBlock}
                />
                <LocationSelect
                  label="Village / Post Office"
                  value={location.village}
                  options={options.village}
                  placeholder="Select village / post office"
                  disabled={!location.block || isLoadingLocations}
                  className={selectClass}
                  onChange={(village) =>
                    setLocation((current) => ({ ...current, village }))
                  }
                />
                <div>
                  <label
                    htmlFor="ayvam-locality"
                    className="mb-2 block text-sm font-semibold text-slate-800 dark:text-slate-100"
                  >
                    Street / Locality / Landmark (optional)
                  </label>
                  <input
                    id="ayvam-locality"
                    value={location.locality}
                    onChange={(event) =>
                      setLocation((current) => ({
                        ...current,
                        locality: event.target.value,
                      }))
                    }
                    maxLength={160}
                    placeholder="Near the local market"
                    className={inputClass}
                  />
                </div>
              </div>
            </div>
          )}

          {notice && (
            <p role="status" className="mt-5 rounded-xl bg-sky-50 px-4 py-3 text-sm text-sky-800 dark:bg-sky-950/50 dark:text-sky-200">
              {notice}
            </p>
          )}
          {error && (
            <p role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
              {error}
            </p>
          )}

          <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5 dark:border-slate-800">
            <div className="flex gap-2">
              {step > 0 && (
                <button
                  type="button"
                  onClick={backStep}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900"
                >
                  ← Back
                </button>
              )}
              {step === 0 && (
                <button
                  type="button"
                  onClick={onDismiss}
                  className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-900"
                >
                  Maybe later
                </button>
              )}
            </div>

            {step === 0 && (
              <button
                type="button"
                disabled={!language}
                onClick={nextStep}
                className="rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-900/15 transition hover:-translate-y-0.5 hover:bg-emerald-800 disabled:opacity-50"
              >
                Next →
              </button>
            )}
            {step === 2 && (
              <button
                type="button"
                disabled={!canContinueUsername || name.trim().length < 2}
                onClick={nextStep}
                className="rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-900/15 transition hover:-translate-y-0.5 hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next →
              </button>
            )}
            {step === 3 && (
              <button
                type="button"
                disabled={
                  (!user && !emailVerificationToken) ||
                  !canCompleteLocation ||
                  isSubmitting
                }
                onClick={() => void completeOnboarding()}
                className="rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-900/15 transition hover:-translate-y-0.5 hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSubmitting ? "Saving profile…" : "Finish and open dashboard →"}
              </button>
            )}
          </div>
          {step === 3 && isLoadingLocations && (
            <p className="mt-3 text-right text-xs text-slate-500" role="status">
              Loading location options…
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

function LocationSelect({
  label,
  value,
  options,
  placeholder,
  disabled,
  className,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  placeholder?: string;
  disabled: boolean;
  className: string;
  onChange: (value: string) => void;
}) {
  const id = `location-${label.toLowerCase().replace(/[^a-z]+/g, "-")}`;
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-2 block text-sm font-semibold text-slate-800 dark:text-slate-100"
      >
        {label}
      </label>
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className={className}
      >
        <option value="">{value || placeholder || "Select"}</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </div>
  );
}
