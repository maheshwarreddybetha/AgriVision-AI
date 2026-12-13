import {
  asTemplateFn,
  getGeneratedLocale,
  mergeLocale,
} from "./i18n/localize.ts";

export type CommunityLanguage = "en" | "te" | "hi" | "ta";

export type CommunityCrop =
  | "rice" | "cotton" | "chilli" | "maize" | "groundnut" | "tomato"
  | "wheat" | "sugarcane" | "tur" | "soybean" | "potato" | "banana"
  | "other";

export interface CommunityUiStrings {
  title: string;
  subtitle: string;
  offlineBanner: string;
  searchLabel: string;
  searchPlaceholder: string;
  cropFilterLabel: string;
  solvedFilterLabel: string;
  allLabel: string;
  allCropsLabel: string;
  solvedYesLabel: string;
  solvedNoLabel: string;
  solvedAnyLabel: string;
  riceLabel: string;
  cottonLabel: string;
  chilliLabel: string;
  otherLabel: string;
  newPostTitle: string;
  yourNameLabel: string;
  locationLabel: string;
  titleLabel: string;
  titlePlaceholder: string;
  descriptionLabel: string;
  descriptionPlaceholder: string;
  cropLabel: string;
  imageLabel: string;
  imageHint: string;
  removeImageLabel: string;
  submitPostLabel: string;
  postingLabel: string;
  upvoteLabel: string;
  repliesLabel: (count: number) => string;
  replyPlaceholder: string;
  postReplyLabel: string;
  markSolvedLabel: string;
  acceptedAnswerLabel: string;
  expertBadge: string;
  farmerBadge: string;
  solvedBadge: string;
  openBadge: string;
  noPostsTitle: string;
  noPostsHint: string;
  clearFiltersLabel: string;
  resultsLabel: (count: number) => string;
  loadingLabel: string;
  errorLabel: string;
  retryLabel: string;
  cachedLabel: string;
  districtLabel: string;
  mandalLabel: string;
  stateLabel: string;
}

const EN: CommunityUiStrings = {
  title: "Kisan Chaupal — Farmer Community Forum",
  subtitle:
    "Ask farming questions, share photos, help fellow farmers, and mark the best answer as solved.",
  offlineBanner:
    "You are offline or the server is unreachable. Showing posts saved on this device.",
  searchLabel: "Search",
  searchPlaceholder: "Search title, description or farmer name…",
  cropFilterLabel: "Crop",
  solvedFilterLabel: "Status",
  allLabel: "All",
  allCropsLabel: "All crops",
  solvedYesLabel: "Solved only",
  solvedNoLabel: "Open only",
  solvedAnyLabel: "All posts",
  riceLabel: "Rice",
  cottonLabel: "Cotton",
  chilliLabel: "Chilli",
  otherLabel: "Other",
  newPostTitle: "Ask a question",
  yourNameLabel: "Your name",
  locationLabel: "Your location",
  titleLabel: "Question title",
  titlePlaceholder: "e.g. Yellow spots on rice leaves",
  descriptionLabel: "Details",
  descriptionPlaceholder: "Describe the problem, crop stage, and what you have tried…",
  cropLabel: "Crop",
  imageLabel: "Photo (optional)",
  imageHint: "The photo is resized automatically to keep it small.",
  removeImageLabel: "Remove photo",
  submitPostLabel: "Post question",
  postingLabel: "Posting…",
  upvoteLabel: "Helpful",
  repliesLabel: (n) => (n === 1 ? "1 reply" : `${n} replies`),
  replyPlaceholder: "Write a helpful reply…",
  postReplyLabel: "Reply",
  markSolvedLabel: "Mark as solved",
  acceptedAnswerLabel: "Accepted answer",
  expertBadge: "Expert",
  farmerBadge: "Farmer",
  solvedBadge: "Solved",
  openBadge: "Open",
  noPostsTitle: "No posts found",
  noPostsHint: "Try a different search or clear the filters, or ask the first question.",
  clearFiltersLabel: "Clear filters",
  resultsLabel: (n) => (n === 1 ? "1 post shown" : `${n} posts shown`),
  loadingLabel: "Loading posts…",
  errorLabel: "Could not load posts from the server.",
  retryLabel: "Retry",
  cachedLabel: "Saved on this device",
  districtLabel: "District",
  mandalLabel: "Mandal",
  stateLabel: "State",
};

