"use strict";

// Automatic WhatsApp Welcome Note sent after a farmer's mobile-number OTP
// verification / phone registration issues a session token. Delivery reuses
// the existing provider order: Meta Cloud API (template when configured,
// otherwise free-form text) -> Twilio WhatsApp -> console log-only fallback
// in non-production. Sends are de-duplicated per E.164 number for 24h
// (bounded in-memory TTL map, 5000 entries) unless "on every login" is set.

const { normalizePhoneNumber } = require("./authValidation");
const { normalizeLanguageCode } = require("./languageRegistry");

const GRAPH_VERSION = "v21.0";
const WELCOME_TTL_MS = 24 * 60 * 60 * 1000;
const WELCOME_MAX_ENTRIES = 5000;
const DEFAULT_HELPLINE = "+91 93904 58793 | ayvamaiofficial@gmail.com";

class WhatsAppWelcomeError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

function isWelcomeEnabled(env) {
  return String(env.WHATSAPP_WELCOME_ENABLED || "true").trim().toLowerCase() !== "false";
}

function isWelcomeOnEveryLogin(env) {
  return String(env.WHATSAPP_WELCOME_ON_EVERY_LOGIN || "false").trim().toLowerCase() === "true";
}

// Native translations (en + 12 core languages). Remaining 23-app languages
// use buildFallbackWelcomeText: native greeting + localized intro when
// available, otherwise the English template.
const WELCOME_TEXTS = {
  en: {
    greeting: (name) => `*Namaste ${name}! Welcome to AYVAM AI — Agricultural Yield & Vision Assistance Management 🌱*`,
    intro: "Your account is now active! You can also get 24/7 crop help right here on WhatsApp:",
    tips: [
      "📸 *Send a leaf photo* for instant disease diagnosis & remedies",
      "🌾 *MANDI <crop>* for live market rates",
      "🧪 *FERTILIZER <crop>* for dosage advice",
      "📲 *APK* for the Android app download link",
    ],
    helplineLabel: "Farmer Helpline",
  },
  hi: {
    greeting: (name) => `*नमस्ते ${name}! AYVAM AI में आपका स्वागत है — Agricultural Yield & Vision Assistance Management 🌱*`,
    intro: "आपका खाता अब सक्रिय है! अब आप यहां WhatsApp पर भी 24/7 फसल सहायता पा सकते हैं:",
    tips: [
      "📸 *पत्ते की फोटो भेजें* — तुरंत रोग पहचान और उपचार के लिए",
      "🌾 *MANDI <फसल>* — लाइव मंडी भाव के लिए",
      "🧪 *FERTILIZER <फसल>* — खुराक सलाह के लिए",
      "📲 *APK* — Android ऐप डाउनलोड लिंक के लिए",
    ],
    helplineLabel: "किसान हेल्पलाइन",
  },
  te: {
    greeting: (name) => `*నమస్తే ${name}! AYVAM AI కు స్వాగతం — Agricultural Yield & Vision Assistance Management 🌱*`,
    intro: "మీ ఖాతా ఇప్పుడు సక్రియం అయింది! ఇక్కడ WhatsApp లో కూడా మీరు 24/7 పంట సహాయం పొందవచ్చు:",
    tips: [
      "📸 *ఆకు ఫోటో పంపండి* — తక్షణ వ్యాధి గుర్తింపు & నివారణ కోసం",
      "🌾 *MANDI <పంట>* — లైవ్ మార్కెట్ ధరల కోసం",
      "🧪 *FERTILIZER <పంట>* — మోతాదు సలహా కోసం",
      "📲 *APK* — Android యాప్ డౌన్‌లోడ్ లింక్ కోసం",
    ],
    helplineLabel: "రైతు హెల్ప్‌లైన్",
  },
  ta: {
    greeting: (name) => `*வணக்கம் ${name}! AYVAM AI-க்கு வரவேற்கிறோம் — Agricultural Yield & Vision Assistance Management 🌱*`,
    intro: "உங்கள் கணக்கு இப்போது செயலில் உள்ளது! இங்கே WhatsApp-இலும் 24/7 பயிர் உதவி பெறலாம்:",
    tips: [
      "📸 *இலை புகைப்படத்தை அனுப்புங்கள்* — உடனடி நோய் கண்டறிதல் & தீர்வுகளுக்கு",
      "🌾 *MANDI <பயிர்>* — நேரடி சந்தை விலைகளுக்கு",
      "🧪 *FERTILIZER <பயிர்>* — அளவு ஆலோசனைக்கு",
      "📲 *APK* — Android செயலி பதிவிறக்க இணைப்புக்கு",
    ],
    helplineLabel: "விவசாயி உதவி எண்",
  },
  kn: {
    greeting: (name) => `*ನಮಸ್ತೆ ${name}! AYVAM AI ಗೆ ಸುಸ್ವಾಗತ — Agricultural Yield & Vision Assistance Management 🌱*`,
    intro: "ನಿಮ್ಮ ಖಾತೆ ಈಗ ಸಕ್ರಿಯವಾಗಿದೆ! ಇಲ್ಲಿ WhatsApp ನಲ್ಲೂ ನೀವು 24/7 ಬೆಳೆ ಸಹಾಯ ಪಡೆಯಬಹುದು:",
    tips: [
      "📸 *ಎಲೆ ಫೋಟೋ ಕಳುಹಿಸಿ* — ತಕ್ಷಣ ರೋಗ ಪತ್ತೆ ಮತ್ತು ಪರಿಹಾರಕ್ಕಾಗಿ",
      "🌾 *MANDI <ಬೆಳೆ>* — ನೇರ ಮಾರುಕಟ್ಟೆ ದರಗಳಿಗಾಗಿ",
      "🧪 *FERTILIZER <ಬೆಳೆ>* — ಡೋಸೇಜ್ ಸಲಹೆಗಾಗಿ",
      "📲 *APK* — Android ಅಪ್ಲಿಕೇಶನ್ ಡೌನ್‌ಲೋಡ್ ಲಿಂಕ್‌ಗಾಗಿ",
    ],
    helplineLabel: "ರೈತ ಸಹಾಯವಾಣಿ",
  },
  ml: {
    greeting: (name) => `*നമസ്തെ ${name}! AYVAM AI-യിലേക്ക് സ്വാഗതം — Agricultural Yield & Vision Assistance Management 🌱*`,
    intro: "നിങ്ങളുടെ അക്കൗണ്ട് ഇപ്പോൾ സജീവമാണ്! ഇവിടെ WhatsApp-ലും 24/7 വിള സഹായം ലഭിക്കും:",
    tips: [
      "📸 *ഇല ഫോട്ടോ അയയ്ക്കുക* — തൽക്ഷണ രോഗ നിർണ്ണയത്തിനും പരിഹാരങ്ങൾക്കും",
      "🌾 *MANDI <വിള>* — തത്സമയ മാർക്കറ്റ് നിരക്കുകൾക്ക്",
      "🧪 *FERTILIZER <വിള>* — ഡോസേജ് ഉപദേശത്തിന്",
      "📲 *APK* — Android ആപ്പ് ഡൗൺലോഡ് ലിങ്കിന്",
    ],
    helplineLabel: "കർഷക ഹെൽപ്പ്‌ലൈൻ",
  },
  mr: {
    greeting: (name) => `*नमस्कार ${name}! AYVAM AI मध्ये आपले स्वागत आहे — Agricultural Yield & Vision Assistance Management 🌱*`,
    intro: "तुमचे खाते आता सक्रिय आहे! येथे WhatsApp वरही तुम्हाला 24/7 पीक मदत मिळेल:",
    tips: [
      "📸 *पानाचा फोटो पाठवा* — त्वरित रोग निदान आणि उपायांसाठी",
      "🌾 *MANDI <पीक>* — थेट बाजार भावांसाठी",
      "🧪 *FERTILIZER <पीक>* — डोस सल्ल्यासाठी",
      "📲 *APK* — Android अॅप डाउनलोड लिंकसाठी",
    ],
    helplineLabel: "शेतकरी हेल्पलाईन",
  },
  gu: {
    greeting: (name) => `*નમસ્તે ${name}! AYVAM AI માં આપનું સ્વાગત છે — Agricultural Yield & Vision Assistance Management 🌱*`,
    intro: "તમારું ખાતું હવે સક્રિય છે! અહીં WhatsApp પર પણ તમને 24/7 પાક સહાય મળશે:",
    tips: [
      "📸 *પાનનો ફોટો મોકલો* — તાત્કાલિક રોગ ઓળખ અને ઉપાયો માટે",
      "🌾 *MANDI <પાક>* — લાઇવ મંડી ભાવ માટે",
      "🧪 *FERTILIZER <પાક>* — ડોઝ સલાહ માટે",
      "📲 *APK* — Android એપ ડાઉનલોડ લિંક માટે",
    ],
    helplineLabel: "ખેડૂત હેલ્પલાઇન",
  },
  bn: {
    greeting: (name) => `*নমস্কার ${name}! AYVAM AI-তে স্বাগতম — Agricultural Yield & Vision Assistance Management 🌱*`,
    intro: "আপনার অ্যাকাউন্ট এখন সক্রিয়! এখানে WhatsApp-এও আপনি 24/7 ফসলের সাহায্য পাবেন:",
    tips: [
      "📸 *পাতার ছবি পাঠান* — তাৎক্ষণিক রোগ নির্ণয় ও প্রতিকারের জন্য",
      "🌾 *MANDI <ফসল>* — লাইভ বাজার দরের জন্য",
      "🧪 *FERTILIZER <ফসল>* — ডোজ পরামর্শের জন্য",
      "📲 *APK* — Android অ্যাপ ডাউনলোড লিংকের জন্য",
    ],
    helplineLabel: "কৃষক হেল্পলাইন",
  },
  pa: {
    greeting: (name) => `*ਸਤ ਸ੍ਰੀ ਅਕਾਲ ${name}! AYVAM AI ਵਿੱਚ ਤੁਹਾਡਾ ਸਵਾਗਤ ਹੈ — Agricultural Yield & Vision Assistance Management 🌱*`,
    intro: "ਤੁਹਾਡਾ ਖਾਤਾ ਹੁਣ ਸਰਗਰਮ ਹੈ! ਇੱਥੇ WhatsApp 'ਤੇ ਵੀ ਤੁਹਾਨੂੰ 24/7 ਫ਼ਸਲ ਸਹਾਇਤਾ ਮਿਲੇਗੀ:",
    tips: [
      "📸 *ਪੱਤੇ ਦੀ ਫੋਟੋ ਭੇਜੋ* — ਤੁਰੰਤ ਬਿਮਾਰੀ ਪਛਾਣ ਅਤੇ ਹੱਲਾਂ ਲਈ",
      "🌾 *MANDI <ਫ਼ਸਲ>* — ਲਾਈਵ ਮੰਡੀ ਭਾਅ ਲਈ",
      "🧪 *FERTILIZER <ਫ਼ਸਲ>* — ਖ਼ੁਰਾਕ ਸਲਾਹ ਲਈ",
      "📲 *APK* — Android ਐਪ ਡਾਊਨਲੋਡ ਲਿੰਕ ਲਈ",
    ],
    helplineLabel: "ਕਿਸਾਨ ਹੈਲਪਲਾਈਨ",
  },
  or: {
    greeting: (name) => `*ନମସ୍କାର ${name}! AYVAM AI କୁ ସ୍ୱାଗତ — Agricultural Yield & Vision Assistance Management 🌱*`,
    intro: "ଆପଣଙ୍କ ଖାତା ବର୍ତ୍ତମାନ ସକ୍ରିୟ! ଏଠାରେ WhatsApp ରେ ମଧ୍ୟ 24/7 ଫସଲ ସହାୟତା ମିଳିବ:",
    tips: [
      "📸 *ପତ୍ର ଫଟୋ ପଠାନ୍ତୁ* — ତୁରନ୍ତ ରୋଗ ନିର୍ଣ୍ଣୟ ଓ ପ୍ରତିକାର ପାଇଁ",
      "🌾 *MANDI <ଫସଲ>* — ଲାଇଭ୍ ମଣ୍ଡି ଦର ପାଇଁ",
      "🧪 *FERTILIZER <ଫସଲ>* — ଡୋଜ୍ ପରାମର୍ଶ ପାଇଁ",
      "📲 *APK* — Android ଆପ୍ ଡାଉନଲୋଡ୍ ଲିଙ୍କ୍ ପାଇଁ",
    ],
    helplineLabel: "କୃଷକ ହେଲ୍ପଲାଇନ୍",
  },
  as: {
    greeting: (name) => `*নমস্কাৰ ${name}! AYVAM AI-লৈ স্বাগতম — Agricultural Yield & Vision Assistance Management 🌱*`,
    intro: "আপোনাৰ একাউণ্ট এতিয়া সক্ৰিয়! ইয়াত WhatsApp-তো আপুনি 24/7 শস্য সহায় পাব:",
    tips: [
      "📸 *পাতৰ ফটো পঠিয়াওক* — তৎক্ষণাৎ ৰোগ নিৰ্ণয় আৰু প্ৰতিকাৰৰ বাবে",
      "🌾 *MANDI <শস্য>* — লাইভ বজাৰ দামৰ বাবে",
      "🧪 *FERTILIZER <শস্য>* — ড’জ পৰামৰ্শৰ বাবে",
      "📲 *APK* — Android অ্যাপ ডাউনলোড লিংকৰ বাবে",
    ],
    helplineLabel: "কৃষক হেল্পলাইন",
  },
  ur: {
    greeting: (name) => `*السلام علیکم ${name}! AYVAM AI میں خوش آمدید — Agricultural Yield & Vision Assistance Management 🌱*`,
    intro: "آپ کا اکاؤنٹ اب فعال ہے! یہاں WhatsApp پر بھی آپ کو 24/7 فصل کی مدد ملے گی:",
    tips: [
      "📸 *پتے کی تصویر بھیجیں* — فوری بیماری کی شناخت اور علاج کے لیے",
      "🌾 *MANDI <فصل>* — لائیو منڈی نرخوں کے لیے",
      "🧪 *FERTILIZER <فصل>* — خوراک کے مشورے کے لیے",
      "📲 *APK* — Android ایپ ڈاؤن لوڈ لنک کے لیے",
    ],
    helplineLabel: "کسان ہیلپ لائن",
  },
};

