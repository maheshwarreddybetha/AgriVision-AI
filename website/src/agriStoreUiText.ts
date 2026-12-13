import {
  asTemplateFn,
  getGeneratedLocale,
  mergeLocale,
} from "./i18n/localize.ts";

export type AgriStoreLanguage = "en" | "te" | "hi" | "ta";

export interface AgriStoreUiStrings {
  kicker: string; title: string; subtitle: string; disclosure: string;
  browseLabel: string; shoppingListLabel: (n: number) => string; ordersLabel: string;
  onlineTabLabel: string; fcoTabLabel: string;
  searchPlaceholder: string; searchAria: string; cropAria: string; categoryAria: string;
  allCropsLabel: string; allCategoriesLabel: string; cropsLabel: string;
  buyOnAmazon: string; buyOnFlipkart: string; buyOnBighaat: string; buyOnAgroStar: string;
  govtBookingLabel: string; govtBookingCopiedNote: string; checkStockLabel: string;
  ffsAppLabel: string; tnFfsLabel: string; nanoAlternativeLabel: string;
  companyStoresLabel: string; companyStoresHint: string; companionTitle: string; companionHint: string;
  priceOnMarketplaceNote: string; fcoBadge: string; addToListLabel: string; addedToListLabel: string;
  inListLabel: string; notifyLabel: string; notifyOnLabel: string; notifyOffHint: string;
  listTitle: string; listEmpty: string; listHint: string; removeLabel: string; packsLabel: string;
  dosageLabel: string; reviewLabel: string; copyListLabel: string; copiedLabel: string;
  clearListLabel: string; printLabel: string; farmLabel: string;
  soilTitle: string; soilHintReady: (farm: string, crop: string) => string; soilHintEmpty: string;
  loadSoilButton: string; soilLoaded: (n: number) => string; soilNotMatched: string;
  noResults: string; loadingLabel: string; offlineCatalogueNote: string;
  ordersTitle: string; noOrders: string; estimatedTotalLabel: string;
  dealerTitle: string; dealerBody: string; dealerLinkLabel: string;
  dealerSubject: string; dealerMessage: string;
  recommendationPrefix: string; dosageNote: string; dismissLabel: string;
  signInHint: string; updatedFromServerNote: string;
}