const TE: CommunityUiStrings = {
  title: "కిసాన్ చౌపాల్ — రైతు కమ్యూనిటీ ఫోరమ్",
  subtitle: "వ్యవసాయ ప్రశ్నలు అడగండి, ఫోటోలు పంచుకోండి, తోటి రైతులకు సహాయం చేయండి, ఉత్తమ సమాధానాన్ని పరిష్కారంగా గుర్తించండి.",
  offlineBanner: "మీరు ఆఫ్‌లైన్‌లో ఉన్నారు లేదా సర్వర్ అందుబాటులో లేదు. ఈ పరికరంలో సేవ్ చేసిన పోస్ట్‌లు చూపిస్తున్నాం.",
  searchLabel: "వెతకండి",
  searchPlaceholder: "శీర్షిక, వివరణ లేదా రైతు పేరు వెతకండి…",
  cropFilterLabel: "పంట",
  solvedFilterLabel: "స్థితి",
  allLabel: "అన్నీ",
  allCropsLabel: "అన్ని పంటలు",
  solvedYesLabel: "పరిష్కరించినవి మాత్రమే",
  solvedNoLabel: "ఓపెన్ మాత్రమే",
  solvedAnyLabel: "అన్ని పోస్ట్‌లు",
  riceLabel: "వరి",
  cottonLabel: "పత్తి",
  chilliLabel: "మిర్చి",
  otherLabel: "ఇతర",
  newPostTitle: "ప్రశ్న అడగండి",
  yourNameLabel: "మీ పేరు",
  locationLabel: "మీ స్థానం",
  titleLabel: "ప్రశ్న శీర్షిక",
  titlePlaceholder: "ఉదా: వరి ఆకులపై పసుపు మచ్చలు",
  descriptionLabel: "వివరాలు",
  descriptionPlaceholder: "సమస్యను, పంట దశను, మీరు ప్రయత్నించిన వాటిని వివరించండి…",
  cropLabel: "పంట",
  imageLabel: "ఫోటో (ఐచ్ఛికం)",
  imageHint: "ఫోటో చిన్నదిగా ఉండేందుకు ఆటోమేటిక్‌గా రీసైజ్ అవుతుంది.",
  removeImageLabel: "ఫోటో తీసివేయండి",
  submitPostLabel: "ప్రశ్న పోస్ట్ చేయండి",
  postingLabel: "పోస్ట్ చేస్తున్నాం…",
  upvoteLabel: "ఉపయోగకరం",
  repliesLabel: (n) => (n === 1 ? "1 సమాధానం" : `${n} సమాధానాలు`),
  replyPlaceholder: "ఉపయోగకరమైన సమాధానం రాయండి…",
  postReplyLabel: "సమాధానం ఇవ్వండి",
  markSolvedLabel: "పరిష్కరించినట్లు గుర్తించండి",
  acceptedAnswerLabel: "ఆమోదించిన సమాధానం",
  expertBadge: "నిపుణుడు",
  farmerBadge: "రైతు",
  solvedBadge: "పరిష్కరించారు",
  openBadge: "ఓపెన్",
  noPostsTitle: "పోస్ట్‌లు కనుగొనబడలేదు",
  noPostsHint: "వేరే వెతుకులాట ప్రయత్నించండి లేదా ఫిల్టర్లను తొలగించండి, లేదా మొదటి ప్రశ్న అడగండి.",
  clearFiltersLabel: "ఫిల్టర్లను తొలగించండి",
  resultsLabel: (n) => (n === 1 ? "1 పోస్ట్ చూపిస్తోంది" : `${n} పోస్ట్‌లు చూపిస్తున్నాం`),
  loadingLabel: "పోస్ట్‌లు లోడ్ అవుతున్నాయి…",
  errorLabel: "సర్వర్ నుండి పోస్ట్‌లు లోడ్ చేయలేకపోయాం.",
  retryLabel: "మళ్ళీ ప్రయత్నించండి",
  cachedLabel: "ఈ పరికరంలో సేవ్ చేశారు",
  districtLabel: "జిల్లా",
  mandalLabel: "మండలం",
  stateLabel: "రాష్ట్రం",
};

