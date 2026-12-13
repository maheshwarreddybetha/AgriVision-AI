// Crop AI localization (en/te/hi/ta hand-written; the other 19 Scheduled
// Languages are overlaid from generated bundles — see ./i18n/localize.ts).
// English strings in cropData.js are keys; unknown values pass through unchanged.
import { getGeneratedLocale } from "./i18n/localize.ts";
export function normalizeCropLanguage(language?: string): "en" | "te" | "hi" | "ta" {
const v = String(language || "en").trim().toLowerCase().split("-")[0];
return v === "te" || v === "hi" || v === "ta" ? v : "en";
}
export const CROP_NAMES: Record<string, any> = {
te: { Rice: "వరి", Maize: "మొక్కజొన్న", Wheat: "గోధుమ", Cotton: "పత్తి", Groundnut: "వేరుశనగ", Chilli: "మిర్చి", Tomato: "టమాటా", Onion: "ఉల్లి", Potato: "బంగాళదుంప", Soybean: "సోయాబీన్", Sorghum: "జొన్న", "Pearl Millet": "సజ్జలు", "Finger Millet": "రాగులు", "Pigeon Pea": "కందులు", Chickpea: "శనగలు", "Black Gram": "మినుములు", "Green Gram": "పెసలు", Mustard: "ఆవాలు", Sunflower: "పొద్దుతిరుగుడు", Sugarcane: "చెరకు", Turmeric: "పసుపు", Banana: "అరటి", Mango: "మామిడి", Papaya: "బొప్పాయి", Brinjal: "వంకాయ", Okra: "బెండకాయ", Cabbage: "క్యాబేజీ", Cauliflower: "కాలీఫ్లవర్", Carrot: "క్యారెట్", Peas: "బటానీ", Watermelon: "పుచ్చకాయ", Muskmelon: "కర్బూజా", Sesame: "నువ్వులు", Castor: "ఆముదం", "Black Pepper": "మిరియాలు", Coriander: "కొత్తిమీర", Grapes: "ద్రాక్ష", Pomegranate: "దానిమ్మ", "Red Gram": "కందులు", "Fodder Maize": "పశుగ్రాస మొక్కజొన్న", "Sweet Potato": "చిలగడదుంప", Drumstick: "మునగ" },
hi: { Rice: "चावल", Maize: "मक्का", Wheat: "गेहूँ", Cotton: "कपास", Groundnut: "मूंगफली", Chilli: "मिर्च", Tomato: "टमाटर", Onion: "प्याज़", Potato: "आलू", Soybean: "सोयाबीन", Sorghum: "ज्वार", "Pearl Millet": "बाजरा", "Finger Millet": "रागी", "Pigeon Pea": "अरहर", Chickpea: "चना", "Black Gram": "उड़द", "Green Gram": "मूंग", Mustard: "सरसों", Sunflower: "सूरजमुखी", Sugarcane: "गन्ना", Turmeric: "हल्दी", Banana: "केला", Mango: "आम", Papaya: "पपीता", Brinjal: "बैंगन", Okra: "भिंडी", Cabbage: "पत्ता गोभी", Cauliflower: "फूल गोभी", Carrot: "गाजर", Peas: "मटर", Watermelon: "तरबूज़", Muskmelon: "खरबूजा", Sesame: "तिल", Castor: "अरंडी", "Black Pepper": "काली मिर्च", Coriander: "धनिया", Grapes: "अंगूर", Pomegranate: "अनार", "Red Gram": "अरहर", "Fodder Maize": "चारा मक्का", "Sweet Potato": "शकरकंद", Drumstick: "सहजन" },
ta: { Rice: "நெல்", Maize: "மக்காச்சோளம்", Wheat: "கோதுமை", Cotton: "பருத்தி", Groundnut: "நிலக்கடலை", Chilli: "மிளகாய்", Tomato: "தக்காளி", Onion: "வெங்காயம்", Potato: "உருளைக்கிழங்கு", Soybean: "சோயாபீன்", Sorghum: "சோளம்", "Pearl Millet": "கம்பு", "Finger Millet": "கேழ்வரகு", "Pigeon Pea": "துவரை", Chickpea: "கொண்டைக்கடலை", "Black Gram": "உளுந்து", "Green Gram": "பாசிப்பயறு", Mustard: "கடுகு", Sunflower: "சூரியகாந்தி", Sugarcane: "கரும்பு", Turmeric: "மஞ்சள்", Banana: "வாழை", Mango: "மாம்பழம்", Papaya: "பப்பாளி", Brinjal: "கத்திரிக்காய்", Okra: "வெண்டைக்காய்", Cabbage: "முட்டைக்கோஸ்", Cauliflower: "காலிஃபிளவர்", Carrot: "காரட்", Peas: "பட்டாணி", Watermelon: "தர்பூசணி", Muskmelon: "முலாம் பழம்", Sesame: "எள்", Castor: "ஆமணக்கு", "Black Pepper": "மிளகு", Coriander: "கொத்தமல்லி", Grapes: "திராட்சை", Pomegranate: "மாதுளை", "Red Gram": "துவரை", "Fodder Maize": "தீவன மக்காச்சோளம்", "Sweet Potato": "சர்க்கரைவள்ளிக் கிழங்கு", Drumstick: "முருங்கை" },
};
export const SOIL_NAMES: Record<string, any> = {
te: { "Alluvial Soil": "ఒండ్రు మట్టి", "Black Soil": "నల్లరేగడి మట్టి", Clay: "బంక మట్టి", "Clay Loam": "బంక-లోమ్ మట్టి", "Laterite Soil": "లాటరైట్ మట్టి", Loam: "లోమ్ మట్టి", "Red Soil": "ఎర్ర మట్టి", "Sandy Loam": "ఇసుక-లోమ్ మట్టి" },
hi: { "Alluvial Soil": "जलोढ़ मिट्टी", "Black Soil": "काली मिट्टी", Clay: "चिकनी मिट्टी", "Clay Loam": "चिकनी दोमट मिट्टी", "Laterite Soil": "लेटराइट मिट्टी", Loam: "दोमट मिट्टी", "Red Soil": "लाल मिट्टी", "Sandy Loam": "बलुई दोमट मिट्टी" },
ta: { "Alluvial Soil": "வண்டல் மண்", "Black Soil": "கரிசல் மண்", Clay: "களிமண்", "Clay Loam": "களி கலந்த மண்", "Laterite Soil": "லேட்டரைட் மண்", Loam: "வண்டல் கலந்த மண்", "Red Soil": "செம்மண்", "Sandy Loam": "மணல் கலந்த மண்" },
};
export const SEASON_NAMES: Record<string, any> = {
te: { Kharif: "ఖరీఫ్", Rabi: "రబీ", Zaid: "జైద్", Annual: "వార్షిక", Summer: "వేసవి", "Year Round": "సంవత్సరం పొడవునా" },
hi: { Kharif: "खरीफ", Rabi: "रबी", Zaid: "जायद", Annual: "वार्षिक", Summer: "गर्मी", "Year Round": "वर्ष भर" },
ta: { Kharif: "காரீஃப்", Rabi: "ரபி", Zaid: "ஜையத்", Annual: "ஆண்டு முழுவதும்", Summer: "கோடை", "Year Round": "ஆண்டு முழுவதும்" },
};
export const WATER_CLASS_NAMES: Record<string, any> = {
te: { High: "అధిక నీరు అవసరం", Moderate: "మితమైన నీరు", Low: "తక్కువ నీరు", "Low to Moderate": "తక్కువ నుండి మితమైన నీరు", "Very High": "చాలా ఎక్కువ నీరు" },
hi: { High: "उच्च जल आवश्यकता", Moderate: "मध्यम जल आवश्यकता", Low: "कम जल आवश्यकता", "Low to Moderate": "कम से मध्यम जल आवश्यकता", "Very High": "बहुत उच्च जल आवश्यकता" },
ta: { High: "அதிக நீர் தேவை", Moderate: "மிதமான நீர் தேவை", Low: "குறைந்த நீர் தேவை", "Low to Moderate": "குறைந்தது முதல் மிதமான நீர்", "Very High": "மிக அதிக நீர் தேவை" },
};
export const DISEASE_NAMES: Record<string, any> = {
te: { "Alternaria Blight": "ఆల్టర్నేరియా బ్లైట్", "Alternaria Leaf Spot": "ఆల్టర్నేరియా ఆకు మచ్చ", Anthracnose: "యాంత్రాక్నోస్", "Ascochyta Blight": "అస్కోకైటా బ్లైట్", "Bacterial Blight": "బాక్టీరియల్ బ్లైట్", "Bacterial Leaf Blight": "బాక్టీరియల్ ఆకు బ్లైట్", "Basal Rot": "బేసల్ కుళ్ళు", "Black Rot": "నల్ల కుళ్ళు", "Black Scurf": "నల్ల స్కర్ఫ్", Blast: "బ్లాస్ట్", "Bunchy Top": "బంచీ టాప్", Clubroot: "క్లబ్‌రూట్", "Collar Rot": "కాలర్ కుళ్ళు", Dieback: "డైబాక్", "Downy Mildew": "డౌనీ మిల్డ్యూ", "Early Blight": "ప్రారంభ బ్లైట్", Ergot: "ఎర్గోట్", "Fruit Rot": "పండు కుళ్ళు", "Fusarium Wilt": "ఫ్యూజేరియం వాడు తెగులు", "Grain Mold": "ధాన్యం బూజు", "Late Blight": "ఆలస్య బ్లైట్", "Leaf Blight": "ఆకు బ్లైట్", "Leaf Blotch": "ఆకు మచ్చ", "Leaf Curl": "ఆకు ముడత", "Leaf Spot": "ఆకు మచ్చ", "Little Leaf": "చిన్న ఆకు", "Loose Smut": "లూస్ స్మట్", "Maydis Leaf Blight": "మేడిస్ ఆకు బ్లైట్", "Panama Wilt": "పనామా వాడు తెగులు", "Papaya Ringspot Virus": "బొప్పాయి రింగ్‌స్పాట్ వైరస్", "Phomopsis Blight": "ఫోమోప్సిస్ బ్లైట్", Phyllody: "ఫిల్లోడీ", "Pollu Disease": "పొల్లూ వ్యాధి", "Powdery Mildew": "బూడిద తెగులు", "Purple Blotch": "ఊదా మచ్చ", "Quick Wilt": "త్వరిత వాడు తెగులు", "Red Rot": "ఎర్ర కుళ్ళు", "Rhizome Rot": "రైజోమ్ కుళ్ళు", "Root Rot": "వేరు కుళ్ళు", Rust: "తుప్పు తెగులు", Scurf: "స్కర్ఫ్", "Sheath Blight": "షీత్ బ్లైట్", Sigatoka: "సిగటోకా", Smut: "స్మట్", "Sterility Mosaic": "వంధ్యత్వ మొజాయిక్", "Tikka Disease": "టిక్కా వ్యాధి", "Turcicum Leaf Blight": "టర్సికమ్ ఆకు బ్లైట్", "Verticillium Wilt": "వెర్టిసిలియం వాడు తెగులు", "White Rust": "తెల్ల తుప్పు", Wilt: "వాడు తెగులు", "Yellow Mosaic Virus": "పసుపు మొజాయిక్ వైరస్", "Yellow Vein Mosaic": "పసుపు నరాల మొజాయిక్" },
hi: { "Alternaria Blight": "अल्टरनेरिया झुलसा", "Alternaria Leaf Spot": "अल्टरनेरिया पत्ती धब्बा", Anthracnose: "एंथ्राक्नोज़", "Ascochyta Blight": "एस्कोकाइटा झुलसा", "Bacterial Blight": "जीवाणु झुलसा", "Bacterial Leaf Blight": "जीवाणु पत्ती झुलसा", "Basal Rot": "तना सड़न", "Black Rot": "काली सड़न", "Black Scurf": "काला खुरंड", Blast: "ब्लास्ट", "Bunchy Top": "गुच्छा शिखर", Clubroot: "क्लबरूट", "Collar Rot": "कॉलर सड़न", Dieback: "शीर्ष सूखना", "Downy Mildew": "डाउनी मिल्ड्यू", "Early Blight": "प्रारंभिक झुलसा", Ergot: "अर्गट", "Fruit Rot": "फल सड़न", "Fusarium Wilt": "फ्यूज़ेरियम विल्ट", "Grain Mold": "दाना फफूंद", "Late Blight": "विलंबित झुलसा", "Leaf Blight": "पत्ती झुलसा", "Leaf Blotch": "पत्ती धब्बा", "Leaf Curl": "पत्ती ऐंठन", "Leaf Spot": "पत्ती धब्बा", "Little Leaf": "छोटी पत्ती", "Loose Smut": "खुला कंड", "Maydis Leaf Blight": "मेडिस पत्ती झुलसा", "Panama Wilt": "पनामा विल्ट", "Papaya Ringspot Virus": "पपीता रिंगस्पॉट विषाणु", "Phomopsis Blight": "फोमोप्सिस झुलसा", Phyllody: "फिल्लोडी", "Pollu Disease": "पोल्लू रोग", "Powdery Mildew": "चूर्णिल आसिता", "Purple Blotch": "बैंगनी धब्बा", "Quick Wilt": "तीव्र विल्ट", "Red Rot": "लाल सड़न", "Rhizome Rot": "प्रकंद सड़न", "Root Rot": "जड़ सड़न", Rust: "रतुआ", Scurf: "खुरंड", "Sheath Blight": "आवरण झुलसा", Sigatoka: "सिगाटोका", Smut: "कंड", "Sterility Mosaic": "बंध्यता मोज़ेक", "Tikka Disease": "टिक्का रोग", "Turcicum Leaf Blight": "टर्सिकम पत्ती झुलसा", "Verticillium Wilt": "वर्टिसिलियम विल्ट", "White Rust": "सफ़ेद रतुआ", Wilt: "विल्ट (मुरझाना)", "Yellow Mosaic Virus": "पीला मोज़ेक विषाणु", "Yellow Vein Mosaic": "पीली नस मोज़ेक" },
ta: { "Alternaria Blight": "ஆல்டர்நேரியா இலைக்கருகல்", "Alternaria Leaf Spot": "ஆல்டர்நேரியா இலைப்புள்ளி", Anthracnose: "ஆந்திராக்னோஸ்", "Ascochyta Blight": "அஸ்கோகைட்டா இலைக்கருகல்", "Bacterial Blight": "பாக்டீரியா இலைக்கருகல்", "Bacterial Leaf Blight": "பாக்டீரியல் இலைக்கருகல்", "Basal Rot": "அடித்தண்டு அழுகல்", "Black Rot": "கருப்பு அழுகல்", "Black Scurf": "கருப்பு சொறி", Blast: "பிளாஸ்ட்", "Bunchy Top": "கொத்து நுனி", Clubroot: "கிளப் ரூட்", "Collar Rot": "கழுத்து அழுகல்", Dieback: "நுனி காய்தல்", "Downy Mildew": "டவுனி பூஞ்சை", "Early Blight": "ஆரம்ப இலைக்கருகல்", Ergot: "எர்காட்", "Fruit Rot": "பழ அழுகல்", "Fusarium Wilt": "பியூசேரியம் வாடல்", "Grain Mold": "தானிய பூஞ்சை", "Late Blight": "தாமத இலைக்கருகல்", "Leaf Blight": "இலைக்கருகல்", "Leaf Blotch": "இலைப்புள்ளி", "Leaf Curl": "இலைச்சுருள்", "Leaf Spot": "இலைப்புள்ளி", "Little Leaf": "சிறிய இலை", "Loose Smut": "தளர்வு கரி", "Maydis Leaf Blight": "மேடிஸ் இலைக்கருகல்", "Panama Wilt": "பனாமா வாடல்", "Papaya Ringspot Virus": "பப்பாளி வளையப்புள்ளி வைரஸ்", "Phomopsis Blight": "ஃபோமோப்சிஸ் இலைக்கருகல்", Phyllody: "பில்லோடி", "Pollu Disease": "பொல்லு நோய்", "Powdery Mildew": "சாம்பல் பூஞ்சை நோய்", "Purple Blotch": "ஊதா புள்ளி", "Quick Wilt": "விரைவு வாடல்", "Red Rot": "சிவப்பு அழுகல்", "Rhizome Rot": "கிழங்கு அழுகல்", "Root Rot": "வேர் அழுகல்", Rust: "துரு நோய்", Scurf: "சொறி", "Sheath Blight": "உறை இலைக்கருகல்", Sigatoka: "சிகடோகா", Smut: "கரி நோய்", "Sterility Mosaic": "மலட்டு மொசைக்", "Tikka Disease": "டிக்கா நோய்", "Turcicum Leaf Blight": "டர்சிகம் இலைக்கருகல்", "Verticillium Wilt": "வெர்டிசிலியம் வாடல்", "White Rust": "வெள்ளைத் துரு", Wilt: "வாடல் நோய்", "Yellow Mosaic Virus": "மஞ்சள் மொசைக் வைரஸ்", "Yellow Vein Mosaic": "மஞ்சள் நரம்பு மொசைக்" },
};
export const PEST_NAMES: Record<string, any> = {
te: { "American Bollworm": "అమెరికన్ బోల్‌వార్మ్", Aphids: "ఆఫిడ్స్ (పచ్చి పురుగులు)", Armyworms: "సైన్య పురుగులు", "Banana Aphid": "అరటి ఆఫిడ్", "Brown Planthopper": "గోధుమ హాపర్", "Cabbage Caterpillar": "క్యాబేజీ గొంగళి పురుగు", "Carrot Rust Fly": "క్యారెట్ రస్ట్ ఫ్లై", "Castor Semilooper": "ఆముదం సెమీ-లూపర్", Caterpillars: "గొంగళి పురుగులు", "Coriander Aphid": "కొత్తిమీర ఆఫిడ్", Cutworm: "కట్‌వార్మ్", "Diamondback Moth": "డైమండ్‌బ్యాక్ చిమ్మట", "Early Shoot Borer": "ప్రారంభ రెమ్మ తొలిచే పురుగు", "Fall Armyworm": "ఫాల్ ఆర్మీవార్మ్", "Flea Beetle": "ఫ్లీ బీటిల్", "Fruit Borer": "పండు తొలిచే పురుగు", "Fruit Fly": "పండు ఈగ", "Gall Fly": "గాల్ ఈగ", "Girdle Beetle": "గిర్డిల్ బీటిల్", "Gram Pod Borer": "శనగ కాయ తొలిచే పురుగు", "Head Borer": "కంకి తొలిచే పురుగు", Jassids: "జాసిడ్స్", "Leaf Folder": "ఆకు చుట్టే పురుగు", "Leaf Roller": "ఆకు చుట్టే పురుగు", "Mango Hopper": "మామిడి హాపర్", "Mealy Bug": "మీలీబగ్", Mites: "మైట్స్ (పురుగులు)", "Onion Maggot": "ఉల్లి పురుగు", "Painted Bug": "పెయింటెడ్ బగ్", "Pink Bollworm": "గులాబీ బోల్‌వార్మ్", "Pod Borer": "కాయ తొలిచే పురుగు", "Pod Fly": "కాయ ఈగ", "Pollu Beetle": "పొల్లూ బీటిల్", "Potato Tuber Moth": "బంగాళదుంప దుంప చిమ్మట", "Rhizome Scale": "రైజోమ్ స్కేల్", "Rhizome Weevil": "రైజోమ్ వీవిల్", "Scale Insects": "స్కేల్ పురుగులు", "Shoot Borer": "రెమ్మ తొలిచే పురుగు", "Shoot Fly": "రెమ్మ ఈగ", "Shoot and Fruit Borer": "రెమ్మ మరియు పండు తొలిచే పురుగు", Spodoptera: "స్పోడోప్టెరా", "Stem Borer": "కాండం తొలిచే పురుగు", "Stem Fly": "కాండం ఈగ", "Sweet Potato Weevil": "చిలగడదుంప వీవిల్", Termites: "చీడపీడలు (టెర్మైట్లు)", Thrips: "త్రిప్స్", "Top Borer": "టాప్ బోరర్", "White Grub": "తెల్ల పురుగు (గ్రబ్)", "White Grubs": "తెల్ల పురుగులు (గ్రబ్‌లు)", Whitefly: "తెల్ల ఈగ" },
hi: { "American Bollworm": "अमेरिकन बॉलवर्म", Aphids: "माहू (एफिड)", Armyworms: "कटुआ कीट (आर्मीवर्म)", "Banana Aphid": "केले का माहू", "Brown Planthopper": "भूरा माहू (प्लैंटहॉपर)", "Cabbage Caterpillar": "गोभी कैटरपिलर", "Carrot Rust Fly": "गाजर रस्ट मक्खी", "Castor Semilooper": "अरंडी सेमी-लूपर", Caterpillars: "कैटरपिलर (इल्ली)", "Coriander Aphid": "धनिया माहू", Cutworm: "कटवर्म", "Diamondback Moth": "हीरापंखी पतंगा", "Early Shoot Borer": "प्रारंभिक प्ररोह छेदक", "Fall Armyworm": "फॉल आर्मीवर्म", "Flea Beetle": "पिस्सू भृंग", "Fruit Borer": "फल छेदक", "Fruit Fly": "फल मक्खी", "Gall Fly": "गॉल मक्खी", "Girdle Beetle": "गर्डल भृंग", "Gram Pod Borer": "चना फली छेदक", "Head Borer": "शीर्ष छेदक", Jassids: "जैसिड (लौफ हॉपर)", "Leaf Folder": "पत्ती मोड़क", "Leaf Roller": "पत्ती लपेटक", "Mango Hopper": "आम फुदका", "Mealy Bug": "मिलीबग", Mites: "माइट (घुन)", "Onion Maggot": "प्याज़ कीट", "Painted Bug": "रंगा बग", "Pink Bollworm": "गुलाबी बॉलवर्म", "Pod Borer": "फली छेदक", "Pod Fly": "फली मक्खी", "Pollu Beetle": "पोल्लू भृंग", "Potato Tuber Moth": "आलू कंद पतंगा", "Rhizome Scale": "प्रकंद शल्क", "Rhizome Weevil": "प्रकंद घुन", "Scale Insects": "शल्क कीट", "Shoot Borer": "प्ररोह छेदक", "Shoot Fly": "प्ररोह मक्खी", "Shoot and Fruit Borer": "प्ररोह और फल छेदक", Spodoptera: "स्पोडोप्टेरा", "Stem Borer": "तना छेदक", "Stem Fly": "तना मक्खी", "Sweet Potato Weevil": "शकरकंद घुन", Termites: "दीमक", Thrips: "थ्रिप्स", "Top Borer": "शीर्ष छेदक", "White Grub": "सफेद गिडार (ग्रब)", "White Grubs": "सफेद गिडार (ग्रब)", Whitefly: "सफ़ेद मक्खी" },
ta: { "American Bollworm": "அமெரிக்கன் போல்வார்ம்", Aphids: "அஃபிட்ஸ் (சாற்றுப்பூச்சி)", Armyworms: "ராணுவப் புழுக்கள்", "Banana Aphid": "வாழை அஃபிட்", "Brown Planthopper": "பழுப்பு இலைத்தத்து", "Cabbage Caterpillar": "முட்டைக்கோஸ் கம்பளிப்புழு", "Carrot Rust Fly": "காரட் ரஸ்ட் ஈ", "Castor Semilooper": "ஆமணக்கு செமி-லூப்பர்", Caterpillars: "கம்பளிப்புழுக்கள்", "Coriander Aphid": "கொத்தமல்லி அஃபிட்", Cutworm: "வெட்டுப்புழு", "Diamondback Moth": "டயமண்ட் அந்துப்பூச்சி", "Early Shoot Borer": "ஆரம்ப தளிர் துளைப்பான்", "Fall Armyworm": "பால் ஆர்மிவார்ம்", "Flea Beetle": "பிளீ வண்டு", "Fruit Borer": "பழத் துளைப்பான்", "Fruit Fly": "பழ ஈ", "Gall Fly": "கால் ஈ", "Girdle Beetle": "கிர்டில் வண்டு", "Gram Pod Borer": "கொண்டைக்கடலைக் காய் துளைப்பான்", "Head Borer": "கதிர் துளைப்பான்", Jassids: "ஜாசிட்ஸ்", "Leaf Folder": "இலை சுருட்டுப் புழு", "Leaf Roller": "இலை சுருட்டி", "Mango Hopper": "மாம்பழ தத்துப்பூச்சி", "Mealy Bug": "மாவுப்பூச்சி", Mites: "சிலந்திப்பேன்", "Onion Maggot": "வெங்காயப் புழு", "Painted Bug": "வண்ண மூட்டைப்பூச்சி", "Pink Bollworm": "இளஞ்சிவப்பு போல்வார்ம்", "Pod Borer": "காய் துளைப்பான்", "Pod Fly": "காய் ஈ", "Pollu Beetle": "பொல்லு வண்டு", "Potato Tuber Moth": "உருளைக்கிழங்கு கிழங்கு அந்துப்பூச்சி", "Rhizome Scale": "கிழங்கு செதில்", "Rhizome Weevil": "கிழங்கு துளைப்பான்", "Scale Insects": "செதில் பூச்சிகள்", "Shoot Borer": "தளிர் துளைப்பான்", "Shoot Fly": "தளிர் ஈ", "Shoot and Fruit Borer": "தளிர் மற்றும் பழ துளைப்பான்", Spodoptera: "ஸ்போடோப்டெரா", "Stem Borer": "தண்டு துளைப்பான்", "Stem Fly": "தண்டு ஈ", "Sweet Potato Weevil": "சர்க்கரைவள்ளி துளைப்பான்", Termites: "கறையான்", Thrips: "திரிப்ஸ்", "Top Borer": "நுனி துளைப்பான்", "White Grub": "வெள்ளைப் புழு (கிரப்)", "White Grubs": "வெள்ளைப் புழுக்கள் (கிரப்)", Whitefly: "வெள்ளை ஈ" },
};
export const CATEGORY_NAMES: Record<string, any> = {
te: { Cereal: "తృణధాన్యం", "Commercial Crop": "వాణిజ్య పంట", Fodder: "పశుగ్రాసం", Fruit: "పండు", Millet: "చిరుధాన్యం", Oilseed: "నూనె గింజలు", Pulse: "పప్పు దినుసులు", "Pulse / Vegetable": "పప్పు / కూరగాయ", Spice: "సుగుంధ ద్రవ్యం", "Tuber Crop": "దుంప పంట", Vegetable: "కూరగాయ", "Vegetable / Tree Crop": "కూరగాయ / చెట్టు పంట" },
hi: { Cereal: "अनाज", "Commercial Crop": "व्यावसायिक फसल", Fodder: "चारा", Fruit: "फल", Millet: "बाजरा वर्ग", Oilseed: "तिलहन", Pulse: "दलहन", "Pulse / Vegetable": "दलहन / सब्ज़ी", Spice: "मसाला", "Tuber Crop": "कंद फसल", Vegetable: "सब्ज़ी", "Vegetable / Tree Crop": "सब्ज़ी / वृक्ष फसल" },
ta: { Cereal: "தானியம்", "Commercial Crop": "வணிகப் பயிர்", Fodder: "தீவனம்", Fruit: "பழம்", Millet: "சிறுதானியம்", Oilseed: "எண்ணெய் வித்து", Pulse: "பயறு வகை", "Pulse / Vegetable": "பயறு / காய்கறி", Spice: "வாசனைப் பொருள்", "Tuber Crop": "கிழங்குப் பயிர்", Vegetable: "காய்கறி", "Vegetable / Tree Crop": "காய்கறி / மரப் பயிர்" },
};
export const __dictSectionByTable = new WeakMap<object, string>();
export const dictFor = (table: any, language: string, value: any): any => {
if (!value) return value;
const section = __dictSectionByTable.get(table);
if (section) {
  const bundle = getGeneratedLocale(String(language || "en").trim().toLowerCase().split("-")[0]);
  const gen = bundle && (bundle as any).cropDicts ? (bundle as any).cropDicts[section] : undefined;
  if (
    gen &&
    typeof gen === "object" &&
    !Array.isArray(gen) &&
    Object.prototype.hasOwnProperty.call(gen, value) &&
    typeof gen[value] === "string" &&
    gen[value].trim() !== ""
  ) {
    return gen[value];
  }
}
const d = table[language];
return d && Object.prototype.hasOwnProperty.call(d, value) ? d[value] : value;
};
__dictSectionByTable.set(CROP_NAMES, "names");
__dictSectionByTable.set(SOIL_NAMES, "soils");
__dictSectionByTable.set(SEASON_NAMES, "seasons");
__dictSectionByTable.set(WATER_CLASS_NAMES, "waterClasses");
__dictSectionByTable.set(DISEASE_NAMES, "diseases");
__dictSectionByTable.set(PEST_NAMES, "pests");
__dictSectionByTable.set(CATEGORY_NAMES, "categories");
export function localizeCropName(crop: any, language: string): any {
if (!crop) return crop;
return { ...crop, name: dictFor(CROP_NAMES, language, crop.name) || crop.name };
}
export function localizeRegionList(regions: any[], language: string): string[] {
const zone = {
te: [["(South India)", "(దక్షిణ భారతదేశం)"], ["(North India)", "(ఉత్తర భారతదేశం)"], ["(Central India)", "(మధ్య భారతదేశం)"], ["(Eastern India)", "(తూర్పు భారతదేశం)"], ["(Western India)", "(పశ్చిమ భారతదేశం)"], ["(Pan India)", "(భారతదేశం అంతటా)"]],
hi: [["(South India)", "(दक्षिण भारत)"], ["(North India)", "(उत्तर भारत)"], ["(Central India)", "(मध्य भारत)"], ["(Eastern India)", "(पूर्वी भारत)"], ["(Western India)", "(पश्चिमी भारत)"], ["(Pan India)", "(पूरे भारत में)"]],
ta: [["(South India)", "(தென் இந்தியா)"], ["(North India)", "(வட இந்தியா)"], ["(Central India)", "(மத்திய இந்தியா)"], ["(Eastern India)", "(கிழக்கு இந்தியா)"], ["(Western India)", "(மேற்கு இந்தியா)"], ["(Pan India)", "(இந்தியா முழுவதும்)"]],
}[(language as string)] || [];
return (regions || []).map((r) => zone.reduce((a, [e, l]) => a.split(e).join(l), String(r)));
}
export const REASON_TEMPLATES: Record<string, any> = {
en: {
regionExact: "The crop is listed for the farm's region.",
regionState: "The crop is listed for the farm's state, although the exact local area is not specified.",
regionLimited: "The crop has limited regional information for this farm location.",
regionNeutral: "Regional compatibility data is incomplete, so a neutral regional score was used.",
seasonMatch: "The crop matches the selected season.",
seasonNone: "No specific season was selected.",
seasonUnavailable: "Season information is unavailable for this crop.",
seasonMismatch: "The crop does not list the selected season as one of its primary seasons.",
tempInRange: "Current temperature is within the crop's preferred range.",
tempClose: "Current temperature is close to the crop's preferred range.",
tempSomewhatOutside: "Current temperature is somewhat outside the crop's preferred range.",
tempSubstantiallyOutside: "Current temperature is substantially outside the crop's preferred range.",
tempRangeIncomplete: "Temperature range information is incomplete for this crop.",
tempUnavailable: "Current temperature information was unavailable, so a neutral temperature score was used.",
rainProbability: (p: any) => `Today's rain probability is ${p}%.`,
rainUnavailable: "Rain probability information was unavailable, so a neutral weather-support score was used.",
waterAvailable: "Water availability is adequate for crop management.",
waterLimitedHigh: "Limited water availability is a significant constraint for this high-water-demand crop.",
waterLimitedModerate: "Limited water availability requires careful irrigation planning for this crop.",
waterLimitedLow: "Lower water requirements make this crop more compatible with limited water availability.",
waterLimitedUnknown: "Limited water availability should be considered when planning this crop.",
waterRainfed: "Rainfed conditions were considered in the crop suitability calculation.",
waterUnavailableHigh: "Completely unavailable water is a major limitation for this high-water-demand crop.",
waterUnavailableModerate: "Completely unavailable water is a major limitation for this moderate-water-demand crop.",
waterUnavailableLow: "This crop has lower water requirements, but completely unavailable water remains a serious limitation.",
waterUnavailableUnknown: "Water availability is a major planning constraint for this crop.",
waterMatches: "Water availability matches the crop requirement.",
soilMatch: "The available farm soil information matches the crop's suitable soil types.",
soilMismatch: "The available farm soil information does not directly match the crop's listed suitable soils.",
soilNeutral: "Farm soil type was not specified, so a neutral soil score was used.",
irrigationCompatible: "The farm irrigation method is compatible with the crop's irrigation information.",
irrigationDiffers: "The crop can be considered, but its listed irrigation approach differs from the farm's irrigation information.",
categoryMatch: "The crop matches the selected crop category.",
categoryMismatch: "The crop does not match the selected crop category.",
npkSupplied: "Soil NPK information was supplied for farm planning.",
},
te: {
regionExact: "ఈ పంట పొలం ప్రాంతానికి జాబితాలో ఉంది.",
regionState: "ఈ పంట పొలం రాష్ట్రానికి జాబితాలో ఉంది, అయితే ఖచ్చితమైన స్థానిక ప్రాంతం పేర్కొనబడలేదు.",
regionLimited: "ఈ పొలం స్థానం కోసం ఈ పంటపై పరిమిత ప్రాంతీయ సమాచారం ఉంది.",
regionNeutral: "ప్రాంతీయ అనుకూలత సమాచారం అసంపూర్ణంగా ఉంది, కాబట్టి తటస్థ ప్రాంతీయ స్కోరు వాడారు.",
seasonMatch: "ఈ పంట ఎంచుకున్న కాలానికి సరిపోతుంది.",
seasonNone: "నిర్దిష్ట కాలం ఎంచుకోబడలేదు.",
seasonUnavailable: "ఈ పంట కోసం కాల సమాచారం అందుబాటులో లేదు.",
seasonMismatch: "ఈ పంట తన ప్రధాన కాలాలలో ఎంచుకున్న కాలాన్ని జాబితా చేయలేదు.",
tempInRange: "ప్రస్తుత ఉష్ణోగ్రత పంటకు ఇష్టమైన పరిధిలో ఉంది.",
tempClose: "ప్రస్తుత ఉష్ణోగ్రత పంటకు ఇష్టమైన పరిధికి దగ్గరగా ఉంది.",
tempSomewhatOutside: "ప్రస్తుత ఉష్ణోగ్రత పంటకు ఇష్టమైన పరిధికి కొంచెం బయట ఉంది.",
tempSubstantiallyOutside: "ప్రస్తుత ఉష్ణోగ్రత పంటకు ఇష్టమైన పరిధికి చాలా బయట ఉంది.",
tempRangeIncomplete: "ఈ పంట కోసం ఉష్ణోగ్రత పరిధి సమాచారం అసంపూర్ణంగా ఉంది.",
tempUnavailable: "ప్రస్తుత ఉష్ణోగ్రత సమాచారం అందుబాటులో లేదు, కాబట్టి తటస్థ ఉష్ణోగ్రత స్కోరు వాడారు.",
rainProbability: (p: any) => `ఈ రోజు వర్షం వచ్చే అవకాశం ${p}%.`,
rainUnavailable: "వర్షం అవకాశ సమాచారం అందుబాటులో లేదు, కాబట్టి తటస్థ వాతావరణ స్కోరు వాడారు.",
waterAvailable: "నీటి లభ్యత పంట నిర్వహణకు సరిపోతుంది.",
waterLimitedHigh: "పరిమిత నీటి లభ్యత ఈ ఎక్కువ నీరు కోరే పంటకు పెద్ద పరిమితి.",
waterLimitedModerate: "పరిమిత నీటి లభ్యత వల్ల ఈ పంటకు జాగ్రత్తగా నీటిపారుదల ప్రణాళిక అవసరం.",
waterLimitedLow: "తక్కువ నీటి అవసరం వల్ల ఈ పంట పరిమిత నీటి లభ్యతతో ఎక్కువ అనుకూలంగా ఉంటుంది.",
waterLimitedUnknown: "ఈ పంటను ప్రణాళిక చేసేటప్పుడు పరిమిత నీటి లభ్యతను పరిగణించాలి.",
waterRainfed: "పంట అనుకూలత లెక్కలో వానపై ఆధారపడే పరిస్థితిని పరిగణించారు.",
waterUnavailableHigh: "నీరు పూర్తిగా లేకపోవడం ఈ ఎక్కువ నీరు కోరే పంటకు ప్రధాన పరిమితి.",
waterUnavailableModerate: "నీరు పూర్తిగా లేకపోవడం ఈ మితమైన నీరు కోరే పంటకు ప్రధాన పరిమితి.",
waterUnavailableLow: "ఈ పంటకు నీటి అవసరం తక్కువే, అయితే నీరు పూర్తిగా లేకపోవడం తీవ్రమైన పరిమితి.",
waterUnavailableUnknown: "నీటి లభ్యత ఈ పంటకు ప్రణాళికలో ప్రధాన పరిమితి.",
waterMatches: "నీటి లభ్యత పంట అవసరానికి సరిపోతుంది.",
soilMatch: "అందుబాటులో ఉన్న పొలం నేల సమాచారం పంటకు సరిపోయే నేలలతో సరిపోతుంది.",
soilMismatch: "అందుబాటులో ఉన్న పొలం నేల సమాచారం పంటకు జాబితాలో ఉన్న నేలలతో నేరుగా సరిపోలలేదు.",
soilNeutral: "పొలం నేల రకం పేర్కొనబడలేదు, కాబట్టి తటస్థ నేల స్కోరు వాడారు.",
irrigationCompatible: "పొలం నీటిపారుదల విధానం పంట నీటిపారుదల సమాచారంతో అనుకూలంగా ఉంది.",
irrigationDiffers: "ఈ పంటను పరిగణించవచ్చు, అయితే దాని నీటిపారుదల విధానం పొలం నీటిపారుదల సమాచారంతో భిన్నంగా ఉంది.",
categoryMatch: "ఈ పంట ఎంచుకున్న పంట వర్గానికి సరిపోతుంది.",
categoryMismatch: "ఈ పంట ఎంచుకున్న పంట వర్గానికి సరిపోలలేదు.",
npkSupplied: "పొలం ప్రణాళిక కోసం నేల NPK సమాచారం అందించబడింది.",
},
hi: {
regionExact: "यह फसल खेत के क्षेत्र के लिए सूचीबद्ध है।",
regionState: "यह फसल खेत के राज्य के लिए सूचीबद्ध है, हालाँकि सटीक स्थानीय क्षेत्र निर्दिष्ट नहीं है।",
regionLimited: "इस खेत स्थान के लिए इस फसल की क्षेत्रीय जानकारी सीमित है।",
regionNeutral: "क्षेत्रीय अनुकूलता डेटा अधूरा है, इसलिए तटस्थ क्षेत्रीय स्कोर इस्तेमाल किया गया।",
seasonMatch: "यह फसल चुने गए मौसम से मेल खाती है।",
seasonNone: "कोई विशिष्ट मौसम नहीं चुना गया।",
seasonUnavailable: "इस फसल के लिए मौसम की जानकारी उपलब्ध नहीं है।",
seasonMismatch: "यह फसल चुने गए मौसम को अपने मुख्य मौसमों में सूचीबद्ध नहीं करती।",
tempInRange: "वर्तमान तापमान फसल की पसंदीदा सीमा के भीतर है।",
tempClose: "वर्तमान तापमान फसल की पसंदीदा सीमा के करीब है।",
tempSomewhatOutside: "वर्तमान तापमान फसल की पसंदीदा सीमा से कुछ बाहर है।",
tempSubstantiallyOutside: "वर्तमान तापमान फसल की पसंदीदा सीमा से काफी बाहर है।",
tempRangeIncomplete: "इस फसल के लिए तापमान सीमा की जानकारी अधूरी है।",
tempUnavailable: "वर्तमान तापमान की जानकारी उपलब्ध नहीं थी, इसलिए तटस्थ तापमान स्कोर इस्तेमाल किया गया।",
rainProbability: (p: any) => `आज बारिश की संभावना ${p}%.`,
rainUnavailable: "बारिश संभावना की जानकारी उपलब्ध नहीं थी, इसलिए तटस्थ मौसम स्कोर इस्तेमाल किया गया।",
waterAvailable: "जल उपलब्धता फसल प्रबंधन के लिए पर्याप्त है।",
waterLimitedHigh: "सीमित जल उपलब्धता इस उच्च-जल-आवश्यकता वाली फसल के लिए बड़ी बाधा है।",
waterLimitedModerate: "सीमित जल उपलब्धता के कारण इस फसल के लिए सावधानीपूर्ण सिंचाई योजना ज़रूरी है।",
waterLimitedLow: "कम जल आवश्यकता के कारण यह फसल सीमित जल उपलब्धता के साथ अधिक अनुकूल है।",
waterLimitedUnknown: "इस फसल की योजना बनाते समय सीमित जल उपलब्धता पर विचार करना चाहिए।",
waterRainfed: "फसल उपयुक्तता गणना में वर्षा-आधारित स्थितियों पर विचार किया गया।",
waterUnavailableHigh: "पूरी तरह अनुपलब्ध जल इस उच्च-जल-आवश्यकता वाली फसल के लिए बड़ी सीमा है।",
waterUnavailableModerate: "पूरी तरह अनुपलब्ध जल इस मध्यम-जल-आवश्यकता वाली फसल के लिए बड़ी सीमा है।",
waterUnavailableLow: "इस फसल की जल आवश्यकता कम है, फिर भी पूरी तरह अनुपलब्ध जल एक गंभीर सीमा है।",
waterUnavailableUnknown: "जल उपलब्धता इस फसल के लिए योजना बनाने में बड़ी बाधा है।",
waterMatches: "जल उपलब्धता फसल की आवश्यकता से मेल खाती है।",
soilMatch: "उपलब्ध खेत मिट्टी जानकारी फसल के लिए उपयुक्त मिट्टी प्रकारों से मेल खाती है।",
soilMismatch: "उपलब्ध खेत मिट्टी जानकारी फसल की सूचीबद्ध उपयुक्त मिट्टियों से सीधे मेल नहीं खाती।",
soilNeutral: "खेत मिट्टी प्रकार निर्दिष्ट नहीं था, इसलिए तटस्थ मिट्टी स्कोर इस्तेमाल किया गया।",
irrigationCompatible: "खेत की सिंचाई विधि फसल की सिंचाई जानकारी के अनुकूल है।",
irrigationDiffers: "फसल पर विचार किया जा सकता है, लेकिन इसकी सूचीबद्ध सिंचाई पद्धति खेत की सिंचाई जानकारी से भिन्न है।",
categoryMatch: "यह फसल चुनी गई फसल श्रेणी से मेल खाती है।",
categoryMismatch: "यह फसल चुनी गई फसल श्रेणी से मेल नहीं खाती।",
npkSupplied: "खेत योजना के लिए मिट्टी NPK जानकारी दी गई थी।",
},
ta: {
regionExact: "இந்தப் பயிர் பண்ணையின் பகுதிக்காகப் பட்டியலிடப்பட்டுள்ளது.",
regionState: "இந்தப் பயிர் பண்ணையின் மாநிலத்திற்காகப் பட்டியலிடப்பட்டுள்ளது, ஆனால் சரியான உள்ளூர் பகுதி குறிப்பிடப்படவில்லை.",
regionLimited: "இந்தப் பண்ணை இடத்திற்கு இந்தப் பயிரின் பிராந்தியத் தகவல் குறைவாக உள்ளது.",
regionNeutral: "பிராந்தியப் பொருத்தத் தகவல் முழுமையாக இல்லை, எனவே நடுநிலைப் பிராந்திய மதிப்பெண் பயன்படுத்தப்பட்டது.",
seasonMatch: "இந்தப் பயிர் தேர்ந்த பருவத்துடன் பொருந்துகிறது.",
seasonNone: "குறிப்பிட்ட பருவம் எதுவும் தேர்ந்தெடுக்கப்படவில்லை.",
seasonUnavailable: "இந்தப் பயிருக்கான பருவத் தகவல் கிடைக்கவில்லை.",
seasonMismatch: "இந்தப் பயிர் தேர்ந்த பருவத்தை அதன் முதன்மைப் பருவங்களில் பட்டியலிடவில்லை.",
tempInRange: "தற்போதைய வெப்பநிலை பயிருக்கு விருப்பமான வரம்பில் உள்ளது.",
tempClose: "தற்போதைய வெப்பநிலை பயிருக்கு விருப்பமான வரம்புக்கு அருகில் உள்ளது.",
tempSomewhatOutside: "தற்போதைய வெப்பநிலை பயிருக்கு விருப்பமான வரம்புக்கு சற்று வெளியே உள்ளது.",
tempSubstantiallyOutside: "தற்போதைய வெப்பநிலை பயிருக்கு விருப்பமான வரம்புக்கு மிகவும் வெளியே உள்ளது.",
tempRangeIncomplete: "இந்தப் பயிருக்கான வெப்பநிலை வரம்புத் தகவல் முழுமையாக இல்லை.",
tempUnavailable: "தற்போதைய வெப்பநிலைத் தகவல் கிடைக்கவில்லை, எனவே நடுநிலை வெப்பநிலை மதிப்பெண் பயன்படுத்தப்பட்டது.",
rainProbability: (p: any) => `இன்று மழைக்கான வாய்ப்பு ${p}%.`,
rainUnavailable: "மழை வாய்ப்புத் தகவல் கிடைக்கவில்லை, எனவே நடுநிலை வானிலை ஆதரவு மதிப்பெண் பயன்படுத்தப்பட்டது.",
waterAvailable: "நீர் கிடைப்பது பயிர் மேலாண்மைக்குப் போதுமானதாக உள்ளது.",
waterLimitedHigh: "வரையறுக்கப்பட்ட நீர் கிடைப்பது இந்த அதிக நீர் தேவையுள்ள பயிருக்கு குறிப்பிடத்தக்க தடையாகும்.",
waterLimitedModerate: "வரையறுக்கப்பட்ட நீர் கிடைப்பது இந்தப் பயிருக்கு கவனமான பாசனத் திட்டத்தைத் தேவைப்படுத்துகிறது.",
waterLimitedLow: "குறைந்த நீர் தேவை இந்தப் பயிரை வரையறுக்கப்பட்ட நீர் கிடைப்புடன் மேலும் பொருத்தமானதாக்குகிறது.",
waterLimitedUnknown: "இந்தப் பயிரைத் திட்டமிடும்போது வரையறுக்கப்பட்ட நீர் கிடைப்பதைக் கருத்தில் கொள்ள வேண்டும்.",
waterRainfed: "பயிர் பொருத்தக் கணக்கீட்டில் மானாவாரிப் பாசன நிலை கருத்தில் கொள்ளப்பட்டது.",
waterUnavailableHigh: "நீர் முற்றிலும் கிடைக்காதது இந்த அதிக நீர் தேவையுள்ள பயிருக்கு முக்கியக் கட்டுப்பாடு.",
waterUnavailableModerate: "நீர் முற்றிலும் கிடைக்காதது இந்த மிதமான நீர் தேவையுள்ள பயிருக்கு முக்கியக் கட்டுப்பாடு.",
waterUnavailableLow: "இந்தப் பயிருக்கு நீர் தேவை குறைவு, ஆனால் நீர் முற்றிலும் கிடைக்காதது தீவிரக் கட்டுப்பாடாகவே உள்ளது.",
waterUnavailableUnknown: "நீர் கிடைப்பது இந்தப் பயிருக்கான திட்டமிடலில் முக்கியக் கட்டுப்பாடாகும்.",
waterMatches: "நீர் கிடைப்பது பயிரின் தேவையுடன் பொருந்துகிறது.",
soilMatch: "கிடைத்துள்ள பண்ணை மண் தகவல் பயிருக்குப் பொருத்தமான மண் வகைகளுடன் பொருந்துகிறது.",
soilMismatch: "கிடைத்துள்ள பண்ணை மண் தகவல் பயிருக்குப் பட்டியலிடப்பட்ட பொருத்தமான மண்ணுடன் நேரடியாகப் பொருந்தவில்லை.",
soilNeutral: "பண்ணை மண் வகை குறிப்பிடப்படவில்லை, எனவே நடுநிலை மண் மதிப்பெண் பயன்படுத்தப்பட்டது.",
irrigationCompatible: "பண்ணைப் பாசன முறை பயிரின் பாசனத் தகவலுடன் பொருத்தமாக உள்ளது.",
irrigationDiffers: "பயிரைக் கருத்தில் கொள்ளலாம், ஆனால் அதன் பட்டியலிடப்பட்ட பாசன அணுகுமுறை பண்ணைப் பாசனத் தகவலிலிருந்து வேறுபடுகிறது.",
categoryMatch: "இந்தப் பயிர் தேர்ந்த பயிர் வகையுடன் பொருந்துகிறது.",
categoryMismatch: "இந்தப் பயிர் தேர்ந்த பயிர் வகையுடன் பொருந்தவில்லை.",
npkSupplied: "பண்ணைத் திட்டமிடலுக்கு மண் NPK தகவல் வழங்கப்பட்டது.",
},
};
export const REASON_KEYS: Record<string, any> = {
"The crop is listed for the farm's region.": "regionExact",
"The crop is listed for the farm's state, although the exact local area is not specified.": "regionState",
"The crop has limited regional information for this farm location.": "regionLimited",
"Regional compatibility data is incomplete, so a neutral regional score was used.": "regionNeutral",
"The crop matches the selected season.": "seasonMatch",
"No specific season was selected.": "seasonNone",
"Season information is unavailable for this crop.": "seasonUnavailable",
"The crop does not list the selected season as one of its primary seasons.": "seasonMismatch",
"Current temperature is within the crop's preferred range.": "tempInRange",
"Current temperature is close to the crop's preferred range.": "tempClose",
"Current temperature is somewhat outside the crop's preferred range.": "tempSomewhatOutside",
"Current temperature is substantially outside the crop's preferred range.": "tempSubstantiallyOutside",
"Temperature range information is incomplete for this crop.": "tempRangeIncomplete",
"Current temperature information was unavailable, so a neutral temperature score was used.": "tempUnavailable",
"Rain probability information was unavailable, so a neutral weather-support score was used.": "rainUnavailable",
"Water availability is adequate for crop management.": "waterAvailable",
"Limited water availability is a significant constraint for this high-water-demand crop.": "waterLimitedHigh",
"Limited water availability requires careful irrigation planning for this crop.": "waterLimitedModerate",
"Lower water requirements make this crop more compatible with limited water availability.": "waterLimitedLow",
"Limited water availability should be considered when planning this crop.": "waterLimitedUnknown",
"Rainfed conditions were considered in the crop suitability calculation.": "waterRainfed",
"Completely unavailable water is a major limitation for this high-water-demand crop.": "waterUnavailableHigh",
"Completely unavailable water is a major limitation for this moderate-water-demand crop.": "waterUnavailableModerate",
"This crop has lower water requirements, but completely unavailable water remains a serious limitation.": "waterUnavailableLow",
"Water availability is a major planning constraint for this crop.": "waterUnavailableUnknown",
"Water availability matches the crop requirement.": "waterMatches",
"The available farm soil information matches the crop's suitable soil types.": "soilMatch",
"The available farm soil information does not directly match the crop's listed suitable soils.": "soilMismatch",
"Farm soil type was not specified, so a neutral soil score was used.": "soilNeutral",
"The farm irrigation method is compatible with the crop's irrigation information.": "irrigationCompatible",
"The crop can be considered, but its listed irrigation approach differs from the farm's irrigation information.": "irrigationDiffers",
"The crop matches the selected crop category.": "categoryMatch",
"The crop does not match the selected crop category.": "categoryMismatch",
"Soil NPK information was supplied for farm planning.": "npkSupplied",
};
const __bundleForLang = (language: any) =>
  getGeneratedLocale(String(language || "en").trim().toLowerCase().split("-")[0]);