const EN: AgriStoreUiStrings = {
  kicker: "AYVAM AI · Agri Store",
  title: "Fertilizer & farm inputs",
  subtitle: "Non-subsidized inputs open directly on Amazon, Flipkart and BigHaat. Subsidized Urea/DAP/MOP go on your Mandi Shopping List to carry to your local authorised outlet.",
  disclosure: "AYVAM AI compares standard input options. Purchasing through Amazon, Flipkart, or BigHaat links supports AYVAM AI via a small partner commission at zero extra cost to you. Subsidized Urea/DAP/MOP must be purchased at authorized local e-PoS outlets.",
  browseLabel: "Browse products",
  shoppingListLabel: (n) => `My Mandi Shopping List (${n})`,
  ordersLabel: "Order history",
  onlineTabLabel: "Buy Online",
  fcoTabLabel: "Subsidized FCO Fertilizers",
  searchPlaceholder: "Search fertilizer or input",
  searchAria: "Search products", cropAria: "Filter by crop", categoryAria: "Filter by product category",
  allCropsLabel: "All crops", allCategoriesLabel: "All categories", cropsLabel: "Crops",
  buyOnAmazon: "Buy on Amazon", buyOnFlipkart: "Buy on Flipkart", buyOnBighaat: "Buy on BigHaat", buyOnAgroStar: "Buy on AgroStar",
  govtBookingLabel: "Book Slot on Govt Portal (FFS)", govtBookingCopiedNote: "Bag list copied — paste it on the Govt FFS portal to book your slot.",
  checkStockLabel: "Check Stock (e-Urvarak)", ffsAppLabel: "Open FFS Android App", tnFfsLabel: "Tamil Nadu FFS Portal",
  nanoAlternativeLabel: "Alternative: Buy Nano Urea / Nano DAP on IFFCO Bazar",
  companyStoresLabel: "Buy Direct from Official Company Store", companyStoresHint: "Official company stores — no marketplace commission.",
  companionTitle: "Recommended Companion Inputs", companionHint: "Non-subsidized add-ons that pair with your subsidized fertilizer bags.",
  priceOnMarketplaceNote: "Price & delivery shown on the marketplace. Opens in a new tab.",
  fcoBadge: "Subsidized FCO Fertilizer — Available at Local Govt / PACS / Mandal Dealer (Aadhaar e-PoS Required)",
  addToListLabel: "Add to Mandi Shopping List", addedToListLabel: "Added to your Mandi Shopping List.",
  inListLabel: "On your list", notifyLabel: "Notify Me When Local Partner Outlet Joins",
  notifyOnLabel: "We will notify you when a local partner outlet joins Phase-2.",
  notifyOffHint: "Turn this on to get notified when a local partner outlet joins.",
  listTitle: "My Mandi Shopping List / Soil Dosage Slip",
  listEmpty: "Your shopping list is empty. Add Urea, DAP, MOP or NPK bags here and carry this slip to your local outlet.",
  listHint: "Carry this slip (or a photo of it) to your Govt / PACS / Mandal dealer. Take your Aadhaar for e-PoS. Exact bag counts come from your Soil Health Card dosage.",
  removeLabel: "Remove", packsLabel: "Packs", dosageLabel: "Soil dosage",
  reviewLabel: "Review dosage and quantity; pack count could not be calculated safely.",
  copyListLabel: "Copy list", copiedLabel: "Copied", clearListLabel: "Clear list", printLabel: "Print / Save slip",
  farmLabel: "Farm for Soil Health Card",
  soilTitle: "Soil Health Card recommendations",
  soilHintReady: (farm, crop) => `Use the saved soil test for ${farm} (${crop}).`,
  soilHintEmpty: "Save a Soil Health Card profile to a farm before loading recommendations.",
  loadSoilButton: "Load Recommendations from Soil Card",
  soilLoaded: (n) => `Loaded ${n} Soil Card item(s) onto your Mandi Shopping List.`,
  soilNotMatched: "No Soil Card recommendation matched a product in the catalogue.",
  noResults: "No products match these filters.",
  loadingLabel: "Loading product catalogue…",
  offlineCatalogueNote: "Showing the last saved catalogue. Online prices open on the marketplace.",
  ordersTitle: "Order history", noOrders: "No orders yet.", estimatedTotalLabel: "Estimated total",
  dealerTitle: "Own an Agri-Input Shop?", dealerBody: "Join the Phase-2 partner waitlist so AYVAM farmers near you can buy from your outlet.",
  dealerLinkLabel: "Join Phase-2 Partner Waitlist", dealerSubject: "AYVAM Phase-2 Dealer Waitlist",
  dealerMessage: "Hello AYVAM AI, I own an agri-input shop and want to join the Phase-2 partner waitlist.",
  recommendationPrefix: "Recommendation for", dosageNote: "Exact AI dosage notes are attached to matched items. Confirm every dose against soil tests and product labels.",
  dismissLabel: "Dismiss", signInHint: "Sign in to sync your list across devices.",
  updatedFromServerNote: "Catalogue updated from server.",
};