const HI: CommunityUiStrings = {
  title: "किसान चौपाल — किसान समुदाय मंच",
  subtitle: "खेती के सवाल पूछें, तस्वीरें साझा करें, साथी किसानों की मदद करें और सबसे अच्छे जवाब को हल के रूप में चिह्नित करें।",
  offlineBanner: "आप ऑफ़लाइन हैं या सर्वर उपलब्ध नहीं है। इस डिवाइस पर सेव किए गए पोस्ट दिखाए जा रहे हैं।",
  searchLabel: "खोजें",
  searchPlaceholder: "शीर्षक, विवरण या किसान का नाम खोजें…",
  cropFilterLabel: "फसल",
  solvedFilterLabel: "स्थिति",
  allLabel: "सभी",
  allCropsLabel: "सभी फसलें",
  solvedYesLabel: "केवल हल हुए",
  solvedNoLabel: "केवल खुले",
  solvedAnyLabel: "सभी पोस्ट",
  riceLabel: "चावल",
  cottonLabel: "कपास",
  chilliLabel: "मिर्च",
  otherLabel: "अन्य",
  newPostTitle: "सवाल पूछें",
  yourNameLabel: "आपका नाम",
  locationLabel: "आपका स्थान",
  titleLabel: "सवाल का शीर्षक",
  titlePlaceholder: "जैसे: चावल की पत्तियों पर पीले धब्बे",
  descriptionLabel: "विवरण",
  descriptionPlaceholder: "समस्या, फसल चरण और आपने क्या प्रयास किया, बताएं…",
  cropLabel: "फसल",
  imageLabel: "तस्वीर (वैकल्पिक)",
  imageHint: "तस्वीर छोटी रखने के लिए स्वतः आकार बदला जाएगा।",
  removeImageLabel: "तस्वीर हटाएं",
  submitPostLabel: "सवाल पोस्ट करें",
  postingLabel: "पोस्ट हो रहा है…",
  upvoteLabel: "उपयोगी",
  repliesLabel: (n) => (n === 1 ? "1 जवाब" : `${n} जवाब`),
  replyPlaceholder: "उपयोगी जवाब लिखें…",
  postReplyLabel: "जवाब दें",
  markSolvedLabel: "हल के रूप में चिह्नित करें",
  acceptedAnswerLabel: "स्वीकृत जवाब",
  expertBadge: "विशेषज्ञ",
  farmerBadge: "किसान",
  solvedBadge: "हल हुआ",
  openBadge: "खुला",
  noPostsTitle: "कोई पोस्ट नहीं मिला",
  noPostsHint: "दूसरी खोज आज़माएं या फ़िल्टर साफ़ करें, या पहला सवाल पूछें।",
  clearFiltersLabel: "फ़िल्टर साफ़ करें",
  resultsLabel: (n) => (n === 1 ? "1 पोस्ट दिखाया जा रहा है" : `${n} पोस्ट दिखाए जा रहे हैं`),
  loadingLabel: "पोस्ट लोड हो रहे हैं…",
  errorLabel: "सर्वर से पोस्ट लोड नहीं हो सके।",
  retryLabel: "पुनः प्रयास करें",
  cachedLabel: "इस डिवाइस पर सेव किया गया",
  districtLabel: "जिला",
  mandalLabel: "मंडल",
  stateLabel: "राज्य",
};

const TA: CommunityUiStrings = {
  title: "கிசான் சௌபால் — விவசாயி சமூக மன்றம்",
  subtitle: "விவசாய கேள்விகளைக் கேளுங்கள், புகைப்படங்களைப் பகிருங்கள், சக விவசாயிகளுக்கு உதவுங்கள், சிறந்த பதிலைத் தீர்வாகக் குறிக்கவும்.",
  offlineBanner: "நீங்கள் ஆஃப்லைனில் உள்ளீர்கள் அல்லது சர்வர் கிடைக்கவில்லை. இந்த சாதனத்தில் சேமித்த பதிவுகளைக் காட்டுகிறோம்.",
  searchLabel: "தேடுக",
  searchPlaceholder: "தலைப்பு, விளக்கம் அல்லது விவசாயி பெயரைத் தேடுக…",
  cropFilterLabel: "பயிர்",
  solvedFilterLabel: "நிலை",
  allLabel: "அனைத்தும்",
  allCropsLabel: "அனைத்து பயிர்கள்",
  solvedYesLabel: "தீர்க்கப்பட்டவை மட்டும்",
  solvedNoLabel: "திறந்தவை மட்டும்",
  solvedAnyLabel: "அனைத்து பதிவுகள்",
  riceLabel: "நெல்",
  cottonLabel: "பருத்தி",
  chilliLabel: "மிளகாய்",
  otherLabel: "மற்றவை",
  newPostTitle: "கேள்வி கேளுங்கள்",
  yourNameLabel: "உங்கள் பெயர்",
  locationLabel: "உங்கள் இடம்",
  titleLabel: "கேள்வி தலைப்பு",
  titlePlaceholder: "எ.கா: நெல் இலைகளில் மஞ்சள் புள்ளிகள்",
  descriptionLabel: "விவரங்கள்",
  descriptionPlaceholder: "பிரச்சனை, பயிர் நிலை மற்றும் நீங்கள் முயற்சித்தவற்றை விவரிக்கவும்…",
  cropLabel: "பயிர்",
  imageLabel: "புகைப்படம் (விருப்பத்தேர்வு)",
  imageHint: "புகைப்படம் சிறியதாக இருக்க தானாக அளவு மாற்றப்படும்.",
  removeImageLabel: "புகைப்படத்தை நீக்கு",
  submitPostLabel: "கேள்வியைப் பதிவிடு",
  postingLabel: "பதிவிடுகிறது…",
  upvoteLabel: "பயனுள்ளது",
  repliesLabel: (n) => (n === 1 ? "1 பதில்" : `${n} பதில்கள்`),
  replyPlaceholder: "பயனுள்ள பதிலை எழுதுங்கள்…",
  postReplyLabel: "பதில்",
  markSolvedLabel: "தீர்க்கப்பட்டதாகக் குறி",
  acceptedAnswerLabel: "ஏற்றுக்கொள்ளப்பட்ட பதில்",
  expertBadge: "நிபுணர்",
  farmerBadge: "விவசாயி",
  solvedBadge: "தீர்க்கப்பட்டது",
  openBadge: "திறந்தது",
  noPostsTitle: "பதிவுகள் கிடைக்கவில்லை",
  noPostsHint: "வேறு தேடலை முயற்சிக்கவும் அல்லது வடிப்பான்களை நீக்கவும், அல்லது முதல் கேள்வியைக் கேளுங்கள்.",
  clearFiltersLabel: "வடிப்பான்களை நீக்கு",
  resultsLabel: (n) => (n === 1 ? "1 பதிவு காட்டப்படுகிறது" : `${n} பதிவுகள் காட்டப்படுகின்றன`),
  loadingLabel: "பதிவுகள் ஏற்றப்படுகின்றன…",
  errorLabel: "சர்வரிலிருந்து பதிவுகளை ஏற்ற முடியவில்லை.",
  retryLabel: "மீண்டும் முயற்சி",
  cachedLabel: "இந்த சாதனத்தில் சேமித்தது",
  districtLabel: "மாவட்டம்",
  mandalLabel: "மண்டலம்",
  stateLabel: "மாநிலம்",
};

