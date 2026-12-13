import {
  asTemplateFn,
  getGeneratedLocale,
  mergeLocale,
} from "./i18n/localize.ts";

export type MandiLanguage = "en" | "te" | "hi" | "ta";
export interface MandiUiStrings {
  title: string; subtitle: string; offlineBanner: string; liveLabel: string; cachedLabel: string;
  lastUpdatedLabel: string; stateLabel: string; districtLabel: string; cropLabel: string; sortLabel: string;
  searchLabel: string; searchPlaceholder: string; allLabel: string; telanganaLabel: string; andhraLabel: string;
  riceLabel: string; cottonLabel: string; chilliLabel: string;
  sortModalLabel: string; sortGainLabel: string; sortMandiLabel: string;
  minLabel: string; modalLabel: string; maxLabel: string; perQuintalLabel: string; todayLabel: string;
  bestPriceLabel: string; arrivalDateLabel: string; mspLabel: string; aboveMSPLabel: string; belowMSPLabel: string;
  resultsLabel: (n: number) => string; noRecordsTitle: string; noRecordsHint: string; clearFiltersLabel: string;
  loadingLabel: string; retryLabel: string; trend7DayLabel: string;
}
const EN: MandiUiStrings = {
  title: "📊 Mandi Prices & Trends", subtitle: "Live APMC modal prices for rice, cotton and chilli in Telangana & Andhra Pradesh. Sell where the price is best today.",
  offlineBanner: "You are offline or the server is unreachable. Showing prices saved on this device.",
  liveLabel: "Live Agmarknet data", cachedLabel: "Saved on this device", lastUpdatedLabel: "Last updated",
  stateLabel: "State", districtLabel: "District", cropLabel: "Crop", sortLabel: "Sort by",
  searchLabel: "Search", searchPlaceholder: "Search mandi or variety (e.g. Miryalaguda, BPT-5204)…",
  allLabel: "All", telanganaLabel: "Telangana", andhraLabel: "Andhra Pradesh",
  riceLabel: "Rice / Paddy", cottonLabel: "Cotton", chilliLabel: "Chilli",
  sortModalLabel: "Highest modal price", sortGainLabel: "Biggest gain today", sortMandiLabel: "Mandi name (nearest first)",
  minLabel: "Min", modalLabel: "Modal", maxLabel: "Max", perQuintalLabel: "₹/quintal", todayLabel: "today",
  bestPriceLabel: "Best Price Today", arrivalDateLabel: "Arrival date", mspLabel: "MSP",
  aboveMSPLabel: "Above MSP", belowMSPLabel: "Below MSP",
  resultsLabel: (n) => (n === 1 ? "1 mandi shown" : `${n} mandis shown`),
  noRecordsTitle: "No mandi prices found", noRecordsHint: "Try a different search or clear the filters.", clearFiltersLabel: "Clear filters",
  loadingLabel: "Loading mandi prices…", retryLabel: "Retry", trend7DayLabel: "7-day modal trend",
};
const TE: MandiUiStrings = {
  title: "📊 మండి ధరలు & ట్రెండ్", subtitle: "తెలంగాణ & ఆంధ్రప్రదేశ్‌లో వరి, పత్తి, మిర్చి కోసం లైవ్ APMC మోడల్ ధరలు. ఈరోజు ఉత్తమ ధర ఉన్న మండికి అమ్మండి.",
  offlineBanner: "మీరు ఆఫ్‌లైన్‌లో ఉన్నారు లేదా సర్వర్ అందుబాటులో లేదు. ఈ పరికరంలో సేవ్ చేసిన ధరలు చూపిస్తున్నాం.",
  liveLabel: "లైవ్ ఆగ్మార్క్‌నెట్ డేటా", cachedLabel: "ఈ పరికరంలో సేవ్ చేశారు", lastUpdatedLabel: "చివరిగా నవీకరించారు",
  stateLabel: "రాష్ట్రం", districtLabel: "జిల్లా", cropLabel: "పంట", sortLabel: "క్రమం",
  searchLabel: "వెతకండి", searchPlaceholder: "మండి లేదా రకం వెతకండి (ఉదా: మిర్యాలగూడ, BPT-5204)…",
  allLabel: "అన్నీ", telanganaLabel: "తెలంగాణ", andhraLabel: "ఆంధ్రప్రదేశ్",
  riceLabel: "వరి", cottonLabel: "పత్తి", chilliLabel: "మిర్చి",
  sortModalLabel: "అత్యధిక మోడల్ ధర", sortGainLabel: "ఈరోజు అత్యధిక లాభం", sortMandiLabel: "మండి పేరు (దగ్గరగా)",
  minLabel: "కనిష్టం", modalLabel: "మోడల్", maxLabel: "గరిష్టం", perQuintalLabel: "₹/క్వింటాల్", todayLabel: "ఈరోజు",
  bestPriceLabel: "ఈరోజు ఉత్తమ ధర", arrivalDateLabel: "రాక తేదీ", mspLabel: "MSP",
  aboveMSPLabel: "MSP కంటే ఎక్కువ", belowMSPLabel: "MSP కంటే తక్కువ",
  resultsLabel: (n) => (n === 1 ? "1 మండి చూపిస్తోంది" : `${n} మండిలు చూపిస్తున్నాం`),
  noRecordsTitle: "మండి ధరలు కనుగొనబడలేదు", noRecordsHint: "వేరే వెతుకులాట ప్రయత్నించండి లేదా ఫిల్టర్లను తొలగించండి.", clearFiltersLabel: "ఫిల్టర్లను తొలగించండి",
  loadingLabel: "మండి ధరలు లోడ్ అవుతున్నాయి…", retryLabel: "మళ్ళీ ప్రయత్నించండి", trend7DayLabel: "7 రోజుల ధర ట్రెండ్",
};
const HI: MandiUiStrings = {
  title: "📊 मंडी भाव और रुझान", subtitle: "तेलंगाना और आंध्र प्रदेश में चावल, कपास और मिर्च के लाइव APMC मॉडल भाव। आज सबसे अच्छा भाव जहाँ मिले, वहाँ बेचें।",
  offlineBanner: "आप ऑफ़लाइन हैं या सर्वर उपलब्ध नहीं है। इस डिवाइस पर सेव भाव दिखाए जा रहे हैं।",
  liveLabel: "लाइव Agmarknet डेटा", cachedLabel: "इस डिवाइस पर सेव किया गया", lastUpdatedLabel: "अंतिम अद्यतन",
  stateLabel: "राज्य", districtLabel: "जिला", cropLabel: "फसल", sortLabel: "क्रम",
  searchLabel: "खोजें", searchPlaceholder: "मंडी या किस्म खोजें (जैसे: Miryalaguda, BPT-5204)…",
  allLabel: "सभी", telanganaLabel: "तेलंगाना", andhraLabel: "आंध्र प्रदेश",
  riceLabel: "चावल / धान", cottonLabel: "कपास", chilliLabel: "मिर्च",
  sortModalLabel: "सबसे ऊँचा मॉडल भाव", sortGainLabel: "आज सबसे बड़ी बढ़त", sortMandiLabel: "मंडी नाम (नज़दीक पहले)",
  minLabel: "न्यूनतम", modalLabel: "मॉडल", maxLabel: "अधिकतम", perQuintalLabel: "₹/क्विंटल", todayLabel: "आज",
  bestPriceLabel: "आज का सबसे अच्छा भाव", arrivalDateLabel: "आगमन तिथि", mspLabel: "MSP",
  aboveMSPLabel: "MSP से ऊपर", belowMSPLabel: "MSP से नीचे",
  resultsLabel: (n) => (n === 1 ? "1 मंडी दिखाई गई" : `${n} मंडियाँ दिखाई गईं`),
  noRecordsTitle: "मंडी भाव नहीं मिला", noRecordsHint: "दूसरी खोज आज़माएं या फ़िल्टर साफ़ करें।", clearFiltersLabel: "फ़िल्टर साफ़ करें",
  loadingLabel: "मंडी भाव लोड हो रहे हैं…", retryLabel: "पुनः प्रयास करें", trend7DayLabel: "7 दिन का रुझान",
};
const TA: MandiUiStrings = {
  title: "📊 மண்டி விலைகள் & போக்கு", subtitle: "தெலங்கானா & ஆந்திரப் பிரதேசத்தில் நெல், பருத்தி, மிளகாய்க்கான நேரடி APMC விலைகள். இன்று சிறந்த விலை உள்ள மண்டியில் விற்கவும்.",
  offlineBanner: "நீங்கள் ஆஃப்லைனில் உள்ளீர்கள் அல்லது சர்வர் கிடைக்கவில்லை. இந்த சாதனத்தில் சேமித்த விலைகளைக் காட்டுகிறோம்.",
  liveLabel: "நேரடி Agmarknet தரவு", cachedLabel: "இந்த சாதனத்தில் சேமித்தது", lastUpdatedLabel: "கடைசியாகப் புதுப்பித்தது",
  stateLabel: "மாநிலம்", districtLabel: "மாவட்டம்", cropLabel: "பயிர்", sortLabel: "வரிசை",
  searchLabel: "தேடுக", searchPlaceholder: "மண்டி அல்லது வகையைத் தேடுக (எ.கா: Miryalaguda, BPT-5204)…",
  allLabel: "அனைத்தும்", telanganaLabel: "தெலங்கானா", andhraLabel: "ஆந்திரப் பிரதேசம்",
  riceLabel: "நெல்", cottonLabel: "பருத்தி", chilliLabel: "மிளகாய்",
  sortModalLabel: "அதிக மாதிரி விலை", sortGainLabel: "இன்று அதிக லாபம்", sortMandiLabel: "மண்டி பெயர் (அருகில் முதலில்)",
  minLabel: "குறைந்தது", modalLabel: "மாதிரி", maxLabel: "அதிகபட்சம்", perQuintalLabel: "₹/குவிண்டால்", todayLabel: "இன்று",
  bestPriceLabel: "இன்றைய சிறந்த விலை", arrivalDateLabel: "வருகை தேதி", mspLabel: "MSP",
  aboveMSPLabel: "MSP-க்கு மேல்", belowMSPLabel: "MSP-க்கு கீழ்",
  resultsLabel: (n) => (n === 1 ? "1 மண்டி காட்டப்படுகிறது" : `${n} மண்டிகள் காட்டப்படுகின்றன`),
  noRecordsTitle: "மண்டி விலைகள் கிடைக்கவில்லை", noRecordsHint: "வேறு தேடலை முயற்சிக்கவும் அல்லது வடிப்பான்களை நீக்கவும்.", clearFiltersLabel: "வடிப்பான்களை நீக்கு",
  loadingLabel: "மண்டி விலைகள் ஏற்றப்படுகின்றன…", retryLabel: "மீண்டும் முயற்சி", trend7DayLabel: "7 நாள் போக்கு",
};
const UI: Record<MandiLanguage, MandiUiStrings> = { en: EN, te: TE, hi: HI, ta: TA };
export function getMandiLanguage(language?: string | null): MandiLanguage { return language === "te" || language === "hi" || language === "ta" ? language : "en"; }
export function getMandiUiStrings(language?: string | null): MandiUiStrings {
  const core = UI[getMandiLanguage(language)];
  const bundle = getGeneratedLocale(language);
  if (!bundle) return core;
  const merged = mergeLocale(EN, bundle.mandi) as MandiUiStrings;
  return {
    ...merged,
    resultsLabel: asTemplateFn(
      (bundle.mandi as Record<string, unknown> | undefined)?.resultsLabel,
      merged.resultsLabel
    ),
  };
}
export function getMandiCropLabel(s: MandiUiStrings, crop: string): string { return crop === "rice" ? s.riceLabel : crop === "cotton" ? s.cottonLabel : crop === "chilli" ? s.chilliLabel : s.allLabel; }