const __rawLang = (language: any) =>
  String(language || "en").trim().toLowerCase().split("-")[0];
export const __generatedReasonsEarly = (language: any): any => {
  const bundle = __bundleForLang(language);
  const gen = bundle && (bundle as any).cropAiReasons;
  return gen && typeof gen === "object"
    ? gen
    : (REASON_TEMPLATES as Record<string, any>)[__rawLang(language)] ||
      REASON_TEMPLATES.en;
};
export const __generatedWaterImpactsEarly = (language: any): any => {
  const bundle = __bundleForLang(language);
  const gen = bundle && (bundle as any).cropAiWaterImpacts;
  return gen && typeof gen === "object"
    ? gen
    : WATER_IMPACT_TEMPLATES[__rawLang(language)] ||
      WATER_IMPACT_TEMPLATES.en;
};
export const __generatedNextStepsEarly = (language: any): any => {
  const bundle = __bundleForLang(language);
  const gen = bundle && (bundle as any).cropAiNextSteps;
  if (Array.isArray(gen) && gen.length === NEXT_STEPS.en.length) return gen;
  return NEXT_STEPS[__rawLang(language)] || NEXT_STEPS.en;
};
export function localizeReasonSentence(sentence: any, language: string): any {
if (language === "en" || !sentence) return sentence;
const tpl = __generatedReasonsEarly(language);
const rain = String(sentence).match(/^Today's rain probability is (-?\d+(?:\.\d+)?)%\.$/);
if (rain && tpl && tpl.rainProbability) {
  return typeof tpl.rainProbability === "function"
    ? tpl.rainProbability(rain[1])
    : String(tpl.rainProbability).replace(/\{0\}/g, rain[1]);
}
const key = REASON_KEYS[sentence];
const value = key && tpl ? tpl[key] : undefined;
return typeof value === "string" ? value : sentence;
}
export function localizeReasons(reasons: any, language: string): any[] {
return (reasons || []).map((r: any) => localizeReasonSentence(r, language));
}
export const WATER_IMPACT_TEMPLATES: Record<string, any> = {
en: { criticalHigh: "Critical water constraint", majorModerate: "Major water constraint", lowUnavailable: "Lower-water crop, but irrigation is unavailable", majorUnknown: "Major water constraint", highLimited: "High water demand under limited supply", moderateLimited: "Moderate water demand under limited supply", lowLimited: "Lower water demand under limited supply", rainfed: "Rainfed condition considered", available: "Water supply is adequate", unspecified: "Water condition not fully specified" },
te: { criticalHigh: "తీవ్రమైన నీటి పరిమితి", majorModerate: "ప్రధాన నీటి పరిమితి", lowUnavailable: "తక్కువ నీరు అవసరమయ్యే పంట, అయితే నీటిపారుదల అందుబాటులో లేదు", majorUnknown: "ప్రధాన నీటి పరిమితి", highLimited: "పరిమిత సరఫరాలో ఎక్కువ నీటి అవసరం", moderateLimited: "పరిమిత సరఫరాలో మితమైన నీటి అవసరం", lowLimited: "పరిమిత సరఫరాలో తక్కువ నీటి అవసరం", rainfed: "వానపై ఆధారపడే పరిస్థితి పరిగణించబడింది", available: "నీటి సరఫరా సరిపోతుంది", unspecified: "నీటి పరిస్థితి పూర్తిగా పేర్కొనబడలేదు" },
hi: { criticalHigh: "गंभीर जल बाधा", majorModerate: "प्रमुख जल बाधा", lowUnavailable: "कम-जल फसल, लेकिन सिंचाई उपलब्ध नहीं", majorUnknown: "प्रमुख जल बाधा", highLimited: "सीमित आपूर्ति में उच्च जल माँग", moderateLimited: "सीमित आपूर्ति में मध्यम जल माँग", lowLimited: "सीमित आपूर्ति में कम जल माँग", rainfed: "वर्षा-आधारित स्थिति पर विचार किया गया", available: "जल आपूर्ति पर्याप्त है", unspecified: "जल स्थिति पूरी तरह निर्दिष्ट नहीं" },
ta: { criticalHigh: "தீவிர நீர் கட்டுப்பாடு", majorModerate: "முக்கிய நீர் கட்டுப்பாடு", lowUnavailable: "குறைந்த நீர் தேவையுள்ள பயிர், ஆனால் பாசனம் கிடைக்கவில்லை", majorUnknown: "முக்கிய நீர் கட்டுப்பாடு", highLimited: "வரையறுக்கப்பட்ட விநியோகத்தில் அதிக நீர் தேவை", moderateLimited: "வரையறுக்கப்பட்ட விநியோகத்தில் மிதமான நீர் தேவை", lowLimited: "வரையறுக்கப்பட்ட விநியோகத்தில் குறைந்த நீர் தேவை", rainfed: "மானாவாரிப் பாசன நிலை கருத்தில் கொள்ளப்பட்டது", available: "நீர் விநியோகம் போதுமானது", unspecified: "நீர் நிலை முழுமையாகக் குறிப்பிடப்படவில்லை" },
};
export const WATER_IMPACT_KEYS: Record<string, any> = {
"Critical water constraint": "criticalHigh",
"Major water constraint": "majorUnknown",
"Lower-water crop, but irrigation is unavailable": "lowUnavailable",
"High water demand under limited supply": "highLimited",
"Moderate water demand under limited supply": "moderateLimited",
"Lower water demand under limited supply": "lowLimited",
"Rainfed condition considered": "rainfed",
"Water supply is adequate": "available",
"Water condition not fully specified": "unspecified",
};
export function localizeWaterImpact(text: any, language: string): any {
if (language === "en" || !text) return text;
const key = WATER_IMPACT_KEYS[text];
const templates = __generatedWaterImpactsEarly(language);
const value = key ? templates && templates[key] : undefined;
return value || text;
}
export const NEXT_STEPS: Record<string, any> = {
en: [
"Check soil condition and soil test results before planting.",
"Use the local weather forecast when planning irrigation and field operations.",
"Follow locally recommended crop management practices.",
"Water is unavailable: do not select a high-water-demand crop without a reliable irrigation or rainfall plan.",
"If water remains unavailable, verify that the crop can be established under the expected rainfall and local agronomic conditions.",
],
te: [
"నాటే ముందు నేల స్థితి మరియు నేల పరీక్ష ఫలితాలను పరిశీలించండి.",
"నీటిపారుదల మరియు పొలం పనులను ప్రణాళిక చేసేటప్పుడు స్థానిక వాతావరణ సూచనను ఉపయోగించండి.",
"స్థానికంగా సిఫార్సు చేసిన పంట నిర్వహణ పద్ధతులను పాటించండి.",
"నీరు అందుబాటులో లేదు: నమ్మదగిన నీటిపారుదల లేదా వర్షపాత ప్రణాళిక లేకుండా ఎక్కువ నీరు కోరే పంటను ఎంచుకోవద్దు.",
"నీరు అందుబాటులో లేకుంటే, అంచనా వర్షపాతం మరియు స్థానిక వ్యవసాయ పరిస్థితుల్లో పంట స్థిరపడుతుందని నిర్ధారించండి.",
],
hi: [
"बुवाई से पहले मिट्टी की स्थिति और मिट्टी परीक्षण परिणाम जांचें।",
"सिंचाई और खेत कार्यों की योजना बनाते समय स्थानीय मौसम पूर्वानुमान का उपयोग करें।",
"स्थानीय रूप से अनुशंसित फसल प्रबंधन प्रथाओं का पालन करें।",
"पानी उपलब्ध नहीं है: विश्वसनीय सिंचाई या वर्षा योजना के बिना उच्च-जल-आवश्यकता वाली फसल न चुनें।",
"यदि पानी उपलब्ध न रहे, तो सुनिश्चित करें कि फसल अपेक्षित वर्षा और स्थानीय कृषि स्थितियों में स्थापित हो सके।",
],
ta: [
"விதைப்பதற்கு முன் மண் நிலை மற்றும் மண் சோதனை முடிவுகளைச் சரிபார்க்கவும்.",
"பாசனம் மற்றும் வயல் பணிகளைத் திட்டமிடும்போது உள்ளூர் வானிலை முன்னறிவிப்பைப் பயன்படுத்தவும்.",
"உள்ளூரில் பரிந்துரைக்கப்படும் பயிர் மேலாண்மை நடைமுறைகளைப் பின்பற்றவும்.",
"நீர் கிடைக்கவில்லை: நம்பகமான பாசனம் அல்லது மழைத் திட்டம் இல்லாமல் அதிக நீர் தேவையுள்ள பயிரைத் தேர்ந்தெடுக்க வேண்டாம்.",
"நீர் தொடர்ந்து கிடைக்காவிட்டால், எதிர்பார்க்கப்படும் மழை மற்றும் உள்ளூர் வேளாண் நிலைமைகளில் பயிர் நிலைபெறுமா என்பதைச் சரிபார்க்கவும்.",
],
};
export function localizeNextSteps(steps: any, language: string): any {
if (language === "en" || !Array.isArray(steps)) return steps;
const localized = __generatedNextStepsEarly(language);
return steps.map((s: any) => {
const i = NEXT_STEPS.en.indexOf(String(s));
return i >= 0 ? localized[i] || s : s;
});
}
export function localizeDurationText(text: any, language: string): any {
if (language === "en" || !text) return text;
const bundle = __bundleFor(language);
const genUnits = bundle && (bundle as any).cropAiDurationUnits;
const months = (genUnits && genUnits.months) || { te: "నెలలు", hi: "महीने", ta: "மாதங்கள்" }[language] || "months";
const years = (genUnits && genUnits.years) || { te: "సంవత్సరాలు", hi: "वर्ष", ta: "ஆண்டுகள்" }[language] || "years";
const days = (genUnits && genUnits.days) || { te: "రోజులు", hi: "दिन", ta: "நாட்கள்" }[language] || "days";
let out = String(text);
if (language === "te") {
out = out
.split("Several years for bearing; seasonal fruiting").join("ఫలించడానికి అనేక సంవత్సరాలు; కాలానుగుణంగా పండుతుంది")
.split("3-5 years for significant production").join("గణనీయమైన ఉత్పత్తికి 3-5 సంవత్సరాలు")
.split("6-12 months for early production").join("ప్రారంభ ఉత్పత్తికి 6-12 నెలలు")
.split("Perennial crop").join("శాశ్వత పంట");
}
if (language === "hi") {
out = out
.split("Several years for bearing; seasonal fruiting").join("फलने के लिए कई वर्ष; मौसमी फल")
.split("3-5 years for significant production").join("उल्लेखनीय उत्पादन के लिए 3-5 वर्ष")
.split("6-12 months for early production").join("प्रारंभिक उत्पादन के लिए 6-12 महीने")
.split("Perennial crop").join("बारहमासी फसल");
}
if (language === "ta") {
out = out
.split("Several years for bearing; seasonal fruiting").join("காய்ப்பதற்கு பல ஆண்டுகள்; பருவகாலப் பழங்கள்")
.split("3-5 years for significant production").join("குறிப்பிடத்தக்க உற்பத்திக்கு 3-5 ஆண்டுகள்")
.split("6-12 months for early production").join("ஆரம்ப உற்பத்திக்கு 6-12 மாதங்கள்")
.split("Perennial crop").join("பல்லாண்டுப் பயிர்");
}
return out.split("months").join(months).split("years").join(years).split("days").join(days);
}
export const ADVICE_TEMPLATES: Record<string, any> = {
en: {
overallTop: (cropName: any) => `Based on the available farm, season, weather, water availability and crop-database information, ${cropName} has the highest calculated suitability score among the evaluated crops.`,
overallNone: "No crops were available for the selected category.",
scoringModel: "Weighted crop suitability model with explicit water-stress handling.",
soilAdviceWithNpk: "NPK information was provided. Final crop selection should also consider soil type, crop history and local agricultural guidance.",
soilAdviceNoNpk: "Soil NPK values were not provided. Soil testing is recommended before making a final crop selection.",
weatherAvailable: "Current weather information was available and was considered in the suitability calculation.",
weatherUnavailable: "Weather information was unavailable. Check the local forecast before final planting decisions.",
importantNote: "This is an agricultural decision-support recommendation based on the AYVAM AI crop database and supplied farm information. It should be combined with local agricultural guidance before final planting decisions.",
suitableSoils: (s: any) => `Suitable soils: ${s}.`,
suitableSeasons: (s: any) => `Suitable seasons: ${s}.`,
soilInfoUnavailable: "Soil suitability information is not available.",
seasonInfoUnavailable: "Season information is not available.",
waterInfoUnavailable: "Water requirement information is not available.",
notSpecified: "Not specified",
followCropIrrigation: "Follow crop-specific irrigation requirements.",
currentTemp: (t: any) => `Current temperature: ${t}°C.`,
rainProbToday: (p: any) => `Rain probability today: ${p}%.`,
rainProbUnavailable: "Rain probability is not available.",
currentTempUnavailable: "Current weather temperature is not available.",
reasonFallback: "This crop matches the available crop database information.",
},
te: {
overallTop: (c: any) => `అందుబాటులో ఉన్న పొలం, కాలం, వాతావరణం, నీటి లభ్యత మరియు పంట-డేటాబేస్ సమాచారం ఆధారంగా, అంచనా వేసిన పంటలలో ${c} అత్యధిక అనుకూలత స్కోరును కలిగి ఉంది.`,
overallNone: "ఎంచుకున్న వర్గానికి పంటలు ఏవీ అందుబాటులో లేవు.",
scoringModel: "స్పష్టమైన నీటి-ఒత్తిడి నిర్వహణతో కూడిన భారీ పంట అనుకూలత నమూనా.",
soilAdviceWithNpk: "NPK సమాచారం అందించబడింది. తుది పంట ఎంపికలో నేల రకం, పంట చరిత్ర మరియు స్థానిక వ్యవసాయ మార్గదర్శకత్వాన్ని కూడా పరిగణించాలి.",
soilAdviceNoNpk: "నేల NPK విలువలు అందించబడలేదు. తుది పంట ఎంపికకు ముందు నేల పరీక్ష సిఫార్సు చేయబడింది.",
weatherAvailable: "ప్రస్తుత వాతావరణ సమాచారం అందుబాటులో ఉంది మరియు అనుకూలత లెక్కలో పరిగణించబడింది.",
weatherUnavailable: "వాతావరణ సమాచారం అందుబాటులో లేదు. తుది నాటే నిర్ణయాలకు ముందు స్థానిక సూచనను పరిశీలించండి.",
importantNote: "ఇది AYVAM AI పంట డేటాబేస్ మరియు అందించిన పొలం సమాచారం ఆధారిత వ్యవసాయ నిర్ణయ-మద్దతు సిఫార్సు. తుది నాటే నిర్ణయాలకు ముందు దీనిని స్థానిక వ్యవసాయ మార్గదర్శకత్వంతో కలపాలి.",
suitableSoils: (s: any) => `అనుకూలమైన నేలలు: ${s}.`,
suitableSeasons: (s: any) => `అనుకూలమైన కాలాలు: ${s}.`,
soilInfoUnavailable: "నేల అనుకూలత సమాచారం అందుబాటులో లేదు.",
seasonInfoUnavailable: "కాల సమాచారం అందుబాటులో లేదు.",
waterInfoUnavailable: "నీటి అవసర సమాచారం అందుబాటులో లేదు.",
notSpecified: "పేర్కొనబడలేదు",
followCropIrrigation: "పంటకు ప్రత్యేక నీటిపారుదల అవసరాలను పాటించండి.",
currentTemp: (t: any) => `ప్రస్తుత ఉష్ణోగ్రత: ${t}°C.`,
rainProbToday: (p: any) => `ఈ రోజు వర్షం వచ్చే అవకాశం: ${p}%.`,
rainProbUnavailable: "వర్షం అవకాశ సమాచారం అందుబాటులో లేదు.",
currentTempUnavailable: "ప్రస్తుత వాతావరణ ఉష్ణోగ్రత అందుబాటులో లేదు.",
reasonFallback: "ఈ పంట అందుబాటులో ఉన్న పంట డేటాబేస్ సమాచారంతో సరిపోతుంది.",
},
hi: {
overallTop: (c: any) => `उपलब्ध खेत, मौसम, मौसम-स्थिति, जल उपलब्धता और फसल-डेटाबेस जानकारी के आधार पर, मूल्यांकित फसलों में ${c} का उच्चतम उपयुक्तता स्कोर है।`,
overallNone: "चुनी गई श्रेणी के लिए कोई फसल उपलब्ध नहीं थी।",
scoringModel: "स्पष्ट जल-तनाव प्रबंधन के साथ भारित फसल उपयुक्तता मॉडल।",
soilAdviceWithNpk: "NPK जानकारी दी गई थी। अंतिम फसल चयन में मिट्टी प्रकार, फसल इतिहास और स्थानीय कृषि मार्गदर्शन पर भी विचार करना चाहिए।",
soilAdviceNoNpk: "मिट्टी NPK मान नहीं दिए गए थे। अंतिम फसल चयन से पहले मिट्टी परीक्षण की सलाह दी जाती है।",
weatherAvailable: "वर्तमान मौसम जानकारी उपलब्ध थी और उपयुक्तता गणना में इस पर विचार किया गया।",
weatherUnavailable: "मौसम जानकारी उपलब्ध नहीं थी। अंतिम बुवाई निर्णयों से पहले स्थानीय पूर्वानुमान जांचें।",
importantNote: "यह AYVAM AI फसल डेटाबेस और दी गई खेत जानकारी पर आधारित कृषि निर्णय-समर्थन सिफारिश है। अंतिम बुवाई निर्णयों से पहले इसे स्थानीय कृषि मार्गदर्शन के साथ जोड़ना चाहिए।",
suitableSoils: (s: any) => `उपयुक्त मिट्टियाँ: ${s}।`,
suitableSeasons: (s: any) => `उपयुक्त मौसम: ${s}।`,
soilInfoUnavailable: "मिट्टी उपयुक्तता जानकारी उपलब्ध नहीं है।",
seasonInfoUnavailable: "मौसम जानकारी उपलब्ध नहीं है।",
waterInfoUnavailable: "जल आवश्यकता जानकारी उपलब्ध नहीं है।",
notSpecified: "निर्दिष्ट नहीं",
followCropIrrigation: "फसल-विशिष्ट सिंचाई आवश्यकताओं का पालन करें।",
currentTemp: (t: any) => `वर्तमान तापमान: ${t}°C।`,
rainProbToday: (p: any) => `आज बारिश की संभावना: ${p}%।`,
rainProbUnavailable: "बारिश संभावना जानकारी उपलब्ध नहीं है।",
currentTempUnavailable: "वर्तमान मौसम तापमान उपलब्ध नहीं है।",
reasonFallback: "यह फसल उपलब्ध फसल डेटाबेस जानकारी से मेल खाती है।",
},
ta: {
overallTop: (c: any) => `கிடைத்துள்ள பண்ணை, பருவம், வானிலை, நீர் கிடைப்பு மற்றும் பயிர்-தரவுத்தளத் தகவலின் அடிப்படையில், மதிப்பிடப்பட்ட பயிர்களில் ${c} அதிக பொருத்த மதிப்பெண்ணைக் கொண்டுள்ளது.`,
overallNone: "தேர்ந்த வகைக்குப் பயிர்கள் எதுவும் கிடைக்கவில்லை.",
scoringModel: "தெளிவான நீர்-அழுத்த மேலாண்மையுடன் கூடிய எடையிடப்பட்ட பயிர் பொருத்த மாதிரி.",
soilAdviceWithNpk: "NPK தகவல் வழங்கப்பட்டது. இறுதிப் பயிர்த் தேர்வில் மண் வகை, பயிர் வரலாறு மற்றும் உள்ளூர் வேளாண் வழிகாட்டுதலையும் கருத்தில் கொள்ள வேண்டும்.",
soilAdviceNoNpk: "மண் NPK மதிப்புகள் வழங்கப்படவில்லை. இறுதிப் பயிர்த் தேர்வுக்கு முன் மண் சோதனை பரிந்துரைக்கப்படுகிறது.",
weatherAvailable: "தற்போதைய வானிலைத் தகவல் கிடைத்தது மற்றும் பொருத்தக் கணக்கீட்டில் கருத்தில் கொள்ளப்பட்டது.",
weatherUnavailable: "வானிலைத் தகவல் கிடைக்கவில்லை. இறுதிப் பயிரிடல் முடிவுகளுக்கு முன் உள்ளூர் முன்னறிவிப்பைச் சரிபார்க்கவும்.",
importantNote: "இது AYVAM AI பயிர் தரவுத்தளம் மற்றும் வழங்கப்பட்ட பண்ணைத் தகவலின் அடிப்படையிலான வேளாண் முடிவு-ஆதரவுப் பரிந்துரை. இறுதிப் பயிரிடல் முடிவுகளுக்கு முன் இதை உள்ளூர் வேளாண் வழிகாட்டுதலுடன் இணைக்க வேண்டும்.",
suitableSoils: (s: any) => `பொருத்தமான மண்கள்: ${s}.`,
suitableSeasons: (s: any) => `பொருத்தமான பருவங்கள்: ${s}.`,
soilInfoUnavailable: "மண் பொருத்தத் தகவல் கிடைக்கவில்லை.",
seasonInfoUnavailable: "பருவத் தகவல் கிடைக்கவில்லை.",
waterInfoUnavailable: "நீர் தேவைத் தகவல் கிடைக்கவில்லை.",
notSpecified: "குறிப்பிடப்படவில்லை",
followCropIrrigation: "பயிருக்கான குறிப்பிட்ட பாசனத் தேவைகளைப் பின்பற்றவும்.",
currentTemp: (t: any) => `தற்போதைய வெப்பநிலை: ${t}°C.`,
rainProbToday: (p: any) => `இன்று மழைக்கான வாய்ப்பு: ${p}%.`,
rainProbUnavailable: "மழை வாய்ப்புத் தகவல் கிடைக்கவில்லை.",
currentTempUnavailable: "தற்போதைய வானிலை வெப்பநிலை கிடைக்கவில்லை.",
reasonFallback: "இந்தப் பயிர் கிடைத்துள்ள பயிர் தரவுத்தளத் தகவலுடன் பொருந்துகிறது.",
},
};
export const IRRIGATION_FRAGMENTS: Record<string, any> = {
te: [
["Young plants require regular irrigation; mature trees need managed irrigation", "చిన్న మొక్కలకు క్రమం తప్పకుండా నీటిపారుదల అవసరం; పెద్ద చెట్లకు నిర్వహించిన నీటిపారుదల అవసరం"],
["drip irrigation is commonly used", "బిందు నీటిపారుదల సాధారణంగా వాడతారు"], ["drip irrigation is suitable", "బిందు నీటిపారుదల అనుకూలం"],
["supplemental irrigation during dry periods", "పొడి కాలాలలో అదనపు నీటిపారుదల"], ["supplemental irrigation", "అదనపు నీటిపారుదల"],
["Rainfed or supplemental irrigation", "వానపై ఆధారపడటం లేదా అదనపు నీటిపారుదల"],
["Avoid waterlogging; provide moisture during flowering and pod development", "నీరు నిలవకుండా చూసుకోండి; పూత మరియు కాయ అభివృద్ధి సమయంలో తేమ అందించండి"],
["during branching, flowering and pod development", "కొమ్మలు పెరుగుట, పూత మరియు కాయ అభివృద్ధి సమయంలో"],
["at crown root initiation, flowering and grain filling", "క్రౌన్ వేరు ప్రారంభం, పూత మరియు ధాన్యం నిండుట సమయంలో"],
["during flowering and seed development", "పూత మరియు విత్తన అభివృద్ధి సమయంలో"], ["during flowering and pod development", "పూత మరియు కాయ అభివృద్ధి సమయంలో"],
["during flowering and pod formation", "పూత మరియు కాయ ఏర్పడే సమయంలో"], ["during flowering and fruiting", "పూత మరియు పండు కాయే సమయంలో"],
["during flowering and grain filling", "పూత మరియు ధాన్యం నిండే సమయంలో"], ["during flowering", "పూత సమయంలో"], ["during establishment and flowering", "స్థిరపడే దశ మరియు పూత సమయంలో"],
["during tuber formation", "దుంప ఏర్పడే సమయంలో"], ["during dry periods", "పొడి కాలాలలో"], ["based on soil moisture and rainfall", "నేల తేమ మరియు వర్షపాతం ఆధారంగా"],
["depending on rainfall", "వర్షపాతాన్ని బట్టి"], ["maintain adequate soil moisture", "తగినంత నేల తేమ నిలుపుకోండి"], ["maintain uniform soil moisture", "ఏకరీతి నేల తేమ నిలుపుకోండి"],
["maintain consistent moisture during tuber formation", "దుంప ఏర్పడే సమయంలో స్థిరమైన తేమ నిలుపుకోండి"], ["provide moisture", "తేమ అందించండి"],
["avoid waterlogging", "నీరు నిలవకుండా చూసుకోండి"], ["avoid excessive moisture", "ఎక్కువ తేమను నివారించండి"],
["with excellent drainage", "అద్భుతమైన నీటి పారుదలతో"], ["with good drainage", "మంచి నీటి పారుదలతో"],
["reduce irrigation near maturity", "పక్వ దశకు దగ్గరలో నీటిపారుదల తగ్గించండి"], ["reduce water near maturity", "పక్వ దశకు దగ్గరలో నీరు తగ్గించండి"],
["Light and frequent irrigation", "తేలికపాటి మరియు తరచు నీటిపారుదల"], ["Light irrigation at regular intervals", "క్రమం తప్పకుండా తేలికపాటి నీటిపారుదల"], ["Regular light irrigation", "క్రమం తప్పకుండా తేలికపాటి నీటిపారుదల"],
["Limited irrigation", "పరిమిత నీటిపారుదల"], ["Moderate irrigation", "మితమైన నీటిపారుదల"], ["Frequent irrigation", "తరచు నీటిపారుదల"],
["Controlled irrigation", "నియంత్రిత నీటిపారుదల"], ["Critical irrigation", "కీలక నీటిపారుదల"], ["Regular irrigation", "క్రమం తప్పకుండా నీటిపారుదల"],
["Generally rainfed", "సాధారణంగా వానపై ఆధారపడుతుంది"], ["Mostly rainfed", "చాలావరకు వానపై ఆధారపడుతుంది"], ["Usually rainfed", "సాధారణంగా వానపై ఆధారపడుతుంది"],
["regular irrigation", "క్రమం తప్పకుండా నీటిపారుదల"], ["rainfed", "వానపై ఆధారపడుతుంది"], ["Irrigation", "నీటిపారుదల"], ["irrigation", "నీటిపారుదల"],
["drought tolerant", "కరువును తట్టుకుంటుంది"], ["especially", "ప్రత్యేకంగా"], ["near maturity", "పక్వ దశకు దగ్గరలో"],
],
hi: [
["Young plants require regular irrigation; mature trees need managed irrigation", "छोटे पौधों को नियमित सिंचाई चाहिए; परिपक्व पेड़ों को प्रबंधित सिंचाई चाहिए"],
["drip irrigation is commonly used", "ड्रिप सिंचाई सामान्यतः उपयोग होती है"], ["drip irrigation is suitable", "ड्रिप सिंचाई उपयुक्त है"],
["supplemental irrigation during dry periods", "सूखे दौर में पूरक सिंचाई"], ["supplemental irrigation", "पूरक सिंचाई"],
["Rainfed or supplemental irrigation", "वर्षा-आधारित या पूरक सिंचाई"],
["Avoid waterlogging; provide moisture during flowering and pod development", "जलभराव से बचें; फूल और फली विकास के दौरान नमी दें"],
["during branching, flowering and pod development", "शाखाएँ, फूल और फली विकास के दौरान"],
["at crown root initiation, flowering and grain filling", "क्राउन जड़ वृद्धि, फूल और दाना भरने के समय"],
["during flowering and seed development", "फूल और बीज विकास के दौरान"], ["during flowering and pod development", "फूल और फली विकास के दौरान"],
["during flowering and pod formation", "फूल और फली बनने के दौरान"], ["during flowering and fruiting", "फूल और फल लगने के दौरान"],
["during flowering and grain filling", "फूल और दाना भरने के दौरान"], ["during flowering", "फूल आने के दौरान"], ["during establishment and flowering", "स्थापना और फूल के दौरान"],
["during tuber formation", "कंद बनने के दौरान"], ["during dry periods", "सूखे दौर में"], ["based on soil moisture and rainfall", "मिट्टी की नमी और वर्षा के आधार पर"],
["depending on rainfall", "वर्षा के अनुसार"], ["maintain adequate soil moisture", "पर्याप्त मिट्टी नमी बनाए रखें"], ["maintain uniform soil moisture", "समान मिट्टी नमी बनाए रखें"],
["maintain consistent moisture during tuber formation", "कंद बनने के दौरान लगातार नमी बनाए रखें"], ["provide moisture", "नमी दें"],
["avoid waterlogging", "जलभराव से बचें"], ["avoid excessive moisture", "अत्यधिक नमी से बचें"],
["with excellent drainage", "उत्कृष्ट जल निकासी के साथ"], ["with good drainage", "अच्छी जल निकासी के साथ"],
["reduce irrigation near maturity", "परिपक्वता के पास सिंचाई कम करें"], ["reduce water near maturity", "परिपक्वता के पास पानी कम करें"],
["Light and frequent irrigation", "हल्की और बार-बार सिंचाई"], ["Light irrigation at regular intervals", "नियमित अंतराल पर हल्की सिंचाई"], ["Regular light irrigation", "नियमित हल्की सिंचाई"],
["Limited irrigation", "सीमित सिंचाई"], ["Moderate irrigation", "मध्यम सिंचाई"], ["Frequent irrigation", "बार-बार सिंचाई"],
["Controlled irrigation", "नियंत्रित सिंचाई"], ["Critical irrigation", "महत्वपूर्ण सिंचाई"], ["Regular irrigation", "नियमित सिंचाई"],
["Generally rainfed", "सामान्यतः वर्षा-आधारित"], ["Mostly rainfed", "अधिकांशतः वर्षा-आधारित"], ["Usually rainfed", "सामान्यतः वर्षा-आधारित"],
["regular irrigation", "नियमित सिंचाई"], ["rainfed", "वर्षा-आधारित"], ["Irrigation", "सिंचाई"], ["irrigation", "सिंचाई"],
["drought tolerant", "सूखा-सहिष्णु"], ["especially", "विशेषकर"], ["near maturity", "परिपक्वता के पास"],
],
ta: [
["Young plants require regular irrigation; mature trees need managed irrigation", "இளம் செடிகளுக்குத் தொடர்ந்த பாசனம் தேவை; வளர்ந்த மரங்களுக்கு நிர்வகிக்கப்பட்ட பாசனம் தேவை"],
["drip irrigation is commonly used", "சொட்டுப் பாசனம் பொதுவாகப் பயன்படுத்தப்படுகிறது"], ["drip irrigation is suitable", "சொட்டுப் பாசனம் பொருத்தமானது"],
["supplemental irrigation during dry periods", "வறட்சிக் காலங்களில் கூடுதல் பாசனம்"], ["supplemental irrigation", "கூடுதல் பாசனம்"],
["Rainfed or supplemental irrigation", "மானாவாரி அல்லது கூடுதல் பாசனம்"],
["Avoid waterlogging; provide moisture during flowering and pod development", "நீர் தேங்குவதைத் தவிர்க்கவும்; பூ மற்றும் காய் வளர்ச்சியின்போது ஈரப்பதம் வழங்கவும்"],
["during branching, flowering and pod development", "கிளைத்தல், பூ மற்றும் காய் வளர்ச்சியின்போது"],
["at crown root initiation, flowering and grain filling", "க்ரவுன் வேர் தொடக்கம், பூ மற்றும் தானியம் நிரம்பும் நேரத்தில்"],
["during flowering and seed development", "பூ மற்றும் விதை வளர்ச்சியின்போது"], ["during flowering and pod development", "பூ மற்றும் காய் வளர்ச்சியின்போது"],
["during flowering and pod formation", "பூ மற்றும் காய் உருவாகும்போது"], ["during flowering and fruiting", "பூ மற்றும் பழம் தரும்போது"],
["during flowering and grain filling", "பூ மற்றும் தானியம் நிரம்பும்போது"], ["during flowering", "பூக்கும் காலத்தில்"], ["during establishment and flowering", "நிலைபெறுதல் மற்றும் பூக்கும் காலத்தில்"],
["during tuber formation", "கிழங்கு உருவாகும்போது"], ["during dry periods", "வறட்சிக் காலங்களில்"], ["based on soil moisture and rainfall", "மண் ஈரப்பதம் மற்றும் மழையின் அடிப்படையில்"],
["depending on rainfall", "மழையைப் பொறுத்து"], ["maintain adequate soil moisture", "போதுமான மண் ஈரப்பதத்தைப் பராமரிக்கவும்"], ["maintain uniform soil moisture", "சீரான மண் ஈரப்பதத்தைப் பராமரிக்கவும்"],
["maintain consistent moisture during tuber formation", "கிழங்கு உருவாகும்போது நிலையான ஈரப்பதத்தைப் பராமரிக்கவும்"], ["provide moisture", "ஈரப்பதம் வழங்கவும்"],
["avoid waterlogging", "நீர் தேங்குவதைத் தவிர்க்கவும்"], ["avoid excessive moisture", "அதிக ஈரப்பதத்தைத் தவிர்க்கவும்"],
["with excellent drainage", "சிறந்த நீர் வடிகாலுடன்"], ["with good drainage", "நல்ல நீர் வடிகாலுடன்"],
["reduce irrigation near maturity", "முதிர்ச்சிக்கு அருகில் பாசனத்தைக் குறைக்கவும்"], ["reduce water near maturity", "முதிர்ச்சிக்கு அருகில் நீரைக் குறைக்கவும்"],
["Light and frequent irrigation", "லேசான மற்றும் அடிக்கடியான பாசனம்"], ["Light irrigation at regular intervals", "தொடர்ந்து லேசான பாசனம்"], ["Regular light irrigation", "தொடர்ந்து லேசான பாசனம்"],
["Limited irrigation", "வரையறுக்கப்பட்ட பாசனம்"], ["Moderate irrigation", "மிதமான பாசனம்"], ["Frequent irrigation", "அடிக்கடியான பாசனம்"],
["Controlled irrigation", "கட்டுப்படுத்தப்பட்ட பாசனம்"], ["Critical irrigation", "முக்கியமான பாசனம்"], ["Regular irrigation", "தொடர்ந்த பாசனம்"],
["Generally rainfed", "பொதுவாக மானாவாரி"], ["Mostly rainfed", "பெரும்பாலும் மானாவாரி"], ["Usually rainfed", "பொதுவாக மானாவாரி"],
["regular irrigation", "தொடர்ந்த பாசனம்"], ["rainfed", "மானாவாரி"], ["Irrigation", "பாசனம்"], ["irrigation", "பாசனம்"],
["drought tolerant", "வறட்சியைத் தாங்கும்"], ["especially", "குறிப்பாக"], ["near maturity", "முதிர்ச்சிக்கு அருகில்"],
],
};
export function localizeIrrigationText(text: any, language: string): any {
if (language === "en" || !text) return text;
let out = String(text);
for (const pair of IRRIGATION_FRAGMENTS[language] || []) out = out.split(pair[0]).join(pair[1]);
return out;
}
const __bundleFor = (language: any) =>
  getGeneratedLocale(String(language || "en").trim().toLowerCase().split("-")[0]);
export const __generatedDict = (
  table: any,
  language: any,
  section: string,
  value: any
): any => {
  const bundle = __bundleFor(language);
  const gen = bundle && (bundle as any).cropDicts
    ? (bundle as any).cropDicts[section]
    : undefined;
  if (gen && typeof gen === "object" && Object.prototype.hasOwnProperty.call(gen, value)) {
    return gen[value];
  }
  return dictFor(table, language, value);
};
export const __templatedAdvice = (language: any): any => {
  const bundle = __bundleFor(language);
  const genBundle = bundle && (bundle as any).cropAiAdvice;
  const base = ADVICE_TEMPLATES.en;
  if (!genBundle) return base;
  const out: any = { ...base };
  for (const [key, val] of Object.entries(genBundle)) {
    if (typeof val === "string" && val.trim() !== "") {
      out[key] =
        typeof base[key] === "function"
          ? (...args: any[]) =>
              (val as string).replace(/\{0\}/g, String(args[0] ?? ""))
          : val;
    }
  }
  return out;
};
export const __generatedReasons = (language: any): any => {
  const bundle = __bundleFor(language);
  const gen = bundle && (bundle as any).cropAiReasons;
  return gen && typeof gen === "object"
    ? gen
    : (REASON_TEMPLATES as Record<string, any>)[__rawLang(language)] ||
      REASON_TEMPLATES.en;
};
export const __generatedWaterImpacts = (language: any): any => {
  const bundle = __bundleFor(language);
  const gen = bundle && (bundle as any).cropAiWaterImpacts;
  return gen && typeof gen === "object"
    ? gen
    : WATER_IMPACT_TEMPLATES[__rawLang(language)] ||
      WATER_IMPACT_TEMPLATES.en;
};
export const __generatedNextSteps = (language: any): any => {
  const bundle = __bundleFor(language);
  const gen = bundle && (bundle as any).cropAiNextSteps;
  if (Array.isArray(gen) && gen.length === NEXT_STEPS.en.length) return gen;
  return NEXT_STEPS[__rawLang(language)] || NEXT_STEPS.en;
};
const listOf = (items: any, pick: any) => (items || []).map(pick).join(", ");
export function localizeRecommendation(item: any, language?: string): any {
const rawLanguage = String(language || "en").trim().toLowerCase().split("-")[0];
const code = rawLanguage;
const t = __bundleFor(language) && code === "en" ? __templatedAdvice(language) : ADVICE_TEMPLATES[code] || ADVICE_TEMPLATES.en;
if (!item.crop) {
  // Already-localized backend item (has cropNameEn but no raw crop object).
  // Translate any fields still holding English template text; localized
  // strings pass through unchanged, so this is a safe safety net.
  const parseList = (label: string, text: string) =>
    String(text || "")
      .replace(new RegExp("^" + label + ":\\s*", "i"), "")
      .replace(/\.\s*$/, "")
      .split(",")
      .map((s: string) => s.trim())
      .filter(Boolean);
  const soilFit = item.soilFit
    ? t.suitableSoils(
        parseList("Suitable soils", item.soilFit)
          .map((s: string) => dictFor(SOIL_NAMES, code, s))
          .join(", ")
      )
    : item.soilFit;
  const seasonFit = item.seasonFit
    ? t.suitableSeasons(
        parseList("Suitable seasons", item.seasonFit)
          .map((s: string) => dictFor(SEASON_NAMES, code, s))
          .join(", ")
      )
    : item.seasonFit;
  return {
    ...item,
    cropName: dictFor(CROP_NAMES, code, item.cropNameEn) || item.cropName,
    cropNameEn: item.cropNameEn,
    reason: localizeReasons(
      String(item.reason || "")
        .split(/(?<=\.)\s+/)
        .filter(Boolean),
      code
    ).join(" "),
    soilFit,
    seasonFit,
    waterFit: item.waterFit
      ? dictFor(WATER_CLASS_NAMES, code, item.waterFit) || item.waterFit
      : item.waterFit,
    duration: item.duration
      ? localizeDurationText(item.duration, code)
      : item.duration,
    irrigation: item.irrigation
      ? localizeIrrigationText(item.irrigation, code)
      : item.irrigation,
    mainRisks: Array.isArray(item.mainRisks)
      ? item.mainRisks.map((r: string) =>
          Object.prototype.hasOwnProperty.call(DISEASE_NAMES[code] || {}, r) ||
          __generatedDict(DISEASE_NAMES, rawLanguage, "diseases", r) !== r
            ? __generatedDict(DISEASE_NAMES, rawLanguage, "diseases", r)
            : __generatedDict(PEST_NAMES, rawLanguage, "pests", r)
        )
      : item.mainRisks,
    waterImpact: localizeWaterImpact(item.waterImpact, code),
    nextSteps: localizeNextSteps(item.nextSteps, code),
  };
}
  const crop = item.crop;
const localizedCrop = localizeCropName(crop, code);
const reasons = localizeReasons(item.reasons, code);
const reason = reasons.length > 0 ? reasons.slice(0, 5).join(" ") : t.reasonFallback;
const soilFit = Array.isArray(crop.suitableSoil)
? t.suitableSoils(listOf(crop.suitableSoil, (s: any) => dictFor(SOIL_NAMES, code, s)))
: t.soilInfoUnavailable;
const seasonFit = Array.isArray(crop.seasons)
? t.suitableSeasons(listOf(crop.seasons, (s: any) => dictFor(SEASON_NAMES, code, s)))
: t.seasonInfoUnavailable;
const w = item.weatherValues || {};
let weatherFit;
if (w.temperature !== null && w.temperature !== undefined) {
weatherFit = `${t.currentTemp(w.temperature)} ${w.rainProbability !== null && w.rainProbability !== undefined ? t.rainProbToday(w.rainProbability) : t.rainProbUnavailable}`;
} else {
weatherFit = t.currentTempUnavailable;
}
const waterFit = crop.waterRequirement
? dictFor(WATER_CLASS_NAMES, code, crop.waterRequirement)
: t.waterInfoUnavailable;
const duration = crop.growthDuration ? localizeDurationText(crop.growthDuration, code) : t.notSpecified;
const irrigation = crop.irrigation ? localizeIrrigationText(crop.irrigation, code) : t.followCropIrrigation;
const mainRisks = [
...((crop.majorDiseases || []).slice(0, 3).map((d: any) => __generatedDict(DISEASE_NAMES, rawLanguage, "diseases", d))),
...((crop.majorPests || []).slice(0, 2).map((p: any) => __generatedDict(PEST_NAMES, rawLanguage, "pests", p))),
];
return {
rank: item.rank,
cropName: localizedCrop.name,
cropNameEn: crop.name,
scientificName: crop.scientificName,
suitabilityScore: item.score,
waterRequirementClass: item.waterClass,
waterImpact: localizeWaterImpact(item.waterImpact, code),
scoreBreakdown: item.scoreBreakdown,
reason,
soilFit,
weatherFit,
waterFit,
seasonFit,
duration,
irrigation,
mainRisks,
nextSteps: localizeNextSteps(item.nextSteps, code),
};
}
export function localizeAdvice(opts: any, language?: string): any {
const code = normalizeCropLanguage(language);
const t = __bundleFor(language) && code === "en" ? __templatedAdvice(language) : ADVICE_TEMPLATES[code] || ADVICE_TEMPLATES.en;
return {
overallAdvice: opts.hasRecommendations ? t.overallTop(opts.topCropName) : t.overallNone,
scoringModel: t.scoringModel,
soilTestingAdvice: opts.hasNpk ? t.soilAdviceWithNpk : t.soilAdviceNoNpk,
weatherAdvice: opts.weatherAvailable ? t.weatherAvailable : t.weatherUnavailable,
importantNote: t.importantNote,
};
}
const __raw = (l?: string) => String(l || "en").trim().toLowerCase().split("-")[0];
export const localizeCropCategory = (v: string, l?: string): string => dictFor(CATEGORY_NAMES, __raw(l), v);
export const localizeSoilName = (v: string, l?: string): string => dictFor(SOIL_NAMES, __raw(l), v);
export const localizeSeasonName = (v: string, l?: string): string => dictFor(SEASON_NAMES, __raw(l), v);
export const localizeWaterClass = (v: string, l?: string): string => dictFor(WATER_CLASS_NAMES, __raw(l), v);
export const localizeDiseaseName = (v: string, l?: string): string => dictFor(DISEASE_NAMES, __raw(l), v);
export const localizePestName = (v: string, l?: string): string => dictFor(PEST_NAMES, __raw(l), v);