const FALLBACK_GREETINGS = {
  brx: (n) => `*Namaste ${n}! AYVAM AI-आव स्वागत — Agricultural Yield & Vision Assistance Management 🌱*`,
  doi: (n) => `*नमस्कार ${n}! AYVAM AI विच स्वागत — Agricultural Yield & Vision Assistance Management 🌱*`,
  kok: (n) => `*नमस्कार ${n}! AYVAM AI-तुमकां स्वागत — Agricultural Yield & Vision Assistance Management 🌱*`,
  mai: (n) => `*नमस्कार ${n}! AYVAM AI में अहाँक स्वागत — Agricultural Yield & Vision Assistance Management 🌱*`,
  mni: (n) => `*নমস্কাৰ ${n}! AYVAM AI দা শাগতলিবা — Agricultural Yield & Vision Assistance Management 🌱*`,
  ne: (n) => `*नमस्ते ${n}! AYVAM AI मा स्वागत छ — Agricultural Yield & Vision Assistance Management 🌱*`,
  sa: (n) => `*नमस्कार ${n}! AYVAM AI इति स्वागतम् — Agricultural Yield & Vision Assistance Management 🌱*`,
  sat: (n) => `*ᱡᱚᱦᱟᱨ ${n}! AYVAM AI ᱨᱮ ᱥᱮᱞᱮᱫ ᱥᱟᱜᱩᱱ — Agricultural Yield & Vision Assistance Management 🌱*`,
  ks: (n) => `*آداب ${n}! AYVAM AI تس منز خوش آمدید — Agricultural Yield & Vision Assistance Management 🌱*`,
  sd: (n) => `*نمسڪار ${n}! AYVAM AI ۾ ڀلي ڪري آيا — Agricultural Yield & Vision Assistance Management 🌱*`,
};

