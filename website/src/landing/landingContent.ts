// Public landing-page content for AYVAM AI. Kept as plain data (no JSX) so it
// can be unit-tested with the Node test runner, like the other *UiText modules.
import { mergeLocale, getGeneratedLocale } from "../i18n/localize.ts";
import { normalizeSupportedLanguage, type SupportedLanguage } from "../i18n/languages.ts";

export const LANDING_BRAND = "AYVAM AI";
export const LANDING_EXPANSION = "Agricultural Yield & Vision Assistance Management";
export const LANDING_TAGLINE = "AI-Powered Smart Farming 🌱";
export const LANDING_VERSION = "v1.0.0";
export const LANDING_APK_FILE = "ayvam-ai-v1.0.0.apk";
export const DEFAULT_APK_DOWNLOAD_URL =
  "https://github.com/maheshwarreddybetha/AgriVision-AI/releases/latest/download/ayvam-ai-v1.0.0.apk";
export const WHATSAPP_PHONE_DISPLAY = "+91 93904 58793";
export const WHATSAPP_PHONE_LINK = "tel:+919390458793";
export const WHATSAPP_URL = "https://wa.me/919390458793";
export const WHATSAPP_CHAT_URL =
  "https://wa.me/919390458793?text=Namaste%20AYVAM%20AI!%20I%20need%20help%20with%20my%20crop.";
export const SUPPORT_EMAIL = "ayvamaiofficial@gmail.com";
export const SUPPORT_EMAIL_URL = "mailto:ayvamaiofficial@gmail.com";
export const INSTAGRAM_HANDLE = "@ayvam.ai";
export const INSTAGRAM_URL = "https://www.instagram.com/ayvam.ai";
export const APP_ROUTE = "/app";

export function getApkDownloadUrl(envValue?: string | null): string {
  const value = String(envValue || "").trim();
  return value || DEFAULT_APK_DOWNLOAD_URL;
}

export const GOVERNMENT_LINKS = [
  { label: "Government FFS Subsidy Portal — fsas.agriwelfare.gov.in", url: "https://fsas.agriwelfare.gov.in/" },
  { label: "e-Urvarak — fertilizer stock", url: "https://urvarak.nic.in/" },
] as const;

export const COMPANY_STORES = [
  { name: "IFFCO Bazar", url: "https://www.iffcobazar.in/" },
  { name: "KRIBHCO", url: "https://www.kribhco.net/" },
  { name: "Coromandel Gromor", url: "https://www.coromandel.biz/" },
  { name: "Mahadhan", url: "https://www.mahadhan.co.in/" },
  { name: "Yara India", url: "https://www.yara.in/" },
  { name: "nurture.farm", url: "https://nurture.farm/" },
] as const;

export interface LandingFeature { icon: string; title: string; text: string }
export interface LandingStrings {
  tagline: string; heroSubtitle: string; languageLabel: string;
  downloadCta: string; launchCta: string; whatsappCta: string;
  freeBadge: string; featuresTitle: string; featuresSubtitle: string;
  features: LandingFeature[]; installTitle: string; installSubtitle: string;
  steps: LandingFeature[]; qrTitle: string; qrText: string; scanHint: string;
  supportTitle: string; helplineLabel: string; emailLabel: string;
  instagramLabel: string; regionIndia: string; regionGlobal: string; footerNote: string;
}

