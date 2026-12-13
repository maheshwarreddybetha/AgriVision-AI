import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import {
  apiFetch,
  buildApiUrl,
  formatBackendError,
  getBackendConfigState,
} from "./api";
import OnboardingWizard, {
  type OnboardingProfile,
} from "./components/Auth/OnboardingWizard";
import { useAuth } from "./components/Auth/authContext";
import type { AuthFarmer } from "./components/Auth/authStorage";
import {
  getPhoneOtpSentNotice,
  getPhoneOtpStrings,
  getWhatsAppOtpStrings,
  normalizePhoneNumber,
  type PhoneOtpChannel,
} from "./components/Auth/authValidation";
import WhatsAppAlertsModal from "./components/WhatsAppAlertsModal";
import LanguageSelectorModal from "./components/LanguageSelectorModal";
import {
  applyDocumentLanguage,
  getLanguageInfo,
  getLanguageLabel,
} from "./i18n/languages.ts";
import { getGeneratedLocale, mergeLocale } from "./i18n/localize.ts";
import VoiceDiagnosisModal from "./components/VoiceDiagnosisModal";
import GuidedLeafCameraModal from "./components/GuidedLeafCameraModal";
import SoilScanner from "./components/SoilScanner";
import {
  generateOfflineAssistantResponse,
  getOfflineAssistantModelStatus,
  type OfflineAssistantModelStatus,
} from "./offlineAssistant";
import {
  isAndroidOfflineSpeechAvailable,
  speakOfflineText,
  stopOfflineSpeaking,
} from "./offlineSpeech";
import { getCropAiUiStrings } from "./cropAiUiText";
import {
  localizeAdvice,
  localizeRecommendation,
} from "./cropAiLocalization";
import CropCalendar from "./components/CropCalendar";
import CropLibrary from "./components/CropLibrary";
import CommunityForum from "./components/CommunityForum";
import MandiPrices from "./components/MandiPrices";
import SprayAdvisor from "./components/SprayAdvisor";
import ProfitCalculator from "./components/ProfitCalculator";
import FertilizerStore from "./components/FertilizerStore";
import SchemesDirectory from "./components/SchemesDirectory";
import {
  createClientId,
  type StoreRecommendation,
  type StoreRecommendationItem,
} from "./storeUtils";
import {
  getCameraGuideLabels,
  getDiseaseLabels,
  localizeDiseaseResult,
} from "./diseaseLocalization";
import {
  combineInferenceConfidence,
  getDiagnosisSourceBadge,
  inspectImageLighting,
  parseCropSymptoms,
  shouldPromptVoiceDiagnosis,
  type SupportedCrop,
} from "./diseaseDiagnosis";
import {
  compressLeafImage,
  MAX_SELECTABLE_IMAGE_BYTES,
} from "./imageCompression";
import {
  calculateSoilFertilizerPlan,
  type SoilCardProfile,
} from "./fertilizerCalculator";
import {
  addToSharedMandiSlip,
  buildRetailerSearchLinks,
  getRecommendedTreatmentsForDiagnosis,
  readAffiliateEnv,
  treatmentToMandiLine,
  type RecommendedTreatment,
} from "./agriStore";
import {
  convertArea,
  getAreaLabel,
  getRegionConfig,
  getRegionMode,
  initRegionMode,
  setRegionMode as persistRegionMode,
  type RegionMode,
} from "./regionConfig";
import "./App.css";
import "./dark-theme.css";

type Language =
  | "en"
  | "as"
  | "bn"
  | "brx"
  | "doi"
  | "gu"
  | "hi"
  | "kn"
  | "ks"
  | "kok"
  | "mai"
  | "ml"
  | "mni"
  | "mr"
  | "ne"
  | "or"
  | "pa"
  | "sa"
  | "sat"
  | "sd"
  | "ta"
  | "te"
  | "ur";

function getSupportedDiseaseCrop(cropName: string): SupportedCrop | null {
  const normalized = cropName.trim().toLowerCase();
  if (normalized === "rice" || normalized === "paddy") return "rice";
  if (normalized === "cotton") return "cotton";
  if (normalized === "chilli" || normalized === "chili") return "chilli";
  return null;
}

type Farm = {
  id: number;
  name: string;
  location: string;
  village: string;
  mandal: string;
  district: string;
  state: string;
  latitude: number | null;
  longitude: number | null;
  area: number;
  crop: string;
  irrigation: string;
  plantingDate: string;
  soilType: string;
  soilProfile?: SoilCardProfile;
};

type FertilizerGuideItem = {
  fertilizer?: string;
  name?: string;
  purpose?: string;
  nutrients?: string;
  applicationMethod?: string;
  applicationRate?: string;
  dosage?: string;
  timing?: string;
  generalGuidance?: string;
};

type ChatMessage = {
  id: number;
  role: "user" | "ai";
  text: string;
};

type WeatherData = {
  source: string;
  location: {
    latitude: number;
    longitude: number;
    timezone: string | null;
  };
  current: {
    time?: string;
    temperature_2m?: number;
    relative_humidity_2m?: number;
    precipitation?: number;
    rain?: number;
    weather_code?: number;
    wind_speed_10m?: number;
  } | null;
  daily: {
    time?: string[];
    weather_code?: number[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    precipitation_sum?: number[];
    precipitation_probability_max?: number[];
  } | null;
};

const translations: Record<Language, Record<string, string>> = {
  en: {
    dashboard: "Dashboard",
    aiAssistant: "AI Assistant",
    myFarms: "My Farms",
    cropAI: "Crop AI",
    disease: "Disease Detection",
    weather: "Weather",
    fertilizer: "Fertilizer Guide",
    alerts: "Smart Alerts",
    welcome: "Welcome back",
    goodMorning: "Good morning, Farmer!",

    goodAfternoon: "Good afternoon, Farmer!",

    goodEvening: "Good evening, Farmer!",

    goodNight: "Good night, Farmer!",
    farmLocation: "Farm Location",
    addLocation: "Add location",
    aiFarming: "AI-Powered Farming",
    growSmarter: "Grow Smarter.",
    farmBetter: "Farm Better.",
    heroText: "AYVAM AI helps you make smarter farming decisions using artificial intelligence, farm data and agricultural insights.",
    cropRecommendation: "Crop Recommendation",
    farmOverview: "Farm Overview",
    currentPlan: "Current crop plan",
    viewAll: "View all",
    activeFarms: "Active Farms",
    farmsRegistered: "farms registered",
    addFirstFarm: "Add your first farm",
    totalArea: "Total Area",
    combinedArea: "combined farm area",
    currentCrop: "Current Crop",
    fromFarmPlan: "from your farm plan",
    startCropPlan: "Start crop plan",
    aiStatus: "AI Status",
    ready: "Ready",
    farmDataAvailable: "Your farm data is available",
    waitingFarmData: "Add a farm to get personalized AI insights",
    whatCanAI: "What can AYVAM AI do?",
    digitalAssistant: "Your digital farming assistant",
    cropRecommendationTitle: "Crop Recommendation",
    cropRecommendationText: "Get AI-powered crop suggestions based on your farm conditions.",
    explore: "Explore",
    diseaseTitle: "Disease Detection",
    diseaseText: "Upload a crop image and identify possible plant diseases.",
    uploadImage: "Upload Image",
    weatherTitle: "Weather Intelligence",
    weatherText: "Use weather information to make better farming decisions.",
    checkWeather: "Check Weather",
    fertilizerTitle: "Fertilizer Guide",
    fertilizerText: "Get guidance about fertilizer application and crop nutrition.",
    viewGuide: "View Guide",
    smartAlerts: "Smart Alerts",
    smartAlertsText: "Receive important reminders and agricultural alerts.",
    setupAlerts: "Setup Alerts",
    farmManagement: "Farm Management",
    manageFarms: "Manage your farms and crop information",
    addNewFarm: "Add New Farm",
    noFarms: "No farms added yet",
    noFarmsText: "Add your first farm to unlock personalized agricultural insights.",
    addYourFirstFarm: "Add Your First Farm",
    updateFarm: "Update your farm information",
    createFarm: "Create a new farm",
    editFarm: "Edit Farm",
    close: "Close",
    farmName: "Farm Name",
    farmNamePlaceholder: "Example: Mahi Farm",
    farmNameHelp: "You can enter any name for your farm.",
    locationPlaceholder: "Example: Mahabubnagar, Telangana",
    farmArea: "Farm Area",
    crop: "Crop",
    selectCrop: "Select Crop",
    irrigation: "Irrigation",
    selectIrrigation: "Select Irrigation",
    plantingDate: "Planting Date",
    soilType: "Soil Type",
    cancel: "Cancel",
    saveFarm: "Save Farm",
    saveChanges: "Save Changes",
    locationLabel: "Location",
    areaLabel: "Area",
    cropLabel: "Crop",
    irrigationLabel: "Irrigation",
    plantingDateLabel: "Planting Date",
    notSelected: "Not selected",
    notSet: "Not set",
    viewCropPlan: "View Crop AI Plan",
    comingSoon: "This feature is coming soon.",
    backDashboard: "Back to Dashboard",
    language: "Language",
    theme: "Theme",
    lightTheme: "Light",
    darkTheme: "Dark",
    latitude: "Latitude",
    longitude: "Longitude",
    useCurrentLocation: "Use Current Location",
    detectingLocation: "Detecting location...",
    locationDetected: "Location detected",
    locationPermissionDenied: "Location permission was denied. Please allow location access and try again.",
    locationUnavailable: "Unable to detect your location. Please try again or enter it manually.",
    locationCoordinates: "Coordinates",
    village: "Village / Locality",
    mandal: "Mandal",
    district: "District",
    state: "State",
    openAIAssistant: "Open AI Assistant",
    aiFarmingAssistant: "AI Farming Assistant",
    intelligentAgricultureAssistant: "Your intelligent agricultural assistant",
    helloFarmer: "Hello, Farmer! 👋",
    aiWelcomeText: "I'm AYVAM AI, your digital farming assistant. Ask me anything about your farm, crops, weather or agriculture.",
    cropRecommendationShort: "Crop recommendation",
    weatherAdvice: "Weather advice",
    diseaseHelp: "Disease help",
    irrigationAdvice: "Irrigation advice",
    voiceAssistant: "Voice Assistant",
    voiceComingSoon: "Voice AI will be connected in a later step.",
    askAnything: "Ask AYVAM AI anything...",
    aiDisclaimer: "AYVAM AI can make mistakes. Verify important agricultural decisions with a qualified agricultural expert.",
    mandalPlaceholder: "Mandal / Sub-district",
    latitudePlaceholder: "e.g. 16.7375",
    longitudePlaceholder: "e.g. 78.4867",
    acres: "acres",
    rice: "Rice",
    cotton: "Cotton",
    maize: "Maize",
    chilli: "Chilli",
    groundnut: "Groundnut",
    soybean: "Soybean",
    turmeric: "Turmeric",
    other: "Other",
    drip: "Drip",
    sprinkler: "Sprinkler",
    borewell: "Borewell",
    canal: "Canal",
    rainfed: "Rainfed",
    enterFarmName: "Please enter a farm name.",
    confirmDelete: "Are you sure you want to delete this farm?",
    responseUnavailable: "I couldn't generate a response.",
    backendFailed: "Backend request failed.",
    backendConnectionError: "I couldn't connect to the AYVAM AI backend. Please make sure the backend server is running.",
    delete: "Delete",
    farmer: "Farmer",
    ayvamUser: "AYVAM User",
    mainMenu: "MAIN MENU",
    sidebarCompanion: "Your intelligent farming companion",
    askAI: "Ask AI",
    smartFarmingFuture: "Smart farming for a better future",
    cropCalendar: "Crop Calendar",
    cropLibrary: "Pests & Diseases Library",
    communityForum: "Kisan Chaupal",
    mandiPrices: "Mandi Prices",
    sprayIrrigation: "Spray & Irrigation",
    profitCalculator: "Profit Calculator",
    agriStoreQuickTitle: "Agri Store",
    agriStoreQuickText: "Buy fertilizers and farm inputs online, or prepare your Mandi Dosage Slip for the fertilizer shop — in one tap.",
    openAgriStore: "Open Agri Store",
    mandiDosageSlip: "Mandi Dosage Slip",

  },
  as: {
    dashboard: "ড্যাশব’ৰ্ড",
    aiAssistant: "AI সহায়ক",
    myFarms: "মোৰ খেতি",
    cropAI: "শস্য AI",
    disease: "ৰোগ চিনাক্তকৰণ",
    weather: "বতৰ",
    fertilizer: "সাৰ গাইড",
    alerts: "স্মাৰ্ট এলাৰ্ট",
    welcome: "স্বাগতম",
    goodMorning: "শুভ পুৱা, কৃষক!",

    goodAfternoon: "শুভ দুপৰীয়া, কৃষক!",

    goodEvening: "শুভ সন্ধিয়া, কৃষক!",

    goodNight: "শুভ ৰাত্ৰি, কৃষক!",
    farmLocation: "খেতিৰ স্থান",
    addLocation: "স্থান যোগ কৰক",
    aiFarming: "AI-ভিত্তিক কৃষি",
    growSmarter: "বুদ্ধিমানভাৱে খেতি কৰক।",
    farmBetter: "উন্নত খেতি কৰক।",
    heroText: "শস্যৰ পৰামৰ্শ",
    cropRecommendation: "খেতিৰ তথ্য",
    farmOverview: "বৰ্তমান শস্য পৰিকল্পনা",
    currentPlan: "সকলো চাওক",
    viewAll: "সক্ৰিয় খেতি",
    activeFarms: "খেতি পঞ্জীয়ন",
    farmsRegistered: "প্ৰথম খেতি যোগ কৰক",
    addFirstFarm: "মুঠ এলেকা",
    totalArea: "মুঠ খেতিৰ এলেকা",
    combinedArea: "বৰ্তমান শস্য",
    currentCrop: "আপোনাৰ খেতি পৰিকল্পনাৰ পৰা",
    fromFarmPlan: "শস্য পৰিকল্পনা আৰম্ভ কৰক",
    startCropPlan: "AI অৱস্থা",
    aiStatus: "প্ৰস্তুত",
    ready: "আপোনাৰ খেতিৰ তথ্য উপলব্ধ",
    farmDataAvailable: "ব্যক্তিগত AI পৰামৰ্শৰ বাবে খেতি যোগ কৰক",
    waitingFarmData: "AYVAM AI কি কৰিব পাৰে?",
    whatCanAI: "আপোনাৰ ডিজিটেল কৃষি সহায়ক",
    digitalAssistant: "শস্যৰ পৰামৰ্শ",
    cropRecommendationTitle: "খেতিৰ অৱস্থাৰ ওপৰত AI শস্যৰ পৰামৰ্শ লওক।",
    cropRecommendationText: "চাওক",
    explore: "ৰোগ চিনাক্তকৰণ",
    diseaseTitle: "শস্যৰ ছবি আপলোড কৰি সম্ভাব্য ৰোগ চিনাক্ত কৰক।",
    diseaseText: "ছবি আপলোড কৰক",
    uploadImage: "বতৰ তথ্য",
    weatherTitle: "উন্নত কৃষি সিদ্ধান্তৰ বাবে বতৰ তথ্য ব্যৱহাৰ কৰক।",
    weatherText: "বতৰ চাওক",
    checkWeather: "সাৰ গাইড",
    fertilizerTitle: "সাৰ প্ৰয়োগ আৰু শস্য পুষ্টিৰ বিষয়ে পৰামৰ্শ লওক।",
    fertilizerText: "গাইড চাওক",
    viewGuide: "স্মাৰ্ট এলাৰ্ট",
    smartAlerts: "গুৰুত্বপূৰ্ণ সোঁৱৰণী আৰু কৃষি এলাৰ্ট লাভ কৰক।",
    smartAlertsText: "উপলব্ধ নহয়",
    setupAlerts: "উপলব্ধ নহয়",
    farmManagement: "উপলব্ধ নহয়",
    manageFarms: "উপলব্ধ নহয়",
    addNewFarm: "উপলব্ধ নহয়",
    noFarms: "উপলব্ধ নহয়",
    noFarmsText: "উপলব্ধ নহয়",
    addYourFirstFarm: "উপলব্ধ নহয়",
    updateFarm: "উপলব্ধ নহয়",
    createFarm: "উপলব্ধ নহয়",
    editFarm: "উপলব্ধ নহয়",
    close: "উপলব্ধ নহয়",
    farmName: "উপলব্ধ নহয়",
    farmNamePlaceholder: "উপলব্ধ নহয়",
    farmNameHelp: "উপলব্ধ নহয়",
    locationPlaceholder: "উপলব্ধ নহয়",
    farmArea: "উপলব্ধ নহয়",
    crop: "উপলব্ধ নহয়",
    selectCrop: "উপলব্ধ নহয়",
    irrigation: "উপলব্ধ নহয়",
    selectIrrigation: "উপলব্ধ নহয়",
    plantingDate: "উপলব্ধ নহয়",
    soilType: "মাটিৰ ধৰণ",
    cancel: "উপলব্ধ নহয়",
    saveFarm: "উপলব্ধ নহয়",
    saveChanges: "উপলব্ধ নহয়",
    locationLabel: "উপলব্ধ নহয়",
    areaLabel: "উপলব্ধ নহয়",
    cropLabel: "উপলব্ধ নহয়",
    irrigationLabel: "উপলব্ধ নহয়",
    plantingDateLabel: "উপলব্ধ নহয়",
    notSelected: "উপলব্ধ নহয়",
    notSet: "উপলব্ধ নহয়",
    viewCropPlan: "উপলব্ধ নহয়",
    comingSoon: "উপলব্ধ নহয়",
    backDashboard: "উপলব্ধ নহয়",
    language: "ভাষা",
    theme: "থিম",
    lightTheme: "আলো",
    darkTheme: "অন্ধকার",
    latitude: "অক্ষাংশ",
    longitude: "দ্রাঘিমাংশ",
    useCurrentLocation: "বর্তমান অবস্থান ব্যবহার করুন",
    detectingLocation: "অবস্থান শনাক্ত হচ্ছে...",
    locationDetected: "অবস্থান শনাক্ত হয়েছে",
    locationPermissionDenied: "অবস্থানের অনুমতি নেই",
    locationUnavailable: "অবস্থান পাওয়া যায়নি",
    locationCoordinates: "স্থানাঙ্ক",
    village: "গ্রাম / এলাকা",
    mandal: "মণ্ডল",
    district: "জেলা",
    state: "রাজ্য",
    openAIAssistant: "AI সহায়ক খুলুন",
    aiFarmingAssistant: "AI কৃষি সহকারী",
    intelligentAgricultureAssistant: "আপনার বুদ্ধিমান কৃষি সহকারী",
    helloFarmer: "হ্যালো কৃষক! 👋",
    aiWelcomeText: "আমি AYVAM AI। আপনার খামার, ফসল, আবহাওয়া বা কৃষি সম্পর্কে জিজ্ঞাসা করুন।",
    cropRecommendationShort: "ফসলের পরামর্শ",
    weatherAdvice: "আবহাওয়া পরামর্শ",
    diseaseHelp: "রোগ সহায়তা",
    irrigationAdvice: "সেচ পরামর্শ",
    voiceAssistant: "ভয়েস সহকারী",
    voiceComingSoon: "ভয়েস AI পরবর্তী ধাপে যুক্ত হবে।",
    askAnything: "AYVAM AI-কে কিছু জিজ্ঞাসা করুন...",
    aiDisclaimer: "AYVAM AI ভুল করতে পারে। গুরুত্বপূর্ণ কৃষি সিদ্ধান্ত বিশেষজ্ঞের সঙ্গে যাচাই করুন।",
    mandalPlaceholder: "মণ্ডল / উপ-জেলা",
    latitudePlaceholder: "উদা. 16.7375",
    longitudePlaceholder: "উদা. 78.4867",
    acres: "একর",
    rice: "চাল",
    cotton: "তুলা",
    maize: "ভুট্টা",
    chilli: "লঙ্কা",
    groundnut: "চিনাবাদাম",
    soybean: "সয়াবিন",
    turmeric: "হলুদ",
    other: "অন্যান্য",
    drip: "ড্রিপ",
    sprinkler: "স্প্রিঙ্কলার",
    borewell: "বোরওয়েল",
    canal: "খাল",
    rainfed: "বৃষ্টিনির্ভর",
    enterFarmName: "খামারের নাম লিখুন।",
    confirmDelete: "এই খামারটি মুছে ফেলবেন?",
    responseUnavailable: "উত্তর তৈরি করা যায়নি।",
    backendFailed: "ব্যাকএন্ড অনুরোধ ব্যর্থ হয়েছে।",
    backendConnectionError: "AYVAM AI ব্যাকএন্ডে সংযোগ করা যায়নি। ব্যাকএন্ড সার্ভার চলছে কিনা দেখুন।",
    delete: "মুছুন",
    farmer: "কৃষক",
    ayvamUser: "AYVAM ব্যবহারকারী",
    mainMenu: "প্রধান মেনু",
    sidebarCompanion: "আপনার ডিজিটাল কৃষি সহচর",
    askAI: "AI-কে জিজ্ঞাসা করুন",
    smartFarmingFuture: "উন্নত ভবিষ্যতের জন্য স্মার্ট কৃষি",
  },
  bn: {
    dashboard: "ড্যাশবোর্ড",
    aiAssistant: "AI সহকারী",
    myFarms: "আমার খামার",
    cropAI: "ফসল AI",
    disease: "রোগ শনাক্তকরণ",
    weather: "আবহাওয়া",
    fertilizer: "সার নির্দেশিকা",
    alerts: "স্মার্ট সতর্কতা",
    welcome: "স্বাগতম",
    goodMorning: "সুপ্রভাত কৃষক!",

    goodAfternoon: "শুভ অপরাহ্ন কৃষক!",

    goodEvening: "শুভ সন্ধ্যা কৃষক!",

    goodNight: "শুভ রাত্রি কৃষক!",
    farmLocation: "খামারের অবস্থান",
    addLocation: "অবস্থান যোগ করুন",
    aiFarming: "AI-চালিত কৃষি",
    growSmarter: "আরও স্মার্টভাবে চাষ করুন।",
    farmBetter: "আরও ভালো চাষ করুন।",
    heroText: "ফসলের পরামর্শ",
    cropRecommendation: "খামারের বিবরণ",
    farmOverview: "বর্তমান ফসল পরিকল্পনা",
    currentPlan: "সব দেখুন",
    viewAll: "সক্রিয় খামার",
    activeFarms: "খামার নিবন্ধিত",
    farmsRegistered: "প্রথম খামার যোগ করুন",
    addFirstFarm: "মোট জমি",
    totalArea: "মোট খামারের জমি",
    combinedArea: "বর্তমান ফসল",
    currentCrop: "আপনার খামার পরিকল্পনা থেকে",
    fromFarmPlan: "ফসল পরিকল্পনা শুরু করুন",
    startCropPlan: "AI অবস্থা",
    aiStatus: "প্রস্তুত",
    ready: "আপনার খামারের তথ্য উপলব্ধ",
    farmDataAvailable: "ব্যক্তিগত AI পরামর্শের জন্য খামার যোগ করুন",
    waitingFarmData: "AYVAM AI কী করতে পারে?",
    whatCanAI: "আপনার ডিজিটাল কৃষি সহকারী",
    digitalAssistant: "ফসলের পরামর্শ",
    cropRecommendationTitle: "খামারের অবস্থার ভিত্তিতে AI ফসলের পরামর্শ পান।",
    cropRecommendationText: "দেখুন",
    explore: "রোগ শনাক্তকরণ",
    diseaseTitle: "ফসলের ছবি আপলোড করে সম্ভাব্য রোগ শনাক্ত করুন।",
    diseaseText: "ছবি আপলোড করুন",
    uploadImage: "আবহাওয়া তথ্য",
    weatherTitle: "ভালো কৃষি সিদ্ধান্তের জন্য আবহাওয়ার তথ্য ব্যবহার করুন।",
    weatherText: "আবহাওয়া দেখুন",
    checkWeather: "সার নির্দেশিকা",
    fertilizerTitle: "সার ব্যবহার ও ফসলের পুষ্টি সম্পর্কে পরামর্শ পান।",
    fertilizerText: "নির্দেশিকা দেখুন",
    viewGuide: "স্মার্ট সতর্কতা",
    smartAlerts: "গুরুত্বপূর্ণ অনুস্মারক ও কৃষি সতর্কতা পান।",
    smartAlertsText: "উপলব্ধ নয়",
    setupAlerts: "উপলব্ধ নয়",
    farmManagement: "উপলব্ধ নয়",
    manageFarms: "উপলব্ধ নয়",
    addNewFarm: "উপলব্ধ নয়",
    noFarms: "উপলব্ধ নয়",
    noFarmsText: "উপলব্ধ নয়",
    addYourFirstFarm: "উপলব্ধ নয়",
    updateFarm: "উপলব্ধ নয়",
    createFarm: "উপলব্ধ নয়",
    editFarm: "উপলব্ধ নয়",
    close: "উপলব্ধ নয়",
    farmName: "উপলব্ধ নয়",
    farmNamePlaceholder: "উপলব্ধ নয়",
    farmNameHelp: "উপলব্ধ নয়",
    locationPlaceholder: "উপলব্ধ নয়",
    farmArea: "উপলব্ধ নয়",
    crop: "উপলব্ধ নয়",
    selectCrop: "উপলব্ধ নয়",
    irrigation: "উপলব্ধ নয়",
    selectIrrigation: "উপলব্ধ নয়",
    plantingDate: "উপলব্ধ নয়",
    soilType: "মাটির ধরন",
    cancel: "উপলব্ধ নয়",
    saveFarm: "উপলব্ধ নয়",
    saveChanges: "উপলব্ধ নয়",
    locationLabel: "উপলব্ধ নয়",
    areaLabel: "উপলব্ধ নয়",
    cropLabel: "উপলব্ধ নয়",
    irrigationLabel: "উপলব্ধ নয়",
    plantingDateLabel: "উপলব্ধ নয়",
    notSelected: "উপলব্ধ নয়",
    notSet: "উপলব্ধ নয়",
    viewCropPlan: "উপলব্ধ নয়",
    comingSoon: "উপলব্ধ নয়",
    backDashboard: "উপলব্ধ নয়",
    language: "ভাষা",
    theme: "থিম",
    lightTheme: "আলো",
    darkTheme: "অন্ধকার",
    latitude: "অক্ষাংশ",
    longitude: "দ্রাঘিমাংশ",
    useCurrentLocation: "বর্তমান অবস্থান ব্যবহার করুন",
    detectingLocation: "অবস্থান শনাক্ত হচ্ছে...",
    locationDetected: "অবস্থান শনাক্ত হয়েছে",
    locationPermissionDenied: "অবস্থানের অনুমতি নেই",
    locationUnavailable: "অবস্থান পাওয়া যায়নি",
    locationCoordinates: "স্থানাঙ্ক",
    village: "গ্রাম / এলাকা",
    mandal: "মণ্ডল",
    district: "জেলা",
    state: "রাজ্য",
    openAIAssistant: "AI সহায়ক খুলুন",
    aiFarmingAssistant: "AI কৃষি সহকারী",
    intelligentAgricultureAssistant: "আপনার বুদ্ধিমান কৃষি সহকারী",
    helloFarmer: "হ্যালো কৃষক! 👋",
    aiWelcomeText: "আমি AYVAM AI। আপনার খামার, ফসল, আবহাওয়া বা কৃষি সম্পর্কে জিজ্ঞাসা করুন।",
    cropRecommendationShort: "ফসলের পরামর্শ",
    weatherAdvice: "আবহাওয়া পরামর্শ",
    diseaseHelp: "রোগ সহায়তা",
    irrigationAdvice: "সেচ পরামর্শ",
    voiceAssistant: "ভয়েস সহকারী",
    voiceComingSoon: "ভয়েস AI পরবর্তী ধাপে যুক্ত হবে।",
    askAnything: "AYVAM AI-কে কিছু জিজ্ঞাসা করুন...",
    aiDisclaimer: "AYVAM AI ভুল করতে পারে। গুরুত্বপূর্ণ কৃষি সিদ্ধান্ত বিশেষজ্ঞের সঙ্গে যাচাই করুন।",
    mandalPlaceholder: "মণ্ডল / উপ-জেলা",
    latitudePlaceholder: "উদা. 16.7375",
    longitudePlaceholder: "উদা. 78.4867",
    acres: "একর",
    rice: "চাল",
    cotton: "তুলা",
    maize: "ভুট্টা",
    chilli: "লঙ্কা",
    groundnut: "চিনাবাদাম",
    soybean: "সয়াবিন",
    turmeric: "হলুদ",
    other: "অন্যান্য",
    drip: "ড্রিপ",
    sprinkler: "স্প্রিঙ্কলার",
    borewell: "বোরওয়েল",
    canal: "খাল",
    rainfed: "বৃষ্টিনির্ভর",
    enterFarmName: "খামারের নাম লিখুন।",
    confirmDelete: "এই খামারটি মুছে ফেলবেন?",
    responseUnavailable: "উত্তর তৈরি করা যায়নি।",
    backendFailed: "ব্যাকএন্ড অনুরোধ ব্যর্থ হয়েছে।",
    backendConnectionError: "AYVAM AI ব্যাকএন্ডে সংযোগ করা যায়নি। ব্যাকএন্ড সার্ভার চলছে কিনা দেখুন।",
    delete: "মুছুন",
    farmer: "কৃষক",
    ayvamUser: "AYVAM ব্যবহারকারী",
    mainMenu: "প্রধান মেনু",
    sidebarCompanion: "আপনার ডিজিটাল কৃষি সহচর",
    askAI: "AI-কে জিজ্ঞাসা করুন",
    smartFarmingFuture: "উন্নত ভবিষ্যতের জন্য স্মার্ট কৃষি",
  },
  brx: {
    dashboard: "ड्यासबोर्ड",
    aiAssistant: "AI सहायखारी",
    myFarms: "आंनि फार्म",
    cropAI: "फसल AI",
    disease: "रोग नायखां",
    weather: "हाबा",
    fertilizer: "सार गाइड",
    alerts: "स्मार्ट अलार्म",
    welcome: "स्वागतम",
    goodMorning: "सुबुं किसान!",

    goodAfternoon: "सुबुं सोमनाय किसान!",

    goodEvening: "सुबुं संज किसान!",

    goodNight: "सुबुं हारि किसान!",
    farmLocation: "फार्मनि जायगा",
    addLocation: "जायगा जोड",
    aiFarming: "AI-आधारित चास",
    growSmarter: "बुद्धिमान जों।",
    farmBetter: "गोबां जों चास",
    heroText: "फसल सिफारिस",
    cropRecommendation: "फार्मनि फोरम",
    farmOverview: "दाननि फसल योजना",
    currentPlan: "गासै नाय",
    viewAll: "सक्रिय फार्म",
    activeFarms: "फार्म रेजिस्टर",
    farmsRegistered: "गुबुन फार्म जोड",
    addFirstFarm: "गासै जायगा",
    totalArea: "गासै फार्म जायगा",
    combinedArea: "दाननि फसल",
    currentCrop: "नोंनि फार्म योजनानिफ्राय",
    fromFarmPlan: "फसल योजना जागाय",
    startCropPlan: "AI थाखो",
    aiStatus: "सिद्ध",
    ready: "नोंनि फार्मनि फोरम मोनसे",
    farmDataAvailable: "व्यक्तिगत AI सिफारिसनि थाखाय फार्म जोड",
    waitingFarmData: "AYVAM AI मा खालामो?",
    whatCanAI: "नोंनि डिजिटल चास सहायक",
    digitalAssistant: "फसल सिफारिस",
    cropRecommendationTitle: "फार्मनि थाखाय AI फसल सिफारिस लाबो",
    cropRecommendationText: "नाय",
    explore: "रोग नायखां",
    diseaseTitle: "फसलनि फोटो अपलोड खालामनानै रोग नायखां",
    diseaseText: "फोटो अपलोड",
    uploadImage: "हाबा फोरम",
    weatherTitle: "हाबा फोरम जों बिसार",
    weatherText: "हाबा नाय",
    checkWeather: "सार गाइड",
    fertilizerTitle: "सार आरो फसल पुस्टि बागै सोलाय",
    fertilizerText: "गाइड नाय",
    viewGuide: "स्मार्ट अलार्म",
    smartAlerts: "गुरुत्वपूर्ण सोंवार आरो चास अलार्म मोन",
    smartAlertsText: "मोननो हाया",
    setupAlerts: "मोननो हाया",
    farmManagement: "मोननो हाया",
    manageFarms: "मोननो हाया",
    addNewFarm: "मोननो हाया",
    noFarms: "मोननो हाया",
    noFarmsText: "मोननो हाया",
    addYourFirstFarm: "मोननो हाया",
    updateFarm: "मोननो हाया",
    createFarm: "मोननो हाया",
    editFarm: "मोननो हाया",
    close: "मोननो हाया",
    farmName: "मोननो हाया",
    farmNamePlaceholder: "मोननो हाया",
    farmNameHelp: "मोननो हाया",
    locationPlaceholder: "मोननो हाया",
    farmArea: "मोननो हाया",
    crop: "मोननो हाया",
    selectCrop: "मोननो हाया",
    irrigation: "मोननो हाया",
    selectIrrigation: "मोननो हाया",
    plantingDate: "मोननो हाया",
    soilType: "माटिनि रोखोम",
    cancel: "मोननो हाया",
    saveFarm: "मोननो हाया",
    saveChanges: "मोननो हाया",
    locationLabel: "मोननो हाया",
    areaLabel: "मोननो हाया",
    cropLabel: "मोननो हाया",
    irrigationLabel: "मोननो हाया",
    plantingDateLabel: "मोननो हाया",
    notSelected: "मोननो हाया",
    notSet: "मोननो हाया",
    viewCropPlan: "मोननो हाया",
    comingSoon: "मोननो हाया",
    backDashboard: "मोननो हाया",
    language: "भाषा",
    theme: "थीम",
    lightTheme: "लाइट",
    darkTheme: "डार्क",
    latitude: "अक्षांश",
    longitude: "देशांतर",
    useCurrentLocation: "वर्तमान स्थान का उपयोग करें",
    detectingLocation: "स्थान खोजा जा रहा है...",
    locationDetected: "स्थान मिल गया",
    locationPermissionDenied: "स्थान अनुमति नहीं मिली",
    locationUnavailable: "स्थान नहीं मिल सका",
    locationCoordinates: "निर्देशांक",
    village: "गाँव / स्थान",
    mandal: "मंडल",
    district: "जिला",
    state: "राज्य",
    openAIAssistant: "AI सहायक खोलें",
    aiFarmingAssistant: "AI कृषि सहायक",
    intelligentAgricultureAssistant: "आपका बुद्धिमान कृषि सहायक",
    helloFarmer: "नमस्ते किसान! 👋",
    aiWelcomeText: "मैं AYVAM AI हूँ। अपने खेत, फसल, मौसम या कृषि के बारे में पूछें।",
    cropRecommendationShort: "फसल सुझाव",
    weatherAdvice: "मौसम सलाह",
    diseaseHelp: "रोग सहायता",
    irrigationAdvice: "सिंचाई सलाह",
    voiceAssistant: "वॉयस सहायक",
    voiceComingSoon: "वॉयस AI अगले चरण में जुड़ेगा।",
    askAnything: "AYVAM AI से कुछ भी पूछें...",
    aiDisclaimer: "AI से गलती हो सकती है। महत्वपूर्ण कृषि निर्णयों को कृषि विशेषज्ञ से सत्यापित करें।",
    mandalPlaceholder: "मंडल / उप-जिला",
    latitudePlaceholder: "उदा. 16.7375",
    longitudePlaceholder: "उदा. 78.4867",
    acres: "एकड़",
    rice: "चावल",
    cotton: "कपास",
    maize: "मक्का",
    chilli: "मिर्च",
    groundnut: "मूंगफली",
    soybean: "सोयाबीन",
    turmeric: "हल्दी",
    other: "अन्य",
    drip: "ड्रिप",
    sprinkler: "स्प्रिंकलर",
    borewell: "बोरवेल",
    canal: "नहर",
    rainfed: "वर्षा आधारित",
    enterFarmName: "कृपया खेत का नाम दर्ज करें।",
    confirmDelete: "क्या आप इस खेत को हटाना चाहते हैं?",
    responseUnavailable: "उत्तर उपलब्ध नहीं है।",
    backendFailed: "बैकएंड अनुरोध विफल हुआ।",
    backendConnectionError: "AYVAM AI बैकएंड से कनेक्ट नहीं हो सका। बैकएंड सर्वर चल रहा है यह सुनिश्चित करें।",
    delete: "हटाएं",
    farmer: "किसान",
    ayvamUser: "AYVAM उपयोगकर्ता",
    mainMenu: "मुख्य मेनू",
    sidebarCompanion: "आपका डिजिटल खेती साथी",
    askAI: "AI से पूछें",
    smartFarmingFuture: "बेहतर भविष्य के लिए स्मार्ट खेती",
  },
  doi: {
    dashboard: "डैशबोर्ड",
    aiAssistant: "AI सहायक",
    myFarms: "मेरे खेत",
    cropAI: "फसल AI",
    disease: "रोग पहचान",
    weather: "मौसम",
    fertilizer: "खाद मार्गदर्शिका",
    alerts: "स्मार्ट अलर्ट",
    welcome: "स्वागत",
    goodMorning: "सुप्रभात किसान!",

    goodAfternoon: "नमस्कार किसान!",

    goodEvening: "शुभ संझा किसान!",

    goodNight: "शुभ रात्री किसान!",
    farmLocation: "खेत दा स्थान",
    addLocation: "स्थान जोड़ो",
    aiFarming: "AI आधारित खेती",
    growSmarter: "समझदारी नाल उगाओ।",
    farmBetter: "बेहतर खेती करो।",
    heroText: "फसल सुझाव",
    cropRecommendation: "खेत दा विवरण",
    farmOverview: "मौजूदा फसल योजना",
    currentPlan: "सब दिखाओ",
    viewAll: "सक्रिय खेत",
    activeFarms: "खेत पंजीकृत",
    farmsRegistered: "पहला खेत जोड़ो",
    addFirstFarm: "कुल क्षेत्रफल",
    totalArea: "कुल खेत क्षेत्रफल",
    combinedArea: "मौजूदा फसल",
    currentCrop: "खेत योजना थमां",
    fromFarmPlan: "फसल योजना शुरू करो",
    startCropPlan: "AI स्थिति",
    aiStatus: "तैयार",
    ready: "तुआड़े खेत दा डेटा उपलब्ध ऐ",
    farmDataAvailable: "निजी AI सलाह लेई खेत जोड़ो",
    waitingFarmData: "AYVAM AI केह कर सकदा ऐ?",
    whatCanAI: "तुहाडा डिजिटल खेती सहायक",
    digitalAssistant: "फसल सुझाव",
    cropRecommendationTitle: "खेत दी हालत अनुसार AI फसल सुझाव पाओ।",
    cropRecommendationText: "दिखाओ",
    explore: "रोग पहचान",
    diseaseTitle: "फसल दी फोटो अपलोड कर के रोग पहचानो।",
    diseaseText: "फोटो अपलोड करो",
    uploadImage: "मौसम जानकारी",
    weatherTitle: "खेती दे बेहतर फैसले लेई मौसम जानकारी बरतो।",
    weatherText: "मौसम देखो",
    checkWeather: "खाद मार्गदर्शिका",
    fertilizerTitle: "खाद इस्तेमाल ते फसल पोषण बारे सलाह पाओ।",
    fertilizerText: "गाइड देखो",
    viewGuide: "स्मार्ट अलर्ट",
    smartAlerts: "जरूरी याददाश्त ते खेती अलर्ट पाओ।",
    smartAlertsText: "उपलब्ध नेई",
    setupAlerts: "उपलब्ध नेई",
    farmManagement: "उपलब्ध नेई",
    manageFarms: "उपलब्ध नेई",
    addNewFarm: "उपलब्ध नेई",
    noFarms: "उपलब्ध नेई",
    noFarmsText: "उपलब्ध नेई",
    addYourFirstFarm: "उपलब्ध नेई",
    updateFarm: "उपलब्ध नेई",
    createFarm: "उपलब्ध नेई",
    editFarm: "उपलब्ध नेई",
    close: "उपलब्ध नेई",
    farmName: "उपलब्ध नेई",
    farmNamePlaceholder: "उपलब्ध नेई",
    farmNameHelp: "उपलब्ध नेई",
    locationPlaceholder: "उपलब्ध नेई",
    farmArea: "उपलब्ध नेई",
    crop: "उपलब्ध नेई",
    selectCrop: "उपलब्ध नेई",
    irrigation: "उपलब्ध नेई",
    selectIrrigation: "उपलब्ध नेई",
    plantingDate: "उपलब्ध नेई",
    soilType: "मिट्टी दी किस्म",
    cancel: "उपलब्ध नेई",
    saveFarm: "उपलब्ध नेई",
    saveChanges: "उपलब्ध नेई",
    locationLabel: "उपलब्ध नेई",
    areaLabel: "उपलब्ध नेई",
    cropLabel: "उपलब्ध नेई",
    irrigationLabel: "उपलब्ध नेई",
    plantingDateLabel: "उपलब्ध नेई",
    notSelected: "उपलब्ध नेई",
    notSet: "उपलब्ध नेई",
    viewCropPlan: "उपलब्ध नेई",
    comingSoon: "उपलब्ध नेई",
    backDashboard: "उपलब्ध नेई",
    language: "भाषा",
    theme: "थीम",
    lightTheme: "लाइट",
    darkTheme: "डार्क",
    latitude: "अक्षांश",
    longitude: "देशांतर",
    useCurrentLocation: "वर्तमान स्थान का उपयोग करें",
    detectingLocation: "स्थान खोजा जा रहा है...",
    locationDetected: "स्थान मिल गया",
    locationPermissionDenied: "स्थान अनुमति नहीं मिली",
    locationUnavailable: "स्थान नहीं मिल सका",
    locationCoordinates: "निर्देशांक",
    village: "गाँव / स्थान",
    mandal: "मंडल",
    district: "जिला",
    state: "राज्य",
    openAIAssistant: "AI सहायक खोलें",
    aiFarmingAssistant: "AI कृषि सहायक",
    intelligentAgricultureAssistant: "आपका बुद्धिमान कृषि सहायक",
    helloFarmer: "नमस्ते किसान! 👋",
    aiWelcomeText: "मैं AYVAM AI हूँ। अपने खेत, फसल, मौसम या कृषि के बारे में पूछें।",
    cropRecommendationShort: "फसल सुझाव",
    weatherAdvice: "मौसम सलाह",
    diseaseHelp: "रोग सहायता",
    irrigationAdvice: "सिंचाई सलाह",
    voiceAssistant: "वॉयस सहायक",
    voiceComingSoon: "वॉयस AI अगले चरण में जुड़ेगा।",
    askAnything: "AYVAM AI से कुछ भी पूछें...",
    aiDisclaimer: "AI से गलती हो सकती है। महत्वपूर्ण कृषि निर्णयों को कृषि विशेषज्ञ से सत्यापित करें।",
    mandalPlaceholder: "मंडल / उप-जिला",
    latitudePlaceholder: "उदा. 16.7375",
    longitudePlaceholder: "उदा. 78.4867",
    acres: "एकड़",
    rice: "चावल",
    cotton: "कपास",
    maize: "मक्का",
    chilli: "मिर्च",
    groundnut: "मूंगफली",
    soybean: "सोयाबीन",
    turmeric: "हल्दी",
    other: "अन्य",
    drip: "ड्रिप",
    sprinkler: "स्प्रिंकलर",
    borewell: "बोरवेल",
    canal: "नहर",
    rainfed: "वर्षा आधारित",
    enterFarmName: "कृपया खेत का नाम दर्ज करें।",
    confirmDelete: "क्या आप इस खेत को हटाना चाहते हैं?",
    responseUnavailable: "उत्तर उपलब्ध नहीं है।",
    backendFailed: "बैकएंड अनुरोध विफल हुआ।",
    backendConnectionError: "AYVAM AI बैकएंड से कनेक्ट नहीं हो सका। बैकएंड सर्वर चल रहा है यह सुनिश्चित करें।",
    delete: "हटाएं",
    farmer: "किसान",
    ayvamUser: "AYVAM उपयोगकर्ता",
    mainMenu: "मुख्य मेनू",
    sidebarCompanion: "आपका डिजिटल खेती साथी",
    askAI: "AI से पूछें",
    smartFarmingFuture: "बेहतर भविष्य के लिए स्मार्ट खेती",
  },
  gu: {
    dashboard: "ડેશબોર્ડ",
    aiAssistant: "AI સહાયક",
    myFarms: "મારા ખેતરો",
    cropAI: "પાક AI",
    disease: "રોગ ઓળખ",
    weather: "હવામાન",
    fertilizer: "ખાતર માર્ગદર્શિકા",
    alerts: "સ્માર્ટ એલર્ટ",
    welcome: "સ્વાગત છે",
    goodMorning: "સુપ્રભાત ખેડૂત!",

    goodAfternoon: "શુભ બપોર ખેડૂત!",

    goodEvening: "શુભ સાંજ ખેડૂત!",

    goodNight: "શુભ રાત્રિ ખેડૂત!",
    farmLocation: "ખેતરનું સ્થાન",
    addLocation: "સ્થાન ઉમેરો",
    aiFarming: "AI આધારિત ખેતી",
    growSmarter: "સ્માર્ટ રીતે ઉગાડો.",
    farmBetter: "વધુ સારી ખેતી કરો.",
    heroText: "પાક ભલામણ",
    cropRecommendation: "ખેતરની માહિતી",
    farmOverview: "વર્તમાન પાક યોજના",
    currentPlan: "બધું જુઓ",
    viewAll: "સક્રિય ખેતરો",
    activeFarms: "ખેતરો નોંધાયેલા",
    farmsRegistered: "પહેલું ખેતર ઉમેરો",
    addFirstFarm: "કુલ વિસ્તાર",
    totalArea: "કુલ ખેતર વિસ્તાર",
    combinedArea: "વર્તમાન પાક",
    currentCrop: "તમારી ખેતર યોજનામાંથી",
    fromFarmPlan: "પાક યોજના શરૂ કરો",
    startCropPlan: "AI સ્થિતિ",
    aiStatus: "તૈયાર",
    ready: "તમારા ખેતરની માહિતી ઉપલબ્ધ છે",
    farmDataAvailable: "વ્યક્તિગત AI સલાહ માટે ખેતર ઉમેરો",
    waitingFarmData: "AYVAM AI શું કરી શકે?",
    whatCanAI: "તમારો ડિજિટલ કૃષિ સહાયક",
    digitalAssistant: "પાક ભલામણ",
    cropRecommendationTitle: "તમારા ખેતરની સ્થિતિ આધારે AI પાક સૂચનો મેળવો.",
    cropRecommendationText: "જુઓ",
    explore: "રોગ ઓળખ",
    diseaseTitle: "પાકની તસવીર અપલોડ કરીને સંભવિત રોગ ઓળખો.",
    diseaseText: "છબી અપલોડ કરો",
    uploadImage: "હવામાન માહિતી",
    weatherTitle: "સારી ખેતીના નિર્ણય માટે હવામાન માહિતી વાપરો.",
    weatherText: "હવામાન જુઓ",
    checkWeather: "ખાતર માર્ગદર્શિકા",
    fertilizerTitle: "ખાતર ઉપયોગ અને પાક પોષણ અંગે માર્ગદર્શન મેળવો.",
    fertilizerText: "માર્ગદર્શિકા જુઓ",
    viewGuide: "સ્માર્ટ એલર્ટ",
    smartAlerts: "મહત્વપૂર્ણ યાદ અપાવણીઓ અને કૃષિ એલર્ટ મેળવો.",
    smartAlertsText: "ઉપલબ્ધ નથી",
    setupAlerts: "ઉપલબ્ધ નથી",
    farmManagement: "ઉપલબ્ધ નથી",
    manageFarms: "ઉપલબ્ધ નથી",
    addNewFarm: "ઉપલબ્ધ નથી",
    noFarms: "ઉપલબ્ધ નથી",
    noFarmsText: "ઉપલબ્ધ નથી",
    addYourFirstFarm: "ઉપલબ્ધ નથી",
    updateFarm: "ઉપલબ્ધ નથી",
    createFarm: "ઉપલબ્ધ નથી",
    editFarm: "ઉપલબ્ધ નથી",
    close: "ઉપલબ્ધ નથી",
    farmName: "ઉપલબ્ધ નથી",
    farmNamePlaceholder: "ઉપલબ્ધ નથી",
    farmNameHelp: "ઉપલબ્ધ નથી",
    locationPlaceholder: "ઉપલબ્ધ નથી",
    farmArea: "ઉપલબ્ધ નથી",
    crop: "ઉપલબ્ધ નથી",
    selectCrop: "ઉપલબ્ધ નથી",
    irrigation: "ઉપલબ્ધ નથી",
    selectIrrigation: "ઉપલબ્ધ નથી",
    plantingDate: "ઉપલબ્ધ નથી",
    soilType: "માટીની જાત",
    cancel: "ઉપલબ્ધ નથી",
    saveFarm: "ઉપલબ્ધ નથી",
    saveChanges: "ઉપલબ્ધ નથી",
    locationLabel: "ઉપલબ્ધ નથી",
    areaLabel: "ઉપલબ્ધ નથી",
    cropLabel: "ઉપલબ્ધ નથી",
    irrigationLabel: "ઉપલબ્ધ નથી",
    plantingDateLabel: "ઉપલબ્ધ નથી",
    notSelected: "ઉપલબ્ધ નથી",
    notSet: "ઉપલબ્ધ નથી",
    viewCropPlan: "ઉપલબ્ધ નથી",
    comingSoon: "ઉપલબ્ધ નથી",
    backDashboard: "ઉપલબ્ધ નથી",
    language: "भाषा",
    theme: "थीम",
    lightTheme: "लाइट",
    darkTheme: "डार्क",
    latitude: "अक्षांश",
    longitude: "देशांतर",
    useCurrentLocation: "वर्तमान स्थान का उपयोग करें",
    detectingLocation: "स्थान खोजा जा रहा है...",
    locationDetected: "स्थान मिल गया",
    locationPermissionDenied: "स्थान अनुमति नहीं मिली",
    locationUnavailable: "स्थान नहीं मिल सका",
    locationCoordinates: "निर्देशांक",
    village: "गाँव / स्थान",
    mandal: "मंडल",
    district: "जिला",
    state: "राज्य",
    openAIAssistant: "AI सहायक खोलें",
    aiFarmingAssistant: "AI कृषि सहायक",
    intelligentAgricultureAssistant: "आपका बुद्धिमान कृषि सहायक",
    helloFarmer: "नमस्ते किसान! 👋",
    aiWelcomeText: "मैं AYVAM AI हूँ। अपने खेत, फसल, मौसम या कृषि के बारे में पूछें।",
    cropRecommendationShort: "फसल सुझाव",
    weatherAdvice: "मौसम सलाह",
    diseaseHelp: "रोग सहायता",
    irrigationAdvice: "सिंचाई सलाह",
    voiceAssistant: "वॉयस सहायक",
    voiceComingSoon: "वॉयस AI अगले चरण में जुड़ेगा।",
    askAnything: "AYVAM AI से कुछ भी पूछें...",
    aiDisclaimer: "AI से गलती हो सकती है। महत्वपूर्ण कृषि निर्णयों को कृषि विशेषज्ञ से सत्यापित करें।",
    mandalPlaceholder: "मंडल / उप-जिला",
    latitudePlaceholder: "उदा. 16.7375",
    longitudePlaceholder: "उदा. 78.4867",
    acres: "एकड़",
    rice: "चावल",
    cotton: "कपास",
    maize: "मक्का",
    chilli: "मिर्च",
    groundnut: "मूंगफली",
    soybean: "सोयाबीन",
    turmeric: "हल्दी",
    other: "अन्य",
    drip: "ड्रिप",
    sprinkler: "स्प्रिंकलर",
    borewell: "बोरवेल",
    canal: "नहर",
    rainfed: "वर्षा आधारित",
    enterFarmName: "कृपया खेत का नाम दर्ज करें।",
    confirmDelete: "क्या आप इस खेत को हटाना चाहते हैं?",
    responseUnavailable: "उत्तर उपलब्ध नहीं है।",
    backendFailed: "बैकएंड अनुरोध विफल हुआ।",
    backendConnectionError: "AYVAM AI बैकएंड से कनेक्ट नहीं हो सका। बैकएंड सर्वर चल रहा है यह सुनिश्चित करें।",
    delete: "हटाएं",
    farmer: "किसान",
    ayvamUser: "AYVAM उपयोगकर्ता",
    mainMenu: "मुख्य मेनू",
    sidebarCompanion: "आपका डिजिटल खेती साथी",
    askAI: "AI से पूछें",
    smartFarmingFuture: "बेहतर भविष्य के लिए स्मार्ट खेती",
  },
  hi: {
    dashboard: "डैशबोर्ड",
    aiAssistant: "AI सहायक",
    myFarms: "मेरे खेत",
    cropAI: "फसल AI",
    disease: "रोग पहचान",
    weather: "मौसम",
    fertilizer: "उर्वरक गाइड",
    alerts: "स्मार्ट अलर्ट",
    welcome: "स्वागत है",
    goodMorning: "सुप्रभात किसान!",

    goodAfternoon: "शुभ दोपहर किसान!",

    goodEvening: "शुभ संध्या किसान!",

    goodNight: "शुभ रात्रि किसान!",
    farmLocation: "खेत का स्थान",
    addLocation: "स्थान जोड़ें",
    aiFarming: "AI आधारित खेती",
    growSmarter: "स्मार्ट खेती करें।",
    farmBetter: "बेहतर खेती करें।",
    heroText: "AYVAM AI कृत्रिम बुद्धिमत्ता, खेत के डेटा और कृषि जानकारी से बेहतर खेती के निर्णय लेने में मदद करता है।",
    cropRecommendation: "फसल सुझाव",
    farmOverview: "खेत का विवरण",
    currentPlan: "वर्तमान फसल योजना",
    viewAll: "सभी देखें",
    activeFarms: "सक्रिय खेत",
    farmsRegistered: "खेत पंजीकृत",
    cropCalendar: "फसल कैलेंडर",
    cropLibrary: "कीट और रोग पुस्तकालय",
    communityForum: "किसान चौपाल",
    mandiPrices: "मंडी भाव",
    sprayIrrigation: "छिड़काव और सिंचाई",
    profitCalculator: "लाभ कैलकुलेटर",

    addFirstFarm: "पहला खेत जोड़ें",
    totalArea: "कुल क्षेत्रफल",
    combinedArea: "कुल खेत क्षेत्रफल",
    currentCrop: "वर्तमान फसल",
    fromFarmPlan: "आपकी खेत योजना से",
    startCropPlan: "फसल योजना शुरू करें",
    aiStatus: "AI स्थिति",
    ready: "तैयार",
    farmDataAvailable: "आपके खेत का डेटा उपलब्ध है",
    waitingFarmData: "व्यक्तिगत AI सुझावों के लिए खेत जोड़ें",
    whatCanAI: "AYVAM AI क्या कर सकता है?",
    digitalAssistant: "आपका डिजिटल कृषि सहायक",
    cropRecommendationTitle: "फसल सुझाव",
    cropRecommendationText: "आपके खेत की स्थिति के आधार पर AI फसल सुझाव प्राप्त करें।",
    explore: "देखें",
    diseaseTitle: "रोग पहचान",
    diseaseText: "फसल की तस्वीर अपलोड करके संभावित रोग पहचानें।",
    uploadImage: "तस्वीर अपलोड करें",
    weatherTitle: "मौसम जानकारी",
    weatherText: "बेहतर कृषि निर्णयों के लिए मौसम की जानकारी का उपयोग करें।",
    checkWeather: "मौसम देखें",
    fertilizerTitle: "उर्वरक गाइड",
    fertilizerText: "उर्वरक उपयोग और फसल पोषण के बारे में मार्गदर्शन पाएं।",
    viewGuide: "गाइड देखें",
    smartAlerts: "स्मार्ट अलर्ट",
    smartAlertsText: "महत्वपूर्ण रिमाइंडर और कृषि अलर्ट प्राप्त करें।",
    setupAlerts: "अलर्ट सेट करें",
    farmManagement: "खेत प्रबंधन",
    manageFarms: "अपने खेत और फसल की जानकारी प्रबंधित करें",
    addNewFarm: "नया खेत जोड़ें",
    noFarms: "अभी तक कोई खेत नहीं जोड़ा गया",
    noFarmsText: "व्यक्तिगत कृषि जानकारी के लिए अपना पहला खेत जोड़ें।",
    addYourFirstFarm: "अपना पहला खेत जोड़ें",
    updateFarm: "अपने खेत की जानकारी अपडेट करें",
    createFarm: "नया खेत बनाएं",
    editFarm: "खेत संपादित करें",
    close: "बंद करें",
    farmName: "खेत का नाम",
    farmNamePlaceholder: "उदाहरण: माही फार्म",
    farmNameHelp: "आप अपने खेत को कोई भी नाम दे सकते हैं।",
    locationPlaceholder: "उदाहरण: महबूबनगर, तेलंगाना",
    farmArea: "खेत का क्षेत्रफल",
    crop: "फसल",
    selectCrop: "फसल चुनें",
    irrigation: "सिंचाई",
    selectIrrigation: "सिंचाई चुनें",
    plantingDate: "बुवाई की तारीख",
    soilType: "मिट्टी का प्रकार",
    cancel: "रद्द करें",
    saveFarm: "खेत सेव करें",
    saveChanges: "परिवर्तन सेव करें",
    locationLabel: "स्थान",
    areaLabel: "क्षेत्रफल",
    cropLabel: "फसल",
    irrigationLabel: "सिंचाई",
    plantingDateLabel: "बुवाई की तारीख",
    notSelected: "चयन नहीं किया",
    notSet: "सेट नहीं किया",
    viewCropPlan: "फसल AI योजना देखें",
    comingSoon: "यह सुविधा जल्द उपलब्ध होगी।",
    backDashboard: "डैशबोर्ड पर वापस जाएं",
    language: "भाषा",
    theme: "थीम",
    lightTheme: "लाइट",
    darkTheme: "डार्क",
    latitude: "अक्षांश",
    longitude: "देशांतर",
    useCurrentLocation: "वर्तमान स्थान का उपयोग करें",
    detectingLocation: "स्थान खोजा जा रहा है...",
    locationDetected: "स्थान मिल गया",
    locationPermissionDenied: "स्थान अनुमति नहीं मिली",
    locationUnavailable: "स्थान नहीं मिल सका",
    locationCoordinates: "निर्देशांक",
    village: "गाँव / स्थान",
    mandal: "मंडल",
    district: "जिला",
    state: "राज्य",
    openAIAssistant: "AI सहायक खोलें",
    aiFarmingAssistant: "AI कृषि सहायक",
    intelligentAgricultureAssistant: "आपका बुद्धिमान कृषि सहायक",
    helloFarmer: "नमस्ते किसान! 👋",
    aiWelcomeText: "मैं AYVAM AI हूँ। अपने खेत, फसल, मौसम या कृषि के बारे में पूछें।",
    cropRecommendationShort: "फसल सुझाव",
    weatherAdvice: "मौसम सलाह",
    diseaseHelp: "रोग सहायता",
    irrigationAdvice: "सिंचाई सलाह",
    voiceAssistant: "वॉयस सहायक",
    voiceComingSoon: "वॉयस AI अगले चरण में जुड़ेगा।",
    askAnything: "AYVAM AI से कुछ भी पूछें...",
    aiDisclaimer: "AI से गलती हो सकती है। महत्वपूर्ण कृषि निर्णयों को कृषि विशेषज्ञ से सत्यापित करें।",
    mandalPlaceholder: "मंडल / उप-जिला",
    latitudePlaceholder: "उदा. 16.7375",
    longitudePlaceholder: "उदा. 78.4867",
    acres: "एकड़",
    rice: "चावल",
    cotton: "कपास",
    maize: "मक्का",
    chilli: "मिर्च",
    groundnut: "मूंगफली",
    soybean: "सोयाबीन",
    turmeric: "हल्दी",
    other: "अन्य",
    drip: "ड्रिप",
    sprinkler: "स्प्रिंकलर",
    borewell: "बोरवेल",
    canal: "नहर",
    rainfed: "वर्षा आधारित",
    enterFarmName: "कृपया खेत का नाम दर्ज करें।",
    confirmDelete: "क्या आप इस खेत को हटाना चाहते हैं?",
    responseUnavailable: "उत्तर उपलब्ध नहीं है।",
    backendFailed: "बैकएंड अनुरोध विफल हुआ।",
    backendConnectionError: "AYVAM AI बैकएंड से कनेक्ट नहीं हो सका। बैकएंड सर्वर चल रहा है यह सुनिश्चित करें।",
    delete: "हटाएं",
    farmer: "किसान",
    ayvamUser: "AYVAM उपयोगकर्ता",
    mainMenu: "मुख्य मेनू",
    sidebarCompanion: "आपका डिजिटल खेती साथी",
    askAI: "AI से पूछें",
    smartFarmingFuture: "बेहतर भविष्य के लिए स्मार्ट खेती",
  },
  kn: {
    dashboard: "ಡ್ಯಾಶ್‌ಬೋರ್ಡ್",
    aiAssistant: "AI ಸಹಾಯಕ",
    myFarms: "ನನ್ನ ಹೊಲಗಳು",
    cropAI: "ಬೆಳೆ AI",
    disease: "ರೋಗ ಪತ್ತೆ",
    weather: "ಹವಾಮಾನ",
    fertilizer: "ರಸಗೊಬ್ಬರ ಮಾರ್ಗದರ್ಶಿ",
    alerts: "ಸ್ಮಾರ್ಟ್ ಎಚ್ಚರಿಕೆಗಳು",
    welcome: "ಸ್ವಾಗತ",
    goodMorning: "ಶುಭೋದಯ ರೈತರೇ!",

    goodAfternoon: "ಶುಭ ಮಧ್ಯಾಹ್ನ ರೈತರೇ!",

    goodEvening: "ಶುಭ ಸಂಜೆ ರೈತರೇ!",

    goodNight: "ಶುಭ ರಾತ್ರಿ ರೈತರೇ!",
    farmLocation: "ಹೊಲದ ಸ್ಥಳ",
    addLocation: "ಸ್ಥಳ ಸೇರಿಸಿ",
    aiFarming: "AI ಆಧಾರಿತ ಕೃಷಿ",
    growSmarter: "ಚತುರವಾಗಿ ಬೆಳೆಸಿ.",
    farmBetter: "ಉತ್ತಮ ಕೃಷಿ ಮಾಡಿ.",
    heroText: "ಬೆಳೆ ಶಿಫಾರಸು",
    cropRecommendation: "ಹೊಲದ ವಿವರ",
    farmOverview: "ಪ್ರಸ್ತುತ ಬೆಳೆ ಯೋಜನೆ",
    currentPlan: "ಎಲ್ಲವನ್ನೂ ನೋಡಿ",
    viewAll: "ಸಕ್ರಿಯ ಹೊಲಗಳು",
    activeFarms: "ನೋಂದಾಯಿತ ಹೊಲಗಳು",
    farmsRegistered: "ಮೊದಲ ಹೊಲ ಸೇರಿಸಿ",
    addFirstFarm: "ಒಟ್ಟು ವಿಸ್ತೀರ್ಣ",
    totalArea: "ಒಟ್ಟು ಹೊಲದ ವಿಸ್ತೀರ್ಣ",
    combinedArea: "ಪ್ರಸ್ತುತ ಬೆಳೆ",
    currentCrop: "ನಿಮ್ಮ ಹೊಲ ಯೋಜನೆಯಿಂದ",
    fromFarmPlan: "ಬೆಳೆ ಯೋಜನೆ ಪ್ರಾರಂಭಿಸಿ",
    startCropPlan: "AI ಸ್ಥಿತಿ",
    aiStatus: "ಸಿದ್ಧ",
    ready: "ನಿಮ್ಮ ಹೊಲದ ಮಾಹಿತಿ ಲಭ್ಯವಿದೆ",
    farmDataAvailable: "ವೈಯಕ್ತಿಕ AI ಸಲಹೆಗಾಗಿ ಹೊಲ ಸೇರಿಸಿ",
    waitingFarmData: "AYVAM AI ಏನು ಮಾಡಬಹುದು?",
    whatCanAI: "ನಿಮ್ಮ ಡಿಜಿಟಲ್ ಕೃಷಿ ಸಹಾಯಕ",
    digitalAssistant: "ಬೆಳೆ ಶಿಫಾರಸು",
    cropRecommendationTitle: "ಹೊಲದ ಪರಿಸ್ಥಿತಿಯ ಆಧಾರದ ಮೇಲೆ AI ಬೆಳೆ ಸಲಹೆ ಪಡೆಯಿರಿ.",
    cropRecommendationText: "ನೋಡಿ",
    explore: "ರೋಗ ಪತ್ತೆ",
    diseaseTitle: "ಬೆಳೆಯ ಚಿತ್ರವನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ಸಂಭವನೀಯ ರೋಗಗಳನ್ನು ಗುರುತಿಸಿ.",
    diseaseText: "ಚಿತ್ರ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ",
    uploadImage: "ಹವಾಮಾನ ಮಾಹಿತಿ",
    weatherTitle: "ಉತ್ತಮ ಕೃಷಿ ನಿರ್ಧಾರಗಳಿಗೆ ಹವಾಮಾನ ಮಾಹಿತಿಯನ್ನು ಬಳಸಿ.",
    weatherText: "ಹವಾಮಾನ ನೋಡಿ",
    checkWeather: "ರಸಗೊಬ್ಬರ ಮಾರ್ಗದರ್ಶಿ",
    fertilizerTitle: "ರಸಗೊಬ್ಬರ ಬಳಕೆ ಮತ್ತು ಬೆಳೆ ಪೋಷಣೆಯ ಕುರಿತು ಮಾರ್ಗದರ್ಶನ ಪಡೆಯಿರಿ.",
    fertilizerText: "ಮಾರ್ಗದರ್ಶಿ ನೋಡಿ",
    viewGuide: "ಸ್ಮಾರ್ಟ್ ಎಚ್ಚರಿಕೆಗಳು",
    smartAlerts: "ಮುಖ್ಯ ಜ್ಞಾಪನೆಗಳು ಮತ್ತು ಕೃಷಿ ಎಚ್ಚರಿಕೆಗಳನ್ನು ಪಡೆಯಿರಿ.",
    smartAlertsText: "ಲಭ್ಯವಿಲ್ಲ",
    setupAlerts: "ಲಭ್ಯವಿಲ್ಲ",
    farmManagement: "ಲಭ್ಯವಿಲ್ಲ",
    manageFarms: "ಲಭ್ಯವಿಲ್ಲ",
    addNewFarm: "ಲಭ್ಯವಿಲ್ಲ",
    noFarms: "ಲಭ್ಯವಿಲ್ಲ",
    noFarmsText: "ಲಭ್ಯವಿಲ್ಲ",
    addYourFirstFarm: "ಲಭ್ಯವಿಲ್ಲ",
    updateFarm: "ಲಭ್ಯವಿಲ್ಲ",
    createFarm: "ಲಭ್ಯವಿಲ್ಲ",
    editFarm: "ಲಭ್ಯವಿಲ್ಲ",
    close: "ಲಭ್ಯವಿಲ್ಲ",
    farmName: "ಲಭ್ಯವಿಲ್ಲ",
    farmNamePlaceholder: "ಲಭ್ಯವಿಲ್ಲ",
    farmNameHelp: "ಲಭ್ಯವಿಲ್ಲ",
    locationPlaceholder: "ಲಭ್ಯವಿಲ್ಲ",
    farmArea: "ಲಭ್ಯವಿಲ್ಲ",
    crop: "ಲಭ್ಯವಿಲ್ಲ",
    selectCrop: "ಲಭ್ಯವಿಲ್ಲ",
    irrigation: "ಲಭ್ಯವಿಲ್ಲ",
    selectIrrigation: "ಲಭ್ಯವಿಲ್ಲ",
    plantingDate: "ಲಭ್ಯವಿಲ್ಲ",
    soilType: "ಮಣ್ಣಿನ ವಿಧ",
    cancel: "ಲಭ್ಯವಿಲ್ಲ",
    saveFarm: "ಲಭ್ಯವಿಲ್ಲ",
    saveChanges: "ಲಭ್ಯವಿಲ್ಲ",
    locationLabel: "ಲಭ್ಯವಿಲ್ಲ",
    areaLabel: "ಲಭ್ಯವಿಲ್ಲ",
    cropLabel: "ಲಭ್ಯವಿಲ್ಲ",
    irrigationLabel: "ಲಭ್ಯವಿಲ್ಲ",
    plantingDateLabel: "ಲಭ್ಯವಿಲ್ಲ",
    notSelected: "ಲಭ್ಯವಿಲ್ಲ",
    notSet: "ಲಭ್ಯವಿಲ್ಲ",
    viewCropPlan: "ಲಭ್ಯವಿಲ್ಲ",
    comingSoon: "ಲಭ್ಯವಿಲ್ಲ",
    backDashboard: "ಲಭ್ಯವಿಲ್ಲ",
    language: "ಭಾಷೆ",
    theme: "ಥೀಮ್",
    lightTheme: "ಲೈಟ್",
    darkTheme: "ಡಾರ್ಕ್",
    latitude: "ಅಕ್ಷಾಂಶ",
    longitude: "ರೇಖಾಂಶ",
    useCurrentLocation: "ಪ್ರಸ್ತುತ ಸ್ಥಳ ಬಳಸಿ",
    detectingLocation: "ಸ್ಥಳ ಪತ್ತೆಯಾಗುತ್ತಿದೆ...",
    locationDetected: "ಸ್ಥಳ ಪತ್ತೆಯಾಗಿದೆ",
    locationPermissionDenied: "ಸ್ಥಳ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ",
    locationUnavailable: "ಸ್ಥಳ ಪತ್ತೆಯಾಗಲಿಲ್ಲ",
    locationCoordinates: "ನಿರ್ದೇಶಾಂಕಗಳು",
    village: "ಗ್ರಾಮ / ಪ್ರದೇಶ",
    mandal: "ಮಂಡಲ",
    district: "ಜಿಲ್ಲೆ",
    state: "ರಾಜ್ಯ",
    openAIAssistant: "AI ಸಹಾಯಕ ತೆರೆಯಿರಿ",
    aiFarmingAssistant: "AI ಕೃಷಿ ಸಹಾಯಕ",
    intelligentAgricultureAssistant: "ನಿಮ್ಮ ಬುದ್ಧಿವಂತ ಕೃಷಿ ಸಹಾಯಕ",
    helloFarmer: "ನಮಸ್ಕಾರ ರೈತರೇ! 👋",
    aiWelcomeText: "ನಾನು AYVAM AI. ನಿಮ್ಮ ಹೊಲ, ಬೆಳೆ, ಹವಾಮಾನ ಅಥವಾ ಕೃಷಿಯ ಬಗ್ಗೆ ಕೇಳಿ.",
    cropRecommendationShort: "ಬೆಳೆ ಶಿಫಾರಸು",
    weatherAdvice: "ಹವಾಮಾನ ಸಲಹೆ",
    diseaseHelp: "ರೋಗ ಸಹಾಯ",
    irrigationAdvice: "ನೀರಾವರಿ ಸಲಹೆ",
    voiceAssistant: "ಧ್ವನಿ ಸಹಾಯಕ",
    voiceComingSoon: "ಧ್ವನಿ AI ಮುಂದಿನ ಹಂತದಲ್ಲಿ ಸಂಪರ್ಕಿಸಲಾಗುತ್ತದೆ.",
    askAnything: "AYVAM AIಗೆ ಏನನ್ನಾದರೂ ಕೇಳಿ...",
    aiDisclaimer: "AYVAM AI ತಪ್ಪು ಮಾಡಬಹುದು. ಮುಖ್ಯ ಕೃಷಿ ನಿರ್ಧಾರಗಳನ್ನು ತಜ್ಞರಿಂದ ಪರಿಶೀಲಿಸಿ.",
    mandalPlaceholder: "ಮಂಡಲ / ಉಪಜಿಲ್ಲೆ",
    latitudePlaceholder: "ಉದಾ. 16.7375",
    longitudePlaceholder: "ಉದಾ. 78.4867",
    acres: "ಎಕರೆ",
    rice: "ಅಕ್ಕಿ",
    cotton: "ಹತ್ತಿ",
    maize: "ಮೆಕ್ಕೆಜೋಳ",
    chilli: "ಮೆಣಸಿನಕಾಯಿ",
    groundnut: "ಕಡಲೆಕಾಯಿ",
    soybean: "ಸೋಯಾಬೀನ್",
    turmeric: "ಅರಿಶಿನ",
    other: "ಇತರೆ",
    drip: "ಡ್ರಿಪ್",
    sprinkler: "ಸ್ಪ್ರಿಂಕ್ಲರ್",
    borewell: "ಬೋರ್‌ವೆಲ್",
    canal: "ಕಾಲುವೆ",
    rainfed: "ಮಳೆಆಧಾರಿತ",
    enterFarmName: "ಹೊಲದ ಹೆಸರನ್ನು ನಮೂದಿಸಿ.",
    confirmDelete: "ಈ ಹೊಲವನ್ನು ಅಳಿಸಬೇಕೇ?",
    responseUnavailable: "ಉತ್ತರ ರಚಿಸಲಾಗಲಿಲ್ಲ.",
    backendFailed: "ಬ್ಯಾಕೆಂಡ್ ವಿನಂತಿ ವಿಫಲವಾಗಿದೆ.",
    backendConnectionError: "AYVAM AI ಬ್ಯಾಕೆಂಡ್‌ಗೆ ಸಂಪರ್ಕಿಸಲಾಗಲಿಲ್ಲ. ಸರ್ವರ್ ಚಾಲನೆಯಲ್ಲಿದೆಯೇ ನೋಡಿ.",
    delete: "ಅಳಿಸಿ",
    farmer: "ರೈತ",
    ayvamUser: "AYVAM ಬಳಕೆದಾರ",
    mainMenu: "ಮುಖ್ಯ ಮೆನು",
    sidebarCompanion: "ನಿಮ್ಮ ಡಿಜಿಟಲ್ ಕೃಷಿ ಸಂಗಾತಿ",
    askAI: "AI ಕೇಳಿ",
    smartFarmingFuture: "ಉತ್ತಮ ಭವಿಷ್ಯಕ್ಕಾಗಿ ಸ್ಮಾರ್ಟ್ ಕೃಷಿ",
  },
  ks: {
    dashboard: "ڈیش بورڈ",
    aiAssistant: "AI مددگار",
    myFarms: "مےٚ کھیت",
    cropAI: "فصل AI",
    disease: "بیماری شناخت",
    weather: "موسم",
    fertilizer: "کھاد رہنمائی",
    alerts: "سمارٹ الرٹ",
    welcome: "خوش آمدید",
    goodMorning: "صبح بخیر کسان!",

    goodAfternoon: "بہٕتر دوپہر، کسان!",

    goodEvening: "شام مبارک، کسان!",

    goodNight: "شب بخیر، کسان!",
    farmLocation: "کھیت جگہ",
    addLocation: "جگہ شامل کریں",
    aiFarming: "AI زرعی نظام",
    growSmarter: "سمجھداری سے اگاؤ۔",
    farmBetter: "بہتر کھیتی کرو۔",
    heroText: "فصل سفارش",
    cropRecommendation: "کھیت تفصیل",
    farmOverview: "موجودہ فصل منصوبہ",
    currentPlan: "سب دیکھو",
    viewAll: "فعال کھیت",
    activeFarms: "رجسٹر کھیت",
    farmsRegistered: "پہلا کھیت شامل کرو",
    addFirstFarm: "کل رقبہ",
    totalArea: "کل کھیت رقبہ",
    combinedArea: "موجودہ فصل",
    currentCrop: "تہند کھیت منصوبہ",
    fromFarmPlan: "فصل منصوبہ شروع کرو",
    startCropPlan: "AI حالت",
    aiStatus: "تیار",
    ready: "تہند کھیت معلومات دستیاب چھِ",
    farmDataAvailable: "ذاتی AI مشورہ خاطر کھیت شامل کرو",
    waitingFarmData: "AYVAM AI کیا کر سکتا؟",
    whatCanAI: "تہند ڈیجیٹل زرعی مددگار",
    digitalAssistant: "فصل سفارش",
    cropRecommendationTitle: "کھیت حالت مطابق AI فصل مشورہ حاصل کرو۔",
    cropRecommendationText: "دیکھو",
    explore: "بیماری شناخت",
    diseaseTitle: "فصل تصویر اپلوڈ کر کے بیماری پہچانو۔",
    diseaseText: "تصویر اپلوڈ کرو",
    uploadImage: "موسم معلومات",
    weatherTitle: "بہتر زرعی فیصلن خاطر موسم معلومات استعمال کرو۔",
    weatherText: "موسم دیکھو",
    checkWeather: "کھاد رہنمائی",
    fertilizerTitle: "کھاد استعمال تِہ فصل غذائیت بارے رہنمائی حاصل کرو۔",
    fertilizerText: "رہنمائی دیکھو",
    viewGuide: "سمارٹ الرٹ",
    smartAlerts: "اہم یاد دہانی تِہ زرعی الرٹ حاصل کرو۔",
    smartAlertsText: "دستیاب چھِ نَہ",
    setupAlerts: "دستیاب چھِ نَہ",
    farmManagement: "دستیاب چھِ نَہ",
    manageFarms: "دستیاب چھِ نَہ",
    addNewFarm: "دستیاب چھِ نَہ",
    noFarms: "دستیاب چھِ نَہ",
    noFarmsText: "دستیاب چھِ نَہ",
    addYourFirstFarm: "دستیاب چھِ نَہ",
    updateFarm: "دستیاب چھِ نَہ",
    createFarm: "دستیاب چھِ نَہ",
    editFarm: "دستیاب چھِ نَہ",
    close: "دستیاب چھِ نَہ",
    farmName: "دستیاب چھِ نَہ",
    farmNamePlaceholder: "دستیاب چھِ نَہ",
    farmNameHelp: "دستیاب چھِ نَہ",
    locationPlaceholder: "دستیاب چھِ نَہ",
    farmArea: "دستیاب چھِ نَہ",
    crop: "دستیاب چھِ نَہ",
    selectCrop: "دستیاب چھِ نَہ",
    irrigation: "دستیاب چھِ نَہ",
    selectIrrigation: "دستیاب چھِ نَہ",
    plantingDate: "دستیاب چھِ نَہ",
    soilType: "مٹیٕچ قٕسم",
    cancel: "دستیاب چھِ نَہ",
    saveFarm: "دستیاب چھِ نَہ",
    saveChanges: "دستیاب چھِ نَہ",
    locationLabel: "دستیاب چھِ نَہ",
    areaLabel: "دستیاب چھِ نَہ",
    cropLabel: "دستیاب چھِ نَہ",
    irrigationLabel: "دستیاب چھِ نَہ",
    plantingDateLabel: "دستیاب چھِ نَہ",
    notSelected: "دستیاب چھِ نَہ",
    notSet: "دستیاب چھِ نَہ",
    viewCropPlan: "دستیاب چھِ نَہ",
    comingSoon: "دستیاب چھِ نَہ",
    backDashboard: "دستیاب چھِ نَہ",
    language: "भाषा",
    theme: "थीम",
    lightTheme: "लाइट",
    darkTheme: "डार्क",
    latitude: "अक्षांश",
    longitude: "देशांतर",
    useCurrentLocation: "वर्तमान स्थान का उपयोग करें",
    detectingLocation: "स्थान खोजा जा रहा है...",
    locationDetected: "स्थान मिल गया",
    locationPermissionDenied: "स्थान अनुमति नहीं मिली",
    locationUnavailable: "स्थान नहीं मिल सका",
    locationCoordinates: "निर्देशांक",
    village: "गाँव / स्थान",
    mandal: "मंडल",
    district: "जिला",
    state: "राज्य",
    openAIAssistant: "AI सहायक खोलें",
    aiFarmingAssistant: "AI कृषि सहायक",
    intelligentAgricultureAssistant: "आपका बुद्धिमान कृषि सहायक",
    helloFarmer: "नमस्ते किसान! 👋",
    aiWelcomeText: "मैं AYVAM AI हूँ। अपने खेत, फसल, मौसम या कृषि के बारे में पूछें।",
    cropRecommendationShort: "फसल सुझाव",
    weatherAdvice: "मौसम सलाह",
    diseaseHelp: "रोग सहायता",
    irrigationAdvice: "सिंचाई सलाह",
    voiceAssistant: "वॉयस सहायक",
    voiceComingSoon: "वॉयस AI अगले चरण में जुड़ेगा।",
    askAnything: "AYVAM AI से कुछ भी पूछें...",
    aiDisclaimer: "AI से गलती हो सकती है। महत्वपूर्ण कृषि निर्णयों को कृषि विशेषज्ञ से सत्यापित करें।",
    mandalPlaceholder: "मंडल / उप-जिला",
    latitudePlaceholder: "उदा. 16.7375",
    longitudePlaceholder: "उदा. 78.4867",
    acres: "एकड़",
    rice: "चावल",
    cotton: "कपास",
    maize: "मक्का",
    chilli: "मिर्च",
    groundnut: "मूंगफली",
    soybean: "सोयाबीन",
    turmeric: "हल्दी",
    other: "अन्य",
    drip: "ड्रिप",
    sprinkler: "स्प्रिंकलर",
    borewell: "बोरवेल",
    canal: "नहर",
    rainfed: "वर्षा आधारित",
    enterFarmName: "कृपया खेत का नाम दर्ज करें।",
    confirmDelete: "क्या आप इस खेत को हटाना चाहते हैं?",
    responseUnavailable: "उत्तर उपलब्ध नहीं है।",
    backendFailed: "बैकएंड अनुरोध विफल हुआ।",
    backendConnectionError: "AYVAM AI बैकएंड से कनेक्ट नहीं हो सका। बैकएंड सर्वर चल रहा है यह सुनिश्चित करें।",
    delete: "हटाएं",
    farmer: "किसान",
    ayvamUser: "AYVAM उपयोगकर्ता",
    mainMenu: "मुख्य मेनू",
    sidebarCompanion: "आपका डिजिटल खेती साथी",
    askAI: "AI से पूछें",
    smartFarmingFuture: "बेहतर भविष्य के लिए स्मार्ट खेती",
  },
  kok: {
    dashboard: "डॅशबोर्ड",
    aiAssistant: "AI सहाय्यक",
    myFarms: "म्हजीं शेतां",
    cropAI: "पीक AI",
    disease: "रोग ओळख",
    weather: "हवामान",
    fertilizer: "खत मार्गदर्शक",
    alerts: "स्मार्ट इशारे",
    welcome: "येवकार",
    goodMorning: "शुभ सकाळ शेतकऱ्या!",

    goodAfternoon: "देव बरे दुपार शेतकारा!",

    goodEvening: "देव बरे सांज शेतकारा!",

    goodNight: "देव बरे रात शेतकारा!",
    farmLocation: "शेताची जागो",
    addLocation: "जागो जोडात",
    aiFarming: "AI आधारीत शेती",
    growSmarter: "हुशारीन पिकयात.",
    farmBetter: "चड बरी शेती करात.",
    heroText: "पीक शिफारस",
    cropRecommendation: "शेताची माहिती",
    farmOverview: "सद्य पीक योजना",
    currentPlan: "सगळें पळोयात",
    viewAll: "सक्रिय शेतां",
    activeFarms: "नोंद केल्ले शेतां",
    farmsRegistered: "पयलें शेत जोडात",
    addFirstFarm: "एकूण क्षेत्रफळ",
    totalArea: "एकूण शेत क्षेत्रफळ",
    combinedArea: "सद्य पीक",
    currentCrop: "तुमच्या शेत योजनेतल्यान",
    fromFarmPlan: "पीक योजना सुरू करात",
    startCropPlan: "AI स्थिती",
    aiStatus: "तयार",
    ready: "तुमची शेत माहिती उपलब्ध आसा",
    farmDataAvailable: "वैयक्तिक AI सल्ल्या खातीर शेत जोडात",
    waitingFarmData: "AYVAM AI कितें करूंक शकता?",
    whatCanAI: "तुमचो डिजिटल शेती सहाय्यक",
    digitalAssistant: "पीक शिफारस",
    cropRecommendationTitle: "शेताच्या स्थिती प्रमाणे AI पीक सल्लो मेळयात.",
    cropRecommendationText: "पळोयात",
    explore: "रोग ओळख",
    diseaseTitle: "पिकाची प्रतिमा अपलोड करून रोग ओळखात.",
    diseaseText: "प्रतिमा अपलोड करात",
    uploadImage: "हवामान माहिती",
    weatherTitle: "बरी शेती निर्णयां खातीर हवामान माहिती वापरात.",
    weatherText: "हवामान पळोयात",
    checkWeather: "खत मार्गदर्शक",
    fertilizerTitle: "खत वापर आनी पीक पोषणाबद्दल मार्गदर्शन मेळयात.",
    fertilizerText: "मार्गदर्शक पळोयात",
    viewGuide: "स्मार्ट इशारे",
    smartAlerts: "महत्त्वाचे स्मरण आनी शेती इशारे मेळयात.",
    smartAlertsText: "उपलब्ध ना",
    setupAlerts: "उपलब्ध ना",
    farmManagement: "उपलब्ध ना",
    manageFarms: "उपलब्ध ना",
    addNewFarm: "उपलब्ध ना",
    noFarms: "उपलब्ध ना",
    noFarmsText: "उपलब्ध ना",
    addYourFirstFarm: "उपलब्ध ना",
    updateFarm: "उपलब्ध ना",
    createFarm: "उपलब्ध ना",
    editFarm: "उपलब्ध ना",
    close: "उपलब्ध ना",
    farmName: "उपलब्ध ना",
    farmNamePlaceholder: "उपलब्ध ना",
    farmNameHelp: "उपलब्ध ना",
    locationPlaceholder: "उपलब्ध ना",
    farmArea: "उपलब्ध ना",
    crop: "उपलब्ध ना",
    selectCrop: "उपलब्ध ना",
    irrigation: "उपलब्ध ना",
    selectIrrigation: "उपलब्ध ना",
    plantingDate: "उपलब्ध ना",
    soilType: "मातीचो प्रकार",
    cancel: "उपलब्ध ना",
    saveFarm: "उपलब्ध ना",
    saveChanges: "उपलब्ध ना",
    locationLabel: "उपलब्ध ना",
    areaLabel: "उपलब्ध ना",
    cropLabel: "उपलब्ध ना",
    irrigationLabel: "उपलब्ध ना",
    plantingDateLabel: "उपलब्ध ना",
    notSelected: "उपलब्ध ना",
    notSet: "उपलब्ध ना",
    viewCropPlan: "उपलब्ध ना",
    comingSoon: "उपलब्ध ना",
    backDashboard: "उपलब्ध ना",
    language: "भाषा",
    theme: "थीम",
    lightTheme: "लाइट",
    darkTheme: "डार्क",
    latitude: "अक्षांश",
    longitude: "देशांतर",
    useCurrentLocation: "वर्तमान स्थान का उपयोग करें",
    detectingLocation: "स्थान खोजा जा रहा है...",
    locationDetected: "स्थान मिल गया",
    locationPermissionDenied: "स्थान अनुमति नहीं मिली",
    locationUnavailable: "स्थान नहीं मिल सका",
    locationCoordinates: "निर्देशांक",
    village: "गाँव / स्थान",
    mandal: "मंडल",
    district: "जिला",
    state: "राज्य",
    openAIAssistant: "AI सहायक खोलें",
    aiFarmingAssistant: "AI कृषि सहायक",
    intelligentAgricultureAssistant: "आपका बुद्धिमान कृषि सहायक",
    helloFarmer: "नमस्ते किसान! 👋",
    aiWelcomeText: "मैं AYVAM AI हूँ। अपने खेत, फसल, मौसम या कृषि के बारे में पूछें।",
    cropRecommendationShort: "फसल सुझाव",
    weatherAdvice: "मौसम सलाह",
    diseaseHelp: "रोग सहायता",
    irrigationAdvice: "सिंचाई सलाह",
    voiceAssistant: "वॉयस सहायक",
    voiceComingSoon: "वॉयस AI अगले चरण में जुड़ेगा।",
    askAnything: "AYVAM AI से कुछ भी पूछें...",
    aiDisclaimer: "AI से गलती हो सकती है। महत्वपूर्ण कृषि निर्णयों को कृषि विशेषज्ञ से सत्यापित करें।",
    mandalPlaceholder: "मंडल / उप-जिला",
    latitudePlaceholder: "उदा. 16.7375",
    longitudePlaceholder: "उदा. 78.4867",
    acres: "एकड़",
    rice: "चावल",
    cotton: "कपास",
    maize: "मक्का",
    chilli: "मिर्च",
    groundnut: "मूंगफली",
    soybean: "सोयाबीन",
    turmeric: "हल्दी",
    other: "अन्य",
    drip: "ड्रिप",
    sprinkler: "स्प्रिंकलर",
    borewell: "बोरवेल",
    canal: "नहर",
    rainfed: "वर्षा आधारित",
    enterFarmName: "कृपया खेत का नाम दर्ज करें।",
    confirmDelete: "क्या आप इस खेत को हटाना चाहते हैं?",
    responseUnavailable: "उत्तर उपलब्ध नहीं है।",
    backendFailed: "बैकएंड अनुरोध विफल हुआ।",
    backendConnectionError: "AYVAM AI बैकएंड से कनेक्ट नहीं हो सका। बैकएंड सर्वर चल रहा है यह सुनिश्चित करें।",
    delete: "हटाएं",
    farmer: "किसान",
    ayvamUser: "AYVAM उपयोगकर्ता",
    mainMenu: "मुख्य मेनू",
    sidebarCompanion: "आपका डिजिटल खेती साथी",
    askAI: "AI से पूछें",
    smartFarmingFuture: "बेहतर भविष्य के लिए स्मार्ट खेती",
  },
  mai: {
    dashboard: "डैशबोर्ड",
    aiAssistant: "AI सहायक",
    myFarms: "हमर खेत",
    cropAI: "फसल AI",
    disease: "रोग पहचान",
    weather: "मौसम",
    fertilizer: "खाद मार्गदर्शिका",
    alerts: "स्मार्ट अलर्ट",
    welcome: "स्वागत",
    goodMorning: "सुप्रभात किसान!",

    goodAfternoon: "शुभ अपराह्न किसान!",

    goodEvening: "शुभ साँझ किसान!",

    goodNight: "शुभ रात्रि किसान!",
    farmLocation: "खेतक स्थान",
    addLocation: "स्थान जोड़ू",
    aiFarming: "AI आधारित खेती",
    growSmarter: "बुद्धिमानी सँ उपजाउ।",
    farmBetter: "बेसी नीक खेती करू।",
    heroText: "फसल सुझाव",
    cropRecommendation: "खेतक विवरण",
    farmOverview: "वर्तमान फसल योजना",
    currentPlan: "सभ देखू",
    viewAll: "सक्रिय खेत",
    activeFarms: "पंजीकृत खेत",
    farmsRegistered: "पहिल खेत जोड़ू",
    addFirstFarm: "कुल क्षेत्रफल",
    totalArea: "कुल खेत क्षेत्रफल",
    combinedArea: "वर्तमान फसल",
    currentCrop: "अहाँक खेत योजनासँ",
    fromFarmPlan: "फसल योजना शुरू करू",
    startCropPlan: "AI स्थिति",
    aiStatus: "तैयार",
    ready: "अहाँक खेतक डेटा उपलब्ध अछि",
    farmDataAvailable: "व्यक्तिगत AI सुझाव लेल खेत जोड़ू",
    waitingFarmData: "AYVAM AI की कऽ सकैत अछि?",
    whatCanAI: "अहाँक डिजिटल कृषि सहायक",
    digitalAssistant: "फसल सुझाव",
    cropRecommendationTitle: "खेतक स्थिति अनुसार AI फसल सुझाव लिअ।",
    cropRecommendationText: "देखू",
    explore: "रोग पहचान",
    diseaseTitle: "फसलक फोटो अपलोड कऽ संभावित रोग चिन्हू।",
    diseaseText: "फोटो अपलोड करू",
    uploadImage: "मौसम जानकारी",
    weatherTitle: "बेहतर कृषि निर्णय लेल मौसम जानकारी उपयोग करू।",
    weatherText: "मौसम देखू",
    checkWeather: "खाद मार्गदर्शिका",
    fertilizerTitle: "खाद उपयोग आ फसल पोषणक बारे मार्गदर्शन लिअ।",
    fertilizerText: "गाइड देखू",
    viewGuide: "स्मार्ट अलर्ट",
    smartAlerts: "जरूरी याद दिलाबै वाला सूचना आ कृषि अलर्ट पाउ।",
    smartAlertsText: "उपलब्ध नहि",
    setupAlerts: "उपलब्ध नहि",
    farmManagement: "उपलब्ध नहि",
    manageFarms: "उपलब्ध नहि",
    addNewFarm: "उपलब्ध नहि",
    noFarms: "उपलब्ध नहि",
    noFarmsText: "उपलब्ध नहि",
    addYourFirstFarm: "उपलब्ध नहि",
    updateFarm: "उपलब्ध नहि",
    createFarm: "उपलब्ध नहि",
    editFarm: "उपलब्ध नहि",
    close: "उपलब्ध नहि",
    farmName: "उपलब्ध नहि",
    farmNamePlaceholder: "उपलब्ध नहि",
    farmNameHelp: "उपलब्ध नहि",
    locationPlaceholder: "उपलब्ध नहि",
    farmArea: "उपलब्ध नहि",
    crop: "उपलब्ध नहि",
    selectCrop: "उपलब्ध नहि",
    irrigation: "उपलब्ध नहि",
    selectIrrigation: "उपलब्ध नहि",
    plantingDate: "उपलब्ध नहि",
    soilType: "माटिक प्रकार",
    cancel: "उपलब्ध नहि",
    saveFarm: "उपलब्ध नहि",
    saveChanges: "उपलब्ध नहि",
    locationLabel: "उपलब्ध नहि",
    areaLabel: "उपलब्ध नहि",
    cropLabel: "उपलब्ध नहि",
    irrigationLabel: "उपलब्ध नहि",
    plantingDateLabel: "उपलब्ध नहि",
    notSelected: "उपलब्ध नहि",
    notSet: "उपलब्ध नहि",
    viewCropPlan: "उपलब्ध नहि",
    comingSoon: "उपलब्ध नहि",
    backDashboard: "उपलब्ध नहि",
    language: "भाषा",
    theme: "थीम",
    lightTheme: "लाइट",
    darkTheme: "डार्क",
    latitude: "अक्षांश",
    longitude: "देशांतर",
    useCurrentLocation: "वर्तमान स्थान का उपयोग करें",
    detectingLocation: "स्थान खोजा जा रहा है...",
    locationDetected: "स्थान मिल गया",
    locationPermissionDenied: "स्थान अनुमति नहीं मिली",
    locationUnavailable: "स्थान नहीं मिल सका",
    locationCoordinates: "निर्देशांक",
    village: "गाँव / स्थान",
    mandal: "मंडल",
    district: "जिला",
    state: "राज्य",
    openAIAssistant: "AI सहायक खोलें",
    aiFarmingAssistant: "AI कृषि सहायक",
    intelligentAgricultureAssistant: "आपका बुद्धिमान कृषि सहायक",
    helloFarmer: "नमस्ते किसान! 👋",
    aiWelcomeText: "मैं AYVAM AI हूँ। अपने खेत, फसल, मौसम या कृषि के बारे में पूछें।",
    cropRecommendationShort: "फसल सुझाव",
    weatherAdvice: "मौसम सलाह",
    diseaseHelp: "रोग सहायता",
    irrigationAdvice: "सिंचाई सलाह",
    voiceAssistant: "वॉयस सहायक",
    voiceComingSoon: "वॉयस AI अगले चरण में जुड़ेगा।",
    askAnything: "AYVAM AI से कुछ भी पूछें...",
    aiDisclaimer: "AI से गलती हो सकती है। महत्वपूर्ण कृषि निर्णयों को कृषि विशेषज्ञ से सत्यापित करें।",
    mandalPlaceholder: "मंडल / उप-जिला",
    latitudePlaceholder: "उदा. 16.7375",
    longitudePlaceholder: "उदा. 78.4867",
    acres: "एकड़",
    rice: "चावल",
    cotton: "कपास",
    maize: "मक्का",
    chilli: "मिर्च",
    groundnut: "मूंगफली",
    soybean: "सोयाबीन",
    turmeric: "हल्दी",
    other: "अन्य",
    drip: "ड्रिप",
    sprinkler: "स्प्रिंकलर",
    borewell: "बोरवेल",
    canal: "नहर",
    rainfed: "वर्षा आधारित",
    enterFarmName: "कृपया खेत का नाम दर्ज करें।",
    confirmDelete: "क्या आप इस खेत को हटाना चाहते हैं?",
    responseUnavailable: "उत्तर उपलब्ध नहीं है।",
    backendFailed: "बैकएंड अनुरोध विफल हुआ।",
    backendConnectionError: "AYVAM AI बैकएंड से कनेक्ट नहीं हो सका। बैकएंड सर्वर चल रहा है यह सुनिश्चित करें।",
    delete: "हटाएं",
    farmer: "किसान",
    ayvamUser: "AYVAM उपयोगकर्ता",
    mainMenu: "मुख्य मेनू",
    sidebarCompanion: "आपका डिजिटल खेती साथी",
    askAI: "AI से पूछें",
    smartFarmingFuture: "बेहतर भविष्य के लिए स्मार्ट खेती",
  },
  ml: {
    dashboard: "ഡാഷ്ബോർഡ്",
    aiAssistant: "AI സഹായി",
    myFarms: "എന്റെ കൃഷിയിടങ്ങൾ",
    cropAI: "വിള AI",
    disease: "രോഗ നിർണയം",
    weather: "കാലാവസ്ഥ",
    fertilizer: "വള മാർഗ്ഗനിർദ്ദേശം",
    alerts: "സ്മാർട്ട് അലർട്ടുകൾ",
    welcome: "സ്വാഗതം",
    goodMorning: "സുപ്രഭാതം കർഷകരേ!",

    goodAfternoon: "ശുഭ ഉച്ചയ്ക്ക് കർഷകരേ!",

    goodEvening: "ശുഭ സായാഹ്നം കർഷകരേ!",

    goodNight: "ശുഭ രാത്രി കർഷകരേ!",
    farmLocation: "കൃഷിയിടത്തിന്റെ സ്ഥലം",
    addLocation: "സ്ഥലം ചേർക്കുക",
    aiFarming: "AI അധിഷ്ഠിത കൃഷി",
    growSmarter: "ബുദ്ധിപൂർവ്വം കൃഷി ചെയ്യൂ.",
    farmBetter: "മികച്ച കൃഷി ചെയ്യൂ.",
    heroText: "വിള ശുപാർശ",
    cropRecommendation: "കൃഷിയിട വിവരങ്ങൾ",
    farmOverview: "നിലവിലെ വിള പദ്ധതി",
    currentPlan: "എല്ലാം കാണുക",
    viewAll: "സജീവ കൃഷിയിടങ്ങൾ",
    activeFarms: "രജിസ്റ്റർ ചെയ്ത കൃഷിയിടങ്ങൾ",
    farmsRegistered: "ആദ്യ കൃഷിയിടം ചേർക്കുക",
    addFirstFarm: "ആകെ വിസ്തീർണം",
    totalArea: "ആകെ കൃഷിയിട വിസ്തീർണം",
    combinedArea: "നിലവിലെ വിള",
    currentCrop: "നിങ്ങളുടെ കൃഷിയിട പദ്ധതിയിൽ നിന്ന്",
    fromFarmPlan: "വിള പദ്ധതി ആരംഭിക്കുക",
    startCropPlan: "AI നില",
    aiStatus: "തയ്യാർ",
    ready: "നിങ്ങളുടെ കൃഷിയിട വിവരങ്ങൾ ലഭ്യമാണ്",
    farmDataAvailable: "വ്യക്തിഗത AI നിർദ്ദേശങ്ങൾക്ക് കൃഷിയിടം ചേർക്കുക",
    waitingFarmData: "AYVAM AI എന്ത് ചെയ്യാം?",
    whatCanAI: "നിങ്ങളുടെ ഡിജിറ്റൽ കാർഷിക സഹായി",
    digitalAssistant: "വിള ശുപാർശ",
    cropRecommendationTitle: "കൃഷിയിട സാഹചര്യത്തെ അടിസ്ഥാനമാക്കി AI വിള നിർദ്ദേശങ്ങൾ നേടുക.",
    cropRecommendationText: "കാണുക",
    explore: "രോഗ നിർണയം",
    diseaseTitle: "വിളയുടെ ചിത്രം അപ്‌ലോഡ് ചെയ്ത് രോഗങ്ങൾ കണ്ടെത്തുക.",
    diseaseText: "ചിത്രം അപ്‌ലോഡ് ചെയ്യുക",
    uploadImage: "കാലാവസ്ഥാ വിവരം",
    weatherTitle: "മികച്ച കൃഷി തീരുമാനങ്ങൾക്ക് കാലാവസ്ഥാ വിവരം ഉപയോഗിക്കുക.",
    weatherText: "കാലാവസ്ഥ കാണുക",
    checkWeather: "വള മാർഗ്ഗനിർദ്ദേശം",
    fertilizerTitle: "വളപ്രയോഗവും വിള പോഷണവും സംബന്ധിച്ച് മാർഗ്ഗനിർദ്ദേശം നേടുക.",
    fertilizerText: "ഗൈഡ് കാണുക",
    viewGuide: "സ്മാർട്ട് അലർട്ടുകൾ",
    smartAlerts: "പ്രധാന ഓർമ്മപ്പെടുത്തലുകളും കാർഷിക അലർട്ടുകളും നേടുക.",
    smartAlertsText: "ലഭ്യമല്ല",
    setupAlerts: "ലഭ്യമല്ല",
    farmManagement: "ലഭ്യമല്ല",
    manageFarms: "ലഭ്യമല്ല",
    addNewFarm: "ലഭ്യമല്ല",
    noFarms: "ലഭ്യമല്ല",
    noFarmsText: "ലഭ്യമല്ല",
    addYourFirstFarm: "ലഭ്യമല്ല",
    updateFarm: "ലഭ്യമല്ല",
    createFarm: "ലഭ്യമല്ല",
    editFarm: "ലഭ്യമല്ല",
    close: "ലഭ്യമല്ല",
    farmName: "ലഭ്യമല്ല",
    farmNamePlaceholder: "ലഭ്യമല്ല",
    farmNameHelp: "ലഭ്യമല്ല",
    locationPlaceholder: "ലഭ്യമല്ല",
    farmArea: "ലഭ്യമല്ല",
    crop: "ലഭ്യമല്ല",
    selectCrop: "ലഭ്യമല്ല",
    irrigation: "ലഭ്യമല്ല",
    selectIrrigation: "ലഭ്യമല്ല",
    plantingDate: "ലഭ്യമല്ല",
    soilType: "മണ്ണിന്റെ തരം",
    cancel: "ലഭ്യമല്ല",
    saveFarm: "ലഭ്യമല്ല",
    saveChanges: "ലഭ്യമല്ല",
    locationLabel: "ലഭ്യമല്ല",
    areaLabel: "ലഭ്യമല്ല",
    cropLabel: "ലഭ്യമല്ല",
    irrigationLabel: "ലഭ്യമല്ല",
    plantingDateLabel: "ലഭ്യമല്ല",
    notSelected: "ലഭ്യമല്ല",
    notSet: "ലഭ്യമല്ല",
    viewCropPlan: "ലഭ്യമല്ല",
    comingSoon: "ലഭ്യമല്ല",
    backDashboard: "ലഭ്യമല്ല",
    language: "ഭാഷ",
    theme: "തീം",
    lightTheme: "ലൈറ്റ്",
    darkTheme: "ഡാർക്ക്",
    latitude: "അക്ഷാംശം",
    longitude: "രേഖാംശം",
    useCurrentLocation: "നിലവിലെ സ്ഥലം ഉപയോഗിക്കുക",
    detectingLocation: "സ്ഥലം കണ്ടെത്തുന്നു...",
    locationDetected: "സ്ഥലം കണ്ടെത്തി",
    locationPermissionDenied: "സ്ഥലാനുമതി നിരസിച്ചു",
    locationUnavailable: "സ്ഥലം കണ്ടെത്താനായില്ല",
    locationCoordinates: "കോർഡിനേറ്റുകൾ",
    village: "ഗ്രാമം / പ്രദേശം",
    mandal: "മണ്ഡലം",
    district: "ജില്ല",
    state: "സംസ്ഥാനം",
    openAIAssistant: "AI സഹായി തുറക്കുക",
    aiFarmingAssistant: "AI കാർഷിക സഹായി",
    intelligentAgricultureAssistant: "നിങ്ങളുടെ ബുദ്ധിമാനായ കാർഷിക സഹായി",
    helloFarmer: "ഹലോ കർഷകരേ! 👋",
    aiWelcomeText: "ഞാൻ AYVAM AI. നിങ്ങളുടെ കൃഷിയിടം, വിള, കാലാവസ്ഥ അല്ലെങ്കിൽ കൃഷി സംബന്ധിച്ച് ചോദിക്കൂ.",
    cropRecommendationShort: "വിള ശുപാർശ",
    weatherAdvice: "കാലാവസ്ഥാ ഉപദേശം",
    diseaseHelp: "രോഗ സഹായം",
    irrigationAdvice: "ജലസേചന ഉപദേശം",
    voiceAssistant: "വോയ്സ് സഹായി",
    voiceComingSoon: "വോയ്സ് AI അടുത്ത ഘട്ടത്തിൽ ബന്ധിപ്പിക്കും.",
    askAnything: "AYVAM AIയോട് എന്തും ചോദിക്കൂ...",
    aiDisclaimer: "AYVAM AIക്ക് തെറ്റുകൾ ഉണ്ടാകാം. പ്രധാന കാർഷിക തീരുമാനങ്ങൾ വിദഗ്ധനോട് പരിശോധിക്കുക.",
    mandalPlaceholder: "മണ്ഡലം / ഉപജില്ല",
    latitudePlaceholder: "ഉദാ. 16.7375",
    longitudePlaceholder: "ഉദാ. 78.4867",
    acres: "ഏക്കർ",
    rice: "അരി",
    cotton: "പരുത്തി",
    maize: "ചോളം",
    chilli: "മുളക്",
    groundnut: "നിലക്കടല",
    soybean: "സോയാബീൻ",
    turmeric: "മഞ്ഞൾ",
    other: "മറ്റുള്ളവ",
    drip: "ഡ്രിപ്പ്",
    sprinkler: "സ്പ്രിങ്ക്ലർ",
    borewell: "ബോർവെൽ",
    canal: "കനാൽ",
    rainfed: "മഴയെ ആശ്രയിച്ചത്",
    enterFarmName: "കൃഷിയിടത്തിന്റെ പേര് നൽകുക.",
    confirmDelete: "ഈ കൃഷിയിടം നീക്കം ചെയ്യണോ?",
    responseUnavailable: "ഉത്തരം സൃഷ്ടിക്കാനായില്ല.",
    backendFailed: "ബാക്കെൻഡ് അഭ്യർത്ഥന പരാജയപ്പെട്ടു.",
    backendConnectionError: "AYVAM AI ബാക്കെൻഡിലേക്ക് ബന്ധിപ്പിക്കാനായില്ല. സെർവർ പ്രവർത്തിക്കുന്നുണ്ടെന്ന് ഉറപ്പാക്കുക.",
    delete: "നീക്കം ചെയ്യുക",
    farmer: "കർഷകൻ",
    ayvamUser: "AYVAM ഉപയോക്താവ്",
    mainMenu: "പ്രധാന മെനു",
    sidebarCompanion: "നിങ്ങളുടെ ഡിജിറ്റൽ കൃഷി കൂട്ടുകാരൻ",
    askAI: "AIയോട് ചോദിക്കുക",
    smartFarmingFuture: "മികച്ച ഭാവിക്കായി സ്മാർട്ട് കൃഷി",
  },
  mni: {
    dashboard: "ꯗꯦꯁꯕꯣꯔꯗ",
    aiAssistant: "AI ꯑꯣꯁꯤꯁꯇꯦꯟꯇ",
    myFarms: "ꯑꯩꯒꯤ ꯐꯥꯔꯝ",
    cropAI: "ꯀꯣꯔꯞ AI",
    disease: "ꯔꯣꯒ ꯃꯤꯊꯣꯜ",
    weather: "ꯋꯦꯗꯔ",
    fertilizer: "ꯐꯔꯇꯤꯂꯥꯏꯖꯔ ꯒꯥꯏꯗ",
    alerts: "ꯁ꯭ꯃꯥꯔꯠ ꯑꯂꯔꯠ",
    welcome: "ꯋꯥꯈꯜꯂꯣꯏ",
    goodMorning: "ꯁꯨꯄ꯭ꯔꯚꯥꯠ ꯀꯤꯁꯥꯟ!",

    goodAfternoon: "ꯁꯨꯄ꯭ꯔꯚꯥꯠ ꯀꯤꯁꯥꯟ!",

    goodEvening: "ꯁꯨꯄ꯭ꯔꯚꯥꯠ ꯁꯥꯡ ꯀꯤꯁꯥꯟ!",

    goodNight: "ꯁꯨꯄ꯭ꯔꯚꯥꯠ ꯅꯤꯡꯊꯧ ꯀꯤꯁꯥꯟ!",
    farmLocation: "ꯐꯥꯔꯝ ꯂꯣꯀꯦꯁꯟ",
    addLocation: "ꯂꯣꯀꯦꯁꯟ ꯑꯃꯁꯤꯟ",
    aiFarming: "AI ꯑꯥꯗꯥꯔꯤꯠ ꯐꯥꯔꯝ",
    growSmarter: "ꯁꯥꯔꯀꯦꯜꯂꯤ ꯄꯥꯟꯗꯥꯝ",
    farmBetter: "ꯍꯦꯟꯒꯠ ꯐꯥꯔꯝ ꯀꯔꯣ",
    heroText: "ꯀꯣꯔꯞ ꯔꯤꯀꯃꯦꯟꯗꯦꯁꯟ",
    cropRecommendation: "ꯐꯥꯔꯝ ꯑꯣꯄꯁꯟ",
    farmOverview: "ꯍꯧꯖꯤꯀꯤ ꯀꯣꯔꯞ ꯄ꯭ꯂꯥꯟ",
    currentPlan: "ꯄꯨꯝꯅꯃꯛ ꯎ",
    viewAll: "ꯑꯦꯀꯇꯤꯕ ꯐꯥꯔꯝ",
    activeFarms: "ꯔꯦꯖꯤꯁꯇꯔ ꯐꯥꯔꯝ",
    farmsRegistered: "ꯑꯍꯥꯟꯕ ꯐꯥꯔꯝ ꯑꯃꯁꯤꯟ",
    addFirstFarm: "ꯃꯇꯨꯡ ꯑꯦꯔꯤꯌꯥ",
    totalArea: "ꯐꯥꯔꯝ ꯑꯦꯔꯤꯌꯥ",
    combinedArea: "ꯍꯧꯖꯤꯀꯤ ꯀꯣꯔꯞ",
    currentCrop: "ꯐꯥꯔꯝ ꯄ꯭ꯂꯥꯟꯗꯒꯤ",
    fromFarmPlan: "ꯀꯣꯔꯞ ꯄ꯭ꯂꯥꯟ ꯍꯧꯖꯤꯟ",
    startCropPlan: "AI ꯁꯇꯦꯇꯁ",
    aiStatus: "ꯊꯣꯛꯄ",
    ready: "ꯐꯥꯔꯝ ꯗꯦꯇꯥ ꯂꯩꯔꯤ",
    farmDataAvailable: "ꯄꯦꯔꯁꯣꯅꯥꯂꯥꯏꯖ꯭ꯗ AI ꯑꯣꯄꯥꯏꯅ ꯐꯥꯔꯝ ꯑꯃꯁꯤꯟ",
    waitingFarmData: "AYVAM AI ꯀꯔꯤ ꯁꯤꯖꯤꯟꯅꯔꯣ?",
    whatCanAI: "ꯅꯣꯡꯒꯤ ꯗꯤꯖꯤꯇꯥꯜ ꯐꯥꯔꯝ ꯑꯣꯁꯤꯁꯇꯦꯟꯇ",
    digitalAssistant: "ꯀꯣꯔꯞ ꯔꯤꯀꯃꯦꯟꯗꯦꯁꯟ",
    cropRecommendationTitle: "ꯐꯥꯔꯝ ꯑꯣꯄꯁꯟ ꯑꯁꯤꯗꯒꯤ AI ꯀꯣꯔꯞ ꯁꯨꯄꯥꯔꯤ",
    cropRecommendationText: "ꯎꯕꯥ",
    explore: "ꯔꯣꯒ ꯃꯤꯊꯣꯜ",
    diseaseTitle: "ꯀꯣꯔꯞ ꯐꯣꯇꯣ ꯑꯄꯂꯣꯗ ꯇꯧꯅ ꯔꯣꯒ ꯎꯕꯥ",
    diseaseText: "ꯐꯣꯇꯣ ꯑꯄꯂꯣꯗ",
    uploadImage: "ꯋꯦꯗꯔ ꯏꯅꯐꯣ",
    weatherTitle: "ꯐꯥꯔꯝ ꯅꯨꯡꯁꯤ ꯅꯣꯡ ꯇꯧꯅꯥ ꯋꯦꯗꯔ ꯏꯅꯐꯣ ꯁꯤꯖꯤꯟꯅꯕ",
    weatherText: "ꯋꯦꯗꯔ ꯎ",
    checkWeather: "ꯐꯔꯇꯤꯂꯥꯏꯖꯔ ꯒꯥꯏꯗ",
    fertilizerTitle: "ꯐꯔꯇꯤꯂꯥꯏꯖꯔ ꯑꯃꯁꯨꯡ ꯀꯣꯔꯞ ꯅꯨꯇ꯭ꯔꯤꯁꯟ ꯃꯇꯥꯡꯗꯥ ꯃꯇꯦꯡ",
    fertilizerText: "ꯒꯥꯏꯗ ꯎ",
    viewGuide: "ꯁ꯭ꯃꯥꯔꯠ ꯑꯂꯔꯠ",
    smartAlerts: "ꯅꯣꯡꯒꯤ ꯃꯇꯦꯡ ꯑꯃꯁꯨꯡ ꯐꯥꯔꯝ ꯑꯂꯔꯠ",
    smartAlertsText: "ꯂꯩꯇꯕꯥꯅꯤ",
    setupAlerts: "ꯂꯩꯇꯕꯥꯅꯤ",
    farmManagement: "ꯂꯩꯇꯕꯥꯅꯤ",
    manageFarms: "ꯂꯩꯇꯕꯥꯅꯤ",
    addNewFarm: "ꯂꯩꯇꯕꯥꯅꯤ",
    noFarms: "ꯂꯩꯇꯕꯥꯅꯤ",
    noFarmsText: "ꯂꯩꯇꯕꯥꯅꯤ",
    addYourFirstFarm: "ꯂꯩꯇꯕꯥꯅꯤ",
    updateFarm: "ꯂꯩꯇꯕꯥꯅꯤ",
    createFarm: "ꯂꯩꯇꯕꯥꯅꯤ",
    editFarm: "ꯂꯩꯇꯕꯥꯅꯤ",
    close: "ꯂꯩꯇꯕꯥꯅꯤ",
    farmName: "ꯂꯩꯇꯕꯥꯅꯤ",
    farmNamePlaceholder: "ꯂꯩꯇꯕꯥꯅꯤ",
    farmNameHelp: "ꯂꯩꯇꯕꯥꯅꯤ",
    locationPlaceholder: "ꯂꯩꯇꯕꯥꯅꯤ",
    farmArea: "ꯂꯩꯇꯕꯥꯅꯤ",
    crop: "ꯂꯩꯇꯕꯥꯅꯤ",
    selectCrop: "ꯂꯩꯇꯕꯥꯅꯤ",
    irrigation: "ꯂꯩꯇꯕꯥꯅꯤ",
    selectIrrigation: "ꯂꯩꯇꯕꯥꯅꯤ",
    plantingDate: "ꯂꯩꯇꯕꯥꯅꯤ",
    soilType: "লমদমগী মখল",
    cancel: "ꯂꯩꯇꯕꯥꯅꯤ",
    saveFarm: "ꯂꯩꯇꯕꯥꯅꯤ",
    saveChanges: "ꯂꯩꯇꯕꯥꯅꯤ",
    locationLabel: "ꯂꯩꯇꯕꯥꯅꯤ",
    areaLabel: "ꯂꯩꯇꯕꯥꯅꯤ",
    cropLabel: "ꯂꯩꯇꯕꯥꯅꯤ",
    irrigationLabel: "ꯂꯩꯇꯕꯥꯅꯤ",
    plantingDateLabel: "ꯂꯩꯇꯕꯥꯅꯤ",
    notSelected: "ꯂꯩꯇꯕꯥꯅꯤ",
    notSet: "ꯂꯩꯇꯕꯥꯅꯤ",
    viewCropPlan: "ꯂꯩꯇꯕꯥꯅꯤ",
    comingSoon: "ꯂꯩꯇꯕꯥꯅꯤ",
    backDashboard: "ꯂꯩꯇꯕꯥꯅꯤ",
    language: "ভাষা",
    theme: "থিম",
    lightTheme: "আলো",
    darkTheme: "অন্ধকার",
    latitude: "অক্ষাংশ",
    longitude: "দ্রাঘিমাংশ",
    useCurrentLocation: "বর্তমান অবস্থান ব্যবহার করুন",
    detectingLocation: "অবস্থান শনাক্ত হচ্ছে...",
    locationDetected: "অবস্থান শনাক্ত হয়েছে",
    locationPermissionDenied: "অবস্থানের অনুমতি নেই",
    locationUnavailable: "অবস্থান পাওয়া যায়নি",
    locationCoordinates: "স্থানাঙ্ক",
    village: "গ্রাম / এলাকা",
    mandal: "মণ্ডল",
    district: "জেলা",
    state: "রাজ্য",
    openAIAssistant: "AI সহায়ক খুলুন",
    aiFarmingAssistant: "AI কৃষি সহকারী",
    intelligentAgricultureAssistant: "আপনার বুদ্ধিমান কৃষি সহকারী",
    helloFarmer: "হ্যালো কৃষক! 👋",
    aiWelcomeText: "আমি AYVAM AI। আপনার খামার, ফসল, আবহাওয়া বা কৃষি সম্পর্কে জিজ্ঞাসা করুন।",
    cropRecommendationShort: "ফসলের পরামর্শ",
    weatherAdvice: "আবহাওয়া পরামর্শ",
    diseaseHelp: "রোগ সহায়তা",
    irrigationAdvice: "সেচ পরামর্শ",
    voiceAssistant: "ভয়েস সহকারী",
    voiceComingSoon: "ভয়েস AI পরবর্তী ধাপে যুক্ত হবে।",
    askAnything: "AYVAM AI-কে কিছু জিজ্ঞাসা করুন...",
    aiDisclaimer: "AYVAM AI ভুল করতে পারে। গুরুত্বপূর্ণ কৃষি সিদ্ধান্ত বিশেষজ্ঞের সঙ্গে যাচাই করুন।",
    mandalPlaceholder: "মণ্ডল / উপ-জেলা",
    latitudePlaceholder: "উদা. 16.7375",
    longitudePlaceholder: "উদা. 78.4867",
    acres: "একর",
    rice: "চাল",
    cotton: "তুলা",
    maize: "ভুট্টা",
    chilli: "লঙ্কা",
    groundnut: "চিনাবাদাম",
    soybean: "সয়াবিন",
    turmeric: "হলুদ",
    other: "অন্যান্য",
    drip: "ড্রিপ",
    sprinkler: "স্প্রিঙ্কলার",
    borewell: "বোরওয়েল",
    canal: "খাল",
    rainfed: "বৃষ্টিনির্ভর",
    enterFarmName: "খামারের নাম লিখুন।",
    confirmDelete: "এই খামারটি মুছে ফেলবেন?",
    responseUnavailable: "উত্তর তৈরি করা যায়নি।",
    backendFailed: "ব্যাকএন্ড অনুরোধ ব্যর্থ হয়েছে।",
    backendConnectionError: "AYVAM AI ব্যাকএন্ডে সংযোগ করা যায়নি। ব্যাকএন্ড সার্ভার চলছে কিনা দেখুন।",
    delete: "মুছুন",
    farmer: "কৃষক",
    ayvamUser: "AYVAM ব্যবহারকারী",
    mainMenu: "প্রধান মেনু",
    sidebarCompanion: "আপনার ডিজিটাল কৃষি সহচর",
    askAI: "AI-কে জিজ্ঞাসা করুন",
    smartFarmingFuture: "উন্নত ভবিষ্যতের জন্য স্মার্ট কৃষি",
  },
  mr: {
    dashboard: "डॅशबोर्ड",
    aiAssistant: "AI सहाय्यक",
    myFarms: "माझी शेते",
    cropAI: "पीक AI",
    disease: "रोग ओळख",
    weather: "हवामान",
    fertilizer: "खत मार्गदर्शक",
    alerts: "स्मार्ट अलर्ट",
    welcome: "पुन्हा स्वागत",
    goodMorning: "शुभ सकाळ शेतकरी!",

    goodAfternoon: "शुभ दुपार शेतकरी!",

    goodEvening: "शुभ संध्याकाळ शेतकरी!",

    goodNight: "शुभ रात्री शेतकरी!",
    farmLocation: "शेताचे ठिकाण",
    addLocation: "ठिकाण जोडा",
    aiFarming: "AI आधारित शेती",
    growSmarter: "हुशारीने पिकवा.",
    farmBetter: "चांगली शेती करा.",
    heroText: "पीक शिफारस",
    cropRecommendation: "शेताची माहिती",
    farmOverview: "सध्याची पीक योजना",
    currentPlan: "सर्व पहा",
    viewAll: "सक्रिय शेते",
    activeFarms: "नोंदणीकृत शेते",
    farmsRegistered: "पहिले शेत जोडा",
    addFirstFarm: "एकूण क्षेत्रफळ",
    totalArea: "एकूण शेत क्षेत्रफळ",
    combinedArea: "सध्याचे पीक",
    currentCrop: "तुमच्या शेत योजनेतून",
    fromFarmPlan: "पीक योजना सुरू करा",
    startCropPlan: "AI स्थिती",
    aiStatus: "तयार",
    ready: "तुमच्या शेताची माहिती उपलब्ध आहे",
    farmDataAvailable: "वैयक्तिक AI सल्ल्यासाठी शेत जोडा",
    waitingFarmData: "AYVAM AI काय करू शकते?",
    whatCanAI: "तुमचा डिजिटल कृषी सहाय्यक",
    digitalAssistant: "पीक शिफारस",
    cropRecommendationTitle: "शेताच्या परिस्थितीनुसार AI पीक सूचना मिळवा.",
    cropRecommendationText: "पहा",
    explore: "रोग ओळख",
    diseaseTitle: "पिकाचा फोटो अपलोड करून संभाव्य रोग ओळखा.",
    diseaseText: "फोटो अपलोड करा",
    uploadImage: "हवामान माहिती",
    weatherTitle: "चांगल्या शेती निर्णयांसाठी हवामान माहिती वापरा.",
    weatherText: "हवामान पहा",
    checkWeather: "खत मार्गदर्शक",
    fertilizerTitle: "खत वापर आणि पीक पोषणाबद्दल मार्गदर्शन मिळवा.",
    fertilizerText: "मार्गदर्शक पहा",
    viewGuide: "स्मार्ट अलर्ट",
    smartAlerts: "महत्त्वाचे स्मरणपत्र आणि कृषी अलर्ट मिळवा.",
    smartAlertsText: "उपलब्ध नाही",
    setupAlerts: "उपलब्ध नाही",
    farmManagement: "उपलब्ध नाही",
    manageFarms: "उपलब्ध नाही",
    addNewFarm: "उपलब्ध नाही",
    noFarms: "उपलब्ध नाही",
    noFarmsText: "उपलब्ध नाही",
    addYourFirstFarm: "उपलब्ध नाही",
    updateFarm: "उपलब्ध नाही",
    createFarm: "उपलब्ध नाही",
    editFarm: "उपलब्ध नाही",
    close: "उपलब्ध नाही",
    farmName: "उपलब्ध नाही",
    farmNamePlaceholder: "उपलब्ध नाही",
    farmNameHelp: "उपलब्ध नाही",
    locationPlaceholder: "उपलब्ध नाही",
    farmArea: "उपलब्ध नाही",
    crop: "उपलब्ध नाही",
    selectCrop: "उपलब्ध नाही",
    irrigation: "उपलब्ध नाही",
    selectIrrigation: "उपलब्ध नाही",
    plantingDate: "उपलब्ध नाही",
    soilType: "मातीचा प्रकार",
    cancel: "उपलब्ध नाही",
    saveFarm: "उपलब्ध नाही",
    saveChanges: "उपलब्ध नाही",
    locationLabel: "उपलब्ध नाही",
    areaLabel: "उपलब्ध नाही",
    cropLabel: "उपलब्ध नाही",
    irrigationLabel: "उपलब्ध नाही",
    plantingDateLabel: "उपलब्ध नाही",
    notSelected: "उपलब्ध नाही",
    notSet: "उपलब्ध नाही",
    viewCropPlan: "उपलब्ध नाही",
    comingSoon: "उपलब्ध नाही",
    backDashboard: "उपलब्ध नाही",
    language: "भाषा",
    theme: "थीम",
    lightTheme: "लाइट",
    darkTheme: "डार्क",
    latitude: "अक्षांश",
    longitude: "देशांतर",
    useCurrentLocation: "वर्तमान स्थान का उपयोग करें",
    detectingLocation: "स्थान खोजा जा रहा है...",
    locationDetected: "स्थान मिल गया",
    locationPermissionDenied: "स्थान अनुमति नहीं मिली",
    locationUnavailable: "स्थान नहीं मिल सका",
    locationCoordinates: "निर्देशांक",
    village: "गाँव / स्थान",
    mandal: "मंडल",
    district: "जिला",
    state: "राज्य",
    openAIAssistant: "AI सहायक खोलें",
    aiFarmingAssistant: "AI कृषि सहायक",
    intelligentAgricultureAssistant: "आपका बुद्धिमान कृषि सहायक",
    helloFarmer: "नमस्ते किसान! 👋",
    aiWelcomeText: "मैं AYVAM AI हूँ। अपने खेत, फसल, मौसम या कृषि के बारे में पूछें।",
    cropRecommendationShort: "फसल सुझाव",
    weatherAdvice: "मौसम सलाह",
    diseaseHelp: "रोग सहायता",
    irrigationAdvice: "सिंचाई सलाह",
    voiceAssistant: "वॉयस सहायक",
    voiceComingSoon: "वॉयस AI अगले चरण में जुड़ेगा।",
    askAnything: "AYVAM AI से कुछ भी पूछें...",
    aiDisclaimer: "AI से गलती हो सकती है। महत्वपूर्ण कृषि निर्णयों को कृषि विशेषज्ञ से सत्यापित करें।",
    mandalPlaceholder: "मंडल / उप-जिला",
    latitudePlaceholder: "उदा. 16.7375",
    longitudePlaceholder: "उदा. 78.4867",
    acres: "एकड़",
    rice: "चावल",
    cotton: "कपास",
    maize: "मक्का",
    chilli: "मिर्च",
    groundnut: "मूंगफली",
    soybean: "सोयाबीन",
    turmeric: "हल्दी",
    other: "अन्य",
    drip: "ड्रिप",
    sprinkler: "स्प्रिंकलर",
    borewell: "बोरवेल",
    canal: "नहर",
    rainfed: "वर्षा आधारित",
    enterFarmName: "कृपया खेत का नाम दर्ज करें।",
    confirmDelete: "क्या आप इस खेत को हटाना चाहते हैं?",
    responseUnavailable: "उत्तर उपलब्ध नहीं है।",
    backendFailed: "बैकएंड अनुरोध विफल हुआ।",
    backendConnectionError: "AYVAM AI बैकएंड से कनेक्ट नहीं हो सका। बैकएंड सर्वर चल रहा है यह सुनिश्चित करें।",
    delete: "हटाएं",
    farmer: "किसान",
    ayvamUser: "AYVAM उपयोगकर्ता",
    mainMenu: "मुख्य मेनू",
    sidebarCompanion: "आपका डिजिटल खेती साथी",
    askAI: "AI से पूछें",
    smartFarmingFuture: "बेहतर भविष्य के लिए स्मार्ट खेती",
  },
  ne: {
    dashboard: "ड्यासबोर्ड",
    aiAssistant: "AI सहायक",
    myFarms: "मेरा खेतहरू",
    cropAI: "बाली AI",
    disease: "रोग पहिचान",
    weather: "मौसम",
    fertilizer: "मल मार्गदर्शन",
    alerts: "स्मार्ट सूचना",
    welcome: "स्वागत छ",
    goodMorning: "शुभप्रभात किसान!",

    goodAfternoon: "शुभ अपराह्न किसान!",

    goodEvening: "शुभ साँझ किसान!",

    goodNight: "शुभ रात्री किसान!",
    farmLocation: "खेतको स्थान",
    addLocation: "स्थान थप्नुहोस्",
    aiFarming: "AI आधारित कृषि",
    growSmarter: "बुद्धिमानीसँग खेती गर्नुहोस्।",
    farmBetter: "राम्रो खेती गर्नुहोस्।",
    heroText: "बाली सिफारिस",
    cropRecommendation: "खेतको विवरण",
    farmOverview: "हालको बाली योजना",
    currentPlan: "सबै हेर्नुहोस्",
    viewAll: "सक्रिय खेत",
    activeFarms: "दर्ता भएका खेत",
    farmsRegistered: "पहिलो खेत थप्नुहोस्",
    addFirstFarm: "कुल क्षेत्रफल",
    totalArea: "कुल खेत क्षेत्रफल",
    combinedArea: "हालको बाली",
    currentCrop: "तपाईंको खेत योजनाबाट",
    fromFarmPlan: "बाली योजना सुरु गर्नुहोस्",
    startCropPlan: "AI अवस्था",
    aiStatus: "तयार",
    ready: "तपाईंको खेतको जानकारी उपलब्ध छ",
    farmDataAvailable: "व्यक्तिगत AI सुझावका लागि खेत थप्नुहोस्",
    waitingFarmData: "AYVAM AI ले के गर्न सक्छ?",
    whatCanAI: "तपाईंको डिजिटल कृषि सहायक",
    digitalAssistant: "बाली सिफारिस",
    cropRecommendationTitle: "खेतको अवस्थाअनुसार AI बाली सुझाव लिनुहोस्।",
    cropRecommendationText: "हेर्नुहोस्",
    explore: "रोग पहिचान",
    diseaseTitle: "बालीको तस्बिर अपलोड गरेर सम्भावित रोग पहिचान गर्नुहोस्।",
    diseaseText: "तस्बिर अपलोड गर्नुहोस्",
    uploadImage: "मौसम जानकारी",
    weatherTitle: "राम्रो कृषि निर्णयका लागि मौसम जानकारी प्रयोग गर्नुहोस्।",
    weatherText: "मौसम हेर्नुहोस्",
    checkWeather: "मल मार्गदर्शन",
    fertilizerTitle: "मल प्रयोग र बाली पोषणबारे मार्गदर्शन लिनुहोस्।",
    fertilizerText: "गाइड हेर्नुहोस्",
    viewGuide: "स्मार्ट सूचना",
    smartAlerts: "महत्त्वपूर्ण सम्झना र कृषि सूचना पाउनुहोस्।",
    smartAlertsText: "उपलब्ध छैन",
    setupAlerts: "उपलब्ध छैन",
    farmManagement: "उपलब्ध छैन",
    manageFarms: "उपलब्ध छैन",
    addNewFarm: "उपलब्ध छैन",
    noFarms: "उपलब्ध छैन",
    noFarmsText: "उपलब्ध छैन",
    addYourFirstFarm: "उपलब्ध छैन",
    updateFarm: "उपलब्ध छैन",
    createFarm: "उपलब्ध छैन",
    editFarm: "उपलब्ध छैन",
    close: "उपलब्ध छैन",
    farmName: "उपलब्ध छैन",
    farmNamePlaceholder: "उपलब्ध छैन",
    farmNameHelp: "उपलब्ध छैन",
    locationPlaceholder: "उपलब्ध छैन",
    farmArea: "उपलब्ध छैन",
    crop: "उपलब्ध छैन",
    selectCrop: "उपलब्ध छैन",
    irrigation: "उपलब्ध छैन",
    selectIrrigation: "उपलब्ध छैन",
    plantingDate: "उपलब्ध छैन",
    soilType: "माटोको प्रकार",
    cancel: "उपलब्ध छैन",
    saveFarm: "उपलब्ध छैन",
    saveChanges: "उपलब्ध छैन",
    locationLabel: "उपलब्ध छैन",
    areaLabel: "उपलब्ध छैन",
    cropLabel: "उपलब्ध छैन",
    irrigationLabel: "उपलब्ध छैन",
    plantingDateLabel: "उपलब्ध छैन",
    notSelected: "उपलब्ध छैन",
    notSet: "उपलब्ध छैन",
    viewCropPlan: "उपलब्ध छैन",
    comingSoon: "उपलब्ध छैन",
    backDashboard: "उपलब्ध छैन",
    language: "भाषा",
    theme: "थीम",
    lightTheme: "लाइट",
    darkTheme: "डार्क",
    latitude: "अक्षांश",
    longitude: "देशांतर",
    useCurrentLocation: "वर्तमान स्थान का उपयोग करें",
    detectingLocation: "स्थान खोजा जा रहा है...",
    locationDetected: "स्थान मिल गया",
    locationPermissionDenied: "स्थान अनुमति नहीं मिली",
    locationUnavailable: "स्थान नहीं मिल सका",
    locationCoordinates: "निर्देशांक",
    village: "गाँव / स्थान",
    mandal: "मंडल",
    district: "जिला",
    state: "राज्य",
    openAIAssistant: "AI सहायक खोलें",
    aiFarmingAssistant: "AI कृषि सहायक",
    intelligentAgricultureAssistant: "आपका बुद्धिमान कृषि सहायक",
    helloFarmer: "नमस्ते किसान! 👋",
    aiWelcomeText: "मैं AYVAM AI हूँ। अपने खेत, फसल, मौसम या कृषि के बारे में पूछें।",
    cropRecommendationShort: "फसल सुझाव",
    weatherAdvice: "मौसम सलाह",
    diseaseHelp: "रोग सहायता",
    irrigationAdvice: "सिंचाई सलाह",
    voiceAssistant: "वॉयस सहायक",
    voiceComingSoon: "वॉयस AI अगले चरण में जुड़ेगा।",
    askAnything: "AYVAM AI से कुछ भी पूछें...",
    aiDisclaimer: "AI से गलती हो सकती है। महत्वपूर्ण कृषि निर्णयों को कृषि विशेषज्ञ से सत्यापित करें।",
    mandalPlaceholder: "मंडल / उप-जिला",
    latitudePlaceholder: "उदा. 16.7375",
    longitudePlaceholder: "उदा. 78.4867",
    acres: "एकड़",
    rice: "चावल",
    cotton: "कपास",
    maize: "मक्का",
    chilli: "मिर्च",
    groundnut: "मूंगफली",
    soybean: "सोयाबीन",
    turmeric: "हल्दी",
    other: "अन्य",
    drip: "ड्रिप",
    sprinkler: "स्प्रिंकलर",
    borewell: "बोरवेल",
    canal: "नहर",
    rainfed: "वर्षा आधारित",
    enterFarmName: "कृपया खेत का नाम दर्ज करें।",
    confirmDelete: "क्या आप इस खेत को हटाना चाहते हैं?",
    responseUnavailable: "उत्तर उपलब्ध नहीं है।",
    backendFailed: "बैकएंड अनुरोध विफल हुआ।",
    backendConnectionError: "AYVAM AI बैकएंड से कनेक्ट नहीं हो सका। बैकएंड सर्वर चल रहा है यह सुनिश्चित करें।",
    delete: "हटाएं",
    farmer: "किसान",
    ayvamUser: "AYVAM उपयोगकर्ता",
    mainMenu: "मुख्य मेनू",
    sidebarCompanion: "आपका डिजिटल खेती साथी",
    askAI: "AI से पूछें",
    smartFarmingFuture: "बेहतर भविष्य के लिए स्मार्ट खेती",
  },
  or: {
    dashboard: "ଡ୍ୟାସବୋର୍ଡ",
    aiAssistant: "AI ସହାୟକ",
    myFarms: "ମୋ ଚାଷଜମି",
    cropAI: "ଫସଲ AI",
    disease: "ରୋଗ ଚିହ୍ନଟ",
    weather: "ପାଣିପାଗ",
    fertilizer: "ସାର ମାର୍ଗଦର୍ଶିକା",
    alerts: "ସ୍ମାର୍ଟ ସତର୍କତା",
    welcome: "ସ୍ୱାଗତ",
    goodMorning: "ସୁପ୍ରଭାତ କୃଷକ!",

    goodAfternoon: "ଶୁଭ ଅପରାହ୍ନ କୃଷକ!",

    goodEvening: "ଶୁଭ ସନ୍ଧ୍ୟା କୃଷକ!",

    goodNight: "ଶୁଭ ରାତ୍ରି କୃଷକ!",
    farmLocation: "ଚାଷଜମି ସ୍ଥାନ",
    addLocation: "ସ୍ଥାନ ଯୋଡନ୍ତୁ",
    aiFarming: "AI ଆଧାରିତ କୃଷି",
    growSmarter: "ବୁଦ୍ଧିମାନ ଭାବେ ଚାଷ କରନ୍ତୁ।",
    farmBetter: "ଭଲ ଚାଷ କରନ୍ତୁ।",
    heroText: "ଫସଲ ପରାମର୍ଶ",
    cropRecommendation: "ଚାଷଜମି ବିବରଣୀ",
    farmOverview: "ବର୍ତ୍ତମାନ ଫସଲ ଯୋଜନା",
    currentPlan: "ସବୁ ଦେଖନ୍ତୁ",
    viewAll: "ସକ୍ରିୟ ଚାଷଜମି",
    activeFarms: "ପଞ୍ଜୀକୃତ ଚାଷଜମି",
    farmsRegistered: "ପ୍ରଥମ ଚାଷଜମି ଯୋଡନ୍ତୁ",
    addFirstFarm: "ମୋଟ କ୍ଷେତ୍ରଫଳ",
    totalArea: "ମୋଟ ଚାଷଜମି କ୍ଷେତ୍ରଫଳ",
    combinedArea: "ବର୍ତ୍ତମାନ ଫସଲ",
    currentCrop: "ଆପଣଙ୍କ ଚାଷ ଯୋଜନାରୁ",
    fromFarmPlan: "ଫସଲ ଯୋଜନା ଆରମ୍ଭ କରନ୍ତୁ",
    startCropPlan: "AI ସ୍ଥିତି",
    aiStatus: "ପ୍ରସ୍ତୁତ",
    ready: "ଆପଣଙ୍କ ଚାଷଜମି ତଥ୍ୟ ଉପଲବ୍ଧ",
    farmDataAvailable: "ବ୍ୟକ୍ତିଗତ AI ପରାମର୍ଶ ପାଇଁ ଚାଷଜମି ଯୋଡନ୍ତୁ",
    waitingFarmData: "AYVAM AI କଣ କରିପାରେ?",
    whatCanAI: "ଆପଣଙ୍କ ଡିଜିଟାଲ କୃଷି ସହାୟକ",
    digitalAssistant: "ଫସଲ ପରାମର୍ଶ",
    cropRecommendationTitle: "ଚାଷଜମି ସ୍ଥିତି ଆଧାରରେ AI ଫସଲ ପରାମର୍ଶ ପାଆନ୍ତୁ।",
    cropRecommendationText: "ଦେଖନ୍ତୁ",
    explore: "ରୋଗ ଚିହ୍ନଟ",
    diseaseTitle: "ଫସଲ ଛବି ଅପଲୋଡ କରି ସମ୍ଭାବ୍ୟ ରୋଗ ଚିହ୍ନଟ କରନ୍ତୁ।",
    diseaseText: "ଛବି ଅପଲୋଡ କରନ୍ତୁ",
    uploadImage: "ପାଣିପାଗ ସୂଚନା",
    weatherTitle: "ଭଲ କୃଷି ନିଷ୍ପତ୍ତି ପାଇଁ ପାଣିପାଗ ସୂଚନା ବ୍ୟବହାର କରନ୍ତୁ।",
    weatherText: "ପାଣିପାଗ ଦେଖନ୍ତୁ",
    checkWeather: "ସାର ମାର୍ଗଦର୍ଶିକା",
    fertilizerTitle: "ସାର ବ୍ୟବହାର ଓ ଫସଲ ପୋଷଣ ବିଷୟରେ ପରାମର୍ଶ ପାଆନ୍ତୁ।",
    fertilizerText: "ମାର୍ଗଦର୍ଶିକା ଦେଖନ୍ତୁ",
    viewGuide: "ସ୍ମାର୍ଟ ସତର୍କତା",
    smartAlerts: "ଗୁରୁତ୍ୱପୂର୍ଣ୍ଣ ସ୍ମରଣ ଓ କୃଷି ସତର୍କତା ପାଆନ୍ତୁ।",
    smartAlertsText: "ଉପଲବ୍ଧ ନାହିଁ",
    setupAlerts: "ଉପଲବ୍ଧ ନାହିଁ",
    farmManagement: "ଉପଲବ୍ଧ ନାହିଁ",
    manageFarms: "ଉପଲବ୍ଧ ନାହିଁ",
    addNewFarm: "ଉପଲବ୍ଧ ନାହିଁ",
    noFarms: "ଉପଲବ୍ଧ ନାହିଁ",
    noFarmsText: "ଉପଲବ୍ଧ ନାହିଁ",
    addYourFirstFarm: "ଉପଲବ୍ଧ ନାହିଁ",
    updateFarm: "ଉପଲବ୍ଧ ନାହିଁ",
    createFarm: "ଉପଲବ୍ଧ ନାହିଁ",
    editFarm: "ଉପଲବ୍ଧ ନାହିଁ",
    close: "ଉପଲବ୍ଧ ନାହିଁ",
    farmName: "ଉପଲବ୍ଧ ନାହିଁ",
    farmNamePlaceholder: "ଉପଲବ୍ଧ ନାହିଁ",
    farmNameHelp: "ଉପଲବ୍ଧ ନାହିଁ",
    locationPlaceholder: "ଉପଲବ୍ଧ ନାହିଁ",
    farmArea: "ଉପଲବ୍ଧ ନାହିଁ",
    crop: "ଉପଲବ୍ଧ ନାହିଁ",
    selectCrop: "ଉପଲବ୍ଧ ନାହିଁ",
    irrigation: "ଉପଲବ୍ଧ ନାହିଁ",
    selectIrrigation: "ଉପଲବ୍ଧ ନାହିଁ",
    plantingDate: "ଉପଲବ୍ଧ ନାହିଁ",
    soilType: "ମାଟିର ପ୍ରକାର",
    cancel: "ଉପଲବ୍ଧ ନାହିଁ",
    saveFarm: "ଉପଲବ୍ଧ ନାହିଁ",
    saveChanges: "ଉପଲବ୍ଧ ନାହିଁ",
    locationLabel: "ଉପଲବ୍ଧ ନାହିଁ",
    areaLabel: "ଉପଲବ୍ଧ ନାହିଁ",
    cropLabel: "ଉପଲବ୍ଧ ନାହିଁ",
    irrigationLabel: "ଉପଲବ୍ଧ ନାହିଁ",
    plantingDateLabel: "ଉପଲବ୍ଧ ନାହିଁ",
    notSelected: "ଉପଲବ୍ଧ ନାହିଁ",
    notSet: "ଉପଲବ୍ଧ ନାହିଁ",
    viewCropPlan: "ଉପଲବ୍ଧ ନାହିଁ",
    comingSoon: "ଉପଲବ୍ଧ ନାହିଁ",
    backDashboard: "ଉପଲବ୍ଧ ନାହିଁ",
    language: "ଭାଷା",
    theme: "ଥିମ୍",
    lightTheme: "ଲାଇଟ୍",
    darkTheme: "ଡାର୍କ",
    latitude: "ଅକ୍ଷାଂଶ",
    longitude: "ଦ୍ରାଘିମା",
    useCurrentLocation: "ବର୍ତ୍ତମାନ ସ୍ଥାନ ବ୍ୟବହାର କରନ୍ତୁ",
    detectingLocation: "ସ୍ଥାନ ଖୋଜୁଛି...",
    locationDetected: "ସ୍ଥାନ ମିଳିଲା",
    locationPermissionDenied: "ସ୍ଥାନ ଅନୁମତି ନାହିଁ",
    locationUnavailable: "ସ୍ଥାନ ମିଳିଲା ନାହିଁ",
    locationCoordinates: "ନିର୍ଦ୍ଦେଶାଙ୍କ",
    village: "ଗାଁ / ଅଞ୍ଚଳ",
    mandal: "ମଣ୍ଡଳ",
    district: "ଜିଲ୍ଲା",
    state: "ରାଜ୍ୟ",
    openAIAssistant: "AI ସହାୟକ ଖୋଲନ୍ତୁ",
    aiFarmingAssistant: "AI କୃଷି ସହାୟକ",
    intelligentAgricultureAssistant: "ଆପଣଙ୍କ ବୁଦ୍ଧିମାନ କୃଷି ସହାୟକ",
    helloFarmer: "ନମସ୍କାର କୃଷକ! 👋",
    aiWelcomeText: "ମୁଁ AYVAM AI। ଆପଣଙ୍କ ଚାଷ, ଫସଲ, ପାଣିପାଗ କିମ୍ବା କୃଷି ବିଷୟରେ ପଚାରନ୍ତୁ।",
    cropRecommendationShort: "ଫସଲ ପରାମର୍ଶ",
    weatherAdvice: "ପାଣିପାଗ ପରାମର୍ଶ",
    diseaseHelp: "ରୋଗ ସହାୟତା",
    irrigationAdvice: "ଜଳସେଚନ ପରାମର୍ଶ",
    voiceAssistant: "ଭଏସ୍ ସହାୟକ",
    voiceComingSoon: "ଭଏସ୍ AI ପରବର୍ତ୍ତୀ ପଦକ୍ଷେପରେ ଯୋଡାଯିବ।",
    askAnything: "AYVAM AIକୁ କିଛି ପଚାରନ୍ତୁ...",
    aiDisclaimer: "AYVAM AI ଭୁଲ କରିପାରେ। ଗୁରୁତ୍ୱପୂର୍ଣ୍ଣ କୃଷି ନିଷ୍ପତ୍ତି ବିଶେଷଜ୍ଞଙ୍କ ସହ ଯାଞ୍ଚ କରନ୍ତୁ।",
    mandalPlaceholder: "ମଣ୍ଡଳ / ଉପଜିଲ୍ଲା",
    latitudePlaceholder: "ଉଦା. 16.7375",
    longitudePlaceholder: "ଉଦା. 78.4867",
    acres: "ଏକର",
    rice: "ଧାନ",
    cotton: "କପା",
    maize: "ମକା",
    chilli: "ଲଙ୍କା",
    groundnut: "ଚିନାବାଦାମ",
    soybean: "ସୋୟାବିନ",
    turmeric: "ହଳଦୀ",
    other: "ଅନ୍ୟ",
    drip: "ଡ୍ରିପ୍",
    sprinkler: "ସ୍ପ୍ରିଙ୍କଲର୍",
    borewell: "ବୋରୱେଲ୍",
    canal: "କେନାଲ୍",
    rainfed: "ବର୍ଷା ନିର୍ଭର",
    enterFarmName: "ଚାଷଜମିର ନାମ ଲେଖନ୍ତୁ।",
    confirmDelete: "ଏହି ଚାଷଜମିକୁ ଡିଲିଟ୍ କରିବେ?",
    responseUnavailable: "ଉତ୍ତର ତିଆରି ହୋଇପାରିଲା ନାହିଁ।",
    backendFailed: "ବ୍ୟାକେଣ୍ଡ ଅନୁରୋଧ ବିଫଳ।",
    backendConnectionError: "AYVAM AI ବ୍ୟାକେଣ୍ଡ ସହ ଯୋଡିହେବା ସମ୍ଭବ ହୋଇନାହିଁ। ସର୍ଭର ଚାଲୁ ଅଛି କି ଦେଖନ୍ତୁ।",
    delete: "ଡିଲିଟ୍",
    farmer: "କୃଷକ",
    ayvamUser: "AYVAM ବ୍ୟବହାରକାରୀ",
    mainMenu: "ମୁଖ୍ୟ ମେନୁ",
    sidebarCompanion: "ଆପଣଙ୍କ ଡିଜିଟାଲ କୃଷି ସହଚର",
    askAI: "AIକୁ ପଚାରନ୍ତୁ",
    smartFarmingFuture: "ଭଲ ଭବିଷ୍ୟତ ପାଇଁ ସ୍ମାର୍ଟ କୃଷି",
  },
  pa: {
    dashboard: "ਡੈਸ਼ਬੋਰਡ",
    aiAssistant: "AI ਸਹਾਇਕ",
    myFarms: "ਮੇਰੇ ਖੇਤ",
    cropAI: "ਫਸਲ AI",
    disease: "ਰੋਗ ਪਛਾਣ",
    weather: "ਮੌਸਮ",
    fertilizer: "ਖਾਦ ਗਾਈਡ",
    alerts: "ਸਮਾਰਟ ਅਲਰਟ",
    welcome: "ਜੀ ਆਇਆਂ ਨੂੰ",
    goodMorning: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ ਕਿਸਾਨ!",

    goodAfternoon: "ਸ਼ੁਭ ਦੁਪਹਿਰ ਕਿਸਾਨ!",

    goodEvening: "ਸ਼ੁਭ ਸ਼ਾਮ ਕਿਸਾਨ!",

    goodNight: "ਸ਼ੁਭ ਰਾਤ ਕਿਸਾਨ!",
    farmLocation: "ਖੇਤ ਦੀ ਥਾਂ",
    addLocation: "ਥਾਂ ਸ਼ਾਮਲ ਕਰੋ",
    aiFarming: "AI ਆਧਾਰਿਤ ਖੇਤੀ",
    growSmarter: "ਸਮਝਦਾਰੀ ਨਾਲ ਉਗਾਓ।",
    farmBetter: "ਵਧੀਆ ਖੇਤੀ ਕਰੋ।",
    heroText: "ਫਸਲ ਸਿਫਾਰਸ਼",
    cropRecommendation: "ਖੇਤ ਵੇਰਵਾ",
    farmOverview: "ਮੌਜੂਦਾ ਫਸਲ ਯੋਜਨਾ",
    currentPlan: "ਸਭ ਵੇਖੋ",
    viewAll: "ਸਰਗਰਮ ਖੇਤ",
    activeFarms: "ਰਜਿਸਟਰ ਖੇਤ",
    farmsRegistered: "ਪਹਿਲਾ ਖੇਤ ਸ਼ਾਮਲ ਕਰੋ",
    addFirstFarm: "ਕੁੱਲ ਰਕਬਾ",
    totalArea: "ਕੁੱਲ ਖੇਤ ਰਕਬਾ",
    combinedArea: "ਮੌਜੂਦਾ ਫਸਲ",
    currentCrop: "ਤੁਹਾਡੀ ਖੇਤ ਯੋਜਨਾ ਤੋਂ",
    fromFarmPlan: "ਫਸਲ ਯੋਜਨਾ ਸ਼ੁਰੂ ਕਰੋ",
    startCropPlan: "AI ਸਥਿਤੀ",
    aiStatus: "ਤਿਆਰ",
    ready: "ਤੁਹਾਡੇ ਖੇਤ ਦਾ ਡਾਟਾ ਉਪਲਬਧ ਹੈ",
    farmDataAvailable: "ਨਿੱਜੀ AI ਸਲਾਹ ਲਈ ਖੇਤ ਸ਼ਾਮਲ ਕਰੋ",
    waitingFarmData: "AYVAM AI ਕੀ ਕਰ ਸਕਦਾ ਹੈ?",
    whatCanAI: "ਤੁਹਾਡਾ ਡਿਜ਼ਿਟਲ ਖੇਤੀ ਸਹਾਇਕ",
    digitalAssistant: "ਫਸਲ ਸਿਫਾਰਸ਼",
    cropRecommendationTitle: "ਖੇਤ ਦੀ ਹਾਲਤ ਮੁਤਾਬਕ AI ਫਸਲ ਸਲਾਹ ਲਵੋ।",
    cropRecommendationText: "ਵੇਖੋ",
    explore: "ਰੋਗ ਪਛਾਣ",
    diseaseTitle: "ਫਸਲ ਦੀ ਤਸਵੀਰ ਅਪਲੋਡ ਕਰਕੇ ਸੰਭਾਵੀ ਰੋਗ ਪਛਾਣੋ।",
    diseaseText: "ਤਸਵੀਰ ਅਪਲੋਡ ਕਰੋ",
    uploadImage: "ਮੌਸਮ ਜਾਣਕਾਰੀ",
    weatherTitle: "ਵਧੀਆ ਖੇਤੀ ਫੈਸਲਿਆਂ ਲਈ ਮੌਸਮ ਜਾਣਕਾਰੀ ਵਰਤੋ।",
    weatherText: "ਮੌਸਮ ਵੇਖੋ",
    checkWeather: "ਖਾਦ ਗਾਈਡ",
    fertilizerTitle: "ਖਾਦ ਦੀ ਵਰਤੋਂ ਅਤੇ ਫਸਲ ਪੋਸ਼ਣ ਬਾਰੇ ਮਾਰਗਦਰਸ਼ਨ ਲਵੋ।",
    fertilizerText: "ਗਾਈਡ ਵੇਖੋ",
    viewGuide: "ਸਮਾਰਟ ਅਲਰਟ",
    smartAlerts: "ਜ਼ਰੂਰੀ ਯਾਦ ਦਿਹਾਨੀਆਂ ਅਤੇ ਖੇਤੀ ਅਲਰਟ ਲਵੋ।",
    smartAlertsText: "ਉਪਲਬਧ ਨਹੀਂ",
    setupAlerts: "ਉਪਲਬਧ ਨਹੀਂ",
    farmManagement: "ਉਪਲਬਧ ਨਹੀਂ",
    manageFarms: "ਉਪਲਬਧ ਨਹੀਂ",
    addNewFarm: "ਉਪਲਬਧ ਨਹੀਂ",
    noFarms: "ਉਪਲਬਧ ਨਹੀਂ",
    noFarmsText: "ਉਪਲਬਧ ਨਹੀਂ",
    addYourFirstFarm: "ਉਪਲਬਧ ਨਹੀਂ",
    updateFarm: "ਉਪਲਬਧ ਨਹੀਂ",
    createFarm: "ਉਪਲਬਧ ਨਹੀਂ",
    editFarm: "ਉਪਲਬਧ ਨਹੀਂ",
    close: "ਉਪਲਬਧ ਨਹੀਂ",
    farmName: "ਉਪਲਬਧ ਨਹੀਂ",
    farmNamePlaceholder: "ਉਪਲਬਧ ਨਹੀਂ",
    farmNameHelp: "ਉਪਲਬਧ ਨਹੀਂ",
    locationPlaceholder: "ਉਪਲਬਧ ਨਹੀਂ",
    farmArea: "ਉਪਲਬਧ ਨਹੀਂ",
    crop: "ਉਪਲਬਧ ਨਹੀਂ",
    selectCrop: "ਉਪਲਬਧ ਨਹੀਂ",
    irrigation: "ਉਪਲਬਧ ਨਹੀਂ",
    selectIrrigation: "ਉਪਲਬਧ ਨਹੀਂ",
    plantingDate: "ਉਪਲਬਧ ਨਹੀਂ",
    soilType: "ਮਿੱਟੀ ਦੀ ਕਿਸਮ",
    cancel: "ਉਪਲਬਧ ਨਹੀਂ",
    saveFarm: "ਉਪਲਬਧ ਨਹੀਂ",
    saveChanges: "ਉਪਲਬਧ ਨਹੀਂ",
    locationLabel: "ਉਪਲਬਧ ਨਹੀਂ",
    areaLabel: "ਉਪਲਬਧ ਨਹੀਂ",
    cropLabel: "ਉਪਲਬਧ ਨਹੀਂ",
    irrigationLabel: "ਉਪਲਬਧ ਨਹੀਂ",
    plantingDateLabel: "ਉਪਲਬਧ ਨਹੀਂ",
    notSelected: "ਉਪਲਬਧ ਨਹੀਂ",
    notSet: "ਉਪਲਬਧ ਨਹੀਂ",
    viewCropPlan: "ਉਪਲਬਧ ਨਹੀਂ",
    comingSoon: "ਉਪਲਬਧ ਨਹੀਂ",
    backDashboard: "ਉਪਲਬਧ ਨਹੀਂ",
    language: "ਭਾਸ਼ਾ",
    theme: "ਥੀਮ",
    lightTheme: "ਲਾਈਟ",
    darkTheme: "ਡਾਰਕ",
    latitude: "ਅਕਸ਼ਾਂਸ਼",
    longitude: "ਦੇਸ਼ਾਂਤਰ",
    useCurrentLocation: "ਮੌਜੂਦਾ ਥਾਂ ਵਰਤੋ",
    detectingLocation: "ਥਾਂ ਲੱਭੀ ਜਾ ਰਹੀ ਹੈ...",
    locationDetected: "ਥਾਂ ਮਿਲ ਗਈ",
    locationPermissionDenied: "ਥਾਂ ਦੀ ਇਜਾਜ਼ਤ ਨਹੀਂ",
    locationUnavailable: "ਥਾਂ ਨਹੀਂ ਮਿਲੀ",
    locationCoordinates: "ਨਿਰਦੇਸ਼ਾਂਕ",
    village: "ਪਿੰਡ / ਇਲਾਕਾ",
    mandal: "ਮੰਡਲ",
    district: "ਜ਼ਿਲ੍ਹਾ",
    state: "ਰਾਜ",
    openAIAssistant: "AI ਸਹਾਇਕ ਖੋਲ੍ਹੋ",
    aiFarmingAssistant: "AI ਖੇਤੀ ਸਹਾਇਕ",
    intelligentAgricultureAssistant: "ਤੁਹਾਡਾ ਬੁੱਧੀਮਾਨ ਖੇਤੀ ਸਹਾਇਕ",
    helloFarmer: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ ਕਿਸਾਨ! 👋",
    aiWelcomeText: "ਮੈਂ AYVAM AI ਹਾਂ। ਆਪਣੇ ਖੇਤ, ਫਸਲ, ਮੌਸਮ ਜਾਂ ਖੇਤੀ ਬਾਰੇ ਪੁੱਛੋ।",
    cropRecommendationShort: "ਫਸਲ ਸਿਫਾਰਸ਼",
    weatherAdvice: "ਮੌਸਮ ਸਲਾਹ",
    diseaseHelp: "ਰੋਗ ਸਹਾਇਤਾ",
    irrigationAdvice: "ਸਿੰਚਾਈ ਸਲਾਹ",
    voiceAssistant: "ਵੌਇਸ ਸਹਾਇਕ",
    voiceComingSoon: "ਵੌਇਸ AI ਅਗਲੇ ਪੜਾਅ ਵਿੱਚ ਜੋੜਿਆ ਜਾਵੇਗਾ।",
    askAnything: "AYVAM AI ਨੂੰ ਕੁਝ ਵੀ ਪੁੱਛੋ...",
    aiDisclaimer: "AYVAM AI ਗਲਤੀਆਂ ਕਰ ਸਕਦਾ ਹੈ। ਮਹੱਤਵਪੂਰਨ ਖੇਤੀ ਫੈਸਲਿਆਂ ਦੀ ਮਾਹਿਰ ਤੋਂ ਪੁਸ਼ਟੀ ਕਰੋ।",
    mandalPlaceholder: "ਮੰਡਲ / ਉਪ-ਜ਼ਿਲ੍ਹਾ",
    latitudePlaceholder: "ਉਦਾਹਰਨ 16.7375",
    longitudePlaceholder: "ਉਦਾਹਰਨ 78.4867",
    acres: "ਏਕੜ",
    rice: "ਚੌਲ",
    cotton: "ਕਪਾਹ",
    maize: "ਮੱਕੀ",
    chilli: "ਮਿਰਚ",
    groundnut: "ਮੂੰਗਫਲੀ",
    soybean: "ਸੋਯਾਬੀਨ",
    turmeric: "ਹਲਦੀ",
    other: "ਹੋਰ",
    drip: "ਡ੍ਰਿਪ",
    sprinkler: "ਸਪ੍ਰਿੰਕਲਰ",
    borewell: "ਬੋਰਵੈਲ",
    canal: "ਨਹਿਰ",
    rainfed: "ਬਰਸਾਤੀ",
    enterFarmName: "ਖੇਤ ਦਾ ਨਾਮ ਦਰਜ ਕਰੋ।",
    confirmDelete: "ਕੀ ਤੁਸੀਂ ਇਹ ਖੇਤ ਮਿਟਾਉਣਾ ਚਾਹੁੰਦੇ ਹੋ?",
    responseUnavailable: "ਜਵਾਬ ਤਿਆਰ ਨਹੀਂ ਹੋ ਸਕਿਆ।",
    backendFailed: "ਬੈਕਐਂਡ ਬੇਨਤੀ ਅਸਫਲ ਹੋਈ।",
    backendConnectionError: "AYVAM AI ਬੈਕਐਂਡ ਨਾਲ ਜੁੜ ਨਹੀਂ ਸਕਿਆ। ਸਰਵਰ ਚੱਲ ਰਿਹਾ ਹੈ ਜਾਂ ਨਹੀਂ ਵੇਖੋ।",
    delete: "ਮਿਟਾਓ",
    farmer: "ਕਿਸਾਨ",
    ayvamUser: "AYVAM ਯੂਜ਼ਰ",
    mainMenu: "ਮੁੱਖ ਮੀਨੂ",
    sidebarCompanion: "ਤੁਹਾਡਾ ਡਿਜ਼ਿਟਲ ਖੇਤੀ ਸਾਥੀ",
    askAI: "AI ਨੂੰ ਪੁੱਛੋ",
    smartFarmingFuture: "ਬਿਹਤਰ ਭਵਿੱਖ ਲਈ ਸਮਾਰਟ ਖੇਤੀ",
  },
  sa: {
    dashboard: "दर्शपट्टम्",
    aiAssistant: "AI सहायः",
    myFarms: "मम क्षेत्राणि",
    cropAI: "सस्य AI",
    disease: "रोगनिर्णयः",
    weather: "वृष्टिवायुविज्ञानम्",
    fertilizer: "उर्वरकमार्गदर्शिका",
    alerts: "स्मार्ट् सूचनाः",
    welcome: "स्वागतम्",
    goodMorning: "सुप्रभातं कृषक!",

    goodAfternoon: "शुभमध्याह्नं कृषक!",

    goodEvening: "शुभसन्ध्या कृषक!",

    goodNight: "शुभरात्रिः कृषक!",
    farmLocation: "क्षेत्रस्य स्थानम्",
    addLocation: "स्थानं योजयतु",
    aiFarming: "AI-आधारितकृषिः",
    growSmarter: "बुद्ध्या कृषिं कुरुत।",
    farmBetter: "श्रेष्ठां कृषिं कुरुत।",
    heroText: "सस्यपरामर्शः",
    cropRecommendation: "क्षेत्रविवरणम्",
    farmOverview: "वर्तमानसस्ययोजना",
    currentPlan: "सर्वं पश्यतु",
    viewAll: "सक्रियक्षेत्राणि",
    activeFarms: "पञ्जीकृतक्षेत्राणि",
    farmsRegistered: "प्रथमं क्षेत्रं योजयतु",
    addFirstFarm: "समग्रक्षेत्रफलम्",
    totalArea: "समग्रक्षेत्रफलम्",
    combinedArea: "वर्तमानसस्यम्",
    currentCrop: "क्षेत्रयोजनात्",
    fromFarmPlan: "सस्ययोजनां प्रारभताम्",
    startCropPlan: "AI स्थितिः",
    aiStatus: "सज्जम्",
    ready: "भवतः क्षेत्रस्य दत्तांशः उपलब्धः",
    farmDataAvailable: "व्यक्तिगत AI परामर्शाय क्षेत्रं योजयतु",
    waitingFarmData: "AYVAM AI किं कर्तुं शक्नोति?",
    whatCanAI: "भवतः डिजिटलकृषिसहायकः",
    digitalAssistant: "सस्यपरामर्शः",
    cropRecommendationTitle: "क्षेत्रस्थित्यानुसारं AI सस्यपरामर्शं प्राप्नोतु।",
    cropRecommendationText: "पश्यतु",
    explore: "रोगनिर्णयः",
    diseaseTitle: "सस्यचित्रं प्रेष्य सम्भावितरोगान् ज्ञातु।",
    diseaseText: "चित्रं प्रेषयतु",
    uploadImage: "वृष्टिवायुविज्ञानम्",
    weatherTitle: "कृषिनिर्णयेषु मौसमदत्तांशं प्रयोजयतु।",
    weatherText: "मौसमं पश्यतु",
    checkWeather: "उर्वरकमार्गदर्शिका",
    fertilizerTitle: "उर्वरकप्रयोगस्य सस्यपोषणस्य च मार्गदर्शनं प्राप्नोतु।",
    fertilizerText: "मार्गदर्शिकां पश्यतु",
    viewGuide: "स्मार्ट् सूचनाः",
    smartAlerts: "महत्त्वपूर्णस्मरणानि कृषिसूचनाश्च प्राप्नोतु।",
    smartAlertsText: "उपलब्धं नास्ति",
    setupAlerts: "उपलब्धं नास्ति",
    farmManagement: "उपलब्धं नास्ति",
    manageFarms: "उपलब्धं नास्ति",
    addNewFarm: "उपलब्धं नास्ति",
    noFarms: "उपलब्धं नास्ति",
    noFarmsText: "उपलब्धं नास्ति",
    addYourFirstFarm: "उपलब्धं नास्ति",
    updateFarm: "उपलब्धं नास्ति",
    createFarm: "उपलब्धं नास्ति",
    editFarm: "उपलब्धं नास्ति",
    close: "उपलब्धं नास्ति",
    farmName: "उपलब्धं नास्ति",
    farmNamePlaceholder: "उपलब्धं नास्ति",
    farmNameHelp: "उपलब्धं नास्ति",
    locationPlaceholder: "उपलब्धं नास्ति",
    farmArea: "उपलब्धं नास्ति",
    crop: "उपलब्धं नास्ति",
    selectCrop: "उपलब्धं नास्ति",
    irrigation: "उपलब्धं नास्ति",
    selectIrrigation: "उपलब्धं नास्ति",
    plantingDate: "उपलब्धं नास्ति",
    soilType: "मृत्तिकाप्रकारः",
    cancel: "उपलब्धं नास्ति",
    saveFarm: "उपलब्धं नास्ति",
    saveChanges: "उपलब्धं नास्ति",
    locationLabel: "उपलब्धं नास्ति",
    areaLabel: "उपलब्धं नास्ति",
    cropLabel: "उपलब्धं नास्ति",
    irrigationLabel: "उपलब्धं नास्ति",
    plantingDateLabel: "उपलब्धं नास्ति",
    notSelected: "उपलब्धं नास्ति",
    notSet: "उपलब्धं नास्ति",
    viewCropPlan: "उपलब्धं नास्ति",
    comingSoon: "उपलब्धं नास्ति",
    backDashboard: "उपलब्धं नास्ति",
    language: "भाषा",
    theme: "थीम",
    lightTheme: "लाइट",
    darkTheme: "डार्क",
    latitude: "अक्षांश",
    longitude: "देशांतर",
    useCurrentLocation: "वर्तमान स्थान का उपयोग करें",
    detectingLocation: "स्थान खोजा जा रहा है...",
    locationDetected: "स्थान मिल गया",
    locationPermissionDenied: "स्थान अनुमति नहीं मिली",
    locationUnavailable: "स्थान नहीं मिल सका",
    locationCoordinates: "निर्देशांक",
    village: "गाँव / स्थान",
    mandal: "मंडल",
    district: "जिला",
    state: "राज्य",
    openAIAssistant: "AI सहायक खोलें",
    aiFarmingAssistant: "AI कृषि सहायक",
    intelligentAgricultureAssistant: "आपका बुद्धिमान कृषि सहायक",
    helloFarmer: "नमस्ते किसान! 👋",
    aiWelcomeText: "मैं AYVAM AI हूँ। अपने खेत, फसल, मौसम या कृषि के बारे में पूछें।",
    cropRecommendationShort: "फसल सुझाव",
    weatherAdvice: "मौसम सलाह",
    diseaseHelp: "रोग सहायता",
    irrigationAdvice: "सिंचाई सलाह",
    voiceAssistant: "वॉयस सहायक",
    voiceComingSoon: "वॉयस AI अगले चरण में जुड़ेगा।",
    askAnything: "AYVAM AI से कुछ भी पूछें...",
    aiDisclaimer: "AI से गलती हो सकती है। महत्वपूर्ण कृषि निर्णयों को कृषि विशेषज्ञ से सत्यापित करें।",
    mandalPlaceholder: "मंडल / उप-जिला",
    latitudePlaceholder: "उदा. 16.7375",
    longitudePlaceholder: "उदा. 78.4867",
    acres: "एकड़",
    rice: "चावल",
    cotton: "कपास",
    maize: "मक्का",
    chilli: "मिर्च",
    groundnut: "मूंगफली",
    soybean: "सोयाबीन",
    turmeric: "हल्दी",
    other: "अन्य",
    drip: "ड्रिप",
    sprinkler: "स्प्रिंकलर",
    borewell: "बोरवेल",
    canal: "नहर",
    rainfed: "वर्षा आधारित",
    enterFarmName: "कृपया खेत का नाम दर्ज करें।",
    confirmDelete: "क्या आप इस खेत को हटाना चाहते हैं?",
    responseUnavailable: "उत्तर उपलब्ध नहीं है।",
    backendFailed: "बैकएंड अनुरोध विफल हुआ।",
    backendConnectionError: "AYVAM AI बैकएंड से कनेक्ट नहीं हो सका। बैकएंड सर्वर चल रहा है यह सुनिश्चित करें।",
    delete: "हटाएं",
    farmer: "किसान",
    ayvamUser: "AYVAM उपयोगकर्ता",
    mainMenu: "मुख्य मेनू",
    sidebarCompanion: "आपका डिजिटल खेती साथी",
    askAI: "AI से पूछें",
    smartFarmingFuture: "बेहतर भविष्य के लिए स्मार्ट खेती",
  },
  sat: {
    dashboard: "ᱰᱮᱥᱵᱳᱨᱰ",
    aiAssistant: "AI ᱥᱟᱦᱟᱭᱚᱠ",
    myFarms: "ᱤᱧᱟᱹᱜ ᱠᱷᱮᱛ",
    cropAI: "ᱥᱟᱥᱭ AI",
    disease: "ᱡᱟᱹᱱᱟᱹᱣ ᱯᱚᱨᱤᱪᱷᱟ",
    weather: "ᱦᱟᱣᱟ",
    fertilizer: "ᱥᱟᱨ ᱜᱟᱭᱤᱰ",
    alerts: "ᱥᱢᱟᱨᱴ ᱟᱞᱟᱨᱴ",
    welcome: "ᱡᱚᱦᱟᱨ",
    goodMorning: "ᱥᱟᱹᱨᱦᱟᱹ ᱠᱤᱥᱟᱹᱱ!",

    goodAfternoon: "ᱡᱚᱦᱟᱨ ᱠᱤᱥᱟᱹᱱ!",

    goodEvening: "ᱡᱚᱦᱟᱨ ᱥᱟᱸᱡᱽ ᱠᱤᱥᱟᱹᱱ!",

    goodNight: "ᱡᱚᱦᱟᱨ ᱦᱟᱹᱥᱟ ᱠᱤᱥᱟᱹᱱ!",
    farmLocation: "ᱠᱷᱮᱛ ᱴᱷᱟᱶ",
    addLocation: "ᱴᱷᱟᱶ ᱥᱮᱞᱮᱫ",
    aiFarming: "AI ᱥᱟᱞᱟᱜ ᱠᱷᱮᱛ",
    growSmarter: "ᱵᱩᱫᱷᱤ ᱛᱮ ᱵᱟᱹᱲᱤᱡ",
    farmBetter: "ᱵᱷᱟᱞ ᱠᱷᱮᱛ ᱠᱟᱹᱢᱤ",
    heroText: "ᱥᱟᱥᱭ ᱥᱮᱞᱮᱫ",
    cropRecommendation: "ᱠᱷᱮᱛ ᱵᱤᱵᱨᱚᱱ",
    farmOverview: "ᱱᱤᱛᱚᱜ ᱥᱟᱥᱭ ᱯᱞᱟᱱ",
    currentPlan: "ᱡᱚᱛᱚ ᱧᱮᱞ",
    viewAll: "ᱠᱟᱹᱢᱤ ᱠᱷᱮᱛ",
    activeFarms: "ᱨᱮᱡᱤᱥᱴᱟᱨ ᱠᱷᱮᱛ",
    farmsRegistered: "ᱯᱩᱭᱞᱩ ᱠᱷᱮᱛ ᱥᱮᱞᱮᱫ",
    addFirstFarm: "ᱢᱩᱴᱷ ᱡᱟᱭᱜᱟ",
    totalArea: "ᱢᱩᱴᱷ ᱠᱷᱮᱛ ᱡᱟᱭᱜᱟ",
    combinedArea: "ᱱᱤᱛᱚᱜ ᱥᱟᱥᱭ",
    currentCrop: "ᱟᱢᱟᱜ ᱠᱷᱮᱛ ᱯᱞᱟᱱ ᱠᱷᱚᱱ",
    fromFarmPlan: "ᱥᱟᱥᱭ ᱯᱞᱟᱱ ᱮᱦᱚᱵ",
    startCropPlan: "AI ᱟᱵᱚᱥᱛᱟ",
    aiStatus: "ᱛᱟᱭᱟᱨ",
    ready: "ᱟᱢᱟᱜ ᱠᱷᱮᱛ ᱰᱟᱴᱟ ᱢᱮᱱᱟ",
    farmDataAvailable: "ᱱᱤᱡᱮᱨ AI ᱥᱚᱦᱟᱭ ᱞᱟᱹᱜᱤᱫ ᱠᱷᱮᱛ ᱥᱮᱞᱮᱫ",
    waitingFarmData: "AYVAM AI ᱪᱮᱫ ᱠᱟᱹᱢᱤ ᱫᱚ ᱢᱮᱱᱟ?",
    whatCanAI: "ᱟᱢᱟᱜ ᱰᱤᱡᱤᱴᱟᱞ ᱠᱷᱮᱛ ᱥᱚᱦᱟᱭᱚᱠ",
    digitalAssistant: "ᱥᱟᱥᱭ ᱥᱮᱞᱮᱫ",
    cropRecommendationTitle: "ᱠᱷᱮᱛ ᱟᱵᱚᱥᱛᱟ ᱟᱫᱷᱟᱨ ᱛᱮ AI ᱥᱟᱥᱭ ᱥᱚᱦᱟᱭ ᱧᱟᱢ",
    cropRecommendationText: "ᱧᱮᱞ",
    explore: "ᱡᱟᱹᱱᱟᱹᱣ ᱯᱚᱨᱤᱪᱷᱟ",
    diseaseTitle: "ᱥᱟᱥᱭ ᱪᱤᱛᱟᱹᱨ ᱟᱯᱞᱳᱰ ᱠᱟᱛᱮ ᱡᱟᱹᱱᱟᱹᱣ ᱧᱮᱞ",
    diseaseText: "ᱪᱤᱛᱟᱹᱨ ᱟᱯᱞᱳᱰ",
    uploadImage: "ᱦᱟᱣᱟ ᱵᱤᱵᱨᱚᱱ",
    weatherTitle: "ᱵᱷᱟᱞ ᱠᱷᱮᱛ ᱥᱤᱫᱷᱟᱱᱛ ᱞᱟᱹᱜᱤᱫ ᱦᱟᱣᱟ ᱵᱤᱵᱨᱚᱱ ᱵᱮᱵᱷᱟᱨ",
    weatherText: "ᱦᱟᱣᱟ ᱧᱮᱞ",
    checkWeather: "ᱥᱟᱨ ᱜᱟᱭᱤᱰ",
    fertilizerTitle: "ᱥᱟᱨ ᱵᱮᱵᱷᱟᱨ ᱟᱨ ᱥᱟᱥᱭ ᱯᱚᱥᱟᱱ ᱨᱮ ᱥᱚᱦᱟᱭ ᱧᱟᱢ",
    fertilizerText: "ᱜᱟᱭᱤᱰ ᱧᱮᱞ",
    viewGuide: "ᱥᱢᱟᱨᱴ ᱟᱞᱟᱨᱴ",
    smartAlerts: "ᱡᱩᱨᱤ ᱥᱩᱢᱟᱹᱨ ᱟᱨ ᱠᱷᱮᱛ ᱟᱞᱟᱨᱴ ᱧᱟᱢ",
    smartAlertsText: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    setupAlerts: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    farmManagement: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    manageFarms: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    addNewFarm: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    noFarms: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    noFarmsText: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    addYourFirstFarm: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    updateFarm: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    createFarm: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    editFarm: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    close: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    farmName: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    farmNamePlaceholder: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    farmNameHelp: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    locationPlaceholder: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    farmArea: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    crop: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    selectCrop: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    irrigation: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    selectIrrigation: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    plantingDate: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    soilType: "ᱦᱟᱜ ᱨᱟᱠ",
    cancel: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    saveFarm: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    saveChanges: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    locationLabel: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    areaLabel: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    cropLabel: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    irrigationLabel: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    plantingDateLabel: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    notSelected: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    notSet: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    viewCropPlan: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    comingSoon: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    backDashboard: "ᱵᱟᱝ ᱢᱮᱱᱟ",
    language: "भाषा",
    theme: "थीम",
    lightTheme: "लाइट",
    darkTheme: "डार्क",
    latitude: "अक्षांश",
    longitude: "देशांतर",
    useCurrentLocation: "वर्तमान स्थान का उपयोग करें",
    detectingLocation: "स्थान खोजा जा रहा है...",
    locationDetected: "स्थान मिल गया",
    locationPermissionDenied: "स्थान अनुमति नहीं मिली",
    locationUnavailable: "स्थान नहीं मिल सका",
    locationCoordinates: "निर्देशांक",
    village: "गाँव / स्थान",
    mandal: "मंडल",
    district: "जिला",
    state: "राज्य",
    openAIAssistant: "AI सहायक खोलें",
    aiFarmingAssistant: "AI कृषि सहायक",
    intelligentAgricultureAssistant: "आपका बुद्धिमान कृषि सहायक",
    helloFarmer: "नमस्ते किसान! 👋",
    aiWelcomeText: "मैं AYVAM AI हूँ। अपने खेत, फसल, मौसम या कृषि के बारे में पूछें।",
    cropRecommendationShort: "फसल सुझाव",
    weatherAdvice: "मौसम सलाह",
    diseaseHelp: "रोग सहायता",
    irrigationAdvice: "सिंचाई सलाह",
    voiceAssistant: "वॉयस सहायक",
    voiceComingSoon: "वॉयस AI अगले चरण में जुड़ेगा।",
    askAnything: "AYVAM AI से कुछ भी पूछें...",
    aiDisclaimer: "AI से गलती हो सकती है। महत्वपूर्ण कृषि निर्णयों को कृषि विशेषज्ञ से सत्यापित करें।",
    mandalPlaceholder: "मंडल / उप-जिला",
    latitudePlaceholder: "उदा. 16.7375",
    longitudePlaceholder: "उदा. 78.4867",
    acres: "एकड़",
    rice: "चावल",
    cotton: "कपास",
    maize: "मक्का",
    chilli: "मिर्च",
    groundnut: "मूंगफली",
    soybean: "सोयाबीन",
    turmeric: "हल्दी",
    other: "अन्य",
    drip: "ड्रिप",
    sprinkler: "स्प्रिंकलर",
    borewell: "बोरवेल",
    canal: "नहर",
    rainfed: "वर्षा आधारित",
    enterFarmName: "कृपया खेत का नाम दर्ज करें।",
    confirmDelete: "क्या आप इस खेत को हटाना चाहते हैं?",
    responseUnavailable: "उत्तर उपलब्ध नहीं है।",
    backendFailed: "बैकएंड अनुरोध विफल हुआ।",
    backendConnectionError: "AYVAM AI बैकएंड से कनेक्ट नहीं हो सका। बैकएंड सर्वर चल रहा है यह सुनिश्चित करें।",
    delete: "हटाएं",
    farmer: "किसान",
    ayvamUser: "AYVAM उपयोगकर्ता",
    mainMenu: "मुख्य मेनू",
    sidebarCompanion: "आपका डिजिटल खेती साथी",
    askAI: "AI से पूछें",
    smartFarmingFuture: "बेहतर भविष्य के लिए स्मार्ट खेती",
  },
  sd: {
    dashboard: "ڊيش بورڊ",
    aiAssistant: "AI مددگار",
    myFarms: "منهنجا کيت",
    cropAI: "فصل AI",
    disease: "بيماري سڃاڻپ",
    weather: "موسم",
    fertilizer: "ڀاڻ رهنمائي",
    alerts: "سمارٽ الرٽ",
    welcome: "ڀليڪار",
    goodMorning: "صبح بخير هاري!",

    goodAfternoon: "منجهند جو سلام، هاري!",

    goodEvening: "شام جو سلام، هاري!",

    goodNight: "رات جو سلام، هاري!",
    farmLocation: "کيت جي جاءِ",
    addLocation: "جاءِ شامل ڪريو",
    aiFarming: "AI بنياد زراعت",
    growSmarter: "سمجهه سان پوکيو.",
    farmBetter: "بهتر پوک ڪريو.",
    heroText: "فصل صلاح",
    cropRecommendation: "کيت جا تفصيل",
    farmOverview: "موجوده فصل منصوبو",
    currentPlan: "سڀ ڏسو",
    viewAll: "فعال کيت",
    activeFarms: "رجسٽر ٿيل کيت",
    farmsRegistered: "پهريون کيت شامل ڪريو",
    addFirstFarm: "ڪل ايراضي",
    totalArea: "ڪل کيت ايراضي",
    combinedArea: "موجوده فصل",
    currentCrop: "توهان جي کيت منصوبي مان",
    fromFarmPlan: "فصل منصوبو شروع ڪريو",
    startCropPlan: "AI حالت",
    aiStatus: "تيار",
    ready: "توهان جي کيت جي معلومات موجود آهي",
    farmDataAvailable: "ذاتي AI صلاح لاءِ کيت شامل ڪريو",
    waitingFarmData: "AYVAM AI ڇا ڪري سگهي ٿو؟",
    whatCanAI: "توهان جو ڊجيٽل زرعي مددگار",
    digitalAssistant: "فصل صلاح",
    cropRecommendationTitle: "کيت جي حالت مطابق AI فصل صلاح حاصل ڪريو.",
    cropRecommendationText: "ڏسو",
    explore: "بيماري سڃاڻپ",
    diseaseTitle: "فصل جي تصوير اپلوڊ ڪري ممڪن بيماري سڃاڻو.",
    diseaseText: "تصوير اپلوڊ ڪريو",
    uploadImage: "موسم ڄاڻ",
    weatherTitle: "بهتر زرعي فيصلا لاءِ موسم ڄاڻ استعمال ڪريو.",
    weatherText: "موسم ڏسو",
    checkWeather: "ڀاڻ رهنمائي",
    fertilizerTitle: "ڀاڻ استعمال ۽ فصل غذائيت بابت رهنمائي حاصل ڪريو.",
    fertilizerText: "رهنمائي ڏسو",
    viewGuide: "سمارٽ الرٽ",
    smartAlerts: "اهم ياد ڏياريندڙ ۽ زرعي الرٽ حاصل ڪريو.",
    smartAlertsText: "دستياب ناهي",
    setupAlerts: "دستياب ناهي",
    farmManagement: "دستياب ناهي",
    manageFarms: "دستياب ناهي",
    addNewFarm: "دستياب ناهي",
    noFarms: "دستياب ناهي",
    noFarmsText: "دستياب ناهي",
    addYourFirstFarm: "دستياب ناهي",
    updateFarm: "دستياب ناهي",
    createFarm: "دستياب ناهي",
    editFarm: "دستياب ناهي",
    close: "دستياب ناهي",
    farmName: "دستياب ناهي",
    farmNamePlaceholder: "دستياب ناهي",
    farmNameHelp: "دستياب ناهي",
    locationPlaceholder: "دستياب ناهي",
    farmArea: "دستياب ناهي",
    crop: "دستياب ناهي",
    selectCrop: "دستياب ناهي",
    irrigation: "دستياب ناهي",
    selectIrrigation: "دستياب ناهي",
    plantingDate: "دستياب ناهي",
    soilType: "مٽيءَ جو قسم",
    cancel: "دستياب ناهي",
    saveFarm: "دستياب ناهي",
    saveChanges: "دستياب ناهي",
    locationLabel: "دستياب ناهي",
    areaLabel: "دستياب ناهي",
    cropLabel: "دستياب ناهي",
    irrigationLabel: "دستياب ناهي",
    plantingDateLabel: "دستياب ناهي",
    notSelected: "دستياب ناهي",
    notSet: "دستياب ناهي",
    viewCropPlan: "دستياب ناهي",
    comingSoon: "دستياب ناهي",
    backDashboard: "دستياب ناهي",
    language: "भाषा",
    theme: "थीम",
    lightTheme: "लाइट",
    darkTheme: "डार्क",
    latitude: "अक्षांश",
    longitude: "देशांतर",
    useCurrentLocation: "वर्तमान स्थान का उपयोग करें",
    detectingLocation: "स्थान खोजा जा रहा है...",
    locationDetected: "स्थान मिल गया",
    locationPermissionDenied: "स्थान अनुमति नहीं मिली",
    locationUnavailable: "स्थान नहीं मिल सका",
    locationCoordinates: "निर्देशांक",
    village: "गाँव / स्थान",
    mandal: "मंडल",
    district: "जिला",
    state: "राज्य",
    openAIAssistant: "AI सहायक खोलें",
    aiFarmingAssistant: "AI कृषि सहायक",
    intelligentAgricultureAssistant: "आपका बुद्धिमान कृषि सहायक",
    helloFarmer: "नमस्ते किसान! 👋",
    aiWelcomeText: "मैं AYVAM AI हूँ। अपने खेत, फसल, मौसम या कृषि के बारे में पूछें।",
    cropRecommendationShort: "फसल सुझाव",
    weatherAdvice: "मौसम सलाह",
    diseaseHelp: "रोग सहायता",
    irrigationAdvice: "सिंचाई सलाह",
    voiceAssistant: "वॉयस सहायक",
    voiceComingSoon: "वॉयस AI अगले चरण में जुड़ेगा।",
    askAnything: "AYVAM AI से कुछ भी पूछें...",
    aiDisclaimer: "AI से गलती हो सकती है। महत्वपूर्ण कृषि निर्णयों को कृषि विशेषज्ञ से सत्यापित करें।",
    mandalPlaceholder: "मंडल / उप-जिला",
    latitudePlaceholder: "उदा. 16.7375",
    longitudePlaceholder: "उदा. 78.4867",
    acres: "एकड़",
    rice: "चावल",
    cotton: "कपास",
    maize: "मक्का",
    chilli: "मिर्च",
    groundnut: "मूंगफली",
    soybean: "सोयाबीन",
    turmeric: "हल्दी",
    other: "अन्य",
    drip: "ड्रिप",
    sprinkler: "स्प्रिंकलर",
    borewell: "बोरवेल",
    canal: "नहर",
    rainfed: "वर्षा आधारित",
    enterFarmName: "कृपया खेत का नाम दर्ज करें।",
    confirmDelete: "क्या आप इस खेत को हटाना चाहते हैं?",
    responseUnavailable: "उत्तर उपलब्ध नहीं है।",
    backendFailed: "बैकएंड अनुरोध विफल हुआ।",
    backendConnectionError: "AYVAM AI बैकएंड से कनेक्ट नहीं हो सका। बैकएंड सर्वर चल रहा है यह सुनिश्चित करें।",
    delete: "हटाएं",
    farmer: "किसान",
    ayvamUser: "AYVAM उपयोगकर्ता",
    mainMenu: "मुख्य मेनू",
    sidebarCompanion: "आपका डिजिटल खेती साथी",
    askAI: "AI से पूछें",
    smartFarmingFuture: "बेहतर भविष्य के लिए स्मार्ट खेती",
  },
  ta: {
    dashboard: "டாஷ்போர்டு",
    aiAssistant: "AI உதவியாளர்",
    myFarms: "என் பண்ணைகள்",
    cropAI: "பயிர் AI",
    disease: "நோய் கண்டறிதல்",
    weather: "வானிலை",
    fertilizer: "உர வழிகாட்டி",
    alerts: "ஸ்மார்ட் எச்சரிக்கைகள்",
    welcome: "மீண்டும் வரவேற்கிறோம்",
    goodMorning: "காலை வணக்கம் விவசாயி!",

    goodAfternoon: "மதிய வணக்கம் விவசாயி!",

    goodEvening: "மாலை வணக்கம் விவசாயி!",

    goodNight: "இரவு வணக்கம் விவசாயி!",
    cropCalendar: "பயிர் நாட்காட்டி",
    cropLibrary: "பூச்சிகள் & நோய்கள் நூலகம்",
    communityForum: "கிசான் சௌபால்",
    mandiPrices: "மண்டி விலைகள்",
    sprayIrrigation: "தெளிப்பு & நீர்ப்பாசனம்",
    profitCalculator: "லாப கால்குலேட்டர்",

    farmLocation: "பண்ணை இருப்பிடம்",
    addLocation: "இருப்பிடத்தைச் சேர்க்கவும்",
    aiFarming: "AI சார்ந்த விவசாயம்",
    growSmarter: "புத்திசாலித்தனமாக பயிரிடுங்கள்.",
    farmBetter: "சிறந்த விவசாயம் செய்யுங்கள்.",
    heroText: "பயிர் பரிந்துரை",
    cropRecommendation: "பண்ணை விவரங்கள்",
    farmOverview: "தற்போதைய பயிர் திட்டம்",
    currentPlan: "அனைத்தையும் பார்க்கவும்",
    viewAll: "செயலில் உள்ள பண்ணைகள்",
    activeFarms: "பதிவுசெய்யப்பட்ட பண்ணைகள்",
    farmsRegistered: "முதல் பண்ணையைச் சேர்க்கவும்",
    addFirstFarm: "மொத்த பரப்பளவு",
    totalArea: "மொத்த பண்ணை பரப்பளவு",
    combinedArea: "தற்போதைய பயிர்",
    currentCrop: "உங்கள் பண்ணை திட்டத்திலிருந்து",
    fromFarmPlan: "பயிர் திட்டத்தைத் தொடங்கவும்",
    startCropPlan: "AI நிலை",
    aiStatus: "தயார்",
    ready: "உங்கள் பண்ணைத் தகவல் உள்ளது",
    farmDataAvailable: "தனிப்பட்ட AI ஆலோசனைக்கு பண்ணையைச் சேர்க்கவும்",
    waitingFarmData: "AYVAM AI என்ன செய்யும்?",
    whatCanAI: "உங்கள் டிஜிட்டல் விவசாய உதவியாளர்",
    digitalAssistant: "பயிர் பரிந்துரை",
    cropRecommendationTitle: "உங்கள் பண்ணை நிலைமையின் அடிப்படையில் AI பயிர் ஆலோசனைகளைப் பெறுங்கள்.",
    cropRecommendationText: "பார்க்கவும்",
    explore: "நோய் கண்டறிதல்",
    diseaseTitle: "பயிர் படத்தைப் பதிவேற்றி சாத்தியமான நோய்களை கண்டறியவும்.",
    diseaseText: "படத்தைப் பதிவேற்றவும்",
    uploadImage: "வானிலை தகவல்",
    weatherTitle: "சிறந்த விவசாய முடிவுகளுக்கு வானிலைத் தகவலைப் பயன்படுத்தவும்.",
    weatherText: "வானிலையைப் பார்க்கவும்",
    checkWeather: "உர வழிகாட்டி",
    fertilizerTitle: "உரப் பயன்பாடு மற்றும் பயிர் ஊட்டச்சத்து குறித்து வழிகாட்டல் பெறுங்கள்.",
    fertilizerText: "வழிகாட்டியைப் பார்க்கவும்",
    viewGuide: "ஸ்மார்ட் எச்சரிக்கைகள்",
    smartAlerts: "முக்கிய நினைவூட்டல்கள் மற்றும் விவசாய எச்சரிக்கைகளைப் பெறுங்கள்.",
    smartAlertsText: "கிடைக்கவில்லை",
    setupAlerts: "கிடைக்கவில்லை",
    farmManagement: "கிடைக்கவில்லை",
    manageFarms: "கிடைக்கவில்லை",
    addNewFarm: "கிடைக்கவில்லை",
    noFarms: "கிடைக்கவில்லை",
    noFarmsText: "கிடைக்கவில்லை",
    addYourFirstFarm: "கிடைக்கவில்லை",
    updateFarm: "கிடைக்கவில்லை",
    createFarm: "கிடைக்கவில்லை",
    editFarm: "கிடைக்கவில்லை",
    close: "கிடைக்கவில்லை",
    farmName: "கிடைக்கவில்லை",
    farmNamePlaceholder: "கிடைக்கவில்லை",
    farmNameHelp: "கிடைக்கவில்லை",
    locationPlaceholder: "கிடைக்கவில்லை",
    farmArea: "கிடைக்கவில்லை",
    crop: "கிடைக்கவில்லை",
    selectCrop: "கிடைக்கவில்லை",
    irrigation: "கிடைக்கவில்லை",
    selectIrrigation: "கிடைக்கவில்லை",
    plantingDate: "கிடைக்கவில்லை",
    soilType: "மண் வகை",
    cancel: "கிடைக்கவில்லை",
    saveFarm: "கிடைக்கவில்லை",
    saveChanges: "கிடைக்கவில்லை",
    locationLabel: "கிடைக்கவில்லை",
    areaLabel: "கிடைக்கவில்லை",
    cropLabel: "கிடைக்கவில்லை",
    irrigationLabel: "கிடைக்கவில்லை",
    plantingDateLabel: "கிடைக்கவில்லை",
    notSelected: "கிடைக்கவில்லை",
    notSet: "கிடைக்கவில்லை",
    viewCropPlan: "கிடைக்கவில்லை",
    comingSoon: "கிடைக்கவில்லை",
    backDashboard: "கிடைக்கவில்லை",
    language: "भाषा",
    theme: "थीम",
    lightTheme: "लाइट",
    darkTheme: "डार्क",
    latitude: "अक्षांश",
    longitude: "देशांतर",
    useCurrentLocation: "वर्तमान स्थान का उपयोग करें",
    detectingLocation: "स्थान खोजा जा रहा है...",
    locationDetected: "स्थान मिल गया",
    locationPermissionDenied: "स्थान अनुमति नहीं मिली",
    locationUnavailable: "स्थान नहीं मिल सका",
    locationCoordinates: "निर्देशांक",
    village: "गाँव / स्थान",
    mandal: "मंडल",
    district: "जिला",
    state: "राज्य",
    openAIAssistant: "AI सहायक खोलें",
    aiFarmingAssistant: "AI कृषि सहायक",
    intelligentAgricultureAssistant: "आपका बुद्धिमान कृषि सहायक",
    helloFarmer: "नमस्ते किसान! 👋",
    aiWelcomeText: "मैं AYVAM AI हूँ। अपने खेत, फसल, मौसम या कृषि के बारे में पूछें।",
    cropRecommendationShort: "फसल सुझाव",
    weatherAdvice: "मौसम सलाह",
    diseaseHelp: "रोग सहायता",
    irrigationAdvice: "सिंचाई सलाह",
    voiceAssistant: "वॉयस सहायक",
    voiceComingSoon: "वॉयस AI अगले चरण में जुड़ेगा।",
    askAnything: "AYVAM AI से कुछ भी पूछें...",
    aiDisclaimer: "AI से गलती हो सकती है। महत्वपूर्ण कृषि निर्णयों को कृषि विशेषज्ञ से सत्यापित करें।",
    mandalPlaceholder: "मंडल / उप-जिला",
    latitudePlaceholder: "उदा. 16.7375",
    longitudePlaceholder: "उदा. 78.4867",
    acres: "एकड़",
    rice: "चावल",
    cotton: "कपास",
    maize: "मक्का",
    chilli: "मिर्च",
    groundnut: "मूंगफली",
    soybean: "सोयाबीन",
    turmeric: "हल्दी",
    other: "अन्य",
    drip: "ड्रिप",
    sprinkler: "स्प्रिंकलर",
    borewell: "बोरवेल",
    canal: "नहर",
    rainfed: "वर्षा आधारित",
    enterFarmName: "कृपया खेत का नाम दर्ज करें।",
    confirmDelete: "क्या आप इस खेत को हटाना चाहते हैं?",
    responseUnavailable: "उत्तर उपलब्ध नहीं है।",
    backendFailed: "बैकएंड अनुरोध विफल हुआ।",
    backendConnectionError: "AYVAM AI बैकएंड से कनेक्ट नहीं हो सका। बैकएंड सर्वर चल रहा है यह सुनिश्चित करें।",
    delete: "हटाएं",
    farmer: "किसान",
    ayvamUser: "AYVAM उपयोगकर्ता",
    mainMenu: "मुख्य मेनू",
    sidebarCompanion: "आपका डिजिटल खेती साथी",
    askAI: "AI से पूछें",
    smartFarmingFuture: "बेहतर भविष्य के लिए स्मार्ट खेती",
  },
  te: {
    dashboard: "డ్యాష్‌బోర్డ్",
    aiAssistant: "AI సహాయకుడు",
    myFarms: "నా పొలాలు",
    cropAI: "పంట AI",
    disease: "వ్యాధి గుర్తింపు",
    weather: "వాతావరణం",
    fertilizer: "ఎరువుల మార్గదర్శకం",
    alerts: "స్మార్ట్ అలర్ట్స్",
    welcome: "స్వాగతం",
    goodMorning: "శుభోదయం రైతు గారూ!",

    goodAfternoon: "శుభ మధ్యాహ్నం రైతన్న!",

    goodEvening: "శుభ సాయంత్రం రైతన్న!",

    goodNight: "శుభ రాత్రి రైతన్న!",
    cropCalendar: "పంట క్యాలెండర్",
    cropLibrary: "చీడపీడలు & వ్యాధుల గ్రంథాలయం",
    communityForum: "కిసాన్ చౌపాల్",
    mandiPrices: "మండి ధరలు",
    sprayIrrigation: "పిచికారి & నీటిపారుదల",
    profitCalculator: "లాభ కాలిక్యులేటర్",

    farmLocation: "పొలం స్థానం",
    addLocation: "స్థానం జోడించండి",
    aiFarming: "AI ఆధారిత వ్యవసాయం",
    growSmarter: "తెలివిగా పండించండి.",
    farmBetter: "మెరుగైన వ్యవసాయం చేయండి.",
    heroText: "AYVAM AI కృత్రిమ మేధస్సు, పొలం డేటా మరియు వ్యవసాయ సమాచారం ద్వారా మెరుగైన వ్యవసాయ నిర్ణయాలు తీసుకోవడంలో సహాయపడుతుంది.",
    cropRecommendation: "పంట సిఫార్సు",
    farmOverview: "పొలం వివరాలు",
    currentPlan: "ప్రస్తుత పంట ప్రణాళిక",
    viewAll: "అన్నీ చూడండి",
    activeFarms: "క్రియాశీల పొలాలు",
    farmsRegistered: "పొలాలు నమోదు చేయబడ్డాయి",
    addFirstFarm: "మొదటి పొలాన్ని జోడించండి",
    totalArea: "మొత్తం విస్తీర్ణం",
    combinedArea: "పొలాల మొత్తం విస్తీర్ణం",
    currentCrop: "ప్రస్తుత పంట",
    fromFarmPlan: "మీ పొలం ప్రణాళిక నుండి",
    startCropPlan: "పంట ప్రణాళిక ప్రారంభించండి",
    aiStatus: "AI స్థితి",
    ready: "సిద్ధంగా ఉంది",
    farmDataAvailable: "మీ పొలం డేటా అందుబాటులో ఉంది",
    waitingFarmData: "వ్యక్తిగతీకరించిన AI సూచనల కోసం పొలాన్ని జోడించండి",
    whatCanAI: "AYVAM AI ఏమి చేయగలదు?",
    digitalAssistant: "మీ డిజిటల్ వ్యవసాయ సహాయకుడు",
    cropRecommendationTitle: "పంట సిఫార్సు",
    cropRecommendationText: "మీ పొలం పరిస్థితుల ఆధారంగా AI పంట సూచనలు పొందండి.",
    explore: "చూడండి",
    diseaseTitle: "వ్యాధి గుర్తింపు",
    diseaseText: "పంట చిత్రాన్ని అప్‌లోడ్ చేసి మొక్కల వ్యాధులను గుర్తించండి.",
    uploadImage: "చిత్రాన్ని అప్‌లోడ్ చేయండి",
    weatherTitle: "వాతావరణ సమాచారం",
    weatherText: "మెరుగైన వ్యవసాయ నిర్ణయాల కోసం వాతావరణ సమాచారాన్ని ఉపయోగించండి.",
    checkWeather: "వాతావరణం చూడండి",
    fertilizerTitle: "ఎరువుల మార్గదర్శకం",
    fertilizerText: "ఎరువుల వినియోగం మరియు పంట పోషకాల గురించి మార్గదర్శకం పొందండి.",
    viewGuide: "మార్గదర్శకం చూడండి",
    smartAlerts: "స్మార్ట్ అలర్ట్స్",
    smartAlertsText: "ముఖ్యమైన రిమైండర్లు మరియు వ్యవసాయ అలర్ట్స్ పొందండి.",
    setupAlerts: "అలర్ట్స్ ఏర్పాటు చేయండి",
    farmManagement: "పొలం నిర్వహణ",
    manageFarms: "మీ పొలాలు మరియు పంట సమాచారాన్ని నిర్వహించండి",
    addNewFarm: "కొత్త పొలం జోడించండి",
    noFarms: "ఇంకా పొలాలు జోడించలేదు",
    noFarmsText: "వ్యక్తిగతీకరించిన వ్యవసాయ సూచనలను పొందడానికి మీ మొదటి పొలాన్ని జోడించండి.",
    addYourFirstFarm: "మొదటి పొలాన్ని జోడించండి",
    updateFarm: "మీ పొలం సమాచారాన్ని మార్చండి",
    createFarm: "కొత్త పొలం సృష్టించండి",
    editFarm: "పొలం మార్చండి",
    close: "మూసివేయండి",
    farmName: "పొలం పేరు",
    farmNamePlaceholder: "ఉదాహరణ: మాహి ఫారం",
    farmNameHelp: "మీ పొలానికి మీకు నచ్చిన పేరు ఇవ్వవచ్చు.",
    locationPlaceholder: "ఉదాహరణ: మహబూబ్‌నగర్, తెలంగాణ",
    farmArea: "పొలం విస్తీర్ణం",
    crop: "పంట",
    selectCrop: "పంట ఎంచుకోండి",
    irrigation: "నీటిపారుదల",
    selectIrrigation: "నీటిపారుదల ఎంచుకోండి",
    plantingDate: "నాటిన తేదీ",
    soilType: "నేల రకం",
    cancel: "రద్దు",
    saveFarm: "పొలం సేవ్ చేయండి",
    saveChanges: "మార్పులు సేవ్ చేయండి",
    locationLabel: "స్థానం",
    areaLabel: "విస్తీర్ణం",
    cropLabel: "పంట",
    irrigationLabel: "నీటిపారుదల",
    plantingDateLabel: "నాటిన తేదీ",
    notSelected: "ఎంచుకోలేదు",
    notSet: "సెట్ చేయలేదు",
    viewCropPlan: "పంట AI ప్రణాళిక చూడండి",
    comingSoon: "ఈ ఫీచర్ త్వరలో అందుబాటులోకి వస్తుంది.",
    backDashboard: "డ్యాష్‌బోర్డ్‌కు తిరిగి వెళ్లండి",
    language: "భాష",
    theme: "థీమ్",
    lightTheme: "లైట్",
    darkTheme: "డార్క్",
    latitude: "అక్షాంశం",
    longitude: "రేఖాంశం",
    useCurrentLocation: "ప్రస్తుత స్థానాన్ని ఉపయోగించండి",
    detectingLocation: "స్థానాన్ని గుర్తిస్తోంది...",
    locationDetected: "స్థానం గుర్తించబడింది",
    locationPermissionDenied: "స్థానం అనుమతి నిరాకరించబడింది",
    locationUnavailable: "స్థానాన్ని గుర్తించలేకపోయాము",
    locationCoordinates: "కోఆర్డినేట్లు",
    village: "గ్రామం / ప్రాంతం",
    mandal: "మండలం",
    district: "జిల్లా",
    state: "రాష్ట్రం",
    openAIAssistant: "AI సహాయకుడిని తెరవండి",
    aiFarmingAssistant: "AI వ్యవసాయ సహాయకుడు",
    intelligentAgricultureAssistant: "మీ తెలివైన వ్యవసాయ సహాయకుడు",
    helloFarmer: "నమస్కారం రైతు గారూ! 👋",
    aiWelcomeText: "నేను AYVAM AI. మీ పొలం, పంట, వాతావరణం లేదా వ్యవసాయం గురించి అడగండి.",
    cropRecommendationShort: "పంట సిఫార్సు",
    weatherAdvice: "వాతావరణ సలహా",
    diseaseHelp: "వ్యాధి సహాయం",
    irrigationAdvice: "నీటిపారుదల సలహా",
    voiceAssistant: "వాయిస్ సహాయకుడు",
    voiceComingSoon: "వాయిస్ AI తదుపరి దశలో అనుసంధానించబడుతుంది.",
    askAnything: "AYVAM AIని ఏదైనా అడగండి...",
    aiDisclaimer: "AYVAM AIలో పొరపాట్లు ఉండవచ్చు. ముఖ్యమైన వ్యవసాయ నిర్ణయాలను నిపుణుడితో ధృవీకరించండి.",
    mandalPlaceholder: "మండలం / ఉపజిల్లా",
    latitudePlaceholder: "ఉదా. 16.7375",
    longitudePlaceholder: "ఉదా. 78.4867",
    acres: "ఎకరాలు",
    rice: "వరి",
    cotton: "పత్తి",
    maize: "మొక్కజొన్న",
    chilli: "మిరప",
    groundnut: "వేరుశెనగ",
    soybean: "సోయాబీన్",
    turmeric: "పసుపు",
    other: "ఇతర",
    drip: "డ్రిప్",
    sprinkler: "స్ప్రింక్లర్",
    borewell: "బోర్‌వెల్",
    canal: "కాలువ",
    rainfed: "వర్షాధారిత",
    enterFarmName: "దయచేసి పొలం పేరు నమోదు చేయండి.",
    confirmDelete: "ఈ పొలాన్ని తొలగించాలా?",
    responseUnavailable: "సమాధానం రూపొందించలేకపోయాము.",
    backendFailed: "బ్యాకెండ్ అభ్యర్థన విఫలమైంది.",
    backendConnectionError: "AYVAM AI బ్యాకెండ్‌కు కనెక్ట్ కాలేకపోయాము. బ్యాకెండ్ సర్వర్ నడుస్తుందో చూడండి.",
    delete: "తొలగించండి",
    farmer: "రైతు",
    ayvamUser: "AYVAM వినియోగదారు",
    mainMenu: "ప్రధాన మెనూ",
    sidebarCompanion: "మీ డిజిటల్ వ్యవసాయ సహచరుడు",
    askAI: "AIని అడగండి",
    smartFarmingFuture: "మెరుగైన భవిష్యత్తు కోసం స్మార్ట్ వ్యవసాయం",
  },
  ur: {
    dashboard: "ڈیش بورڈ",
    aiAssistant: "AI معاون",
    myFarms: "میرے کھیت",
    cropAI: "فصل AI",
    disease: "بیماری کی شناخت",
    weather: "موسم",
    fertilizer: "کھاد رہنمائی",
    alerts: "اسمارٹ الرٹس",
    welcome: "خوش آمدید",
    goodMorning: "صبح بخیر کسان!",

    goodAfternoon: "دوپہر بخیر کسان!",

    goodEvening: "شام بخیر کسان!",

    goodNight: "شب بخیر کسان!",
    farmLocation: "کھیت کا مقام",
    addLocation: "مقام شامل کریں",
    aiFarming: "AI پر مبنی زراعت",
    growSmarter: "سمجھداری سے کاشت کریں۔",
    farmBetter: "بہتر کاشت کریں۔",
    heroText: "فصل کی سفارش",
    cropRecommendation: "کھیت کی تفصیل",
    farmOverview: "موجودہ فصل کا منصوبہ",
    currentPlan: "سب دیکھیں",
    viewAll: "فعال کھیت",
    activeFarms: "رجسٹرڈ کھیت",
    farmsRegistered: "پہلا کھیت شامل کریں",
    addFirstFarm: "کل رقبہ",
    totalArea: "کل کھیت کا رقبہ",
    combinedArea: "موجودہ فصل",
    currentCrop: "آپ کے کھیت کے منصوبے سے",
    fromFarmPlan: "فصل کا منصوبہ شروع کریں",
    startCropPlan: "AI حیثیت",
    aiStatus: "تیار",
    ready: "آپ کے کھیت کا ڈیٹا دستیاب ہے",
    farmDataAvailable: "ذاتی AI مشورے کے لیے کھیت شامل کریں",
    waitingFarmData: "AYVAM AI کیا کر سکتا ہے؟",
    whatCanAI: "آپ کا ڈیجیٹل زرعی معاون",
    digitalAssistant: "فصل کی سفارش",
    cropRecommendationTitle: "کھیت کی حالت کے مطابق AI فصل کی تجاویز حاصل کریں۔",
    cropRecommendationText: "دیکھیں",
    explore: "بیماری کی شناخت",
    diseaseTitle: "فصل کی تصویر اپلوڈ کرکے ممکنہ بیماری شناخت کریں۔",
    diseaseText: "تصویر اپلوڈ کریں",
    uploadImage: "موسم کی معلومات",
    weatherTitle: "بہتر زرعی فیصلوں کے لیے موسم کی معلومات استعمال کریں۔",
    weatherText: "موسم دیکھیں",
    checkWeather: "کھاد رہنمائی",
    fertilizerTitle: "کھاد کے استعمال اور فصل کی غذائیت پر رہنمائی حاصل کریں۔",
    fertilizerText: "رہنمائی دیکھیں",
    viewGuide: "اسمارٹ الرٹس",
    smartAlerts: "اہم یاد دہانیاں اور زرعی الرٹس حاصل کریں۔",
    smartAlertsText: "دستیاب نہیں",
    setupAlerts: "دستیاب نہیں",
    farmManagement: "دستیاب نہیں",
    manageFarms: "دستیاب نہیں",
    addNewFarm: "دستیاب نہیں",
    noFarms: "دستیاب نہیں",
    noFarmsText: "دستیاب نہیں",
    addYourFirstFarm: "دستیاب نہیں",
    updateFarm: "دستیاب نہیں",
    createFarm: "دستیاب نہیں",
    editFarm: "دستیاب نہیں",
    close: "دستیاب نہیں",
    farmName: "دستیاب نہیں",
    farmNamePlaceholder: "دستیاب نہیں",
    farmNameHelp: "دستیاب نہیں",
    locationPlaceholder: "دستیاب نہیں",
    farmArea: "دستیاب نہیں",
    crop: "دستیاب نہیں",
    selectCrop: "دستیاب نہیں",
    irrigation: "دستیاب نہیں",
    selectIrrigation: "دستیاب نہیں",
    plantingDate: "دستیاب نہیں",
    soilType: "مٹی کی قسم",
    cancel: "دستیاب نہیں",
    saveFarm: "دستیاب نہیں",
    saveChanges: "دستیاب نہیں",
    locationLabel: "دستیاب نہیں",
    areaLabel: "دستیاب نہیں",
    cropLabel: "دستیاب نہیں",
    irrigationLabel: "دستیاب نہیں",
    plantingDateLabel: "دستیاب نہیں",
    notSelected: "دستیاب نہیں",
    notSet: "دستیاب نہیں",
    viewCropPlan: "دستیاب نہیں",
    comingSoon: "دستیاب نہیں",
    backDashboard: "دستیاب نہیں",
    language: "भाषा",
    theme: "थीम",
    lightTheme: "लाइट",
    darkTheme: "डार्क",
    latitude: "अक्षांश",
    longitude: "देशांतर",
    useCurrentLocation: "वर्तमान स्थान का उपयोग करें",
    detectingLocation: "स्थान खोजा जा रहा है...",
    locationDetected: "स्थान मिल गया",
    locationPermissionDenied: "स्थान अनुमति नहीं मिली",
    locationUnavailable: "स्थान नहीं मिल सका",
    locationCoordinates: "निर्देशांक",
    village: "गाँव / स्थान",
    mandal: "मंडल",
    district: "जिला",
    state: "राज्य",
    openAIAssistant: "AI सहायक खोलें",
    aiFarmingAssistant: "AI कृषि सहायक",
    intelligentAgricultureAssistant: "आपका बुद्धिमान कृषि सहायक",
    helloFarmer: "नमस्ते किसान! 👋",
    aiWelcomeText: "मैं AYVAM AI हूँ। अपने खेत, फसल, मौसम या कृषि के बारे में पूछें।",
    cropRecommendationShort: "फसल सुझाव",
    weatherAdvice: "मौसम सलाह",
    diseaseHelp: "रोग सहायता",
    irrigationAdvice: "सिंचाई सलाह",
    voiceAssistant: "वॉयस सहायक",
    voiceComingSoon: "वॉयस AI अगले चरण में जुड़ेगा।",
    askAnything: "AYVAM AI से कुछ भी पूछें...",
    aiDisclaimer: "AI से गलती हो सकती है। महत्वपूर्ण कृषि निर्णयों को कृषि विशेषज्ञ से सत्यापित करें।",
    mandalPlaceholder: "मंडल / उप-जिला",
    latitudePlaceholder: "उदा. 16.7375",
    longitudePlaceholder: "उदा. 78.4867",
    acres: "एकड़",
    rice: "चावल",
    cotton: "कपास",
    maize: "मक्का",
    chilli: "मिर्च",
    groundnut: "मूंगफली",
    soybean: "सोयाबीन",
    turmeric: "हल्दी",
    other: "अन्य",
    drip: "ड्रिप",
    sprinkler: "स्प्रिंकलर",
    borewell: "बोरवेल",
    canal: "नहर",
    rainfed: "वर्षा आधारित",
    enterFarmName: "कृपया खेत का नाम दर्ज करें।",
    confirmDelete: "क्या आप इस खेत को हटाना चाहते हैं?",
    responseUnavailable: "उत्तर उपलब्ध नहीं है।",
    backendFailed: "बैकएंड अनुरोध विफल हुआ।",
    backendConnectionError: "AYVAM AI बैकएंड से कनेक्ट नहीं हो सका। बैकएंड सर्वर चल रहा है यह सुनिश्चित करें।",
    delete: "हटाएं",
    farmer: "किसान",
    ayvamUser: "AYVAM उपयोगकर्ता",
    mainMenu: "मुख्य मेनू",
    sidebarCompanion: "आपका डिजिटल खेती साथी",
    askAI: "AI से पूछें",
    smartFarmingFuture: "बेहतर भविष्य के लिए स्मार्ट खेती",
  },
};;

const languageOptions: { code: Language; label: string }[] = [
  { code: "en", label: "English" },
  { code: "as", label: "অসমীয়া" },
  { code: "bn", label: "বাংলা" },
  { code: "brx", label: "बड़ो" },
  { code: "doi", label: "डोगरी" },
  { code: "gu", label: "ગુજરાતી" },
  { code: "hi", label: "हिन्दी" },
  { code: "kn", label: "ಕನ್ನಡ" },
  { code: "ks", label: "کٲشُر" },
  { code: "kok", label: "कोंकणी" },
  { code: "mai", label: "मैथिली" },
  { code: "ml", label: "മലയാളം" },
  { code: "mni", label: "মৈতৈলোন" },
  { code: "mr", label: "मराठी" },
  { code: "ne", label: "नेपाली" },
  { code: "or", label: "ଓଡ଼ିଆ" },
  { code: "pa", label: "ਪੰਜਾਬੀ" },
  { code: "sa", label: "संस्कृतम्" },
  { code: "sat", label: "ᱥᱟᱱᱛᱟᱲᱤ" },
  { code: "sd", label: "سنڌي" },
  { code: "ta", label: "தமிழ்" },
  { code: "te", label: "తెలుగు" },
  { code: "ur", label: "اردو" },
];

function migrateLocalStorageKey(
  newKey: string,
  legacyKey: string
): string | null {
  try {
    const existingValue = localStorage.getItem(newKey);
    if (existingValue !== null) {
      return existingValue;
    }

    const legacyValue = localStorage.getItem(legacyKey);
    if (legacyValue === null) {
      return null;
    }

    localStorage.setItem(newKey, legacyValue);
    if (localStorage.getItem(newKey) === legacyValue) {
      localStorage.removeItem(legacyKey);
    }

    return legacyValue;
  } catch {
    try {
      return (
        localStorage.getItem(newKey) ??
        localStorage.getItem(legacyKey)
      );
    } catch {
      return null;
    }
  }
}

function AuthMethodTabs(props: {
  authTab: "password" | "mobile";
  setAuthTab: (tab: "password" | "mobile") => void;
  setAuthError: (value: string) => void;
  setAuthPhoneNotice: (value: string) => void;
  tabLabel: string;
}) {
  const active = { borderRadius: "10px", padding: "10px 12px", fontSize: "14px", fontWeight: 600, border: "1px solid #059669", background: "#ecfdf5", color: "#065f46", cursor: "pointer" } as const;
  const idle = { borderRadius: "10px", padding: "10px 12px", fontSize: "14px", fontWeight: 600, border: "1px solid #d1d5db", background: "#fff", color: "#374151", cursor: "pointer" } as const;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginBottom: "16px" }} role="group" aria-label="Sign-in method">
      <button type="button" aria-pressed={props.authTab === "password"} onClick={() => { props.setAuthTab("password"); props.setAuthError(""); }} style={props.authTab === "password" ? active : idle}>
        Username & Password
      </button>
      <button type="button" aria-pressed={props.authTab === "mobile"} onClick={() => { props.setAuthTab("mobile"); props.setAuthError(""); props.setAuthPhoneNotice(""); }} style={props.authTab === "mobile" ? active : idle}>
        💬 {props.tabLabel}
      </button>
    </div>
  );
}

function AuthPhoneOtpStep(props: {
  otp: string;
  setOtp: (value: string) => void;
  notice: string;
  submitting: boolean;
  channel?: PhoneOtpChannel;
  strings: ReturnType<typeof getWhatsAppOtpStrings>;
  onResend: () => void;
  onVerify: () => void;
  onChangeNumber: () => void;
}) {
  const channel = props.channel || "whatsapp";
  return (
    <>
      <div className="form-group">
        <label>
          {channel === "sms"
            ? "Enter the 6-digit SMS code"
            : "Enter the 6-digit WhatsApp code"}
        </label>
        <input type="text" inputMode="numeric" autoComplete="one-time-code" placeholder="123456" maxLength={6} value={props.otp} onChange={(e) => props.setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} />
      </div>
      {props.notice && (
        <div role="status" style={{ color: "#0369a1", background: "#f0f9ff", padding: "12px", borderRadius: "8px", marginBottom: "16px", fontSize: "13px" }}>{props.notice}</div>
      )}
      <div className="modal-actions">
        <button type="button" className="secondary-button" disabled={props.submitting} onClick={props.onResend}>
          {props.submitting ? props.strings.sending : props.strings.resendButton}
        </button>
        <button type="button" className="primary-button" disabled={props.submitting} onClick={props.onVerify}>
          {props.submitting ? "Verifying…" : "Verify and sign in"}
        </button>
      </div>
      <button type="button" onClick={props.onChangeNumber} style={{ display: "block", width: "100%", marginTop: "10px", border: "none", background: "none", color: "#059669", fontSize: "13px", fontWeight: 600, cursor: "pointer" }}>
        Change phone number
      </button>
    </>
  );
}

function App() {
  const {
    session: authSession,
    setSession,
    clearSession,
    setLanguagePreference,
  } = useAuth();
  const [activePage, setActivePage] =
    useState("Dashboard");

  const [regionMode, setRegionMode] = useState<RegionMode>(() => {
    initRegionMode();
    return getRegionMode();
  });
  const regionConfig = getRegionConfig();
  const regionAreaLabel = getAreaLabel();
  const toggleRegionMode = () => {
    const next: RegionMode = regionMode === "india" ? "global" : "india";
    persistRegionMode(next);
    setRegionMode(next);
  };

  const [treatmentSlipMessage, setTreatmentSlipMessage] = useState("");
  const [showOfflineGuideOnDisease, setShowOfflineGuideOnDisease] = useState(false);

  const [mobileMenuOpen, setMobileMenuOpen] =
    useState(false);

  const [agriStoreInitialView, setAgriStoreInitialView] =
    useState<"products" | "list">("products");

  const goToPage = (page: string) => {
    if (page !== "Agri Store") {
      setAgriStoreInitialView("products");
    }
    setActivePage(page);
    setMobileMenuOpen(false);
  };

  const [language, setLanguage] =
    useState<Language>(() => {
      const savedLanguage =
        migrateLocalStorageKey(
          "ayvam-language",
          "agrivision-language"
        ) as Language | null;

      return savedLanguage &&
        languageOptions.some((option) => option.code === savedLanguage)
        ? savedLanguage
        : "en";
    });

      // AYVAM AI authentication
  const authFarmer: AuthFarmer | null = authSession?.farmer ?? null;
  const initialAuthSession = useRef(authSession);
      const [isOnline, setIsOnline] = useState(() => navigator.onLine);
      const [offlineQueueCount, setOfflineQueueCount] = useState(0);
  const [offlineAssistantModelStatus, setOfflineAssistantModelStatus] =
    useState<OfflineAssistantModelStatus>({
      state: "not-configured",
      modelId: null,
    });
  const [storeRecommendation, setStoreRecommendation] =
    useState<StoreRecommendation | null>(null);
  const [preparingStoreRecommendation, setPreparingStoreRecommendation] =
    useState("");

  useEffect(() => {
    let active = true;
    void getOfflineAssistantModelStatus()
      .then((status) => {
        if (active) setOfflineAssistantModelStatus(status);
      })
      .catch((error: unknown) => {
        console.error("Could not check the offline assistant model:", error);
        if (active) {
          setOfflineAssistantModelStatus({
            state: "error",
            modelId: null,
            message: "Offline model status could not be checked.",
          });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const syncQueuedLogs = async () => {
      try {
        const offline = await import("./offlineDisease");
        if (!active) return;
        await offline.syncOfflineDiagnosisLogs();
        if (active) {
          setOfflineQueueCount(offline.getQueuedOfflineDiagnosisCount());
        }
      } catch (error) {
        console.error("Offline disease sync initialization failed:", error);
      }
    };
    const handleOnline = () => {
      setIsOnline(true);
      void syncQueuedLogs();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    void syncQueuedLogs();
    return () => {
      active = false;
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [authFarmer?.id]);

  const [authLoading, setAuthLoading] =
    useState(true);

  const [showOnboarding, setShowOnboarding] =
    useState(false);

  const [showAuthModal, setShowAuthModal] =
    useState(false);

  const [authMode, setAuthMode] =
    useState<"login" | "register">("login");

  const [authUsername, setAuthUsername] =
    useState("");

  const [authPassword, setAuthPassword] =
    useState("");

    const [showPassword, setShowPassword] =
  useState(false);

  const [authError, setAuthError] =
    useState("");

    const [authSubmitting, setAuthSubmitting] =
    useState(false);

  const [authTab, setAuthTab] =
    useState<"password" | "mobile">("password");

  const [authPhone, setAuthPhone] =
    useState("");

  const [authPhoneOtp, setAuthPhoneOtp] =
    useState("");

  const [authPhoneOtpSent, setAuthPhoneOtpSent] =
    useState(false);

  const [authPhoneOtpChannel, setAuthPhoneOtpChannel] =
    useState<PhoneOtpChannel>("whatsapp");

  const [authPhoneNotice, setAuthPhoneNotice] =
    useState("");

      const [showAccountMenu, setShowAccountMenu] =
    useState(false);

  // Restore farmer login session when AYVAM AI loads
  useEffect(() => {
    let cancelled = false;

    const revokePendingSession = async () => {
      const pendingToken = localStorage.getItem("ayvam-pending-session-logout");
      if (!pendingToken) return;
      try {
        const response = await apiFetch(buildApiUrl("/api/auth/logout"), {
          method: "POST",
          credentials: "include",
          headers:
            pendingToken === "cookie-only"
              ? undefined
              : { Authorization: `Bearer ${pendingToken}` },
        });
        if (response.ok) {
          localStorage.removeItem("ayvam-pending-session-logout");
        }
      } catch (error) {
        console.error("Could not finish the pending AYVAM logout:", error);
      }
    };

    const checkAuthSession = async () => {
      let authenticated = Boolean(initialAuthSession.current?.farmer);
      try {
        await revokePendingSession();
        const response = await apiFetch(
          buildApiUrl("/api/auth/me"),
          {
            method: "GET",
            credentials: "include",
            headers: initialAuthSession.current?.token
              ? { Authorization: `Bearer ${initialAuthSession.current.token}` }
              : undefined,
          }
        );

        const data = await response.json();

        if (!cancelled && response.ok && data.success) {
          setSession(data.farmer, data.sessionToken);
          authenticated = true;
          const farmerLanguage = data.farmer?.language;
          if (
            languageOptions.some(
              (option) => option.code === farmerLanguage
            )
          ) {
            setLanguage(farmerLanguage as Language);
          }
        } else if (!cancelled && response.status === 401) {
          clearSession();
          authenticated = false;
        }
      } catch (error) {
        console.error(
          "Authentication session check failed:",
          error
        );
      } finally {
        if (!cancelled) {
          setAuthLoading(false);
          if (
            !authenticated &&
            localStorage.getItem("ayvam-onboarding-complete") !== "true" &&
            localStorage.getItem("ayvam-onboarding-dismissed") !== "true"
          ) {
            setShowOnboarding(true);
          }
        }
      }
    };

    const handleOnlineForLogout = () => void revokePendingSession();
    window.addEventListener("online", handleOnlineForLogout);
    checkAuthSession();

    return () => {
      cancelled = true;
      window.removeEventListener("online", handleOnlineForLogout);
    };
  }, [clearSession, setSession]);

  const [showLanguagePicker, setShowLanguagePicker] = useState(false);

  const [chatMessage, setChatMessage] =
    useState("");

  const [chatMessages, setChatMessages] =
    useState<ChatMessage[]>([]);
  const [assistantSpeechError, setAssistantSpeechError] =
    useState("");

  const [isAIThinking, setIsAIThinking] =
    useState(false);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return (
      migrateLocalStorageKey(
        "ayvam-theme",
        "agrivision-theme"
      ) === "dark"
    );
  });

  const [farms, setFarms] =
    useState<Farm[]>(() => {
      const savedFarms =
        migrateLocalStorageKey(
          "ayvam-farms",
          "agrivision-farms"
        );

      if (savedFarms) {
        try {
          const parsedFarms = JSON.parse(savedFarms);

          return Array.isArray(parsedFarms)
            ? parsedFarms.map((farm) => ({
                ...farm,
                latitude:
                  typeof farm.latitude === "number"
                    ? farm.latitude
                    : null,
                village:
                  typeof farm.village === "string"
                    ? farm.village
                    : farm.location || "",
                mandal:
                  typeof farm.mandal === "string"
                    ? farm.mandal
                    : "",
                district:
                  typeof farm.district === "string"
                    ? farm.district
                    : "",
                state:
                  typeof farm.state === "string"
                    ? farm.state
                    : "",
                soilType:
                  typeof farm.soilType === "string" && farm.soilType.trim()
                    ? farm.soilType
                    : "Unknown / Not Tested",
                longitude:
                  typeof farm.longitude === "number"
                    ? farm.longitude
                    : null,
              }))
            : [];
        } catch {
          return [];
        }
      }

      return [];
    });

  const [weatherFarmId, setWeatherFarmId] =
    useState<number | null>(null);

  const [weatherData, setWeatherData] =
    useState<WeatherData | null>(null);

  const [isWeatherLoading, setIsWeatherLoading] =
    useState(false);

  const [weatherError, setWeatherError] =
    useState("");

  // Disease Detection state
  const [diseaseFarmId, setDiseaseFarmId] =
    useState<number | null>(null);

  const [diseaseCrop, setDiseaseCrop] =
    useState("");

  const [diseaseImage, setDiseaseImage] =
    useState<File | null>(null);

  const [diseaseImagePreview, setDiseaseImagePreview] =
    useState("");

  const [isDiseaseAnalyzing, setIsDiseaseAnalyzing] =
    useState(false);

  // Step-by-step status shown while compressing/uploading ("Compressing
  // leaf photo..." -> "Analyzing with AI...") so a slow mobile upload or a
  // waking Render instance never looks like a frozen app.
  const [diseaseProgress, setDiseaseProgress] =
    useState("");

  const [diseaseResult, setDiseaseResult] =
    useState<any>(null);

  const [diseaseError, setDiseaseError] =
    useState("");

  const [isVoiceDiagnosisOpen, setIsVoiceDiagnosisOpen] = useState(false);
  const [isDiseaseCameraOpen, setIsDiseaseCameraOpen] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState("");
  const diseaseFileInputRef = useRef<HTMLInputElement | null>(null);

  // Crop AI state
  const [cropAIFarmId, setCropAIFarmId] =
    useState<number | null>(null);
  const [cropAISoilN, setCropAISoilN] = useState("");
  const [cropAISoilP, setCropAISoilP] = useState("");
  const [cropAISoilK, setCropAISoilK] = useState("");
  const [cropAISeason, setCropAISeason] = useState("Kharif");
  type WaterAvailability =
    | "Available"
    | "Limited"
    | "Rainfed"
    | "Assured irrigation"
    | "Unavailable";

  const [cropAIWaterAvailability, setCropAIWaterAvailability] =
    useState<WaterAvailability>("Available");
  const [cropAIPreferredCategory, setCropAIPreferredCategory] =
    useState("Any");

  const getWaterAvailabilityGuidance = (value: WaterAvailability) => {
    return getCropAiUiStrings(language).waterGuidance[value] || "";
  };
  const [cropAIResult, setCropAIResult] = useState<any>(null);
  const cropAILanguageRef = useRef<string>("");
  const [isCropAILoading, setIsCropAILoading] = useState(false);
  const [cropAIError, setCropAIError] = useState("");

  // Fertilizer Guide state
  const [fertilizerFarmId, setFertilizerFarmId] =
    useState<number | null>(null);

  const [fertilizerCrop, setFertilizerCrop] =
    useState("");

  const [fertilizerGrowthStage, setFertilizerGrowthStage] =
    useState("Vegetative");

  const [soilN, setSoilN] = useState("");
  const [soilP, setSoilP] = useState("");
  const [soilK, setSoilK] = useState("");

  const [fertilizerIrrigation, setFertilizerIrrigation] =
    useState("");

  const [fertilizerPreference, setFertilizerPreference] =
    useState("Both");

  const [fertilizerResult, setFertilizerResult] =
    useState<any>(null);

  const [isFertilizerLoading, setIsFertilizerLoading] =
    useState(false);

  const [fertilizerError, setFertilizerError] =
    useState("");

  // Smart Alerts state
  const [smartAlertsFarmId, setSmartAlertsFarmId] =
    useState<number | null>(null);

  const [smartAlertsResult, setSmartAlertsResult] =
    useState<any>(null);

  const [isSmartAlertsLoading, setIsSmartAlertsLoading] =
    useState(false);

  const [smartAlertsError, setSmartAlertsError] =
    useState("");

  // Daily Farm Report state
  const [dailyReportFarmId, setDailyReportFarmId] =
    useState<number | null>(null);

  const [dailyReportResult, setDailyReportResult] =
    useState<any>(null);

  const [isDailyReportLoading, setIsDailyReportLoading] =
    useState(false);

  const [dailyReportError, setDailyReportError] =
    useState("");

  // Farm Intelligence state
  const [farmIntelligenceFarmId, setFarmIntelligenceFarmId] =
    useState<number | null>(null);

  const [farmIntelligenceResult, setFarmIntelligenceResult] =
    useState<any>(null);

  const [isFarmIntelligenceLoading, setIsFarmIntelligenceLoading] =
    useState(false);

  const [farmIntelligenceError, setFarmIntelligenceError] =
    useState("");

  const [showFarmModal, setShowFarmModal] =
    useState(false);

  const [editingFarmId, setEditingFarmId] =
    useState<number | null>(null);

  const [farmForm, setFarmForm] =
  useState<Omit<Farm, "id">>({
    name: "",
    location: "",
    village: "",
    mandal: "",
    district: "",
    state: "",
    latitude: null,
    longitude: null,
    area: 1,
    crop: "",
    irrigation: "",
    plantingDate: "",
    soilType: "Unknown / Not Tested",
  });

  const t: Record<string, string> = (() => {
    const base = translations.en;
    const langKey = language as keyof typeof translations;
    const coreTable =
      translations[langKey] && (["en", "te", "hi", "ta"] as string[]).includes(language)
        ? { ...base, ...translations[langKey] }
        : { ...base };
    const bundle = getGeneratedLocale(language);
    if (!bundle) return coreTable;
    return mergeLocale(coreTable, bundle.app) as Record<string, string>;
  })();

  const [currentHour, setCurrentHour] = useState(new Date().getHours());

  useEffect(() => {
    const updateGreetingTime = () => setCurrentHour(new Date().getHours());
    updateGreetingTime();
    const timer = window.setInterval(updateGreetingTime, 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  const greetingKey =
    currentHour >= 5 && currentHour < 12
      ? "goodMorning"
      : currentHour >= 12 && currentHour < 17
        ? "goodAfternoon"
        : currentHour >= 17 && currentHour < 21
          ? "goodEvening"
          : "goodNight";

  const greetingText = t[greetingKey] || t.goodMorning;

  const [isDetectingLocation, setIsDetectingLocation] =
    useState(false);

  const reverseGeocodeLocation = async (
    latitude: number,
    longitude: number
  ) => {
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`,
        {
          headers: {
            Accept: "application/json",
          },
        }
      );

      if (!response.ok) {
        throw new Error("Reverse geocoding failed.");
      }

      const data = await response.json();
      const address = data.address || {};

      const village =
        address.village ||
        address.hamlet ||
        address.locality ||
        address.suburb ||
        address.town ||
        address.city ||
        address.municipality ||
        "";

      const mandal =
        address.municipality ||
        address.subdistrict ||
        address.county ||
        "";

      const district =
        address.state_district ||
        address.district ||
        "";

      const state = address.state || "";

      const locationParts = [
        village,
        mandal && mandal !== village ? mandal : "",
        district && district !== mandal ? district : "",
        state,
      ].filter(Boolean);

      setFarmForm((current) => ({
        ...current,
        location:
          locationParts.length > 0
            ? locationParts.join(", ")
            : `${latitude}, ${longitude}`,
        village,
        mandal,
        district,
        state,
      }));

      return {
        village,
        mandal,
        district,
        state,
      };
    } catch (error) {
      console.error("Reverse geocoding error:", error);
      setFarmForm((current) => ({
        ...current,
        location: `${latitude}, ${longitude}`,
      }));
      return null;
    }
  };

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      alert(t.locationUnavailable);
      return;
    }

    setIsDetectingLocation(true);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const latitude = Number(
          position.coords.latitude.toFixed(6)
        );
        const longitude = Number(
          position.coords.longitude.toFixed(6)
        );

        setFarmForm((current) => ({
          ...current,
          latitude,
          longitude,
        }));

        const result = await reverseGeocodeLocation(
          latitude,
          longitude
        );

        setIsDetectingLocation(false);

        if (result) {
          alert(t.locationDetected);
        }
      },
      (error) => {
        console.error("Geolocation error:", error);
        setIsDetectingLocation(false);

        if (error.code === error.PERMISSION_DENIED) {
          alert(t.locationPermissionDenied);
        } else {
          alert(t.locationUnavailable);
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  useEffect(() => {
    localStorage.setItem(
      "ayvam-language",
      language
    );
    setLanguagePreference(language);
    applyDocumentLanguage(language);
  }, [language, setLanguagePreference]);

  useEffect(() => {
    localStorage.setItem(
      "ayvam-farms",
      JSON.stringify(farms)
    );
  }, [farms]);

  useEffect(() => {
    localStorage.setItem(
      "ayvam-theme",
      darkMode ? "dark" : "light"
    );

    document.documentElement.classList.toggle(
      "dark-theme",
      darkMode
    );
    document.body.classList.toggle(
      "dark-theme",
      darkMode
    );
  }, [darkMode]);

  const menuItems = [
    {
      name: "Dashboard",
      label: t.dashboard,
      icon: "🏠",
    },
    {
      name: "AI Assistant",
      label: t.aiAssistant,
      icon: "🤖",
    },
    {
      name: "My Farms",
      label: t.myFarms,
      icon: "🌾",
    },
    {
      name: "Crop AI",
      label: t.cropAI,
      icon: "🌱",
    },
    {
      name: "Crop Calendar",
      label: t.cropCalendar || "Crop Calendar",
      icon: "🗓️",
    },
    {
      name: "Pests & Diseases Library",
      label: t.cropLibrary || "Pests & Diseases Library",
      icon: "🐛",
    },
    {
      name: "Kisan Chaupal",
      label: t.communityForum || "Kisan Chaupal",
      icon: "💬",
    },
    {
      name: "Mandi Prices",
      label: t.mandiPrices || "Mandi Prices",
      icon: "📊",
    },
    {
      name: "Spray & Irrigation",
      label: t.sprayIrrigation || "Spray & Irrigation",
      icon: "🌦️",
    },
    {
      name: "Profit Calculator",
      label: t.profitCalculator || "Profit Calculator",
      icon: "💰",
    },
    {
      name: "Disease Detection",
      label: t.disease,
      icon: "📷",
    },
    {
      name: "Weather",
      label: t.weather,
      icon: "🌦️",
    },
    {
      name: "Fertilizer Guide",
      label: t.fertilizer,
      icon: "🧪",
    },
    {
      name: "Government Schemes",
      label: "Government Schemes",
      icon: "🏛️",
    },
    {
      name: "Agri Store",
      label: "Agri Store",
      icon: "🛒",
    },
    {
      name: "Smart Alerts",
      label: t.alerts,
      icon: "🔔",
    },
    {
      name: "WhatsApp Alerts",
      label: "WhatsApp Alerts",
      icon: "💬",
    },
    {
      name: "Daily Farm Report",
      label: "Daily Farm Report",
      icon: "📋",
    },
    {
      name: "Farm Intelligence",
      label: "Farm Intelligence",
      icon: "🧠",
    },
  ];

  const totalArea = farms.reduce(
    (total, farm) =>
      total + Number(farm.area || 0),
    0
  );

  const currentCrop =
    farms.length > 0
      ? farms[0].crop || t.notSelected
      : t.notSet;

  const openAddFarmModal = () => {
    setEditingFarmId(null);

  setFarmForm({
  name: "",
  location: "",
  village: "",
  mandal: "",
  district: "",
  state: "",
  latitude: null,
  longitude: null,
  area: 1,
  crop: "",
  irrigation: "",
  plantingDate: "",
  soilType: "Unknown / Not Tested",
});

    setShowFarmModal(true);
  };

  const openEditFarmModal = (
    farm: Farm
  ) => {
    setEditingFarmId(farm.id);

    setFarmForm({
  name: farm.name,
  location: farm.location,
  village: farm.village ?? "",
  mandal: farm.mandal ?? "",
  district: farm.district ?? "",
  state: farm.state ?? "",
  latitude: farm.latitude ?? null,
  longitude: farm.longitude ?? null,
  area: farm.area,
  crop: farm.crop,
  irrigation: farm.irrigation,
  plantingDate: farm.plantingDate,
  soilType: farm.soilType ?? "Unknown / Not Tested",
});

    setShowFarmModal(true);
  };

  const closeFarmModal = () => {
    setShowFarmModal(false);
    setEditingFarmId(null);
  };

  const handleFarmSubmit = (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (!farmForm.name.trim()) {
      alert(t.enterFarmName);
      return;
    }

    const normalizedFarmForm = {
      ...farmForm,
      soilType: farmForm.soilType || "Unknown / Not Tested",
      location:
        farmForm.location.trim() ||
        [
          farmForm.village,
          farmForm.mandal,
          farmForm.district,
          farmForm.state,
        ]
          .filter(Boolean)
          .join(", "),
    };

    if (editingFarmId !== null) {
      setFarms((currentFarms) =>
        currentFarms.map((farm) =>
          farm.id === editingFarmId
            ? {
                ...farm,
                ...normalizedFarmForm,
              }
            : farm
        )
      );
    } else {
      const newFarm: Farm = {
        id: Date.now(),
        ...normalizedFarmForm,
      };

      setFarms((currentFarms) => [
        ...currentFarms,
        newFarm,
      ]);
    }

    closeFarmModal();
  };

  const deleteFarm = (id: number) => {
    const confirmDelete =
      window.confirm(
        t.confirmDelete
      );

    if (!confirmDelete) {
      return;
    }

    setFarms((currentFarms) =>
      currentFarms.filter(
        (farm) => farm.id !== id
      )
    );
  };


// =========================================
// WEATHER
// =========================================

const getWeatherDescription = (code: number | undefined) => {
  if (code === undefined || code === null) {
    return "Weather information unavailable";
  }

  if (code === 0) return "Clear sky";
  if (code === 1) return "Mainly clear";
  if (code === 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if ([45, 48].includes(code)) return "Fog";
  if ([51, 53, 55].includes(code)) return "Drizzle";
  if ([56, 57].includes(code)) return "Freezing drizzle";
  if ([61, 63, 65].includes(code)) return "Rain";
  if ([66, 67].includes(code)) return "Freezing rain";
  if ([71, 73, 75, 77].includes(code)) return "Snow";
  if ([80, 81, 82].includes(code)) return "Rain showers";
  if ([85, 86].includes(code)) return "Snow showers";
  if ([95].includes(code)) return "Thunderstorm";
  if ([96, 99].includes(code)) return "Thunderstorm with hail";

  return "Mixed weather";
};

const getWeatherIcon = (code: number | undefined) => {
  if (code === undefined || code === null) return "🌤️";
  if (code === 0) return "☀️";
  if ([1, 2].includes(code)) return "🌤️";
  if (code === 3) return "☁️";
  if ([45, 48].includes(code)) return "🌫️";
  if ([51, 53, 55, 56, 57].includes(code)) return "🌦️";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "🌧️";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "❄️";
  if ([95, 96, 99].includes(code)) return "⛈️";
  return "🌤️";
};

const formatForecastDate = (dateString: string | undefined, index: number) => {
  if (!dateString) {
    return index === 0 ? "Today" : `Day ${index + 1}`;
  }

  const date = new Date(`${dateString}T12:00:00`);

  if (Number.isNaN(date.getTime())) {
    return index === 0 ? "Today" : `Day ${index + 1}`;
  }

  if (index === 0) return "Today";
  if (index === 1) return "Tomorrow";

  return date.toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
};

const loadWeather = async (farm: Farm) => {
  if (
    farm.latitude === null ||
    farm.longitude === null ||
    !Number.isFinite(Number(farm.latitude)) ||
    !Number.isFinite(Number(farm.longitude))
  ) {
    setWeatherData(null);
    setWeatherError(
      "This farm does not have GPS coordinates. Edit the farm and use Current Location or enter latitude and longitude."
    );
    return;
  }

  setIsWeatherLoading(true);
  setWeatherError("");

  try {
    const response = await apiFetch(
      buildApiUrl(
        `/api/weather?latitude=${encodeURIComponent(
          farm.latitude
        )}&longitude=${encodeURIComponent(farm.longitude)}`
      )
    );

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(
        data.message || "Unable to load weather information."
      );
    }

    // ======================================================
    // WEATHER RESPONSE NORMALIZATION
    // Supports both:
    // 1. { success: true, weather: {...} }
    // 2. { success: true, current: {...}, daily: {...} }
    // ======================================================
    const weatherPayload = data.weather || data;

    if (
      !weatherPayload ||
      (!weatherPayload.current && !weatherPayload.daily)
    ) {
      throw new Error(
        "Weather data was not returned by the backend."
      );
    }

    setWeatherData(weatherPayload);
  } catch (error) {
    console.error("Weather connection error:", error);

    setWeatherData(null);
    setWeatherError(
      formatBackendError(
        error,
        "I couldn't load weather data. Please make sure the AYVAM AI backend is running."
      )
    );
  } finally {
    setIsWeatherLoading(false);
  }
};

useEffect(() => {
  if (activePage !== "Crop AI") {
    return;
  }

  if (farms.length === 0) {
    setCropAIFarmId(null);
    return;
  }

  const selectedStillExists =
    cropAIFarmId !== null &&
    farms.some((farm) => farm.id === cropAIFarmId);

  if (!selectedStillExists) {
    setCropAIFarmId(farms[0].id);
  }
}, [activePage, farms, cropAIFarmId]);

useEffect(() => {
  if (activePage !== "Weather") {
    return;
  }

  if (farms.length === 0) {
    setWeatherFarmId(null);
    setWeatherData(null);
    setWeatherError("");
    return;
  }

  const selectedStillExists =
    weatherFarmId !== null &&
    farms.some((farm) => farm.id === weatherFarmId);

  if (!selectedStillExists) {
    setWeatherFarmId(farms[0].id);
  }
}, [activePage, farms, weatherFarmId]);

useEffect(() => {
  if (activePage !== "Weather" || weatherFarmId === null) {
    return;
  }

  const selectedFarm = farms.find(
    (farm) => farm.id === weatherFarmId
  );

  if (selectedFarm) {
    loadWeather(selectedFarm);
  }
}, [activePage, weatherFarmId]);

useEffect(() => {
  if (activePage !== "Disease Detection") {
    return;
  }

  if (farms.length === 0) {
    setDiseaseFarmId(null);
    return;
  }

  if (farms.length === 1) {
    if (diseaseFarmId !== farms[0].id) {
      setDiseaseFarmId(farms[0].id);
      setDiseaseCrop(farms[0].crop || "");
    }
    return;
  }

  if (
    diseaseFarmId !== null &&
    !farms.some((farm) => farm.id === diseaseFarmId)
  ) {
    setDiseaseFarmId(null);
    setDiseaseCrop("");
  }
}, [activePage, farms, diseaseFarmId]);

  // =========================================
  // AI BACKEND CONNECTION
  // =========================================

  const sendAIMessage = async () => {
    const message = chatMessage.trim();

    if (!message || isAIThinking) {
      return;
    }

    const userMessage: ChatMessage = {
      id: Date.now(),
      role: "user",
      text: message,
    };

    setChatMessages((current) => [
      ...current,
      userMessage,
    ]);

    setChatMessage("");
    setIsAIThinking(true);

    try {
      if (!navigator.onLine) {
        const reply = await generateOfflineAssistantResponse({
          message,
          userLanguage: language,
          farmContext: farms.map((farm) => ({
            name: farm.name,
            crop: farm.crop,
            location: farm.location,
            district: farm.district,
            area: farm.area,
          })),
        });
        setChatMessages((current) => [
          ...current,
          { id: Date.now() + 1, role: "ai", text: reply },
        ]);
        return;
      }

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 60000);

      const response = await apiFetch(
        buildApiUrl("/api/chat"),
        {
          method: "POST",
          mode: "cors",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            message,
            farmContext: farms.map((farm) => ({
              name: farm.name,
              location: farm.location,
              village: farm.village,
              mandal: farm.mandal,
              district: farm.district,
              state: farm.state,
              area: farm.area,
              crop: farm.crop,
              irrigation: farm.irrigation,
              plantingDate: farm.plantingDate,
              latitude: farm.latitude,
              longitude: farm.longitude,
            })),
            userLanguage: language,
          }),
          signal: controller.signal,
        }
      );

      window.clearTimeout(timeoutId);

      const responseText = await response.text();
      let data: {
        success?: boolean;
        reply?: string;
        message?: string;
      } = {};

      try {
        data = responseText ? JSON.parse(responseText) : {};
      } catch {
        throw new Error(
          `Backend returned an invalid response (HTTP ${response.status}).`
        );
      }

      if (!response.ok || data.success === false) {
        throw new Error(
          data.message ||
            `Backend request failed (HTTP ${response.status}).`
        );
      }

      if (!data.reply) {
        throw new Error(
          "The backend responded successfully, but no AI reply was returned."
        );
      }

      const aiMessage: ChatMessage = {
        id: Date.now() + 1,
        role: "ai",
        text: data.reply,
      };

      setChatMessages((current) => [
        ...current,
        aiMessage,
      ]);
    } catch (error) {
      console.error(
        "AI connection error:",
        error
      );

      const actualError =
        !navigator.onLine && error instanceof Error
          ? error.message
          : formatBackendError(
              error,
              "I couldn't connect to the AYVAM AI backend."
            );

      const errorMessage: ChatMessage = {
        id: Date.now() + 1,
        role: "ai",
        text: `⚠️ AI Assistant Error: ${actualError}`,
      };

      setChatMessages((current) => [
        ...current,
        errorMessage,
      ]);
    } finally {
      setIsAIThinking(false);
    }
  };

  const handleSuggestion = (
    question: string
  ) => {
    setChatMessage(question);
  };

  const readAssistantMessage = async (text: string) => {
    setAssistantSpeechError("");
    const locale = getLanguageInfo(language).locale;
    try {
      await speakOfflineText(text, locale);
    } catch (error) {
      console.error("Could not read the assistant response aloud:", error);
      setAssistantSpeechError(
        error instanceof Error
          ? error.message
          : "No offline text-to-speech voice is available for this language."
      );
    }
  };

  const stopAssistantSpeech = async () => {
    try {
      await stopOfflineSpeaking();
    } catch (error) {
      console.error("Could not stop offline assistant speech:", error);
      setAssistantSpeechError("Offline voice playback could not be stopped.");
    }
  };

  const openStoreWithRecommendation = (
    crop: string,
    area: number | undefined,
    items: StoreRecommendationItem[]
  ) => {
    setStoreRecommendation({
      id: createClientId(),
      crop,
      area,
      items,
    });
    setActivePage("Agri Store");
  };

  const prepareRecommendedFertilizerOrder = async (
    crop: string,
    farm: Farm | null
  ) => {
    if (!farm) {
      setActivePage("My Farms");
      setCropAIError("Select or add a farm before preparing fertilizer quantities.");
      return;
    }
    setPreparingStoreRecommendation(crop);
    setCropAIError("");
    try {
      const response = await apiFetch(buildApiUrl("/api/fertilizer-guide"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          crop,
          growthStage: fertilizerGrowthStage,
          soilN: cropAISoilN || soilN || (farm.soilProfile?.nitrogen ?? ""),
          soilP: cropAISoilP || soilP || (farm.soilProfile?.phosphorus ?? ""),
          soilK: cropAISoilK || soilK || (farm.soilProfile?.potassium ?? ""),
          farmArea: farm.area,
          irrigation: farm.irrigation || fertilizerIrrigation,
          preference: "Both",
          farmContext: farm,
          language,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success || !data.result) {
        throw new Error(data.message || "Unable to prepare a fertilizer plan.");
      }

      const result = data.result as {
        crop?: string;
        organic?: Array<Record<string, unknown>>;
        inorganic?: Array<Record<string, unknown>>;
      };
      setFertilizerCrop(crop);
      setFertilizerFarmId(farm.id);
      setFertilizerResult(result);
      const recommendations = [...(result.organic || []), ...(result.inorganic || [])]
        .map((item) => ({
          name: String(item.fertilizer || item.name || "").trim(),
          dosage: String(
            item.applicationMethod ||
              item.applicationRate ||
              item.dosage ||
              "Dose not specified; confirm the product label and local advice."
          ).trim(),
        }))
        .filter((item) => item.name);
      if (!recommendations.length) {
        setFertilizerError("The fertilizer guide returned no purchasable product recommendations. Review the guide before selecting inputs.");
        setActivePage("Fertilizer Guide");
        return;
      }
      openStoreWithRecommendation(crop, farm.area, recommendations);
    } catch (error) {
      console.error("Could not prepare recommended fertilizer order:", error);
      setCropAIError(
        formatBackendError(
          error,
          "Unable to prepare the fertilizer order. Please try the Fertilizer Guide."
        )
      );
    } finally {
      setPreparingStoreRecommendation("");
    }
  };

  const renderDashboard = () => (
    <section className="dashboard-page">
      <section
        className="agri-store-quick-card"
        aria-label="Agri Store quick access"
      >
        <div>
          <h2>🛒 {t.agriStoreQuickTitle || "Agri Store"}</h2>
          <p>
            {t.agriStoreQuickText ||
              "Buy fertilizers and farm inputs online, or prepare your Mandi Dosage Slip for the fertilizer shop — in one tap."}
          </p>
        </div>
        <div className="agri-store-quick-actions">
          <button
            type="button"
            onClick={() => {
              setAgriStoreInitialView("products");
              setActivePage("Agri Store");
            }}
          >
            {t.openAgriStore || "Open Agri Store"}
          </button>
          <button
            type="button"
            onClick={() => {
              setAgriStoreInitialView("list");
              setActivePage("Agri Store");
            }}
          >
            {t.mandiDosageSlip || "Mandi Dosage Slip"}
          </button>
        </div>
      </section>

      <section className="hero-card">
        <div className="hero-content">
          <p className="hero-small">
            {t.aiFarming}
          </p>

          <h1>
            {t.growSmarter}
            <br />
            <span>{t.farmBetter}</span>
          </h1>

          <p className="hero-description">
            {t.heroText}
          </p>

          <button
            className="hero-button"
            onClick={() =>
              setActivePage("AI Assistant")
            }
          >
            🤖 {t.cropRecommendation}
            <span>→</span>
          </button>
        </div>

        <div className="hero-illustration">
          <div className="sun">☀️</div>

          <div className="farm-scene">
            <div className="hill hill-one"></div>
            <div className="hill hill-two"></div>

            <div className="tree tree-one">
              🌳
            </div>

            <div className="tree tree-two">
              🌳
            </div>

            <div className="tree tree-three">
              🌴
            </div>

            <div className="field">
              <span>🌱</span>
              <span>🌱</span>
              <span>🌱</span>
              <span>🌱</span>
              <span>🌱</span>
              <span>🌱</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section-heading">
        <div>
          <p className="section-kicker">
            {t.farmOverview}
          </p>

          <h2>{t.currentPlan}</h2>
        </div>

        <button
          className="text-button"
          onClick={() =>
            setActivePage("My Farms")
          }
        >
          {t.viewAll} →
        </button>
      </section>

      <section className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon green-icon">
            🌾
          </div>

          <div>
            <p>{t.activeFarms}</p>

            <h3>{farms.length}</h3>

            <span>
              {farms.length === 0
                ? t.addFirstFarm
                : t.farmsRegistered}
            </span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon blue-icon">
            📐
          </div>

          <div>
            <p>{t.totalArea}</p>

            <h3>
              {regionConfig.areaUnit === "hectares"
                ? convertArea(totalArea, "acres", "hectares").toFixed(1)
                : totalArea.toFixed(1)}
              <small> {regionAreaLabel}</small>
            </h3>

            <span>
              {t.combinedArea}
            </span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon yellow-icon">
            🌱
          </div>

          <div>
            <p>{t.currentCrop}</p>

            <h3 className="crop-stat">
              {currentCrop}
            </h3>

            <span>
              {t.fromFarmPlan}
            </span>
          </div>
        </div>
      </section>

      <section className="dashboard-lower-grid">
        <div className="overview-card">
          <div className="card-heading">
            <div>
              <p className="section-kicker">
                {t.whatCanAI}
              </p>

              <h2>
                {t.digitalAssistant}
              </h2>
            </div>

            <button
              className="text-button"
              onClick={() =>
                setActivePage(
                  "AI Assistant"
                )
              }
            >
              {t.explore} →
            </button>
          </div>

          <div className="feature-mini-grid">
            <button
              className="feature-mini-card"
              onClick={() =>
                setActivePage("Crop AI")
              }
            >
              <div>🌱</div>

              <strong>
                {t.cropRecommendationTitle}
              </strong>

              <span>
                {t.cropRecommendationText}
              </span>
            </button>

            <button
              className="feature-mini-card"
              onClick={() =>
                setActivePage(
                  "Disease Detection"
                )
              }
            >
              <div>📷</div>

              <strong>
                {t.diseaseTitle}
              </strong>

              <span>
                {t.diseaseText}
              </span>
            </button>

            <button
              className="feature-mini-card"
              onClick={() =>
                setActivePage("Weather")
              }
            >
              <div>🌦️</div>

              <strong>
                {t.weatherTitle}
              </strong>

              <span>
                {t.weatherText}
              </span>
            </button>

            <button
              className="feature-mini-card"
              onClick={() =>
                setActivePage(
                  "Fertilizer Guide"
                )
              }
            >
              <div>🧪</div>

              <strong>
                {t.fertilizerTitle}
              </strong>

              <span>
                {t.fertilizerText}
              </span>
            </button>
          </div>
        </div>

        <div className="ai-status-card">
          <div className="ai-status-top">
            <div className="ai-icon">
              🤖
            </div>

            <div>
              <p>{t.aiStatus}</p>

              <h3>{t.ready}</h3>
            </div>

            <span className="status-dot"></span>
          </div>

          <div className="status-line"></div>

          <p className="status-message">
            {farms.length > 0
              ? t.farmDataAvailable
              : t.waitingFarmData}
          </p>

          <button
            onClick={() =>
              setActivePage(
                "AI Assistant"
              )
            }
          >
            {t.openAIAssistant} →
          </button>
        </div>
      </section>

      <section className="alerts-card">
        <div className="alerts-icon">
          🔔
        </div>

        <div>
          <p className="section-kicker">
            {t.smartAlerts}
          </p>

          <h2>
            {t.smartAlertsText}
          </h2>
        </div>

        <button
          onClick={() =>
            setActivePage(
              "Smart Alerts"
            )
          }
        >
          {t.setupAlerts} →
        </button>
      </section>
    </section>
  );

  const renderAIAssistant = () => (
    <section className="ai-assistant-page">
      <div className="ai-header">
        <div className="ai-title">
          <div className="ai-avatar-large">
            🤖
          </div>

          <div>
            <p className="welcome-small">
              AYVAM AI
            </p>

            <h2>
              {t.aiFarmingAssistant}
            </h2>

            <p>
              {t.intelligentAgricultureAssistant}
            </p>
          </div>
        </div>

        <div className="ai-status">
          <span></span>
          {t.aiAssistant}
        </div>
      </div>

      <div
        role="status"
        className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
      >
        {offlineAssistantModelStatus.state === "ready"
          ? `Offline text assistant ready${offlineAssistantModelStatus.modelId ? ` (${offlineAssistantModelStatus.modelId})` : ""}.`
          : offlineAssistantModelStatus.state === "downloading"
            ? "Offline text assistant model is downloading."
            : offlineAssistantModelStatus.state === "error"
              ? `Offline text assistant unavailable: ${offlineAssistantModelStatus.message || "model error"}.`
              : "Offline text assistant model not provisioned. Offline image screening is available; Android speech requires installed offline language packs."}
      </div>

      <div className="ai-chat-container">
        {assistantSpeechError && (
          <p role="alert" className="mb-3 text-sm text-rose-700">
            {assistantSpeechError}
          </p>
        )}
        <div className="ai-chat-messages">
          {chatMessages.length === 0 && (
            <div className="ai-welcome">
              <div className="ai-welcome-icon">
                🤖
              </div>

              <h3>
                {t.helloFarmer}
              </h3>

              <p>
                {t.aiWelcomeText}
              </p>

              <div className="ai-suggestions">
                <button
                  onClick={() =>
                    handleSuggestion(
                      "Which crop is best for my farm?"
                    )
                  }
                >
                  🌱 {t.cropRecommendationShort}
                </button>

                <button
                  onClick={() =>
                    handleSuggestion(
                      "Will it rain today?"
                    )
                  }
                >
                  🌦️ {t.weatherAdvice}
                </button>

                <button
                  onClick={() =>
                    handleSuggestion(
                      "How can I detect crop diseases?"
                    )
                  }
                >
                  🦠 {t.diseaseHelp}
                </button>

                <button
                  onClick={() =>
                    handleSuggestion(
                      "When should I irrigate my crop?"
                    )
                  }
                >
                  💧 {t.irrigationAdvice}
                </button>
              </div>
            </div>
          )}

          {chatMessages.length > 0 && (
            <div className="chat-history">
              {chatMessages.map(
                (message) => (
                  <div
                    key={message.id}
                    className={
                      message.role === "user"
                        ? "chat-row user-row"
                        : "chat-row ai-row"
                    }
                  >
                    <div
                      className={
                        message.role === "user"
                          ? "chat-avatar user-chat-avatar"
                          : "chat-avatar ai-chat-avatar"
                      }
                    >
                      {message.role ===
                      "user"
                        ? "👨‍🌾"
                        : "🤖"}
                    </div>

                    <div
                      className={
                        message.role === "user"
                          ? "chat-bubble user-bubble"
                          : "chat-bubble ai-bubble"
                      }
                    >
                      {message.role === "ai" ? (
                        <>
                          <ReactMarkdown>
                            {message.text}
                          </ReactMarkdown>
                          {isAndroidOfflineSpeechAvailable() && (
                            <>
                              <button
                                type="button"
                                className="mt-2 text-xs font-semibold underline"
                                onClick={() => void readAssistantMessage(message.text)}
                              >
                                🔊 Read aloud with offline voice
                              </button>
                              <button
                                type="button"
                                className="ml-3 mt-2 text-xs font-semibold underline"
                                onClick={() => void stopAssistantSpeech()}
                              >
                                Stop voice
                              </button>
                            </>
                          )}
                        </>
                      ) : (
                        message.text
                      )}
                    </div>
                  </div>
                )
              )}

              {isAIThinking && (
                <div className="chat-row ai-row">
                  <div className="chat-avatar ai-chat-avatar">
                    🤖
                  </div>

                  <div className="chat-bubble ai-bubble thinking-bubble">
                    <span></span>
                    <span></span>
                    <span></span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="ai-input-area">
          <button
            className="voice-button"
            title={t.voiceAssistant}
            onClick={() =>
              alert(
                t.voiceComingSoon
              )
            }
          >
            🎤
          </button>

          <input
            type="text"
            value={chatMessage}
            onChange={(event) =>
              setChatMessage(
                event.target.value
              )
            }
            placeholder={t.askAnything}
            disabled={isAIThinking}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                sendAIMessage();
              }
            }}
          />

          <button
            className="send-ai-button"
            onClick={sendAIMessage}
            disabled={isAIThinking}
          >
            {isAIThinking ? "…" : "➤"}
          </button>
        </div>

        <div className="ai-disclaimer">
          🤖 {t.aiDisclaimer}
        </div>
      </div>
    </section>
  );

  const selectDiseaseImageFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      setDiseaseError("Please select a valid image file.");
      return;
    }

    // Mobile camera photos are often 4-12 MB: accept them here and shrink
    // them on a canvas (max 1024px, JPEG 0.8) at analysis time instead of
    // rejecting the photo the farmer just took. 25 MB is a sanity ceiling.
    if (file.size > MAX_SELECTABLE_IMAGE_BYTES) {
      setDiseaseError("Please select a smaller image (under 25 MB).");
      return;
    }

    setDiseaseImage(file);
    setDiseaseError("");
    setDiseaseResult(null);
    setVoiceTranscript("");

    const previewUrl = URL.createObjectURL(file);
    setDiseaseImagePreview(previewUrl);
  };

  const handleDiseaseImageChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];

    if (!file) return;

    selectDiseaseImageFile(file);
  };

  const applyVoiceSymptoms = (transcript: string) => {
    setVoiceTranscript(transcript);
    const crop = getSupportedDiseaseCrop(
      diseaseCrop ||
        farms.find((farm) => farm.id === diseaseFarmId)?.crop ||
        (farms.length === 1 ? farms[0].crop : "")
    );
    if (!crop) return;

    setDiseaseResult((current: Record<string, unknown> | null) => {
      if (!current) return current;
      const prediction = String(
        current.diseaseName || current.disease || current.name || ""
      );
      const parsed = parseCropSymptoms(transcript, crop, prediction);
      const rawConfidence = Number(
        current.imageConfidence ?? current.confidence ?? current.confidenceScore
      );
      const combinedConfidence = Number.isFinite(rawConfidence)
        ? combineInferenceConfidence(rawConfidence, parsed.symptomMatchScore)
        : null;
      const existingSymptoms = Array.isArray(current.symptoms)
        ? current.symptoms.filter(
            (symptom): symptom is string => typeof symptom === "string"
          )
        : [];
      return {
        ...current,
        ...(combinedConfidence === null
          ? {}
          : {
              confidence: combinedConfidence,
              unifiedConfidence: combinedConfidence,
            }),
        imageConfidence: Number.isFinite(rawConfidence)
          ? rawConfidence
          : undefined,
        symptomMatchScore: parsed.symptomMatchScore,
        symptomLabels: parsed.symptomLabels,
        candidateDiseases: parsed.candidateDiseases,
        symptoms: Array.from(
          new Set([...existingSymptoms, ...parsed.symptomLabels])
        ),
      };
    });
  };

  const analyzeDiseaseImage = async () => {
    if (!diseaseImage) {
      setDiseaseError("Please upload a crop image first.");
      return;
    }

    const selectedFarm =
      farms.find((farm) => farm.id === diseaseFarmId) ||
      (farms.length === 1 ? farms[0] : null);

    const selectedCrop =
      diseaseCrop.trim() || selectedFarm?.crop?.trim() || "";

    if (!selectedCrop) {
      setDiseaseError(
        farms.length > 1
          ? "Please select a farm or crop before analyzing the image."
          : "Please select a crop before analyzing the image."
      );
      return;
    }

    setIsDiseaseAnalyzing(true);
    setDiseaseError("");
    setDiseaseResult(null);
    setDiseaseProgress("Compressing leaf photo...");

    let runOfflineDiagnosis: (() => Promise<void>) | null = null;
    try {
      const supportedCrop = getSupportedDiseaseCrop(selectedCrop);
      runOfflineDiagnosis = async () => {
        if (!supportedCrop) {
          throw new Error(
            "Offline image screening supports Rice, Cotton, and Chilli."
          );
        }
        const offline = await import("./offlineDisease");
        const prediction = await offline.runOfflineDiseaseInference(
          supportedCrop,
          diseaseImage,
          language,
          voiceTranscript
        );
        const parsedSymptoms = parseCropSymptoms(
          voiceTranscript,
          supportedCrop,
          prediction.disease
        );
        const unifiedConfidence = combineInferenceConfidence(
          prediction.confidence,
          parsedSymptoms.symptomMatchScore
        );
        const isHealthy = /healthy/i.test(prediction.disease);
        const result = {
          status: isHealthy
            ? "healthy"
            : unifiedConfidence >= 70 && !prediction.lightingPoor
              ? "possible_disease"
              : "uncertain",
          disease: prediction.disease,
          diseaseName: prediction.diseaseName,
          confidence: unifiedConfidence,
          imageConfidence: prediction.confidence,
          symptomMatchScore: parsedSymptoms.symptomMatchScore,
          unifiedConfidence,
          symptoms: parsedSymptoms.symptomLabels,
          symptomLabels: parsedSymptoms.symptomLabels,
          candidateDiseases: parsedSymptoms.candidateDiseases,
          summary:
            "This on-device AI result is an image-based screening only. Confirm symptoms in the field; it is not a laboratory diagnosis.",
          recommendedActions: [
            "Inspect several plants and compare symptoms with local agricultural guidance.",
            "Avoid treatment decisions based only on this screening result.",
          ],
          precautions: [
            "Model confidence is not a calibrated probability.",
            ...(prediction.lightingPoor
              ? ["Image lighting or contrast may reduce screening reliability."]
              : []),
          ],
          model: prediction.model,
          diagnosisSource: prediction.diagnosisSource,
          fallbackReason: prediction.fallbackReason || "",
          heuristicReasons: prediction.heuristicReasons || [],
          offline: true,
        };
        setDiseaseResult(result);
        try {
          offline.queueOfflineDiagnosis({
            crop: supportedCrop,
            disease: prediction.disease,
            confidence: unifiedConfidence,
            symptoms: parsedSymptoms.symptomLabels,
            model: prediction.model,
          });
          setOfflineQueueCount(offline.getQueuedOfflineDiagnosisCount());
          if (navigator.onLine) {
            await offline.syncOfflineDiagnosisLogs();
            setOfflineQueueCount(offline.getQueuedOfflineDiagnosisCount());
          }
        } catch (queueError) {
          console.error("Could not queue offline diagnosis:", queueError);
          setDiseaseError(
            "The offline screening completed, but this result could not be saved for later sync."
          );
        }
        if (
          !voiceTranscript.trim() &&
          shouldPromptVoiceDiagnosis(
            prediction.confidence,
            prediction.lightingPoor
          )
        ) {
          setIsVoiceDiagnosisOpen(true);
        }
      };

      if (!navigator.onLine) {
        await runOfflineDiagnosis();
        return;
      }

      let lightingPoor = false;
      try {
        lightingPoor = await inspectImageLighting(diseaseImage);
      } catch (lightingError) {
        console.warn("Could not assess crop image lighting:", lightingError);
      }

      // Shrink mobile camera photos (often 4-12 MB) on a canvas to <=1024px /
      // JPEG 0.8 before upload so they never hit Render/Express payload
      // limits or time out on slow mobile data. Falls back to the original
      // file if the browser cannot decode/re-encode it.
      const uploadImage = await compressLeafImage(diseaseImage).catch(
        () => diseaseImage
      );

      const formData = new FormData();

      formData.append("image", uploadImage);
      formData.append("language", language);

      const farmContextPayload = selectedFarm
        ? {
            id: selectedFarm.id,
            farmName: selectedFarm.name,
            location: selectedFarm.location,
            village: selectedFarm.village,
            mandal: selectedFarm.mandal,
            district: selectedFarm.district,
            state: selectedFarm.state,
            area: selectedFarm.area,
            irrigation: selectedFarm.irrigation,
            plantingDate: selectedFarm.plantingDate,
            latitude: selectedFarm.latitude,
            longitude: selectedFarm.longitude,
            soilType: selectedFarm.soilType,
            crop: selectedCrop,
            cropName: selectedCrop,
          }
        : {
            crop: selectedCrop,
            cropName: selectedCrop,
          };

      formData.append(
        "farmContext",
        JSON.stringify(farmContextPayload)
      );

      setDiseaseProgress("Analyzing with AI...");

      // 35s AbortController budget survives a cold-starting Render instance;
      // on timeout (or any other failure) the catch below falls back to the
      // on-device offline analyzer instead of a dead-end error.
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 35000);

      let response: Response;
      let data: any;
      try {
        response = await apiFetch(
          buildApiUrl("/api/disease-detection"),
          {
            method: "POST",
            body: formData,
            signal: controller.signal,
          }
        );

        data = await response.json();
      } finally {
        window.clearTimeout(timeoutId);
      }

      if (!response.ok || !data.success) {
        const reason =
          data.reason ||
          data.message ||
          `Backend returned HTTP ${response.status} without a reason.`;
        throw new Error(
          `Online analysis failed (${response.status}): ${reason}`
        );
      }

      const rawResult =
        data.result ||
        data.analysis ||
        data.disease ||
        data;

      const onlineResult =
        rawResult && typeof rawResult === "object"
          ? {
              ...rawResult,
              model: data.model || rawResult.model,
              diagnosisSource:
                (rawResult as Record<string, unknown>).diagnosisSource ||
                data.diagnosisSource ||
                (String(data.model || "").toLowerCase().includes("gemini")
                  ? "cloud-vision"
                  : "backend-model"),
            }
          : rawResult;
      const onlineConfidence = Number(
        onlineResult?.confidence ??
          onlineResult?.confidenceScore ??
          Number.NaN
      );
      setDiseaseResult(
        onlineResult && typeof onlineResult === "object"
          ? {
              ...onlineResult,
              imageConfidence: Number.isFinite(onlineConfidence)
                ? onlineConfidence
                : undefined,
              offline: false,
            }
          : onlineResult
      );
      if (
        !voiceTranscript.trim() &&
        (lightingPoor ||
          (Number.isFinite(onlineConfidence) &&
            shouldPromptVoiceDiagnosis(onlineConfidence, false)))
      ) {
        setIsVoiceDiagnosisOpen(true);
      } else if (voiceTranscript.trim() && supportedCrop) {
        const parsedSymptoms = parseCropSymptoms(
          voiceTranscript,
          supportedCrop,
          String(onlineResult?.disease || onlineResult?.diseaseName || "")
        );
        if (Number.isFinite(onlineConfidence)) {
          const unifiedConfidence = combineInferenceConfidence(
            onlineConfidence,
            parsedSymptoms.symptomMatchScore
          );
          setDiseaseResult((current: Record<string, unknown> | null) =>
            current
              ? {
                  ...current,
                  confidence: unifiedConfidence,
                  unifiedConfidence,
                  symptomMatchScore: parsedSymptoms.symptomMatchScore,
                  symptomLabels: parsedSymptoms.symptomLabels,
                  candidateDiseases: parsedSymptoms.candidateDiseases,
                  symptoms: parsedSymptoms.symptomLabels,
                }
              : current
          );
        }
      }
    } catch (error) {
      console.error(
        "Disease detection error:",
        error
      );

      // Never dead-end on "Unable to analyze": whenever the online path
      // fails (offline device, backend down, missing GEMINI_API_KEY, model
      // error...) retry with the on-device LiteRT/heuristic analyzer, and
      // only if even that fails show BOTH exact reasons to the farmer.
      const supportedForFallback = getSupportedDiseaseCrop(selectedCrop);
      if (runOfflineDiagnosis && supportedForFallback) {
        try {
          setDiseaseProgress("Analyzing on this device (offline)...");
          await runOfflineDiagnosis();
          const backendReason = formatBackendError(
            error,
            "Online analysis failed."
          );
          setDiseaseResult((current: Record<string, unknown> | null) =>
            current
              ? {
                  ...current,
                  fallbackReason:
                    (typeof current.fallbackReason === "string" &&
                    current.fallbackReason
                      ? `${current.fallbackReason} `
                      : "") +
                    `Online analysis unavailable (${backendReason}); completed on this device.`,
                }
              : current
          );
        } catch (offlineError) {
          console.error("Offline disease inference failed:", offlineError);
          setDiseaseError(
            `Analysis could not be completed. Online: ${formatBackendError(
              error,
              "Online analysis failed."
            )} Offline analyzer: ${formatBackendError(
              offlineError,
              "Offline LiteRT/heuristic analyzer failed."
            )}`
          );
        }
      } else if (runOfflineDiagnosis) {
        // Crop without a bundled on-device model (not Rice/Cotton/Chilli):
        // still complete on-device with the symptom/leaf-color heuristic so
        // the farmer is never stuck on an error screen. The badge clearly
        // notes this was offline analysis.
        try {
          setDiseaseProgress("Analyzing on this device (offline)...");
          const offline = await import("./offlineDisease");
          // Heuristic stand-in crop only drives the colour-pattern mapping;
          // the farmer's actual crop is named in the result below.
          const heuristic = await offline.runHeuristicDiseaseInference(
            "rice",
            diseaseImage,
            voiceTranscript
          );
          setDiseaseResult({
            status: "uncertain",
            disease: `${selectedCrop} — needs field check`,
            diseaseName: `${selectedCrop} — needs field check`,
            confidence: heuristic.confidence,
            imageConfidence: heuristic.confidence,
            symptoms: heuristic.heuristicReasons,
            symptomLabels: heuristic.heuristicReasons,
            candidateDiseases: [],
            summary:
              "Online analysis was unavailable, so this photo was screened on this device with the offline symptom & leaf-color analyzer. It is image-based screening only, not a laboratory diagnosis — confirm symptoms in the field before treatment.",
            possibleCauses: [],
            recommendedActions: [
              "Inspect several plants and compare symptoms with local agricultural guidance.",
              "Avoid treatment decisions based only on this screening result.",
              "Retry with a connection for a crop-specific AI analysis.",
            ],
            prevention: [],
            precautions: [
              "Offline analysis: no crop-trained model was available for this crop on this device.",
              ...(heuristic.lightingPoor
                ? ["Image lighting or contrast may reduce screening reliability."]
                : []),
            ],
            model: heuristic.model,
            diagnosisSource: "heuristic",
            heuristicReasons: heuristic.heuristicReasons,
            fallbackReason: `Online analysis unavailable (${formatBackendError(
              error,
              "Online analysis failed."
            )}); completed with offline analysis on this device.`,
            offline: true,
          });
          try {
            offline.queueOfflineDiagnosis({
              crop: "rice",
              disease: heuristic.disease,
              confidence: heuristic.confidence,
              symptoms: heuristic.heuristicReasons,
              model: heuristic.model,
            });
            setOfflineQueueCount(offline.getQueuedOfflineDiagnosisCount());
          } catch (queueError) {
            console.warn("Could not queue offline diagnosis:", queueError);
          }
        } catch (offlineError) {
          console.error("Offline disease inference failed:", offlineError);
          setDiseaseError(
            `Analysis could not be completed. Online: ${formatBackendError(
              error,
              "Online analysis failed."
            )} Offline analyzer: ${formatBackendError(
              offlineError,
              "Offline LiteRT/heuristic analyzer failed."
            )}`
          );
        }
      } else {
        setDiseaseError(
          formatBackendError(
            error,
            supportedForFallback
              ? "I couldn't analyze this crop image. Please make sure the AYVAM AI backend is running."
              : "Online analysis failed, and offline screening needs a Rice, Cotton, or Chilli crop selection."
          )
        );
      }
    } finally {
      setIsDiseaseAnalyzing(false);
      setDiseaseProgress("");
    }
  };

  const clearDiseaseDetection = () => {
    if (diseaseImagePreview) {
      URL.revokeObjectURL(
        diseaseImagePreview
      );
    }

    setDiseaseImage(null);
    setDiseaseImagePreview("");
    setDiseaseResult(null);
    setDiseaseError("");
    setDiseaseProgress("");
  };

  useEffect(() => {
    return () => {
      if (diseaseImagePreview) {
        URL.revokeObjectURL(
          diseaseImagePreview
        );
      }
    };
  }, [diseaseImagePreview]);

  const generateFertilizerGuide = async () => {
    const selectedFarm =
      farms.find((farm) => farm.id === fertilizerFarmId) ||
      (farms.length === 1 ? farms[0] : null);

    const selectedCrop =
      fertilizerCrop.trim() ||
      selectedFarm?.crop ||
      "";

    if (!selectedCrop) {
      setFertilizerError(
        "Please select or enter a crop first."
      );
      return;
    }

    setIsFertilizerLoading(true);
    setFertilizerError("");
    setFertilizerResult(null);

    let weatherContext = null;

    if (
      selectedFarm?.latitude !== null &&
      selectedFarm?.latitude !== undefined &&
      selectedFarm?.longitude !== null &&
      selectedFarm?.longitude !== undefined
    ) {
      try {
        const weatherResponse = await apiFetch(
          buildApiUrl(
            `/api/weather?latitude=${encodeURIComponent(
              selectedFarm.latitude
            )}&longitude=${encodeURIComponent(
              selectedFarm.longitude
            )}`
          )
        );

        const weatherDataResponse =
          await weatherResponse.json();

        if (weatherResponse.ok && weatherDataResponse.success) {
          weatherContext = weatherDataResponse;
        }
      } catch (error) {
        console.warn(
          "Could not load weather for fertilizer guide:",
          error
        );
      }
    }

    try {
      const response = await apiFetch(
        buildApiUrl("/api/fertilizer-guide"),
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            crop: selectedCrop,
            growthStage: fertilizerGrowthStage,
            soilN: soilN || (selectedFarm?.soilProfile?.nitrogen ?? ""),
            soilP: soilP || (selectedFarm?.soilProfile?.phosphorus ?? ""),
            soilK: soilK || (selectedFarm?.soilProfile?.potassium ?? ""),
            farmArea: selectedFarm?.area || "",
            irrigation:
              fertilizerIrrigation ||
              selectedFarm?.irrigation ||
              "",
            preference: fertilizerPreference,
            farmContext: selectedFarm || null,
            weatherContext,
            language,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
            "Unable to generate fertilizer recommendations."
        );
      }

      setFertilizerResult(data.result);
    } catch (error) {
      console.error(
        "Fertilizer guide error:",
        error
      );

      setFertilizerError(
        formatBackendError(
          error,
          "I couldn't generate the fertilizer guide. Please make sure the AYVAM AI backend is running."
        )
      );
    } finally {
      setIsFertilizerLoading(false);
    }
  };

  const resetFertilizerGuide = () => {
    setFertilizerResult(null);
    setFertilizerError("");
    setSoilN("");
    setSoilP("");
    setSoilK("");
    setFertilizerGrowthStage("Vegetative");
    setFertilizerPreference("Both");
    setFertilizerIrrigation("");
  };

  const generateCropAIRecommendation = async () => {
    const selectedFarm =
      farms.find((farm) => farm.id === cropAIFarmId) ||
      (farms.length === 1 ? farms[0] : null);

    const cropAiStrings = getCropAiUiStrings(language);
    if (!selectedFarm) {
      setCropAIError(cropAiStrings.errSelectFarm);
      return;
    }

    setIsCropAILoading(true);
    setCropAIError("");
    setCropAIResult(null);

    try {
      const response = await apiFetch(
        buildApiUrl("/api/crop-recommendation"),
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            farm: selectedFarm,
            soilN: cropAISoilN || selectedFarm.soilProfile?.nitrogen,
            soilP: cropAISoilP || selectedFarm.soilProfile?.phosphorus,
            soilK: cropAISoilK || selectedFarm.soilProfile?.potassium,
            season: cropAISeason,
            waterAvailability: cropAIWaterAvailability,
            preferredCategory: cropAIPreferredCategory,
            language,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || cropAiStrings.errUnable);
      }

      const localizedRecommendations = Array.isArray(data.recommendations)
              ? data.recommendations.map((item: any) =>
                  localizeRecommendation(item, language)
                )
              : data.recommendations;
            const hasNpk =
              Boolean(
                (cropAISoilN || selectedFarm.soilProfile?.nitrogen) &&
                  (cropAISoilP || selectedFarm.soilProfile?.phosphorus) &&
                  (cropAISoilK || selectedFarm.soilProfile?.potassium)
              );
            const localizedAdvice = localizeAdvice(
              {
                hasNpk,
                weatherAvailable: !!data.weather,
                topCropName:
                  localizedRecommendations?.[0]?.cropName ||
                  data.recommendations?.[0]?.cropName ||
                  "",
                hasRecommendations:
                  Array.isArray(localizedRecommendations) &&
                  localizedRecommendations.length > 0,
              },
              language
            );
            setCropAIResult({
              ...data,
              recommendations: localizedRecommendations,
              overallAdvice: localizedAdvice.overallAdvice,
              soilTestingAdvice: localizedAdvice.soilTestingAdvice,
              weatherAdvice: localizedAdvice.weatherAdvice,
              importantNote: localizedAdvice.importantNote,
              scoringModel: localizedAdvice.scoringModel,
            });
      cropAILanguageRef.current = language;
    } catch (error) {
      console.error("Crop AI error:", error);
      setCropAIError(
        formatBackendError(error, cropAiStrings.errUnavailable)
      );
    } finally {
      setIsCropAILoading(false);
    }
  };

    // Re-localize an existing Crop AI result when the user switches language.
  useEffect(() => {
    if (!cropAIResult || !Array.isArray(cropAIResult.recommendations)) {
      return;
    }
    if (cropAILanguageRef.current === language) {
      return;
    }
    cropAILanguageRef.current = language;
    const localizedRecommendations = cropAIResult.recommendations.map(
      (item: any) => localizeRecommendation(item, language)
    );
    const localizedAdvice = localizeAdvice(
      {
        hasNpk: Boolean(
          cropAIResult.recommendations?.length &&
            cropAIResult.soilTestingAdvice
        ),
        weatherAvailable: !!cropAIResult.weather,
        topCropName: localizedRecommendations[0]?.cropName || "",
        hasRecommendations: localizedRecommendations.length > 0,
      },
      language
    );
    setCropAIResult((current: any) =>
      current
        ? {
            ...current,
            recommendations: localizedRecommendations,
            overallAdvice: localizedAdvice.overallAdvice,
            soilTestingAdvice: localizedAdvice.soilTestingAdvice,
            weatherAdvice: localizedAdvice.weatherAdvice,
            importantNote: localizedAdvice.importantNote,
            scoringModel: localizedAdvice.scoringModel,
          }
        : current
    );
  }, [language, cropAIResult]);
  const resetCropAI = () => {
    setCropAIResult(null);
    setCropAIError("");
    setCropAISoilN("");
    setCropAISoilP("");
    setCropAISoilK("");
    setCropAISeason("Kharif");
    setCropAIWaterAvailability("Available");
    setCropAIPreferredCategory("Any");
  };

  const renderCropAI = () => {
    const s = getCropAiUiStrings(language);
    const waterLabel = (value: WaterAvailability) =>
      value === "Available"
        ? s.waterAvailable
        : value === "Limited"
          ? s.waterLimited
          : value === "Rainfed"
            ? s.waterRainfed
            : value === "Assured irrigation"
              ? s.waterAssured
              : s.waterUnavailable;
    const selectedFarm =
      farms.find((farm) => farm.id === cropAIFarmId) ||
      (farms.length === 1 ? farms[0] : null);

    const recommendations = Array.isArray(cropAIResult?.recommendations)
      ? cropAIResult.recommendations
      : [];

    return (
      <section className="content-section">
        <div className="page-header">
          <div>
            <p className="section-kicker">{s.kicker}</p>
            <h1>{s.title}</h1>
            <p>{s.subtitle}</p>
          </div>
        </div>

        {farms.length === 0 ? (
          <div className="overview-card" style={{ padding: "28px" }}>
            <div className="coming-soon-icon">🌾</div>
            <h2>{s.addFarmFirstTitle}</h2>
            <p style={{ marginTop: "10px" }}>{s.addFarmFirstText}</p>
            <button
              className="primary-button"
              style={{ marginTop: "18px" }}
              onClick={() => setActivePage("My Farms")}
            >
              {s.addFarmButton}
            </button>
          </div>
        ) : (
          <>
            <div
              className="overview-card"
              style={{ padding: "24px", marginBottom: "20px" }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: "16px",
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <p className="section-kicker">{s.farmAnalysisKicker}</p>
                  <h2>{s.conditionsTitle}</h2>
                  <p style={{ marginTop: "8px" }}>{s.conditionsText}</p>
                </div>

                {selectedFarm && (
                  <div
                    style={{
                      padding: "12px 16px",
                      borderRadius: "14px",
                      background: "rgba(34, 197, 94, 0.08)",
                      border: "1px solid rgba(34, 197, 94, 0.16)",
                    }}
                  >
                    <strong>🌾 {selectedFarm.name}</strong>
                    <div style={{ marginTop: "4px", fontSize: "14px" }}>
                      {selectedFarm.location || s.locationNotSet}
                    </div>
                  </div>
                )}
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: "16px",
                  marginTop: "22px",
                }}
              >
                <label>
                  <strong>{s.farmLabel}</strong>
                  <select
                    value={cropAIFarmId ?? ""}
                    onChange={(event) => {
                      const id = event.target.value
                        ? Number(event.target.value)
                        : null;
                      const farm = farms.find((item) => item.id === id);
                      setCropAIFarmId(id);
                      setCropAISoilN(
                        farm?.soilProfile?.nitrogen == null
                          ? ""
                          : String(farm.soilProfile.nitrogen)
                      );
                      setCropAISoilP(
                        farm?.soilProfile?.phosphorus == null
                          ? ""
                          : String(farm.soilProfile.phosphorus)
                      );
                      setCropAISoilK(
                        farm?.soilProfile?.potassium == null
                          ? ""
                          : String(farm.soilProfile.potassium)
                      );
                    }}
                    style={{
                      width: "100%",
                      marginTop: "8px",
                      padding: "12px",
                      borderRadius: "12px",
                    }}
                  >
                    <option value="">{s.selectFarm}</option>
                    {farms.map((farm) => (
                      <option key={farm.id} value={farm.id}>
                        {farm.name} — {farm.crop || s.cropNotSet}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  <strong>{s.seasonLabel}</strong>
                  <select
                    value={cropAISeason}
                    onChange={(event) => setCropAISeason(event.target.value)}
                    style={{
                      width: "100%",
                      marginTop: "8px",
                      padding: "12px",
                      borderRadius: "12px",
                    }}
                  >
                    <option value="Kharif">Kharif</option>
                    <option value="Rabi">Rabi</option>
                    <option value="Zaid">Zaid</option>
                    <option value="Any">{s.anyNotSure}</option>
                  </select>
                </label>

                <label>
                  <strong>{s.waterLabel}</strong>
                  <select
                    value={cropAIWaterAvailability}
                    onChange={(event) =>
  setCropAIWaterAvailability(
    event.target.value as WaterAvailability
  )
}
                    style={{
                      width: "100%",
                      marginTop: "8px",
                      padding: "12px",
                      borderRadius: "12px",
                    }}
                  >
                    <option value="Available">{s.waterAvailable}</option>
                    <option value="Limited">{s.waterLimited}</option>
                    <option value="Rainfed">{s.waterRainfed}</option>
                    <option value="Assured irrigation">
                      {s.waterAssured}
                    </option>
                    <option value="Unavailable">{s.waterUnavailable}</option>
                  </select>
                  <p
                    style={{
                      marginTop: "8px",
                      fontSize: "12px",
                      lineHeight: 1.5,
                      opacity: 0.78,
                    }}
                  >
                    💧 {getWaterAvailabilityGuidance(cropAIWaterAvailability)}
                  </p>
                </label>

                <label>
                  <strong>{s.categoryLabel}</strong>
                  <select
                    value={cropAIPreferredCategory}
                    onChange={(event) =>
                      setCropAIPreferredCategory(event.target.value)
                    }
                    style={{
                      width: "100%",
                      marginTop: "8px",
                      padding: "12px",
                      borderRadius: "12px",
                    }}
                  >
                    <option value="Any">{s.any}</option>
                    <option value="Cereal">{s.cereal}</option>
                    <option value="Pulse">{s.pulse}</option>
                    <option value="Oilseed">{s.oilseed}</option>
                    <option value="Vegetable">{s.vegetable}</option>
                    <option value="Fruit">{s.fruit}</option>
                    <option value="Cash Crop">{s.cashCrop}</option>
                    <option value="Spice">{s.spice}</option>
                    <option value="Fiber">{s.fiber}</option>
                  </select>
                </label>
              </div>

              <div
                style={{
                  marginTop: "18px",
                  padding: "14px 16px",
                  borderRadius: "12px",
                  background: "rgba(34, 197, 94, 0.06)",
                  border: "1px solid rgba(34, 197, 94, 0.14)",
                }}
              >
                <strong>{s.waterConditionSelected}</strong>{" "}
                {waterLabel(cropAIWaterAvailability)}
                <div style={{ marginTop: "6px", fontSize: "13px", opacity: 0.8 }}>
                  {s.waterConditionText}
                </div>
              </div>

              <div style={{ marginTop: "22px" }}>
                <p className="section-kicker">{s.optionalSoilTest}</p>
                <p style={{ marginTop: "4px" }}>{s.soilTestHint}</p>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      "repeat(auto-fit, minmax(180px, 1fr))",
                    gap: "16px",
                    marginTop: "14px",
                  }}
                >
                  {[
                    [s.nitrogen, cropAISoilN, setCropAISoilN, "e.g. 80"],
                    [s.phosphorus, cropAISoilP, setCropAISoilP, "e.g. 40"],
                    [s.potassium, cropAISoilK, setCropAISoilK, "e.g. 50"],
                  ].map(([label, value, setter, placeholder]) => (
                    <label key={String(label)}>
                      <strong>{String(label)}</strong>
                      <input
                        value={String(value)}
                        onChange={(event) =>
                          (setter as React.Dispatch<React.SetStateAction<string>>)(
                            event.target.value
                          )
                        }
                        placeholder={String(placeholder)}
                        inputMode="decimal"
                        style={{
                          width: "100%",
                          marginTop: "8px",
                          padding: "12px",
                          borderRadius: "12px",
                        }}
                      />
                    </label>
                  ))}
                </div>
              </div>

              {selectedFarm && (
                <div
                  style={{
                    marginTop: "18px",
                    padding: "14px 16px",
                    borderRadius: "12px",
                    background: "rgba(59, 130, 246, 0.07)",
                    border: "1px solid rgba(59, 130, 246, 0.14)",
                  }}
                >
                  <strong>{s.farmContext}</strong>{" "}
                  {selectedFarm.location || s.locationNotSet} ·{" "}
                  {selectedFarm.area || 0} {s.acres} ·{" "}
                  {selectedFarm.crop || s.currentCropNotSet} ·{" "}
                  {selectedFarm.irrigation || s.irrigationNotSet}
                  {selectedFarm.latitude !== null &&
                    selectedFarm.latitude !== undefined &&
                    selectedFarm.longitude !== null &&
                    selectedFarm.longitude !== undefined && (
                      <>
                        {" "}· GPS {selectedFarm.latitude},{" "}
                        {selectedFarm.longitude}
                      </>
                    )}
                </div>
              )}

              {cropAIError && (
                <div
                  style={{
                    marginTop: "18px",
                    padding: "14px 16px",
                    borderRadius: "12px",
                    background: "rgba(239, 68, 68, 0.08)",
                    border: "1px solid rgba(239, 68, 68, 0.18)",
                  }}
                >
                  ⚠️ {cropAIError}
                </div>
              )}

              <div
                style={{
                  display: "flex",
                  gap: "12px",
                  flexWrap: "wrap",
                  marginTop: "22px",
                }}
              >
                <button
                  className="primary-button"
                  onClick={generateCropAIRecommendation}
                  disabled={isCropAILoading}
                >
                  {isCropAILoading
                    ? s.analyzing
                    : s.getRecommendations}
                </button>

                {cropAIResult && (
                  <button className="text-button" onClick={resetCropAI}>
                    {s.reset}
                  </button>
                )}
              </div>
            </div>

            {cropAIResult && (
              <>
                <div
                  className="overview-card"
                  style={{ padding: "24px", marginBottom: "20px" }}
                >
                  <p className="section-kicker">{s.aiAnalysis}</p>
                  <h2>{s.recommendedCrops}</h2>

                  {cropAIResult.overallAdvice && (
                    <div
                      style={{
                        marginTop: "14px",
                        padding: "16px",
                        borderRadius: "14px",
                        background: "rgba(34, 197, 94, 0.07)",
                      }}
                    >
                      {cropAIResult.overallAdvice}
                    </div>
                  )}

                  {cropAIResult.weatherAdvice && (
                    <p style={{ marginTop: "14px" }}>
                      <strong>{s.weatherLabel}</strong>{" "}
                      {cropAIResult.weatherAdvice}
                    </p>
                  )}
                </div>

                {recommendations.length === 0 ? (
                  <div className="overview-card" style={{ padding: "24px" }}>
                    {s.noRecommendations}
                  </div>
                ) : (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fit, minmax(320px, 1fr))",
                      gap: "20px",
                    }}
                  >
                    {recommendations.map((item: any, index: number) => {
                      const score = Number(item.suitabilityScore);
                      const safeScore = Number.isFinite(score)
                        ? Math.max(0, Math.min(100, score))
                        : 0;
                      const risks = Array.isArray(item.mainRisks)
                        ? item.mainRisks
                        : [];
                      const nextSteps = Array.isArray(item.nextSteps)
                        ? item.nextSteps
                        : [];

                      return (
                        <div
                          className="overview-card"
                          key={`${item.cropName || "crop"}-${index}`}
                          style={{ padding: "24px" }}
                        >
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              gap: "12px",
                            }}
                          >
                            <div>
                              <p className="section-kicker">
                                {s.rank} #{item.rank || index + 1}
                              </p>
                              <h2 style={{ marginTop: "4px" }}>
                                🌾 {item.cropName || s.cropFallback}
                              </h2>
                              {item.scientificName && (
                                <p style={{ fontStyle: "italic" }}>
                                  {item.scientificName}
                                </p>
                              )}
                            </div>

                            <div
                              style={{
                                minWidth: "78px",
                                textAlign: "center",
                                padding: "10px",
                                borderRadius: "14px",
                                background: "rgba(34, 197, 94, 0.09)",
                              }}
                            >
                              <strong style={{ fontSize: "24px" }}>
                                {safeScore}
                              </strong>
                              <div style={{ fontSize: "12px" }}>/ 100</div>
                            </div>
                          </div>

                          <div
                            style={{
                              marginTop: "16px",
                              height: "8px",
                              borderRadius: "999px",
                              background: "rgba(0, 0, 0, 0.08)",
                              overflow: "hidden",
                            }}
                          >
                            <div
                              style={{
                                width: `${safeScore}%`,
                                height: "100%",
                                background: "currentColor",
                                opacity: 0.7,
                              }}
                            />
                          </div>

                          <p style={{ marginTop: "16px" }}>
                            <strong>{s.whyItFits}</strong>{" "}
                            {item.reason || s.noReason}
                          </p>

                          <div style={{ marginTop: "16px" }}>
                            <p>
                              <strong>{s.soilLabel}</strong>{" "}
                              {item.soilFit || s.notProvided}
                            </p>
                            <p>
                              <strong>{s.weatherLabel}</strong>{" "}
                              {item.weatherFit || s.notProvided}
                            </p>
                            <p>
                              <strong>{s.waterFitLabel}</strong>{" "}
                              {item.waterFit || s.notProvided}
                            </p>
                            <p>
                              <strong>{s.seasonFitLabel}</strong>{" "}
                              {item.seasonFit || s.notProvided}
                            </p>
                            <p>
                              <strong>{s.durationLabel}</strong>{" "}
                              {item.duration || s.notProvided}
                            </p>
                            <p>
                              <strong>{s.irrigationLabel}</strong>{" "}
                              {item.irrigation || s.notProvided}
                            </p>
                          </div>

                          {risks.length > 0 && (
                            <div
                              style={{
                                marginTop: "16px",
                                padding: "14px",
                                borderRadius: "12px",
                                background: "rgba(245, 158, 11, 0.08)",
                              }}
                            >
                              <strong>{s.mainRisks}</strong>
                              <ul style={{ marginTop: "8px" }}>
                                {risks.map((risk: any, riskIndex: number) => (
                                  <li key={riskIndex}>
                                    {typeof risk === "string"
                                      ? risk
                                      : risk?.message ||
                                        risk?.description ||
                                        String(risk)}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {nextSteps.length > 0 && (
                            <div
                              style={{
                                marginTop: "16px",
                                padding: "14px",
                                borderRadius: "12px",
                                background: "rgba(59, 130, 246, 0.07)",
                              }}
                            >
                              <strong>{s.nextSteps}</strong>
                              <ol style={{ marginTop: "8px" }}>
                                {nextSteps.map(
                                  (step: any, stepIndex: number) => (
                                    <li key={stepIndex}>
                                      {typeof step === "string"
                                        ? step
                                        : step?.message ||
                                          step?.description ||
                                          String(step)}
                                    </li>
                                  )
                                )}
                              </ol>
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              void prepareRecommendedFertilizerOrder(
                                String(item.cropNameEn || item.cropName || ""),
                                selectedFarm
                              )
                            }
                            disabled={
                              !selectedFarm ||
                              preparingStoreRecommendation === item.cropNameEn
                            }
                            className="mt-5 w-full rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {preparingStoreRecommendation === item.cropNameEn
                              ? s.preparing
                              : s.orderFertilizer}
                          </button>
                          <p className="mt-2 text-xs opacity-70">
                            {s.orderHint}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {(cropAIResult.soilTestingAdvice ||
                  cropAIResult.importantNote) && (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fit, minmax(320px, 1fr))",
                      gap: "20px",
                      marginTop: "20px",
                    }}
                  >
                    {cropAIResult.soilTestingAdvice && (
                      <div className="overview-card" style={{ padding: "24px" }}>
                        <p className="section-kicker">{s.soilGuidanceKicker}</p>
                        <h2>{s.soilTestingTitle}</h2>
                        <p style={{ marginTop: "10px" }}>
                          {cropAIResult.soilTestingAdvice}
                        </p>
                      </div>
                    )}

                    {cropAIResult.importantNote && (
                      <div className="overview-card" style={{ padding: "24px" }}>
                        <p className="section-kicker">{s.importantKicker}</p>
                        <h2>{s.importantNoteTitle}</h2>
                        <p style={{ marginTop: "10px" }}>
                          {cropAIResult.importantNote}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                <p
                  style={{
                    marginTop: "20px",
                    fontSize: "13px",
                    opacity: 0.75,
                    lineHeight: 1.6,
                  }}
                >
                  {s.disclaimer}
                </p>
              </>
            )}
          </>
        )}
      </section>
    );
  };

  const renderFertilizerGuide = () => {
    const selectedFarm =
      farms.find((farm) => farm.id === fertilizerFarmId) ||
      (farms.length === 1 ? farms[0] : null);
    const soilCrop = fertilizerCrop || selectedFarm?.crop || "";
    let soilPlan: ReturnType<typeof calculateSoilFertilizerPlan> | null = null;
    let soilPlanError = "";
    if (selectedFarm?.soilProfile && soilCrop) {
      try {
        soilPlan = calculateSoilFertilizerPlan({
          crop: soilCrop,
          state: selectedFarm.state,
          area: selectedFarm.area,
          areaUnit: "acres",
          soil: selectedFarm.soilProfile,
        });
      } catch (error) {
        soilPlanError =
          error instanceof Error
            ? error.message
            : "Could not calculate the soil-card fertilizer estimate.";
      }
    }

    const saveSoilProfile = (profile: SoilCardProfile) => {
      if (!selectedFarm) return;
      setFarms((current) =>
        current.map((farm) =>
          farm.id === selectedFarm.id ? { ...farm, soilProfile: profile } : farm
        )
      );
      setSoilN(profile.nitrogen === null ? "" : String(profile.nitrogen));
      setSoilP(profile.phosphorus === null ? "" : String(profile.phosphorus));
      setSoilK(profile.potassium === null ? "" : String(profile.potassium));
      setCropAISoilN(profile.nitrogen === null ? "" : String(profile.nitrogen));
      setCropAISoilP(profile.phosphorus === null ? "" : String(profile.phosphorus));
      setCropAISoilK(profile.potassium === null ? "" : String(profile.potassium));
    };

    const loadSoilPlanToStore = () => {
      if (!soilPlan || !selectedFarm) return;
      openStoreWithRecommendation(
        soilPlan.crop,
        selectedFarm.area,
        soilPlan.items.map((item) => ({
          name: item.name,
          dosage: item.dosage,
        }))
      );
    };

    const result = fertilizerResult || {};
    const organic: FertilizerGuideItem[] = Array.isArray(result.organic)
      ? result.organic
      : [];
    const inorganic: FertilizerGuideItem[] = Array.isArray(result.inorganic)
      ? result.inorganic
      : [];
    const precautions = Array.isArray(result.precautions)
      ? result.precautions
      : [];
    const weatherConsiderations = Array.isArray(
      result.weatherConsiderations
    )
      ? result.weatherConsiderations
      : [];
    const irrigationConsiderations = Array.isArray(
      result.irrigationConsiderations
    )
      ? result.irrigationConsiderations
      : [];

    const availableCrops = Array.from(
      new Set(
        [
          "Rice",
          "Wheat",
          "Maize",
          "Cotton",
          "Groundnut",
          "Red Gram",
          "Green Gram",
          "Black Gram",
          "Chilli",
          "Tomato",
          "Soybean",
          "Sugarcane",
          "Sorghum",
          "Pearl Millet",
          ...farms.map((farm) => farm.crop).filter(Boolean),
        ]
      )
    );

    return (
      <section
        className="fertilizer-page"
        style={{
          maxWidth: "1100px",
          margin: "0 auto",
          paddingBottom: "40px",
        }}
      >
        <div
          style={{
            marginBottom: "24px",
          }}
        >
          <p className="section-kicker">AYVAM AI</p>
          <h2 style={{ marginBottom: "8px" }}>
            🧪 {t.fertilizerTitle}
          </h2>
          <p>
            Get personalized organic and inorganic fertilizer guidance,
            soil nutrition insights, weather considerations and safe
            fertilization precautions.
          </p>
        </div>

        <div
          className="overview-card"
          style={{
            padding: "24px",
            marginBottom: "24px",
          }}
        >
          <div className="card-heading">
            <div>
              <p className="section-kicker">Fertilizer Intelligence</p>
              <h2>Tell us about your crop</h2>
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "16px",
              marginTop: "20px",
            }}
          >
            <div className="form-group">
              <label>🌱 Crop</label>
              <select
                value={fertilizerCrop || selectedFarm?.crop || ""}
                onChange={(event) =>
                  setFertilizerCrop(event.target.value)
                }
              >
                <option value="">Select Crop</option>
                {availableCrops.map((cropName) => (
                  <option key={cropName} value={cropName}>
                    {cropName}
                  </option>
                ))}
              </select>
              {availableCrops.length === 0 && (
                <input
                  type="text"
                  value={fertilizerCrop}
                  onChange={(event) =>
                    setFertilizerCrop(event.target.value)
                  }
                  placeholder="Enter crop name"
                  style={{ marginTop: "8px" }}
                />
              )}
            </div>

            <div className="form-group">
              <label>🏡 Farm</label>
              <select
                value={fertilizerFarmId ?? ""}
                onChange={(event) => {
                  const value = event.target.value;
                  const id = value ? Number(value) : null;
                  setFertilizerFarmId(id);
                  const farm = farms.find((item) => item.id === id);
                  setFertilizerCrop(farm?.crop || "");
                  setFertilizerIrrigation(farm?.irrigation || "");
                  setSoilN(
                    farm?.soilProfile?.nitrogen == null
                      ? ""
                      : String(farm.soilProfile.nitrogen)
                  );
                  setSoilP(
                    farm?.soilProfile?.phosphorus == null
                      ? ""
                      : String(farm.soilProfile.phosphorus)
                  );
                  setSoilK(
                    farm?.soilProfile?.potassium == null
                      ? ""
                      : String(farm.soilProfile.potassium)
                  );
                }}
              >
                <option value="">Select Farm</option>
                {farms.map((farm) => (
                  <option key={farm.id} value={farm.id}>
                    {farm.name} — {farm.crop || "Crop not set"}
                  </option>
                ))}
              </select>
              {farms.length === 0 && (
                <small>Add a farm in My Farms for personalized recommendations.</small>
              )}
            </div>

            <div className="form-group">
              <label>🌿 Growth Stage</label>
              <select
                value={fertilizerGrowthStage}
                onChange={(event) =>
                  setFertilizerGrowthStage(event.target.value)
                }
              >
                <option>Seedling</option>
                <option>Vegetative</option>
                <option>Flowering</option>
                <option>Fruiting / Grain Filling</option>
                <option>Harvest / Maturity</option>
              </select>
            </div>

            <div className="form-group">
              <label>💧 Irrigation</label>
              <select
                value={
                  fertilizerIrrigation ||
                  selectedFarm?.irrigation ||
                  ""
                }
                onChange={(event) =>
                  setFertilizerIrrigation(event.target.value)
                }
              >
                <option value="">Select Irrigation</option>
                <option>Rainfed</option>
                <option>Drip Irrigation</option>
                <option>Sprinkler Irrigation</option>
                <option>Flood / Surface Irrigation</option>
                <option>Other</option>
              </select>
            </div>

            <div className="form-group">
              <label>🌿 Nitrogen (N)</label>
              <input
                type="number"
                min="0"
                value={
                  soilN ||
                  (selectedFarm?.soilProfile?.nitrogen === null ||
                  selectedFarm?.soilProfile?.nitrogen === undefined
                    ? ""
                    : String(selectedFarm.soilProfile.nitrogen))
                }
                onChange={(event) => setSoilN(event.target.value)}
                placeholder="Optional soil test value"
              />
            </div>

            <div className="form-group">
              <label>🧪 Phosphorus (P)</label>
              <input
                type="number"
                min="0"
                value={
                  soilP ||
                  (selectedFarm?.soilProfile?.phosphorus === null ||
                  selectedFarm?.soilProfile?.phosphorus === undefined
                    ? ""
                    : String(selectedFarm.soilProfile.phosphorus))
                }
                onChange={(event) => setSoilP(event.target.value)}
                placeholder="Optional soil test value"
              />
            </div>

            <div className="form-group">
              <label>⚡ Potassium (K)</label>
              <input
                type="number"
                min="0"
                value={
                  soilK ||
                  (selectedFarm?.soilProfile?.potassium === null ||
                  selectedFarm?.soilProfile?.potassium === undefined
                    ? ""
                    : String(selectedFarm.soilProfile.potassium))
                }
                onChange={(event) => setSoilK(event.target.value)}
                placeholder="Optional soil test value"
              />
            </div>

            <div className="form-group">
              <label>🧪 Fertilizer Preference</label>
              <select
                value={fertilizerPreference}
                onChange={(event) =>
                  setFertilizerPreference(event.target.value)
                }
              >
                <option>Both</option>
                <option>Organic</option>
                <option>Inorganic</option>
              </select>
            </div>
          </div>

          {selectedFarm ? (
            <SoilScanner
              key={selectedFarm.id}
              farmName={selectedFarm.name}
              initialValues={selectedFarm.soilProfile}
              onSave={saveSoilProfile}
            />
          ) : (
            <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              Select a farm to scan and save its Soil Health Card profile.
            </p>
          )}

          {selectedFarm && (
            <div
              style={{
                marginTop: "18px",
                padding: "14px 16px",
                borderRadius: "14px",
                background: "rgba(34, 197, 94, 0.07)",
                border: "1px solid rgba(34, 197, 94, 0.16)",
              }}
            >
              <strong>🌾 {selectedFarm.name}</strong>
              <span style={{ marginLeft: "10px", opacity: 0.7 }}>
                {selectedFarm.area || "—"} acres • {selectedFarm.crop || "Crop not set"}
              </span>
            </div>
          )}

          {fertilizerError && (
            <div
              style={{
                marginTop: "18px",
                padding: "14px 16px",
                borderRadius: "12px",
                background: "rgba(239, 68, 68, 0.08)",
                border: "1px solid rgba(239, 68, 68, 0.18)",
              }}
            >
              ⚠️ {fertilizerError}
            </div>
          )}

          <div
            style={{
              display: "flex",
              gap: "12px",
              flexWrap: "wrap",
              marginTop: "22px",
            }}
          >
            <button
              className="primary-button"
              onClick={generateFertilizerGuide}
              disabled={isFertilizerLoading}
            >
              {isFertilizerLoading
                ? "🤖 Generating..."
                : "🧪 Generate Fertilizer Guide"}
            </button>

            {fertilizerResult && (
              <button
                className="text-button"
                onClick={resetFertilizerGuide}
              >
                Reset
              </button>
            )}
            {fertilizerResult && (
              <button
                type="button"
                className="primary-button"
                onClick={() => {
                  const recommendations: StoreRecommendationItem[] = [
                    ...organic,
                    ...inorganic,
                  ]
                    .map((item) => ({
                      name: String(item.fertilizer || item.name || "").trim(),
                      dosage: String(
                        item.applicationMethod ||
                          item.applicationRate ||
                          item.dosage ||
                          "Dose not specified; confirm product label and local advice."
                      ).trim(),
                    }))
                    .filter((item) => item.name);
                  openStoreWithRecommendation(
                    String(result.crop || fertilizerCrop),
                    selectedFarm?.area,
                    recommendations
                  );
                }}
              >
                🛒 Order Recommended Fertilizer
              </button>
            )}
          </div>
        </div>

        {selectedFarm?.soilProfile && (
          <div className="overview-card mb-5 p-6">
            <p className="section-kicker">Soil Health Card · fertilizer estimate</p>
            <h2 className="mt-1 text-xl font-bold">
              {soilCrop || "Select a crop"} · {selectedFarm.area} acres
            </h2>
            {soilPlanError && (
              <p role="alert" className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                {soilPlanError}
              </p>
            )}
            {soilPlan && (
              <>
                <p className="mt-2 text-sm">
                  N: {soilPlan.soilStatus.nitrogen} · P: {soilPlan.soilStatus.phosphorus} · K: {soilPlan.soilStatus.potassium} · OC: {soilPlan.soilStatus.organicCarbon} · pH: {soilPlan.soilStatus.pH}
                </p>
                <ul className="mt-4 space-y-2 text-sm">
                  {soilPlan.items.map((item) => (
                    <li key={item.key}>
                      <strong>{item.name}:</strong> {item.rateKgHa} kg/ha · {item.totalKg} kg total · {item.packCount} × {item.packSizeKg} kg pack(s)
                    </li>
                  ))}
                </ul>
                <ul className="mt-3 space-y-1 text-xs opacity-75">
                  {soilPlan.advisories.map((advisory) => (
                    <li key={advisory}>• {advisory}</li>
                  ))}
                </ul>
                <button
                  type="button"
                  disabled={!soilPlan.items.length}
                  onClick={loadSoilPlanToStore}
                  className="mt-4 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
                >
                  Load Recommendations from Soil Card
                </button>
              </>
            )}
          </div>
        )}

        {fertilizerResult && (
          <>
            <div
              className="overview-card"
              style={{
                padding: "24px",
                marginBottom: "20px",
              }}
            >
              <p className="section-kicker">AI Recommendation</p>
              <h2>
                🌱 {result.crop || fertilizerCrop}
              </h2>
              <p style={{ marginTop: "8px" }}>
                <strong>Growth stage:</strong>{" "}
                {result.growthStage || fertilizerGrowthStage}
              </p>
              <div
                style={{
                  marginTop: "16px",
                  padding: "16px",
                  borderRadius: "14px",
                  background: "rgba(34, 197, 94, 0.07)",
                }}
              >
                {result.overallRecommendation ||
                  "No overall recommendation was returned."}
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(auto-fit, minmax(320px, 1fr))",
                gap: "20px",
              }}
            >
              {(fertilizerPreference === "Both" ||
                fertilizerPreference === "Organic") && (
                <div
                  className="overview-card"
                  style={{ padding: "24px" }}
                >
                  <p className="section-kicker">Organic Nutrition</p>
                  <h2>🌿 Organic Fertilizers</h2>

                  {organic.length === 0 ? (
                    <p style={{ marginTop: "14px" }}>
                      No specific organic recommendation was returned.
                    </p>
                  ) : (
                    organic.map((item, index) => (
                      <div
                        key={index}
                        style={{
                          marginTop: "16px",
                          padding: "16px",
                          borderRadius: "14px",
                          border: "1px solid rgba(34, 197, 94, 0.16)",
                        }}
                      >
                        <h3>{item.fertilizer || "Organic fertilizer"}</h3>
                        <p><strong>Purpose:</strong> {item.purpose || "—"}</p>
                        <p><strong>Nutrients:</strong> {item.nutrients || "—"}</p>
                        <p><strong>Application:</strong> {item.applicationMethod || "—"}</p>
                        <p><strong>Timing:</strong> {item.timing || "—"}</p>
                        <p><strong>Guidance:</strong> {item.generalGuidance || "—"}</p>
                      </div>
                    ))
                  )}
                </div>
              )}

              {(fertilizerPreference === "Both" ||
                fertilizerPreference === "Inorganic") && (
                <div
                  className="overview-card"
                  style={{ padding: "24px" }}
                >
                  <p className="section-kicker">Mineral Nutrition</p>
                  <h2>🧪 Inorganic Fertilizers</h2>

                  {inorganic.length === 0 ? (
                    <p style={{ marginTop: "14px" }}>
                      No specific inorganic recommendation was returned.
                    </p>
                  ) : (
                    inorganic.map((item, index) => (
                      <div
                        key={index}
                        style={{
                          marginTop: "16px",
                          padding: "16px",
                          borderRadius: "14px",
                          border: "1px solid rgba(59, 130, 246, 0.16)",
                        }}
                      >
                        <h3>{item.fertilizer || "Inorganic fertilizer"}</h3>
                        <p><strong>Purpose:</strong> {item.purpose || "—"}</p>
                        <p><strong>Nutrients:</strong> {item.nutrients || "—"}</p>
                        <p><strong>Application:</strong> {item.applicationMethod || "—"}</p>
                        <p><strong>Timing:</strong> {item.timing || "—"}</p>
                        <p><strong>Guidance:</strong> {item.generalGuidance || "—"}</p>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            <div
              className="overview-card"
              style={{
                padding: "24px",
                marginTop: "20px",
              }}
            >
              <p className="section-kicker">Soil Nutrition</p>
              <h2>🧪 Soil N-P-K Analysis</h2>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fit, minmax(160px, 1fr))",
                  gap: "12px",
                  marginTop: "18px",
                }}
              >
                <div className="stat-card">
                  <div className="stat-icon green-icon">N</div>
                  <div>
                    <p>Nitrogen</p>
                    <h3>{result.soilAnalysis?.nitrogen || soilN || "Not provided"}</h3>
                  </div>
                </div>

                <div className="stat-card">
                  <div className="stat-icon blue-icon">P</div>
                  <div>
                    <p>Phosphorus</p>
                    <h3>{result.soilAnalysis?.phosphorus || soilP || "Not provided"}</h3>
                  </div>
                </div>

                <div className="stat-card">
                  <div className="stat-icon yellow-icon">K</div>
                  <div>
                    <p>Potassium</p>
                    <h3>{result.soilAnalysis?.potassium || soilK || "Not provided"}</h3>
                  </div>
                </div>
              </div>

              <p style={{ marginTop: "18px" }}>
                {result.soilAnalysis?.interpretation ||
                  "Soil interpretation was not returned."}
              </p>

              <div
                style={{
                  marginTop: "14px",
                  padding: "14px 16px",
                  borderRadius: "12px",
                  background: "rgba(234, 179, 8, 0.08)",
                }}
              >
                🧪 <strong>Soil testing:</strong>{" "}
                {result.soilTestingAdvice ||
                  "A soil test is recommended for precise nutrient management."}
              </div>
            </div>

            <div
              className="overview-card"
              style={{
                padding: "24px",
                marginTop: "20px",
              }}
            >
              <p className="section-kicker">Farm Safety</p>
              <h2>⚠️ Fertilization Precautions</h2>

              <ul
                style={{
                  marginTop: "16px",
                  paddingLeft: "22px",
                  lineHeight: 1.8,
                }}
              >
                {precautions.length > 0 ? (
                  precautions.map((item: string, index: number) => (
                    <li key={index}>{item}</li>
                  ))
                ) : (
                  <li>
                    Follow fertilizer labels, avoid over-application and use soil-test information where available.
                  </li>
                )}
              </ul>
            </div>

            {(weatherConsiderations.length > 0 ||
              irrigationConsiderations.length > 0) && (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fit, minmax(320px, 1fr))",
                  gap: "20px",
                  marginTop: "20px",
                }}
              >
                {weatherConsiderations.length > 0 && (
                  <div
                    className="overview-card"
                    style={{ padding: "24px" }}
                  >
                    <p className="section-kicker">Weather</p>
                    <h2>🌧️ Weather Considerations</h2>
                    <ul
                      style={{
                        marginTop: "14px",
                        paddingLeft: "22px",
                        lineHeight: 1.8,
                      }}
                    >
                      {weatherConsiderations.map(
                        (item: string, index: number) => (
                          <li key={index}>{item}</li>
                        )
                      )}
                    </ul>
                  </div>
                )}

                {irrigationConsiderations.length > 0 && (
                  <div
                    className="overview-card"
                    style={{ padding: "24px" }}
                  >
                    <p className="section-kicker">Irrigation</p>
                    <h2>💧 Irrigation Considerations</h2>
                    <ul
                      style={{
                        marginTop: "14px",
                        paddingLeft: "22px",
                        lineHeight: 1.8,
                      }}
                    >
                      {irrigationConsiderations.map(
                        (item: string, index: number) => (
                          <li key={index}>{item}</li>
                        )
                      )}
                    </ul>
                  </div>
                )}
              </div>
            )}

            <div
              style={{
                marginTop: "20px",
                padding: "16px 18px",
                borderRadius: "14px",
                background: "rgba(59, 130, 246, 0.07)",
                border: "1px solid rgba(59, 130, 246, 0.14)",
              }}
            >
              ℹ️ {result.importantNote ||
                "Use this as agricultural decision support. Follow local agricultural guidance and fertilizer product labels."}
            </div>
          </>
        )}
      </section>
    );
  };

  const renderDiseaseDetection = () => {
    const selectedFarm =
      farms.find((farm) => farm.id === diseaseFarmId) ||
      (farms.length === 1 ? farms[0] : null);

    const selectedCrop =
      diseaseCrop.trim() || selectedFarm?.crop?.trim() || "";

    const diseaseCropOptions = Array.from(
      new Set([
        "Rice",
        "Cotton",
        "Maize",
        "Wheat",
        "Groundnut",
        "Chilli",
        "Tomato",
        "Soybean",
        "Sugarcane",
        "Tur (Red Gram)",
        "Potato",
        "Banana",
        ...farms.map((farm) => farm.crop).filter(Boolean),
      ])
    );

    const isSupportedCrop =
      /\b(rice|paddy|cotton|chilli|chili)\b/i.test(selectedCrop);

    const diseaseLabels = getDiseaseLabels(language);
    const cameraGuideLabels = getCameraGuideLabels(language);
    const result = diseaseResult && typeof diseaseResult === "object"
      ? localizeDiseaseResult(diseaseResult, language)
      : {};
    const status = String(result.status || "");
    const isUncertainOrNotApplicable = status === "uncertain";

    const statusLabelMap: Record<string, string> = {
      healthy: "Healthy Plant",
      possible_disease: "Possible Disease",
      possible_pest: "Possible Pest",
      possible_deficiency: "Possible Nutrient Deficiency",
      uncertain: "Uncertain / Not Applicable",
    };

    const statusLabel =
      result.statusLabel ||
      diseaseLabels.statuses[status] ||
      statusLabelMap[status] ||
      diseaseLabels.statuses.possible_disease;

    const rawConfidence =
      result.confidence ?? result.confidenceScore;
    const numericConfidence =
      rawConfidence !== undefined &&
      rawConfidence !== null &&
      rawConfidence !== ""
        ? Number(rawConfidence)
        : NaN;
    const hasConfidence = Number.isFinite(numericConfidence);
    const formattedConfidence = hasConfidence
      ? `${Number(numericConfidence.toFixed(2))}%`
      : "";

    const diseaseDiagnosisText = [
      result.diseaseName,
      result.disease,
      result.name,
      result.summary,
      Array.isArray(result.symptoms) ? result.symptoms.join(" ") : "",
      Array.isArray(result.recommendedActions)
        ? result.recommendedActions.join(" ")
        : "",
    ]
      .filter(Boolean)
      .join(" ");
    const recommendedTreatments: RecommendedTreatment[] =
      diseaseResult && !isUncertainOrNotApplicable && status !== "healthy"
        ? getRecommendedTreatmentsForDiagnosis(
            diseaseDiagnosisText,
            selectedCrop,
          ).detailed
        : [];
    const affiliateConfig = readAffiliateEnv();
    const addTreatmentToSlip = (treatment: RecommendedTreatment) => {
      addToSharedMandiSlip(
        treatmentToMandiLine(
          treatment,
          String(result.diseaseName || result.disease || result.name || ""),
          selectedCrop,
          1,
        ),
      );
      setTreatmentSlipMessage(
        `${treatment.name} added to your Mandi Dosage Slip (Agri Store → Mandi Dosage Slip).`,
      );
      window.setTimeout(() => setTreatmentSlipMessage(""), 4000);
    };
    return (
      <section
        className="disease-page"
        style={{
          maxWidth: "1100px",
          margin: "0 auto",
          paddingBottom: "40px",
        }}
      >
        <div
          className="disease-page-header"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: "20px",
            marginBottom: "24px",
            flexWrap: "wrap",
          }}
        >
          <div>
            <p className="section-kicker">
              AYVAM AI
            </p>

            <h2 style={{ marginBottom: "8px" }}>
              {t.disease}
            </h2>

            <p>
              {t.diseaseText}
            </p>
            {!isOnline && (
              <div
                role="status"
                className="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
              >
                📵 Running via On-Device AI Engine (Offline). Images remain on
                this device.
                {offlineQueueCount > 0 &&
                  ` ${offlineQueueCount} diagnosis log(s) queued for sync.`}
              </div>
            )}
          </div>

          {(selectedFarm || selectedCrop) && (
            <div
              style={{
                padding: "12px 16px",
                border: "1px solid rgba(34, 197, 94, 0.18)",
                borderRadius: "14px",
                background: "rgba(34, 197, 94, 0.06)",
                minWidth: "190px",
              }}
            >
              <strong>
                🌾 {selectedFarm ? selectedFarm.name : "Selected Crop"}
              </strong>
              {selectedFarm && (
                <div
                  style={{
                    fontSize: "12px",
                    marginTop: "4px",
                    opacity: 0.7,
                  }}
                >
                  📍 {selectedFarm.location || t.notSet}
                </div>
              )}
              <div
                style={{
                  fontSize: "12px",
                  marginTop: "3px",
                  opacity: 0.7,
                }}
              >
                🌱 {selectedCrop || t.notSelected}
              </div>
            </div>
          )}
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              diseaseImagePreview
                ? "minmax(0, 1fr) minmax(0, 1fr)"
                : "minmax(0, 1fr)",
            gap: "24px",
            alignItems: "start",
          }}
        >
          <div
            className="overview-card"
            style={{
              padding: "24px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                marginBottom: "18px",
              }}
            >
              <div
                className="coming-soon-icon"
                style={{
                  width: "48px",
                  height: "48px",
                  fontSize: "24px",
                }}
              >
                🦠
              </div>

              <div>
                <h3 style={{ margin: 0 }}>
                  {t.diseaseTitle || diseaseLabels.result}
                </h3>

                <p
                  style={{
                    margin: "4px 0 0",
                    fontSize: "13px",
                    opacity: 0.7,
                  }}
                >
                  {diseaseLabels.emptyText}
                </p>
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  farms.length > 0
                    ? "repeat(auto-fit, minmax(190px, 1fr))"
                    : "minmax(0, 1fr)",
                gap: "12px",
                marginBottom: "16px",
              }}
            >
              {farms.length > 0 && (
                <div className="form-group">
                  <label htmlFor="disease-farm-select">🏡 Farm</label>
                  <select
                    id="disease-farm-select"
                    value={diseaseFarmId ?? ""}
                    onChange={(event) => {
                      const rawId = event.target.value;
                      const nextId = rawId ? Number(rawId) : null;
                      setDiseaseFarmId(nextId);
                      const matchedFarm = farms.find(
                        (item) => item.id === nextId
                      );
                      setDiseaseCrop(matchedFarm?.crop || "");
                      setDiseaseResult(null);
                      setDiseaseError("");
                    }}
                  >
                    <option value="">
                      {farms.length > 1
                        ? "Select a farm (optional)"
                        : "Select a farm"}
                    </option>
                    {farms.map((farm) => (
                      <option key={farm.id} value={farm.id}>
                        {farm.name} — {farm.crop || "Crop not set"}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="form-group">
                <label htmlFor="disease-crop-select">🌱 {t.crop}</label>
                <select
                  id="disease-crop-select"
                  value={selectedCrop}
                  onChange={(event) => {
                    setDiseaseCrop(event.target.value);
                    setDiseaseResult(null);
                    setDiseaseError("");
                  }}
                >
                  <option value="">{t.selectCrop}</option>
                  {diseaseCropOptions.map((cropName) => (
                    <option key={cropName} value={cropName}>
                      {cropName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {selectedCrop && !isSupportedCrop && (
              <div
                style={{
                  marginBottom: "16px",
                  padding: "12px 14px",
                  borderRadius: "12px",
                  background: "rgba(245, 158, 11, 0.1)",
                  border: "1px solid rgba(245, 158, 11, 0.28)",
                  fontSize: "13px",
                  lineHeight: 1.5,
                }}
              >
                ℹ️ AYVAM image screening currently supports{" "}
                <strong>Rice, Cotton, and Chilli</strong>.{" "}
                <strong>{selectedCrop}</strong> does not have a dedicated
                model, so no other crop model will be used for it.
              </div>
            )}

            <div className="mb-4 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setIsDiseaseCameraOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                📷 {cameraGuideLabels.openCamera}
              </button>
              <button
                type="button"
                onClick={() => setIsVoiceDiagnosisOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-700 px-4 py-2.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-50 dark:border-emerald-500 dark:text-emerald-200 dark:hover:bg-emerald-950/50"
              >
                🎙️ Describe symptoms by voice
              </button>
              <button
                type="button"
                onClick={() => setShowOfflineGuideOnDisease((v) => !v)}
                aria-expanded={showOfflineGuideOnDisease}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold transition hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800"
              >
                📴 {showOfflineGuideOnDisease ? "Hide offline guide" : "Offline crop guide (pests & diseases)"}
              </button>
            </div>

            {showOfflineGuideOnDisease && (
              <div style={{ marginBottom: "16px" }}>
                <CropLibrary language={language} />
              </div>
            )}

            {!diseaseImagePreview ? (
              <label
                htmlFor="disease-image-upload"
                style={{
                  display: "flex",
                  minHeight: "260px",
                  border: "2px dashed rgba(34, 197, 94, 0.35)",
                  borderRadius: "18px",
                  alignItems: "center",
                  justifyContent: "center",
                  textAlign: "center",
                  cursor: "pointer",
                  padding: "30px",
                  background:
                    "rgba(34, 197, 94, 0.035)",
                }}
              >
                <div>
                  <div
                    style={{
                      fontSize: "48px",
                      marginBottom: "12px",
                    }}
                  >
                    📷
                  </div>

                  <strong
                    style={{
                      display: "block",
                      fontSize: "17px",
                      marginBottom: "7px",
                    }}
                  >
                    {diseaseLabels.upload}
                  </strong>

                  <span
                    style={{
                      fontSize: "13px",
                      opacity: 0.7,
                    }}
                  >
                    JPG, JPEG, PNG • Maximum 10 MB
                  </span>
                </div>
              </label>
            ) : (
              <div>
                <img
                  src={diseaseImagePreview}
                  alt="Selected crop"
                  style={{
                    width: "100%",
                    maxHeight: "360px",
                    objectFit: "contain",
                    borderRadius: "16px",
                    background: "#f4f7f4",
                    display: "block",
                  }}
                />

                <div
                  style={{
                    marginTop: "12px",
                    display: "flex",
                    gap: "10px",
                    flexWrap: "wrap",
                  }}
                >
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setIsDiseaseCameraOpen(true)}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                      padding: "10px 14px",
                    }}
                  >
                    📷 {cameraGuideLabels.openCamera}
                  </button>

                  <label
                    htmlFor="disease-image-upload"
                    className="secondary-button"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                      padding: "10px 14px",
                    }}
                  >
                    Change Image
                  </label>

                  <button
                    type="button"
                    className="text-button"
                    onClick={
                      clearDiseaseDetection
                    }
                  >
                    Remove
                  </button>
                </div>
              </div>
            )}

            <input
              ref={diseaseFileInputRef}
              id="disease-image-upload"
              type="file"
              accept="image/*"
              onChange={
                handleDiseaseImageChange
              }
              style={{ display: "none" }}
            />

            {diseaseImage && (
              <div
                style={{
                  marginTop: "14px",
                  padding: "11px 13px",
                  borderRadius: "12px",
                  background:
                    "rgba(0, 0, 0, 0.035)",
                  fontSize: "12px",
                }}
              >
                <strong>Selected:</strong>{" "}
                {diseaseImage.name}
              </div>
            )}

            {diseaseError && (
              <div
                style={{
                  marginTop: "14px",
                  padding: "12px 14px",
                  borderRadius: "12px",
                  background:
                    "rgba(239, 68, 68, 0.08)",
                  color: "#b91c1c",
                  fontSize: "13px",
                }}
              >
                ⚠️ {diseaseError}
              </div>
            )}

            <button
              type="button"
              className="primary-button"
              onClick={
                analyzeDiseaseImage
              }
              disabled={
                !diseaseImage ||
                isDiseaseAnalyzing
              }
              style={{
                width: "100%",
                marginTop: "18px",
                opacity:
                  !diseaseImage ||
                  isDiseaseAnalyzing
                    ? 0.55
                    : 1,
              }}
            >
              {isDiseaseAnalyzing
                ? `🔄 ${diseaseLabels.analyzing}`
                : `🔍 ${diseaseLabels.analyze}`}
            </button>

            <p
              style={{
                fontSize: "11px",
                opacity: 0.65,
                marginTop: "12px",
                lineHeight: 1.5,
              }}
            >
              {diseaseLabels.screeningNote}
            </p>
          </div>

          <div
            className="overview-card"
            style={{
              padding: "24px",
              minHeight: "420px",
            }}
          >
            {!diseaseResult &&
              !isDiseaseAnalyzing && (
                <div
                  style={{
                    minHeight: "370px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    textAlign: "center",
                    padding: "20px",
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontSize: "52px",
                        marginBottom: "12px",
                      }}
                    >
                      🌿
                    </div>

                    <h3>
                      {diseaseLabels.emptyTitle}
                    </h3>

                    <p
                      style={{
                        maxWidth: "360px",
                        margin: "0 auto",
                        fontSize: "13px",
                        opacity: 0.7,
                        lineHeight: 1.6,
                      }}
                    >
                      {diseaseLabels.emptyText}
                    </p>
                  </div>
                </div>
              )}

            {isDiseaseAnalyzing && (
              <div
                style={{
                  minHeight: "370px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  textAlign: "center",
                }}
              >
                <div>
                  <div
                    style={{
                      fontSize: "44px",
                      marginBottom: "12px",
                    }}
                  >
                    🔬
                  </div>

                  <h3>
                    {diseaseLabels.analyzing}
                  </h3>

                  <p
                    aria-live="polite"
                    style={{
                      fontSize: "13px",
                      opacity: 0.85,
                      fontWeight: 600,
                    }}
                  >
                    {diseaseProgress || diseaseLabels.analyzing}
                  </p>

                  <p
                    style={{
                      fontSize: "13px",
                      opacity: 0.7,
                    }}
                  >
                    {diseaseLabels.screeningNote}
                  </p>
                </div>
              </div>
            )}

            {diseaseResult &&
              !isDiseaseAnalyzing && (
                <div>
                  <p className="section-kicker">
                    {diseaseLabels.analysis}
                  </p>

                  <h3
                    style={{
                      marginTop: "4px",
                      marginBottom: "18px",
                    }}
                  >
                    🌱 {diseaseLabels.result}
                  </h3>

                  <div
                    style={{
                      padding: "16px",
                      borderRadius: "15px",
                      background: isUncertainOrNotApplicable
                        ? "rgba(245, 158, 11, 0.1)"
                        : "rgba(34, 197, 94, 0.07)",
                      border: isUncertainOrNotApplicable
                        ? "1px solid rgba(245, 158, 11, 0.3)"
                        : "1px solid rgba(34, 197, 94, 0.16)",
                      marginBottom: "14px",
                    }}
                  >
                    <span
                      style={{
                        display: "block",
                        fontSize: "12px",
                        opacity: 0.75,
                        marginBottom: "5px",
                      }}
                    >
                      {statusLabel}
                    </span>

                    <strong
                      style={{
                        fontSize: "20px",
                      }}
                    >
                      {result.diseaseName ||
                        result.disease ||
                        result.name ||
                        diseaseLabels.result}
                    </strong>

                    {hasConfidence && (
                      <div
                        style={{
                          marginTop: "8px",
                          fontSize: "13px",
                        }}
                      >
                        {diseaseLabels.confidence}:{" "}
                        <strong>{formattedConfidence}</strong>
                      </div>
                    )}

                    {Array.isArray(result.symptomLabels) &&
                      result.symptomLabels.length > 0 && (
                        <div className="mt-3 text-sm">
                          <span className="font-semibold">
                            Voice symptom matches:
                          </span>{" "}
                          {result.symptomLabels.join(", ")}
                          {Array.isArray(result.candidateDiseases) &&
                            result.candidateDiseases.length > 0 && (
                              <p className="mt-1 text-xs opacity-75">
                                Possible matches to review:{" "}
                                {result.candidateDiseases.join(", ")}
                              </p>
                            )}
                          {result.unifiedConfidence !== undefined && (
                            <p className="mt-1 text-xs opacity-75">
                              Combined screening index:{" "}
                              {Number(result.unifiedConfidence).toFixed(2)}%
                              {" "} (advisory only)
                            </p>
                          )}
                        </div>
                      )}

                    {result.model && (
                      <div
                        style={{
                          marginTop: "6px",
                          fontSize: "12px",
                          opacity: 0.7,
                        }}
                      >
                        {diseaseLabels.model}: {String(result.model)}
                      </div>
                    )}

                    {(diseaseResult?.model ||
                      diseaseResult?.diagnosisSource ||
                      diseaseResult?.fallbackReason) && (
                      <div
                        style={{
                          marginTop: "10px",
                          padding: "10px 12px",
                          borderRadius: "10px",
                          background: "rgba(34, 197, 94, 0.08)",
                          border: "1px solid rgba(34, 197, 94, 0.22)",
                          fontSize: "12px",
                          lineHeight: 1.55,
                        }}
                      >
                        <strong>🤖 {getDiagnosisSourceBadge(result).label}</strong>
                        <div style={{ opacity: 0.78 }}>
                          {getDiagnosisSourceBadge(result).detail}
                        </div>
                        {typeof diseaseResult.fallbackReason === "string" &&
                          diseaseResult.fallbackReason.trim() && (
                            <div style={{ marginTop: "6px", opacity: 0.85 }}>
                              ⚠️ {diseaseResult.fallbackReason}
                            </div>
                          )}
                        {Array.isArray(diseaseResult.heuristicReasons) &&
                          diseaseResult.heuristicReasons.length > 0 && (
                            <div style={{ marginTop: "6px", opacity: 0.85 }}>
                              <strong>Why this result:</strong>
                              <ul style={{ margin: "4px 0 0", paddingLeft: "18px" }}>
                                {diseaseResult.heuristicReasons.map(
                                  (reason: string, index: number) => (
                                    <li key={index}>{reason}</li>
                                  )
                                )}
                              </ul>
                            </div>
                          )}
                      </div>
                    )}
                  </div>

                  {result.summary && (
                    <div
                      style={{
                        marginBottom: "16px",
                        padding: "13px 15px",
                        borderRadius: "12px",
                        background: isUncertainOrNotApplicable
                          ? "rgba(245, 158, 11, 0.08)"
                          : "rgba(59, 130, 246, 0.06)",
                        border: isUncertainOrNotApplicable
                          ? "1px solid rgba(245, 158, 11, 0.22)"
                          : "1px solid rgba(59, 130, 246, 0.14)",
                        fontSize: "13px",
                        lineHeight: 1.6,
                      }}
                    >
                      {isUncertainOrNotApplicable ? "⚠️ " : "ℹ️ "}
                      {String(result.summary)}
                    </div>
                  )}

                  {recommendedTreatments.length > 0 && (
                    <div
                      style={{
                        marginBottom: "16px",
                        padding: "14px 16px",
                        borderRadius: "12px",
                        background: "rgba(22, 163, 74, 0.07)",
                        border: "1px solid rgba(22, 163, 74, 0.25)",
                      }}
                    >
                      <h4 style={{ margin: "0 0 10px" }}>
                        🧾 Recommended Treatments &amp; Inputs
                      </h4>
                      <p style={{ fontSize: "12px", opacity: 0.75, margin: "0 0 12px" }}>
                        Confirm the diagnosis with a local agriculture officer/KVK and always use the product label rate. Tap “Add Dose to Mandi Dosage Slip” to carry the dose to your Agri Store slip, or order from a retailer below.
                      </p>
                      {treatmentSlipMessage && (
                        <p role="status" style={{ fontSize: "12px", fontWeight: 600, color: "#047857", margin: "0 0 10px" }}>
                          ✓ {treatmentSlipMessage}
                        </p>
                      )}
                      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "12px" }}>
                        {recommendedTreatments.map((treatment) => {
                          const links = buildRetailerSearchLinks(
                            treatment.searchQuery,
                            affiliateConfig,
                          );
                          const kindBadge =
                            treatment.kind === "organic"
                              ? "🌿 Organic"
                              : treatment.kind === "nutrient"
                                ? "🧪 Nutrient"
                                : "🧴 Chemical";
                          return (
                            <li
                              key={treatment.productId}
                              style={{
                                padding: "10px 12px",
                                borderRadius: "10px",
                                background: "rgba(255,255,255,0.65)",
                                border: "1px solid rgba(22, 163, 74, 0.18)",
                              }}
                            >
                              <strong style={{ fontSize: "14px" }}>{treatment.name}</strong>{" "}
                              <span style={{ fontSize: "11px", fontWeight: 700, opacity: 0.8 }}>
                                {kindBadge}
                              </span>
                              <div style={{ fontSize: "12px", opacity: 0.85, marginTop: "3px" }}>
                                {treatment.label}
                              </div>
                              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "8px" }}>
                                <button
                                  type="button"
                                  onClick={() => addTreatmentToSlip(treatment)}
                                  style={{
                                    padding: "6px 12px",
                                    borderRadius: "8px",
                                    background: "#047857",
                                    color: "#fff",
                                    fontSize: "12px",
                                    fontWeight: 700,
                                    border: "none",
                                    cursor: "pointer",
                                  }}
                                >
                                  🧾 Add Dose to Mandi Dosage Slip
                                </button>
                                <a href={links.bighaat} target="_blank" rel="noopener noreferrer" style={{ fontSize: "12px", fontWeight: 600 }}>BigHaat</a>
                                <a href={links.agrostar} target="_blank" rel="noopener noreferrer" style={{ fontSize: "12px", fontWeight: 600 }}>AgroStar</a>
                                <a href={links.amazon} target="_blank" rel="noopener noreferrer" style={{ fontSize: "12px", fontWeight: 600 }}>Amazon</a>
                                <a href={links.flipkart} target="_blank" rel="noopener noreferrer" style={{ fontSize: "12px", fontWeight: 600 }}>Flipkart</a>
                                <a href={links.iffcoBazar} target="_blank" rel="noopener noreferrer" style={{ fontSize: "12px", fontWeight: 600 }}>IFFCO Bazar</a>
                                <a href={links.gromor} target="_blank" rel="noopener noreferrer" style={{ fontSize: "12px", fontWeight: 600 }}>Coromandel Gromor</a>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}

                  {[
                    [
                      "🔍",
                      diseaseLabels.symptoms,
                      result.symptoms,
                    ],
                    [
                      "🧩",
                      diseaseLabels.causes,
                      result.causes ||
                        result.possibleCauses,
                    ],
                    [
                      "💡",
                      diseaseLabels.actions,
                      result.recommendedActions ||
                        result.actions ||
                        result.recommendations,
                    ],
                    [
                      "🛡️",
                      diseaseLabels.prevention,
                      result.prevention,
                    ],
                    [
                      "⚠️",
                      diseaseLabels.precautions,
                      result.precautions,
                    ],
                  ].map(
                    ([icon, heading, content]) => {
                      const hasContent = Array.isArray(content)
                        ? content.length > 0
                        : Boolean(content);

                      return (
                        hasContent && (
                          <div
                            key={String(heading)}
                            style={{
                              marginBottom: "15px",
                            }}
                          >
                            <h4
                              style={{
                                marginBottom: "6px",
                              }}
                            >
                              {icon} {heading}
                            </h4>

                            <div
                              style={{
                                fontSize: "13px",
                                lineHeight: 1.65,
                                whiteSpace: "pre-wrap",
                                opacity: 0.88,
                              }}
                            >
                              {Array.isArray(content)
                                ? content.map(
                                    (item: any, idx: number) => (
                                      <div
                                        key={`${String(heading)}-${idx}`}
                                        style={{
                                          marginBottom: "4px",
                                        }}
                                      >
                                        • {String(item)}
                                      </div>
                                    )
                                  )
                                : String(content)}
                            </div>
                          </div>
                        )
                      );
                    }
                  )}

                  {result.message &&
                    !result.diseaseName &&
                    !result.disease && (
                      <div
                        style={{
                          fontSize: "13px",
                          lineHeight: 1.6,
                          whiteSpace: "pre-wrap",
                        }}
                      >
                        {String(
                          result.message
                        )}
                      </div>
                    )}

                  <div
                    style={{
                      marginTop: "16px",
                      padding: "12px 14px",
                      borderRadius: "12px",
                      background: "rgba(0, 0, 0, 0.035)",
                      fontSize: "12px",
                      lineHeight: 1.55,
                      opacity: 0.78,
                    }}
                  >
                    🔬 <strong>Screening Disclaimer:</strong> This AI result is
                    an image-based screening aid, not a laboratory diagnosis.
                    Verify uncertain or serious crop symptoms with a qualified
                    agricultural expert before chemical treatment.
                  </div>
                </div>
              )}
          </div>
        </div>
      </section>
    );
  };

  const renderMyFarms = () => (
    <section className="farms-page">
      <div className="farms-header">
        <div>
          <p className="section-kicker">
            {t.farmManagement}
          </p>

          <h2>{t.myFarms}</h2>

          <p>
            {t.manageFarms}
          </p>
        </div>

        <button
          className="primary-button"
          onClick={openAddFarmModal}
        >
          + {t.addNewFarm}
        </button>
      </div>

      {farms.length === 0 ? (
        <div className="empty-farms">
          <div className="empty-farm-icon">
            🌾
          </div>

          <h3>{t.noFarms}</h3>

          <p>{t.noFarmsText}</p>

          <button
            className="primary-button"
            onClick={openAddFarmModal}
          >
            + {t.addYourFirstFarm}
          </button>
        </div>
      ) : (
        <div className="farms-grid">
          {farms.map((farm) => (
            <div
              className="farm-card"
              key={farm.id}
            >
              <div className="farm-card-top">
                <div className="farm-card-icon">
                  🌾
                </div>

                <div className="farm-card-actions">
                  <button
                    className="icon-button edit"
                    title={t.editFarm}
                    onClick={() =>
                      openEditFarmModal(
                        farm
                      )
                    }
                  >
                    ✏️
                  </button>

                  <button
                    className="icon-button delete"
                    title={t.delete}
                    onClick={() =>
                      deleteFarm(
                        farm.id
                      )
                    }
                  >
                    🗑️
                  </button>
                </div>
              </div>

              <h3>{farm.name}</h3>

              <p className="farm-location">
                📍{" "}
                {farm.location ||
                  t.notSet}
              </p>

              {farm.village && (
                <p className="farm-coordinates">
                  🏘️ {t.village}: {farm.village}
                </p>
              )}

              {(farm.mandal || farm.district || farm.state) && (
                <p className="farm-coordinates">
                  📍 {[farm.mandal, farm.district, farm.state].filter(Boolean).join(", ")}
                </p>
              )}

              {farm.latitude !== null &&
                farm.longitude !== null && (
                <p className="farm-coordinates">
                  🌐 {t.locationCoordinates}: {farm.latitude.toFixed(6)}, {farm.longitude.toFixed(6)}
                </p>
              )}

              <div className="farm-details">
                <div>
                  <span>
                    {t.areaLabel}
                  </span>

                  <strong>
                    {farm.area} {t.acres}
                  </strong>
                </div>

                <div>
                  <span>
                    {t.cropLabel}
                  </span>

                  <strong>
                    {farm.crop ||
                      t.notSelected}
                  </strong>
                </div>

                <div>
                  <span>
                    {t.irrigationLabel}
                  </span>

                  <strong>
                    {farm.irrigation ||
                      t.notSelected}
                  </strong>
                </div>

                <div>
                  <span>{t.soilType}</span>

                  <strong>
                    {farm.soilType || "Unknown / Not Tested"}
                  </strong>
                </div>

                <div>
                  <span>
                    {
                      t.plantingDateLabel
                    }
                  </span>

                  <strong>
                    {farm.plantingDate ||
                      t.notSet}
                  </strong>
                </div>
              </div>

              <button
                className="crop-plan-button"
                onClick={() =>
                  setActivePage(
                    "AI Assistant"
                  )
                }
              >
                {t.viewCropPlan} →
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );


const renderWeatherPage = () => {
  const selectedFarm =
    farms.find((farm) => farm.id === weatherFarmId) || null;

  const current = weatherData?.current;
  const daily = weatherData?.daily;

  const dailyTimes = daily?.time || [];
  const dailyCodes = daily?.weather_code || [];
  const dailyMax = daily?.temperature_2m_max || [];
  const dailyMin = daily?.temperature_2m_min || [];
  const dailyRain = daily?.precipitation_sum || [];
  const dailyRainProbability =
    daily?.precipitation_probability_max || [];

  if (farms.length === 0) {
    return (
      <section className="weather-page">
        <div className="weather-empty-state">
          <div className="weather-empty-icon">🌦️</div>
          <p className="section-kicker">AYVAM AI</p>
          <h2>{t.weatherTitle}</h2>
          <p>
            Add a farm with its location first. AYVAM AI will
            use that farm's coordinates to load its weather.
          </p>
          <button
            className="primary-button"
            onClick={() => {
              openAddFarmModal();
            }}
          >
            + {t.addNewFarm}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="weather-page">
      <div className="weather-page-header">
        <div>
          <p className="section-kicker">AYVAM AI</p>
          <h2>{t.weatherTitle}</h2>
          <p>{t.weatherText}</p>
        </div>

        <button
          className="primary-button weather-refresh-button"
          onClick={() => {
            if (selectedFarm) {
              loadWeather(selectedFarm);
            }
          }}
          disabled={isWeatherLoading || !selectedFarm}
        >
          {isWeatherLoading ? "⟳ Loading..." : "↻ Refresh Weather"}
        </button>
      </div>

      <div className="weather-farm-selector">
        <div>
          <span className="weather-selector-label">
            Farm
          </span>

          <select
            value={weatherFarmId ?? ""}
            onChange={(event) => {
              setWeatherFarmId(
                event.target.value
                  ? Number(event.target.value)
                  : null
              );
            }}
          >
            {farms.map((farm) => (
              <option key={farm.id} value={farm.id}>
                {farm.name}
                {farm.location ? ` — ${farm.location}` : ""}
              </option>
            ))}
          </select>
        </div>

        {selectedFarm && (
          <div className="weather-farm-meta">
            <strong>📍 {selectedFarm.name}</strong>
            <span>
              {selectedFarm.location || t.notSet}
            </span>
            {selectedFarm.crop && (
              <span>🌱 {selectedFarm.crop}</span>
            )}
          </div>
        )}
      </div>

      {weatherError && (
        <div className="weather-error">
          <span>⚠️</span>
          <div>
            <strong>Weather unavailable</strong>
            <p>{weatherError}</p>
          </div>
        </div>
      )}

      {isWeatherLoading && !weatherData && (
        <div className="weather-loading-card">
          <div className="weather-loading-icon">🌦️</div>
          <h3>Loading farm weather...</h3>
          <p>
            Getting the latest available weather information
            for your selected farm.
          </p>
        </div>
      )}

      {weatherData && (
        <>
          <div className="weather-current-card">
            <div className="weather-current-main">
              <div className="weather-big-icon">
                {getWeatherIcon(current?.weather_code)}
              </div>

              <div>
                <p className="weather-current-label">
                  Current Weather
                </p>

                <h1>
                  {current?.temperature_2m !== undefined
                    ? `${Math.round(current.temperature_2m)}°C`
                    : "—"}
                </h1>

                <strong>
                  {getWeatherDescription(
                    current?.weather_code
                  )}
                </strong>

                <span>
                  {selectedFarm?.location || "Selected farm"}
                </span>
              </div>
            </div>

            <div className="weather-metrics">
              <div className="weather-metric">
                <span>💧</span>
                <div>
                  <small>Humidity</small>
                  <strong>
                    {current?.relative_humidity_2m !== undefined
                      ? `${Math.round(
                          current.relative_humidity_2m
                        )}%`
                      : "—"}
                  </strong>
                </div>
              </div>

              <div className="weather-metric">
                <span>🌧️</span>
                <div>
                  <small>Rain</small>
                  <strong>
                    {current?.rain !== undefined
                      ? `${current.rain.toFixed(1)} mm`
                      : current?.precipitation !== undefined
                        ? `${current.precipitation.toFixed(1)} mm`
                        : "—"}
                  </strong>
                </div>
              </div>

              <div className="weather-metric">
                <span>💨</span>
                <div>
                  <small>Wind</small>
                  <strong>
                    {current?.wind_speed_10m !== undefined
                      ? `${Math.round(
                          current.wind_speed_10m
                        )} km/h`
                      : "—"}
                  </strong>
                </div>
              </div>

              <div className="weather-metric">
                <span>🕒</span>
                <div>
                  <small>Timezone</small>
                  <strong>
                    {weatherData.location.timezone || "Auto"}
                  </strong>
                </div>
              </div>
            </div>
          </div>

          <div className="weather-section-heading">
            <div>
              <p className="section-kicker">
                7-Day Forecast
              </p>
              <h3>Farm Weather Outlook</h3>
            </div>
          </div>

          <div className="forecast-grid">
            {dailyTimes.map((date, index) => (
              <div
                className={
                  index === 0
                    ? "forecast-card today"
                    : "forecast-card"
                }
                key={date}
              >
                <span className="forecast-day">
                  {formatForecastDate(date, index)}
                </span>

                <div className="forecast-icon">
                  {getWeatherIcon(dailyCodes[index])}
                </div>

                <strong className="forecast-condition">
                  {getWeatherDescription(dailyCodes[index])}
                </strong>

                <div className="forecast-temperatures">
                  <strong>
                    {dailyMax[index] !== undefined
                      ? `${Math.round(dailyMax[index])}°`
                      : "—"}
                  </strong>
                  <span>
                    {dailyMin[index] !== undefined
                      ? `${Math.round(dailyMin[index])}°`
                      : "—"}
                  </span>
                </div>

                <div className="forecast-rain">
                  🌧️{" "}
                  {dailyRain[index] !== undefined
                    ? `${dailyRain[index].toFixed(1)} mm`
                    : "—"}
                </div>

                <div className="forecast-probability">
                  💧{" "}
                  {dailyRainProbability[index] !== undefined
                    ? `${Math.round(
                        dailyRainProbability[index]
                      )}% rain chance`
                    : "—"}
                </div>
              </div>
            ))}
          </div>

          <div className="weather-farming-card">
            <div className="weather-farming-icon">🌾</div>

            <div>
              <p className="section-kicker">
                Farming Intelligence
              </p>

              <h3>Use Weather for Better Farm Decisions</h3>

              <ul>
                <li>
                  Check rainfall probability before irrigation,
                  spraying or field operations.
                </li>
                <li>
                  Avoid spraying pesticides or foliar products
                  immediately before expected rain.
                </li>
                <li>
                  Use the temperature and humidity together with
                  your crop stage when making irrigation decisions.
                </li>
                <li>
                  Weather information is a planning aid; inspect
                  actual field and soil conditions before acting.
                </li>
              </ul>

              <button
                className="secondary-button"
                onClick={() => {
                  setActivePage("AI Assistant");
                  setChatMessage(
                    selectedFarm
                      ? `Give me farming advice for my ${selectedFarm.crop || "crop"} at ${selectedFarm.name} using the current weather.`
                      : "Give me farming advice using the current weather."
                  );
                }}
              >
                🤖 Ask AI About This Weather
              </button>
            </div>
          </div>

          <p className="weather-source">
            Weather source: {weatherData.source}. Forecast values
            can change as weather conditions are updated.
          </p>
        </>
      )}
    </section>
  );
};

  const loadDailyFarmReport = async () => {
    const selectedFarm =
      farms.find((farm) => farm.id === dailyReportFarmId) ||
      (farms.length === 1 ? farms[0] : null);

    if (!selectedFarm) {
      setDailyReportError(
        "Please add a farm first so AYVAM AI can generate a daily farm report."
      );
      return;
    }

    if (
      selectedFarm.latitude === null ||
      selectedFarm.latitude === undefined ||
      selectedFarm.longitude === null ||
      selectedFarm.longitude === undefined
    ) {
      setDailyReportError(
        "Please add GPS coordinates to this farm before loading the Daily Farm Report."
      );
      return;
    }

    setIsDailyReportLoading(true);
    setDailyReportError("");

    try {
      const response = await apiFetch(
        buildApiUrl("/api/daily-farm-report"),
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            farm: selectedFarm,
            language,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to load Daily Farm Report."
        );
      }

      setDailyReportResult(data);
    } catch (error) {
      console.error("Daily Farm Report error:", error);

      setDailyReportError(
        formatBackendError(
          error,
          "I couldn't load the Daily Farm Report. Please make sure the AYVAM AI backend is running."
        )
      );
    } finally {
      setIsDailyReportLoading(false);
    }
  };

  const resetDailyFarmReport = () => {
    setDailyReportResult(null);
    setDailyReportError("");
  };

  const renderDailyFarmReport = () => {
    const selectedFarm =
      farms.find((farm) => farm.id === dailyReportFarmId) ||
      (farms.length === 1 ? farms[0] : null);

    const report = dailyReportResult?.report || {};
    const weather = dailyReportResult?.weather || {};
    const currentWeather = weather?.current || {};
    const dailyWeather = weather?.daily || {};

    const alerts = Array.isArray(report.alerts)
      ? report.alerts
      : [];

    const todayActions = Array.isArray(report.todayActions)
      ? report.todayActions
      : [];

    const monitoringAdvice = Array.isArray(report.monitoringAdvice)
      ? report.monitoringAdvice
      : [];

    const getStatusIcon = (status: string) => {
      switch (String(status || "").toLowerCase()) {
        case "good":
        case "normal":
        case "healthy":
          return "✅";
        case "attention":
          return "⚠️";
        case "urgent":
        case "critical":
          return "🚨";
        default:
          return "📋";
      }
    };

    const formatNumber = (value: any, digits = 0) => {
      const number = Number(value);
      return Number.isFinite(number)
        ? number.toFixed(digits)
        : "—";
    };

    return (
      <section className="page-section">
        <div className="page-header">
          <div>
            <p className="section-kicker">
              AYVAM AI
            </p>
            <h1>🌾 Daily Farm Report</h1>
            <p>
              A farm-specific daily summary using your saved farm coordinates, live weather, crop information, and AYVAM's local farm rules.
            </p>
          </div>
        </div>

        <div className="form-card">
          <div className="form-group">
            <label htmlFor="daily-report-farm">
              Select Farm
            </label>
            <select
              id="daily-report-farm"
              value={dailyReportFarmId ?? ""}
              onChange={(event) => {
                const value = event.target.value;
                setDailyReportFarmId(
                  value ? Number(value) : null
                );
                setDailyReportResult(null);
                setDailyReportError("");
              }}
            >
              <option value="">
                {farms.length === 0
                  ? "No farms available"
                  : "Select a farm"}
              </option>
              {farms.map((farm) => (
                <option key={farm.id} value={farm.id}>
                  {farm.name} — {farm.crop || "Crop not set"}
                </option>
              ))}
            </select>
          </div>

          {selectedFarm && (
            <div className="farm-summary-card">
              <strong>{selectedFarm.name}</strong>
              <span>
                {selectedFarm.location || selectedFarm.village || "Farm location not set"}
              </span>
              <span>
                📍 {selectedFarm.latitude}, {selectedFarm.longitude}
              </span>
              <span>
                🌱 {selectedFarm.crop || "Crop not set"} · {selectedFarm.area || 0} acres
              </span>
            </div>
          )}

          <div className="button-row">
            <button
              className="primary-button"
              onClick={loadDailyFarmReport}
              disabled={isDailyReportLoading}
            >
              {isDailyReportLoading
                ? "Generating Report..."
                : "📋 Generate Daily Report"}
            </button>

            {dailyReportResult && (
              <button
                className="secondary-button"
                onClick={resetDailyFarmReport}
              >
                Clear Report
              </button>
            )}
          </div>

          {dailyReportError && (
            <div className="error-message">
              ⚠️ {dailyReportError}
            </div>
          )}
        </div>

        {!selectedFarm && !dailyReportResult && (
          <div className="empty-state-card">
            <div className="empty-state-icon">🌾</div>
            <h2>Add or select a farm</h2>
            <p>
              Add a farm with GPS coordinates in My Farms to generate a location-specific daily report.
            </p>
            <button
              className="primary-button"
              onClick={() => setActivePage("My Farms")}
            >
              Go to My Farms →
            </button>
          </div>
        )}

        {dailyReportResult && (
          <>
            <div className="stats-grid">
              <div className="stat-card">
                <span>Farm</span>
                <strong>{selectedFarm?.name || dailyReportResult.farm?.name || "—"}</strong>
              </div>
              <div className="stat-card">
                <span>Crop</span>
                <strong>{dailyReportResult.crop?.name || selectedFarm?.crop || "—"}</strong>
              </div>
              <div className="stat-card">
                <span>Temperature</span>
                <strong>
                  {formatNumber(currentWeather.temperature_2m, 1)}°C
                </strong>
              </div>
              <div className="stat-card">
                <span>Humidity</span>
                <strong>
                  {formatNumber(currentWeather.relative_humidity_2m)}%
                </strong>
              </div>
            </div>

            <div className="report-status-card">
              <div>
                <p className="section-kicker">
                  Overall Status
                </p>
                <h2>
                  {getStatusIcon(report.overallStatus)} {
                    report.overallStatus || "Information"
                  }
                </h2>
              </div>
              <span>
                Generated: {
                  dailyReportResult.generatedAt
                    ? new Date(dailyReportResult.generatedAt).toLocaleString()
                    : "—"
                }
              </span>
            </div>

            <div className="report-card">
              <h2>🌤️ Weather Summary</h2>
              <p>
                {report.weatherSummary || "Weather summary is not available."}
              </p>
              <div className="report-metrics">
                <div>
                  <span>Rain Probability</span>
                  <strong>
                    {formatNumber(
                      dailyWeather.precipitation_probability_max?.[0]
                    )}%
                  </strong>
                </div>
                <div>
                  <span>Expected Rain</span>
                  <strong>
                    {formatNumber(
                      dailyWeather.precipitation_sum?.[0],
                      1
                    )} mm
                  </strong>
                </div>
                <div>
                  <span>Wind</span>
                  <strong>
                    {formatNumber(
                      currentWeather.wind_speed_10m,
                      1
                    )} km/h
                  </strong>
                </div>
                <div>
                  <span>Weather Source</span>
                  <strong>
                    {weather.source || "Open-Meteo"}
                  </strong>
                </div>
              </div>
            </div>

            {alerts.length > 0 && (
              <div className="report-card">
                <h2>⚠️ Today's Alerts</h2>
                <div className="report-list">
                  {alerts.map((alert: any, index: number) => (
                    <div className="report-list-item" key={index}>
                      <strong>
                        {alert.title || alert.type || `Alert ${index + 1}`}
                      </strong>
                      <p>
                        {alert.message || alert.description || String(alert)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {todayActions.length > 0 && (
              <div className="report-card">
                <h2>🎯 Today's Actions</h2>
                <div className="report-list">
                  {todayActions.map((action: any, index: number) => (
                    <div className="report-list-item" key={index}>
                      <strong>
                        {action.title || `Action ${index + 1}`}
                      </strong>
                      <p>
                        {action.description || action.message || String(action)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="report-grid">
              <div className="report-card">
                <h2>💧 Irrigation Advice</h2>
                <p>
                  {report.irrigationAdvice || "No irrigation advice available."}
                </p>
              </div>

              <div className="report-card">
                <h2>🌿 Fertilizer Advice</h2>
                <p>
                  {report.fertilizerAdvice || "No fertilizer advice available."}
                </p>
              </div>

              <div className="report-card">
                <h2>🦠 Disease Risk</h2>
                <p>
                  {report.diseaseRiskAdvice || "No disease-risk advice available."}
                </p>
              </div>

              <div className="report-card">
                <h2>🌾 Crop Advice</h2>
                <p>
                  {report.cropAdvice || "No crop advice available."}
                </p>
              </div>
            </div>

            {monitoringAdvice.length > 0 && (
              <div className="report-card">
                <h2>🔎 Monitoring Checklist</h2>
                <ul className="report-bullet-list">
                  {monitoringAdvice.map((item: any, index: number) => (
                    <li key={index}>
                      {typeof item === "string"
                        ? item
                        : item?.message || item?.description || String(item)}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="report-card priority-card">
              <h2>🎯 Today's Priority</h2>
              <p>
                {report.todayPriority ||
                  "Review the report and confirm field conditions before taking action."}
              </p>
            </div>

            <div className="report-card">
              <h2>📝 Important Note</h2>
              <p>
                {report.importantNote ||
                  "Weather information is advisory and should be confirmed with local field conditions."}
              </p>
            </div>
          </>
        )}
      </section>
    );
  };

  const loadSmartAlerts = async () => {
    const selectedFarm =
      farms.find((farm) => farm.id === smartAlertsFarmId) ||
      (farms.length === 1 ? farms[0] : null);

    if (!selectedFarm) {
      setSmartAlertsError(
        "Please add a farm first so AYVAM AI can generate farm-specific alerts."
      );
      return;
    }

    if (
      selectedFarm.latitude === null ||
      selectedFarm.latitude === undefined ||
      selectedFarm.longitude === null ||
      selectedFarm.longitude === undefined
    ) {
      setSmartAlertsError(
        "Please add GPS coordinates to this farm before loading Smart Alerts."
      );
      return;
    }

    setIsSmartAlertsLoading(true);
    setSmartAlertsError("");

    try {
      const response = await apiFetch(
        buildApiUrl("/api/smart-alerts"),
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            farm: selectedFarm,
            language,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to load Smart Alerts."
        );
      }

      setSmartAlertsResult(data);
    } catch (error) {
      console.error("Smart Alerts error:", error);

      setSmartAlertsError(
        formatBackendError(
          error,
          "I couldn't load Smart Alerts. Please make sure the AYVAM AI backend is running."
        )
      );
    } finally {
      setIsSmartAlertsLoading(false);
    }
  };

  const resetSmartAlerts = () => {
    setSmartAlertsResult(null);
    setSmartAlertsError("");
  };


  const loadFarmIntelligence = async () => {
    const selectedFarm =
      farms.find((farm) => farm.id === farmIntelligenceFarmId) ||
      (farms.length === 1 ? farms[0] : null);

    if (!selectedFarm) {
      setFarmIntelligenceError(
        "Please add or select a farm first so AYVAM AI can analyze it."
      );
      return;
    }

    if (
      selectedFarm.latitude === null ||
      selectedFarm.latitude === undefined ||
      selectedFarm.longitude === null ||
      selectedFarm.longitude === undefined
    ) {
      setFarmIntelligenceError(
        "Please add GPS coordinates to this farm before loading Farm Intelligence."
      );
      return;
    }

    setIsFarmIntelligenceLoading(true);
    setFarmIntelligenceError("");

    try {
      const response = await apiFetch(
        buildApiUrl("/api/farm-intelligence"),
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            farm: selectedFarm,
            language,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to load Farm Intelligence."
        );
      }

      setFarmIntelligenceResult(data);
    } catch (error) {
      console.error("Farm Intelligence error:", error);
      setFarmIntelligenceError(
        formatBackendError(
          error,
          "I couldn't load Farm Intelligence. Please make sure the AYVAM AI backend is running."
        )
      );
    } finally {
      setIsFarmIntelligenceLoading(false);
    }
  };

  const resetFarmIntelligence = () => {
    setFarmIntelligenceResult(null);
    setFarmIntelligenceError("");
  };

  const renderFarmIntelligence = () => {
    const selectedFarm =
      farms.find((farm) => farm.id === farmIntelligenceFarmId) ||
      (farms.length === 1 ? farms[0] : null);

    const intelligence = farmIntelligenceResult?.intelligence || {};
    const weather = farmIntelligenceResult?.weather || {};
    const currentWeather = weather?.current || {};
    const alerts = Array.isArray(farmIntelligenceResult?.alerts)
      ? farmIntelligenceResult.alerts
      : Array.isArray(intelligence.alerts)
        ? intelligence.alerts
        : [];
    const generalAdvice = Array.isArray(intelligence.generalAdvice)
      ? intelligence.generalAdvice
      : [];

    const status = String(
      intelligence.overallStatus || "normal"
    ).toLowerCase();

    const statusIcon =
      status === "critical" || status === "urgent"
        ? "🚨"
        : status === "attention" || status === "warning"
          ? "⚠️"
          : status === "good" || status === "healthy"
            ? "✅"
            : "🟢";

    const statusLabel =
      status === "critical" || status === "urgent"
        ? "High Risk"
        : status === "attention" || status === "warning"
          ? "Attention"
          : status === "good" || status === "healthy"
            ? "Good"
            : "Normal";

    const temperature = Number(currentWeather.temperature_2m);
    const humidity = Number(currentWeather.relative_humidity_2m);
    const rain = Number(currentWeather.rain ?? currentWeather.precipitation);
    const wind = Number(currentWeather.wind_speed_10m);

    const formatValue = (value: number, suffix = "") =>
      Number.isFinite(value) ? `${value}${suffix}` : "—";

    return (
      <section className="page-section">
        <div className="page-header">
          <div>
            <p className="section-kicker">AYVAM AI</p>
            <h1>🧠 Farm Intelligence</h1>
            <p>
              A single farm-health view combining your saved farm information,
              live weather, crop intelligence and agricultural alerts.
            </p>
          </div>
        </div>

        <div className="form-card">
          <div className="form-group">
            <label htmlFor="farm-intelligence-farm">Select Farm</label>
            <select
              id="farm-intelligence-farm"
              value={farmIntelligenceFarmId ?? ""}
              onChange={(event) => {
                const value = event.target.value;
                setFarmIntelligenceFarmId(value ? Number(value) : null);
                setFarmIntelligenceResult(null);
                setFarmIntelligenceError("");
              }}
            >
              <option value="">
                {farms.length === 0 ? "No farms available" : "Select a farm"}
              </option>
              {farms.map((farm) => (
                <option key={farm.id} value={farm.id}>
                  {farm.name} — {farm.crop || "Crop not set"}
                </option>
              ))}
            </select>
          </div>

          {selectedFarm && (
            <div className="farm-summary-card">
              <strong>{selectedFarm.name}</strong>
              <span>
                {selectedFarm.location || selectedFarm.village || "Farm location not set"}
              </span>
              <span>
                📍 {selectedFarm.latitude}, {selectedFarm.longitude}
              </span>
              <span>
                🌱 {selectedFarm.crop || "Crop not set"} · {selectedFarm.area || 0} acres · 💧 {selectedFarm.irrigation || "Irrigation not set"}
              </span>
            </div>
          )}

          <div className="button-row">
            <button
              className="primary-button"
              onClick={loadFarmIntelligence}
              disabled={isFarmIntelligenceLoading || farms.length === 0}
            >
              {isFarmIntelligenceLoading
                ? "🧠 Analyzing Farm..."
                : "🧠 Analyze Farm"}
            </button>

            {farmIntelligenceResult && (
              <button
                className="secondary-button"
                onClick={resetFarmIntelligence}
              >
                Clear Analysis
              </button>
            )}
          </div>

          {farmIntelligenceError && (
            <div className="error-message">⚠️ {farmIntelligenceError}</div>
          )}
        </div>

        {!selectedFarm && !farmIntelligenceResult && (
          <div className="empty-state-card">
            <div className="empty-state-icon">🧠</div>
            <h2>Add or select a farm</h2>
            <p>
              Add a farm with GPS coordinates in My Farms to get a
              location-specific intelligence analysis.
            </p>
            <button
              className="primary-button"
              onClick={() => setActivePage("My Farms")}
            >
              Go to My Farms →
            </button>
          </div>
        )}

        {farmIntelligenceResult && (
          <>
            <div
              style={{
                padding: "26px",
                borderRadius: "20px",
                marginBottom: "22px",
                border: "1px solid rgba(34,197,94,0.18)",
                background:
                  "linear-gradient(135deg, rgba(34,197,94,0.13), rgba(59,130,246,0.07))",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: "20px",
                  alignItems: "center",
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <p
                    style={{
                      margin: "0 0 7px",
                      fontSize: "13px",
                      fontWeight: 700,
                      textTransform: "uppercase",
                      letterSpacing: "0.06em",
                      opacity: 0.65,
                    }}
                  >
                    Farm Health Status
                  </p>
                  <h2 style={{ margin: 0, fontSize: "32px" }}>
                    {statusIcon} {statusLabel}
                  </h2>
                  <p style={{ margin: "8px 0 0", opacity: 0.78 }}>
                    {selectedFarm?.name || "Selected Farm"} · {selectedFarm?.crop || "Crop not set"}
                  </p>
                </div>
                <div
                  style={{
                    padding: "12px 16px",
                    borderRadius: "14px",
                    background: "rgba(255,255,255,0.55)",
                    border: "1px solid rgba(34,197,94,0.16)",
                    fontWeight: 700,
                  }}
                >
                  {intelligence.noUrgentAction
                    ? "✅ No urgent action"
                    : "⚠️ Action recommended"}
                </div>
              </div>
            </div>

            <div className="stats-grid">
              <div className="stat-card">
                <div style={{ fontSize: "25px" }}>🌡️</div>
                <strong>{formatValue(temperature, "°C")}</strong>
                <span>Temperature</span>
              </div>
              <div className="stat-card">
                <div style={{ fontSize: "25px" }}>💧</div>
                <strong>{formatValue(humidity, "%")}</strong>
                <span>Humidity</span>
              </div>
              <div className="stat-card">
                <div style={{ fontSize: "25px" }}>🌧️</div>
                <strong>{formatValue(rain, " mm")}</strong>
                <span>Current Rain</span>
              </div>
              <div className="stat-card">
                <div style={{ fontSize: "25px" }}>💨</div>
                <strong>{formatValue(wind, " km/h")}</strong>
                <span>Wind</span>
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                gap: "18px",
                marginTop: "22px",
              }}
            >
              <div className="form-card">
                <p className="section-kicker">Daily Intelligence</p>
                <h3 style={{ marginTop: 0 }}>📋 Summary</h3>
                <p style={{ lineHeight: 1.7 }}>
                  {intelligence.dailySummary || "No daily summary was returned."}
                </p>
                <div
                  style={{
                    marginTop: "18px",
                    padding: "15px",
                    borderRadius: "14px",
                    background: "rgba(34,197,94,0.08)",
                  }}
                >
                  <strong>🎯 Today's Priority</strong>
                  <p style={{ marginBottom: 0, lineHeight: 1.6 }}>
                    {intelligence.todayPriority || "Review current farm conditions before taking action."}
                  </p>
                </div>
              </div>

              <div className="form-card">
                <p className="section-kicker">Weather & Crop</p>
                <h3 style={{ marginTop: 0 }}>🌾 General Advice</h3>
                {generalAdvice.length > 0 ? (
                  <ul style={{ lineHeight: 1.7, paddingLeft: "20px" }}>
                    {generalAdvice.map((item: any, index: number) => (
                      <li key={index}>{String(item)}</li>
                    ))}
                  </ul>
                ) : (
                  <p style={{ lineHeight: 1.7 }}>
                    No additional general advice was returned.
                  </p>
                )}
              </div>
            </div>

            <div className="form-card" style={{ marginTop: "18px" }}>
              <p className="section-kicker">Farm Risks</p>
              <h3 style={{ marginTop: 0 }}>🔔 Active Intelligence Alerts</h3>
              {alerts.length > 0 ? (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                    gap: "14px",
                  }}
                >
                  {alerts.map((alert: any, index: number) => (
                    <div
                      key={alert?.id || index}
                      style={{
                        padding: "17px",
                        borderRadius: "15px",
                        border: "1px solid rgba(34,197,94,0.15)",
                        background: "rgba(34,197,94,0.045)",
                      }}
                    >
                      <div style={{ fontSize: "12px", fontWeight: 700, opacity: 0.65 }}>
                        {String(alert?.severity || "info").toUpperCase()}
                      </div>
                      <h4 style={{ margin: "7px 0" }}>
                        {alert?.title || "Farm Alert"}
                      </h4>
                      <p style={{ margin: "0 0 8px", lineHeight: 1.55 }}>
                        {alert?.message || "Review this farm condition."}
                      </p>
                      {alert?.action && (
                        <strong style={{ fontSize: "14px" }}>
                          🎯 {alert.action}
                        </strong>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ marginBottom: 0 }}>
                  ✅ No active farm alerts were returned. Continue routine monitoring.
                </p>
              )}
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                gap: "18px",
                marginTop: "18px",
              }}
            >
              <div className="form-card">
                <p className="section-kicker">Next Decisions</p>
                <h3 style={{ marginTop: 0 }}>🎯 What to do today</h3>
                <p style={{ lineHeight: 1.7 }}>
                  {intelligence.todayPriority || "Inspect the farm and confirm field conditions."}
                </p>
              </div>

              <div className="form-card">
                <p className="section-kicker">Safety</p>
                <h3 style={{ marginTop: 0 }}>📝 Important Note</h3>
                <p style={{ lineHeight: 1.7 }}>
                  {intelligence.importantNote || "Weather and farm recommendations are advisory. Confirm important decisions with actual field conditions and local agricultural guidance."}
                </p>
              </div>
            </div>

            <p className="weather-source" style={{ marginTop: "18px" }}>
              Weather source: {weather?.source || "Open-Meteo"}. Farm Intelligence uses the selected farm's saved coordinates and crop information.
            </p>
          </>
        )}
      </section>
    );
  };

  const renderSmartAlerts = () => {
    const selectedFarm =
      farms.find((farm) => farm.id === smartAlertsFarmId) ||
      (farms.length === 1 ? farms[0] : null);

    const alerts = Array.isArray(smartAlertsResult?.alerts)
      ? smartAlertsResult.alerts
      : [];

    const report = smartAlertsResult?.report || {};
    const reportAdvice = Array.isArray(report.generalAdvice)
      ? report.generalAdvice
      : [];

    const getAlertIcon = (type: string) => {
      switch (type) {
        case "weather":
          return "🌧️";
        case "irrigation":
          return "💧";
        case "fertilizer":
          return "🧪";
        case "disease":
          return "🦠";
        case "pest":
          return "🐛";
        case "crop":
          return "🌱";
        case "temperature":
          return "🌡️";
        default:
          return "🔔";
      }
    };

    const getSeverityLabel = (severity: string) => {
      if (severity === "high") return "High";
      if (severity === "medium") return "Medium";
      return "Low";
    };

    const getSeverityStyle = (severity: string) => {
      if (severity === "high") {
        return {
          background: "#fff1f0",
          border: "1px solid #ffccc7",
          badge: "#cf1322",
        };
      }

      if (severity === "medium") {
        return {
          background: "#fffbe6",
          border: "1px solid #ffe58f",
          badge: "#ad6800",
        };
      }

      return {
        background: "#f6ffed",
        border: "1px solid #b7eb8f",
        badge: "#389e0d",
      };
    };

    return (
      <section
        className="smart-alerts-page"
        style={{
          maxWidth: "1100px",
          margin: "0 auto",
          paddingBottom: "40px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: "20px",
            flexWrap: "wrap",
            marginBottom: "24px",
          }}
        >
          <div>
            <p className="section-kicker">AYVAM AI</p>
            <h2 style={{ marginBottom: "8px" }}>
              🔔 {t.smartAlerts}
            </h2>
            <p style={{ margin: 0, opacity: 0.78 }}>
              Farm-specific weather, irrigation, fertilizer and crop alerts.
            </p>
          </div>

          <div
            style={{
              display: "flex",
              gap: "10px",
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            <select
              value={smartAlertsFarmId ?? ""}
              onChange={(event) => {
                const value = event.target.value;
                setSmartAlertsFarmId(
                  value ? Number(value) : null
                );
                setSmartAlertsResult(null);
                setSmartAlertsError("");
              }}
              style={{
                minWidth: "190px",
                padding: "11px 13px",
                borderRadius: "10px",
                border: "1px solid rgba(34, 197, 94, 0.25)",
                background: "var(--card-bg, #ffffff)",
                color: "inherit",
              }}
            >
              <option value="">Select Farm</option>
              {farms.map((farm) => (
                <option key={farm.id} value={farm.id}>
                  {farm.name}
                </option>
              ))}
            </select>

            <button
              className="primary-button"
              onClick={loadSmartAlerts}
              disabled={isSmartAlertsLoading || farms.length === 0}
            >
              {isSmartAlertsLoading
                ? "🤖 Checking..."
                : "🔄 Refresh Alerts"}
            </button>
          </div>
        </div>

        {farms.length === 0 ? (
          <div
            style={{
              padding: "32px",
              borderRadius: "18px",
              border: "1px dashed rgba(34, 197, 94, 0.35)",
              textAlign: "center",
              background: "rgba(34, 197, 94, 0.04)",
            }}
          >
            <div style={{ fontSize: "42px", marginBottom: "10px" }}>
              🏡
            </div>
            <h3>Add a farm first</h3>
            <p style={{ opacity: 0.75 }}>
              Add your farm and GPS coordinates to receive personalized
              Smart Alerts.
            </p>
            <button
              className="primary-button"
              onClick={() => setActivePage("My Farms")}
            >
              ➕ Add Farm
            </button>
          </div>
        ) : (
          <>
            {!smartAlertsResult && !smartAlertsError && (
              <div
                style={{
                  padding: "28px",
                  borderRadius: "18px",
                  border: "1px solid rgba(34, 197, 94, 0.16)",
                  background: "rgba(34, 197, 94, 0.045)",
                  marginBottom: "20px",
                }}
              >
                <h3 style={{ marginTop: 0 }}>
                  🌱 Get today's farm alerts
                </h3>
                <p style={{ opacity: 0.78 }}>
                  Select a farm and refresh to combine current weather,
                  crop information and farm context into actionable alerts.
                </p>

                {!selectedFarm?.latitude ||
                !selectedFarm?.longitude ? (
                  <p
                    style={{
                      marginBottom: 0,
                      fontWeight: 600,
                    }}
                  >
                    📍 This farm needs GPS coordinates before alerts can be
                    generated.
                  </p>
                ) : (
                  <p style={{ marginBottom: 0, opacity: 0.75 }}>
                    Selected farm: <strong>{selectedFarm.name}</strong>
                  </p>
                )}
              </div>
            )}

            {smartAlertsError && (
              <div
                style={{
                  padding: "16px 18px",
                  borderRadius: "14px",
                  background: "#fff1f0",
                  border: "1px solid #ffccc7",
                  color: "#a8071a",
                  marginBottom: "20px",
                }}
              >
                <strong>⚠️ Alert loading failed</strong>
                <div style={{ marginTop: "6px" }}>
                  {smartAlertsError}
                </div>
              </div>
            )}

            {smartAlertsResult && (
              <>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      "repeat(auto-fit, minmax(210px, 1fr))",
                    gap: "14px",
                    marginBottom: "22px",
                  }}
                >
                  <div className="stat-card">
                    <div style={{ fontSize: "25px" }}>🔔</div>
                    <strong>{alerts.length}</strong>
                    <span>Farm Alerts</span>
                  </div>

                  <div className="stat-card">
                    <div style={{ fontSize: "25px" }}>📋</div>
                    <strong>
                      {report.overallStatus || "ready"}
                    </strong>
                    <span>Today's Status</span>
                  </div>

                  <div className="stat-card">
                    <div style={{ fontSize: "25px" }}>🤖</div>
                    <strong>
                      {smartAlertsResult.aiEnhanced
                        ? "AI"
                        : "Rules"}
                    </strong>
                    <span>Alert Engine</span>
                  </div>
                </div>

                <div
                  style={{
                    padding: "22px",
                    borderRadius: "18px",
                    background:
                      "linear-gradient(135deg, rgba(34,197,94,0.12), rgba(59,130,246,0.08))",
                    border: "1px solid rgba(34,197,94,0.16)",
                    marginBottom: "22px",
                  }}
                >
                  <p
                    style={{
                      margin: "0 0 8px",
                      fontSize: "13px",
                      fontWeight: 700,
                      textTransform: "uppercase",
                      letterSpacing: "0.06em",
                      opacity: 0.65,
                    }}
                  >
                    📋 Today's Farm Priority
                  </p>

                  <h3 style={{ margin: "0 0 10px" }}>
                    {selectedFarm?.name || "Your Farm"}
                  </h3>

                  <p style={{ margin: 0, lineHeight: 1.65 }}>
                    {report.todayPriority ||
                      report.dailySummary ||
                      "No priority action was returned."}
                  </p>
                </div>

                <h3 style={{ marginBottom: "14px" }}>
                  🔔 Farm Alerts
                </h3>

                {alerts.length === 0 ? (
                  <div
                    style={{
                      padding: "26px",
                      borderRadius: "16px",
                      background: "#f6ffed",
                      border: "1px solid #b7eb8f",
                      marginBottom: "22px",
                    }}
                  >
                    <strong>✅ No active alerts</strong>
                    <p style={{ marginBottom: 0, opacity: 0.75 }}>
                      AYVAM AI did not identify an important action
                      requiring attention right now.
                    </p>
                  </div>
                ) : (
                  <div
                    style={{
                      display: "grid",
                      gap: "14px",
                      marginBottom: "24px",
                    }}
                  >
                    {alerts.map((alert: any, index: number) => {
                      const severityStyle = getSeverityStyle(
                        alert.severity
                      );

                      return (
                        <article
                          key={alert.id || `alert-${index}`}
                          style={{
                            padding: "20px",
                            borderRadius: "16px",
                            background: severityStyle.background,
                            border: severityStyle.border,
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              gap: "14px",
                              alignItems: "flex-start",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                gap: "12px",
                                alignItems: "flex-start",
                              }}
                            >
                              <span
                                style={{
                                  fontSize: "28px",
                                  lineHeight: 1,
                                }}
                              >
                                {getAlertIcon(alert.type)}
                              </span>

                              <div>
                                <h4
                                  style={{
                                    margin: "0 0 6px",
                                    fontSize: "17px",
                                  }}
                                >
                                  {alert.title || "Farm Alert"}
                                </h4>
                                <p
                                  style={{
                                    margin: 0,
                                    lineHeight: 1.55,
                                  }}
                                >
                                  {alert.message || ""}
                                </p>
                              </div>
                            </div>

                            <span
                              style={{
                                flexShrink: 0,
                                padding: "5px 9px",
                                borderRadius: "999px",
                                background: severityStyle.badge,
                                color: "#fff",
                                fontSize: "12px",
                                fontWeight: 700,
                              }}
                            >
                              {getSeverityLabel(alert.severity)}
                            </span>
                          </div>

                          {alert.action && (
                            <div
                              style={{
                                marginTop: "15px",
                                padding: "12px 14px",
                                borderRadius: "10px",
                                background: "rgba(255,255,255,0.7)",
                                fontSize: "14px",
                              }}
                            >
                              <strong>Recommended action:</strong>{" "}
                              {alert.action}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      "repeat(auto-fit, minmax(250px, 1fr))",
                    gap: "16px",
                    marginBottom: "22px",
                  }}
                >
                  <div className="feature-card">
                    <div className="feature-icon">🌦️</div>
                    <h3>Daily Summary</h3>
                    <p>
                      {report.dailySummary ||
                        "No daily summary was returned."}
                    </p>
                  </div>

                  <div className="feature-card">
                    <div className="feature-icon">💡</div>
                    <h3>General Advice</h3>
                    {reportAdvice.length > 0 ? (
                      <ul
                        style={{
                          margin: 0,
                          paddingLeft: "18px",
                          lineHeight: 1.65,
                        }}
                      >
                        {reportAdvice.map(
                          (item: string, index: number) => (
                            <li key={index}>{item}</li>
                          )
                        )}
                      </ul>
                    ) : (
                      <p>
                        Follow the crop-specific actions shown above.
                      </p>
                    )}
                  </div>

                  <div className="feature-card">
                    <div className="feature-icon">🛡️</div>
                    <h3>Important Note</h3>
                    <p>
                      {report.importantNote ||
                        "Weather-based alerts are guidance and should be checked against actual field conditions."}
                    </p>
                  </div>
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    gap: "10px",
                    flexWrap: "wrap",
                  }}
                >
                  <button
                    className="secondary-button"
                    onClick={resetSmartAlerts}
                  >
                    Clear Results
                  </button>

                  <button
                    className="primary-button"
                    onClick={loadSmartAlerts}
                    disabled={isSmartAlertsLoading}
                  >
                    {isSmartAlertsLoading
                      ? "🤖 Refreshing..."
                      : "🔄 Refresh Alerts"}
                  </button>
                </div>
              </>
            )}
          </>
        )}

        <p
          style={{
            marginTop: "24px",
            fontSize: "12px",
            opacity: 0.62,
            lineHeight: 1.5,
          }}
        >
          AYVAM AI alerts are decision-support guidance. Weather
          conditions can change, and important crop, fertilizer or
          disease decisions should be verified with field observations
          and qualified local agricultural guidance.
        </p>
      </section>
    );
  };

    // AYVAM AI farmer login
      // AYVAM AI farmer logout
  const handleLogout = async (switchUser = false) => {
    try {
      if (navigator.onLine) {
        const response = await apiFetch(buildApiUrl("/api/auth/logout"), {
          method: "POST",
          credentials: "include",
          headers: authSession?.token
            ? { Authorization: `Bearer ${authSession.token}` }
            : undefined,
        });
        if (!response.ok) throw new Error("Logout request failed");
        localStorage.removeItem("ayvam-pending-session-logout");
      } else {
        localStorage.setItem(
          "ayvam-pending-session-logout",
          authSession?.token || "cookie-only"
        );
      }

      clearSession();
      setShowAccountMenu(false);
      setAuthPassword("");
      setAuthUsername("");
      setAuthError("");
      setShowAuthModal(false);
      if (switchUser) {
        setAuthMode("login");
        setShowAuthModal(true);
      }
    } catch (error) {
      console.error("Logout error:", error);
      alert("Unable to logout. Please try again.");
    }
  };
  const backendState = getBackendConfigState();
  const backendUnavailable =
    backendState.isNative && !backendState.isReachableConfig;

  const continueAsGuest = () => {
    try {
      localStorage.setItem("ayvam-guest-mode", "true");
      localStorage.setItem("ayvam-onboarding-dismissed", "true");
    } catch {
      // Guest entry must never depend on storage availability.
    }
    setShowAuthModal(false);
    setShowOnboarding(false);
    setAuthError("");
  };

  const handleSendWhatsAppOtp = async () => {
    if (backendUnavailable) {
      setAuthError(
        backendState.userMessage ||
          "Backend server not reachable — continue in Guest Mode or configure live API URL."
      );
      return;
    }
    const normalizedPhone = normalizePhoneNumber(authPhone);
    if (!normalizedPhone) {
      setAuthError("Enter a valid mobile number, such as +91 9876543210.");
      return;
    }
    setAuthError("");
    setAuthPhoneNotice("");
    setAuthSubmitting(true);
    try {
      const response = await apiFetch(buildApiUrl("/api/auth/request-otp"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: normalizedPhone,
          channel: authPhoneOtpChannel,
          language,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        setAuthError(
          data.message ||
            (authPhoneOtpChannel === "sms"
              ? "Normal SMS OTP is not configured yet. Please choose WhatsApp OTP, Email OTP, or Guest mode."
              : "WhatsApp OTP is not configured yet. Please sign in with Email OTP or continue as Guest.")
        );
        return;
      }
      if (data.channel === "sms" || data.channel === "whatsapp") {
        setAuthPhoneOtpChannel(data.channel);
      }
      setAuthPhone(normalizedPhone);
      setAuthPhoneOtpSent(true);
      setAuthPhoneOtp("");
      const developmentCode = String(data.developmentCode || "");
      setAuthPhoneNotice(
        developmentCode
          ? `${data.message} Local development OTP: ${developmentCode}`
          : getPhoneOtpSentNotice(authPhoneOtpChannel, normalizedPhone)
      );
    } catch (error) {
      console.error("WhatsApp OTP request failed:", error);
      setAuthError(
        backendState.userMessage ||
          "Backend server not reachable — continue in Guest Mode or configure live API URL."
      );
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleVerifyWhatsAppOtp = async () => {
    if (backendUnavailable) {
      setAuthError(
        backendState.userMessage ||
          "Backend server not reachable — continue in Guest Mode or configure live API URL."
      );
      return;
    }
    const normalizedPhone = normalizePhoneNumber(authPhone);
    if (!normalizedPhone) {
      setAuthError("Enter a valid mobile number, such as +91 9876543210.");
      return;
    }
    if (!/^\d{6}$/.test(authPhoneOtp.trim())) {
      setAuthError(
        authPhoneOtpChannel === "sms"
          ? "Enter the 6-digit code sent via SMS."
          : "Enter the 6-digit code sent to your WhatsApp."
      );
      return;
    }
    setAuthError("");
    setAuthSubmitting(true);
    try {
      const verifyResponse = await apiFetch(
        buildApiUrl("/api/auth/phone-otp/verify"),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phone: normalizedPhone,
            code: authPhoneOtp.trim(),
            channel: authPhoneOtpChannel,
          }),
        }
      );
      const verifyData = await verifyResponse.json();
      if (
        !verifyResponse.ok ||
        !verifyData.success ||
        !verifyData.verificationToken
      ) {
        setAuthError(
          verifyData.message || "That verification code is incorrect."
        );
        return;
      }
      const loginResponse = await apiFetch(buildApiUrl("/api/auth/login"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: normalizedPhone,
          verificationToken: verifyData.verificationToken,
          channel: authPhoneOtpChannel,
        }),
      });
      const loginData = await loginResponse.json();
      if (!loginResponse.ok || !loginData.success) {
        setAuthError(
          loginData.message ||
            "No AYVAM account is linked to this mobile number. Create an account first."
        );
        return;
      }
      setSession(loginData.farmer, loginData.sessionToken);
      setShowOnboarding(false);
      localStorage.setItem("ayvam-onboarding-complete", "true");
      setShowAuthModal(false);
      setAuthPhoneOtp("");
      setAuthPhoneOtpSent(false);
      setAuthPhoneNotice("");
      setAuthError("");
    } catch (error) {
      console.error("WhatsApp OTP login failed:", error);
      setAuthError(
        backendState.userMessage ||
          "Backend server not reachable — continue in Guest Mode or configure live API URL."
      );
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogin = async () => {
    if (backendUnavailable) {
      setAuthError(
        backendState.userMessage ||
          "Backend server not reachable — continue in Guest Mode or configure live API URL."
      );
      return;
    }
    setAuthError("");

    if (!authUsername.trim() || !authPassword) {
      setAuthError("Please enter your username and password.");
      return;
    }

    setAuthSubmitting(true);

    try {
      const response = await apiFetch(
        buildApiUrl("/api/auth/login"),
        {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            username: authUsername.trim(),
            password: authPassword,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        setAuthError(
          data.message || "Login failed. Please check your credentials."
        );
        return;
      }

      setSession(data.farmer, data.sessionToken);
      setShowOnboarding(false);
      localStorage.setItem("ayvam-onboarding-complete", "true");
      setShowAuthModal(false);
      setAuthUsername("");
      setAuthPassword("");
      setAuthError("");

    } catch (error) {
      console.error("Login error:", error);

      setAuthError(
        backendState.userMessage ||
          "Backend server not reachable — continue in Guest Mode or configure live API URL. (Unable to connect to AYVAM AI server.)"
      );
    } finally {
      setAuthSubmitting(false);
    }
  };
  return (
    <div className="app">
      {mobileMenuOpen && (
        <button
          type="button"
          className="mobile-menu-backdrop"
          aria-label="Close menu"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside
        id="app-sidebar"
        className={mobileMenuOpen ? "sidebar sidebar-open" : "sidebar"}
      >
        <div className="brand">
          <div className="brand-logo">
            <img src="/ayvam-ai-logo.png" alt="AYVAM AI logo" />
          </div>

          <div className="brand-copy">
            <h1>AYVAM AI</h1>
            <span className="brand-subtitle">
              AI-POWERED SMART FARMING 🌱
            </span>
          </div>
        </div>

        <div className="sidebar-section-title">
          {t.mainMenu}
        </div>

        <nav className="menu">
          {menuItems.map((item) => (
            <button
              key={item.name}
              className={
                activePage === item.name
                  ? "menu-item active"
                  : "menu-item"
              }
              onClick={() => {
                if (item.name === "WhatsApp Alerts" && !authFarmer) {
                  localStorage.removeItem("ayvam-onboarding-dismissed");
                  setShowOnboarding(true);
                  return;
                }
                goToPage(item.name);
              }}
            >
              <span className="menu-icon">
                {item.icon}
              </span>

              <span>
                {item.label}
              </span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-ai-card">
            <div>🤖</div>

            <strong>
              AYVAM AI
            </strong>

            <span>
              {t.sidebarCompanion}
            </span>

            <button
              onClick={() =>
                setActivePage(
                  "AI Assistant"
                )
              }
            >
              {t.askAI} →
            </button>
          </div>

          <div className="sidebar-footer">
            <span>🌿</span>

            <span>
              {t.smartFarmingFuture}
            </span>
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <button
            type="button"
            className="mobile-menu-toggle"
            aria-label="Open navigation menu"
            aria-expanded={mobileMenuOpen}
            aria-controls="app-sidebar"
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            ☰ Menu
          </button>

          <div>
            <p className="topbar-small">
              {t.welcome}
            </p>

            <h2>
              {greetingText}
            </h2>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className="language-selector"
              title={t.language}
              aria-label={t.language}
              onClick={() => setShowLanguagePicker(true)}
            >
              🌐 {getLanguageLabel(language)}
            </button>

            <button
              className="theme-toggle-button"
              type="button"
              title={
                regionMode === "india"
                  ? "Region: India — tap for Global units"
                  : "Region: Global — tap for India units"
              }
              aria-label={
                regionMode === "india"
                  ? "Region India active. Switch to Global."
                  : "Region Global active. Switch to India."
              }
              aria-pressed={regionMode === "global"}
              onClick={toggleRegionMode}
            >
              {regionMode === "india" ? "🇮🇳 ₹ · Acres" : "🌍 $ · Hectares"}
            </button>

            <button
              className="theme-toggle-button"
              type="button"
              title={darkMode ? t.lightTheme : t.darkTheme}
              aria-label={darkMode ? t.lightTheme : t.darkTheme}
              onClick={() => setDarkMode((current) => !current)}
            >
              {darkMode ? "☀️" : "🌙"}
            </button>

            <div className="notification-button">
              🔔
              <span></span>
            </div>

          <div
  className="profile"
  role="button"
  tabIndex={0}
  onClick={() => {
    if (authFarmer) {
      setShowAccountMenu((prev) => !prev);
    } else {
      localStorage.removeItem("ayvam-onboarding-dismissed");
      setShowOnboarding(true);
    }
  }}
  onKeyDown={(e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();

      if (authFarmer) {
        setShowAccountMenu((prev) => !prev);
      } else {
        localStorage.removeItem("ayvam-onboarding-dismissed");
        setShowOnboarding(true);
      }
    }

    if (e.key === "Escape") {
      setShowAccountMenu(false);
    }
  }}
  style={{
    cursor: "pointer",
    position: "relative",
  }}
>
  <div className="profile-avatar">
    {authFarmer?.name
      ? authFarmer.name.trim().charAt(0).toUpperCase()
      : "M"}
  </div>

  <div>
    <strong>{authFarmer?.name || "Sign in"}</strong>

  {authFarmer && showAccountMenu && (
    <div
      onClick={(e) => e.stopPropagation()}
      style={{
        position: "absolute",
        top: "calc(100% + 12px)",
        right: 0,
        width: "220px",
        background: "#ffffff",
        border: "1px solid #e5ebe6",
        borderRadius: "14px",
        padding: "14px",
        boxShadow: "0 12px 35px rgba(0,0,0,0.12)",
        zIndex: 1000,
      }}
    >
      <div
        style={{
          paddingBottom: "12px",
          borderBottom: "1px solid #edf1ee",
          marginBottom: "10px",
        }}
      >
        <strong
          style={{
            display: "block",
            color: "#234b32",
            fontSize: "14px",
          }}
        >
          {authFarmer.name}
        </strong>

        <span
          style={{
            display: "block",
            marginTop: "4px",
            fontSize: "12px",
            color: "#7b887f",
          }}
        >
          @{authFarmer.username}
        </span>
      </div>

      <button
        type="button"
        onClick={() => void handleLogout()}
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          gap: "9px",
          padding: "10px",
          border: "none",
          borderRadius: "8px",
          background: "#fff5f5",
          color: "#c0392b",
          cursor: "pointer",
          fontSize: "14px",
          fontWeight: 600,
          textAlign: "left",
        }}
      >
        Logout
      </button>
    </div>
  )}

    <span>
      {authFarmer
        ? `@${authFarmer.username}`
        : "Access your AYVAM AI account"}
    </span>
  </div>
</div>
          </div>
        </header>

        <div className="content">
          {activePage ===
            "Dashboard" &&
            renderDashboard()}

          {activePage ===
            "AI Assistant" &&
            renderAIAssistant()}

          {activePage ===
            "My Farms" &&
            renderMyFarms()}

          {activePage === "Crop AI" &&
            renderCropAI()}

          {activePage ===
            "Disease Detection" &&
            renderDiseaseDetection()}

          {activePage === "Weather" &&
            renderWeatherPage()}

          {activePage ===
            "Fertilizer Guide" &&
            renderFertilizerGuide()}

          {activePage === "Crop Calendar" && (
            <CropCalendar
              key={authFarmer?.id || "guest"}
              farms={farms}
              language={language}
              onSowingDateChange={(farmId, cropFromCalendar, sowingDate) =>
                setFarms((currentFarms) =>
                  currentFarms.map((farm) =>
                    farm.id === farmId
                      ? {
                          ...farm,
                          crop: cropFromCalendar,
                          plantingDate: sowingDate,
                        }
                      : farm
                  )
                )
              }
            />
          )}

          {activePage === "Pests & Diseases Library" && (
            <CropLibrary
              key={authFarmer?.id || "guest"}
              language={language}
            />
          )}

          {activePage === "Kisan Chaupal" && (
            <CommunityForum
              key={authFarmer?.id || "guest"}
              language={language}
              profile={authFarmer}
              farms={farms}
            />
          )}

          {activePage === "Mandi Prices" && (
            <MandiPrices
              key={authFarmer?.id || "guest"}
              language={language}
              profile={authFarmer}
              farms={farms}
            />
          )}

          {activePage === "Spray & Irrigation" && (
            <SprayAdvisor
              key={authFarmer?.id || "guest"}
              language={language}
              profile={authFarmer}
              farms={farms}
            />
          )}

          {activePage === "Profit Calculator" && (
            <ProfitCalculator
              key={authFarmer?.id || "guest"}
              language={language}
              farms={farms}
            />
          )}

          {activePage === "Government Schemes" && (
            <SchemesDirectory
              key={authFarmer?.id || "guest"}
              farmerId={authFarmer?.id || null}
              farmerLocation={authFarmer?.farmLocation || {}}
              farms={farms}
              darkMode={darkMode}
              onAskAI={(question) => {
                setChatMessage(question);
                setActivePage("AI Assistant");
              }}
              onSignIn={() => {
                localStorage.removeItem("ayvam-onboarding-dismissed");
                setShowOnboarding(true);
              }}
            />
          )}

          {activePage === "Agri Store" && (
            <FertilizerStore
              key={authFarmer?.id || "guest"}
              farmerId={authFarmer?.id || null}
              farmerLocation={authFarmer?.farmLocation || {}}
              farms={farms}
              recommendation={storeRecommendation}
              initialView={agriStoreInitialView}
              language={language}
              onClearRecommendation={() => setStoreRecommendation(null)}
              onSignIn={() => {
                localStorage.removeItem("ayvam-onboarding-dismissed");
                setShowOnboarding(true);
              }}
            />
          )}

          {activePage ===
            "Smart Alerts" &&
            renderSmartAlerts()}

          {activePage ===
            "Daily Farm Report" &&
            renderDailyFarmReport()}

          {activePage ===
            "Farm Intelligence" &&
            renderFarmIntelligence()}

          {activePage === "WhatsApp Alerts" && authFarmer && (
            <WhatsAppAlertsModal
              farmerId={authFarmer.id}
              darkMode={darkMode}
              farms={farms}
              language={language}
              onClose={() => setActivePage("Dashboard")}
            />
          )}
        </div>
      </main>

      <nav className="mobile-bottom-nav" aria-label="Mobile">
        {[
          { name: "Dashboard", label: t.dashboard, icon: "🏠" },
          { name: "Crop AI", label: t.cropAI, icon: "🌱" },
          { name: "Disease Detection", label: t.disease, icon: "📷" },
          { name: "Agri Store", label: "Agri Store", icon: "🛒" },
          { name: "AI Assistant", label: t.aiAssistant, icon: "🤖" },
        ].map((item) => (
          <button
            key={item.name}
            type="button"
            className={activePage === item.name ? "mobile-bottom-item active" : "mobile-bottom-item"}
            aria-current={activePage === item.name ? "page" : undefined}
            onClick={() => goToPage(item.name)}
          >
            <span aria-hidden="true">{item.icon}</span>
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      {showFarmModal && (
        <div
          className="modal-overlay"
          onClick={closeFarmModal}
        >
          <div
            className="farm-modal"
            onClick={(event) =>
              event.stopPropagation()
            }
          >
            <div className="modal-header">
              <div>
                <p className="section-kicker">
                  AYVAM AI
                </p>

                <h2>
                  {editingFarmId !==
                  null
                    ? t.editFarm
                    : t.addNewFarm}
                </h2>

                <p>
                  {editingFarmId !==
                  null
                    ? t.updateFarm
                    : t.createFarm}
                </p>
              </div>

              <button
                className="modal-close"
                onClick={
                  closeFarmModal
                }
              >
                ×
              </button>
            </div>

            <form
              className="farm-form"
              onSubmit={
                handleFarmSubmit
              }
            >
              <div className="form-group">
                <label>
                  {t.farmName}
                </label>

                <input
                  type="text"
                  value={
                    farmForm.name
                  }
                  onChange={(event) =>
                    setFarmForm({
                      ...farmForm,
                      name:
                        event.target
                          .value,
                    })
                  }
                  placeholder={
                    t.farmNamePlaceholder
                  }
                  required
                />

                <small>
                  {t.farmNameHelp}
                </small>
              </div>

              <div className="form-group">
                <label>
                  {t.village}
                </label>

                <input
                  type="text"
                  value={
                    farmForm.village
                  }
                  onChange={(event) =>
                    setFarmForm({
                      ...farmForm,
                      village:
                        event.target
                          .value,
                    })
                  }
                  placeholder={
                    t.locationPlaceholder
                  }
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>{t.mandal}</label>
                  <input
                    type="text"
                    value={farmForm.mandal}
                    onChange={(event) =>
                      setFarmForm({
                        ...farmForm,
                        mandal: event.target.value,
                      })
                    }
                    placeholder={t.mandalPlaceholder}
                  />
                </div>

                <div className="form-group">
                  <label>{t.district}</label>
                  <input
                    type="text"
                    value={farmForm.district}
                    onChange={(event) =>
                      setFarmForm({
                        ...farmForm,
                        district: event.target.value,
                      })
                    }
                    placeholder={t.district}
                  />
                </div>
              </div>

              <div className="form-group">
                <label>{t.state}</label>
                <input
                  type="text"
                  value={farmForm.state}
                  onChange={(event) =>
                    setFarmForm({
                      ...farmForm,
                      state: event.target.value,
                    })
                  }
                  placeholder={t.state}
                />
              </div>

              <button
                type="button"
                className="primary-button"
                onClick={useCurrentLocation}
                disabled={isDetectingLocation}
                style={{ marginBottom: "16px" }}
              >
                📍 {isDetectingLocation ? t.detectingLocation : t.useCurrentLocation}
              </button>

              <div className="form-row">
                <div className="form-group">
                  <label>{t.latitude}</label>
                  <input
                    type="number"
                    min="-90"
                    max="90"
                    step="0.000001"
                    value={farmForm.latitude ?? ""}
                    onChange={(event) =>
                      setFarmForm({
                        ...farmForm,
                        latitude:
                          event.target.value === ""
                            ? null
                            : Number(event.target.value),
                      })
                    }
                    placeholder={t.latitudePlaceholder}
                  />
                </div>

                <div className="form-group">
                  <label>{t.longitude}</label>
                  <input
                    type="number"
                    min="-180"
                    max="180"
                    step="0.000001"
                    value={farmForm.longitude ?? ""}
                    onChange={(event) =>
                      setFarmForm({
                        ...farmForm,
                        longitude:
                          event.target.value === ""
                            ? null
                            : Number(event.target.value),
                      })
                    }
                    placeholder={t.longitudePlaceholder}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>
                    {t.farmArea}
                  </label>

                  <div className="input-with-unit">
                    <input
                      type="number"
                      min="0.1"
                      step="0.1"
                      value={
                        farmForm.area
                      }
                      onChange={(
                        event
                      ) =>
                        setFarmForm({
                          ...farmForm,
                          area: Number(
                            event
                              .target
                              .value
                          ),
                        })
                      }
                      required
                    />

                    <span>
                      {t.acres}
                    </span>
                  </div>
                </div>

                <div className="form-group">
                  <label>
                    {t.crop}
                  </label>

                  <select
                    value={
                      farmForm.crop
                    }
                    onChange={(
                      event
                    ) =>
                      setFarmForm({
                        ...farmForm,
                        crop:
                          event.target
                            .value,
                      })
                    }
                  >
                    <option value="">
                      {t.selectCrop}
                    </option>

                    <option value="Rice">
                      {t.rice}
                    </option>

                    <option value="Cotton">
                      {t.cotton}
                    </option>

                    <option value="Maize">
                      {t.maize}
                    </option>

                    <option value="Chilli">
                      {t.chilli}
                    </option>

                    <option value="Groundnut">
                      {t.groundnut}
                    </option>

                    <option value="Soybean">
                      {t.soybean}
                    </option>

                    <option value="Turmeric">
                      {t.turmeric}
                    </option>

                    <option value="Other">
                      {t.other}
                    </option>
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>
                    {t.irrigation}
                  </label>

                  <select
                    value={
                      farmForm.irrigation
                    }
                    onChange={(
                      event
                    ) =>
                      setFarmForm({
                        ...farmForm,
                        irrigation:
                          event.target
                            .value,
                      })
                    }
                  >
                    <option value="">
                      {t.selectIrrigation}
                    </option>

                    <option value="Drip">
                      {t.drip}
                    </option>

                    <option value="Sprinkler">
                      {t.sprinkler}
                    </option>

                    <option value="Borewell">
                      {t.borewell}
                    </option>

                    <option value="Canal">
                      {t.canal}
                    </option>

                    <option value="Rainfed">
                      {t.rainfed}
                    </option>

                    <option value="Other">
                      {t.other}
                    </option>
                  </select>
                </div>

                <div className="form-group">
                  <label>{t.soilType}</label>

                  <select
                    value={farmForm.soilType || "Unknown / Not Tested"}
                    onChange={(event) =>
                      setFarmForm({
                        ...farmForm,
                        soilType: event.target.value,
                      })
                    }
                  >
                    <option value="Unknown / Not Tested">
                      Unknown / Not Tested
                    </option>
                    <option value="Alluvial">Alluvial</option>
                    <option value="Black Soil">Black Soil</option>
                    <option value="Red Soil">Red Soil</option>
                    <option value="Loamy Soil">Loamy Soil</option>
                    <option value="Sandy Soil">Sandy Soil</option>
                    <option value="Clay Soil">Clay Soil</option>
                    <option value="Sandy Loam">Sandy Loam</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>
                    {t.plantingDate}
                  </label>

                  <input
                    type="date"
                    value={
                      farmForm.plantingDate
                    }
                    onChange={(
                      event
                    ) =>
                      setFarmForm({
                        ...farmForm,
                        plantingDate:
                          event.target
                            .value,
                      })
                    }
                  />
                </div>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={
                    closeFarmModal
                  }
                >
                  {t.cancel}
                </button>

                <button
                  type="submit"
                  className="primary-button"
                >
                  {editingFarmId !==
                  null
                    ? t.saveChanges
                    : t.saveFarm}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
            {/* AYVAM AI Authentication Modal */}
      {showAuthModal && backendUnavailable && (
        <div
          role="alert"
          style={{
            position: "fixed",
            top: "12px",
            left: "12px",
            right: "12px",
            zIndex: 3000,
            background: "#fffbeb",
            border: "1px solid #f59e0b",
            color: "#92400e",
            borderRadius: "12px",
            padding: "12px 16px",
            fontSize: "13px",
            lineHeight: 1.5,
            boxShadow: "0 12px 35px rgba(0,0,0,0.18)",
          }}
        >
          <strong>
            Backend server not reachable — continue in Guest Mode or
            configure live API URL.
          </strong>{" "}
          {backendState.configError}
          <button
            type="button"
            onClick={continueAsGuest}
            style={{
              display: "block",
              width: "100%",
              marginTop: "10px",
              background: "#047857",
              color: "#fff",
              border: "none",
              borderRadius: "10px",
              padding: "10px 14px",
              fontSize: "14px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Continue as Guest
          </button>
        </div>
      )}
      {showAuthModal && !authLoading && (
        <div
          className="modal-overlay"
          onClick={() => setShowAuthModal(false)}
        >
          <div
            className="farm-modal"
            style={{ maxWidth: "450px" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h2>
                  {authMode === "login"
                    ? "Welcome Back"
                    : "Create Your Account"}
                </h2>

                <p>
                  AYVAM AI · Smart Farming Assistant
                </p>
              </div>

              <button
                type="button"
                className="modal-close"
                onClick={() => {
                  setShowAuthModal(false);
                  setAuthError("");
                }}
              >
                ×
              </button>
            </div>

            <form
              className="farm-form"
              onSubmit={(e) => {
                e.preventDefault();

                if (authMode === "login") {
                  handleLogin();
                }
              }}
            >
              {authMode === "login" && authTab === "mobile" ? (
                <>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginBottom: "16px" }} role="group" aria-label="Sign-in method">
                    <button type="button" onClick={() => { setAuthTab("password"); setAuthError(""); setAuthPhoneNotice(""); }} style={{ borderRadius: "10px", padding: "10px 12px", fontSize: "14px", fontWeight: 600, border: "1px solid #d1d5db", background: "#fff", color: "#374151", cursor: "pointer" }}>
                      Username & Password
                    </button>
                    <button type="button" aria-pressed={authTab === "mobile"} onClick={() => { setAuthTab("mobile"); setAuthError(""); }} style={{ borderRadius: "10px", padding: "10px 12px", fontSize: "14px", fontWeight: 600, border: "1px solid #059669", background: "#ecfdf5", color: "#065f46", cursor: "pointer" }}>
                      💬 {getWhatsAppOtpStrings(language).tabLabel}
                    </button>
                  </div>
                  <p style={{ display: "inline-flex", alignItems: "center", gap: "6px", borderRadius: "999px", background: "#ecfdf5", color: "#065f46", padding: "4px 10px", fontSize: "12px", fontWeight: 600, marginBottom: "10px" }}>
                    <span aria-hidden="true">💬</span>
                    {getPhoneOtpStrings(language, authPhoneOtpChannel).badge}
                  </p>
                  <h3 style={{ margin: "0 0 6px", fontSize: "16px" }}>{getPhoneOtpStrings(language, authPhoneOtpChannel).title}</h3>
                  <p style={{ fontSize: "13px", color: "#4b5563", margin: "0 0 14px", lineHeight: 1.5 }}>{getPhoneOtpStrings(language, authPhoneOtpChannel).hint}</p>
                  <div
                    style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4px", borderRadius: "999px", border: "1px solid #d1d5db", background: "#f3f4f6", padding: "4px", marginBottom: "14px" }}
                    role="group"
                    aria-label="OTP delivery channel"
                  >
                    {([
                      ["whatsapp", "WhatsApp OTP"],
                      ["sms", "Normal SMS OTP"],
                    ] as const).map(([channel, label]) => (
                      <button
                        key={channel}
                        type="button"
                        aria-pressed={authPhoneOtpChannel === channel}
                        disabled={authPhoneOtpSent || authSubmitting}
                        onClick={() => {
                          setAuthPhoneOtpChannel(channel);
                          setAuthError("");
                          setAuthPhoneNotice("");
                        }}
                        style={{
                          borderRadius: "999px",
                          padding: "8px 10px",
                          fontSize: "12px",
                          fontWeight: 600,
                          border: "none",
                          cursor: authPhoneOtpSent ? "not-allowed" : "pointer",
                          background: authPhoneOtpChannel === channel ? "#047857" : "transparent",
                          color: authPhoneOtpChannel === channel ? "#fff" : "#374151",
                          opacity: authPhoneOtpSent ? 0.5 : 1,
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="form-group">
                    <label>{getWhatsAppOtpStrings(language).tabLabel}</label>
                    <input type="tel" inputMode="tel" autoComplete="tel" placeholder="+91 9876543210" value={authPhone} disabled={authPhoneOtpSent} onChange={(e) => setAuthPhone(e.target.value)} />
                  </div>
                  {!authPhoneOtpSent ? (
                    <button type="button" className="primary-button" disabled={authSubmitting} onClick={() => void handleSendWhatsAppOtp()} style={{ width: "100%" }}>
                      {authSubmitting ? getPhoneOtpStrings(language, authPhoneOtpChannel).sending : getPhoneOtpStrings(language, authPhoneOtpChannel).sendButton}
                    </button>
                  ) : (
                    <AuthPhoneOtpStep
                      otp={authPhoneOtp}
                      setOtp={setAuthPhoneOtp}
                      notice={authPhoneNotice}
                      submitting={authSubmitting}
                      channel={authPhoneOtpChannel}
                      strings={getPhoneOtpStrings(language, authPhoneOtpChannel)}
                      onResend={() => void handleSendWhatsAppOtp()}
                      onVerify={() => void handleVerifyWhatsAppOtp()}
                      onChangeNumber={() => { setAuthPhoneOtpSent(false); setAuthPhoneOtp(""); setAuthPhoneNotice(""); setAuthError(""); }}
                    />
                  )}
                  {authError && (
                    <div style={{ color: "#dc2626", background: "#fef2f2", padding: "12px", borderRadius: "8px", marginBottom: "16px", fontSize: "13px" }}>{authError}</div>
                  )}
                  <p style={{ textAlign: "center", marginTop: "18px", fontSize: "13px" }}>
                    New to AYVAM AI?{" "}
                    <button type="button" onClick={() => { setShowAuthModal(false); localStorage.removeItem("ayvam-onboarding-dismissed"); setShowOnboarding(true); setAuthError(""); }} style={{ border: "none", background: "none", color: "#27834a", fontWeight: 600, cursor: "pointer" }}>
                      Create account
                    </button>
                  </p>
                </>
              ) : authMode === "login" ? (
                <>
                  <AuthMethodTabs authTab={authTab} setAuthTab={setAuthTab} setAuthError={setAuthError} setAuthPhoneNotice={setAuthPhoneNotice} tabLabel={getWhatsAppOtpStrings(language).tabLabel} />
                  <div className="form-group">
                    <label>Username</label>

                    <input
                      type="text"
                      placeholder="Enter your username"
                      value={authUsername}
                      onChange={(e) =>
                        setAuthUsername(e.target.value)
                      }
                      autoComplete="username"
                      required
                    />
                  </div>

                 <div style={{ position: "relative" }}>
  <input
    type={showPassword ? "text" : "password"}
    placeholder="Enter your password"
    value={authPassword}
    onChange={(e) =>
      setAuthPassword(e.target.value)
    }
    autoComplete="current-password"
    required
    style={{
      paddingRight: "48px",
      width: "100%",
    }}
  />

  <button
    type="button"
    onClick={() => setShowPassword((prev) => !prev)}
    aria-label={showPassword ? "Hide password" : "Show password"}
    title={showPassword ? "Hide password" : "Show password"}
    style={{
      position: "absolute",
      right: "12px",
      top: "50%",
      transform: "translateY(-50%)",
      border: "none",
      background: "transparent",
      cursor: "pointer",
      fontSize: "18px",
      padding: "4px",
    }}
  >
    {showPassword ? "🙈" : "👁️"}
  </button>
</div>

                  {authError && (
                    <div
                      style={{
                        color: "#dc2626",
                        background: "#fef2f2",
                        padding: "12px",
                        borderRadius: "8px",
                        marginBottom: "16px",
                        fontSize: "13px",
                      }}
                    >
                      {authError}
                    </div>
                  )}
                  <div className="modal-actions">
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => {
                        setShowAuthModal(false);
                        setAuthError("");
                      }}
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      className="primary-button"
                      disabled={authSubmitting}
                    >
                      {authSubmitting
                        ? "Signing in..."
                        : "Sign In"}
                    </button>
                  </div>

                  <p
                    style={{
                      textAlign: "center",
                      marginTop: "18px",
                      fontSize: "13px",
                    }}
                  >
                    New to AYVAM AI?{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setShowAuthModal(false);
                        localStorage.removeItem("ayvam-onboarding-dismissed");
                        setShowOnboarding(true);
                        setAuthError("");
                      }}
                      style={{
                        border: "none",
                        background: "none",
                        color: "#27834a",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      Create account
                    </button>
                  </p>

                </>
              ) : (
                <>
                  <div
                    style={{
                      background: "#f0f7f2",
                      padding: "16px",
                      borderRadius: "12px",
                      color: "#315c40",
                      fontSize: "14px",
                      lineHeight: 1.6,
                    }}
                  >
                    <strong>Create your account with WhatsApp OTP</strong>

                    <p style={{ marginBottom: "12px" }}>
                      Enter your mobile number and we will send a
                      6-digit OTP to your WhatsApp. Verify it, then
                      choose a username and password to finish
                      setting up your farmer profile.
                    </p>

                    <button
                      type="button"
                      className="primary-button"
                      onClick={() => {
                        setShowAuthModal(false);
                        localStorage.removeItem("ayvam-onboarding-dismissed");
                        setShowOnboarding(true);
                        setAuthError("");
                      }}
                      style={{ width: "100%" }}
                    >
                      💬 {getWhatsAppOtpStrings(language).sendButton}
                    </button>
                  </div>

                  <div className="modal-actions">
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => setShowAuthModal(false)}


                    >
                      Close
                    </button>

                    <button
                      type="button"
                      className="primary-button"
                      onClick={() => {
                        setAuthMode("login");
                        setAuthError("");
                      }}
                    >
                      Back to Login
                    </button>
                  </div>
                </>
              )}
            </form>
          </div>
        </div>
      )}
      <GuidedLeafCameraModal
        open={isDiseaseCameraOpen}
        darkMode={darkMode}
        language={language}
        onClose={() => setIsDiseaseCameraOpen(false)}
        onCapture={selectDiseaseImageFile}
        onFallbackUpload={() => diseaseFileInputRef.current?.click()}
      />
      <LanguageSelectorModal
        open={showLanguagePicker}
        value={language}
        darkMode={darkMode}
        onClose={() => setShowLanguagePicker(false)}
        onSelect={(nextLanguage) => setLanguage(nextLanguage as Language)}
      />
      <VoiceDiagnosisModal
        key={language}
        open={isVoiceDiagnosisOpen}
        darkMode={darkMode}
        language={getLanguageInfo(language).locale as "en-IN"}
        onClose={() => setIsVoiceDiagnosisOpen(false)}
        onUseSymptoms={applyVoiceSymptoms}
      />
      {showOnboarding && !authLoading && !authFarmer && (
        <OnboardingWizard
          languages={languageOptions}
          initialLanguage={language}
          darkMode={darkMode}
          onLanguageChange={(nextLanguage) =>
            setLanguage(nextLanguage as Language)
          }
          onComplete={(
            farmer,
            profile: OnboardingProfile,
            sessionToken
          ) => {
            setSession(farmer, sessionToken);
            setShowOnboarding(false);
            setShowAuthModal(false);
            setLanguage(profile.language as Language);
            localStorage.setItem(
              "ayvam-onboarding-profile",
              JSON.stringify(profile)
            );
            localStorage.removeItem("ayvam-onboarding-dismissed");
          }}
          onExistingLogin={() => {
            setShowOnboarding(false);
            setAuthMode("login");
            setAuthError("");
            setShowAuthModal(true);
          }}
          onContinueAsGuest={continueAsGuest}
          onDismiss={() => {
            localStorage.setItem("ayvam-onboarding-dismissed", "true");
            setShowOnboarding(false);
          }}
        />
      )}
    </div>
  );
}

export default App;