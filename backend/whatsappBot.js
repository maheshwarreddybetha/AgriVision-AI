// Meta Cloud API + Twilio WhatsApp chatbot webhook for AYVAM AI.
// One endpoint handles both providers:
//   GET  /api/whatsapp/webhook  Meta hub verification (hub.challenge)
//   POST /api/whatsapp/webhook  Meta JSON events / Twilio form payloads
// Text goes through the existing Gemini chat chain (with a local crop-guide
// fallback), fertilizer questions through fertilizerEngine, mandi questions
// through the mandiRoutes curated/live records, and leaf photos through the
// diseaseVision fallback chain. Replies are WhatsApp-formatted (*bold*,
// bullets) and capped at 1200 characters.

const { generateChatReplyWithGemini } = require("./chatGemini");
const { analyzeImageWithFallbackChain } = require("./routes/diseaseVision");
const { createFertilizerGuide } = require("./fertilizerEngine");
const cropData = require("./cropData");
const {
  LANGUAGES,
  LANGUAGE_CODES,
  normalizeLanguageCode,
  isSupportedLanguage,
  getLanguageInfo,
} = require("./languageRegistry");
const {
  CURATED_RECORDS,
  filterRecords,
  normalizeCrop,
  fetchLiveRecords,
} = require("./routes/mandiRoutes");
const { createWhatsAppService } = require("./whatsappService");

const BOT_PATH = "/api/whatsapp/webhook";
const DEFAULT_VERIFY_TOKEN = "ayvam_ai_verify_2026";
const GRAPH_VERSION = "v21.0";
const MAX_MESSAGE_CHARS = 1200;
const DEDUPE_TTL_MS = 10 * 60 * 1000;
const DEDUPE_MAX = 1000;
const PREF_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const PREF_MAX = 5000;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

function cleanPhone(value) {
  return String(value || "").replace(/^whatsapp:/i, "").replace(/\D/g, "");
}

function toE164(digits) {
  const cleaned = cleanPhone(digits);
  return cleaned ? `+${cleaned}` : "";
}

// Unicode script ranges for the supported scheduled languages. Scripts shared
// by several languages (Devanagari, Bengali, Arabic) map to the most common
// one (hi / bn / ur); LANG <code> lets a farmer pick the exact language.
const SCRIPT_RANGES = [
  [0x0900, 0x097f, "hi"], // Devanagari: Hindi/Marathi/Nepali/...
  [0x0980, 0x09ff, "bn"], // Bengali/Assamese
  [0x0a00, 0x0a7f, "pa"], // Gurmukhi (Punjabi)
  [0x0a80, 0x0aff, "gu"], // Gujarati
  [0x0b00, 0x0b7f, "or"], // Odia
  [0x0b80, 0x0bff, "ta"], // Tamil
  [0x0c00, 0x0c7f, "te"], // Telugu
  [0x0c80, 0x0cff, "kn"], // Kannada
  [0x0d00, 0x0d7f, "ml"], // Malayalam
  [0x1c50, 0x1c7f, "sat"], // Ol Chiki (Santali)
  [0xaae0, 0xaaf6, "mni"], // Meetei Mayek (Manipuri)
  [0x0600, 0x06ff, "ur"], // Arabic script: Urdu/Kashmiri/Sindhi
  [0x0750, 0x077f, "ur"],
  [0xfb50, 0xfdff, "ur"],
  [0xfe70, 0xfeff, "ur"],
];

function detectLanguageFromText(text) {
  const counts = new Map();
  for (const ch of String(text || "")) {
    const cp = ch.codePointAt(0);
    for (const [lo, hi, lang] of SCRIPT_RANGES) {
      if (cp >= lo && cp <= hi) {
        counts.set(lang, (counts.get(lang) || 0) + 1);
        break;
      }
    }
  }
  let best = null;
  let bestCount = 0;
  for (const [lang, count] of counts) {
    if (count > bestCount) {
      best = lang;
      bestCount = count;
    }
  }
  return best || "en";
}

const LANGUAGE_ALIASES = {};
for (const [code, info] of Object.entries(LANGUAGES)) {
  LANGUAGE_ALIASES[code] = code;
  LANGUAGE_ALIASES[info.englishName.toLowerCase()] = code;
  LANGUAGE_ALIASES[info.nativeName.toLowerCase()] = code;
}

function resolveLanguageCode(token) {
  const raw = String(token || "").trim().toLowerCase().replace(/[^\p{L}-]/gu, "");
  if (!raw) return null;
  if (isSupportedLanguage(raw)) return normalizeLanguageCode(raw);
  return LANGUAGE_ALIASES[raw] || null;
}

function escapeXml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function buildTwiml(body) {
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${escapeXml(body)}</Message></Response>`;
}

function toWhatsAppMarkdown(text) {
  return String(text || "")
    .replaceAll("\r\n", "\n")
    .replace(/```[a-z]*\n?/gi, "")
    .replace(/\*\*([^*\n]+)\*\*/g, "*$1*")
    .replace(/^#{1,6}\s+/gm, "*")
    .replace(/^(\s*)[-*]\s+/gm, "$1• ");
}

function truncateMessage(text, max = MAX_MESSAGE_CHARS) {
  const value = String(text || "").trim();
  if (value.length <= max) return value;
  let cut = value.slice(0, max - 1);
  const lastBreak = Math.max(cut.lastIndexOf("\n"), cut.lastIndexOf(" "));
  if (lastBreak > max * 0.6) cut = cut.slice(0, lastBreak);
  return `${cut.trimEnd()}…`;
}