const UI_STRINGS: Record<CommunityLanguage, CommunityUiStrings> = {
  en: EN, te: TE, hi: HI, ta: TA,
};

export function getCommunityLanguage(language?: string | null): CommunityLanguage {
  if (language === "te" || language === "hi" || language === "ta") return language;
  return "en";
}

export function getCommunityUiStrings(language?: string | null): CommunityUiStrings {
  const core = UI_STRINGS[getCommunityLanguage(language)];
  const bundle = getGeneratedLocale(language);
  if (!bundle) return core;
  const merged = mergeLocale(EN, bundle.community) as CommunityUiStrings;
  return {
    ...merged,
    repliesLabel: asTemplateFn(
      (bundle.community as Record<string, unknown> | undefined)?.repliesLabel,
      merged.repliesLabel
    ),
    resultsLabel: asTemplateFn(
      (bundle.community as Record<string, unknown> | undefined)?.resultsLabel,
      merged.resultsLabel
    ),
  };
}

const EXTRA_CROP_LABELS: Record<string, { en: string; te: string; hi: string; ta: string }> = {
  maize: { en: "Maize", te: "మొక్కజొన్న", hi: "मक्का", ta: "மக்காச்சோளம்" },
  groundnut: { en: "Groundnut", te: "వేరుశెనగ", hi: "मूंगफली", ta: "நிலக்கடலை" },
  tomato: { en: "Tomato", te: "టమోటా", hi: "टमाटर", ta: "தக்காளி" },
  wheat: { en: "Wheat", te: "గోధుమ", hi: "गेहूँ", ta: "கோதுமை" },
  sugarcane: { en: "Sugarcane", te: "చెరకు", hi: "गन्ना", ta: "கரும்பு" },
  tur: { en: "Tur (Red Gram)", te: "కందులు", hi: "अरहर (तुअर)", ta: "துவரை" },
  soybean: { en: "Soybean", te: "సోయాబీన్", hi: "सोयाबीन", ta: "சோயாபீன்" },
  potato: { en: "Potato", te: "బంగాళాదుంప", hi: "आलू", ta: "உருளைக்கிழங்கு" },
  banana: { en: "Banana", te: "అరటి", hi: "केला", ta: "வாழை" },
};

export function getCropLabel(strings: CommunityUiStrings, crop: CommunityCrop | string): string {
  switch (crop) {
    case "rice": return strings.riceLabel;
    case "cotton": return strings.cottonLabel;
    case "chilli": return strings.chilliLabel;
  }
  const key = String(crop || "").trim().toLowerCase();
  const extra = EXTRA_CROP_LABELS[key];
  if (extra) {
    // Pick by title script so labels follow the active UI language.
    if (/[\u0C00-\u0C7F]/.test(strings.title)) return extra.te;
    if (/[\u0900-\u097F]/.test(strings.title)) return extra.hi;
    if (/[\u0B80-\u0BFF]/.test(strings.title)) return extra.ta;
    return extra.en;
  }
  return strings.otherLabel;
}
