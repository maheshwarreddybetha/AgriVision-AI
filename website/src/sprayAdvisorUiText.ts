import type { SprayRating, SprayReasonCode, IrrigationAdviceCode } from "./sprayAdvisor";
import {
  asTemplateFn,
  getGeneratedLocale,
  mergeLocale,
} from "./i18n/localize.ts";
export type SprayLanguage = "en" | "te" | "hi" | "ta";
export interface SprayUiStrings {
  title: string; subtitle: string; offlineBanner: string; liveLabel: string; cachedLabel: string; fallbackLabel: string;
  lastUpdatedLabel: string; retryLabel: string; loadingLabel: string; farmLabel: string; cropLabel: string;
  currentSprayingLabel: string; ratingOptimal: string; ratingCaution: string; ratingAvoid: string;
  reasonIdeal: string; reasonWindDrift: string; reasonWashout: string; reasonHeatEvap: string; reasonModerateWind: string;
  reasonRainRisk: string; reasonHeatCaution: string; reasonCold: string; reasonLowHumidity: string; reasonHighHumidity: string;
  nextBestTitle: string; nextBestNone: string; windowText: (s: string, e: string, h: number) => string; hrsLabel: string;
  irrigationTitle: string; irrigateNow: string; delayRain: string; monitor: string; expectedRainLabel: string; maxTempLabel: string;
  timelineTitle: string; windLabel: string; rainLabel: string; tempLabel: string; humidityLabel: string; chanceLabel: string;
  noDataTitle: string; noDataHint: string; defaultLocationLabel: string; sourceLabel: string; safetyNote: string; nowLabel: string;
  riceLabel: string; cottonLabel: string; chilliLabel: string; otherLabel: string;
}
const EN: SprayUiStrings = {
  title: "🌦️ Spray & Irrigation Advisor", subtitle: "Hourly wind, rain and heat check for safe spraying — plus a simple irrigation tip for your crop.",
  offlineBanner: "You are offline or weather is unreachable. Showing saved or preset weather on this device.",
  liveLabel: "Live Open-Meteo weather", cachedLabel: "Saved on this device", fallbackLabel: "Preset weather (offline)", lastUpdatedLabel: "Updated",
  retryLabel: "Refresh weather", loadingLabel: "Loading weather…", farmLabel: "Farm", cropLabel: "Crop", currentSprayingLabel: "Spraying now",
  ratingOptimal: "Optimal — good to spray", ratingCaution: "Caution — spray carefully", ratingAvoid: "Avoid spraying now",
  reasonIdeal: "Calm wind, low rain risk and comfortable temperature — ideal spray window.",
  reasonWindDrift: "Wind is too strong — spray may drift onto neighbours and be wasted.",
  reasonWashout: "Rain is likely or falling — spray will wash off the leaves.",
  reasonHeatEvap: "Very hot and dry — spray evaporates fast and may burn leaves.",
  reasonModerateWind: "Wind is picking up — use a coarse nozzle and spray with the wind.",
  reasonRainRisk: "Some rain risk — check clouds and finish at least 2 hours before rain.",
  reasonHeatCaution: "Warm conditions — avoid midday heat, prefer morning or evening.",
  reasonCold: "Too cold — spray works slowly; wait for warmer hours.",
  reasonLowHumidity: "Air is very dry — droplets evaporate before landing.",
  reasonHighHumidity: "Very humid — droplets stay wet; disease risk may rise.",
  nextBestTitle: "⭐ Next Best Spray Window", nextBestNone: "No good 2-hour window in the next 48 hours. Wait for calmer, drier weather.",
  windowText: (s, e, h) => `${s} → ${e} (${h} hours)`, hrsLabel: "hrs",
  irrigationTitle: "💧 Irrigation Tip", irrigateNow: "Irrigate now — hot and dry ahead, little rain expected.", delayRain: "Delay irrigation — good rain is expected in the next 48 hours.", monitor: "Monitor — no urgent irrigation needed. Check soil moisture daily.",
  expectedRainLabel: "Expected rain (48h)", maxTempLabel: "Highest temp (48h)",
  timelineTitle: "Hourly Spray Timeline (next 24 hours)", windLabel: "Wind", rainLabel: "Rain", tempLabel: "Temp", humidityLabel: "Humidity", chanceLabel: "rain chance",
  noDataTitle: "No weather data yet", noDataHint: "Tap refresh, or add GPS location to a farm.", defaultLocationLabel: "Default location: Mellacheruvu, Telangana", sourceLabel: "Weather source: Open-Meteo", nowLabel: "Now",
  safetyNote: "Always follow the pesticide label and wear full protective gear. This tool only checks weather, not the chemical dose.",
  riceLabel: "Rice", cottonLabel: "Cotton", chilliLabel: "Chilli", otherLabel: "Other crop",
};
const TE: SprayUiStrings = {
  title: "🌦️ పిచికారి & నీటిపారుదల సలహా", subtitle: "సురక్షిత పిచికారి కోసం గంటవారీ గాలి, వర్షం, వేడి పరిశీలన — మీ పంటకు సులభమైన నీటి సలహా.",
  offlineBanner: "మీరు ఆఫ్‌లైన్‌లో ఉన్నారు లేదా వాతావరణం అందలేదు. ఈ పరికరంలో సేవ్ చేసిన/ప్రీసెట్ వాతావరణం చూపిస్తున్నాం.",
  liveLabel: "లైవ్ Open-Meteo వాతావరణం", cachedLabel: "ఈ పరికరంలో సేవ్ చేశారు", fallbackLabel: "ప్రీసెట్ వాతావరణం (ఆఫ్‌లైన్)", lastUpdatedLabel: "నవీకరించారు",
  retryLabel: "వాతావరణం రిఫ్రెష్ చేయండి", loadingLabel: "వాతావరణం లోడ్ అవుతోంది…", farmLabel: "పొలం", cropLabel: "పంట", currentSprayingLabel: "ఇప్పుడు పిచికారి",
  ratingOptimal: "అనుకూలం — పిచికారి చేయవచ్చు", ratingCaution: "జాగ్రత్త — జాగ్రత్తగా పిచికారి చేయండి", ratingAvoid: "ఇప్పుడు పిచికారి వద్దు",
  reasonIdeal: "గాలి తక్కువ, వర్ష అవకాశం తక్కువ, ఉష్ణోగ్రత అనుకూలం — ఉత్తమ సమయం.",
  reasonWindDrift: "గాలి ఎక్కువ — మందు పక్క పొలాలకు ఎగిరిపోతుంది, వృథా అవుతుంది.",
  reasonWashout: "వర్షం వచ్చే అవకాశం/పడుతోంది — మందు ఆకుల నుండి కడిగేయబడుతుంది.",
  reasonHeatEvap: "చాలా వేడిగా, పొడిగా ఉంది — మందు త్వరగా ఆవిరై ఆకులు కాలుతాయి.",
  reasonModerateWind: "గాలి పెరుగుతోంది — గాలి దిశలో, పెద్ద నాజిల్‌తో పిచికారి చేయండి.",
  reasonRainRisk: "కొంత వర్ష అవకాశం — వర్షం కంటే 2 గంటల ముందే పూర్తి చేయండి.",
  reasonHeatCaution: "వేడి ఎక్కువ — మధ్యాహ్నం తప్పించి ఉదయం/సాయంత్రం చేయండి.",
  reasonCold: "చాలా చల్లగా ఉంది — మందు నెమ్మదిగా పనిచేస్తుంది, వెచ్చని గంటల కోసం వేచి ఉండండి.",
  reasonLowHumidity: "గాలి చాలా పొడిగా ఉంది — బిందువులు పడకముందే ఆవిరైపోతాయి.",
  reasonHighHumidity: "తేమ చాలా ఎక్కువ — బిందువులు తడిగానే ఉంటాయి, వ్యాధి ముప్పు పెరగవచ్చు.",
  nextBestTitle: "⭐ తదుపరి ఉత్తమ పిచికారి సమయం", nextBestNone: "వచ్చే 48 గంటల్లో మంచి 2 గంటల సమయం లేదు. ప్రశాంత, పొడి వాతావరణం కోసం వేచి ఉండండి.",
  windowText: (s, e, h) => `${s} → ${e} (${h} గంటలు)`, hrsLabel: "గంటలు",
  irrigationTitle: "💧 నీటిపారుదల సలహా", irrigateNow: "ఇప్పుడే నీరు పెట్టండి — వేడి, పొడి వాతావరణం, వర్షం తక్కువ.", delayRain: "నీటిపారుదల ఆపండి — రాబోయే 48 గంటల్లో మంచి వర్షం ఉంది.", monitor: "గమనించండి — వెంటనే నీరు అవసరం లేదు. రోజూ నేల తేమ చూడండి.",
  expectedRainLabel: "ఆశించే వర్షం (48గం)", maxTempLabel: "గరిష్ఠ ఉష్ణోగ్రత (48గం)",
  timelineTitle: "గంటవారీ పిచికారి సమయపట్టిక (24 గంటలు)", windLabel: "గాలి", rainLabel: "వర్షం", tempLabel: "ఉష్ణోగ్రత", humidityLabel: "తేమ", chanceLabel: "వర్ష అవకాశం",
  noDataTitle: "వాతావరణ డేటా లేదు", noDataHint: "రిఫ్రెష్ నొక్కండి లేదా పొలానికి GPS స్థానం జోడించండి.", defaultLocationLabel: "డీఫాల్ట్ స్థానం: మల్లాచెరువు, తెలంగాణ", sourceLabel: "వాతావరణ ಮೂಲం: Open-Meteo", nowLabel: "ఇప్పుడు",
  safetyNote: "ఎల్లప్పుడూ మందు లేబుల్ పాటించండి, పూర్తి రక్షణ దుస్తులు ధరించండి. ఇది వాతావరణం మాత్రమే చూస్తుంది, మోతాదు కాదు.",
  riceLabel: "వరి", cottonLabel: "పత్తి", chilliLabel: "మిర్చి", otherLabel: "ఇతర పంట",
};

