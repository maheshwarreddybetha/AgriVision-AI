const {
  WhatsAppServiceError,
  createWhatsAppService: createProviderService,
} = require("../whatsappService");
const { normalizeLanguageCode } = require("../languageRegistry");

function loadWhatsappBundles() {
  try {
    const fs = require("node:fs");
    const path = require("node:path");
    const file = path.join(
      __dirname,
      "..",
      "..",
      "website",
      "src",
      "i18n",
      "generatedLocales.ts"
    );
    const text = fs.readFileSync(file, "utf8");
    const start = text.indexOf("{\n");
    const end = text.lastIndexOf("\n};");
    if (start < 0 || end <= start) return {};
    // end points at the "\n" before the root "}"; +2 includes that "}".
    return JSON.parse(text.slice(start, end + 2));
  } catch {
    return {};
  }
}
const GENERATED_WHATSAPP = {};
for (const [code, bundle] of Object.entries(loadWhatsappBundles())) {
  if (bundle && bundle.whatsapp && typeof bundle.whatsapp === "object") {
    // Generated bundles sometimes carry a literal "\\n" two-character
    // sequence instead of a newline; normalize to a real newline.
    const normalized = {};
    for (const [key, value] of Object.entries(bundle.whatsapp)) {
      normalized[key] =
        typeof value === "string" ? value.replaceAll("\\n", "\n") : value;
    }
    GENERATED_WHATSAPP[code] = normalized;
  }
}
const fillWhatsappTemplate = (template, values) =>
  String(template).replace(/\{(\d+)\}/g, (_m, i) => {
    const v = values[Number(i)];
    return v === undefined || v === null ? "" : String(v);
  });

