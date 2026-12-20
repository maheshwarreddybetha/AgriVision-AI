import { useCallback, useEffect, useState } from "react";
import {
  apiFetch,
  buildApiUrl,
  getBackendConfigState,
  BACKEND_NOT_REACHABLE_MESSAGE,
} from "../../api";
import { isFirebaseConfigured } from "../../firebase";
import OtpCodeInput from "./OtpCodeInput";
import { getLocalizedString } from "../../i18n/localize.ts";

/** Localized auth label with English fallback (core te/hi/ta use English UI too). */
function authLabel(language: string, key: string, fallback: string): string {
  return getLocalizedString(language, `auth.${key}`) || fallback;
}
import {
  getPhoneOtpSentNotice,
  getPhoneOtpStrings,
  getWhatsAppOtpStrings,
  isValidUsername,
  normalizePhoneNumber,
  onboardingLanguages,
  type PhoneOtpChannel,
} from "./authValidation";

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
    pincode: string;
    locality: string;
    latitude: number | null;
    longitude: number | null;
    crop: "Rice" | "Cotton" | "Chilli";
    landSize: number;
    landUnit: "acres" | "hectares";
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
  onComplete: (
    farmer: FarmerSession,
    profile: OnboardingProfile,
    sessionToken?: string
  ) => void;
  onExistingLogin: () => void;
  onDismiss: () => void;
  onContinueAsGuest?: () => void;
};