const HI: SprayUiStrings = {
  title: "🌦️ छिड़काव और सिंचाई सलाह", subtitle: "सुरक्षित छिड़काव के लिए घंटेवार हवा, बारिश और गर्मी की जांच — आपकी फसल के लिए आसान सिंचाई सलाह।",
  offlineBanner: "आप ऑफ़लाइन हैं या मौसम उपलब्ध नहीं है। इस डिवाइस पर सेव/प्रीसेट मौसम दिखाया जा रहा है।",
  liveLabel: "लाइव Open-Meteo मौसम", cachedLabel: "इस डिवाइस पर सेव किया गया", fallbackLabel: "प्रीसेट मौसम (ऑफ़लाइन)", lastUpdatedLabel: "अंतिम अद्यतन",
  retryLabel: "मौसम रिफ्रेश करें", loadingLabel: "मौसम लोड हो रहा है…", farmLabel: "खेत", cropLabel: "फसल", currentSprayingLabel: "अभी छिड़काव",
  ratingOptimal: "उपयुक्त — छिड़काव कर सकते हैं", ratingCaution: "सावधानी — ध्यान से छिड़काव करें", ratingAvoid: "अभी छिड़काव न करें",
  reasonIdeal: "हवा कम, बारिश का खतरा कम और तापमान आरामदायक — सबसे अच्छा समय।",
  reasonWindDrift: "हवा बहुत तेज़ है — छिड़काव पड़ोसी खेतों में उड़ जाएगा और बर्बाद होगा।",
  reasonWashout: "बारिश संभावित है या हो रही है — छिड़काव पत्तियों से धुल जाएगा।",
  reasonHeatEvap: "बहुत गर्म और सूखा मौसम — छिड़काव जल्दी उड़ जाएगा और पत्तियाँ जल सकती हैं।",
  reasonModerateWind: "हवा बढ़ रही है — हवा की दिशा में, मोटे नोज़ल से छिड़काव करें।",
  reasonRainRisk: "थोड़ा बारिश का खतरा है — बादल देखें और बारिश से 2 घंटे पहले पूरा करें।",
  reasonHeatCaution: "गर्मी अधिक है — दोपहर से बचें, सुबह/शाम करें।",
  reasonCold: "बहुत ठंड है — छिड़काव धीरे काम करेगा; गर्म घंटों का इंतज़ार करें।",
  reasonLowHumidity: "हवा बहुत सूखी है — बूंदें गिरने से पहले उड़ जाएंगी।",
  reasonHighHumidity: "नमी बहुत अधिक है — बूंदें गीली रहेंगी; रोग का खतरा बढ़ सकता है।",
  nextBestTitle: "⭐ अगला सबसे अच्छा छिड़काव समय", nextBestNone: "अगले 48 घंटों में अच्छा 2-घंटे का समय नहीं है। शांत, सूखे मौसम का इंतज़ार करें।",
  windowText: (s, e, h) => `${s} → ${e} (${h} घंटे)`, hrsLabel: "घंटे",
  irrigationTitle: "💧 सिंचाई सलाह", irrigateNow: "अभी सिंचाई करें — आगे गर्म और सूखा मौसम, बारिश कम है।", delayRain: "सिंचाई रोकें — अगले 48 घंटों में अच्छी बारिश की उम्मीद है।", monitor: "नज़र रखें — तुरंत सिंचाई की ज़रूरत नहीं। रोज़ मिट्टी की नमी देखें।",
  expectedRainLabel: "अपेक्षित बारिश (48घं)", maxTempLabel: "सबसे अधिक तापमान (48घं)",
  timelineTitle: "घंटेवार छिड़काव समय-सारणी (24 घंटे)", windLabel: "हवा", rainLabel: "बारिश", tempLabel: "तापमान", humidityLabel: "नमी", chanceLabel: "बारिश की संभावना",
  noDataTitle: "मौसम डेटा नहीं है", noDataHint: "रिफ्रेश दबाएँ, या खेत में GPS स्थान जोड़ें।", defaultLocationLabel: "डिफ़ॉल्ट स्थान: मल्लाचेरुवु, तेलंगाना", sourceLabel: "मौसम स्रोत: Open-Meteo", nowLabel: "अभी",
  safetyNote: "हमेशा दवा का लेबल पालन करें और पूरा सुरक्षात्मक पहनावा पहनें। यह टूल केवल मौसम देखता है, खुराक नहीं।",
  riceLabel: "चावल / धान", cottonLabel: "कपास", chilliLabel: "मिर्च", otherLabel: "अन्य फसल",
};