// Localized bot texts. Full translations exist for the core languages
// (en/hi/te/ta); other scheduled languages fall back to English for these
// fixed bot strings (AI chat replies still localize via Gemini).
const BOT_TEXTS = {
  en: {
    help: "*AYVAM AI — how to use*\n• Ask crop questions (e.g. \"rice ke liye khaad?\")\n• Send a leaf photo for disease diagnosis\n• Type MANDI for today's mandi prices\n• Type LANG hi / te / ta ... to change language\n• Type APK for the Android app link\n• Type MENU to see this again",
    menu: "*AYVAM AI menu*\n• Crop question: just type it\n• Leaf photo: send a clear photo\n• MANDI: mandi bhav (rice/cotton/chilli)\n• FERTILIZER <crop>: fertilizer guidance\n• LANG <code>: your language (e.g. LANG te)\n• APK: Android app download link",
    apkNoLink: "The AYVAM AI Android app link is not configured yet. Please ask your KVK / CSC centre or village agriculture assistant for the download link.",
    apk: (url) => `Download the AYVAM AI Android app:\n${url}`,
    langSet: (name) => `Language set to ${name}. I will reply in this language now.`,
    langBad: "Please send LANG with a supported code, e.g. LANG te, LANG hi, LANG ta. Codes: en, as, bn, brx, doi, gu, hi, kn, ks, kok, mai, ml, mni, mr, ne, or, pa, sa, sat, sd, ta, te, ur.",
    chooseLang: "Which language do you prefer? Reply with LANG <code>, e.g. LANG hi (Hindi), LANG te (Telugu), LANG ta (Tamil).",
    imageAskCrop: "Photo received. Which crop is it? Please reply with the crop name (e.g. rice, cotton, chilli).",
    imageFailed: "Sorry, I could not read that photo. Please send a clear, well-lit close-up photo of the affected leaf.",
    imageNote: "This is screening guidance only, not a laboratory diagnosis. Confirm in the field / with your local agriculture office before spraying.",
    disease: "Disease / finding",
    confidence: "Confidence",
    summary: "What I see",
    organicRemedy: "Organic remedy",
    chemicalTreatment: "Chemical treatment",
    chemicalNote: "Use only if the field check confirms the problem; follow the registered product label and local guidance. No dose is given from a photo alone.",
    actions: "Next steps",
    prevention: "Prevention",
    storeLink: "Agri Store",
    ffsLink: "Govt FFS (Farmer Field School)",
    fertTitle: (crop) => `*Fertilizer guidance for ${crop}*`,
    fertSoilTest: "Soil test",
    fertOrganic: "Organic",
    fertInorganic: "Inorganic",
    fertPrecautions: "Precautions",
    fertNoCrop: "Which crop do you need fertilizer guidance for? Please reply with the crop name (e.g. FERTILIZER rice).",
    fertNotFound: (name) => `I could not find "${name}" in the AYVAM crop database. Please send a known crop name (rice, wheat, cotton, maize, tomato...).`,
    mandiTitle: "Today's mandi prices",
    mandiNone: "No mandi prices are available right now for that crop. Try MANDI rice, MANDI cotton or MANDI chilli.",
    mandiSource: (source) => `Source: ${source === "live" ? "Agmarknet live" : "curated"} (Rs/quintal)`,
    perQuintal: "/quintal",
    change: "change",
    genericError: "Sorry, something went wrong. Please try again in a moment.",
    photoHint: "Please send a text message, or a clear leaf photo for disease diagnosis.",
  },
  hi: {
    help: "*AYVAM AI — कैसे उपयोग करें*\n• फसल के सवाल पूछें (जैसे \"धान के लिए खाद?\")\n• रोग पहचान के लिए पत्ते की फोटो भेजें\n• आज के मंडी भाव के लिए MANDI लिखें\n• भाषा बदलने के लिए LANG hi लिखें\n• Android ऐप लिंक के लिए APK लिखें\n• MENU लिखकर यह मेनू फिर देखें",
    menu: "*AYVAM AI मेनू*\n• फसल का सवाल: बस लिखकर भेजें\n• पत्ते की फोटो: साफ फोटो भेजें\n• MANDI: मंडी भाव (धान/कपास/मिर्च)\n• FERTILIZER <फसल>: खाद मार्गदर्शन\n• LANG <कोड>: आपकी भाषा (जैसे LANG te)\n• APK: Android ऐप डाउनलोड लिंक",
    apkNoLink: "AYVAM AI Android ऐप का लिंक अभी सेट नहीं है। डाउनलोड लिंक के लिए अपने KVK / CSC केंद्र या गाँव के कृषि सहायक से पूछें।",
    apk: (url) => `AYVAM AI Android ऐप डाउनलोड करें:\n${url}`,
    langSet: (name) => `भाषा ${name} पर सेट हो गई है। अब मैं इसी भाषा में जवाब दूँगा।`,
    langBad: "कृपया LANG के साथ सही कोड भेजें, जैसे LANG te, LANG hi, LANG ta।",
    chooseLang: "आप कौन सी भाषा पसंद करेंगे? LANG <कोड> लिखकर भेजें, जैसे LANG hi (हिंदी), LANG te (तेलुगु), LANG ta (तमिल)।",
    imageAskCrop: "फोटो मिल गई। यह किस फसल की है? कृपया फसल का नाम भेजें (जैसे धान, कपास, मिर्च)।",
    imageFailed: "माफ़ करें, मैं यह फोटो नहीं पढ़ पाया। कृपया प्रभावित पत्ते की साफ, रोशनी वाली करीबी फोटो भेजें।",
    imageNote: "यह केवल प्रारंभिक जाँच मार्गदर्शन है, प्रयोगशाला निदान नहीं। छिड़काव से पहले खेत में पुष्टि करें / स्थानीय कृषि कार्यालय से पूछें।",
    disease: "रोग / निष्कर्ष",
    confidence: "विश्वास",
    summary: "मुझे क्या दिखा",
    organicRemedy: "जैविक उपचार",
    chemicalTreatment: "रासायनिक उपचार",
    chemicalNote: "केवल तभी उपयोग करें जब खेत में पुष्टि हो; पंजीकृत उत्पाद के लेबल और स्थानीय मार्गदर्शन का पालन करें। फोटो से खुराक नहीं दी जाती।",
    actions: "अगले कदम",
    prevention: "रोकथाम",
    storeLink: "कृषि स्टोर",
    ffsLink: "सरकारी FFS (किसान फील्ड स्कूल)",
    fertTitle: (crop) => `*${crop} के लिए खाद मार्गदर्शन*`,
    fertSoilTest: "मिट्टी परीक्षण",
    fertOrganic: "जैविक",
    fertInorganic: "रासायनिक",
    fertPrecautions: "सावधानियाँ",
    fertNoCrop: "किस फसल के लिए खाद मार्गदर्शन चाहिए? कृपया फसल का नाम भेजें (जैसे FERTILIZER धान)।",
    fertNotFound: (name) => `"${name}" AYVAM फसल डेटाबेस में नहीं मिली। कृपया ज्ञात फसल का नाम भेजें (धान, गेहूँ, कपास, मक्का, टमाटर...)।`,
    mandiTitle: "आज के मंडी भाव",
    mandiNone: "उस फसल के लिए अभी मंडी भाव उपलब्ध नहीं है। MANDI धान, MANDI कपास या MANDI मिर्च आज़माएँ।",
    mandiSource: (source) => `स्रोत: ${source === "live" ? "Agmarknet लाइव" : "संग्रहित"} (₹/क्विंटल)`,
    perQuintal: "/क्विंटल",
    change: "बदलाव",
    genericError: "माफ़ करें, कुछ गड़बड़ हुई। कृपया थोड़ी देर में फिर प्रयास करें।",
    photoHint: "कृपया संदेश लिखकर भेजें, या रोग पहचान के लिए पत्ते की साफ फोटो भेजें।",
  },
  te: {
    help: "*AYVAM AI — ఎలా వాడాలి*\n• పంట ప్రశ్నలు అడగండి (ఉదా: \"వరికి ఎరువు?\")\n• వ్యాధి గుర్తింపు కోసం ఆకు ఫోటో పంపండి\n• ఈరోజు మార్కెట్ ధరల కోసం MANDI రాయండి\n• భాష మార్చడానికి LANG te రాయండి\n• Android యాప్ లింక్ కోసం APK రాయండి\n• MENU రాస్తే ఈ మెనూ మళ్ళీ వస్తుంది",
    menu: "*AYVAM AI మెనూ*\n• పంట ప్రశ్న: టైప్ చేసి పంపండి\n• ఆకు ఫోటో: స్పష్టమైన ఫోటో పంపండి\n• MANDI: మార్కెట్ ధరలు (వరి/పత్తి/మిరప)\n• FERTILIZER <పంట>: ఎరువుల మార్గదర్శకత్వం\n• LANG <కోడ్>: మీ భాష (ఉదా LANG te)\n• APK: Android యాప్ డౌన్‌లోడ్ లింక్",
    apkNoLink: "AYVAM AI Android యాప్ లింక్ ఇంకా సెట్ చేయలేదు. డౌన్‌లోడ్ లింక్ కోసం మీ KVK / CSC కేంద్రాన్ని లేదా గ్రామ వ్యవసాయ సహాయకుడిని అడగండి.",
    apk: (url) => `AYVAM AI Android యాప్ డౌన్‌లోడ్ చేయండి:\n${url}`,
    langSet: (name) => `భాష ${name} కి సెట్ అయింది. ఇకపై ఈ భాషలోనే జవాబిస్తాను.`,
    langBad: "దయచేసి LANG తో సరైన కోడ్ పంపండి, ఉదా LANG te, LANG hi, LANG ta.",
    chooseLang: "మీకు ఏ భాష కావాలి? LANG <కోడ్> పంపండి, ఉదా LANG hi (హిందీ), LANG te (తెలుగు), LANG ta (తమిళం).",
    imageAskCrop: "ఫోటో అందింది. ఇది ఏ పంట? దయచేసి పంట పేరు పంపండి (వరి, పత్తి, మిరప...).",
    imageFailed: "క్షమించండి, ఆ ఫోటోను నేను చదవలేకపోయాను. ప్రభావిత ఆకు యొక్క స్పష్టమైన, వెలుతురు ఉన్న దగ్గరి ఫోటో పంపండి.",
    imageNote: "ఇది ప్రాథమిక పరిశీలన మార్గదర్శకత్వం మాత్రమే, ప్రయోగశాల నిర్ధారణ కాదు. పిచికారీకి ముందు పొలంలో నిర్ధారించుకోండి / స్థానిక వ్యవసాయ కార్యాలయాన్ని అడగండి.",
    disease: "వ్యాధి / ఫలితం",
    confidence: "నమ్మకం",
    summary: "నాకు కనిపించింది",
    organicRemedy: "సేంద్రీయ నివారణ",
    chemicalTreatment: "రసాయన చికిత్స",
    chemicalNote: "పొలంలో నిర్ధారణ అయినప్పుడు మాత్రమే వాడండి; నమోదైన ఉత్పత్తి లేబుల్ మరియు స్థానిక మార్గదర్శకత్వాన్ని పాటించండి. ఫోటో నుండి మోతాదు ఇవ్వడం లేదు.",
    actions: "తదుపరి చర్యలు",
    prevention: "నివారణ",
    storeLink: "వ్యవసాయ దుకాణం",
    ffsLink: "ప్రభుత్వ FFS (రైతు క్షేత్ర పాఠశాల)",
    fertTitle: (crop) => `*${crop} కోసం ఎరువుల మార్గదర్శకత్వం*`,
    fertSoilTest: "నేల పరీక్ష",
    fertOrganic: "సేంద్రీయ",
    fertInorganic: "రసాయన",
    fertPrecautions: "జాగ్రత్తలు",
    fertNoCrop: "ఏ పంటకు ఎరువుల మార్గదర్శకత్వం కావాలి? దయచేసి పంట పేరు పంపండి (ఉదా FERTILIZER వరి).",
    fertNotFound: (name) => `"${name}" AYVAM పంట డేటాబేస్‌లో లేదు. దయచేసి తెలిసిన పంట పేరు పంపండి (వరి, గోధుమ, పత్తి, మొక్కజొన్న, టమోటా...).`,
    mandiTitle: "ఈరోజు మార్కెట్ ధరలు",
    mandiNone: "ఆ పంటకు ప్రస్తుతం మార్కెట్ ధరలు అందుబాటులో లేవు. MANDI వరి, MANDI పత్తి లేదా MANDI మిరప ప్రయత్నించండి.",
    mandiSource: (source) => `మూలం: ${source === "live" ? "Agmarknet లైవ్" : "సేకరించినది"} (₹/క్వింటాల్)`,
    perQuintal: "/క్వింటల్",
    change: "మార్పు",
    genericError: "క్షమించండి, ఏదో తప్పు జరిగింది. దయచేసి కొద్దిసేపట్లో మళ్ళీ ప్రయత్నించండి.",
    photoHint: "దయచేసి సందేశం రాయండి, లేదా వ్యాధి గుర్తింపు కోసం ఆకు యొక్క స్పష్టమైన ఫోటో పంపండి.",
  },
  ta: {
    help: "*AYVAM AI — எப்படி பயன்படுத்துவது*\n• பயிர் கேள்விகளைக் கேளுங்கள் (எ.கா: \"நெல்லுக்கு உரம்?\")\n• நோய் கண்டறிய இலை புகைப்படத்தை அனுப்புங்கள்\n• இன்றைய சந்தை விலைகளுக்கு MANDI எழுதுங்கள்\n• மொழியை மாற்ற LANG ta எழுதுங்கள்\n• Android செயலி இணைப்புக்கு APK எழுதுங்கள்\n• MENU எழுதினால் இந்த பட்டியல் மீண்டும் வரும்",
    menu: "*AYVAM AI பட்டியல்*\n• பயிர் கேள்வி: தட்டச்சு செய்து அனுப்புங்கள்\n• இலை புகைப்படம்: தெளிவான புகைப்படம் அனுப்புங்கள்\n• MANDI: சந்தை விலைகள் (நெல்/பருத்தி/மிளகாய்)\n• FERTILIZER <பயிர்>: உர வழிகாட்டுதல்\n• LANG <குறியீடு>: உங்கள் மொழி (எ.கா LANG ta)\n• APK: Android செயலி பதிவிறக்க இணைப்பு",
    apkNoLink: "AYVAM AI Android செயலி இணைப்பு இன்னும் அமைக்கப்படவில்லை. பதிவிறக்க இணைப்புக்காக உங்கள் KVK / CSC மையத்தையோ கிராம விவசாய உதவியாளரையோ கேளுங்கள்.",
    apk: (url) => `AYVAM AI Android செயலியைப் பதிவிறக்கவும்:\n${url}`,
    langSet: (name) => `மொழி ${name} ஆக அமைக்கப்பட்டது. இனி இந்த மொழியிலேயே பதிலளிப்பேன்.`,
    langBad: "தயவுசெய்து LANG உடன் சரியான குறியீட்டை அனுப்புங்கள், எ.கா LANG te, LANG hi, LANG ta.",
    chooseLang: "உங்களுக்கு எந்த மொழி வேண்டும்? LANG <குறியீடு> அனுப்புங்கள், எ.கா LANG hi (ஹிந்தி), LANG te (தெலுங்கு), LANG ta (தமிழ்).",
    imageAskCrop: "புகைப்படம் கிடைத்தது. இது எந்தப் பயிர்? தயவுசெய்து பயிரின் பெயரை அனுப்புங்கள் (நெல், பருத்தி, மிளகாய்...).",
    imageFailed: "மன்னிக்கவும், அந்த புகைப்படத்தை என்னால் படிக்க முடியவில்லை. பாதிக்கப்பட்ட இலையின் தெளிவான, வெளிச்சமான நெருங்கிய புகைப்படத்தை அனுப்புங்கள்.",
    imageNote: "இது முதன்மை பரிசோதனை வழிகாட்டுதல் மட்டுமே, ஆய்வக நோயறிதல் அல்ல. தெளிப்பதற்கு முன் வயலில் உறுதிப்படுத்துங்கள் / உள்ளூர் விவசாய அலுவலகத்தைக் கேளுங்கள்.",
    disease: "நோய் / கண்டுபிடிப்பு",
    confidence: "நம்பிக்கை",
    summary: "எனக்குத் தெரிவது",
    organicRemedy: "கரிம தீர்வு",
    chemicalTreatment: "வேதியியல் சிகிச்சை",
    chemicalNote: "வயலில் உறுதிப்படுத்தப்பட்டால்தான் பயன்படுத்தவும்; பதிவு செய்யப்பட்ட தயாரிப்பு லேபிள் மற்றும் உள்ளூர் வழிகாட்டுதலைப் பின்பற்றவும். புகைப்படத்திலிருந்து அளவு கொடுக்கப்படவில்லை.",
    actions: "அடுத்த படிகள்",
    prevention: "தடுப்பு",
    storeLink: "விவசாயக் கடை",
    ffsLink: "அரசு FFS (விவசாயி பயிற்சி நிலையம்)",
    fertTitle: (crop) => `*${crop}-க்கு உர வழிகாட்டுதல்*`,
    fertSoilTest: "மண் பரிசோதனை",
    fertOrganic: "கரிம",
    fertInorganic: "வேதியியல்",
    fertPrecautions: "முன்னெச்சரிக்கைகள்",
    fertNoCrop: "எந்தப் பயிருக்கு உர வழிகாட்டுதல் வேண்டும்? தயவுசெய்து பயிரின் பெயரை அனுப்புங்கள் (எ.கா FERTILIZER நெல்).",
    fertNotFound: (name) => `"${name}" AYVAM பயிர் தரவுத்தளத்தில் இல்லை. தயவுசெய்து அறிந்த பயிரின் பெயரை அனுப்புங்கள் (நெல், கோதுமை, பருத்தி, சோளம், தக்காளி...).`,
    mandiTitle: "இன்றைய சந்தை விலைகள்",
    mandiNone: "அந்தப் பயிருக்கு தற்போது சந்தை விலைகள் இல்லை. MANDI நெல், MANDI பருத்தி அல்லது MANDI மிளகாய் முயற்சிக்கவும்.",
    mandiSource: (source) => `மூலம்: ${source === "live" ? "Agmarknet நேரடி" : "தொகுக்கப்பட்டது"} (₹/குவிண்டால்)`,
    perQuintal: "/குவிண்டால்",
    change: "மாற்றம்",
    genericError: "மன்னிக்கவும், ஏதோ தவறு நடந்தது. சிறிது நேரத்தில் மீண்டும் முயற்சிக்கவும்.",
    photoHint: "தயவுசெய்து செய்தியை எழுதுங்கள், அல்லது நோய் கண்டறிய இலையின் தெளிவான புகைப்படத்தை அனுப்புங்கள்.",
  },
};

