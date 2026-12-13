import { getGeneratedLocale, mergeLocale } from "./i18n/localize.ts";

export type CropAiLanguage = "en" | "te" | "hi" | "ta";

export interface CropAiUiStrings {
  kicker: string;
  title: string;
  subtitle: string;
  addFarmFirstTitle: string;
  addFarmFirstText: string;
  addFarmButton: string;
  farmAnalysisKicker: string;
  conditionsTitle: string;
  conditionsText: string;
  locationNotSet: string;
  selectFarm: string;
  cropNotSet: string;
  farmLabel: string;
  seasonLabel: string;
  waterLabel: string;
  categoryLabel: string;
  anyNotSure: string;
  waterAvailable: string;
  waterLimited: string;
  waterRainfed: string;
  waterAssured: string;
  waterUnavailable: string;
  any: string;
  cereal: string;
  pulse: string;
  oilseed: string;
  vegetable: string;
  fruit: string;
  cashCrop: string;
  spice: string;
  fiber: string;
  waterConditionSelected: string;
  waterConditionText: string;
  optionalSoilTest: string;
  soilTestHint: string;
  nitrogen: string;
  phosphorus: string;
  potassium: string;
  farmContext: string;
  currentCropNotSet: string;
  irrigationNotSet: string;
  acres: string;
  analyzing: string;
  getRecommendations: string;
  reset: string;
  aiAnalysis: string;
  recommendedCrops: string;
  weatherLabel: string;
  noRecommendations: string;
  rank: string;
  cropFallback: string;
  whyItFits: string;
  noReason: string;
  soilLabel: string;
  waterFitLabel: string;
  seasonFitLabel: string;
  durationLabel: string;
  irrigationLabel: string;
  notProvided: string;
  mainRisks: string;
  nextSteps: string;
  preparing: string;
  orderFertilizer: string;
  orderHint: string;
  soilGuidanceKicker: string;
  soilTestingTitle: string;
  importantKicker: string;
  importantNoteTitle: string;
  disclaimer: string;
  errSelectFarm: string;
  errUnavailable: string;
  errUnable: string;
  waterGuidance: Record<string, string>;
}
export const CROP_AI_UI_STRINGS: Record<CropAiLanguage, CropAiUiStrings> = {
  en: {
    kicker: "AYVAM AI", title: "🌱 Crop AI",
    subtitle: "Get AI-powered crop recommendations using your farm, soil, season, water availability, and local weather context.",
    addFarmFirstTitle: "Add a farm first",
    addFarmFirstText: "Add your farm in My Farms before requesting a personalized crop recommendation.",
    addFarmButton: "➕ Add Farm",
    farmAnalysisKicker: "Farm Analysis", conditionsTitle: "Tell AYVAM AI about your conditions",
    conditionsText: "Your selected farm details will be analyzed together with the soil, season, water and weather context.",
    locationNotSet: "Location not set", selectFarm: "Select a farm", cropNotSet: "Crop not set",
    farmLabel: "Farm", seasonLabel: "Season", waterLabel: "Water Availability", categoryLabel: "Preferred Crop Category",
    anyNotSure: "Any / Not sure",
    waterAvailable: "Available", waterLimited: "Limited", waterRainfed: "Rainfed", waterAssured: "Assured irrigation", waterUnavailable: "Unavailable",
    any: "Any", cereal: "Cereal", pulse: "Pulse", oilseed: "Oilseed", vegetable: "Vegetable", fruit: "Fruit", cashCrop: "Cash Crop", spice: "Spice", fiber: "Fiber",
    waterConditionSelected: "💧 Water condition selected:",
    waterConditionText: "Crop suitability is calculated using this water condition together with region, season, temperature, weather, soil, irrigation and preferred category.",
    optionalSoilTest: "Optional Soil Test",
    soilTestHint: "Enter recent soil N/P/K values if available. Leave blank if you do not have a soil test.",
    nitrogen: "Nitrogen (N)", phosphorus: "Phosphorus (P)", potassium: "Potassium (K)",
    farmContext: "📍 Farm context:", currentCropNotSet: "Current crop not set", irrigationNotSet: "Irrigation not set", acres: "acres",
    analyzing: "🤖 Analyzing Farm...", getRecommendations: "🌱 Get AI Crop Recommendations", reset: "Reset",
    aiAnalysis: "AI Analysis", recommendedCrops: "🌱 Recommended Crops", weatherLabel: "🌦️ Weather:",
    noRecommendations: "No crop recommendations were returned. Please try again with different farm conditions.",
    rank: "Rank", cropFallback: "Crop", whyItFits: "Why it fits:", noReason: "No reason provided.",
    soilLabel: "🪨 Soil:", waterFitLabel: "💧 Water:", seasonFitLabel: "📅 Season:", durationLabel: "⏱️ Duration:", irrigationLabel: "🚿 Irrigation:",
    notProvided: "Not provided", mainRisks: "⚠️ Main Risks", nextSteps: "✅ Next Steps",
    preparing: "Preparing crop-specific dosage…", orderFertilizer: "🛒 Order Recommended Fertilizer",
    orderHint: "Generates a crop-specific fertilizer guide first, then pre-fills matching products and exact dose notes for review.",
    soilGuidanceKicker: "Soil Guidance", soilTestingTitle: "🧪 Soil Testing", importantKicker: "Important", importantNoteTitle: "ℹ️ Important Note",
    disclaimer: "🤖 AYVAM AI provides decision-support recommendations. Confirm crop suitability with current field conditions, soil testing where available, local weather, water availability, and qualified agricultural guidance.",
    errSelectFarm: "Please add or select a farm first so AYVAM AI can recommend crops.",
    errUnavailable: "I couldn't generate crop recommendations. Please make sure the AYVAM AI backend is running.",
    errUnable: "Unable to generate crop recommendations.",
    waterGuidance: {
      Available: "Regular irrigation is available. The AI can consider moderate- and high-water crops when other conditions also fit.",
      Limited: "Water is limited. The AI will give more weight to crops that can perform with lower or moderate water demand.",
      Rainfed: "Rainfall is the main water source. The AI will prioritize crops that are more suitable for rainfed conditions.",
      "Assured irrigation": "A dependable irrigation source is available. The AI can consider crops with higher water requirements when other conditions fit.",
      Unavailable: "Irrigation water is unavailable. The AI will strongly reduce suitability for high-water-demand crops and emphasize lower-water options.",
    },
  },
  te: {
    kicker: "AYVAM AI", title: "🌱 పంట AI",
    subtitle: "మీ పొలం, నేల, కాలం, నీటి లభ్యత మరియు స్థానిక వాతావరణ సమాచారం ఆధారంగా AI పంట సిఫార్సులు పొందండి.",
    addFarmFirstTitle: "ముందు పొలం జోడించండి",
    addFarmFirstText: "వ్యక్తిగతీకరించిన పంట సిఫార్సు కోసం ముందు My Farms లో మీ పొలం జోడించండి.",
    addFarmButton: "➕ పొలం జోడించండి",
    farmAnalysisKicker: "పొలం విశ్లేషణ", conditionsTitle: "మీ పరిస్థితులను AYVAM AI కి చెప్పండి",
    conditionsText: "మీరు ఎంచుకున్న పొలం వివరాలు నేల, కాలం, నీరు మరియు వాతావరణ సమాచారంతో కలిసి విశ్లేషించబడతాయి.",
    locationNotSet: "స్థానం సెట్ చేయలేదు", selectFarm: "పొలం ఎంచుకోండి", cropNotSet: "పంట సెట్ చేయలేదు",
    farmLabel: "పొలం", seasonLabel: "కాలం", waterLabel: "నీటి లభ్యత", categoryLabel: "ఇష్టపడే పంట వర్గం",
    anyNotSure: "ఏదైనా / తెలియదు",
    waterAvailable: "అందుబాటులో ఉంది", waterLimited: "పరిమితం", waterRainfed: "వానపై ఆధారపడింది", waterAssured: "హామీ నీటిపారుదల", waterUnavailable: "అందుబాటులో లేదు",
    any: "ఏదైనా", cereal: "తృణధాన్యం", pulse: "పప్పు దినుసులు", oilseed: "నూనె గింజలు", vegetable: "కూరగాయ", fruit: "పండు", cashCrop: "వాణిజ్య పంట", spice: "సుగుంధ ద్రవ్యం", fiber: "ఫైబర్",
    waterConditionSelected: "💧 ఎంచుకున్న నీటి పరిస్థితి:",
    waterConditionText: "పంట అనుకూలత ఈ నీటి పరిస్థితిని ప్రాంతం, కాలం, ఉష్ణోగ్రత, వాతావరణం, నేల, నీటిపారుదల మరియు ఇష్టపడే వర్గంతో కలిసి లెక్కించబడుతుంది.",
    optionalSoilTest: "ఐచ్ఛిక నేల పరీక్ష",
    soilTestHint: "అందుబాటులో ఉంటే ఇటీవలి నేల N/P/K విలువలు నమోదు చేయండి. నేల పరీక్ష లేకపోతే ఖాళీగా ఉంచండి.",
    nitrogen: "నైట్రోజన్ (N)", phosphorus: "ఫాస్ఫరస్ (P)", potassium: "పొటాషియం (K)",
    farmContext: "📍 పొలం సమాచారం:", currentCropNotSet: "ప్రస్తుత పంట సెట్ చేయలేదు", irrigationNotSet: "నీటిపారుదల సెట్ చేయలేదు", acres: "ఎకరాలు",
    analyzing: "🤖 పొలాన్ని విశ్లేషిస్తోంది...", getRecommendations: "🌱 AI పంట సిఫార్సులు పొందండి", reset: "రీసెట్",
    aiAnalysis: "AI విశ్లేషణ", recommendedCrops: "🌱 సిఫార్సు చేసిన పంటలు", weatherLabel: "🌦️ వాతావరణం:",
    noRecommendations: "పంట సిఫార్సులు రాలేదు. వేరే పొలం పరిస్థితులతో మళ్లీ ప్రయత్నించండి.",
    rank: "ర్యాంక్", cropFallback: "పంట", whyItFits: "ఎందుకు సరిపోతుంది:", noReason: "కారణం ఇవ్వలేదు.",
    soilLabel: "🪨 నేల:", waterFitLabel: "💧 నీరు:", seasonFitLabel: "📅 కాలం:", durationLabel: "⏱️ వ్యవధి:", irrigationLabel: "🚿 నీటిపారుదల:",
    notProvided: "ఇవ్వలేదు", mainRisks: "⚠️ ప్రధాన ప్రమాదాలు", nextSteps: "✅ తదుపరి దశలు",
    preparing: "పంటకు ప్రత్యేక మోతాదు తయారు చేస్తోంది…", orderFertilizer: "🛒 సిఫార్సు చేసిన ఎరువు ఆర్డర్ చేయండి",
    orderHint: "ముందు పంటకు ప్రత్యేక ఎరువు మార్గదర్శకత్వాన్ని తయారు చేసి, సరిపోయే ఉత్పత్తులు మరియు ఖచ్చితమైన మోతాదు గమనికలను నింపుతుంది.",
    soilGuidanceKicker: "నేల మార్గదర్శకత్వం", soilTestingTitle: "🧪 నేల పరీక్ష", importantKicker: "ముఖ్యమైనది", importantNoteTitle: "ℹ️ ముఖ్యమైన గమనిక",
    disclaimer: "🤖 AYVAM AI నిర్ణయ-మద్దతు సిఫార్సులను అందిస్తుంది. ప్రస్తుత పొలం పరిస్థితులు, అందుబాటులో ఉంటే నేల పరీక్ష, స్థానిక వాతావరణం, నీటి లభ్యత మరియు అర్హత కలిగిన వ్యవసాయ మార్గదర్శకత్వంతో పంట అనుకూలతను నిర్ధారించండి.",
    errSelectFarm: "AYVAM AI పంటలను సిఫార్సు చేయడానికి ముందు పొలం జోడించండి లేదా ఎంచుకోండి.",
    errUnavailable: "పంట సిఫార్సులు తయారు చేయలేకపోయాము. AYVAM AI backend నడుస్తోందని నిర్ధారించండి.",
    errUnable: "పంట సిఫార్సులు తయారు చేయలేకపోయాము.",
    waterGuidance: {
      Available: "క్రమం తప్పకుండా నీటిపారుదల అందుబాటులో ఉంది. ఇతర పరిస్థితులు కూడా సరిపోతే AI మితమైన మరియు ఎక్కువ నీరు కోరే పంటలను పరిగణించవచ్చు.",
      Limited: "నీరు పరిమితం. తక్కువ లేదా మితమైన నీటి అవసరంతో పనిచేయగల పంటలకు AI ఎక్కువ ప్రాధాన్యత ఇస్తుంది.",
      Rainfed: "వర్షపాతమే ప్రధాన నీటి వనరు. వానపై ఆధారపడే పరిస్థితులకు ఎక్కువ అనుకూలమైన పంటలకు AI ప్రాధాన్యత ఇస్తుంది.",
      "Assured irrigation": "నమ్మదగిన నీటిపారుదల వనరు అందుబాటులో ఉంది. ఇతర పరిస్థితులు సరిపోతే ఎక్కువ నీరు అవసరమయ్యే పంటలను AI పరిగణించవచ్చు.",
      Unavailable: "నీటిపారుదల నీరు అందుబాటులో లేదు. ఎక్కువ నీరు కోరే పంటల అనుకూలతను AI బాగా తగ్గించి, తక్కువ నీరు అవసరమయ్యే పంటలకు ప్రాధాన్యత ఇస్తుంది.",
    },
  },
  hi: {
    kicker: "AYVAM AI", title: "🌱 फसल AI",
    subtitle: "अपने खेत, मिट्टी, मौसम, जल उपलब्धता और स्थानीय मौसम जानकारी का उपयोग करके AI फसल सिफारिशें प्राप्त करें।",
    addFarmFirstTitle: "पहले खेत जोड़ें",
    addFarmFirstText: "व्यक्तिगत फसल सिफारिश के लिए पहले My Farms में अपना खेत जोड़ें।",
    addFarmButton: "➕ खेत जोड़ें",
    farmAnalysisKicker: "खेत विश्लेषण", conditionsTitle: "अपनी स्थितियाँ AYVAM AI को बताएँ",
    conditionsText: "आपके चुने खेत का विवरण मिट्टी, मौसम, जल और मौसम जानकारी के साथ विश्लेषित किया जाएगा।",
    locationNotSet: "स्थान सेट नहीं है", selectFarm: "खेत चुनें", cropNotSet: "फसल सेट नहीं है",
    farmLabel: "खेत", seasonLabel: "मौसम", waterLabel: "जल उपलब्धता", categoryLabel: "पसंदीदा फसल श्रेणी",
    anyNotSure: "कोई भी / निश्चित नहीं",
    waterAvailable: "उपलब्ध", waterLimited: "सीमित", waterRainfed: "वर्षा-आधारित", waterAssured: "आश्वस्त सिंचाई", waterUnavailable: "अनुपलब्ध",
    any: "कोई भी", cereal: "अनाज", pulse: "दलहन", oilseed: "तिलहन", vegetable: "सब्ज़ी", fruit: "फल", cashCrop: "व्यावसायिक फसल", spice: "मसाला", fiber: "रेशा",
    waterConditionSelected: "💧 चुनी गई जल स्थिति:",
    waterConditionText: "फसल उपयुक्तता इस जल स्थिति के साथ क्षेत्र, मौसम, तापमान, मौसम-स्थिति, मिट्टी, सिंचाई और पसंदीदा श्रेणी को मिलाकर गणना की जाती है।",
    optionalSoilTest: "वैकल्पिक मिट्टी परीक्षण",
    soilTestHint: "उपलब्ध हो तो हाल के मिट्टी N/P/K मान दर्ज करें। यदि मिट्टी परीक्षण न हो तो खाली छोड़ दें।",
    nitrogen: "नाइट्रोजन (N)", phosphorus: "फास्फोरस (P)", potassium: "पोटैशियम (K)",
    farmContext: "📍 खेत संदर्भ:", currentCropNotSet: "वर्तमान फसल सेट नहीं है", irrigationNotSet: "सिंचाई सेट नहीं है", acres: "एकड़",
    analyzing: "🤖 खेत का विश्लेषण हो रहा है...", getRecommendations: "🌱 AI फसल सिफारिशें प्राप्त करें", reset: "रीसेट",
    aiAnalysis: "AI विश्लेषण", recommendedCrops: "🌱 अनुशंसित फसलें", weatherLabel: "🌦️ मौसम:",
    noRecommendations: "कोई फसल सिफारिश वापस नहीं आई। अन्य खेत स्थितियों के साथ फिर प्रयास करें।",
    rank: "रैंक", cropFallback: "फसल", whyItFits: "यह क्यों उपयुक्त है:", noReason: "कोई कारण नहीं दिया गया।",
    soilLabel: "🪨 मिट्टी:", waterFitLabel: "💧 जल:", seasonFitLabel: "📅 मौसम:", durationLabel: "⏱️ अवधि:", irrigationLabel: "🚿 सिंचाई:",
    notProvided: "नहीं दिया गया", mainRisks: "⚠️ मुख्य जोखिम", nextSteps: "✅ अगले कदम",
    preparing: "फसल-विशिष्ट खुराक तैयार हो रही है…", orderFertilizer: "🛒 अनुशंसित उर्वरक ऑर्डर करें",
    orderHint: "पहले फसल-विशिष्ट उर्वरक मार्गदर्शिका बनाता है, फिर समीक्षा के लिए मेल खाते उत्पाद और सटीक खुराक नोट्स भरता है।",
    soilGuidanceKicker: "मिट्टी मार्गदर्शन", soilTestingTitle: "🧪 मिट्टी परीक्षण", importantKicker: "महत्वपूर्ण", importantNoteTitle: "ℹ️ महत्वपूर्ण नोट",
    disclaimer: "🤖 AYVAM AI निर्णय-समर्थन सिफारिशें प्रदान करता है। वर्तमान खेत स्थितियों, उपलब्ध हो तो मिट्टी परीक्षण, स्थानीय मौसम, जल उपलब्धता और योग्य कृषि मार्गदर्शन से फसल उपयुक्तता की पुष्टि करें।",
    errSelectFarm: "AYVAM AI द्वारा फसल सिफारिश के लिए पहले खेत जोड़ें या चुनें।",
    errUnavailable: "फसल सिफारिशें नहीं बन सकीं। कृपया सुनिश्चित करें कि AYVAM AI backend चल रहा है।",
    errUnable: "फसल सिफारिशें नहीं बन सकीं।",
    waterGuidance: {
      Available: "नियमित सिंचाई उपलब्ध है। अन्य स्थितियाँ भी मेल खाएँ तो AI मध्यम- और उच्च-जल फसलों पर विचार कर सकता है।",
      Limited: "जल सीमित है। AI उन फसलों को अधिक महत्व देगा जो कम या मध्यम जल आवश्यकता में अच्छा प्रदर्शन कर सकें।",
      Rainfed: "वर्षा ही जल का मुख्य स्रोत है। AI वर्षा-आधारित स्थितियों के लिए अधिक उपयुक्त फसलों को प्राथमिकता देगा।",
      "Assured irrigation": "विश्वसनीय सिंचाई स्रोत उपलब्ध है। अन्य स्थितियाँ मेल खाएँ तो AI उच्च जल आवश्यकता वाली फसलों पर विचार कर सकता है।",
      Unavailable: "सिंचाई जल उपलब्ध नहीं है। AI उच्च-जल-आवश्यकता वाली फसलों की उपयुक्तता काफी कम करेगा और कम-जल विकल्पों पर ज़ोर देगा।",
    },
  },
  ta: {
    kicker: "AYVAM AI", title: "🌱 பயிர் AI",
    subtitle: "உங்கள் பண்ணை, மண், பருவம், நீர் கிடைப்பு மற்றும் உள்ளூர் வானிலைத் தகவலைப் பயன்படுத்தி AI பயிர் பரிந்துரைகளைப் பெறவும்.",
    addFarmFirstTitle: "முதலில் பண்ணையைச் சேர்க்கவும்",
    addFarmFirstText: "தனிப்பயனாக்கப்பட்ட பயிர் பரிந்துரைக்காக முதலில் My Farms இல் உங்கள் பண்ணையைச் சேர்க்கவும்.",
    addFarmButton: "➕ பண்ணையைச் சேர்க்கவும்",
    farmAnalysisKicker: "பண்ணைப் பகுப்பாய்வு", conditionsTitle: "உங்கள் நிலைமைகளை AYVAM AI க்குச் சொல்லவும்",
    conditionsText: "நீங்கள் தேர்ந்த பண்ணை விவரங்கள் மண், பருவம், நீர் மற்றும் வானிலைத் தகவலுடன் சேர்த்துப் பகுப்பாய்வு செய்யப்படும்.",
    locationNotSet: "இடம் அமைக்கப்படவில்லை", selectFarm: "பண்ணையைத் தேர்ந்தெடுக்கவும்", cropNotSet: "பயிர் அமைக்கப்படவில்லை",
    farmLabel: "பண்ணை", seasonLabel: "பருவம்", waterLabel: "நீர் கிடைப்பு", categoryLabel: "விருப்பமான பயிர் வகை",
    anyNotSure: "எதுவும் / தெரியவில்லை",
    waterAvailable: "கிடைக்கிறது", waterLimited: "வரையறுக்கப்பட்டது", waterRainfed: "மானாவாரி", waterAssured: "உறுதியான பாசனம்", waterUnavailable: "கிடைக்கவில்லை",
    any: "எதுவும்", cereal: "தானியம்", pulse: "பயறு வகை", oilseed: "எண்ணெய் வித்து", vegetable: "காய்கறி", fruit: "பழம்", cashCrop: "வணிகப் பயிர்", spice: "வாசனைப் பொருள்", fiber: "நார்",
    waterConditionSelected: "💧 தேர்ந்த நீர் நிலை:",
    waterConditionText: "பயிர் பொருத்தம் இந்த நீர் நிலையைப் பகுதி, பருவம், வெப்பநிலை, வானிலை, மண், பாசனம் மற்றும் விருப்ப வகையுடன் சேர்த்துக் கணக்கிடப்படுகிறது.",
    optionalSoilTest: "விருப்ப மண் சோதனை",
    soilTestHint: "கிடைத்தால் சமீபத்திய மண் N/P/K மதிப்புகளை உள்ளிடவும். மண் சோதனை இல்லையெனில் காலியாக விடவும்.",
    nitrogen: "நைட்ரஜன் (N)", phosphorus: "பாஸ்பரஸ் (P)", potassium: "பொட்டாசியம் (K)",
    farmContext: "📍 பண்ணைச் சூழல்:", currentCropNotSet: "தற்போதைய பயிர் அமைக்கப்படவில்லை", irrigationNotSet: "பாசனம் அமைக்கப்படவில்லை", acres: "ஏக்கர்",
    analyzing: "🤖 பண்ணை பகுப்பாய்வு நடக்கிறது...", getRecommendations: "🌱 AI பயிர் பரிந்துரைகளைப் பெறவும்", reset: "மீட்டமை",
    aiAnalysis: "AI பகுப்பாய்வு", recommendedCrops: "🌱 பரிந்துரைக்கப்பட்ட பயிர்கள்", weatherLabel: "🌦️ வானிலை:",
    noRecommendations: "பயிர் பரிந்துரைகள் எதுவும் வரவில்லை. வேறு பண்ணை நிலைமைகளுடன் மீண்டும் முயற்சிக்கவும்.",
    rank: "தரவரிசை", cropFallback: "பயிர்", whyItFits: "ஏன் பொருந்துகிறது:", noReason: "காரணம் வழங்கப்படவில்லை.",
    soilLabel: "🪨 மண்:", waterFitLabel: "💧 நீர்:", seasonFitLabel: "📅 பருவம்:", durationLabel: "⏱️ காலம்:", irrigationLabel: "🚿 பாசனம்:",
    notProvided: "வழங்கப்படவில்லை", mainRisks: "⚠️ முக்கிய ஆபத்துகள்", nextSteps: "✅ அடுத்த படிகள்",
    preparing: "பயிருக்கான அளவு தயாராகிறது…", orderFertilizer: "🛒 பரிந்துரைக்கப்பட்ட உரத்தை ஆர்டர் செய்யவும்",
    orderHint: "முதலில் பயிருக்கான உர வழிகாட்டியை உருவாக்கி, பொருந்தும் தயாரிப்புகள் மற்றும் சரியான அளவுக் குறிப்புகளை மதிப்பாய்வுக்கு நிரப்பும்.",
    soilGuidanceKicker: "மண் வழிகாட்டுதல்", soilTestingTitle: "🧪 மண் சோதனை", importantKicker: "முக்கியம்", importantNoteTitle: "ℹ️ முக்கியக் குறிப்பு",
    disclaimer: "🤖 AYVAM AI முடிவு-ஆதரவுப் பரிந்துரைகளை வழங்குகிறது. தற்போதைய வயல் நிலைமைகள், கிடைத்தால் மண் சோதனை, உள்ளூர் வானிலை, நீர் கிடைப்பு மற்றும் தகுதிவாய்ந்த வேளாண் வழிகாட்டுதலுடன் பயிர் பொருத்தத்தை உறுதிப்படுத்தவும்.",
    errSelectFarm: "AYVAM AI பயிர்களைப் பரிந்துரைக்க முதலில் பண்ணையைச் சேர்க்கவும் அல்லது தேர்ந்தெடுக்கவும்.",
    errUnavailable: "பயிர் பரிந்துரைகளை உருவாக்க முடியவில்லை. AYVAM AI backend இயங்குவதை உறுதிப்படுத்தவும்.",
    errUnable: "பயிர் பரிந்துரைகளை உருவாக்க முடியவில்லை.",
    waterGuidance: {
      Available: "தொடர் பாசனம் கிடைக்கிறது. பிற நிலைமைகளும் பொருந்தினால், மிதமான மற்றும் அதிக நீர் தேவையுள்ள பயிர்களை AI கருத்தில் கொள்ளலாம்.",
      Limited: "நீர் வரையறுக்கப்பட்டுள்ளது. குறைந்த அல்லது மிதமான நீர் தேவையில் செயல்படக்கூடிய பயிர்களுக்கு AI அதிக முக்கியத்துவம் தரும்.",
      Rainfed: "மழையே முக்கிய நீர் ஆதாரம். மானாவாரி நிலைமைகளுக்கு மிகவும் பொருத்தமான பயிர்களுக்கு AI முன்னுரிமை தரும்.",
      "Assured irrigation": "நம்பகமான பாசன ஆதாரம் கிடைக்கிறது. பிற நிலைமைகள் பொருந்தினால் அதிக நீர் தேவையுள்ள பயிர்களை AI கருத்தில் கொள்ளலாம்.",
      Unavailable: "பாசன நீர் கிடைக்கவில்லை. அதிக நீர் தேவையுள்ள பயிர்களின் பொருத்தத்தை AI குறைத்து, குறைந்த நீர் விருப்பங்களுக்கு முக்கியத்துவம் தரும்.",
    },
  },
};

export function normalizeCropAiLanguage(language?: string): CropAiLanguage {
  const value = (language || "en").trim().toLowerCase().split("-")[0];
  return value === "te" || value === "hi" || value === "ta" ? value : "en";
}

export function getCropAiUiStrings(language?: string): CropAiUiStrings {
  const core = CROP_AI_UI_STRINGS[normalizeCropAiLanguage(language)];
  const bundle = getGeneratedLocale(language);
  if (!bundle) return core;
  return mergeLocale(CROP_AI_UI_STRINGS.en, bundle.cropAiUi) as CropAiUiStrings;
}
