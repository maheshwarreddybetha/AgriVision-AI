import type { CostKey, SensitivityKey, BenchmarkScenario } from "./profitCalculator";
import {
  asTemplateFn,
  getGeneratedLocale,
  mergeLocale,
} from "./i18n/localize.ts";

export type ProfitLanguage = "en" | "te" | "hi" | "ta";
export interface ProfitUiStrings {
  title: string; subtitle: string; farmLabel: string; cropLabel: string; areaLabel: string;
  acresLabel: string; hectaresLabel: string; yieldLabel: string; priceLabel: string;
  loadMandiButton: string; mandiLoadedText: (p: number, m?: string) => string;
  costsTitle: string; seedsLabel: string; fertilizerLabel: string; protectionLabel: string;
  irrigationCostLabel: string; laborLabel: string; transportLabel: string; otherLabel: string;
  perAcreLabel: string; perQuintalLabel: string;
  heroTitle: string; grossRevenueLabel: string; totalCostLabel: string;
  netProfitLabel: string; netLossLabel: string; breakEvenPriceLabel: string;
  breakEvenYieldLabel: string; roiLabel: string; profitMarginLabel: string;
  netPerAcreLabel: string; totalYieldLabel: string;
  costBreakdownTitle: string;
  sensitivityTitle: string; conservativeLabel: string; expectedLabel: string; bumperLabel: string;
  benchmarkTitle: string; lowYieldLabel: string; averageYieldLabel: string; highYieldLabel: string;
  aboveLabel: string; belowLabel: string;
  riceLabel: string; cottonLabel: string; chilliLabel: string;
  savedHint: string; disclaimer: string; noFarmHint: string; resetButton: string;
}
const EN: ProfitUiStrings = {
  title: "💰 Crop Yield & Profit Calculator", subtitle: "Estimate your income, costs and profit per acre for rice, cotton and chilli before you sow.",
  farmLabel: "Farm", cropLabel: "Crop", areaLabel: "Farm Area", acresLabel: "Acres", hectaresLabel: "Hectares",
  yieldLabel: "Expected Yield (quintals/acre)", priceLabel: "Selling Price (₹/quintal)", loadMandiButton: "Load Latest Mandi Price",
  mandiLoadedText: (p, m) => `Loaded ₹${p.toLocaleString("en-IN")}${m ? ` from ${m}` : ""}. You can edit it.`,
  costsTitle: "Input Costs per Acre (₹)", seedsLabel: "Seeds / Seedlings", fertilizerLabel: "Fertilizers & Soil Amendments",
  protectionLabel: "Crop Protection (Pesticides)", irrigationCostLabel: "Irrigation & Electricity / Diesel",
  laborLabel: "Labor & Harvesting", transportLabel: "Transport / Mandi Misc.", otherLabel: "Other",
  perAcreLabel: "per acre", perQuintalLabel: "₹/quintal",
  heroTitle: "Financial Summary", grossRevenueLabel: "Gross Revenue", totalCostLabel: "Total Cost",
  netProfitLabel: "Net Profit", netLossLabel: "Net Loss", breakEvenPriceLabel: "Break-Even Price",
  breakEvenYieldLabel: "Break-Even Yield", roiLabel: "ROI", profitMarginLabel: "Profit Margin",
  netPerAcreLabel: "Net Profit per Acre", totalYieldLabel: "Total Expected Yield",
  costBreakdownTitle: "Cost Breakdown (% share)", sensitivityTitle: "Sensitivity — what if yield changes?",
  conservativeLabel: "Conservative (−15% yield)", expectedLabel: "Expected", bumperLabel: "Bumper (+15% yield)",
  benchmarkTitle: "Regional Benchmark (Telangana / AP)", lowYieldLabel: "Low Yield", averageYieldLabel: "Average Yield", highYieldLabel: "High Yield",
  aboveLabel: "Above", belowLabel: "Below", riceLabel: "Rice", cottonLabel: "Cotton", chilliLabel: "Chilli",
  savedHint: "Your numbers auto-save for this farm on this device.", disclaimer: "Defaults are regional estimates. Adjust to your own spend and expected mandi price for a realistic plan.",
  noFarmHint: "Add a farm to auto-fill crop and area, or choose a crop below.", resetButton: "Reset to Defaults",
};
export function getProfitLanguage(language?: string | null): ProfitLanguage { return language === "te" || language === "hi" || language === "ta" ? language : "en"; }
export function getProfitUiStrings(language?: string | null): ProfitUiStrings {
  const core = UI[getProfitLanguage(language)];
  const bundle = getGeneratedLocale(language);
  if (!bundle) return core;
  const merged = mergeLocale(EN, bundle.profit) as ProfitUiStrings;
  return {
    ...merged,
    mandiLoadedText: asTemplateFn(
      (bundle.profit as Record<string, unknown> | undefined)?.mandiLoadedText,
      merged.mandiLoadedText
    ),
  };
}
export function getProfitCostLabel(s: ProfitUiStrings, k: CostKey): string {
  const m: Record<CostKey, string> = { seeds: s.seedsLabel, fertilizer: s.fertilizerLabel, protection: s.protectionLabel, irrigation: s.irrigationCostLabel, labor: s.laborLabel, transport: s.transportLabel };
  return m[k] || s.otherLabel;
}
export function getProfitCropLabel(s: ProfitUiStrings, c: string): string {
  return c === "cotton" ? s.cottonLabel : c === "chilli" ? s.chilliLabel : s.riceLabel;
}
export function getSensitivityLabel(s: ProfitUiStrings, k: SensitivityKey): string {
  return k === "conservative" ? s.conservativeLabel : k === "bumper" ? s.bumperLabel : s.expectedLabel;
}
export function getBenchmarkLabel(s: ProfitUiStrings, k: BenchmarkScenario): string {
  return k === "low" ? s.lowYieldLabel : k === "high" ? s.highYieldLabel : s.averageYieldLabel;
}
const TE: ProfitUiStrings = {
  title: "💰 పంట దిగుబడి & లాభ కాలిక్యులేటర్", subtitle: "విత్తే ముందు వరి, పత్తి, మిర్చికి ఎకరానికి ఆదాయం, ఖర్చు, లాభం అంచనా వేయండి.",
  farmLabel: "పొలం", cropLabel: "పంట", areaLabel: "పొలం విస్తీర్ణం", acresLabel: "ఎకరాలు", hectaresLabel: "హెక్టార్లు",
  yieldLabel: "ఆశించిన దిగుబడి (క్వింటాళ్లు/ఎకరా)", priceLabel: "అమ్మకపు ధర (₹/క్వింటాల్)", loadMandiButton: "తాజా మండి ధర లోడ్ చేయండి",
  mandiLoadedText: (p, m) => `₹${p.toLocaleString("en-IN")} లోడ్ అయింది${m ? ` (${m} నుండి)` : ""}. మీరు మార్చుకోవచ్చు.`,
  costsTitle: "ఎకరాకు ఇన్‌పుట్ ఖర్చులు (₹)", seedsLabel: "విత్తనాలు / మొక్కలు", fertilizerLabel: "ఎరువులు & నేల సవరణలు",
  protectionLabel: "పంట రక్షణ (పురుగుమందులు)", irrigationCostLabel: "నీటిపారుదల & విద్యుత్ / డీజిల్",
  laborLabel: "కూలి & కోత", transportLabel: "రవాణా / మండి ఖర్చులు", otherLabel: "ఇతర",
  perAcreLabel: "ఎకరాకు", perQuintalLabel: "₹/క్వింటాల్",
  heroTitle: "ఆర్థిక సారాంశం", grossRevenueLabel: "మొత్తం ఆదాయం", totalCostLabel: "మొత్తం ఖర్చు",
  netProfitLabel: "నికర లాభం", netLossLabel: "నికర నష్టం", breakEvenPriceLabel: "బ్రేక్-ఈవెన్ ధర",
  breakEvenYieldLabel: "బ్రేక్-ఈవెన్ దిగుబడి", roiLabel: "ROI", profitMarginLabel: "లాభ మార్జిన్",
  netPerAcreLabel: "ఎకరాకు నికర లాభం", totalYieldLabel: "మొత్తం ఆశించిన దిగుబడి",
  costBreakdownTitle: "ఖర్చు విభజన (% వాటా)", sensitivityTitle: "సున్నితత్వం — దిగుబడి మారితే?",
  conservativeLabel: "జాగ్రత్త (−15% దిగుబడి)", expectedLabel: "ఆశించినది", bumperLabel: "బంపర్ (+15% దిగుబడి)",
  benchmarkTitle: "ప్రాంతీయ బెంచ్‌మార్క్ (తెలంగాణ / AP)", lowYieldLabel: "తక్కువ దిగుబడి", averageYieldLabel: "సగటు దిగుబడి", highYieldLabel: "అధిక దిగుబడి",
  aboveLabel: "పైన", belowLabel: "కింద", riceLabel: "వరి", cottonLabel: "పత్తి", chilliLabel: "మిర్చి",
  savedHint: "మీ సంఖ్యలు ఈ పొలం కోసం ఈ పరికరంలో స్వయంచాలకంగా సేవ్ అవుతాయి.", disclaimer: "డీఫాల్ట్‌లు ప్రాంతీయ అంచనాలు. వాస్తవిక ప్రణాళిక కోసం మీ ఖర్చు, మండి ధరకు సరిచేయండి.",
  noFarmHint: "పంట మరియు విస్తీర్ణం స్వయంగా నింపడానికి పొలం జోడించండి, లేదా క్రింద పంట ఎంచుకోండి.", resetButton: "డీఫాల్ట్‌లకు రీసెట్",
};
const HI: ProfitUiStrings = {
  title: "💰 फसल उपज और लाभ कैलकुलेटर", subtitle: "बुवाई से पहले चावल, कपास और मिर्च के लिए प्रति एकड़ आय, लागत और लाभ का अनुमान लगाएं।",
  farmLabel: "खेत", cropLabel: "फसल", areaLabel: "खेत का क्षेत्रफल", acresLabel: "एकड़", hectaresLabel: "हेक्टेयर",
  yieldLabel: "अपेक्षित उपज (क्विंटल/एकड़)", priceLabel: "बिक्री मूल्य (₹/क्विंटल)", loadMandiButton: "ताज़ा मंडी भाव लोड करें",
  mandiLoadedText: (p, m) => `₹${p.toLocaleString("en-IN")} लोड हुआ${m ? ` (${m} से)` : ""}। आप इसे बदल सकते हैं।`,
  costsTitle: "प्रति एकड़ इनपुट लागत (₹)", seedsLabel: "बीज / पौधे", fertilizerLabel: "उर्वरक और मिट्टी सुधार",
  protectionLabel: "फसल सुरक्षा (कीटनाशक)", irrigationCostLabel: "सिंचाई और बिजली / डीज़ल",
  laborLabel: "मज़दूरी और कटाई", transportLabel: "परिवहन / मंडी अन्य खर्च", otherLabel: "अन्य",
  perAcreLabel: "प्रति एकड़", perQuintalLabel: "₹/क्विंटल",
  heroTitle: "वित्तीय सारांश", grossRevenueLabel: "सकल आय", totalCostLabel: "कुल लागत",
  netProfitLabel: "शुद्ध लाभ", netLossLabel: "शुद्ध हानि", breakEvenPriceLabel: "ब्रेक-ईवन मूल्य",
  breakEvenYieldLabel: "ब्रेक-ईवन उपज", roiLabel: "ROI", profitMarginLabel: "लाभ मार्जिन",
  netPerAcreLabel: "प्रति एकड़ शुद्ध लाभ", totalYieldLabel: "कुल अपेक्षित उपज",
  costBreakdownTitle: "लागत विभाजन (% हिस्सा)", sensitivityTitle: "संवेदनशीलता — उपज बदले तो?",
  conservativeLabel: "रूढ़िवादी (−15% उपज)", expectedLabel: "अपेक्षित", bumperLabel: "बंपर (+15% उपज)",
  benchmarkTitle: "क्षेत्रीय मानक (तेलंगाना / AP)", lowYieldLabel: "कम उपज", averageYieldLabel: "औसत उपज", highYieldLabel: "उच्च उपज",
  aboveLabel: "ऊपर", belowLabel: "नीचे", riceLabel: "चावल / धान", cottonLabel: "कपास", chilliLabel: "मिर्च",
  savedHint: "आपके आँकड़े इस खेत के लिए इस डिवाइस पर स्वतः सेव होते हैं।", disclaimer: "डिफ़ॉल्ट क्षेत्रीय अनुमान हैं। वास्तविक योजना के लिए अपना खर्च और मंडी भाव डालें।",
  noFarmHint: "फसल और क्षेत्रफल अपने-आप भरने के लिए खेत जोड़ें, या नीचे फसल चुनें।", resetButton: "डिफ़ॉल्ट पर रीसेट करें",
};
const TA: ProfitUiStrings = {
  title: "💰 பயிர் மகசூல் & லாப கால்குலேட்டர்", subtitle: "விதைக்கும் முன் நெல், பருத்தி, மிளகாய்க்கு ஏக்கருக்கு வரமானம், செலவு, லாபத்தை மதிப்பிடவும்.",
  farmLabel: "பண்ணை", cropLabel: "பயிர்", areaLabel: "பண்ணை பரப்பு", acresLabel: "ஏக்கர்", hectaresLabel: "ஹெக்டேர்",
  yieldLabel: "எதிர்பார்க்கும் மகசூல் (குவிண்டால்/ஏக்கர்)", priceLabel: "விற்பனை விலை (₹/குவிண்டால்)", loadMandiButton: "சமீபத்திய மண்டி விலையை ஏற்றவும்",
  mandiLoadedText: (p, m) => `₹${p.toLocaleString("en-IN")} ஏற்றப்பட்டது${m ? ` (${m} இலிருந்து)` : ""}. நீங்கள் மாற்றலாம்.`,
  costsTitle: "ஏக்கருக்கு உள்ளீட்டு செலவுகள் (₹)", seedsLabel: "விதை / நாற்று", fertilizerLabel: "உரங்கள் & மண் திருத்தம்",
  protectionLabel: "பயிர் பாதுகாப்பு (பூச்சிக்கொல்லி)", irrigationCostLabel: "நீர்ப்பாசனம் & மின்சாரம் / டீசல்",
  laborLabel: "கூலி & அறுவடை", transportLabel: "போக்குவரத்து / மண்டி செலவுகள்", otherLabel: "பிற",
  perAcreLabel: "ஏக்கருக்கு", perQuintalLabel: "₹/குவிண்டால்",
  heroTitle: "நிதி சுருக்கம்", grossRevenueLabel: "மொத்த வருவாய்", totalCostLabel: "மொத்த செலவு",
  netProfitLabel: "நிகர லாபம்", netLossLabel: "நிகர இழப்பு", breakEvenPriceLabel: "பிரேக்-ஈவன் விலை",
  breakEvenYieldLabel: "பிரேக்-ஈவன் மகசூல்", roiLabel: "ROI", profitMarginLabel: "லாப விளிம்பு",
  netPerAcreLabel: "ஏக்கருக்கு நிகர லாபம்", totalYieldLabel: "மொத்த எதிர்பார்க்கும் மகசூல்",
  costBreakdownTitle: "செலவு விவரம் (% பங்கு)", sensitivityTitle: "உணர்திறன் — மகசூல் மாறினால்?",
  conservativeLabel: "பாதுகாப்பானது (−15% மகசூல்)", expectedLabel: "எதிர்பார்க்கப்படுவது", bumperLabel: "பம்பர் (+15% மகசூல்)",
  benchmarkTitle: "பிராந்திய அளவுகோல் (தெலங்கானா / AP)", lowYieldLabel: "குறைந்த மகசூல்", averageYieldLabel: "சராசரி மகசூல்", highYieldLabel: "அதிக மகசூல்",
  aboveLabel: "மேலே", belowLabel: "கீழே", riceLabel: "நெல்", cottonLabel: "பருத்தி", chilliLabel: "மிளகாய்",
  savedHint: "உங்கள் எண்கள் இந்தப் பண்ணைக்காக இந்தச் சாதனத்தில் தானாகச் சேமிக்கப்படும்.", disclaimer: "இயல்புநிலைகள் பிராந்திய மதிப்பீடுகள். உண்மையான திட்டத்திற்கு உங்கள் செலவு மற்றும் மண்டி விலையை இடவும்.",
  noFarmHint: "பயிர் மற்றும் பரப்பைத் தானாக நிரப்ப பண்ணையைச் சேர்க்கவும், அல்லது கீழே பயிரைத் தேர்ந்தெடுக்கவும்.", resetButton: "இயல்புநிலைக்கு மீட்டமை",
};
const UI: Record<ProfitLanguage, ProfitUiStrings> = { en: EN, te: TE, hi: HI, ta: TA };

