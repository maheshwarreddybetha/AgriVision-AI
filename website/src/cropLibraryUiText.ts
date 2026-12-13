import {
  asTemplateFn,
  getGeneratedLocale,
  mergeLocale,
} from "./i18n/localize.ts";

export type LibraryLanguage = "en" | "te" | "hi" | "ta";

export interface CropLibraryUiStrings {
  title: string;
  subtitle: string;
  offlineBadge: string;
  searchLabel: string;
  searchPlaceholder: string;
  cropFilterLabel: string;
  categoryFilterLabel: string;
  allLabel: string;
  riceLabel: string;
  cottonLabel: string;
  chilliLabel: string;
  pestLabel: string;
  diseaseLabel: string;
  deficiencyLabel: string;
  symptomsLabel: string;
  preventionLabel: string;
  organicLabel: string;
  chemicalLabel: string;
  showDetailsLabel: string;
  hideDetailsLabel: string;
  noResultsTitle: string;
  noResultsHint: string;
  clearFiltersLabel: string;
  resultsLabel: (count: number) => string;
  fungalLabel: string;
  bacterialLabel: string;
  viralLabel: string;
  insectLabel: string;
  miteLabel: string;
  nutrientLabel: string;
  disclaimer: string;
}

const EN_STRINGS: CropLibraryUiStrings = {
  title: "Pests & Diseases Library",
  subtitle:
    "Offline encyclopedia for Rice, Cotton and Chilli. Identify the problem, then follow prevention, organic and chemical steps. Always follow the product label and local advice.",
  offlineBadge: "Works fully offline",
  searchLabel: "Search",
  searchPlaceholder: "Search by pest or disease name, symptom…",
  cropFilterLabel: "Crop",
  categoryFilterLabel: "Category",
  allLabel: "All",
  riceLabel: "Rice",
  cottonLabel: "Cotton",
  chilliLabel: "Chilli",
  pestLabel: "Pest",
  diseaseLabel: "Disease",
  deficiencyLabel: "Deficiency",
  symptomsLabel: "Symptoms",
  preventionLabel: "Prevention",
  organicLabel: "Organic / Biological Control",
  chemicalLabel: "Chemical Control (recommended active ingredients)",
  showDetailsLabel: "View details",
  hideDetailsLabel: "Hide details",
  noResultsTitle: "No entries found",
  noResultsHint:
    "Try a different keyword, or clear the crop and category filters.",
  clearFiltersLabel: "Clear filters",
  resultsLabel: (count) =>
    count === 1 ? "1 entry shown" : `${count} entries shown`,
  fungalLabel: "Fungal disease",
  bacterialLabel: "Bacterial disease",
  viralLabel: "Viral disease",
  insectLabel: "Insect pest",
  miteLabel: "Mite / sucking pest",
  nutrientLabel: "Nutrient deficiency",
  disclaimer:
    "Reference guide only — confirm the identification with a local agriculture officer or KVK scientist before spraying. Dosages vary by formulation; always use the label rate and protective equipment.",
};

