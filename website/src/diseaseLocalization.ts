export type DiseaseLanguage =
  | "en" | "as" | "bn" | "brx" | "doi" | "gu" | "hi" | "kn"
  | "ks" | "kok" | "mai" | "ml" | "mni" | "mr" | "ne" | "or"
  | "pa" | "sa" | "sat" | "sd" | "ta" | "te" | "ur";

type DiseaseLabels = {
  upload: string;
  analyze: string;
  analyzing: string;
  emptyTitle: string;
  emptyText: string;
  analysis: string;
  result: string;
  confidence: string;
  model: string;
  symptoms: string;
  causes: string;
  actions: string;
  prevention: string;
  precautions: string;
  screeningNote: string;
  statuses: Record<string, string>;
};

const diseaseLabels: Record<DiseaseLanguage, DiseaseLabels> = {
  en: {
    upload: "Upload crop image", analyze: "Analyze crop", analyzing: "Analyzing crop...",
    emptyTitle: "Your analysis will appear here",
    emptyText: "Upload a clear crop image to get an AI-assisted screening result.",
    analysis: "AI analysis", result: "Crop health screening", confidence: "Model score",
    model: "Model", symptoms: "Symptoms", causes: "Possible causes",
    actions: "Suggested next steps", prevention: "Prevention", precautions: "Important cautions",
    screeningNote: "Image-based screening only, not a confirmed diagnosis. Check several plants and consult local agricultural experts before treatment.",
    statuses: { healthy: "Healthy-class match", possible_disease: "Possible disease", possible_pest: "Possible pest", possible_deficiency: "Possible nutrient issue", uncertain: "Uncertain result" },
  },
  as: {
    upload: "শস্যৰ ছবি আপলোড কৰক", analyze: "শস্য পৰীক্ষা কৰক", analyzing: "শস্য পৰীক্ষা কৰা হৈছে...",
    emptyTitle: "আপোনাৰ ফলাফল ইয়াত দেখা যাব", emptyText: "AI-সহায়িত পৰীক্ষাৰ বাবে শস্যৰ এখন স্পষ্ট ছবি আপলোড কৰক।",
    analysis: "AI বিশ্লেষণ", result: "শস্যৰ স্বাস্থ্য পৰীক্ষা", confidence: "মডেলৰ স্ক’ৰ", model: "মডেল",
    symptoms: "লক্ষণ", causes: "সম্ভাৱ্য কাৰণ", actions: "পৰৱৰ্তী পৰামৰ্শ", prevention: "প্ৰতিৰোধ", precautions: "গুৰুত্বপূৰ্ণ সাৱধানতা",
    screeningNote: "এইটো কেৱল ছবিভিত্তিক পৰীক্ষা, নিশ্চিত ৰোগ নিৰ্ণয় নহয়। চিকিৎসাৰ আগতে কেইবাজোপা গছ পৰীক্ষা কৰক আৰু স্থানীয় কৃষি বিশেষজ্ঞৰ পৰামৰ্শ লওক।",
    statuses: { healthy: "সুস্থ শ্ৰেণীৰ সৈতে মিল", possible_disease: "সম্ভাৱ্য ৰোগ", possible_pest: "সম্ভাৱ্য কীট", possible_deficiency: "সম্ভাৱ্য পুষ্টিৰ সমস্যা", uncertain: "অনিশ্চিত ফলাফল" },
  },
  bn: {
    upload: "ফসলের ছবি আপলোড করুন", analyze: "ফসল বিশ্লেষণ করুন", analyzing: "ফসল বিশ্লেষণ হচ্ছে...",
    emptyTitle: "আপনার বিশ্লেষণ এখানে দেখানো হবে", emptyText: "AI-সহায়িত পরীক্ষার জন্য ফসলের একটি পরিষ্কার ছবি আপলোড করুন।",
    analysis: "AI বিশ্লেষণ", result: "ফসলের স্বাস্থ্য পরীক্ষা", confidence: "মডেলের স্কোর", model: "মডেল",
    symptoms: "লক্ষণ", causes: "সম্ভাব্য কারণ", actions: "পরবর্তী পদক্ষেপ", prevention: "প্রতিরোধ", precautions: "গুরুত্বপূর্ণ সতর্কতা",
    screeningNote: "এটি কেবল ছবিভিত্তিক পরীক্ষা, নিশ্চিত রোগ নির্ণয় নয়। চিকিৎসার আগে একাধিক গাছ পরীক্ষা করুন এবং স্থানীয় কৃষি বিশেষজ্ঞের পরামর্শ নিন।",
    statuses: { healthy: "সুস্থ শ্রেণির সঙ্গে মিল", possible_disease: "সম্ভাব্য রোগ", possible_pest: "সম্ভাব্য পোকা", possible_deficiency: "সম্ভাব্য পুষ্টির সমস্যা", uncertain: "অনিশ্চিত ফলাফল" },
  },
  brx: {
    upload: "फसलनि फोटो अपलोड खालाम", analyze: "फसल आनालाइस खालाम", analyzing: "फसल आनालाइस खालामगासिनो...",
    emptyTitle: "नोंथांनि आनालाइस बेयाव दिन्थिगोन", emptyText: "AI-आव हेफाजाब होनाय नायथायनि थाखाय फसलनि साफ फोटो अपलोड खालाम।",
    analysis: "AI आनालाइस", result: "फसलनि थाखोमान नायथाय", confidence: "मडेलनि स्क'र", model: "मडेल",
    symptoms: "लक्षण", causes: "संभावित जाहोन", actions: "उननि खामानि", prevention: "रोकथाम", precautions: "जरुरी सावधानता",
    screeningNote: "बेयो फोटोआधारित नायथाय खालि, पक्कायै रोग सिनायथि नङा। इलाजनि सिगां गोबां बिरोंदा नाय आरो थाखाय-थाखायनि कृषि बिथांखिसाफोरनि सायाव सावराय।",
    statuses: { healthy: "गोरा वर्गजों गोरोबनाय", possible_disease: "संभावित रोग", possible_pest: "संभावित गोरोब", possible_deficiency: "संभावित पोषक समस्या", uncertain: "अनिश्चित फल" },
  },
  doi: {
    upload: "फसल दी तस्वीर अपलोड करो", analyze: "फसल दा विश्लेषण करो", analyzing: "फसल दा विश्लेषण होआ करदा...",
    emptyTitle: "तुआढ़ा नतीजा इत्थै दिक्खेगा", emptyText: "AI-सहायता आह्ले जांच आस्तै फसल दी साफ तस्वीर अपलोड करो।",
    analysis: "AI विश्लेषण", result: "फसल दी सेहत दी जांच", confidence: "मॉडल दा स्कोर", model: "मॉडल",
    symptoms: "लक्षण", causes: "संभावित कारण", actions: "अगले सुझाए कदम", prevention: "बचाऽ", precautions: "जरूरी सावधानियां",
    screeningNote: "एह सिर्फ तस्वीर-आधारित जांच ऐ, पक्का निदान नेईं। इलाज थमां पैह्लें कईं बूटे जांचो ते स्थानीय कृषि माहिर दी सलाह लैओ।",
    statuses: { healthy: "सेहतमंद वर्ग कन्नै मेल", possible_disease: "संभावित रोग", possible_pest: "संभावित कीट", possible_deficiency: "संभावित पोषण दी कमी", uncertain: "अनिश्चित नतीजा" },
  },
  gu: {
    upload: "પાકની છબી અપલોડ કરો", analyze: "પાકનું વિશ્લેષણ કરો", analyzing: "પાકનું વિશ્લેષણ થઈ રહ્યું છે...",
    emptyTitle: "તમારું વિશ્લેષણ અહીં દેખાશે", emptyText: "AI-આધારિત તપાસ માટે પાકની સ્પષ્ટ છબી અપલોડ કરો.",
    analysis: "AI વિશ્લેષણ", result: "પાકના સ્વાસ્થ્યની તપાસ", confidence: "મોડેલનો સ્કોર", model: "મોડેલ",
    symptoms: "લક્ષણો", causes: "સંભવિત કારણો", actions: "આગળનાં સૂચિત પગલાં", prevention: "નિવારણ", precautions: "મહત્ત્વની સાવચેતી",
    screeningNote: "આ માત્ર છબી-આધારિત તપાસ છે, નિશ્ચિત નિદાન નથી. સારવાર પહેલાં અનેક છોડ તપાસો અને સ્થાનિક કૃષિ નિષ્ણાતની સલાહ લો.",
    statuses: { healthy: "તંદુરસ્ત વર્ગ સાથે મેળ", possible_disease: "સંભવિત રોગ", possible_pest: "સંભવિત જીવાત", possible_deficiency: "સંભવિત પોષક સમસ્યા", uncertain: "અનિશ્ચિત પરિણામ" },
  },
  hi: {
    upload: "फसल की तस्वीर अपलोड करें", analyze: "फसल का विश्लेषण करें", analyzing: "फसल का विश्लेषण हो रहा है...",
    emptyTitle: "आपका विश्लेषण यहाँ दिखाई देगा", emptyText: "AI-सहायता वाली जाँच के लिए फसल की साफ़ तस्वीर अपलोड करें।",
    analysis: "AI विश्लेषण", result: "फसल के स्वास्थ्य की जाँच", confidence: "मॉडल स्कोर", model: "मॉडल",
    symptoms: "लक्षण", causes: "संभावित कारण", actions: "अगले सुझाए गए कदम", prevention: "बचाव", precautions: "ज़रूरी सावधानियाँ",
    screeningNote: "यह केवल तस्वीर-आधारित जाँच है, पक्का निदान नहीं। उपचार से पहले कई पौधों की जाँच करें और स्थानीय कृषि विशेषज्ञ से सलाह लें।",
    statuses: { healthy: "स्वस्थ वर्ग से मेल", possible_disease: "संभावित रोग", possible_pest: "संभावित कीट", possible_deficiency: "संभावित पोषण समस्या", uncertain: "अनिश्चित परिणाम" },
  },
  kn: {
    upload: "ಬೆಳೆಯ ಚಿತ್ರವನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ", analyze: "ಬೆಳೆಯನ್ನು ವಿಶ್ಲೇಷಿಸಿ", analyzing: "ಬೆಳೆಯನ್ನು ವಿಶ್ಲೇಷಿಸಲಾಗುತ್ತಿದೆ...",
    emptyTitle: "ನಿಮ್ಮ ವಿಶ್ಲೇಷಣೆ ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತದೆ", emptyText: "AI ನೆರವಿನ ತಪಾಸಣೆಗಾಗಿ ಬೆಳೆಯ ಸ್ಪಷ್ಟ ಚಿತ್ರವನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.",
    analysis: "AI ವಿಶ್ಲೇಷಣೆ", result: "ಬೆಳೆಯ ಆರೋಗ್ಯ ತಪಾಸಣೆ", confidence: "ಮಾದರಿಯ ಅಂಕ", model: "ಮಾದರಿ",
    symptoms: "ಲಕ್ಷಣಗಳು", causes: "ಸಂಭಾವ್ಯ ಕಾರಣಗಳು", actions: "ಮುಂದಿನ ಸಲಹೆಗಳು", prevention: "ತಡೆಗಟ್ಟುವಿಕೆ", precautions: "ಮುಖ್ಯ ಎಚ್ಚರಿಕೆಗಳು",
    screeningNote: "ಇದು ಚಿತ್ರ-ಆಧಾರಿತ ತಪಾಸಣೆ ಮಾತ್ರ; ಖಚಿತ ರೋಗನಿರ್ಣಯವಲ್ಲ. ಚಿಕಿತ್ಸೆಗೂ ಮೊದಲು ಹಲವು ಸಸ್ಯಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಸ್ಥಳೀಯ ಕೃಷಿ ತಜ್ಞರ ಸಲಹೆ ಪಡೆಯಿರಿ.",
    statuses: { healthy: "ಆರೋಗ್ಯಕರ ವರ್ಗದ ಹೊಂದಾಣಿಕೆ", possible_disease: "ಸಂಭಾವ್ಯ ರೋಗ", possible_pest: "ಸಂಭಾವ್ಯ ಕೀಟ", possible_deficiency: "ಸಂಭಾವ್ಯ ಪೋಷಕಾಂಶ ಸಮಸ್ಯೆ", uncertain: "ಅನಿಶ್ಚಿತ ಫಲಿತಾಂಶ" },
  },
  ks: {
    upload: "فصلُک تصویر اپلوڈ کٔرِو", analyze: "فصلُک جایزہ کٔرِو", analyzing: "فصلُک جایزہ گژھان...",
    emptyTitle: "تُہند جایزہ یتھ پٮ۪ٹھ دِکھہ", emptyText: "AI مدد سان جایزہ باپتھ فصلُک صاف تصویر اپلوڈ کٔرِو۔",
    analysis: "AI جایزہ", result: "فصلُک صحت جایزہ", confidence: "ماڈلُک سکور", model: "ماڈل",
    symptoms: "علامت", causes: "ممکنہ وجہ", actions: "اگلا صلاح", prevention: "بچاؤ", precautions: "اہم احتیاط",
    screeningNote: "یہ چھ صرف تصویر پٮ۪ٹھ مبنی جایزہ، پُختہ تشخیص نہ۔ علاج کرنہ برونہہ واریاہ پودہ وُچھِو تہٕ مقامی زرعی ماہرن ہُند مشورہ گژھِو۔",
    statuses: { healthy: "صحت مند جماعت سٟتؠ میل", possible_disease: "ممکنہ بیماری", possible_pest: "ممکنہ کیڑا", possible_deficiency: "ممکنہ غذائی مسئلہ", uncertain: "غیر یقینی نتیجہ" },
  },
  kok: {
    upload: "पिकाचें चित्र अपलोड करात", analyze: "पिकाचें विश्लेषण करात", analyzing: "पिकाचें विश्लेषण चलता...",
    emptyTitle: "तुमचें विश्लेषण हांगा दिसतलें", emptyText: "AI-आधारित तपासणी खातीर पिकाचें स्पष्ट चित्र अपलोड करात.",
    analysis: "AI विश्लेषण", result: "पिकाच्या आरोग्याची तपासणी", confidence: "मॉडेल गुण", model: "मॉडेल",
    symptoms: "लक्षणां", causes: "संभाव्य कारणां", actions: "फुडले सुचयल्ले पावल", prevention: "प्रतिबंध", precautions: "म्हत्वाची खबरदारी",
    screeningNote: "ही फकत चित्र-आधारित तपासणी, निश्चित निदान न्हय. उपचारापयलीं जायतीं रोपां तपासात आनी स्थानिक कृषी तज्ञाचो सल्लो घेवचो.",
    statuses: { healthy: "निरोगी वर्गा वांगडा मेळ", possible_disease: "संभाव्य रोग", possible_pest: "संभाव्य कीड", possible_deficiency: "संभाव्य पोषण समस्या", uncertain: "अनिश्चित निकाल" },
  },
  mai: {
    upload: "फसलक फोटो अपलोड करू", analyze: "फसलक विश्लेषण करू", analyzing: "फसलक विश्लेषण भ' रहल अछि...",
    emptyTitle: "अहाँक विश्लेषण एतय देखाओत", emptyText: "AI-सहायता जाँच लेल फसलक साफ फोटो अपलोड करू।",
    analysis: "AI विश्लेषण", result: "फसलक स्वास्थ्य जाँच", confidence: "मॉडल स्कोर", model: "मॉडल",
    symptoms: "लक्षण", causes: "संभावित कारण", actions: "आगू के सुझाओल कदम", prevention: "बचाव", precautions: "जरूरी सावधानी",
    screeningNote: "ई केवल फोटो-आधारित जाँच अछि, पक्का निदान नहि। उपचारसँ पहिने अनेक गाछ जाँचू आ स्थानीय कृषि विशेषज्ञसँ सलाह लिअ।",
    statuses: { healthy: "स्वस्थ वर्गसँ मेल", possible_disease: "संभावित रोग", possible_pest: "संभावित कीट", possible_deficiency: "संभावित पोषण समस्या", uncertain: "अनिश्चित परिणाम" },
  },
  ml: {
    upload: "വിളയുടെ ചിത്രം അപ്‌ലോഡ് ചെയ്യുക", analyze: "വിള വിശകലനം ചെയ്യുക", analyzing: "വിള വിശകലനം ചെയ്യുന്നു...",
    emptyTitle: "നിങ്ങളുടെ വിശകലനം ഇവിടെ കാണാം", emptyText: "AI സഹായത്തോടെയുള്ള പരിശോധനയ്ക്ക് വിളയുടെ വ്യക്തമായ ചിത്രം അപ്‌ലോഡ് ചെയ്യുക.",
    analysis: "AI വിശകലനം", result: "വിളയുടെ ആരോഗ്യ പരിശോധന", confidence: "മോഡൽ സ്കോർ", model: "മോഡൽ",
    symptoms: "ലക്ഷണങ്ങൾ", causes: "സാധ്യമായ കാരണങ്ങൾ", actions: "അടുത്ത നിർദ്ദേശങ്ങൾ", prevention: "പ്രതിരോധം", precautions: "പ്രധാന മുൻകരുതലുകൾ",
    screeningNote: "ഇത് ചിത്രത്തെ അടിസ്ഥാനമാക്കിയുള്ള പരിശോധന മാത്രമാണ്; സ്ഥിരീകരിച്ച രോഗനിർണയമല്ല. ചികിത്സയ്ക്ക് മുമ്പ് ഒന്നിലധികം ചെടികൾ പരിശോധിക്കുകയും പ്രാദേശിക കൃഷി വിദഗ്ധന്റെ ഉപദേശം തേടുകയും ചെയ്യുക.",
    statuses: { healthy: "ആരോഗ്യകരമായ വിഭാഗവുമായി പൊരുത്തം", possible_disease: "സാധ്യമായ രോഗം", possible_pest: "സാധ്യമായ കീടം", possible_deficiency: "സാധ്യമായ പോഷക പ്രശ്നം", uncertain: "ഉറപ്പില്ലാത്ത ഫലം" },
  },
  mni: {
    upload: "ꯀꯣꯔꯞ ꯐꯣꯇꯣ ꯑꯄꯂꯣꯗ ꯇꯧ", analyze: "ꯀꯣꯔꯞ ꯑꯅꯥꯂꯥꯏꯖ ꯇꯧ", analyzing: "ꯀꯣꯔꯞ ꯑꯅꯥꯂꯥꯏꯖ ꯇꯧꯔꯤ...",
    emptyTitle: "ꯅꯍꯥꯛꯀꯤ ꯑꯅꯥꯂꯥꯏꯖ ꯃꯐꯝ ꯑꯁꯤꯗ ꯎꯕꯥ ꯐꯪꯒꯅꯤ", emptyText: "AI ꯃꯇꯦꯡꯒꯤ ꯆꯦꯛꯁꯤꯟꯒꯤꯗꯃꯛ ꯀꯣꯔꯞꯀꯤ ꯐꯖꯕ ꯐꯣꯇꯣ ꯑꯄꯂꯣꯗ ꯇꯧꯕꯤꯌꯨ।",
    analysis: "AI ꯑꯅꯥꯂꯥꯏꯖ", result: "ꯀꯣꯔꯞꯀꯤ ꯑꯐꯕ ꯆꯦꯛꯁꯤꯟ", confidence: "ꯃꯣꯗꯦꯜ ꯁ꯭ꯀꯣꯔ", model: "ꯃꯣꯗꯦꯜ",
    symptoms: "ꯃꯤꯠꯌꯦꯡ", causes: "ꯌꯥꯕ ꯀꯔꯟ", actions: "ꯃꯊꯪꯒꯤ ꯄꯥꯎꯖꯦꯜ", prevention: "ꯊꯤꯡꯕ", precautions: "ꯃꯔꯨꯑꯣꯏꯕ ꯑꯣꯏꯅꯕꯁꯤꯡ",
    screeningNote: "ꯑꯁꯤ ꯐꯣꯇꯣ ꯃꯇꯝꯗ ꯆꯦꯛꯁꯤꯟ ꯈꯛꯇꯅꯤ, ꯄꯨꯛꯅꯤꯡꯗ ꯂꯥꯏꯕꯥ ꯄꯥꯉ꯭ꯒꯜ ꯅꯠꯇꯦ। ꯂꯩꯆꯤꯜ ꯑꯃꯗꯤ ꯌꯥꯝꯅ ꯆꯦꯛ ꯇꯧꯗꯨꯅ ꯃꯐꯝꯒꯤ ꯀ꯭ꯔꯤꯁꯤ ꯑꯆꯧꯕꯁꯤꯡꯒ ꯋꯥꯔꯤ ꯁꯥꯅꯕꯤꯌꯨ।",
    statuses: { healthy: "ꯐꯕ ꯀꯥꯟꯅꯕ", possible_disease: "ꯌꯥꯕ ꯂꯥꯏꯅꯥ", possible_pest: "ꯌꯥꯕ ꯊꯥꯡ", possible_deficiency: "ꯌꯥꯕ ꯄꯣꯁꯀꯤ ꯋꯥꯅꯕ", uncertain: "ꯅꯤꯡꯁꯤꯡꯗꯕ ꯐꯜ" },
  },
  mr: {
    upload: "पिकाचा फोटो अपलोड करा", analyze: "पिकाचे विश्लेषण करा", analyzing: "पिकाचे विश्लेषण सुरू आहे...",
    emptyTitle: "तुमचे विश्लेषण येथे दिसेल", emptyText: "AI-सहाय्यित तपासणीसाठी पिकाचा स्पष्ट फोटो अपलोड करा.",
    analysis: "AI विश्लेषण", result: "पिकाच्या आरोग्याची तपासणी", confidence: "मॉडेल गुण", model: "मॉडेल",
    symptoms: "लक्षणे", causes: "संभाव्य कारणे", actions: "पुढील सुचवलेली पावले", prevention: "प्रतिबंध", precautions: "महत्त्वाची खबरदारी",
    screeningNote: "ही केवळ छायाचित्रावर आधारित तपासणी आहे, निश्चित निदान नाही. उपचारापूर्वी अनेक झाडे तपासा आणि स्थानिक कृषी तज्ज्ञांचा सल्ला घ्या.",
    statuses: { healthy: "निरोगी वर्गाशी जुळते", possible_disease: "संभाव्य रोग", possible_pest: "संभाव्य कीड", possible_deficiency: "संभाव्य पोषण समस्या", uncertain: "अनिश्चित निकाल" },
  },
  ne: {
    upload: "बालीको तस्बिर अपलोड गर्नुहोस्", analyze: "बालीको विश्लेषण गर्नुहोस्", analyzing: "बालीको विश्लेषण हुँदैछ...",
    emptyTitle: "तपाईंको विश्लेषण यहाँ देखिनेछ", emptyText: "AI-सहयोगी जाँचका लागि बालीको स्पष्ट तस्बिर अपलोड गर्नुहोस्।",
    analysis: "AI विश्लेषण", result: "बालीको स्वास्थ्य जाँच", confidence: "मोडेल स्कोर", model: "मोडेल",
    symptoms: "लक्षण", causes: "सम्भावित कारण", actions: "अर्का सुझाइएका कदम", prevention: "रोकथाम", precautions: "महत्त्वपूर्ण सावधानी",
    screeningNote: "यो तस्बिरमा आधारित प्रारम्भिक जाँच मात्र हो, निश्चित निदान होइन। उपचारअघि धेरै बिरुवा जाँच्नुहोस् र स्थानीय कृषि विशेषज्ञको सल्लाह लिनुहोस्।",
    statuses: { healthy: "स्वस्थ वर्गसँग मेल", possible_disease: "सम्भावित रोग", possible_pest: "सम्भावित कीरा", possible_deficiency: "सम्भावित पोषण समस्या", uncertain: "अनिश्चित नतिजा" },
  },
  or: {
    upload: "ଫସଲର ଛବି ଅପଲୋଡ କରନ୍ତୁ", analyze: "ଫସଲ ବିଶ୍ଳେଷଣ କରନ୍ତୁ", analyzing: "ଫସଲ ବିଶ୍ଳେଷଣ ହେଉଛି...",
    emptyTitle: "ଆପଣଙ୍କ ବିଶ୍ଳେଷଣ ଏଠାରେ ଦେଖାଯିବ", emptyText: "AI-ସହାୟତାପ୍ରାପ୍ତ ଯାଞ୍ଚ ପାଇଁ ଫସଲର ସ୍ପଷ୍ଟ ଛବି ଅପଲୋଡ କରନ୍ତୁ।",
    analysis: "AI ବିଶ୍ଳେଷଣ", result: "ଫସଲ ସ୍ୱାସ୍ଥ୍ୟ ଯାଞ୍ଚ", confidence: "ମଡେଲ ସ୍କୋର", model: "ମଡେଲ",
    symptoms: "ଲକ୍ଷଣ", causes: "ସମ୍ଭାବ୍ୟ କାରଣ", actions: "ପରବର୍ତ୍ତୀ ପରାମର୍ଶ", prevention: "ପ୍ରତିରୋଧ", precautions: "ଗୁରୁତ୍ୱପୂର୍ଣ୍ଣ ସତର୍କତା",
    screeningNote: "ଏହା କେବଳ ଛବି-ଆଧାରିତ ଯାଞ୍ଚ, ନିଶ୍ଚିତ ରୋଗ ନିର୍ଣ୍ଣୟ ନୁହେଁ। ଚିକିତ୍ସା ପୂର୍ବରୁ ଅନେକ ଗଛ ଯାଞ୍ଚ କରନ୍ତୁ ଏବଂ ସ୍ଥାନୀୟ କୃଷି ବିଶେଷଜ୍ଞଙ୍କ ପରାମର୍ଶ ନିଅନ୍ତୁ।",
    statuses: { healthy: "ସୁସ୍ଥ ଶ୍ରେଣୀ ସହ ମେଳ", possible_disease: "ସମ୍ଭାବ୍ୟ ରୋଗ", possible_pest: "ସମ୍ଭାବ୍ୟ କୀଟ", possible_deficiency: "ସମ୍ଭାବ୍ୟ ପୋଷକ ସମସ୍ୟା", uncertain: "ଅନିଶ୍ଚିତ ଫଳାଫଳ" },
  },
  pa: {
    upload: "ਫਸਲ ਦੀ ਤਸਵੀਰ ਅੱਪਲੋਡ ਕਰੋ", analyze: "ਫਸਲ ਦਾ ਵਿਸ਼ਲੇਸ਼ਣ ਕਰੋ", analyzing: "ਫਸਲ ਦਾ ਵਿਸ਼ਲੇਸ਼ਣ ਹੋ ਰਿਹਾ ਹੈ...",
    emptyTitle: "ਤੁਹਾਡਾ ਵਿਸ਼ਲੇਸ਼ਣ ਇੱਥੇ ਦਿਖੇਗਾ", emptyText: "AI-ਸਹਾਇਤਾ ਵਾਲੀ ਜਾਂਚ ਲਈ ਫਸਲ ਦੀ ਸਾਫ਼ ਤਸਵੀਰ ਅੱਪਲੋਡ ਕਰੋ।",
    analysis: "AI ਵਿਸ਼ਲੇਸ਼ਣ", result: "ਫਸਲ ਦੀ ਸਿਹਤ ਜਾਂਚ", confidence: "ਮਾਡਲ ਸਕੋਰ", model: "ਮਾਡਲ",
    symptoms: "ਲੱਛਣ", causes: "ਸੰਭਾਵੀ ਕਾਰਨ", actions: "ਅਗਲੇ ਸੁਝਾਏ ਕਦਮ", prevention: "ਬਚਾਅ", precautions: "ਜ਼ਰੂਰੀ ਸਾਵਧਾਨੀਆਂ",
    screeningNote: "ਇਹ ਸਿਰਫ਼ ਤਸਵੀਰ-ਆਧਾਰਿਤ ਜਾਂਚ ਹੈ, ਪੱਕਾ ਨਿਦਾਨ ਨਹੀਂ। ਇਲਾਜ ਤੋਂ ਪਹਿਲਾਂ ਕਈ ਬੂਟਿਆਂ ਦੀ ਜਾਂਚ ਕਰੋ ਅਤੇ ਸਥਾਨਕ ਖੇਤੀ ਮਾਹਿਰ ਦੀ ਸਲਾਹ ਲਵੋ।",
    statuses: { healthy: "ਸਿਹਤਮੰਦ ਵਰਗ ਨਾਲ ਮੇਲ", possible_disease: "ਸੰਭਾਵੀ ਰੋਗ", possible_pest: "ਸੰਭਾਵੀ ਕੀੜਾ", possible_deficiency: "ਸੰਭਾਵੀ ਪੋਸ਼ਣ ਸਮੱਸਿਆ", uncertain: "ਅਨਿਸ਼ਚਿਤ ਨਤੀਜਾ" },
  },
  sa: {
    upload: "सस्यस्य चित्रम् अपलोड कुर्वन्तु", analyze: "सस्यस्य विश्लेषणं कुर्वन्तु", analyzing: "सस्यस्य विश्लेषणं क्रियते...",
    emptyTitle: "भवतः विश्लेषणम् अत्र दृश्यते", emptyText: "AI-सहाय्ययुक्तपरीक्षणाय सस्यस्य स्पष्टं चित्रम् अपलोड कुर्वन्तु।",
    analysis: "AI विश्लेषणम्", result: "सस्यस्वास्थ्यपरीक्षणम्", confidence: "प्रतिमानाङ्कः", model: "प्रतिमानम्",
    symptoms: "लक्षणानि", causes: "संभावितकारणानि", actions: "अग्रिमाः सुझाविताः उपायाः", prevention: "निवारणम्", precautions: "महत्त्वपूर्णाः सावधानताः",
    screeningNote: "एतत् केवलं चित्राधारितं परीक्षणम्, निश्चितं निदानं न। उपचारात् पूर्वं बहूनि सस्यानि परीक्ष्य स्थानीयकृषिविशेषज्ञस्य परामर्शं गृह्णन्तु।",
    statuses: { healthy: "स्वस्थवर्गेण सह साम्यम्", possible_disease: "संभावितः रोगः", possible_pest: "संभावितः कीटः", possible_deficiency: "संभावितं पोषणसमस्या", uncertain: "अनिश्चितः परिणामः" },
  },
  sat: {
    upload: "ᱥᱟᱥᱭ ᱪᱤᱛᱟᱹᱨ ᱟᱯᱞᱳᱰ ᱢᱮ", analyze: "ᱥᱟᱥᱭ ᱵᱤᱥᱞᱮᱥᱚᱱ ᱢᱮ", analyzing: "ᱥᱟᱥᱭ ᱵᱤᱥᱞᱮᱥᱚᱱ ᱦᱩᱭᱮᱫ ᱠᱟᱱᱟ...",
    emptyTitle: "ᱟᱢᱟᱜ ᱵᱤᱥᱞᱮᱥᱚᱱ ᱱᱚᱰᱮ ᱧᱮᱞᱚᱜᱼᱟ", emptyText: "AI ᱜᱚᱲᱚ ᱛᱮ ᱧᱮᱞ ᱞᱟᱹᱜᱤᱫ ᱥᱟᱥᱭᱟᱜ ᱯᱷᱟᱨᱪᱟ ᱪᱤᱛᱟᱹᱨ ᱟᱯᱞᱳᱰ ᱢᱮ।",
    analysis: "AI ᱵᱤᱥᱞᱮᱥᱚᱱ", result: "ᱥᱟᱥᱭ ᱥᱮᱪᱮᱫ ᱧᱮᱞ", confidence: "ᱢᱚᱰᱮᱞ ᱥᱠᱳᱨ", model: "ᱢᱚᱰᱮᱞ",
    symptoms: "ᱞᱟᱠᱷᱚᱱ", causes: "ᱥᱚᱢᱵᱷᱚᱵ ᱠᱟᱨᱚᱱ", actions: "ᱞᱟᱦᱟ ᱥᱚᱞᱦᱟ", prevention: "ᱵᱟᱪᱟᱣ", precautions: "ᱢᱚᱦᱚᱛᱛᱚᱯᱩᱨᱱ ᱥᱟᱵᱷᱫᱷᱟᱱᱤ",
    screeningNote: "ᱱᱚᱣᱟ ᱪᱤᱛᱟᱹᱨ ᱵᱷᱤᱛᱛᱤᱠ ᱧᱮᱞ ᱠᱟᱱᱟ, ᱯᱩᱠᱠᱟ ᱨᱚᱜ ᱧᱮᱞ ᱵᱟᱝ। ᱪᱤᱠᱤᱛᱥᱟ ᱢᱟᱲᱟᱝ ᱟᱹᱰᱤ ᱜᱟᱪᱷ ᱧᱮᱞ ᱢᱮ ᱟᱨ ᱥᱟᱹᱛᱟᱢ ᱠᱨᱤᱥᱤ ᱵᱤᱥᱮᱥᱚᱜᱭᱟᱜ ᱥᱚᱞᱦᱟ ᱞᱮᱱ ᱢᱮ।",
    statuses: { healthy: "ᱥᱮᱪᱮᱫ ᱛᱷᱚᱠ ᱥᱟᱶ ᱢᱮᱞ", possible_disease: "ᱥᱚᱢᱵᱷᱚᱵ ᱨᱚᱜ", possible_pest: "ᱥᱚᱢᱵᱷᱚᱵ ᱠᱤᱴ", possible_deficiency: "ᱥᱚᱢᱵᱷᱚᱵ ᱯᱚᱥᱚᱠ ᱥᱚᱢᱥᱭᱟ", uncertain: "ᱟᱱᱤᱥᱪᱤᱛ ᱯᱷᱚᱞ" },
  },
  sd: {
    upload: "فصل جي تصوير اپلوڊ ڪريو", analyze: "فصل جو تجزيو ڪريو", analyzing: "فصل جو تجزيو ٿي رهيو آهي...",
    emptyTitle: "توهان جو تجزيو هتي نظر ايندو", emptyText: "AI جي مدد سان جاچ لاءِ فصل جي صاف تصوير اپلوڊ ڪريو۔",
    analysis: "AI تجزيو", result: "فصل جي صحت جي جاچ", confidence: "ماڊل اسڪور", model: "ماڊل",
    symptoms: "علامتون", causes: "ممڪن سبب", actions: "اڳيان تجويز ڪيل قدم", prevention: "بچاءُ", precautions: "ضروري احتياط",
    screeningNote: "هي رڳو تصوير تي ٻڌل جاچ آهي، پڪي تشخيص نه آهي۔ علاج کان اڳ ڪيترائي ٻوٽا ڏسو ۽ مقامي زرعي ماهر کان صلاح وٺو۔",
    statuses: { healthy: "صحتمند درجي سان ميل", possible_disease: "ممڪن بيماري", possible_pest: "ممڪن جيت", possible_deficiency: "ممڪن غذائي مسئلو", uncertain: "غير يقيني نتيجو" },
  },
  ta: {
    upload: "பயிர் படத்தைப் பதிவேற்றவும்", analyze: "பயிரை ஆய்வு செய்க", analyzing: "பயிர் ஆய்வு செய்யப்படுகிறது...",
    emptyTitle: "உங்கள் ஆய்வு இங்கே தோன்றும்", emptyText: "AI உதவியுடன் பரிசோதிக்க பயிரின் தெளிவான படத்தைப் பதிவேற்றவும்.",
    analysis: "AI ஆய்வு", result: "பயிர் நலப் பரிசோதனை", confidence: "மாதிரி மதிப்பெண்", model: "மாதிரி",
    symptoms: "அறிகுறிகள்", causes: "சாத்தியமான காரணங்கள்", actions: "அடுத்த பரிந்துரைகள்", prevention: "தடுப்பு", precautions: "முக்கிய முன்னெச்சரிக்கைகள்",
    screeningNote: "இது படத்தை அடிப்படையாகக் கொண்ட ஆரம்பப் பரிசோதனை மட்டுமே; உறுதியான நோயறிதல் அல்ல. சிகிச்சைக்கு முன் பல செடிகளைப் பரிசோதித்து உள்ளூர் வேளாண் நிபுணரிடம் ஆலோசனை பெறவும்.",
    statuses: { healthy: "ஆரோக்கிய வகையுடன் பொருந்துகிறது", possible_disease: "சாத்தியமான நோய்", possible_pest: "சாத்தியமான பூச்சி", possible_deficiency: "சாத்தியமான ஊட்டச்சத்து பிரச்சினை", uncertain: "உறுதியற்ற முடிவு" },
  },
  te: {
    upload: "పంట చిత్రాన్ని అప్‌లోడ్ చేయండి", analyze: "పంటను విశ్లేషించండి", analyzing: "పంటను విశ్లేషిస్తున్నాము...",
    emptyTitle: "మీ విశ్లేషణ ఇక్కడ కనిపిస్తుంది", emptyText: "AI సహాయంతో పరీక్షించడానికి పంట యొక్క స్పష్టమైన చిత్రాన్ని అప్‌లోడ్ చేయండి.",
    analysis: "AI విశ్లేషణ", result: "పంట ఆరోగ్య పరీక్ష", confidence: "మోడల్ స్కోరు", model: "మోడల్",
    symptoms: "లక్షణాలు", causes: "సంభావ్య కారణాలు", actions: "తదుపరి సూచనలు", prevention: "నివారణ", precautions: "ముఖ్యమైన జాగ్రత్తలు",
    screeningNote: "ఇది చిత్రం ఆధారిత ప్రాథమిక పరీక్ష మాత్రమే; నిర్ధారిత రోగనిర్ధారణ కాదు. చికిత్సకు ముందు అనేక మొక్కలను పరిశీలించి స్థానిక వ్యవసాయ నిపుణుడిని సంప్రదించండి.",
    statuses: { healthy: "ఆరోగ్యకరమైన తరగతితో సరిపోలింది", possible_disease: "సంభావ్య వ్యాధి", possible_pest: "సంభావ్య పురుగు", possible_deficiency: "సంభావ్య పోషక సమస్య", uncertain: "అనిశ్చిత ఫలితం" },
  },
  ur: {
    upload: "فصل کی تصویر اپلوڈ کریں", analyze: "فصل کا تجزیہ کریں", analyzing: "فصل کا تجزیہ ہو رہا ہے...",
    emptyTitle: "آپ کا تجزیہ یہاں دکھائی دے گا", emptyText: "AI کی مدد سے جانچ کے لیے فصل کی واضح تصویر اپلوڈ کریں۔",
    analysis: "AI تجزیہ", result: "فصل کی صحت کی جانچ", confidence: "ماڈل اسکور", model: "ماڈل",
    symptoms: "علامات", causes: "ممکنہ وجوہات", actions: "اگلے تجویز کردہ اقدامات", prevention: "بچاؤ", precautions: "اہم احتیاطیں",
    screeningNote: "یہ صرف تصویر پر مبنی ابتدائی جانچ ہے، حتمی تشخیص نہیں۔ علاج سے پہلے کئی پودوں کا معائنہ کریں اور مقامی زرعی ماہر سے مشورہ لیں۔",
    statuses: { healthy: "صحت مند زمرے سے مطابقت", possible_disease: "ممکنہ بیماری", possible_pest: "ممکنہ کیڑا", possible_deficiency: "ممکنہ غذائی مسئلہ", uncertain: "غیر یقینی نتیجہ" },
  },
};

export function getDiseaseLabels(language: string): DiseaseLabels {
  return diseaseLabels[language as DiseaseLanguage] || diseaseLabels.en;
}

export function localizeDiseaseResult<T extends Record<string, unknown>>(
  result: T,
  language: string,
) {
  const labels = getDiseaseLabels(language);
  const status = String(result.status || "uncertain");
  const statusLabel = labels.statuses[status] || labels.statuses.uncertain;
  const disease = String(
    result.diseaseName || result.disease || result.name || statusLabel,
  );
  return {
    ...result,
    ...(language === "en" ? {} : { summary: labels.screeningNote }),
    disease,
    statusLabel,
  };
}