function botText(language) {
  const code = normalizeLanguageCode(language);
  return BOT_TEXTS[code] || BOT_TEXTS.en;
}

// ======================================================
// PAYLOAD PARSING
// ======================================================

function parseMetaMessages(body) {
  const events = [];
  if (!body || body.object !== "whatsapp_business_account") return events;
  for (const entry of body.entry || []) {
    for (const change of entry.changes || []) {
      const value = change.value || {};
      for (const msg of value.messages || []) {
        const from = cleanPhone(msg.from);
        if (!from) continue;
        const base = {
          provider: "meta",
          id: msg.id || null,
          from,
          type: msg.type || "text",
          text: (msg.text && msg.text.body) || "",
          imageId: null,
          imageMime: null,
          caption: "",
        };
        if (msg.type === "image" && msg.image) {
          base.imageId = msg.image.id || null;
          base.imageMime = msg.image.mime_type || "image/jpeg";
          base.caption = msg.image.caption || "";
          if (!base.text) base.text = base.caption;
        } else if (msg.type === "document" && msg.document) {
          base.imageId = msg.document.id || null;
          base.imageMime = msg.document.mime_type || null;
          base.caption = msg.document.caption || "";
          if (!base.text) base.text = base.caption;
        } else if (msg.type === "button" && msg.button) {
          base.text = msg.button.text || msg.button.payload || "";
        } else if (msg.type === "interactive" && msg.interactive) {
          const reply = msg.interactive.button_reply || msg.interactive.list_reply;
          base.text = (reply && (reply.title || reply.id)) || "";
        }
        events.push(base);
      }
    }
  }
  return events;
}