const LANGUAGE_TEMPLATES = {
  en: {
    weather: ({ farm, alertType }) =>
      `AYVAM AI weather guard for ${farm}:\n${
        alertType === "humidity_disease_risk"
          ? "Humidity and temperature conditions favor some crop diseases. Monitor crops and confirm symptoms before treatment."
          : "Rain amount or probability is elevated within 6 hours. Delay spraying and check the product label and local forecast."
      }`,
    outbreak: ({ crop, disease, count }) =>
      `AYVAM AI community disease warning:\n${count} recent reports of ${disease} in ${crop} farms within 30 km. Inspect your crop and confirm symptoms with local agricultural guidance.`,
    test: () =>
      "AYVAM AI WhatsApp test: your farm alerts are set up. You can manage alert categories and language preference in Settings.",
  },
  te: {
    weather: ({ farm, alertType }) =>
      `${farm} కోసం AYVAM AI వాతావరణ హెచ్చరిక:\n${
        alertType === "humidity_disease_risk"
          ? "తేమ మరియు ఉష్ణోగ్రత పరిస్థితులు కొన్ని పంట వ్యాధులకు అనుకూలంగా ఉన్నాయి. చికిత్సకు ముందు పంటను పరిశీలించి లక్షణాలను నిర్ధారించండి."
          : "రాబోయే 6 గంటల్లో వర్షం పరిమాణం లేదా అవకాశం ఎక్కువగా ఉంది. పిచికారీని వాయిదా వేసి ఉత్పత్తి లేబుల్ మరియు స్థానిక సూచనలను పరిశీలించండి."
      }`,
    outbreak: ({ crop, disease, count }) =>
      `AYVAM AI సమాజ వ్యాధి హెచ్చరిక:\n30 కి.మీ పరిధిలో ${crop} పంటలపై ${disease}కు సంబంధించిన ${count} ఇటీవలి నివేదికలు వచ్చాయి. మీ పంటను పరిశీలించి, స్థానిక వ్యవసాయ నిపుణుడితో లక్షణాలను నిర్ధారించండి.`,
    test: () =>
      "AYVAM AI WhatsApp పరీక్ష: మీ వ్యవసాయ హెచ్చరికలు సిద్ధంగా ఉన్నాయి. సెట్టింగ్స్‌లో హెచ్చరికలు మరియు భాషను మార్చవచ్చు.",
  },
  hi: {
    weather: ({ farm, alertType }) =>
      `${farm} के लिए AYVAM AI मौसम चेतावनी:\n${
        alertType === "humidity_disease_risk"
          ? "नमी और तापमान की स्थिति कुछ फसल रोगों के अनुकूल है। उपचार से पहले फसल जांचें और लक्षणों की पुष्टि करें।"
          : "अगले 6 घंटों में बारिश की मात्रा या संभावना अधिक है। छिड़काव टालें और उत्पाद का लेबल तथा स्थानीय सलाह देखें।"
      }`,
    outbreak: ({ crop, disease, count }) =>
      `AYVAM AI सामुदायिक रोग चेतावनी:\n30 किमी के दायरे में ${crop} फसलों पर ${disease} की ${count} हालिया रिपोर्टें मिली हैं। अपनी फसल जांचें और स्थानीय कृषि विशेषज्ञ से लक्षणों की पुष्टि करें।`,
    test: () =>
      "AYVAM AI WhatsApp परीक्षण: आपके कृषि अलर्ट तैयार हैं। सेटिंग्स में अलर्ट और भाषा बदल सकते हैं।",
  },
  ta: {
    weather: ({ farm, alertType }) =>
      `${farm}க்கான AYVAM AI வானிலை எச்சரிக்கை:\n${
        alertType === "humidity_disease_risk"
          ? "ஈரப்பதம் மற்றும் வெப்பநிலை சில பயிர் நோய்களுக்கு ஏற்றதாக உள்ளது. சிகிச்சைக்கு முன் பயிரைப் பரிசோதித்து அறிகுறிகளை உறுதிப்படுத்தவும்."
          : "அடுத்த 6 மணி நேரத்தில் மழை அளவு அல்லது வாய்ப்பு அதிகமாக உள்ளது. தெளிப்பதைத் தள்ளிவைத்து தயாரிப்பு லேபிள் மற்றும் உள்ளூர் ஆலோசனையைப் பார்க்கவும்."
      }`,
    outbreak: ({ crop, disease, count }) =>
      `AYVAM AI சமூக நோய் எச்சரிக்கை:\n30 கி.மீ. சுற்றளவில் ${crop} பயிர்களில் ${disease} தொடர்பான ${count} சமீபத்திய அறிக்கைகள் உள்ளன. உங்கள் பயிரைப் பரிசோதித்து உள்ளூர் வேளாண் நிபுணரிடம் அறிகுறிகளை உறுதிப்படுத்தவும்.`,
    test: () =>
      "AYVAM AI WhatsApp சோதனை: உங்கள் பண்ணை எச்சரிக்கைகள் அமைக்கப்பட்டுள்ளன. அமைப்புகளில் எச்சரிக்கை மற்றும் மொழியை மாற்றலாம்.",
  },
};

const LOCALIZED_TERMS = {
  te: {
    rice: "వరి",
    paddy: "వరి",
    cotton: "పత్తి",
    chilli: "మిరప",
    chili: "మిరప",
    blast: "బ్లాస్ట్",
    bacterialblight: "బాక్టీరియల్ బ్లైట్",
    "bacterial blight": "బాక్టీరియల్ బ్లైట్",
    brownspot: "గోధుమ మచ్చలు",
    "brown spot": "గోధుమ మచ్చలు",
    tungro: "టుంగ్రో",
    "curl virus": "ఆకు ముడత వైరస్",
    cercospora: "సెర్కోస్పోరా",
  },
  hi: {
    rice: "धान",
    paddy: "धान",
    cotton: "कपास",
    chilli: "मिर्च",
    chili: "मिर्च",
    blast: "ब्लास्ट",
    bacterialblight: "जीवाणु झुलसा",
    "bacterial blight": "जीवाणु झुलसा",
    brownspot: "भूरा धब्बा",
    "brown spot": "भूरा धब्बा",
    tungro: "टुंग्रो",
    "curl virus": "पत्ती मरोड़ विषाणु",
    cercospora: "सर्कोस्पोरा",
  },
  ta: {
    rice: "நெல்",
    paddy: "நெல்",
    cotton: "பருத்தி",
    chilli: "மிளகாய்",
    chili: "மிளகாய்",
    blast: "பிளாஸ்ட்",
    bacterialblight: "பாக்டீரியா இலைக்கருகல்",
    "bacterial blight": "பாக்டீரியா இலைக்கருகல்",
    brownspot: "பழுப்பு புள்ளி",
    "brown spot": "பழுப்பு புள்ளி",
    tungro: "டங்ரோ",
    "curl virus": "இலைச் சுருள் வைரஸ்",
    cercospora: "செர்கோஸ்போரா",
  },
};

