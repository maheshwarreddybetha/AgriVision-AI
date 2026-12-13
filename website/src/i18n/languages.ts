// Central registry of every language AYVAM AI is offered in: English plus
// all 22 Scheduled Languages of India (Eighth Schedule). `label` is the
// endonym (native script name) shown in pickers; `englishName` is the
// language name in English, used for search and for instructing AI models.

export type SupportedLanguage =
  | "en" | "as" | "bn" | "brx" | "doi" | "gu" | "hi" | "kn"
  | "ks" | "kok" | "mai" | "ml" | "mni" | "mr" | "ne" | "or"
  | "pa" | "sa" | "sat" | "sd" | "ta" | "te" | "ur";

export interface LanguageInfo {
  code: SupportedLanguage;
  /** Native-script name, e.g. "తెలుగు", "اردو", "ᱥᱟᱱᱛᱟᱲᱤ". */
  label: string;
  /** English name, e.g. "Telugu", "Urdu", "Santali". */
  englishName: string;
  /** ISO 639-1/3 BCP-47 tag for <html lang> and speech synthesis. */
  locale: string;
  dir: "ltr" | "rtl";
  /** Google Fonts family to load for this language, if not a system default. */
  fontFamily?: string;
}

export const SUPPORTED_LANGUAGES: readonly LanguageInfo[] = [
  { code: "en", label: "English", englishName: "English", locale: "en-IN", dir: "ltr" },
  { code: "as", label: "অসমীয়া", englishName: "Assamese", locale: "as-IN", dir: "ltr" },
  { code: "bn", label: "বাংলা", englishName: "Bengali", locale: "bn-IN", dir: "ltr" },
  { code: "brx", label: "बड़ो", englishName: "Bodo", locale: "brx-IN", dir: "ltr" },
  { code: "doi", label: "डोगरी", englishName: "Dogri", locale: "doi-IN", dir: "ltr" },
  { code: "gu", label: "ગુજરાતી", englishName: "Gujarati", locale: "gu-IN", dir: "ltr" },
  { code: "hi", label: "हिन्दी", englishName: "Hindi", locale: "hi-IN", dir: "ltr" },
  { code: "kn", label: "ಕನ್ನಡ", englishName: "Kannada", locale: "kn-IN", dir: "ltr" },
  { code: "ks", label: "کٲشُر", englishName: "Kashmiri", locale: "ks-IN", dir: "rtl", fontFamily: "'Noto Nastaliq Urdu', serif" },
  { code: "kok", label: "कोंकणी", englishName: "Konkani", locale: "kok-IN", dir: "ltr" },
  { code: "mai", label: "मैथिली", englishName: "Maithili", locale: "mai-IN", dir: "ltr" },
  { code: "ml", label: "മലയാളം", englishName: "Malayalam", locale: "ml-IN", dir: "ltr" },
  { code: "mni", label: "মৈতৈলোন", englishName: "Manipuri (Meetei Mayek)", locale: "mni-IN", dir: "ltr", fontFamily: "'Noto Sans Meetei Mayek', sans-serif" },
  { code: "mr", label: "मराठी", englishName: "Marathi", locale: "mr-IN", dir: "ltr" },
  { code: "ne", label: "नेपाली", englishName: "Nepali", locale: "ne-IN", dir: "ltr" },
  { code: "or", label: "ଓଡ଼ିଆ", englishName: "Odia", locale: "or-IN", dir: "ltr" },
  { code: "pa", label: "ਪੰਜਾਬੀ", englishName: "Punjabi", locale: "pa-IN", dir: "ltr" },
  { code: "sa", label: "संस्कृतम्", englishName: "Sanskrit", locale: "sa-IN", dir: "ltr" },
  { code: "sat", label: "ᱥᱟᱱᱛᱟᱲᱤ", englishName: "Santali (Ol Chiki)", locale: "sat-IN", dir: "ltr", fontFamily: "'Noto Sans Ol Chiki', sans-serif" },
  { code: "sd", label: "سنڌي", englishName: "Sindhi", locale: "sd-IN", dir: "rtl", fontFamily: "'Noto Nastaliq Urdu', serif" },
  { code: "ta", label: "தமிழ்", englishName: "Tamil", locale: "ta-IN", dir: "ltr" },
  { code: "te", label: "తెలుగు", englishName: "Telugu", locale: "te-IN", dir: "ltr" },
  { code: "ur", label: "اردو", englishName: "Urdu", locale: "ur-IN", dir: "rtl", fontFamily: "'Noto Nastaliq Urdu', serif" },
];

export const SUPPORTED_LANGUAGE_CODES: readonly SupportedLanguage[] =
  SUPPORTED_LANGUAGES.map((language) => language.code);

const BY_CODE = new Map<SupportedLanguage, LanguageInfo>(
  SUPPORTED_LANGUAGES.map((language) => [language.code, language])
);

/**
 * Languages that have fully hand-written (human) UI strings today. The other
 * 19 languages are covered by generated locale bundles overlaid on English
 * (see ./localize.ts) and by AI responses in the native script.
 */
export const CORE_LANGUAGES: readonly SupportedLanguage[] = ["en", "te", "hi", "ta"];

/** Normalizes any input ("te-IN", "HI", "kn") to a supported code or "en". */
export function normalizeSupportedLanguage(
  language?: string | null
): SupportedLanguage {
  const value = String(language || "en")
    .trim()
    .toLowerCase()
    .split("-")[0];
  return BY_CODE.has(value as SupportedLanguage)
    ? (value as SupportedLanguage)
    : "en";
}

export function isSupportedLanguage(
  language?: string | null
): language is SupportedLanguage {
  return BY_CODE.has(String(language || "").trim().toLowerCase() as SupportedLanguage);
}

export function getLanguageInfo(
  language?: string | null
): LanguageInfo {
  return BY_CODE.get(normalizeSupportedLanguage(language)) as LanguageInfo;
}

export function getLanguageLabel(language?: string | null): string {
  return getLanguageInfo(language).label;
}

export function getLanguageDir(language?: string | null): "ltr" | "rtl" {
  return getLanguageInfo(language).dir;
}

/** BCP-47 locale ("te-IN") for speech APIs and <html lang>. */
export function getLanguageLocale(language?: string | null): string {
  return getLanguageInfo(language).locale;
}

/**
 * Applies the language to the document root so direction (RTL for
 * Urdu/Kashmiri/Sindhi) and assistive tech follow the selected language.
 */
export function applyDocumentLanguage(language?: string | null): void {
  if (typeof document === "undefined") return;
  const info = getLanguageInfo(language);
  document.documentElement.lang = info.locale;
  document.documentElement.dir = info.dir;
  document.documentElement.dataset.language = info.code;
}
