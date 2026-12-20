import { SUPPORTED_LANGUAGE_CODES } from "../../i18n/languages.ts";

/** All 23 supported languages (English + 22 Scheduled Languages), core first. */
export const onboardingLanguages = [
  "te",
  "hi",
  "ta",
  "en",
  ...SUPPORTED_LANGUAGE_CODES.filter(
    (code) => code !== "te" && code !== "hi" && code !== "ta" && code !== "en"
  ),
] as const;

export type FarmerLocation = {
  country: string;
  state: string;
  district: string;
  block: string;
  village: string;
  pincode?: string;
  locality: string;
  latitude: number | null;
  longitude: number | null;
  crop?: "Rice" | "Cotton" | "Chilli";
  landSize?: number;
  landUnit?: "acres" | "hectares";
};

export function isValidUsername(value: string) {
  return /^[a-z0-9_]{3,24}$/.test(value.trim().toLowerCase());
}

/**
 * Normalizes a user-entered mobile number to E.164 ("+919876543210").
 * Bare 10-digit Indian numbers (starting 6–9) default to country code +91.
 * Mirrors normalizePhoneNumber in backend/authValidation.js — keep in sync.
 * Returns "" when the input cannot be a valid E.164 number.
 */
export function normalizePhoneNumber(value: string): string {
  let digits = String(value || "")
    .replace(/^whatsapp:/i, "")
    .replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  if (/^[6-9]\d{9}$/.test(digits)) {
    return `+91${digits}`;
  }
  if (digits.length >= 11 && digits.length <= 15 && !digits.startsWith("0")) {
    return `+${digits}`;
  }
  return "";
}

export function isValidPhoneNumber(value: string): boolean {
  return normalizePhoneNumber(value) !== "";
}

/** Localized strings for the WhatsApp OTP login tab (core languages te/hi/ta). */
export const WHATSAPP_OTP_STRINGS: Record<
  string,
  {
    tabLabel: string;
    badge: string;
    title: string;
    hint: string;
    sendButton: string;
    resendButton: string;
    sending: string;
    sentNotice: string;
    emailTabLabel: string;
    guestLabel: string;
  }
> = {
  en: {
    tabLabel: "Mobile Number",
    badge: "WhatsApp OTP",
    title: "Login with your mobile number",
    hint: "We will send a 6-digit OTP to your WhatsApp. Please enter your 10-digit mobile number.",
    sendButton: "Send OTP via WhatsApp",
    resendButton: "Resend WhatsApp OTP",
    sending: "Sending code…",
    sentNotice: "OTP sent on WhatsApp. Check your WhatsApp messages.",
    emailTabLabel: "Email OTP",
    guestLabel: "Continue as Guest",
  },
  te: {
    tabLabel: "మొబైల్ నంబర్",
    badge: "WhatsApp OTP",
    title: "మీ మొబైల్ నంబర్‌తో లాగిన్ అవ్వండి",
    hint: "మేము మీ WhatsAppకు 6-అంకెల OTP పంపుతాము. దయచేసి మీ 10-అంకెల మొబైల్ నంబర్ నమోదు చేయండి.",
    sendButton: "WhatsApp ద్వారా OTP పంపండి",
    resendButton: "WhatsApp OTP మళ్లీ పంపండి",
    sending: "కోడ్ పంపుతోంది…",
    sentNotice: "WhatsAppలో OTP పంపబడింది. మీ WhatsApp సందేశాలు చూడండి.",
    emailTabLabel: "ఇమెయిల్ OTP",
    guestLabel: "అతిథిగా కొనసాగండి",
  },
  hi: {
    tabLabel: "मोबाइल नंबर",
    badge: "WhatsApp OTP",
    title: "अपने मोबाइल नंबर से लॉगिन करें",
    hint: "हम आपके WhatsApp पर 6-अंकों का OTP भेजेंगे। कृपया अपना 10-अंकों का मोबाइल नंबर डालें।",
    sendButton: "WhatsApp से OTP भेजें",
    resendButton: "WhatsApp OTP फिर से भेजें",
    sending: "कोड भेजा जा रहा है…",
    sentNotice: "WhatsApp पर OTP भेज दिया गया है। अपने WhatsApp संदेश देखें।",
    emailTabLabel: "ईमेल OTP",
    guestLabel: "अतिथि के रूप में जारी रखें",
  },
  ta: {
    tabLabel: "மொபைல் எண்",
    badge: "WhatsApp OTP",
    title: "உங்கள் மொபைல் எண்ணுடன் உள்நுழையவும்",
    hint: "உங்கள் WhatsAppக்கு 6-இலக்க OTP அனுப்புவோம். உங்கள் 10-இலக்க மொபைல் எண்ணை உள்ளிடவும்.",
    sendButton: "WhatsApp வழியாக OTP அனுப்பவும்",
    resendButton: "WhatsApp OTP-ஐ மீண்டும் அனுப்பவும்",
    sending: "குறியீடு அனுப்பப்படுகிறது…",
    sentNotice: "WhatsApp-ல் OTP அனுப்பப்பட்டது. உங்கள் WhatsApp செய்திகளைப் பார்க்கவும்.",
    emailTabLabel: "மின்னஞ்சல் OTP",
    guestLabel: "விருந்தினராகத் தொடரவும்",
  },
};

