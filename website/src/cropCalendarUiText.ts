import { getGeneratedLocale, mergeLocale } from "./i18n/localize.ts";

export type CalendarLanguage = "en" | "te" | "hi" | "ta";

export interface CalendarUiStrings {
  title: string;
  subtitle: string;
  cropLabel: string;
  sowingDateLabel: string;
  farmLabel: string;
  dueLabel: string;
  completedLabel: string;
  currentStageLabel: string;
  upcomingLabel: string;
  overdueLabel: string;
  markDoneLabel: string;
  markNotDoneLabel: string;
  emptyFarm: string;
  saveHint: string;
  setSowingHint: string;
  noTasks: string;
  harvestWindowLabel: string;
  weekLabel: (weekNumber: number) => string;
}

export const UI_STRINGS: Record<CalendarLanguage, CalendarUiStrings> = {
  en: {
    title: "Crop Growth Stage Calendar",
    subtitle:
      "Week-by-week tasks from sowing to harvest. Dates update automatically when you change the sowing date.",
    cropLabel: "Crop",
    sowingDateLabel: "Sowing Date",
    farmLabel: "Farm",
    dueLabel: "Due date",
    completedLabel: "Completed",
    currentStageLabel: "Current stage",
    upcomingLabel: "Upcoming",
    overdueLabel: "Overdue",
    markDoneLabel: "Mark done",
    markNotDoneLabel: "Mark not done",
    emptyFarm:
      "No farms yet. Add a farm first, then return here to build its calendar.",
    saveHint: "Crop and sowing date are saved on this device for this farm.",
    setSowingHint: "Choose a sowing date above to generate the full timeline.",
    noTasks: "No tasks this week.",
    harvestWindowLabel: "Harvest window",
    weekLabel: (n) => `Week ${n}`,
  },
  te: {
    title: "పంట వృద్ధి దశ క్యాలెండర్",
    subtitle:
      "విత్తనం నుండి పంట కోత వరకు వారం వారం పనులు. విత్తన తేదీ మార్చినప్పుడు తేదీలు స్వయంచాలకంగా నవీకరించబడతాయి.",
    cropLabel: "పంట",
    sowingDateLabel: "విత్తన తేదీ",
    farmLabel: "పొలం",
    dueLabel: "గడువు తేదీ",
    completedLabel: "పూర్తయింది",
    currentStageLabel: "ప్రస్తుత దశ",
    upcomingLabel: "రాబోయే దశ",
    overdueLabel: "గడువు దాటింది",
    markDoneLabel: "పూర్తయినట్లు గుర్తించండి",
    markNotDoneLabel: "పూర్తి కాలేదుగా గుర్తించండి",
    emptyFarm:
      "ఇంకా పొలాలు లేవు. ముందు పొలం జోడించి, ఆ తర్వాత ఇక్కడికి తిరిగి వచ్చి క్యాలెండర్ తయారు చేయండి.",
    saveHint: "పంట మరియు విత్తన తేదీ ఈ పొలం కోసం ఈ పరికరంలో సేవ్ అవుతాయి.",
    setSowingHint: "పూర్తి టైమ్‌లైన్ చూడటానికి పైన విత్తన తేదీ ఎంచుకోండి.",
    noTasks: "ఈ వారం పనులు లేవు.",
    harvestWindowLabel: "పంట కోత వ్యవధి",
    weekLabel: (n) => `వారం ${n}`,
  },
  hi: {
    title: "फसल वृद्धि चरण कैलेंडर",
    subtitle:
      "बुवाई से कटाई तक सप्ताह-दर-सप्ताह कार्य। बुवाई तिथि बदलने पर तिथियाँ स्वतः अद्यतित होती हैं।",
    cropLabel: "फसल",
    sowingDateLabel: "बुवाई की तिथि",
    farmLabel: "खेत",
    dueLabel: "निर्धारित तिथि",
    completedLabel: "पूर्ण",
    currentStageLabel: "वर्तमान चरण",
    upcomingLabel: "आगामी",
    overdueLabel: "अतिदेय",
    markDoneLabel: "पूर्ण चिह्नित करें",
    markNotDoneLabel: "अपूर्ण चिह्नित करें",
    emptyFarm:
      "अभी कोई खेत नहीं है। पहले खेत जोड़ें, फिर यहाँ आकर उसका कैलेंडर बनाएँ।",
    saveHint: "फसल और बुवाई तिथि इस खेत के लिए इस डिवाइस पर सेव होती है।",
    setSowingHint: "पूरी टाइमलाइन देखने के लिए ऊपर बुवाई तिथि चुनें।",
    noTasks: "इस सप्ताह कोई कार्य नहीं।",
    harvestWindowLabel: "कटाई अवधि",
    weekLabel: (n) => `सप्ताह ${n}`,
  },
  ta: {
    title: "பயிர் வளர்ச்சி நிலை நாட்காட்டி",
    subtitle:
      "விதைப்பு முதல் அறுவடை வரை வாரம் வாரம் பணிகள். விதைப்புத் தேதியை மாற்றினால் தேதிகள் தானாகப் புதுப்பிக்கப்படும்.",
    cropLabel: "பயிர்",
    sowingDateLabel: "விதைப்புத் தேதி",
    farmLabel: "பண்ணை",
    dueLabel: "செலுத்த வேண்டிய தேதி",
    completedLabel: "முடிந்தது",
    currentStageLabel: "தற்போதைய நிலை",
    upcomingLabel: "வரவிருக்கும்",
    overdueLabel: "காலம் கடந்தது",
    markDoneLabel: "முடிந்ததாகக் குறி",
    markNotDoneLabel: "முடியவில்லை எனக் குறி",
    emptyFarm:
      "பண்ணைகள் இல்லை. முதலில் பண்ணையைச் சேர்த்துவிட்டு, இங்கு வந்து நாட்காட்டியை உருவாக்கவும்.",
    saveHint:
      "பயிர் மற்றும் விதைப்புத் தேதி இந்தப் பண்ணைக்காக இந்தச் சாதனத்தில் சேமிக்கப்படும்.",
    setSowingHint: "முழு காலவரிசையைக் காண மேலே விதைப்புத் தேதியைத் தேர்ந்தெடுக்கவும்.",
    noTasks: "இந்த வாரம் பணிகள் இல்லை.",
    harvestWindowLabel: "அறுவடைக் காலம்",
    weekLabel: (n) => `வாரம் ${n}`,
  },
};

export function normalizeCalendarLanguage(language?: string): CalendarLanguage {
  const value = (language || "en").trim().toLowerCase();
  if (value === "te" || value === "hi" || value === "ta") return value;
  return "en";
}

export function getUiStrings(language?: string): CalendarUiStrings {
  const core = UI_STRINGS[normalizeCalendarLanguage(language)];
  const bundle = getGeneratedLocale(language);
  if (!bundle) return core;
  const merged = mergeLocale(UI_STRINGS.en, bundle.calendar) as CalendarUiStrings;
  const weekTemplate = (bundle.calendar as Record<string, unknown> | undefined)?.weekLabel;
  return {
    ...merged,
    weekLabel:
      typeof weekTemplate === "string" && weekTemplate.includes("{0}")
        ? (n: number) => weekTemplate.replaceAll("{0}", String(n))
        : merged.weekLabel,
  };
}