export const LANDING_STRINGS_EN: LandingStrings = {
  tagline: LANDING_TAGLINE,
  heroSubtitle: "Diagnose crop disease from a leaf photo, get the right dosage slip for your local agri store, check live mandi prices and grow smarter — in your own language.",
  languageLabel: "Language",
  downloadCta: "Download Android APK (v1.0.0 — Free)",
  launchCta: "Launch Web App",
  whatsappCta: "Chat on WhatsApp",
  freeBadge: "Free • v1.0.0 • Android",
  featuresTitle: "Everything a farmer needs, in one app",
  featuresSubtitle: "Plantix-grade capabilities, built for Indian farms and works offline in the field.",
  features: [
    { icon: "🩺", title: "AI Crop Doctor & Leaf Disease Detection", text: "Instant camera/gallery disease identification with organic + chemical treatments and a 42-entry Offline Crop Library across 12 crops." },
    { icon: "🧾", title: "Diagnosis-to-Agri-Store & Mandi Dosage Slip", text: "Automatic bag calculator, Government FFS Subsidy Portal (fsas.agriwelfare.gov.in) & e-Urvarak stock links, official company stores (IFFCO Bazar, KRIBHCO, Coromandel Gromor, Mahadhan, Yara, nurture.farm), and affiliate agri marketplaces." },
    { icon: "📅", title: "Stage-Wise Crop Cultivation Calendar", text: "Seed-to-harvest action schedule across 12 major crops." },
    { icon: "📈", title: "Live APMC Mandi Prices & Yield Profit Calculator", text: "Real-time market rates and acre/hectare net profit estimation." },
    { icon: "👨‍🌾", title: "Farmer & Agronomist Community Q&A", text: "Peer crop troubleshooting feed — ask, answer and learn from fellow farmers." },
    { icon: "🌐", title: "22 Indian Scheduled Languages + Global Mode", text: "Seamless India (₹ / Acres) and Global ($ / € / Hectares) switching with offline support." },
  ],
  installTitle: "Install in 3 easy steps",
  installSubtitle: "No Play Store needed. The free Android APK installs in under a minute.",
  steps: [
    { icon: "⬇️", title: "Step 1 — Download", text: "Tap Download Android APK (ayvam-ai-v1.0.0.apk)." },
    { icon: "🔓", title: "Step 2 — Allow from this source", text: "Open the downloaded file and tap Allow from this source (Unknown Apps permission) if prompted by Android." },
    { icon: "✅", title: "Step 3 — Install & open", text: "Tap Install and open AYVAM AI — works right away with WhatsApp OTP mobile login, Email OTP, or Guest Mode." },
  ],
  qrTitle: "Scan to install on your phone",
  qrText: "On a computer? Point your Android camera at this QR code to download the APK directly.",
  scanHint: "Scan with your phone camera",
  supportTitle: "Official Support & Social Channels",
  helplineLabel: "Farmer Helpline & WhatsApp Business (24/7)",
  emailLabel: "Email",
  instagramLabel: "Instagram",
  regionIndia: "India (₹ / Acres)",
  regionGlobal: "Global ($ / € / Hectares)",
  footerNote: "AYVAM AI — Agricultural Yield & Vision Assistance Management. AI-Powered Smart Farming 🌱",
};
const LANDING_STRINGS_HI: LandingStrings = {
  tagline: "AI-आधारित स्मार्ट खेती 🌱",
  heroSubtitle: "पत्ते की फोटो से फसल रोग पहचानें, अपने स्थानीय एग्री स्टोर के लिए सही मात्रा पर्ची पाएं, लाइव मंडी भाव देखें और स्मार्ट खेती करें — अपनी भाषा में।",
  languageLabel: "भाषा",
  downloadCta: "Android APK डाउनलोड करें (v1.0.0 — मुफ़्त)",
  launchCta: "वेब ऐप खोलें",
  whatsappCta: "WhatsApp पर चैट करें",
  freeBadge: "मुफ़्त • v1.0.0 • Android",
  featuresTitle: "किसान की हर ज़रूरत, एक ही ऐप में",
  featuresSubtitle: "Plantix-स्तरीय क्षमताएं, भारतीय खेतों के लिए बनाई गईं और खेत में ऑफ़लाइन भी चलती हैं।",
  features: [
    { icon: "🩺", title: "AI फसल डॉक्टर और पत्ती रोग पहचान", text: "कैमरा/गैलरी से तुरंत रोग पहचान, जैविक + रासायनिक उपचार और 12 फसलों पर 42 प्रविष्टियों वाली ऑफ़लाइन फसल लाइब्रेरी।" },
    { icon: "🧾", title: "निदान से एग्री-स्टोर और मंडी मात्रा पर्ची", text: "स्वचालित बैग कैलकुलेटर, सरकारी FFS सब्सिडी पोर्टल (fsas.agriwelfare.gov.in) और e-Urvarak स्टॉक लिंक, आधिकारिक कंपनी स्टोर (IFFCO Bazar, KRIBHCO, Coromandel Gromor, Mahadhan, Yara, nurture.farm) और एफिलिएट एग्री मार्केटप्लेस।" },
    { icon: "📅", title: "चरण-वार फसल खेती कैलेंडर", text: "12 प्रमुख फसलों के लिए बीज से कटाई तक कार्य अनुसूची।" },
    { icon: "📈", title: "लाइव APMC मंडी भाव और लाभ कैलकुलेटर", text: "रीयल-टाइम बाज़ार भाव और एकड़/हेक्टेयर शुद्ध लाभ अनुमान।" },
    { icon: "👨‍🌾", title: "किसान और कृषि विशेषज्ञ समुदाय Q&A", text: "साथी किसानों से फसल समस्या का समाधान पूछें।" },
    { icon: "🌐", title: "22 भारतीय अनुसूचित भाषाएं + ग्लोबल मोड", text: "India (₹ / एकड़) और Global ($ / € / हेक्टेयर) के बीच ऑफ़लाइन सहायता के साथ सहज बदलाव।" },
  ],
  installTitle: "3 आसान चरणों में इंस्टॉल करें",
  installSubtitle: "Play Store की ज़रूरत नहीं। मुफ़्त Android APK एक मिनट से भी कम में इंस्टॉल होता है।",
  steps: [
    { icon: "⬇️", title: "चरण 1 — डाउनलोड करें", text: "Android APK डाउनलोड करें (ayvam-ai-v1.0.0.apk) पर टैप करें।" },
    { icon: "🔓", title: "चरण 2 — इस स्रोत से अनुमति दें", text: "डाउनलोड की गई फाइल खोलें और Android पूछे तो Allow from this source (Unknown Apps अनुमति) पर टैप करें।" },
    { icon: "✅", title: "चरण 3 — इंस्टॉल करें", text: "Install पर टैप करें और AYVAM AI खोलें — WhatsApp OTP मोबाइल लॉगिन, Email OTP या Guest Mode से तुरंत चलता है।" },
  ],
  qrTitle: "फोन पर इंस्टॉल के लिए स्कैन करें",
  qrText: "कंप्यूटर पर हैं? APK सीधे डाउनलोड करने के लिए Android कैमरे को इस QR कोड पर रखें।",
  scanHint: "फोन कैमरे से स्कैन करें",
  supportTitle: "आधिकारिक सहायता और सोशल चैनल",
  helplineLabel: "किसान हेल्पलाइन और WhatsApp Business (24/7)",
  emailLabel: "ईमेल",
  instagramLabel: "Instagram",
  regionIndia: "India (₹ / एकड़)",
  regionGlobal: "Global ($ / € / हेक्टेयर)",
  footerNote: LANDING_EXPANSION + " • AI-आधारित स्मार्ट खेती 🌱",
};