function parseTwilioMessage(body) {
  if (!body || (!body.From && !body.Body && !body.MediaUrl0)) return null;
  const mediaUrl = body.MediaUrl0 || null;
  const numMedia = Number(body.NumMedia || 0);
  return {
    provider: "twilio",
    id: body.MessageSid || null,
    from: cleanPhone(body.From),
    type: mediaUrl ? "image" : "text",
    text: body.Body || "",
    imageUrl: mediaUrl && numMedia > 0 ? mediaUrl : null,
    imageMime: body.MediaContentType0 || null,
    caption: body.Body || "",
  };
}

function normalizeCropToken(raw) {
  const query = String(raw || "").trim().toLowerCase();
  if (!query) return null;
  const exact = cropData.find(
    (crop) =>
      crop.id === query ||
      crop.name.toLowerCase() === query ||
      crop.scientificName.toLowerCase() === query
  );
  if (exact) return exact;
  return (
    cropData.find(
      (crop) =>
        query.includes(crop.id) ||
        query.includes(crop.name.toLowerCase()) ||
        crop.name.toLowerCase().includes(query)
    ) || null
  );
}

const COMMAND_PATTERNS = [
  { name: "help", re: /^(help|menu|start|hi|hello|namaste|namaskaram)\b[\s!.]*$/i },
  { name: "apk", re: /^(apk|app|download|install)\b/i },
  { name: "mandi", re: /^(mandi|bhav|price|prices|bazaar)\b/i },
  {
    name: "fertilizer",
    re: /^(fertilizer|fertiliser|khaad|khad|eruvulu|urum|fertilizer\s+guide)\b/i,
  },
  { name: "lang", re: /^lang(uage)?\b/i },
];