type LocationLevel = "state" | "district" | "block" | "village";
type AuthIntent = "signin" | "signup";
type AuthMethod = "email" | "phone" | "google";
type ProfileSection = "identity" | "farm";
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
  pincode: "",
  locality: "",
  latitude: null,
  longitude: null,
  crop: "Rice",
  landSize: 1,
  landUnit: "acres",
};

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
  onContinueAsGuest,
}: Props) {
  const [step, setStep] = useState(0);
  const [authIntent, setAuthIntent] = useState<AuthIntent>("signup");
  const [authMethod, setAuthMethod] = useState<AuthMethod>("email");
  const [profileSection, setProfileSection] =
    useState<ProfileSection>("identity");
  const [language, setLanguage] = useState(initialLanguage);
  const [phone, setPhone] = useState("");
  const [phoneOtpChannel, setPhoneOtpChannel] =
    useState<PhoneOtpChannel>("whatsapp");
  const [otp, setOtp] = useState("");
  const [phoneOtpSent, setPhoneOtpSent] = useState(false);
  const [phoneVerificationToken, setPhoneVerificationToken] = useState("");
  const [email, setEmail] = useState("");
  const [emailOtp, setEmailOtp] = useState("");
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [emailVerificationToken, setEmailVerificationToken] = useState("");
  const [resendCountdown, setResendCountdown] = useState(0);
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
  const backendState = getBackendConfigState();
  const backendUnavailable = backendState.isNative && !backendState.isReachableConfig;
  const continueAsGuest = useCallback(() => {
    try {
      localStorage.setItem("ayvam-guest-mode", "true");
      localStorage.setItem("ayvam-onboarding-dismissed", "true");
    } catch {
      // Guest entry must never depend on storage availability.
    }
    if (onContinueAsGuest) {
      onContinueAsGuest();
    } else {
      onDismiss();
    }
  }, [onContinueAsGuest, onDismiss]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const usernameValid = isValidUsername(username);
  const canContinueUsername =
    usernameValid &&
    usernameStatus === "available" &&
    password.length >= 8 &&
    password.length <= 128 &&
    password === passwordConfirmation;
  const canCompleteLocation = Boolean(
    location.country &&
      location.state &&
      location.district &&
      location.block &&
      location.village.trim() &&
      location.crop &&
      (location.landUnit === "acres" || location.landUnit === "hectares") &&
      Number.isFinite(location.landSize) &&
      location.landSize > 0
  );

  const fetchLocationOptions = useCallback(async (
    level: LocationLevel,
    parent: Partial<FormLocation>
  ) => {
    const params = new URLSearchParams({ level });
    if (parent.state) params.set("state", parent.state);
    if (parent.district) params.set("district", parent.district);
    if (parent.block) params.set("block", parent.block);
    const response = await apiFetch(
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
    if (resendCountdown <= 0) return;
    const timer = window.setTimeout(
      () => setResendCountdown((current) => Math.max(0, current - 1)),
      1000
    );
    return () => window.clearTimeout(timer);
  }, [resendCountdown]);

  useEffect(() => {
    if (!usernameValid) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setUsernameStatus("checking");
      try {
        const response = await apiFetch(
          buildApiUrl(
            `/api/auth/check-username?u=${encodeURIComponent(username)}`
          ),
          { signal: controller.signal }
        );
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
    const next = { ...location, state, district: "", block: "", village: "", pincode: "" };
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
    const next = { ...location, district, block: "", village: "", pincode: "" };
    setLocation(next);
    setOptions((current) => ({ ...current, block: [], village: [] }));
    if (district) void updateLocationOptions("block", next);
  };

  const selectBlock = (block: string) => {
    const next = { ...location, block, village: "" };
    setLocation(next);
  };

  const finishSignIn = (data: {
    farmer: FarmerSession;
    sessionToken?: string;
  }) => {
    const savedLocation = data.farmer.farmLocation || {};
    const savedCrop = savedLocation.crop;
    const profile: OnboardingProfile = {
      name: data.farmer.name,
      username: data.farmer.username,
      language: data.farmer.language || language,
      location: {
        country: String(savedLocation.country || "India"),
        state: String(savedLocation.state || ""),
        district: String(savedLocation.district || ""),
        block: String(savedLocation.block || ""),
        village: String(savedLocation.village || ""),
        pincode: String(savedLocation.pincode || ""),
        locality: String(savedLocation.locality || ""),
        latitude:
          typeof savedLocation.latitude === "number"
            ? savedLocation.latitude
            : null,
        longitude:
          typeof savedLocation.longitude === "number"
            ? savedLocation.longitude
            : null,
        crop:
          savedCrop === "Cotton" || savedCrop === "Chilli"
            ? savedCrop
            : "Rice",
        landSize:
          typeof savedLocation.landSize === "number" &&
          savedLocation.landSize > 0
            ? savedLocation.landSize
            : 1,
        landUnit: savedLocation.landUnit === "hectares" ? "hectares" : "acres",
      },
    };
    onLanguageChange(profile.language);
    onComplete(data.farmer, profile, data.sessionToken);
  };

  const sendPhoneOtp = async () => {
    if (backendUnavailable) {
      setError(
        `${BACKEND_NOT_REACHABLE_MESSAGE}. You can continue in Guest Mode below, or configure a live API URL and rebuild the app.`
      );
      return;
    }
    const normalizedPhone = normalizePhoneNumber(phone);
    if (!normalizedPhone) {
      setError("Enter a valid mobile number, such as +91 9876543210.");
      return;
    }

    setError("");
    setNotice("");
    setIsSendingOtp(true);
    try {
      const response = await apiFetch(buildApiUrl("/api/auth/request-otp"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: normalizedPhone,
          channel: phoneOtpChannel,
          language,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
            (phoneOtpChannel === "sms"
              ? "Normal SMS OTP is not configured yet. Please choose WhatsApp OTP, Email OTP, or Guest mode."
              : "WhatsApp OTP is not configured yet. Please sign in with Email OTP or continue as Guest.")
        );
      }
      if (data.channel === "sms" || data.channel === "whatsapp") {
        setPhoneOtpChannel(data.channel);
      }
      setPhone(normalizedPhone);
      setPhoneOtpSent(true);
      setPhoneVerificationToken("");
      setOtp("");
      setResendCountdown(60);
      setStep(2);
      const developmentCode = String(data.developmentCode || "");
      setNotice(
        developmentCode
          ? `${data.message} Local development OTP: ${developmentCode}`
          : getPhoneOtpSentNotice(phoneOtpChannel, normalizedPhone)
      );
    } catch (authError) {
      setError(
        authError instanceof Error
          ? authError.message
          : phoneOtpChannel === "sms"
            ? "Unable to send the SMS OTP. Please try again."
            : "Unable to send the WhatsApp OTP. Please try again."
      );
    } finally {
      setIsSendingOtp(false);
    }
  };

  const verifyPhoneOtp = async () => {
    if (!/^\d{6}$/.test(otp.trim())) {
      setError(
        phoneOtpChannel === "sms"
          ? "Enter the 6-digit code sent via SMS."
          : "Enter the 6-digit code sent to your WhatsApp."
      );
      return;
    }
    const normalizedPhone = normalizePhoneNumber(phone);
    if (!normalizedPhone) {
      setError("Enter a valid mobile number, such as +91 9876543210.");
      return;
    }
    setError("");
    setIsSubmitting(true);
    try {
      const response = await apiFetch(buildApiUrl("/api/auth/phone-otp/verify"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: normalizedPhone,
          code: otp.trim(),
          channel: phoneOtpChannel,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success || !data.verificationToken) {
        throw new Error(
          data.message ||
            (phoneOtpChannel === "sms"
              ? "SMS OTP verification failed."
              : "WhatsApp OTP verification failed.")
        );
      }
      if (authIntent === "signin") {
        const loginResponse = await apiFetch(buildApiUrl("/api/auth/login"), {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phone: normalizedPhone,
            verificationToken: data.verificationToken,
            channel: phoneOtpChannel,
          }),
        });
        const loginData = await loginResponse.json();
        if (!loginResponse.ok || !loginData.success || !loginData.farmer) {
          throw new Error(
            loginData.message ||
              (phoneOtpChannel === "sms" ? "SMS sign-in failed." : "WhatsApp sign-in failed.")
          );
        }
        finishSignIn(loginData);
      } else {
        setPhoneVerificationToken(data.verificationToken);
        setPhone(normalizedPhone);
        setEmailVerificationToken("");
        setName((current) =>
          current || normalizedPhone.replace("+91", "").trim()
        );
        setNotice("Mobile number verified. Continue setting up your farmer profile.");
        setProfileSection("identity");
        setStep(3);
      }
    } catch (authError) {
      setError(
        authError instanceof Error
          ? authError.message
          : phoneOtpChannel === "sms"
            ? "SMS OTP verification failed."
            : "WhatsApp OTP verification failed."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const sendEmailOtp = async () => {
    if (backendUnavailable) {
      setError(
        `${BACKEND_NOT_REACHABLE_MESSAGE}. You can continue in Guest Mode below, or configure a live API URL and rebuild the app.`
      );
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("Enter a valid email address.");
      return;
    }

    setError("");
    setNotice("");
    setIsSendingEmailOtp(true);
    try {
      const response = await apiFetch(buildApiUrl("/api/auth/send-email-otp"), {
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
      setResendCountdown(60);
      setStep(2);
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
      const response = await apiFetch(buildApiUrl("/api/auth/email-otp/verify"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: normalizedEmail, code: emailOtp.trim() }),
      });
      const data = await response.json();
      if (!response.ok || !data.success || !data.verificationToken) {
        throw new Error(data.message || "Email verification failed.");
      }
      if (authIntent === "signin") {
        const loginResponse = await apiFetch(buildApiUrl("/api/auth/login"), {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: normalizedEmail,
            verificationToken: data.verificationToken,
          }),
        });
        const loginData = await loginResponse.json();
        if (!loginResponse.ok || !loginData.success || !loginData.farmer) {
          throw new Error(loginData.message || "Email sign-in failed.");
        }
        finishSignIn(loginData);
      } else {
        setEmailVerificationToken(data.verificationToken);
        setEmail(normalizedEmail);
        setName((current) => current || normalizedEmail.split("@")[0]);
        setNotice("Email verified. Continue setting up your farmer profile.");
        setProfileSection("identity");
        setStep(3);
      }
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
          const response = await apiFetch(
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
            pincode: String(address.postcode || "").replace(/\D/g, "").slice(0, 6),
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
    if (
      (!emailVerificationToken && !phoneVerificationToken) ||
      !canCompleteLocation
    )
      return;
    setError("");
    setIsSubmitting(true);
    try {
      const profile: OnboardingProfile = {
        name: name.trim() || "AYVAM Farmer",
        username,
        language,
        location: {
          ...location,
          village: location.village.trim(),
          pincode: location.pincode.trim(),
        },
      };
      const registration =
        phoneVerificationToken && !emailVerificationToken
          ? {
              endpoint: "/api/auth/phone-register",
              body: {
                phone: normalizePhoneNumber(phone),
                verificationToken: phoneVerificationToken,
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
      const response = await apiFetch(buildApiUrl(registration.endpoint), {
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
      onComplete(
        data.farmer as FarmerSession,
        profile,
        typeof data.sessionToken === "string" ? data.sessionToken : undefined
      );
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
    if (step === 3 && profileSection === "farm") {
      setProfileSection("identity");
      return;
    }
    if (step === 3) {
      setStep(1);
      return;
    }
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
              {authLabel(language, "stepOf", "Step {0} of 4").replace(
                "{0}",
                String(step + 1)
              )}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {Math.round(((step + 1) / 4) * 100)}% complete
            </p>
          </div>
        </div>

        <div key={`${step}-${profileSection}`} className="ayvam-onboarding-step px-6 py-6 sm:px-9 sm:py-8">
          {step === 0 && (
            <div>
              <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                {authLabel(language, "welcome", "Welcome to AYVAM AI")}
              </p>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
                {authLabel(language, "chooseLanguage", "Choose your language")}
              </h1>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                {authLabel(language, "chooseLanguageHint", "Select the language you're most comfortable using.")}
              </p>
              <div className="mt-6 grid max-h-[42vh] grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-3">
                {languages
                  .filter((option) =>
                    onboardingLanguages.includes(
                      option.code as (typeof onboardingLanguages)[number]
                    )
                  )
                  .sort(
                    (left, right) =>
                      onboardingLanguages.indexOf(
                        left.code as (typeof onboardingLanguages)[number]
                      ) -
                      onboardingLanguages.indexOf(
                        right.code as (typeof onboardingLanguages)[number]
                      )
                  )
                  .map((option) => {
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
                Sign in or create an account
              </h1>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                Choose whether to sign in or create an account, then verify by email or phone.
              </p>
              {backendUnavailable && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100"
                >
                  <strong>Backend server not reachable — continue in Guest Mode or configure live API URL.</strong>
                  <p className="mt-1">
                    {backendState.configError ||
                      "No live API URL is configured for this Android app (VITE_API_BASE_URL is unset or localhost), so Email OTP and Google Sign-In cannot reach the server. Guest Mode keeps all core features available."}
                  </p>
                  <button
                    type="button"
                    onClick={continueAsGuest}
                    className="mt-3 w-full rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800"
                  >
                    Continue as Guest
                  </button>
                </div>
              )}

              <div className="mt-5 grid grid-cols-2 gap-3" role="group" aria-label="Account action">
                {([
                  ["signin", "Sign In"],
                  ["signup", "Create New Account"],
                ] as const).map(([intent, label]) => (
                  <button
                    key={intent}
                    type="button"
                    aria-pressed={authIntent === intent}
                    onClick={() => {
                      setAuthIntent(intent);
                      setError("");
                      setNotice("");
                    }}
                    className={`rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                      authIntent === intent
                        ? "border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-400 dark:bg-emerald-950/50 dark:text-emerald-100"
                        : "border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2" role="group" aria-label="Verification method">
                {([
                  [
                    "phone",
                    authLabel(
                      language,
                      "whatsappOtpTab",
                      getWhatsAppOtpStrings(language).tabLabel
                    ),
                  ],
                  [
                    "email",
                    authLabel(
                      language,
                      "emailOtpTab",
                      getWhatsAppOtpStrings(language).emailTabLabel
                    ),
                  ],
                  ["google", "Google"],
                ] as const).map(([method, label]) => (
                  <button
                    key={method}
                    type="button"
                    aria-pressed={authMethod === method}
                    onClick={() => {
                      setAuthMethod(method);
                      setError("");
                      setNotice("");
                    }}
                    className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                      authMethod === method
                        ? "border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-400 dark:bg-emerald-950/50 dark:text-emerald-100"
                        : "border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div
                className="mt-6 grid gap-4"
                hidden={authMethod !== "phone"}
              >
                <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
                  <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
                    <span aria-hidden="true">💬</span>
                    {phoneOtpChannel === "sms"
                      ? getPhoneOtpStrings(language, "sms").badge
                      : authLabel(language, "whatsappOtpBadge", getWhatsAppOtpStrings(language).badge)}
                  </p>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    {phoneOtpChannel === "sms"
                      ? getPhoneOtpStrings(language, "sms").title
                      : authLabel(language, "whatsappOtpTitle", getWhatsAppOtpStrings(language).title)}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    {phoneOtpChannel === "sms"
                      ? getPhoneOtpStrings(language, "sms").hint
                      : authLabel(language, "whatsappOtpHint", getWhatsAppOtpStrings(language).hint)}
                  </p>
                  <div
                    className="mt-4 grid grid-cols-2 gap-1 rounded-full border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800"
                    role="group"
                    aria-label="OTP delivery channel"
                  >
                    {([
                      ["whatsapp", "WhatsApp OTP"],
                      ["sms", "Normal SMS OTP"],
                    ] as const).map(([channel, label]) => (
                      <button
                        key={channel}
                        type="button"
                        aria-pressed={phoneOtpChannel === channel}
                        disabled={phoneOtpSent}
                        onClick={() => {
                          setPhoneOtpChannel(channel);
                          setError("");
                          setNotice("");
                        }}
                        className={`rounded-full px-3 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                          phoneOtpChannel === channel
                            ? "bg-emerald-700 text-white shadow-sm"
                            : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <label
                    htmlFor="ayvam-onboarding-phone"
                    className="mb-2 mt-4 block text-sm font-semibold text-slate-800 dark:text-slate-100"
                  >
                    {authLabel(language, "whatsappOtpTab", getWhatsAppOtpStrings(language).tabLabel)}
                  </label>
                  <input
                    id="ayvam-onboarding-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="+91 9876543210"
                    value={phone}
                    onChange={(event) => {
                      setPhone(event.target.value);
                      setPhoneVerificationToken("");
                    }}
                    className={inputClass}
                    disabled={phoneOtpSent}
                  />
                  <button
                    type="button"
                    disabled={isSendingOtp}
                    onClick={() => void sendPhoneOtp()}
                    className="mt-3 w-full rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isSendingOtp
                      ? "Sending code…"
                      : phoneOtpChannel === "sms"
                        ? getPhoneOtpStrings(language, "sms").sendButton
                        : authLabel(language, "whatsappOtpSend", getWhatsAppOtpStrings(language).sendButton)}
                  </button>
                  {phoneOtpSent && (
                    <button
                      type="button"
                      className="mt-2 w-full text-sm font-medium text-emerald-700 hover:underline dark:text-emerald-300"
                      onClick={() => {
                        setPhoneOtpSent(false);
                        setPhoneVerificationToken("");
                        setOtp("");
                        setNotice("");
                        setError("");
                      }}
                    >
                      Change phone number
                    </button>
                  )}
                </div>
              </div>
              <p
                className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400"
                hidden={authMethod !== "phone"}
              >
                {phoneOtpChannel === "sms"
                  ? getPhoneOtpStrings(language, "sms").hint
                  : authLabel(language, "whatsappOtpHint", getWhatsAppOtpStrings(language).hint)}
              </p>
              {authMethod === "google" && (
                <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center dark:border-slate-700 dark:bg-slate-900">
                  <p className="font-semibold text-slate-800 dark:text-slate-100">
                    Google Sign-In
                  </p>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {backendUnavailable
                      ? "Backend server not reachable — continue in Guest Mode or configure live API URL. Google Sign-In also needs Firebase configuration (VITE_FIREBASE_* in website/.env), which is not set in this build."
                      : "Google Sign-In is not available in this build yet. It needs Firebase configuration (VITE_FIREBASE_* in website/.env) and this app domain added to Firebase authorized domains. You can use Email OTP instead."}
                  </p>
                </div>
              )}
              <div
                className={`rounded-2xl border bg-white p-5 dark:bg-slate-900 ${
                  isFirebaseConfigured
                    ? "mt-5 border-slate-200 dark:border-slate-700"
                    : "mx-auto mt-6 max-w-xl border-emerald-200 shadow-sm dark:border-emerald-900"
                }`}
                hidden={authMethod !== "email"}
              >
                <label
                  htmlFor="ayvam-onboarding-email"
                  className="mb-2 block text-sm font-semibold text-slate-800 dark:text-slate-100"
                >
                  {isFirebaseConfigured ? "Verify with email" : "Email address"}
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
                  <div className="mt-3 space-y-2">
                    <button
                      type="button"
                      disabled={isSendingEmailOtp || resendCountdown > 0}
                      onClick={() => void sendEmailOtp()}
                      className="w-full rounded-xl border border-emerald-700 px-4 py-3 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50 dark:text-emerald-200"
                    >
                      {isSendingEmailOtp
                        ? "Sending code…"
                        : resendCountdown > 0
                          ? `Resend code in ${resendCountdown}s`
                          : "Resend email OTP"}
                    </button>
                    <button
                      type="button"
                      className="w-full text-sm font-medium text-emerald-700 hover:underline dark:text-emerald-300"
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
                  </div>
                )}
              </div>
              <button
                type="button"
                hidden={authIntent !== "signin"}
                onClick={onExistingLogin}
                className="mt-3 block w-full text-center text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-300"
              >
                Use username and password instead
              </button>
              <button
                type="button"
                onClick={continueAsGuest}
                className="mt-2 block w-full rounded-xl border border-emerald-700 px-4 py-3 text-center text-sm font-semibold text-emerald-800 transition hover:bg-emerald-50 dark:text-emerald-200 dark:hover:bg-emerald-950"
              >
                Continue as Guest
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="mx-auto max-w-xl">
              <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                Verify your account
              </p>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
                Enter the 6-digit code
              </h1>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                {authMethod === "email"
                  ? `We sent a verification code to ${email}.`
                  : phoneOtpChannel === "sms"
                    ? `We sent a 6-digit OTP via SMS to your mobile (${phone}).`
                    : `We sent a 6-digit OTP to your WhatsApp (${phone}).`}
              </p>
              {authMethod === "phone" && (
                <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
                  <span aria-hidden="true">💬</span>
                  {phoneOtpChannel === "sms"
                    ? getPhoneOtpStrings(language, "sms").badge
                    : authLabel(language, "whatsappOtpBadge", getWhatsAppOtpStrings(language).badge)}
                </p>
              )}
              <div className="mt-7">
                <OtpCodeInput
                  value={authMethod === "email" ? emailOtp : otp}
                  onChange={authMethod === "email" ? setEmailOtp : setOtp}
                  label="Verification code"
                  disabled={isSubmitting}
                />
              </div>
              {error && (
                <p className="mt-4 text-sm text-rose-600" role="alert">
                  {error}
                </p>
              )}
              {notice && (
                <p className="mt-4 text-sm text-sky-700 dark:text-sky-300" role="status">
                  {notice}
                </p>
              )}
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() =>
                  void (authMethod === "email" ? verifyEmailOtp() : verifyPhoneOtp())
                }
                className="mt-6 w-full rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSubmitting
                  ? "Verifying…"
                  : authIntent === "signin"
                    ? "Verify and sign in"
                    : "Verify and continue"}
              </button>
              <button
                type="button"
                disabled={resendCountdown > 0 || isSendingEmailOtp || isSendingOtp}
                onClick={() =>
                  void (authMethod === "email" ? sendEmailOtp() : sendPhoneOtp())
                }
                className="mt-3 w-full text-sm font-medium text-emerald-700 hover:underline disabled:cursor-not-allowed disabled:opacity-50 dark:text-emerald-300"
              >
                {resendCountdown > 0
                  ? `Resend code in ${resendCountdown}s`
                  : "Resend code"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setEmailOtpSent(false);
                  setPhoneOtpSent(false);
                  setPhoneVerificationToken("");
                  setOtp("");
                  setEmailOtp("");
                  setError("");
                  setNotice("");
                }}
                className="mt-2 w-full text-sm text-slate-500 hover:underline dark:text-slate-400"
              >
                Change email or phone number
              </button>
            </div>
          )}

          {step === 3 && profileSection === "identity" && (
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
                      onChange={(event) => {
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

          {step === 3 && profileSection === "farm" && (
            <div>
              <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                Personalize your experience
              </p>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
                Set your farm location
              </h1>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                Select your state, district, and mandal from the lists, then enter your village name and pincode.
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
                <div>
                  <label
                    htmlFor="ayvam-village"
                    className="mb-2 block text-sm font-semibold text-slate-800 dark:text-slate-100"
                  >
                    Village Name
                  </label>
                  <input
                    id="ayvam-village"
                    type="text"
                    value={location.village}
                    onChange={(event) =>
                      setLocation((current) => ({
                        ...current,
                        village: event.target.value,
                      }))
                    }
                    maxLength={120}
                    placeholder="Enter your village name"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label
                    htmlFor="ayvam-pincode"
                    className="mb-2 block text-sm font-semibold text-slate-800 dark:text-slate-100"
                  >
                    Pincode
                  </label>
                  <input
                    id="ayvam-pincode"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={location.pincode}
                    onChange={(event) => {
                      const digits = event.target.value.replace(/\D/g, "").slice(0, 6);
                      setLocation((current) => ({
                        ...current,
                        pincode: digits,
                      }));
                    }}
                    placeholder="e.g. 508246"
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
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
              <div className="mt-5 grid gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="ayvam-primary-crop"
                    className="mb-2 block text-sm font-semibold text-slate-800 dark:text-slate-100"
                  >
                    Primary crop
                  </label>
                  <select
                    id="ayvam-primary-crop"
                    value={location.crop}
                    onChange={(event) =>
                      setLocation((current) => ({
                        ...current,
                        crop: event.target.value as "Rice" | "Cotton" | "Chilli",
                      }))
                    }
                    className={selectClass}
                  >
                    <option value="Rice">Rice</option>
                    <option value="Cotton">Cotton</option>
                    <option value="Chilli">Chilli</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="ayvam-land-size"
                    className="mb-2 block text-sm font-semibold text-slate-800 dark:text-slate-100"
                  >
                    Land size
                  </label>
                  <input
                    id="ayvam-land-size"
                    type="number"
                    min="0.01"
                    max="100000"
                    step="any"
                    value={location.landSize}
                    onChange={(event) =>
                      setLocation((current) => ({
                        ...current,
                        landSize: Number(event.target.value),
                      }))
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label
                    htmlFor="ayvam-land-unit"
                    className="mb-2 block text-sm font-semibold text-slate-800 dark:text-slate-100"
                  >
                    Land unit
                  </label>
                  <select
                    id="ayvam-land-unit"
                    value={location.landUnit}
                    onChange={(event) =>
                      setLocation((current) => ({
                        ...current,
                        landUnit: event.target.value as "acres" | "hectares",
                      }))
                    }
                    className={selectClass}
                  >
                    <option value="acres">Acres</option>
                    <option value="hectares">Hectares</option>
                  </select>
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
                  {authLabel(language, "back", "← Back")}
                </button>
              )}
              {step === 0 && (
                <button
                  type="button"
                  onClick={continueAsGuest}
                  className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-900"
                >
                  {authLabel(language, "maybeLater", "Maybe later")}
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
                {authLabel(language, "next", "Next →")}
              </button>
            )}
            {step === 3 && profileSection === "identity" && (
              <button
                type="button"
                disabled={!canContinueUsername || name.trim().length < 2}
                onClick={() => {
                  setError("");
                  setNotice("");
                  setProfileSection("farm");
                }}
                className="rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-900/15 transition hover:-translate-y-0.5 hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {authLabel(language, "continueToFarmDetails", "Continue to farm details →")}
              </button>
            )}
            {step === 3 && profileSection === "farm" && (
              <button
                type="button"
                disabled={
                  (!emailVerificationToken && !phoneVerificationToken) ||
                  !canCompleteLocation ||
                  isSubmitting
                }
                onClick={() => void completeOnboarding()}
                className="rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-900/15 transition hover:-translate-y-0.5 hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSubmitting ? authLabel(language, "savingProfile", "Saving profile…") : authLabel(language, "finishAndOpenDashboard", "Finish and open dashboard →")}
              </button>
            )}
          </div>
          {step === 3 && profileSection === "farm" && isLoadingLocations && (
            <p className="mt-3 text-right text-xs text-slate-500" role="status">
              {authLabel(language, "loadingLocations", "Loading location options…")}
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