const TE: AgriStoreUiStrings = {
  kicker: "AYVAM AI · అగ్రి స్టోర్",
  title: "ఎరువులు & వ్యవసాయ ఇన్‌పుట్‌లు",
  subtitle: "సబ్సిడీ లేని ఇన్‌పుట్‌లు నేరుగా Amazon, Flipkart, BigHaat లో తెరుచుకుంటాయి. సబ్సిడీ Urea/DAP/MOP మీ మండి షాపింగ్ జాబితాలోకి వెళ్తాయి — మీ స్థానిక షాపుకు తీసుకెళ్లండి.",
  disclosure: "AYVAM AI ప్రామాణిక ఇన్‌పుట్ ఎంపికలను పోలుస్తుంది. Amazon, Flipkart లేదా BigHaat లింకుల ద్వారా కొనడం వల్ల మీకు అదనపు ఖర్చు లేకుండా చిన్న పార్టనర్ కమిషన్ ద్వారా AYVAM AI కు మద్దతు లభిస్తుంది. సబ్సిడీ Urea/DAP/MOP అధీకృత స్థానిక e-PoS షాపుల్లోనే కొనాలి.",
  browseLabel: "ఉత్పత్తులు చూడండి",
  shoppingListLabel: (n) => `నా మండి షాపింగ్ జాబితా (${n})`,
  ordersLabel: "ఆర్డర్ చరిత్ర",
  onlineTabLabel: "ఆన్‌లైన్‌లో కొనండి",
  fcoTabLabel: "సబ్సిడీ FCO ఎరువులు",
  searchPlaceholder: "ఎరువు లేదా ఇన్‌పుట్ వెతకండి",
  searchAria: "ఉత్పత్తులు వెతకండి", cropAria: "పంట ప్రకారం వడపోయండి", categoryAria: "వర్గం ప్రకారం వడపోయండి",
  allCropsLabel: "అన్ని పంటలు", allCategoriesLabel: "అన్ని వర్గాలు", cropsLabel: "పంటలు",
  buyOnAmazon: "Amazon లో కొనండి", buyOnFlipkart: "Flipkart లో కొనండి", buyOnBighaat: "BigHaat లో కొనండి", buyOnAgroStar: "AgroStar లో కొనండి",
  govtBookingLabel: "ప్రభుత్వ పోర్టల్ (FFS) లో స్లాట్ బుక్ చేయండి", govtBookingCopiedNote: "బస్తాల జాబితా కాపీ చేశాము — స్లాట్ బుక్ చేయడానికి ప్రభుత్వ FFS పోర్టల్‌లో పేస్ట్ చేయండి.",
  checkStockLabel: "స్టాక్ చూడండి (e-Urvarak)", ffsAppLabel: "FFS Android యాప్ తెరవండి", tnFfsLabel: "తమిళనాడు FFS పోర్టల్",
  nanoAlternativeLabel: "ప్రత్యామ్నాయం: IFFCO Bazar లో Nano Urea / Nano DAP కొనండి",
  companyStoresLabel: "అధికారిక కంపెనీ స్టోర్ నుండి నేరుగా కొనండి", companyStoresHint: "అధికారిక కంపెనీ స్టోర్‌లు — మార్కెట్‌ప్లేస్ కమిషన్ లేదు.",
  companionTitle: "సిఫార్సు చేసిన సహాయక ఇన్‌పుట్‌లు", companionHint: "మీ సబ్సిడీ ఎరువుల బస్తాలతో పాటు ఉపయోగించే సబ్సిడీ లేని అదనపు వస్తువులు.",
  priceOnMarketplaceNote: "ధర & డెలివరీ మార్కెట్‌ప్లేస్‌లో చూపుతారు. కొత్త ట్యాబ్‌లో తెరుచుకుంటుంది.",
  fcoBadge: "సబ్సిడీ FCO ఎరువు — స్థానిక ప్రభుత్వ / PACS / మండల డీలర్ వద్ద లభిస్తుంది (ఆధార్ e-PoS అవసరం)",
  addToListLabel: "మండి షాపింగ్ జాబితాలో చేర్చండి", addedToListLabel: "మీ మండి షాపింగ్ జాబితాలో చేర్చారు.",
  inListLabel: "జాబితాలో ఉంది", notifyLabel: "స్థానిక పార్టనర్ షాప్ చేరినప్పుడు నాకు తెలియజేయండి",
  notifyOnLabel: "Phase-2 లో స్థానిక పార్టనర్ షాప్ చేరినప్పుడు మేము తెలియజేస్తాము.",
  notifyOffHint: "స్థానిక పార్టనర్ షాప్ చేరినప్పుడు తెలియడానికి దీన్ని ఆన్ చేయండి.",
  listTitle: "నా మండి షాపింగ్ జాబితా / నేల మోతాదు స్లిప్",
  listEmpty: "మీ జాబితా ఖాళీగా ఉంది. Urea, DAP, MOP లేదా NPK బస్తాలను ఇక్కడ చేర్చి ఈ స్లిప్‌ను మీ స్థానిక షాపుకు తీసుకెళ్లండి.",
  listHint: "ఈ స్లిప్‌ను (లేదా దీని ఫోటోను) మీ ప్రభుత్వ / PACS / మండల డీలర్ వద్దకు తీసుకెళ్లండి. e-PoS కోసం ఆధార్ తీసుకెళ్లండి. ఖచ్చితమైన బస్తాల సంఖ్య మీ నేల ఆరోగ్య కార్డు మోతాదు నుండి వస్తుంది.",
  removeLabel: "తొలగించండి", packsLabel: "బస్తాలు", dosageLabel: "నేల మోతాదు",
  reviewLabel: "మోతాదు మరియు పరిమాణాన్ని సమీక్షించండి; బస్తాల సంఖ్యను సురక్షితంగా లెక్కించలేకపోయాము.",
  copyListLabel: "జాబితా కాపీ చేయండి", copiedLabel: "కాపీ చేశారు", clearListLabel: "జాబితా ఖాళీ చేయండి", printLabel: "స్లిప్ ప్రింట్ / సేవ్ చేయండి",
  farmLabel: "నేల ఆరోగ్య కార్డు కోసం పొలం",
  soilTitle: "నేల ఆరోగ్య కార్డు సిఫార్సులు",
  soilHintReady: (farm, crop) => `${farm} (${crop}) కోసం సేవ్ చేసిన నేల పరీక్షను ఉపయోగించండి.`,
  soilHintEmpty: "సిఫార్సులు లోడ్ చేయడానికి ముందు ఒక పొలానికి నేల ఆరోగ్య కార్డు ప్రొఫైల్‌ను సేవ్ చేయండి.",
  loadSoilButton: "నేల ఆరోగ్య కార్డు నుండి సిఫార్సులు లోడ్ చేయండి",
  soilLoaded: (n) => `${n} నేల కార్డు అంశాలను మీ మండి షాపింగ్ జాబితాలోకి లోడ్ చేశాము.`,
  soilNotMatched: "నేల కార్డు సిఫార్సులలో ఏదీ కేటలాగ్‌లోని ఉత్పత్తితో సరిపోలలేదు.",
  noResults: "ఈ వడపోతలకు ఉత్పత్తులు లేవు.",
  loadingLabel: "ఉత్పత్తుల కేటలాగ్ లోడ్ అవుతోంది…",
  offlineCatalogueNote: "చివరిగా సేవ్ చేసిన కేటలాగ్ చూపిస్తున్నాము. ఆన్‌లైన్ ధరలు మార్కెట్‌ప్లేస్‌లో తెరుచుకుంటాయి.",
  ordersTitle: "ఆర్డర్ చరిత్ర", noOrders: "ఇంకా ఆర్డర్‌లు లేవు.", estimatedTotalLabel: "అంచనా మొత్తం",
  dealerTitle: "మీకు అగ్రి-ఇన్‌పుట్ షాప్ ఉందా?", dealerBody: "మీ సమీపంలోని AYVAM రైతులు మీ షాపు నుండి కొనగలిగేలా Phase-2 పార్టనర్ వెయిట్‌లిస్ట్‌లో చేరండి.",
  dealerLinkLabel: "Phase-2 పార్టనర్ వెయిట్‌లిస్ట్‌లో చేరండి", dealerSubject: "AYVAM Phase-2 డీలర్ వెయిట్‌లిస్ట్",
  dealerMessage: "నమస్కారం AYVAM AI, నాకు ఒక అగ్రి-ఇన్‌పుట్ షాప్ ఉంది, Phase-2 పార్టనర్ వెయిట్‌లిస్ట్‌లో చేరాలనుకుంటున్నాను.",
  recommendationPrefix: "సిఫార్సు:", dosageNote: "ఖచ్చితమైన AI మోతాదు గమనికలు సరిపోలిన అంశాలకు జోడించబడ్డాయి. ప్రతి మోతాదును నేల పరీక్షలు మరియు ఉత్పత్తి లేబుళ్లతో ధృవీకరించండి.",
  dismissLabel: "మూసివేయండి", signInHint: "మీ జాబితాను పరికరాల మధ్య సమకాలీకరించడానికి సైన్ ఇన్ చేయండి.",
  updatedFromServerNote: "కేటలాగ్ సర్వర్ నుండి నవీకరించబడింది.",
};


