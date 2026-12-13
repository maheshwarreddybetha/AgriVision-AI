import type { CropKey, StageId } from "./cropCalendar";
import {
  EN_STAGE_TITLES,
  EN_TASK_TITLES,
  EN_TASK_DESCS,
} from "./cropCalendarTextsEn";
import {
  TE_STAGE_TITLES,
  TE_TASK_TITLES,
  TE_TASK_DESCS,
} from "./cropCalendarTextsTe";
import {
  HI_STAGE_TITLES,
  HI_TASK_TITLES,
  HI_TASK_DESCS,
} from "./cropCalendarTextsHi";
import {
  TA_STAGE_TITLES,
  TA_TASK_TITLES,
  TA_TASK_DESCS,
} from "./cropCalendarTextsTa";
import {
  normalizeCalendarLanguage,
  type CalendarLanguage,
} from "./cropCalendarUiText";

export { normalizeCalendarLanguage };
export type { CalendarLanguage };

export const CROP_NAMES: Record<CalendarLanguage, Record<CropKey, string>> = {
  en: {
    rice: "Rice", cotton: "Cotton", chilli: "Chilli", maize: "Maize",
    groundnut: "Groundnut", tomato: "Tomato", wheat: "Wheat", sugarcane: "Sugarcane",
    tur: "Tur (Red Gram)", soybean: "Soybean", potato: "Potato", banana: "Banana",
  },
  te: {
    rice: "వరి", cotton: "పత్తి", chilli: "మిర్చి", maize: "మొక్కజొన్న",
    groundnut: "వేరుశెనగ", tomato: "టమోటా", wheat: "గోధుమ", sugarcane: "చెరకు",
    tur: "కందులు", soybean: "సోయాబీన్", potato: "బంగాళాదుంప", banana: "అరటి",
  },
  hi: {
    rice: "चावल", cotton: "कपास", chilli: "मिर्च", maize: "मक्का",
    groundnut: "मूंगफली", tomato: "टमाटर", wheat: "गेहूँ", sugarcane: "गन्ना",
    tur: "अरहर (तुअर)", soybean: "सोयाबीन", potato: "आलू", banana: "केला",
  },
  ta: {
    rice: "நெல்", cotton: "பருத்தி", chilli: "மிளகாய்", maize: "மக்காச்சோளம்",
    groundnut: "நிலக்கடலை", tomato: "தக்காளி", wheat: "கோதுமை", sugarcane: "கரும்பு",
    tur: "துவரை", soybean: "சோயாபீன்", potato: "உருளைக்கிழங்கு", banana: "வாழை",
  },
};

export const STAGE_TITLES: Record<CalendarLanguage, Record<StageId, string>> = {
  en: EN_STAGE_TITLES,
  te: TE_STAGE_TITLES,
  hi: HI_STAGE_TITLES,
  ta: TA_STAGE_TITLES,
};

export const TASK_TITLES: Record<CalendarLanguage, Record<string, string>> = {
  en: EN_TASK_TITLES,
  te: TE_TASK_TITLES,
  hi: HI_TASK_TITLES,
  ta: TA_TASK_TITLES,
};

export const TASK_DESCS: Record<CalendarLanguage, Record<string, string>> = {
  en: EN_TASK_DESCS,
  te: TE_TASK_DESCS,
  hi: HI_TASK_DESCS,
  ta: TA_TASK_DESCS,
};

export function getCropName(
  language: string | undefined,
  crop: CropKey
): string {
  const lang = normalizeCalendarLanguage(language);
  return CROP_NAMES[lang][crop] || CROP_NAMES.en[crop];
}

export function getStageTitle(
  language: string | undefined,
  stageId: StageId
): string {
  const lang = normalizeCalendarLanguage(language);
  return STAGE_TITLES[lang][stageId] || STAGE_TITLES.en[stageId];
}

export function getTaskTitle(language: string | undefined, taskId: string): string {
  const lang = normalizeCalendarLanguage(language);
  return TASK_TITLES[lang][taskId] || TASK_TITLES.en[taskId] || taskId;
}

export function getTaskDescription(
  language: string | undefined,
  taskId: string
): string {
  const lang = normalizeCalendarLanguage(language);
  return TASK_DESCS[lang][taskId] || TASK_DESCS.en[taskId] || "";
}