function localizeTerm(language, value) {
  const term = String(value || "");
  const dictionary = LOCALIZED_TERMS[language];
  return dictionary?.[term.trim().toLowerCase()] || term;
}

function createLocalizedAlertMessage({ language, type, details = {} }) {
  const selectedLanguage = normalizeLanguageCode(language);
  const generated = GENERATED_WHATSAPP[selectedLanguage];
  if (generated && !Object.hasOwn(LANGUAGE_TEMPLATES, selectedLanguage)) {
    const resolved0 = {
      farm: "your farm",
      crop: "crop",
      disease: "disease",
      count: 0,
      alertType: "pre_spray_rain",
      ...details,
    };
    if (selectedLanguage !== "en") {
      resolved0.crop = localizeTerm(selectedLanguage, resolved0.crop);
      resolved0.disease = localizeTerm(selectedLanguage, resolved0.disease);
    }
    const tpl =
      type === "weather"
        ? resolved0.alertType === "humidity_disease_risk"
          ? generated.weatherHumidity
          : generated.weatherRain
        : type === "outbreak"
          ? generated.outbreak
          : type === "test"
            ? generated.test
            : undefined;
    if (typeof tpl === "string" && tpl.trim() !== "") {
      return fillWhatsappTemplate(tpl, [
        resolved0.farm,
        resolved0.crop,
        resolved0.disease,
        resolved0.count,
      ]);
    }
    throw new WhatsAppServiceError(
      "UNKNOWN_ALERT_TEMPLATE",
      "Choose a supported localized WhatsApp alert template."
    );
  }
  const template = LANGUAGE_TEMPLATES[selectedLanguage][type];
  if (!template) {
    throw new WhatsAppServiceError(
      "UNKNOWN_ALERT_TEMPLATE",
      "Choose a supported localized WhatsApp alert template."
    );
  }
  const resolvedDetails = {
    farm: "your farm",
    crop: "crop",
    disease: "disease",
    count: 0,
    alertType: "pre_spray_rain",
    ...details,
  };
  if (selectedLanguage !== "en") {
    resolvedDetails.crop = localizeTerm(
      selectedLanguage,
      resolvedDetails.crop
    );
    resolvedDetails.disease = localizeTerm(
      selectedLanguage,
      resolvedDetails.disease
    );
  }
  return template(resolvedDetails);
}

function createAlertWhatsAppService(options = {}) {
  const provider = createProviderService({
    ...options,
    allowMockFallback: true,
  });
  return {
    getMode: provider.getMode,
    sendAlert({ to, language = "en", type, details } = {}) {
      const message = createLocalizedAlertMessage({
        language,
        type,
        details,
      });
      return provider.sendMessage(to, message);
    },
    sendMessage: provider.sendMessage,
  };
}

module.exports = {
  GENERATED_WHATSAPP,
  SUPPORTED_ALERT_LANGUAGES: new Set([
    ...Object.keys(LANGUAGE_TEMPLATES),
    ...Object.keys(GENERATED_WHATSAPP),
  ]),
  LANGUAGE_TEMPLATES,
  createAlertWhatsAppService,
  createLocalizedAlertMessage,
  localizeTerm,
};