const TE_STRINGS: CropLibraryUiStrings = {
  title: "చీడపీడలు & వ్యాధుల గ్రంథాలయం",
  subtitle:
    "వరి, పత్తి మరియు మిర్చి కోసం ఆఫ్‌లైన్ ఎన్‌సైక్లోపీడియా. సమస్యను గుర్తించి, నివారణ, సేంద్రియ మరియు రసాయన చర్యలు పాటించండి. ఎల్లప్పుడూ ఉత్పత్తి లేబుల్ మరియు స్థానిక సలహాను అనుసరించండి.",
  offlineBadge: "పూర్తిగా ఆఫ్‌లైన్‌లో పనిచేస్తుంది",
  searchLabel: "వెతకండి",
  searchPlaceholder: "చీడపేరు, వ్యాధిపేరు లేదా లక్షణంతో వెతకండి…",
  cropFilterLabel: "పంట",
  categoryFilterLabel: "రకం",
  allLabel: "అన్నీ",
  riceLabel: "వరి",
  cottonLabel: "పత్తి",
  chilliLabel: "మిర్చి",
  pestLabel: "చీడపీడ",
  diseaseLabel: "వ్యాధి",
  deficiencyLabel: "పోషక లోపం",
  symptomsLabel: "లక్షణాలు",
  preventionLabel: "నివారణ",
  organicLabel: "సేంద్రియ / జీవ నియంత్రణ",
  chemicalLabel: "రసాయన నియంత్రణ (సిఫార్సు చేసిన క్రియాశీల పదార్థాలు)",
  showDetailsLabel: "వివరాలు చూడండి",
  hideDetailsLabel: "వివరాలు దాచండి",
  noResultsTitle: "ఏ ఎంట్రీలు కనుగొనబడలేదు",
  noResultsHint:
    "వేరే కీవర్డ్ ప్రయత్నించండి, లేదా పంట మరియు రకం వడపోతలను తొలగించండి.",
  clearFiltersLabel: "వడపోతలు తొలగించండి",
  resultsLabel: (count) => `${count} ఎంట్రీలు చూపిస్తున్నాం`,
  fungalLabel: "శిలీంధ్ర వ్యాధి",
  bacterialLabel: "బ్యాక్టీరియా వ్యాధి",
  viralLabel: "వైరస్ వ్యాధి",
  insectLabel: "కీటక చీడపీడ",
  miteLabel: "తెగులు / పీల్చే చీడపీడ",
  nutrientLabel: "పోషక లోపం",
  disclaimer:
    "సూచన గైడ్ మాత్రమే — పిచికారీకి ముందు స్థానిక వ్యవసాయ అధికారి లేదా KVK శాస్త్రవేత్తతో గుర్తింపును ధృవీకరించండి. మోతాదులు తయారీని బట్టి మారుతాయి; ఎల్లప్పుడూ లేబుల్ రేటు మరియు రక్షణ పరికరాలను వాడండి.",
};

const HI_STRINGS: CropLibraryUiStrings = {
  title: "कीट और रोग पुस्तकालय",
  subtitle:
    "धान, कपास और मिर्च के लिए ऑफलाइन विश्वकोश। समस्या की पहचान करें, फिर रोकथाम, जैविक और रासायनिक उपाय अपनाएँ। हमेशा उत्पाद लेबल और स्थानीय सलाह का पालन करें।",
  offlineBadge: "पूरी तरह ऑफलाइन काम करता है",
  searchLabel: "खोजें",
  searchPlaceholder: "कीट या रोग के नाम, लक्षण से खोजें…",
  cropFilterLabel: "फसल",
  categoryFilterLabel: "श्रेणी",
  allLabel: "सभी",
  riceLabel: "चावल",
  cottonLabel: "कपास",
  chilliLabel: "मिर्च",
  pestLabel: "कीट",
  diseaseLabel: "रोग",
  deficiencyLabel: "कमी",
  symptomsLabel: "लक्षण",
  preventionLabel: "रोकथाम",
  organicLabel: "जैविक / जैव नियंत्रण",
  chemicalLabel: "रासायनिक नियंत्रण (अनुशंसित सक्रिय तत्व)",
  showDetailsLabel: "विवरण देखें",
  hideDetailsLabel: "विवरण छिपाएँ",
  noResultsTitle: "कोई प्रविष्टि नहीं मिली",
  noResultsHint:
    "कोई अन्य कीवर्ड आज़माएँ, या फसल और श्रेणी फ़िल्टर हटा दें।",
  clearFiltersLabel: "फ़िल्टर हटाएँ",
  resultsLabel: (count) => `${count} प्रविष्टियाँ दिखाई गईं`,
  fungalLabel: "कवक रोग",
  bacterialLabel: "जीवाणु रोग",
  viralLabel: "विषाणु रोग",
  insectLabel: "कीट कीट",
  miteLabel: "माइट / चूसने वाला कीट",
  nutrientLabel: "पोषक तत्व की कमी",
  disclaimer:
    "केवल संदर्भ मार्गदर्शिका — छिड़काव से पहले स्थानीय कृषि अधिकारी या KVK वैज्ञानिक से पहचान की पुष्टि करें। खुराक फॉर्मूलेशन के अनुसार बदलती है; हमेशा लेबल दर और सुरक्षात्मक उपकरण का उपयोग करें।",
};