function matchCommand(text) {
  const value = String(text || "").trim();
  for (const cmd of COMMAND_PATTERNS) {
    if (cmd.re.test(value)) return cmd.name;
  }
  return null;
}

function commandArgument(text, command) {
  const value = String(text || "").trim();
  const rest = value
    .replace(new RegExp(`^${command}\\b`, "i"), "")
    .replace(/^[\s:.\-]+/, "")
    .trim();
  return rest;
}

// ======================================================
// REPLY FORMATTERS
// ======================================================

function bulletList(items, maxItems = 3) {
  return (items || [])
    .filter(Boolean)
    .slice(0, maxItems)
    .map((item) => `• ${String(item).trim()}`)
    .join("\n");
}

function formatDiseaseReply({ outcome, language, env, cropName }) {
  const t = botText(language);
  const result = (outcome && outcome.result) || {};
  const lines = [];
  lines.push(`*${t.disease}:* ${result.disease || "—"}`);
  const confidence = Number(result.confidence);
  lines.push(
    `*${t.confidence}:* ${Number.isFinite(confidence) ? `${Math.round(confidence)}%` : "—"}`
  );
  if (result.summary) lines.push(`*${t.summary}:* ${result.summary}`);

  const actions = Array.isArray(result.recommendedActions)
    ? result.recommendedActions
    : [];
  const organicActions = [];
  const chemicalActions = [];
  for (const action of actions) {
    const lower = String(action).toLowerCase();
    if (
      /\b(organic|neem|compost|manure|bio|traps?|mulch|ash|cow urine|garlic|chilli spray)\b/.test(
        lower
      )
    ) {
      organicActions.push(action);
    } else if (
      /\b(pesticide|fungicide|insecticide|spray|chemical|dose|ml\/|gram)\b/.test(lower)
    ) {
      chemicalActions.push(action);
    } else {
      organicActions.push(action);
    }
  }
  const defaultOrganic =
    "Follow integrated pest management: remove heavily infected leaves, improve air flow, and use locally recommended organic options (e.g. neem-based preparations) as per local guidance.";
  lines.push(`*${t.organicRemedy}:*`);
  lines.push(bulletList(organicActions.length ? organicActions : [defaultOrganic], 2));
  lines.push(`*${t.chemicalTreatment}:*`);
  if (chemicalActions.length) {
    lines.push(bulletList(chemicalActions, 2));
  } else {
    lines.push(`• ${t.chemicalNote}`);
  }

  const prevention = Array.isArray(result.prevention) ? result.prevention : [];
  if (prevention.length) {
    lines.push(`*${t.prevention}:*`);
    lines.push(bulletList(prevention, 2));
  }

  const storeUrl = String(env.AGRI_STORE_URL || "").trim();
  const ffsUrl = String(env.GOVT_FFS_URL || "").trim();
  if (storeUrl || ffsUrl) {
    const links = [];
    if (storeUrl) links.push(`${t.storeLink}: ${storeUrl}`);
    if (ffsUrl) links.push(`${t.ffsLink}: ${ffsUrl}`);
    lines.push(`*${t.storeLink} / ${t.ffsLink}:* ${links.join(" | ")}`);
  }

  if (cropName) lines.push(`🌱 ${cropName}`);
  lines.push(`_${t.imageNote}_`);
  return truncateMessage(toWhatsAppMarkdown(lines.join("\n")));
}