const HI: AgriStoreUiStrings = {
  kicker: "AYVAM AI · एग्री स्टोर",
  title: "उर्वरक और कृषि इनपुट",
  subtitle: "गैर-सब्सिडी इनपुट सीधे Amazon, Flipkart और BigHaat पर खुलते हैं। सब्सिडी Urea/DAP/MOP आपकी मंडी खरीद सूची में जाते हैं — अपनी स्थानीय दुकान पर ले जाएं।",
  disclosure: "AYVAM AI मानक इनपुट विकल्पों की तुलना करता है। Amazon, Flipkart, या BigHaat लिंक से खरीदने पर आपको कोई अतिरिक्त लागत नहीं होती और छोटे पार्टनर कमीशन से AYVAM AI का समर्थन होता है। सब्सिडी Urea/DAP/MOP केवल अधिकृत स्थानीय e-PoS आउटलेट से खरीदें।",
  browseLabel: "उत्पाद देखें",
  shoppingListLabel: (n) => `मेरी मंडी खरीद सूची (${n})`,
  ordersLabel: "ऑर्डर इतिहास",
  onlineTabLabel: "ऑनलाइन खरीदें",
  fcoTabLabel: "सब्सिडी FCO उर्वरक",
  searchPlaceholder: "उर्वरक या इनपुट खोजें",
  searchAria: "उत्पाद खोजें", cropAria: "फसल से फ़िल्टर करें", categoryAria: "श्रेणी से फ़िल्टर करें",
  allCropsLabel: "सभी फसलें", allCategoriesLabel: "सभी श्रेणियाँ", cropsLabel: "फसलें",
  buyOnAmazon: "Amazon पर खरीदें", buyOnFlipkart: "Flipkart पर खरीदें", buyOnBighaat: "BigHaat पर खरीदें", buyOnAgroStar: "AgroStar पर खरीदें",
  govtBookingLabel: "Govt Portal (FFS) पर स्लॉट बुक करें", govtBookingCopiedNote: "बोरे की सूची कॉपी हुई — स्लॉट बुक करने के लिए Govt FFS पोर्टल पर पेस्ट करें।",
  checkStockLabel: "स्टॉक देखें (e-Urvarak)", ffsAppLabel: "FFS Android ऐप खोलें", tnFfsLabel: "तमिलनाडु FFS पोर्टल",
  nanoAlternativeLabel: "विकल्प: IFFCO Bazar पर Nano Urea / Nano DAP खरीदें",
  companyStoresLabel: "आधिकारिक कंपनी स्टोर से सीधे खरीदें", companyStoresHint: "आधिकारिक कंपनी स्टोर — कोई मार्केटप्लेस कमीशन नहीं।",
  companionTitle: "अनुशंसित सहायक इनपुट", companionHint: "आपके सब्सिडी उर्वरक बोरों के साथ चलने वाले बिना-सब्सिडी अतिरिक्त इनपुट।",
  priceOnMarketplaceNote: "कीमत और डिलीवरी मार्केटप्लेस पर दिखाई जाती है। नए टैब में खुलेगा।",
  fcoBadge: "सब्सिडी FCO उर्वरक — स्थानीय सरकारी / PACS / मंडल डीलर पर उपलब्ध (आधार e-PoS आवश्यक)",
  addToListLabel: "मंडी खरीद सूची में जोड़ें", addedToListLabel: "आपकी मंडी खरीद सूची में जोड़ा गया।",
  inListLabel: "सूची में है", notifyLabel: "स्थानीय पार्टनर आउटलेट जुड़ने पर मुझे सूचित करें",
  notifyOnLabel: "Phase-2 में स्थानीय पार्टनर आउटलेट जुड़ने पर हम सूचित करेंगे।",
  notifyOffHint: "स्थानीय पार्टनर आउटलेट जुड़ने पर सूचना पाने के लिए इसे चालू करें।",
  listTitle: "मेरी मंडी खरीद सूची / मृदा मात्रा स्लिप",
  listEmpty: "आपकी सूची खाली है। Urea, DAP, MOP या NPK बोरे यहाँ जोड़ें और यह स्लिप अपनी स्थानीय दुकान पर ले जाएं।",
  listHint: "यह स्लिप (या इसकी फोटो) अपने सरकारी / PACS / मंडल डीलर के पास ले जाएं। e-PoS के लिए आधार साथ रखें। बोरे की सही संख्या आपके मृदा स्वास्थ्य कार्ड की मात्रा से आती है।",
  removeLabel: "हटाएं", packsLabel: "बोरे", dosageLabel: "मृदा मात्रा",
  reviewLabel: "मात्रा और संख्या की समीक्षा करें; बोरे की संख्या सुरक्षित रूप से गिनी नहीं जा सकी।",
  copyListLabel: "सूची कॉपी करें", copiedLabel: "कॉपी किया", clearListLabel: "सूची खाली करें", printLabel: "स्लिप प्रिंट / सेव करें",
  farmLabel: "मृदा स्वास्थ्य कार्ड के लिए खेत",
  soilTitle: "मृदा स्वास्थ्य कार्ड सिफारिशें",
  soilHintReady: (farm, crop) => `${farm} (${crop}) के लिए सेव मृदा परीक्षण का उपयोग करें।`,
  soilHintEmpty: "सिफारिशें लोड करने से पहले किसी खेत में मृदा स्वास्थ्य कार्ड प्रोफ़ाइल सेव करें।",
  loadSoilButton: "मृदा स्वास्थ्य कार्ड से सिफारिशें लोड करें",
  soilLoaded: (n) => `${n} मृदा कार्ड आइटम आपकी मंडी खरीद सूची में लोड हुए।`,
  soilNotMatched: "कोई भी मृदा कार्ड सिफारिश कैटलॉग के उत्पाद से मेल नहीं खाती।",
  noResults: "इन फ़िल्टर के लिए कोई उत्पाद नहीं मिला।",
  loadingLabel: "उत्पाद कैटलॉग लोड हो रहा है…",
  offlineCatalogueNote: "अंतिम सेव कैटलॉग दिखाया जा रहा है। ऑनलाइन कीमतें मार्केटप्लेस पर खुलती हैं।",
  ordersTitle: "ऑर्डर इतिहास", noOrders: "अभी कोई ऑर्डर नहीं।", estimatedTotalLabel: "अनुमानित कुल",
  dealerTitle: "क्या आपकी एग्री-इनपुट दुकान है?", dealerBody: "Phase-2 पार्टनर वेटलिस्ट में शामिल हों ताकि आपके पास के AYVAM किसान आपकी दुकान से खरीद सकें।",
  dealerLinkLabel: "Phase-2 पार्टनर वेटलिस्ट में शामिल हों", dealerSubject: "AYVAM Phase-2 डीलर वेटलिस्ट",
  dealerMessage: "नमस्ते AYVAM AI, मेरी एग्री-इनपुट दुकान है और मैं Phase-2 पार्टनर वेटलिस्ट में शामिल होना चाहता/चाहती हूँ।",
  recommendationPrefix: "सिफारिश:", dosageNote: "सही AI मात्रा नोट मिले हुए आइटम से जुड़े हैं। हर मात्रा की पुष्टि मृदा परीक्षण और उत्पाद लेबल से करें।",
  dismissLabel: "बंद करें", signInHint: "अपनी सूची को डिवाइसों पर सिंक करने के लिए साइन इन करें।",
  updatedFromServerNote: "कैटलॉग सर्वर से अपडेट किया गया।",
};