const TA: SprayUiStrings = {
  title: "🌦️ தெளிப்பு & நீர்ப்பாசன ஆலோசனை", subtitle: "பாதுகாப்பான தெளிப்புக்கு மணிநேர காற்று, மழை, வெப்பச் சரிபார்ப்பு — உங்கள் பயிருக்கு எளிய நீர் ஆலோசனை.",
  offlineBanner: "நீங்கள் ஆஃப்லைனில் உள்ளீர்கள் அல்லது வானிலை கிடைக்கவில்லை. இந்த சாதனத்தில் சேமித்த/முன்னமைவு வானிலையைக் காட்டுகிறோம்.",
  liveLabel: "நேரடி Open-Meteo வானிலை", cachedLabel: "இந்த சாதனத்தில் சேமித்தது", fallbackLabel: "முன்னமைவு வானிலை (ஆஃப்லைன்)", lastUpdatedLabel: "கடைசியாகப் புதுப்பித்தது",
  retryLabel: "வானிலையைப் புதுப்பி", loadingLabel: "வானிலை ஏற்றப்படுகிறது…", farmLabel: "பண்ணை", cropLabel: "பயிர்", currentSprayingLabel: "இப்போது தெளித்தல்",
  ratingOptimal: "உகந்தது — தெளிக்கலாம்", ratingCaution: "எச்சரிக்கை — கவனமாகத் தெளிக்கவும்", ratingAvoid: "இப்போது தெளிக்காதீர்கள்",
  reasonIdeal: "காற்று குறைவு, மழை வாய்ப்பு குறைவு, வெப்பநிலை வசதியாக உள்ளது — சிறந்த நேரம்.",
  reasonWindDrift: "காற்று மிக அதிகம் — மருந்து அண்டை வயலுக்குப் பறந்து வீணாகும்.",
  reasonWashout: "மழை வாய்ப்பு உள்ளது அல்லது பெய்கிறது — மருந்து இலையிலிருந்து கழுவப்படும்.",
  reasonHeatEvap: "மிக வெப்பம், வறட்சி — மருந்து விரைவில் ஆவியாகி இலையை எரிக்கலாம்.",
  reasonModerateWind: "காற்று அதிகரிக்கிறது — காற்று திசையில், பெரிய முனையுடன் தெளிக்கவும்.",
  reasonRainRisk: "சிறிது மழை வாய்ப்பு — மேகங்களைப் பார்த்து மழைக்கு 2 மணி முன் முடிக்கவும்.",
  reasonHeatCaution: "வெப்பம் அதிகம் — நண்பகலைத் தவிர்த்து காலை/மாலையில் தெளிக்கவும்.",
  reasonCold: "மிகக் குளிர் — மருந்து மெதுவாக வேலை செய்யும்; வெப்பமான மணிகளுக்காகக் காத்திருக்கவும்.",
  reasonLowHumidity: "காற்று மிக வறண்டது — துளிகள் விழுவதற்குள் ஆவியாகிவிடும்.",
  reasonHighHumidity: "ஈரப்பதம் மிக அதிகம் — துளிகள் ஈரமாகவே இருக்கும்; நோய் அபாயம் அதிகரிக்கலாம்.",
  nextBestTitle: "⭐ அடுத்த சிறந்த தெளிப்பு நேரம்", nextBestNone: "அடுத்த 48 மணியில் நல்ல 2-மணி நேரம் இல்லை. அமைதியான, வறண்ட வானிலைக்காகக் காத்திருக்கவும்.",
  windowText: (s, e, h) => `${s} → ${e} (${h} மணி)`, hrsLabel: "மணி",
  irrigationTitle: "💧 நீர்ப்பாசன ஆலோசனை", irrigateNow: "இப்போதே நீர்ப்பாசனம் செய்க — வெப்பம், வறட்சி, மழை குறைவு.", delayRain: "நீர்ப்பாசனத்தைத் தள்ளிவைக்கவும் — அடுத்த 48 மணியில் நல்ல மழை எதிர்பார்க்கப்படுகிறது.", monitor: "கண்காணிக்கவும் — உடனடி நீர் தேவையில்லை. தினமும் மண் ஈரத்தைப் பார்க்கவும்.",
  expectedRainLabel: "எதிர்பார்க்கும் மழை (48ம)", maxTempLabel: "அதிக வெப்பநிலை (48ம)",
  timelineTitle: "மணிநேர தெளிப்பு அட்டவணை (24 மணி)", windLabel: "காற்று", rainLabel: "மழை", tempLabel: "வெப்பநிலை", humidityLabel: "ஈரப்பதம்", chanceLabel: "மழை வாய்ப்பு",
  noDataTitle: "வானிலை தரவு இல்லை", noDataHint: "புதுப்பி என்பதை அழுத்தவும், அல்லது பண்ணையில் GPS இடத்தைச் சேர்க்கவும்.", defaultLocationLabel: "இயல்புநிலை இடம்: மல்லச்சேரு, தெலுங்கானா", sourceLabel: "வானிலை மூலம்: Open-Meteo", nowLabel: "இப்போது",
  safetyNote: "எப்போதும் மருந்து லேபிளைப் பின்பற்றவும், முழு பாதுகாப்பு உடையை அணியவும். இந்தக் கருவி வானிலையை மட்டுமே பார்க்கிறது, அளவை அல்ல.",
  riceLabel: "நெல்", cottonLabel: "பருத்தி", chilliLabel: "மிளகாய்", otherLabel: "பிற பயிர்",
};
const UI: Record<SprayLanguage, SprayUiStrings> = { en: EN, te: TE, hi: HI, ta: TA };
export function getSprayLanguage(language?: string | null): SprayLanguage { return language === "te" || language === "hi" || language === "ta" ? language : "en"; }
export function getSprayUiStrings(language?: string | null): SprayUiStrings {
  const core = UI[getSprayLanguage(language)];
  const bundle = getGeneratedLocale(language);
  if (!bundle) return core;
  const merged = mergeLocale(EN, bundle.spray) as SprayUiStrings;
  return {
    ...merged,
    windowText: asTemplateFn(
      (bundle.spray as Record<string, unknown> | undefined)?.windowText,
      merged.windowText
    ),
  };
}
export function getSprayRatingLabel(s: SprayUiStrings, r: SprayRating): string { return r === "optimal" ? s.ratingOptimal : r === "caution" ? s.ratingCaution : s.ratingAvoid; }
export function getSprayReasonLabel(s: SprayUiStrings, c: SprayReasonCode): string {
  const m: Record<SprayReasonCode, string> = { ideal_window: s.reasonIdeal, wind_drift: s.reasonWindDrift, rain_washout: s.reasonWashout, heat_evaporation: s.reasonHeatEvap, moderate_wind: s.reasonModerateWind, rain_risk: s.reasonRainRisk, heat_caution: s.reasonHeatCaution, cold: s.reasonCold, low_humidity: s.reasonLowHumidity, high_humidity: s.reasonHighHumidity };
  return m[c] || s.reasonIdeal;
}
export function getIrrigationLabel(s: SprayUiStrings, a: IrrigationAdviceCode): string { return a === "irrigate_now" ? s.irrigateNow : a === "delay_rain_expected" ? s.delayRain : s.monitor; }
export function getSprayCropLabel(s: SprayUiStrings, crop: string): string { const c = crop.trim().toLowerCase(); return c === "rice" || c === "paddy" ? s.riceLabel : c === "cotton" ? s.cottonLabel : c === "chilli" || c === "chili" ? s.chilliLabel : s.otherLabel; }