function formatFertilizerReply({ guide, crop, language }) {
  const t = botText(language);
  const lines = [t.fertTitle(crop ? crop.name : "—")];
  if (guide.overallRecommendation) lines.push(guide.overallRecommendation);
  const soil = guide.soilNpkAnalysis || {};
  const soilLines = [
    soil.soilTestingAdvice,
    soil.nitrogen,
    soil.phosphorus,
    soil.potassium,
  ].filter(Boolean);
  if (soilLines.length) {
    lines.push(`*${t.fertSoilTest}:*`);
    lines.push(bulletList(soilLines, 3));
  }
  const organic = (guide.organicFertilizers || [])
    .map((f) => `${f.name} — ${f.purpose || ""} ${f.usageGuidance || ""}`.trim())
    .filter(Boolean);
  if (organic.length) {
    lines.push(`*${t.fertOrganic}:*`);
    lines.push(bulletList(organic, 2));
  }
  const inorganic = (guide.inorganicFertilizers || [])
    .map((f) => `${f.name} — ${f.purpose || ""} ${f.usageGuidance || ""}`.trim())
    .filter(Boolean);
  if (inorganic.length) {
    lines.push(`*${t.fertInorganic}:*`);
    lines.push(bulletList(inorganic, 2));
  }
  const precautions = guide.fertilizationPrecautions || [];
  if (precautions.length) {
    lines.push(`*${t.fertPrecautions}:*`);
    lines.push(bulletList(precautions, 2));
  }
  return truncateMessage(toWhatsAppMarkdown(lines.join("\n")));
}

function formatMandiReply({ records, source, language }) {
  const t = botText(language);
  const lines = [`*${t.mandiTitle}*`, t.mandiSource(source)];
  for (const r of (records || []).slice(0, 5)) {
    const changePct = Number(r.priceChangePct) || 0;
    const arrow = changePct > 0 ? "▲" : changePct < 0 ? "▼" : "—";
    lines.push(
      `• ${r.mandiName || r.district || ""} (${r.crop === "rice" ? "Rice" : r.crop === "chilli" ? "Chilli" : "Cotton"}): ₹${r.modalPrice}${t.perQuintal} ${arrow} ${Math.abs(changePct)}% ${t.change}`
    );
  }
  return truncateMessage(toWhatsAppMarkdown(lines.join("\n")));
}

// ======================================================
// LOCAL (OFFLINE) ANSWERS + INTENT HELPERS
// ======================================================

const FERTILIZER_KEYWORDS =
  /\b(fertilizer|fertiliser|khaad|khad|urvarak|eruvulu|urum|npk|urea|dap)\b|खाद|उर्वरक|ఎరువు|உரம்/i;
const MANDI_KEYWORDS =
  /\b(mandi|bhav|bazaar|market|price|prices|rate|rates)\b|मंडी|भाव|మార్కెట్|ధర|சந்தை|விலை/i;

function findCropInText(text) {
  const query = String(text || "").toLowerCase();
  if (!query.trim()) return null;
  let best = null;
  for (const crop of cropData) {
    const needles = [crop.id, crop.name.toLowerCase()];
    for (const needle of needles) {
      if (needle && query.includes(needle)) {
        if (!best || needle.length > best._needleLength) {
          best = { crop, _needleLength: needle.length };
        }
      }
    }
  }
  return best ? best.crop : null;
}

function buildLocalCropGuideReply({ message, language, crop }) {
  const t = botText(language);
  const target = crop || findCropInText(message);
  if (!target) return null;
  const lines = [`*${target.name}*`];
  const facts = [
    target.seasons && target.seasons.length ? `Season: ${target.seasons.join(", ")}` : "",
    target.temperature ? `Temperature: ${target.temperature}` : "",
    target.rainfall ? `Rainfall: ${target.rainfall}` : "",
    target.waterRequirement ? `Water: ${target.waterRequirement}` : "",
    target.majorNutrients && target.majorNutrients.length
      ? `Nutrients: ${target.majorNutrients.join(", ")}`
      : "",
    target.majorDiseases && target.majorDiseases.length
      ? `Common diseases: ${target.majorDiseases.join(", ")}`
      : "",
    target.majorPests && target.majorPests.length
      ? `Common pests: ${target.majorPests.join(", ")}`
      : "",
    target.irrigation ? `Irrigation: ${target.irrigation}` : "",
  ].filter(Boolean);
  for (const f of facts) lines.push(`• ${f}`);
  lines.push(`_${t.imageNote}_`);
  return truncateMessage(toWhatsAppMarkdown(lines.join("\n")));
}

function buildFertilizerFromMessage({ message, language }) {
  const t = botText(language);
  const crop = findCropInText(message);
  if (!crop) return t.fertNoCrop;
  const guide = createFertilizerGuide({
    crop,
    growthStage: "",
    soilN: "",
    soilP: "",
    soilK: "",
    farmArea: "",
    irrigation: "",
    preference: "both",
    weatherContext: null,
    language,
  });
  return formatFertilizerReply({ guide, crop, language });
}

async function buildMandiFromMessage({ message, language, env, fetchImpl, resourceId }) {
  const t = botText(language);
  const cropArg = commandArgument(message, "mandi") || message;
  const cropKey = normalizeCrop(cropArg) || normalizeCrop(findCropInText(cropArg)?.id || "");

  const apiKey = String(env.DATA_GOV_API_KEY || "").trim();
  let records = [];
  let source = "curated";
  if (apiKey && fetchImpl) {
    try {
      const live = await fetchLiveRecords({
        apiKey,
        fetchImpl,
        resourceId: resourceId || process.env.DATA_GOV_RESOURCE_ID || "",
        crop: cropKey || undefined,
      });
      const filtered = filterRecords(live, { crop: cropKey || undefined });
      if (filtered.length) {
        records = filtered;
        source = "live";
      }
    } catch {
      records = [];
    }
  }
  if (!records.length) {
    records = filterRecords(CURATED_RECORDS, { crop: cropKey || undefined });
    source = "curated";
  }
  if (!records.length) return t.mandiNone;
  return formatMandiReply({ records, source, language });
}

// ======================================================
// BOT REGISTRATION
// ======================================================