function cleanFarmerName(name) {
  const cleaned = String(name || "")
    .replace(/[*_`~<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
  return cleaned.length >= 2 ? cleaned : "Farmer";
}

function buildWelcomeText({ name, language, isNewUser = false, helpline } = {}) {
  const code = normalizeLanguageCode(language);
  const farmerName = cleanFarmerName(name);
  const contact = String(helpline || "").trim() || DEFAULT_HELPLINE;
  const native = WELCOME_TEXTS[code];
  const greeting = native
    ? native.greeting(farmerName)
    : (FALLBACK_GREETINGS[code] || WELCOME_TEXTS.en.greeting)(farmerName);
  const intro = native ? native.intro : WELCOME_TEXTS.en.intro;
  const tips = native ? native.tips : WELCOME_TEXTS.en.tips;
  const helplineLabel = native ? native.helplineLabel : WELCOME_TEXTS.en.helplineLabel;
  return [greeting, "", intro, ...tips, "", `${helplineLabel}: ${contact}`].join("\n");
}

function buildFallbackWelcomeText(args) {
  return buildWelcomeText(args);
}

// ---------- provider plumbing (mirrors whatsappOtp.js) ----------
function metaConfig(env) {
  const accessToken = String(env.WHATSAPP_ACCESS_TOKEN || "").trim();
  const phoneNumberId = String(env.WHATSAPP_PHONE_NUMBER_ID || "").trim();
  if (!accessToken || !phoneNumberId) return null;
  return { accessToken, phoneNumberId, templateName: String(env.WHATSAPP_WELCOME_TEMPLATE_NAME || "").trim() };
}
function twilioConfig(env) {
  const accountSid = String(env.TWILIO_ACCOUNT_SID || "").trim();
  const authToken = String(env.TWILIO_AUTH_TOKEN || "").trim();
  if (!accountSid || !authToken) return null;
  return { accountSid, authToken };
}
function whatsappFrom(env) {
  const raw = String(env.TWILIO_WHATSAPP_FROM || env.TWILIO_WHATSAPP_NUMBER || "").trim();
  if (!raw) return "";
  return raw.startsWith("whatsapp:") ? raw : `whatsapp:${raw}`;
}
function buildMetaTextPayload({ phone, text }) {
  return { messaging_product: "whatsapp", recipient_type: "individual", to: String(phone).replace(/\D/g, ""), type: "text", text: { body: text } };
}
function buildMetaTemplatePayload({ phone, name, language, templateName }) {
  const parameters = name ? [{ type: "text", text: cleanFarmerName(name) }] : [];
  return { messaging_product: "whatsapp", recipient_type: "individual", to: String(phone).replace(/\D/g, ""), type: "template", template: { name: templateName, language: { code: normalizeLanguageCode(language), policy: "deterministic" }, components: parameters.length ? [{ type: "body", parameters }] : [] } };
}
function buildTwilioWelcomeForm({ phone, body, from }) {
  return new URLSearchParams({ To: `whatsapp:${normalizePhoneNumber(phone) || String(phone)}`, From: from, Body: body });
}
async function postJson(fetchImpl, url, payload, headers) {
  const response = await fetchImpl(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(payload), signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new WhatsAppWelcomeError("WHATSAPP_PROVIDER_ERROR", `WhatsApp provider rejected the message (HTTP ${response.status}).`);
  const result = await response.json().catch(() => null);
  return result?.messages?.[0]?.id || result?.sid || null;
}
async function postForm(fetchImpl, url, form, headers) {
  const response = await fetchImpl(url, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", ...headers }, body: form.toString(), signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new WhatsAppWelcomeError("WHATSAPP_PROVIDER_ERROR", `WhatsApp provider rejected the message (HTTP ${response.status}).`);
  const result = await response.json().catch(() => null);
  return result?.sid || null;
}

function createWhatsAppWelcomeSender(options = {}) {
  const sentAtByPhone = new Map();
  const now = typeof options.now === "function" ? options.now : () => Date.now();
  const resolveEnv = () => options.env || process.env;
  const resolveLogger = () => options.logger || console;
  const resolveFetch = () => options.fetchImpl || globalThis.fetch;
  function pruneExpired(at) {
    for (const [phone, sentAt] of sentAtByPhone) {
      if (at - sentAt >= WELCOME_TTL_MS) sentAtByPhone.delete(phone);
    }
  }
  function markSent(e164, at) {
    sentAtByPhone.delete(e164);
    sentAtByPhone.set(e164, at);
    pruneExpired(at);
    while (sentAtByPhone.size > WELCOME_MAX_ENTRIES) {
      const oldest = sentAtByPhone.keys().next().value;
      if (oldest === undefined) break;
      sentAtByPhone.delete(oldest);
    }
  }
  function isConfigured() {
    const env = resolveEnv();
    return Boolean(metaConfig(env) || (twilioConfig(env) && whatsappFrom(env)));
  }
  async function deliverText(e164, textBody) {
    const env = resolveEnv();
    const fetchImpl = resolveFetch();
    const meta = metaConfig(env);
    if (meta) {
      const messageId = await postJson(fetchImpl, `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(meta.phoneNumberId)}/messages`, buildMetaTextPayload({ phone: e164, text: textBody }), { Authorization: `Bearer ${meta.accessToken}` });
      return { mode: "meta", messageId };
    }
    const twilio = twilioConfig(env);
    if (twilio && whatsappFrom(env)) {
      const auth = `Basic ${Buffer.from(`${twilio.accountSid}:${twilio.authToken}`).toString("base64")}`;
      const messageId = await postForm(fetchImpl, `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twilio.accountSid)}/Messages.json`, buildTwilioWelcomeForm({ phone: e164, body: textBody, from: whatsappFrom(env) }), { Authorization: auth });
      return { mode: "twilio-whatsapp", messageId };
    }
    throw new WhatsAppWelcomeError("WHATSAPP_WELCOME_NOT_CONFIGURED", "WhatsApp welcome note is not configured.");
  }

  async function sendWhatsAppWelcomeNote({ phone, name, language, isNewUser = false, helpline } = {}) {
    const env = resolveEnv();
    const e164 = normalizePhoneNumber(phone);
    if (!e164) throw new WhatsAppWelcomeError("INVALID_PHONE", "Enter a valid mobile number, such as +91 9876543210.");
    if (!isWelcomeEnabled(env)) return { sent: false, reason: "disabled", mode: null, messageId: null };
    const at = now();
    if (!isWelcomeOnEveryLogin(env)) {
      const last = sentAtByPhone.get(e164);
      if (last !== undefined) {
        if (at - last < WELCOME_TTL_MS) return { sent: false, reason: "duplicate", mode: null, messageId: null };
        sentAtByPhone.delete(e164);
      }
    }
    const body = buildWelcomeText({ name, language, isNewUser, helpline });
    const meta = metaConfig(env);
    let result = null;
    let lastError = null;
    if (meta && meta.templateName) {
      try {
        const messageId = await postJson(resolveFetch(), `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(meta.phoneNumberId)}/messages`, buildMetaTemplatePayload({ phone: e164, name, language, templateName: meta.templateName }), { Authorization: `Bearer ${meta.accessToken}` });
        result = { mode: "meta-template", messageId };
      } catch (error) { lastError = error; }
    }
    if (!result) {
      try { result = await deliverText(e164, body); } catch (error) { lastError = error; }
    }
    if (!result) {
      if (lastError && lastError.code === "WHATSAPP_WELCOME_NOT_CONFIGURED") {
        if (env.NODE_ENV !== "production") {
          resolveLogger().info?.(`[WhatsApp welcome][log-only] to=***${e164.slice(-4)}\n${body}`);
          markSent(e164, at);
          return { sent: true, reason: "log-only", mode: "log-only", messageId: null };
        }
        return { sent: false, reason: "not-configured", mode: null, messageId: null };
      }
      if (lastError) throw lastError;
      throw new WhatsAppWelcomeError("WHATSAPP_WELCOME_NOT_CONFIGURED", "WhatsApp welcome note is not configured.");
    }
    markSent(e164, at);
    return { sent: true, reason: "sent", mode: result.mode, messageId: result.messageId || null };
  }
  function triggerWhatsAppWelcomeNote(payload) {
    const promise = Promise.resolve().then(() => sendWhatsAppWelcomeNote(payload)).catch((error) => {
      try { resolveLogger().error?.("[WhatsApp welcome] failed:", error?.code || error?.message || error); } catch { /* never break login */ }
      return { sent: false, reason: "error", mode: null, messageId: null };
    });
    promise.catch(() => {});
    if (typeof options.onBackground === "function") { try { options.onBackground(promise); } catch { /* ignore */ } }
    return promise;
  }

  async function sendViaMeta(e164, text) {
    const env = resolveEnv();
    const meta = metaConfig(env);
    if (!meta) throw new WhatsAppWelcomeError("WHATSAPP_WELCOME_NOT_CONFIGURED", "Meta WhatsApp is not configured.");
    const messageId = await postJson(resolveFetch(), `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(meta.phoneNumberId)}/messages`, buildMetaTextPayload({ phone: e164, text }), { Authorization: `Bearer ${meta.accessToken}` });
    return { mode: "meta", messageId };
  }
  async function sendViaTwilio(e164, text) {
    const env = resolveEnv();
    const twilio = twilioConfig(env);
    if (!twilio || !whatsappFrom(env)) throw new WhatsAppWelcomeError("WHATSAPP_WELCOME_NOT_CONFIGURED", "Twilio WhatsApp is not configured.");
    const auth = `Basic ${Buffer.from(`${twilio.accountSid}:${twilio.authToken}`).toString("base64")}`;
    const messageId = await postForm(resolveFetch(), `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twilio.accountSid)}/Messages.json`, buildTwilioWelcomeForm({ phone: e164, body: text, from: whatsappFrom(env) }), { Authorization: auth });
    return { mode: "twilio-whatsapp", messageId };
  }
  return {
    sendWhatsAppWelcomeNote,
    triggerWhatsAppWelcomeNote,
    isConfigured,
    isWelcomeEnabled: () => isWelcomeEnabled(resolveEnv()),
    sendViaMeta,
    sendViaTwilio,
    _sentAtByPhone: sentAtByPhone,
  };
}
function createWhatsAppWelcomeService(options = {}) { return createWhatsAppWelcomeSender(options); }
const defaultWelcomeSender = createWhatsAppWelcomeSender();
async function sendWhatsAppWelcomeNote(payload) { return defaultWelcomeSender.sendWhatsAppWelcomeNote(payload); }
async function triggerWhatsAppWelcomeNote(payload) { return defaultWelcomeSender.triggerWhatsAppWelcomeNote(payload); }
module.exports = {
  GRAPH_VERSION, WELCOME_TTL_MS, WELCOME_MAX_ENTRIES, DEFAULT_HELPLINE,
  WhatsAppWelcomeError, WELCOME_TEXTS, FALLBACK_GREETINGS, cleanFarmerName,
  buildWelcomeText, buildFallbackWelcomeText, isWelcomeEnabled, isWelcomeOnEveryLogin,
  metaConfig, twilioConfig, whatsappFrom, buildMetaTextPayload, buildMetaTemplatePayload,
  buildTwilioWelcomeForm, createWhatsAppWelcomeSender, createWhatsAppWelcomeService,
  sendWhatsAppWelcomeNote, triggerWhatsAppWelcomeNote,
};


