// Central registry of the 23 languages AYVAM AI supports (English + the 22
// Scheduled Languages of India). Mirrors website/src/i18n/languages.ts — keep
// the two in sync. `nativeName` is used in AI prompts so models reply in the
// correct script (Ol Chiki for Santali, Meetei Mayek for Manipuri, Nastaliq
// for Urdu/Kashmiri/Sindhi, ...).

const LANGUAGES = {
  en: { englishName: "English", nativeName: "English", locale: "en-IN", dir: "ltr" },
  as: { englishName: "Assamese", nativeName: "অসমীয়া", locale: "as-IN", dir: "ltr" },
  bn: { englishName: "Bengali", nativeName: "বাংলা", locale: "bn-IN", dir: "ltr" },
  brx: { englishName: "Bodo", nativeName: "बड़ो", locale: "brx-IN", dir: "ltr" },
  doi: { englishName: "Dogri", nativeName: "डोगरी", locale: "doi-IN", dir: "ltr" },
  gu: { englishName: "Gujarati", nativeName: "ગુજરાતી", locale: "gu-IN", dir: "ltr" },
  hi: { englishName: "Hindi", nativeName: "हिन्दी", locale: "hi-IN", dir: "ltr" },
  kn: { englishName: "Kannada", nativeName: "ಕನ್ನಡ", locale: "kn-IN", dir: "ltr" },
  ks: { englishName: "Kashmiri", nativeName: "کٲشُر", locale: "ks-IN", dir: "rtl" },
  kok: { englishName: "Konkani", nativeName: "कोंकणी", locale: "kok-IN", dir: "ltr" },
  mai: { englishName: "Maithili", nativeName: "मैथिली", locale: "mai-IN", dir: "ltr" },
  ml: { englishName: "Malayalam", nativeName: "മലയാളം", locale: "ml-IN", dir: "ltr" },
  mni: { englishName: "Manipuri", nativeName: "মৈতৈলোন", locale: "mni-IN", dir: "ltr", script: "Meetei Mayek" },
  mr: { englishName: "Marathi", nativeName: "मराठी", locale: "mr-IN", dir: "ltr" },
  ne: { englishName: "Nepali", nativeName: "नेपाली", locale: "ne-IN", dir: "ltr" },
  or: { englishName: "Odia", nativeName: "ଓଡ଼ିଆ", locale: "or-IN", dir: "ltr" },
  pa: { englishName: "Punjabi", nativeName: "ਪੰਜਾਬੀ", locale: "pa-IN", dir: "ltr" },
  sa: { englishName: "Sanskrit", nativeName: "संस्कृतम्", locale: "sa-IN", dir: "ltr" },
  sat: { englishName: "Santali", nativeName: "ᱥᱟᱱᱛᱟᱲᱤ", locale: "sat-IN", dir: "ltr", script: "Ol Chiki" },
  sd: { englishName: "Sindhi", nativeName: "سنڌي", locale: "sd-IN", dir: "rtl" },
  ta: { englishName: "Tamil", nativeName: "தமிழ்", locale: "ta-IN", dir: "ltr" },
  te: { englishName: "Telugu", nativeName: "తెలుగు", locale: "te-IN", dir: "ltr" },
  ur: { englishName: "Urdu", nativeName: "اردو", locale: "ur-IN", dir: "rtl" },
};

const LANGUAGE_CODES = Object.keys(LANGUAGES);

function normalizeLanguageCode(language) {
  const value = String(language || "en").trim().toLowerCase().split("-")[0];
  return Object.prototype.hasOwnProperty.call(LANGUAGES, value) ? value : "en";
}

function isSupportedLanguage(language) {
  return Object.prototype.hasOwnProperty.call(
    LANGUAGES,
    String(language || "").trim().toLowerCase().split("-")[0]
  );
}

function getLanguageInfo(language) {
  const code = normalizeLanguageCode(language);
  return { code, ...LANGUAGES[code] };
}

/**
 * Prompt instruction like:
 * "Reply 100% in Telugu (తెలుగు, language code: te) using the Telugu script.
 *  Do not mix in English words except brand names (AYVAM AI) and units."
 */
function buildLanguageInstruction(language) {
  const info = getLanguageInfo(language);
  const scriptNote = info.script ? ` using the ${info.script} script` : "";
  return [
    `CRITICAL: Reply 100% in ${info.englishName} (${info.nativeName}, language code: ${info.code})${scriptNote}.`,
    `Write every sentence in ${info.englishName} in its native script.`,
    "Do not default to English and do not mix English words, except brand names (AYVAM AI), crop/product names that have no local equivalent, and units/numbers.",
  ].join(" ");
}

module.exports = {
  LANGUAGES,
  LANGUAGE_CODES,
  normalizeLanguageCode,
  isSupportedLanguage,
  getLanguageInfo,
  buildLanguageInstruction,
};