function registerWhatsAppBot(app, deps = {}) {
  const env = deps.env || process.env;
  const fetchImpl = deps.fetchImpl || globalThis.fetch;
  const now = deps.now || (() => Date.now());
  const logger = deps.logger || console;
  const verifyToken =
    String(env.WHATSAPP_VERIFY_TOKEN || "").trim() || DEFAULT_VERIFY_TOKEN;
  const androidAppUrl = String(
    env.ANDROID_APP_URL || env.APK_URL || ""
  ).trim();
  const storeUrl = String(env.AGRI_STORE_URL || "").trim();
  const ffsUrl = String(env.GOVT_FFS_URL || "").trim();

  const createWhatsAppServiceFn =
    deps.createWhatsAppService || createWhatsAppService;
  let twilioService = null;
  try {
    twilioService = createWhatsAppServiceFn({ env, fetchImpl, logger, allowMockFallback: true });
  } catch {
    twilioService = null;
  }

  const seenIds = new Map(); // id -> expiresAt (bounded)
  const languagePrefs = new Map(); // phoneDigits -> { language, expiresAt }
  const pendingImages = new Map(); // phoneDigits -> { imageBuffer, mimeType, expiresAt }

  function isDuplicate(id) {
    if (!id) return false;
    const key = String(id);
    const nowMs = now();
    const existing = seenIds.get(key);
    if (existing && existing > nowMs) return true;
    if (existing) seenIds.delete(key);
    seenIds.set(key, nowMs + DEDUPE_TTL_MS);
    if (seenIds.size > DEDUPE_MAX) {
      for (const k of seenIds.keys()) {
        if (seenIds.size <= DEDUPE_MAX) break;
        seenIds.delete(k);
      }
    }
    return false;
  }

  function getStoredLanguage(phone) {
    const entry = languagePrefs.get(phone);
    if (!entry) return null;
    if (entry.expiresAt <= now()) {
      languagePrefs.delete(phone);
      return null;
    }
    return entry.language;
  }

  function setStoredLanguage(phone, language) {
    languagePrefs.set(phone, {
      language: normalizeLanguageCode(language),
      expiresAt: now() + PREF_TTL_MS,
    });
    if (languagePrefs.size > PREF_MAX) {
      for (const k of languagePrefs.keys()) {
        if (languagePrefs.size <= PREF_MAX) break;
        languagePrefs.delete(k);
      }
    }
  }

  function resolveLanguage(phone, text) {
    const stored = getStoredLanguage(phone);
    if (stored) return stored;
    const detected = detectLanguageFromText(text);
    if (detected && detected !== "en") {
      setStoredLanguage(phone, detected);
      return detected;
    }
    return detected || "en";
  }

  function getPendingImage(phone) {
    const entry = pendingImages.get(phone);
    if (!entry) return null;
    if (entry.expiresAt <= now()) {
      pendingImages.delete(phone);
      return null;
    }
    return entry;
  }

  function setPendingImage(phone, imageBuffer, mimeType) {
    pendingImages.set(phone, {
      imageBuffer,
      mimeType: mimeType || "image/jpeg",
      expiresAt: now() + 10 * 60 * 1000,
    });
  }

  function clearPendingImage(phone) {
    pendingImages.delete(phone);
  }

  async function downloadMetaImage(imageId) {
    const accessToken = String(env.WHATSAPP_ACCESS_TOKEN || "").trim();
    if (!accessToken || !imageId) return null;
    const metaRes = await fetchImpl(
      `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(imageId)}`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!metaRes.ok) return null;
    const meta = await metaRes.json();
    if (!meta.url) return null;
    const imgRes = await fetchImpl(meta.url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!imgRes.ok) return null;
    const buffer = Buffer.from(await imgRes.arrayBuffer());
    if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) return null;
    return { imageBuffer: buffer, mimeType: meta.mime_type || "image/jpeg" };
  }

  async function downloadTwilioImage(event) {
    if (!event.imageUrl) return null;
    const accountSid = String(env.TWILIO_ACCOUNT_SID || "").trim();
    const authToken = String(env.TWILIO_AUTH_TOKEN || "").trim();
    const headers = {};
    if (accountSid && authToken) {
      headers.Authorization = `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`;
    }
    const res = await fetchImpl(event.imageUrl, { headers });
    if (!res.ok) return null;
    const buffer = Buffer.from(await res.arrayBuffer());
    if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) return null;
    return {
      imageBuffer: buffer,
      mimeType: event.imageMime || res.headers?.get?.("content-type") || "image/jpeg",
    };
  }

  async function diagnoseImage({ imageBuffer, mimeType, language, cropName, caption }) {
    const cropFromCaption = caption ? findCropInText(caption)?.name : null;
    const cropLabel = cropName || cropFromCaption || undefined;
    const outcome = await analyzeImageWithFallbackChain(
      { imageBuffer, mimeType: mimeType || "image/jpeg", language, crop: cropLabel },
      { env, fetchImpl }
    );
    return formatDiseaseReply({ outcome, language, env, cropName: cropLabel });
  }

  async function handleImageEvent(event, language) {
    const t = botText(language);
    const caption = String(event.caption || event.text || "").trim();
    const cropFromCaption = caption ? findCropInText(caption) : null;

    let downloaded = null;
    if (event.provider === "meta" && event.imageId) {
      downloaded = await downloadMetaImage(event.imageId);
    } else if (event.provider === "twilio" && event.imageUrl) {
      downloaded = await downloadTwilioImage(event);
    }
    if (!downloaded) {
      try {
        downloaded = await downloadMetaImage(event.imageId);
      } catch {
        downloaded = null;
      }
    }
    if (!downloaded) {
      try {
        downloaded = await downloadTwilioImage(event);
      } catch {
        downloaded = null;
      }
    }
    if (!downloaded) return t.imageFailed;

    if (cropFromCaption) {
      return diagnoseImage({
        imageBuffer: downloaded.imageBuffer,
        mimeType: downloaded.mimeType,
        language,
        cropName: cropFromCaption.name,
        caption,
      });
    }
    setPendingImage(event.from, downloaded.imageBuffer, downloaded.mimeType);
    return t.imageAskCrop;
  }

  async function handleTextEvent(event, language) {
    const t = botText(language);
    const rawText = String(event.text || event.caption || "").trim();
    const command = matchCommand(rawText);

    if (command === "help") return t.help;
    if (command === "apk") {
      return androidAppUrl ? t.apk(androidAppUrl) : t.apkNoLink;
    }
    if (command === "lang") {
      const arg = commandArgument(rawText, "lang");
      const code = resolveLanguageCode(arg);
      if (!code) return t.langBad;
      setStoredLanguage(event.from, code);
      const info = getLanguageInfo(code);
      const localized = botText(code);
      return localized.langSet(`${info.nativeName} (${info.englishName})`);
    }
    if (command === "mandi") {
      return buildMandiFromMessage({
        message: rawText,
        language,
        env,
        fetchImpl,
        resourceId: env.DATA_GOV_RESOURCE_ID,
      });
    }
    if (command === "fertilizer") {
      return buildFertilizerFromMessage({ message: rawText, language });
    }
    if (!rawText) return t.photoHint;

    const pending = getPendingImage(event.from);
    if (pending) {
      const crop = normalizeCropToken(rawText) || findCropInText(rawText);
      if (crop) {
        clearPendingImage(event.from);
        return diagnoseImage({
          imageBuffer: pending.imageBuffer,
          mimeType: pending.mimeType,
          language,
          cropName: crop.name,
          caption: rawText,
        });
      }
    }

    if (MANDI_KEYWORDS.test(rawText)) {
      return buildMandiFromMessage({ message: rawText, language, env, fetchImpl, resourceId: env.DATA_GOV_RESOURCE_ID });
    }
    if (FERTILIZER_KEYWORDS.test(rawText)) {
      return buildFertilizerFromMessage({ message: rawText, language });
    }

    const gemini = await generateChatReplyWithGemini(
      { message: rawText, language, selectedFarm: null, selectedCrop: null, weatherContext: null },
      { env, fetchImpl }
    ).catch(() => null);
    if (gemini && gemini.reply) {
      return truncateMessage(toWhatsAppMarkdown(gemini.reply));
    }
    const localGuide = buildLocalCropGuideReply({ message: rawText, language });
    if (localGuide) return localGuide;
    return truncateMessage(toWhatsAppMarkdown(t.photoHint));
  }

  async function processEvent(event) {
    const language = resolveLanguage(event.from, event.text || event.caption || "");
    try {
      if (event.type === "image" || event.imageId || event.imageUrl) {
        return await handleImageEvent(event, language);
      }
      return await handleTextEvent(event, language);
    } catch (error) {
      logger.error?.("WhatsApp bot event failed:", error?.message || error);
      return botText(language).genericError;
    }
  }

  async function sendMetaMessage(toDigits, body) {
    const accessToken = String(env.WHATSAPP_ACCESS_TOKEN || "").trim();
    const phoneNumberId = String(env.WHATSAPP_PHONE_NUMBER_ID || "").trim();
    if (!accessToken || !phoneNumberId) {
      logger.info?.(
        `[WhatsApp bot][meta-not-configured] to=***${String(toDigits).slice(-4)}\n${body}`
      );
      return { mode: "log-only", messageId: null };
    }
    const response = await fetchImpl(
      `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(phoneNumberId)}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: String(toDigits),
          type: "text",
          text: { body, preview_url: true },
        }),
      }
    );
    if (!response.ok) {
      throw new Error(`Meta WhatsApp send failed (HTTP ${response.status})`);
    }
    const payload = await response.json().catch(() => null);
    return {
      mode: "meta",
      messageId: payload?.messages?.[0]?.id || null,
    };
  }

  async function sendTwilioMessage(toDigits, body) {
    if (!twilioService) {
      logger.info?.(
        `[WhatsApp bot][twilio-not-configured] to=***${String(toDigits).slice(-4)}\n${body}`
      );
      return { mode: "log-only", messageId: null };
    }
    const result = await twilioService.sendMessage(toE164(toDigits), body);
    return result;
  }

  async function deliverReply(event, replyText) {
    const body = truncateMessage(replyText);
    if (event.provider === "meta") {
      await sendMetaMessage(event.from, body);
    } else if (event.provider === "twilio") {
      await sendTwilioMessage(event.from, body);
    }
  }

  app.get(BOT_PATH, (req, res) => {
    const mode = req.query?.["hub.mode"];
    const token = req.query?.["hub.verify_token"];
    const challenge = req.query?.["hub.challenge"];
    if (mode === "subscribe" && token === verifyToken && challenge) {
      return res.status(200).send(String(challenge));
    }
    return res.status(403).send("Forbidden");
  });

  app.post(BOT_PATH, async (req, res) => {
    const body = req.body || {};

    const metaEvents = parseMetaMessages(body);
    if (metaEvents.length) {
      res.status(200).json({ success: true });
      for (const event of metaEvents) {
        if (event.id && isDuplicate(event.id)) continue;
        try {
          const reply = await processEvent(event);
          if (reply) await deliverReply(event, reply);
        } catch (error) {
          logger.error?.("WhatsApp Meta event failed:", error?.message || error);
        }
      }
      return;
    }

    const twilioEvent = parseTwilioMessage(body);
    if (twilioEvent) {
      if (twilioEvent.id && isDuplicate(twilioEvent.id)) {
        return res.status(200).type("text/xml").send(buildTwiml(""));
      }
      const reply = await processEvent(twilioEvent);
      // Prefer synchronous TwiML so Twilio shows the answer immediately;
      // also best-effort REST send when Twilio credentials are configured
      // and the reply came from an async image flow.
      res.status(200).type("text/xml").send(buildTwiml(reply || ""));
      return;
    }

    return res.status(200).json({ success: true, ignored: true });
  });

  return {
    verifyToken,
    isDuplicate,
    resolveLanguage,
    processEvent,
    _state: { seenIds, languagePrefs, pendingImages },
  };
}

module.exports = {
  BOT_PATH,
  DEFAULT_VERIFY_TOKEN,
  MAX_MESSAGE_CHARS,
  SCRIPT_RANGES,
  BOT_TEXTS,
  cleanPhone,
  toE164,
  detectLanguageFromText,
  resolveLanguageCode,
  escapeXml,
  buildTwiml,
  toWhatsAppMarkdown,
  truncateMessage,
  parseMetaMessages,
  parseTwilioMessage,
  normalizeCropToken,
  findCropInText,
  matchCommand,
  commandArgument,
  bulletList,
  formatDiseaseReply,
  formatFertilizerReply,
  formatMandiReply,
  buildLocalCropGuideReply,
  buildFertilizerFromMessage,
  buildMandiFromMessage,
  registerWhatsAppBot,
};