const TA: AgriStoreUiStrings = {
  kicker: "AYVAM AI · விவசாய கடை",
  title: "உரம் & விவசாய உள்ளீடுகள்",
  subtitle: "மானியமற்ற உள்ளீடுகள் நேரடியாக Amazon, Flipkart, BigHaat-ல் திறக்கும். மானிய Urea/DAP/MOP உங்கள் மண்டி வாங்கும் பட்டியலுக்குச் செல்லும் — உங்கள் உள்ளூர் கடைக்கு எடுத்துச் செல்லுங்கள்.",
  disclosure: "AYVAM AI நிலையான உள்ளீட்டு விருப்பங்களை ஒப்பிடுகிறது. Amazon, Flipkart அல்லது BigHaat இணைப்புகள் மூலம் வாங்குவது உங்களுக்கு கூடுதல் செலவின்றி சிறிய பார்ட்னர் கமிஷன் மூலம் AYVAM AI-க்கு ஆதரவளிக்கும். மானிய Urea/DAP/MOP அங்கீகரிக்கப்பட்ட உள்ளூர் e-PoS நிலையங்களிலேயே வாங்க வேண்டும்.",
  browseLabel: "பொருட்களைப் பார்க்கவும்",
  shoppingListLabel: (n) => `என் மண்டி வாங்கும் பட்டியல் (${n})`,
  ordersLabel: "ஆர்டர் வரலாறு",
  onlineTabLabel: "ஆன்லைனில் வாங்கவும்",
  fcoTabLabel: "மானிய FCO உரங்கள்",
  searchPlaceholder: "உரம் அல்லது உள்ளீட்டைத் தேடுக",
  searchAria: "பொருட்களைத் தேடுக", cropAria: "பயிர் வகையால் வடிகட்டுக", categoryAria: "வகையால் வடிகட்டுக",
  allCropsLabel: "அனைத்து பயிர்களும்", allCategoriesLabel: "அனைத்து வகைகளும்", cropsLabel: "பயிர்கள்",
  buyOnAmazon: "Amazon-ல் வாங்கவும்", buyOnFlipkart: "Flipkart-ல் வாங்கவும்", buyOnBighaat: "BigHaat-ல் வாங்கவும்", buyOnAgroStar: "AgroStar-ல் வாங்கவும்",
  govtBookingLabel: "அரசு போர்ட்டலில் (FFS) ஸ்லாட் புக் செய்யவும்", govtBookingCopiedNote: "மூட்டை பட்டியல் நகலெடுக்கப்பட்டது — ஸ்லாட் புக் செய்ய அரசு FFS போர்ட்டலில் ஒட்டவும்.",
  checkStockLabel: "ஸ்டாக்கைப் பார்க்கவும் (e-Urvarak)", ffsAppLabel: "FFS Android ஆப் திறக்கவும்", tnFfsLabel: "தமிழ்நாடு FFS போர்ட்டல்",
  nanoAlternativeLabel: "மாற்று: IFFCO Bazar-ல் Nano Urea / Nano DAP வாங்கவும்",
  companyStoresLabel: "அதிகாரப்பூர்வ நிறுவன கடையிலிருந்து நேரடியாக வாங்கவும்", companyStoresHint: "அதிகாரப்பூர்வ நிறுவன கடைகள் — சந்தை கமிஷன் இல்லை.",
  companionTitle: "பரிந்துரைக்கப்பட்ட துணை உள்ளீடுகள்", companionHint: "உங்கள் மானிய உர மூட்டைகளுடன் சேரும் மானியமற்ற கூடுதல் உள்ளீடுகள்.",
  priceOnMarketplaceNote: "விலை & டெலிவரி சந்தையில் காட்டப்படும். புதிய டேப்பில் திறக்கும்.",
  fcoBadge: "மானிய FCO உரம் — உள்ளூர் அரசு / PACS / மண்டல் டீலரிடம் கிடைக்கும் (ஆதார் e-PoS தேவை)",
  addToListLabel: "மண்டி வாங்கும் பட்டியலில் சேர்க்கவும்", addedToListLabel: "உங்கள் மண்டி வாங்கும் பட்டியலில் சேர்க்கப்பட்டது.",
  inListLabel: "பட்டியலில் உள்ளது", notifyLabel: "உள்ளூர் பார்ட்னர் நிலையம் சேரும்போது எனக்கு தெரிவிக்கவும்",
  notifyOnLabel: "Phase-2-ல் உள்ளூர் பார்ட்னர் நிலையம் சேரும்போது தெரிவிப்போம்.",
  notifyOffHint: "உள்ளூர் பார்ட்னர் நிலையம் சேரும்போது தெரிய இதை இயக்குங்கள்.",
  listTitle: "என் மண்டி வாங்கும் பட்டியல் / மண் அளவு சீட்டு",
  listEmpty: "உங்கள் பட்டியல் காலியாக உள்ளது. Urea, DAP, MOP அல்லது NPK மூட்டைகளை இங்கே சேர்த்து இந்த சீட்டை உங்கள் உள்ளூர் கடைக்கு எடுத்துச் செல்லுங்கள்.",
  listHint: "இந்த சீட்டை (அல்லது அதன் புகைப்படத்தை) உங்கள் அரசு / PACS / மண்டல் டீலரிடம் எடுத்துச் செல்லுங்கள். e-PoS-க்கு ஆதார் எடுத்துச் செல்லுங்கள். சரியான மூட்டை எண்ணிக்கை உங்கள் மண் ஆரோக்கிய அட்டை அளவிலிருந்து வரும்.",
  removeLabel: "நீக்குக", packsLabel: "மூட்டைகள்", dosageLabel: "மண் அளவு",
  reviewLabel: "அளவையும் எண்ணிக்கையையும் மதிப்பாய்வு செய்யுங்கள்; மூட்டை எண்ணிக்கை பாதுகாப்பாகக் கணக்கிட முடியவில்லை.",
  copyListLabel: "பட்டியலை நகலெடுக்கவும்", copiedLabel: "நகலெடுக்கப்பட்டது", clearListLabel: "பட்டியலை அழிக்கவும்", printLabel: "சீட்டை அச்சிடு / சேமி",
  farmLabel: "மண் ஆரோக்கிய அட்டைக்கான பண்ணை",
  soilTitle: "மண் ஆரோக்கிய அட்டை பரிந்துரைகள்",
  soilHintReady: (farm, crop) => `${farm} (${crop})-க்கான சேமித்த மண் பரிசோதனையைப் பயன்படுத்துங்கள்.`,
  soilHintEmpty: "பரிந்துரைகளை ஏற்றுவதற்கு முன் ஒரு பண்ணையில் மண் ஆரோக்கிய அட்டை சுயவிவரத்தைச் சேமிக்கவும்.",
  loadSoilButton: "மண் ஆரோக்கிய அட்டையிலிருந்து பரிந்துரைகளை ஏற்றுக",
  soilLoaded: (n) => `${n} மண் அட்டை உருப்படிகள் உங்கள் மண்டி வாங்கும் பட்டியலில் ஏற்றப்பட்டன.`,
  soilNotMatched: "எந்த மண் அட்டை பரிந்துரையும் பட்டியலிலுள்ள பொருளுடன் பொருந்தவில்லை.",
  noResults: "இந்த வடிப்பான்களுக்கு பொருட்கள் இல்லை.",
  loadingLabel: "பொருள் பட்டியல் ஏற்றப்படுகிறது…",
  offlineCatalogueNote: "கடைசியாகச் சேமித்த பட்டியல் காட்டப்படுகிறது. ஆன்லைன் விலைகள் சந்தையில் திறக்கும்.",
  ordersTitle: "ஆர்டர் வரலாறு", noOrders: "இதுவரை ஆர்டர்கள் இல்லை.", estimatedTotalLabel: "மதிப்பிடப்பட்ட மொத்தம்",
  dealerTitle: "உங்களிடம் விவசாய உள்ளீட்டு கடை உள்ளதா?", dealerBody: "Phase-2 பார்ட்னர் காத்திருப்பு பட்டியலில் சேருங்கள், உங்கள் அருகிலுள்ள AYVAM விவசாயிகள் உங்கள் கடையில் வாங்கலாம்.",
  dealerLinkLabel: "Phase-2 பார்ட்னர் காத்திருப்பு பட்டியலில் சேருங்கள்", dealerSubject: "AYVAM Phase-2 டீலர் காத்திருப்பு பட்டியல்",
  dealerMessage: "வணக்கம் AYVAM AI, என்னிடம் விவசாய உள்ளீட்டு கடை உள்ளது, Phase-2 பார்ட்னர் காத்திருப்பு பட்டியலில் சேர விரும்புகிறேன்.",
  recommendationPrefix: "பரிந்துரை:", dosageNote: "சரியான AI அளவு குறிப்புகள் பொருந்திய உருப்படிகளுடன் இணைக்கப்பட்டுள்ளன. ஒவ்வொரு அளவையும் மண் பரிசோதனைகள் மற்றும் பொருள் லேபிள்களுடன் உறுதிப்படுத்துங்கள்.",
  dismissLabel: "மூடுக", signInHint: "உங்கள் பட்டியலை சாதனங்களில் ஒத்திசைக்க உள்நுழையுங்கள்.",
  updatedFromServerNote: "பட்டியல் சர்வரிலிருந்து புதுப்பிக்கப்பட்டது.",
};

const UI: Record<AgriStoreLanguage, AgriStoreUiStrings> = { en: EN, te: TE, hi: HI, ta: TA };

export function getAgriStoreLanguage(language?: string | null): AgriStoreLanguage {
  return language === "te" || language === "hi" || language === "ta" ? language : "en";
}

export function getAgriStoreUiStrings(language?: string | null): AgriStoreUiStrings {
  const core = UI[getAgriStoreLanguage(language)];
  const bundle = getGeneratedLocale(language);
  if (!bundle) return core;
  const merged = mergeLocale(EN, bundle.agriStore) as AgriStoreUiStrings;
  return {
    ...merged,
    shoppingListLabel: asTemplateFn(
      (bundle.agriStore as Record<string, unknown> | undefined)?.shoppingListLabel,
      merged.shoppingListLabel
    ),
    soilHintReady: asTemplateFn(
      (bundle.agriStore as Record<string, unknown> | undefined)?.soilHintReady,
      merged.soilHintReady
    ),
    soilLoaded: asTemplateFn(
      (bundle.agriStore as Record<string, unknown> | undefined)?.soilLoaded,
      merged.soilLoaded
    ),
  };
}