const TA_STRINGS: CropLibraryUiStrings = {
  title: "பூச்சிகள் & நோய்கள் நூலகம்",
  subtitle:
    "நெல், பருத்தி மற்றும் மிளகாய்க்கான ஆஃப்லைன் கலைக்களஞ்சியம். பிரச்சினையை அடையாளம் கண்டு, தடுப்பு, இயற்கை மற்றும் இரசாயன நடவடிக்கைகளைப் பின்பற்றவும். எப்போதும் தயாரிப்பு லேபிள் மற்றும் உள்ளூர் ஆலோசனையைப் பின்பற்றவும்.",
  offlineBadge: "முழுமையாக ஆஃப்லைனில் செயல்படும்",
  searchLabel: "தேடவும்",
  searchPlaceholder: "பூச்சி அல்லது நோய் பெயர், அறிகுறியால் தேடவும்…",
  cropFilterLabel: "பயிர்",
  categoryFilterLabel: "வகை",
  allLabel: "அனைத்தும்",
  riceLabel: "நெல்",
  cottonLabel: "பருத்தி",
  chilliLabel: "மிளகாய்",
  pestLabel: "பூச்சி",
  diseaseLabel: "நோய்",
  deficiencyLabel: "குறைபாடு",
  symptomsLabel: "அறிகுறிகள்",
  preventionLabel: "தடுப்பு",
  organicLabel: "இயற்கை / உயிரியல் கட்டுப்பாடு",
  chemicalLabel: "இரசாயனக் கட்டுப்பாடு (பரிந்துரைக்கப்பட்ட செயலில் உள்ள பொருட்கள்)",
  showDetailsLabel: "விவரங்களைக் காணவும்",
  hideDetailsLabel: "விவரங்களை மறைக்கவும்",
  noResultsTitle: "பதிவுகள் எதுவும் கிடைக்கவில்லை",
  noResultsHint:
    "வேறு முக்கியச் சொல்லை முயற்சிக்கவும், அல்லது பயிர் மற்றும் வகை வடிப்பான்களை அழிக்கவும்.",
  clearFiltersLabel: "வடிப்பான்களை அழிக்கவும்",
  resultsLabel: (count) =>
    count === 1 ? "1 பதிவு காட்டப்படுகிறது" : `${count} பதிவுகள் காட்டப்படுகின்றன`,
  fungalLabel: "பூஞ்சை நோய்",
  bacterialLabel: "பாக்டீரியா நோய்",
  viralLabel: "வைரஸ் நோய்",
  insectLabel: "பூச்சிப் பூச்சி",
  miteLabel: "பூச்சி / உறிஞ்சும் பூச்சி",
  nutrientLabel: "ஊட்டச்சத்துக் குறைபாடு",
  disclaimer:
    "குறிப்பு வழிகாட்டி மட்டுமே — தெளிப்பதற்கு முன் உள்ளூர் விவசாய அதிகாரி அல்லது KVK விஞ்ஞானியிடம் அடையாளத்தை உறுதிப்படுத்தவும். அளவுகள் தயாரிப்புக்கு ஏற்ப மாறும்; எப்போதும் லேபிள் வீதம் மற்றும் பாதுகாப்பு உபகரணங்களைப் பயன்படுத்தவும்.",
};

export const LIBRARY_UI_STRINGS: Record<LibraryLanguage, CropLibraryUiStrings> = {
  en: EN_STRINGS,
  te: TE_STRINGS,
  hi: HI_STRINGS,
  ta: TA_STRINGS,
};

export function normalizeLibraryLanguage(language?: string): LibraryLanguage {
  const value = (language || "en").trim().toLowerCase();
  if (value === "te" || value === "hi" || value === "ta") return value;
  return "en";
}

export function getLibraryUiStrings(language?: string): CropLibraryUiStrings {
  const core = LIBRARY_UI_STRINGS[normalizeLibraryLanguage(language)];
  const bundle = getGeneratedLocale(language);
  if (!bundle) return core;
  const merged = mergeLocale(EN_STRINGS, bundle.library) as CropLibraryUiStrings;
  return {
    ...merged,
    resultsLabel: asTemplateFn(
      (bundle.library as Record<string, unknown> | undefined)?.resultsLabel,
      merged.resultsLabel
    ),
  };
}