export function getWhatsAppOtpStrings(language?: string | null) {
  const code = String(language || "en")
    .trim()
    .toLowerCase()
    .split("-")[0];
  return WHATSAPP_OTP_STRINGS[code] || WHATSAPP_OTP_STRINGS.en;
}

/** Mobile OTP delivery channel chosen in the login/registration toggle. */
export type PhoneOtpChannel = "whatsapp" | "sms";

/**
 * Channel-aware strings for the Mobile Number panels. WhatsApp keeps the
 * localized strings above; Normal SMS uses plain English copy (with the
 * selected language's send/sending labels where available).
 */
export function getPhoneOtpStrings(
  language?: string | null,
  channel: PhoneOtpChannel = "whatsapp"
) {
  const base = getWhatsAppOtpStrings(language);
  if (channel !== "sms") return { ...base, codeHint: base.sentNotice };
  return {
    ...base,
    badge: "SMS OTP",
    title: "Login with your mobile number",
    hint: "We will send a 6-digit OTP via SMS to your mobile number. Please enter your 10-digit mobile number.",
    sendButton: "Send OTP via SMS",
    resendButton: "Resend SMS OTP",
    sentNotice: "We sent a 6-digit OTP via SMS to your mobile",
    codeHint: "We sent a 6-digit OTP via SMS to your mobile",
  };
}

export function getPhoneOtpSentNotice(
  channel: PhoneOtpChannel,
  phone: string
): string {
  return channel === "sms"
    ? `We sent a 6-digit OTP via SMS to your mobile (${phone})`
    : `We sent a 6-digit OTP to your WhatsApp (${phone})`;
}

export function parseLocationHierarchy(value: unknown): FarmerLocation | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const required = ["country", "state", "district", "block", "village"];
  if (
    required.some(
      (field) =>
        typeof record[field] !== "string" ||
        !(record[field] as string).trim()
    )
  ) {
    return null;
  }
  if (record.country !== "India") return null;

  const latitude =
    typeof record.latitude === "number" && Number.isFinite(record.latitude)
      ? record.latitude
      : null;
  const longitude =
    typeof record.longitude === "number" && Number.isFinite(record.longitude)
      ? record.longitude
      : null;
  if (
    (latitude !== null && (latitude < -90 || latitude > 90)) ||
    (longitude !== null && (longitude < -180 || longitude > 180))
  ) {
    return null;
  }

  return {
    country: "India",
    state: (record.state as string).trim(),
    district: (record.district as string).trim(),
    block: (record.block as string).trim(),
    village: (record.village as string).trim(),
    ...(typeof record.pincode === "string" && record.pincode.trim()
      ? { pincode: record.pincode.replace(/\D/g, "").slice(0, 6) }
      : {}),
    locality: typeof record.locality === "string" ? record.locality.trim() : "",
    latitude,
    longitude,
    ...(record.crop === "Rice" ||
    record.crop === "Cotton" ||
    record.crop === "Chilli"
      ? { crop: record.crop }
      : {}),
    ...(typeof record.landSize === "number" && Number.isFinite(record.landSize)
      ? { landSize: record.landSize }
      : {}),
    ...(record.landUnit === "acres" || record.landUnit === "hectares"
      ? { landUnit: record.landUnit }
      : {}),
  };
}