const LANDING_STRINGS_TE: LandingStrings = {
  tagline: "AI-శక్తితో స్మార్ట్ వ్యవసాయం 🌱",
  heroSubtitle: "ఆకు ఫోటో నుండి పంట వ్యాధిని గుర్తించండి, మీ స్థానిక అగ్రి స్టోర్ కోసం సరైన మోతాదు చిట్టా పొందండి, లైవ్ మండి ధరలు చూడండి — మీ భాషలోనే.",
  languageLabel: "భాష",
  downloadCta: "Android APK డౌన్‌లోడ్ చేయండి (v1.0.0 — ఉచితం)",
  launchCta: "వెబ్ యాప్ తెరవండి",
  whatsappCta: "WhatsApp లో చాట్ చేయండి",
  freeBadge: "ఉచితం • v1.0.0 • Android",
  featuresTitle: "రైతుకు కావాల్సినవన్నీ ఒక్క యాప్‌లోనే",
  featuresSubtitle: "Plantix-స్థాయి సామర్థ్యాలు, భారతీయ పొలాల కోసం నిర్మించబడ్డాయి, పొలంలో ఆఫ్‌లైన్‌లో కూడా పనిచేస్తాయి.",
  features: [
    { icon: "🩺", title: "AI పంట వైద్యుడు & ఆకు వ్యాధి గుర్తింపు", text: "కెమెరా/గ్యాలరీ నుండి తక్షణ వ్యాధి గుర్తింపు, సేంద్రీయ + రసాయన చికిత్సలు మరియు 12 పంటలపై 42 ఎంట్రీల ఆఫ్‌లైన్ పంట లైబ్రరీ." },
    { icon: "🧾", title: "వ్యాధి నిర్ధారణ నుండి అగ్రి-స్టోర్ & మండి మోతాదు చిట్టా", text: "ఆటోమేటిక్ బ్యాగ్ కాలిక్యులేటర్, ప్రభుత్వ FFS సబ్సిడీ పోర్టల్ (fsas.agriwelfare.gov.in) & e-Urvarak స్టాక్ లింకులు, అధికారిక కంపెనీ స్టోర్లు (IFFCO Bazar, KRIBHCO, Coromandel Gromor, Mahadhan, Yara, nurture.farm) మరియు అఫిలియేట్ అగ్రి మార్కెట్‌ప్లేస్‌లు." },
    { icon: "📅", title: "దశలవారీ పంట సాగు క్యాలెండర్", text: "12 ప్రధాన పంటలకు విత్తనం నుండి కోత వరకు కార్యాచరణ షెడ్యూల్." },
    { icon: "📈", title: "లైవ్ APMC మండి ధరలు & లాభ కాలిక్యులేటర్", text: "రియల్-టైమ్ మార్కెట్ ధరలు మరియు ఎకరం/హెక్టారుకు నికర లాభ అంచనా." },
    { icon: "👨‍🌾", title: "రైతు & వ్యవసాయ శాస్త్రవేత్త కమ్యూనిటీ Q&A", text: "సాటి రైతుల నుండి పంట సమస్యల పరిష్కారం పొందండి." },
    { icon: "🌐", title: "22 భారతీయ షెడ్యూల్ భాషలు + గ్లోబల్ మోడ్", text: "India (₹ / ఎకరాలు) మరియు Global ($ / € / హెక్టార్లు) మధ్య ఆఫ్‌లైన్ మద్దతుతో సులభ మార్పు." },
  ],
  installTitle: "3 సులభ దశల్లో ఇన్‌స్టాల్ చేయండి",
  installSubtitle: "Play Store అవసరం లేదు. ఉచిత Android APK ఒక నిమిషం లోపే ఇన్‌స్టాల్ అవుతుంది.",
  steps: [
    { icon: "⬇️", title: "దశ 1 — డౌన్‌లోడ్ చేయండి", text: "Android APK డౌన్‌లోడ్ చేయండి (ayvam-ai-v1.0.0.apk) నొక్కండి." },
    { icon: "🔓", title: "దశ 2 — ఈ మూలం నుండి అనుమతించండి", text: "డౌన్‌లోడ్ చేసిన ఫైల్ తెరిచి, Android అడిగితే Allow from this source (Unknown Apps అనుమతి) నొక్కండి." },
    { icon: "✅", title: "దశ 3 — ఇన్‌స్టాల్ చేసి తెరవండి", text: "Install నొక్కి AYVAM AI తెరవండి — WhatsApp OTP మొబైల్ లాగిన్, Email OTP లేదా Guest Mode తో వెంటనే పనిచేస్తుంది." },
  ],
  qrTitle: "మీ ఫోన్‌లో ఇన్‌స్టాల్ చేయడానికి స్కాన్ చేయండి",
  qrText: "కంప్యూటర్‌లో ఉన్నారా? APK నేరుగా డౌన్‌లోడ్ చేయడానికి మీ Android కెమెరాను ఈ QR కోడ్ వైపు చూపండి.",
  scanHint: "మీ ఫోన్ కెమెరాతో స్కాన్ చేయండి",
  supportTitle: "అధికారిక మద్దతు & సోషల్ ఛానళ్లు",
  helplineLabel: "రైతు హెల్ప్‌లైన్ & WhatsApp Business (24/7)",
  emailLabel: "ఇమెయిల్",
  instagramLabel: "Instagram",
  regionIndia: "India (₹ / ఎకరాలు)",
  regionGlobal: "Global ($ / € / హెక్టార్లు)",
  footerNote: LANDING_EXPANSION + " • AI-శక్తితో స్మార్ట్ వ్యవసాయం 🌱",
};
const LANDING_STRINGS_TA: LandingStrings = {
  tagline: "AI-ஆற்றல் ஸ்மார்ட் விவசாயம் 🌱",
  heroSubtitle: "இலை புகைப்படத்திலிருந்து பயிர் நோயைக் கண்டறியுங்கள், உங்கள் உள்ளூர் விவசாயக் கடைக்கு சரியான அளவு சீட்டைப் பெறுங்கள், நேரடி சந்தை விலைகளைப் பாருங்கள் — உங்கள் மொழியிலேயே.",
  languageLabel: "மொழி",
  downloadCta: "Android APK பதிவிறக்கவும் (v1.0.0 — இலவசம்)",
  launchCta: "வலைப் பயன்பாட்டைத் திறக்கவும்",
  whatsappCta: "WhatsApp இல் உரையாடவும்",
  freeBadge: "இலவசம் • v1.0.0 • Android",
  featuresTitle: "விவசாயிக்குத் தேவையான அனைத்தும் ஒரே பயன்பாட்டில்",
  featuresSubtitle: "Plantix-தரத் திறன்கள், இந்தியப் பண்ணைகளுக்காக உருவாக்கப்பட்டு, வயலில் ஆஃப்லைனிலும் செயல்படுகின்றன.",
  features: [
    { icon: "🩺", title: "AI பயிர் மருத்துவர் & இலை நோய் கண்டறிதல்", text: "கேமரா/கேலரியிலிருந்து உடனடி நோய் கண்டறிதல், இயற்கை + வேதியியல் சிகிச்சைகள் மற்றும் 12 பயிர்களில் 42 பதிவுகள் கொண்ட ஆஃப்லைன் பயிர் நூலகம்." },
    { icon: "🧾", title: "நோயறிதல் முதல் விவசாயக் கடை & சந்தை அளவு சீட்டு", text: "தானியங்கி பை கால்குலேட்டர், அரசு FFS மானிய இணையதளம் (fsas.agriwelfare.gov.in) & e-Urvarak இருப்பு இணைப்புகள், அதிகாரப்பூர்வ நிறுவனக் கடைகள் (IFFCO Bazar, KRIBHCO, Coromandel Gromor, Mahadhan, Yara, nurture.farm) மற்றும் இணைந்த விவசாயச் சந்தைகள்." },
    { icon: "📅", title: "கட்டம் வாரி பயிர் சாகுபடி நாட்காட்டி", text: "12 முக்கிய பயிர்களுக்கு விதை முதல் அறுவடை வரை செயல் அட்டவணை." },
    { icon: "📈", title: "நேரடி APMC சந்தை விலைகள் & லாபக் கால்குலேட்டர்", text: "நிகழ்நேர சந்தை விலைகள் மற்றும் ஏக்கர்/ஹெக்டேர் நிகர லாப மதிப்பீடு." },
    { icon: "👨‍🌾", title: "விவசாயி & விவசாய வல்லுநர் சமூக Q&A", text: "சக விவசாயிகளிடமிருந்து பயிர் பிரச்சினை தீர்வைப் பெறுங்கள்." },
    { icon: "🌐", title: "22 இந்திய அட்டவணை மொழிகள் + உலகளாவிய முறை", text: "India (₹ / ஏக்கர்) மற்றும் Global ($ / € / ஹெக்டேர்) இடையே ஆஃப்லைன் ஆதரவுடன் தடையற்ற மாற்றம்." },
  ],
  installTitle: "3 எளிய படிகளில் நிறுவவும்",
  installSubtitle: "Play Store தேவையில்லை. இலவச Android APK ஒரு நிமிடத்திற்குள் நிறுவப்படும்.",
  steps: [
    { icon: "⬇️", title: "படி 1 — பதிவிறக்கவும்", text: "Android APK பதிவிறக்கவும் (ayvam-ai-v1.0.0.apk) என்பதைத் தட்டவும்." },
    { icon: "🔓", title: "படி 2 — இந்த மூலத்திலிருந்து அனுமதிக்கவும்", text: "பதிவிறக்கிய கோப்பைத் திறந்து, Android கேட்டால் Allow from this source (Unknown Apps அனுமதி) என்பதைத் தட்டவும்." },
    { icon: "✅", title: "படி 3 — நிறுவி திறக்கவும்", text: "Install என்பதைத் தட்டி AYVAM AI-ஐ திறக்கவும் — WhatsApp OTP மொபைல் உள்நுழைவு, Email OTP அல்லது Guest Mode மூலம் உடனே செயல்படும்." },
  ],
  qrTitle: "உங்கள் தொலைபேசியில் நிறுவ ஸ்கேன் செய்யவும்",
  qrText: "கணினியில் இருக்கிறீர்களா? APK-ஐ நேரடியாகப் பதிவிறக்க உங்கள் Android கேமராவை இந்த QR குறியீட்டின் மீது காட்டவும்.",
  scanHint: "உங்கள் தொலைபேசி கேமராவால் ஸ்கேன் செய்யவும்",
  supportTitle: "அதிகாரப்பூர்வ ஆதரவு & சமூக சேனல்கள்",
  helplineLabel: "விவசாயி உதவி எண் & WhatsApp Business (24/7)",
  emailLabel: "மின்னஞ்சல்",
  instagramLabel: "Instagram",
  regionIndia: "India (₹ / ஏக்கர்)",
  regionGlobal: "Global ($ / € / ஹெக்டேர்)",
  footerNote: LANDING_EXPANSION + " • AI-ஆற்றல் ஸ்மார்ட் விவசாயம் 🌱",
};

export const LANDING_STRINGS: Partial<Record<SupportedLanguage, LandingStrings>> = {
  en: LANDING_STRINGS_EN, hi: LANDING_STRINGS_HI, te: LANDING_STRINGS_TE, ta: LANDING_STRINGS_TA,
};

export function getLandingStrings(language?: string | null): LandingStrings {
  const code = normalizeSupportedLanguage(language);
  const bundle = getGeneratedLocale(language) as { landing?: Partial<LandingStrings> } | null;
  if (bundle?.landing) {
    return mergeLocale<LandingStrings>(LANDING_STRINGS_EN, bundle.landing) as LandingStrings;
  }
  return LANDING_STRINGS[code] || LANDING_STRINGS_EN;
}
