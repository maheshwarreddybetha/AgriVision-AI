import {
  LIBRARY_ENTRIES,
  type LibraryCropKey,
  type LocalizedEntry,
  type LocalizedLibraryEntry,
} from "./cropLibrary.ts";
import { EN_LIBRARY_ENTRIES } from "./cropLibraryTextsEn.ts";
import { TE_LIBRARY_ENTRIES } from "./cropLibraryTextsTe.ts";
import { HI_LIBRARY_ENTRIES } from "./cropLibraryTextsHi.ts";
import { TA_LIBRARY_ENTRIES } from "./cropLibraryTextsTa.ts";
import {
  normalizeLibraryLanguage,
  type LibraryLanguage,
} from "./cropLibraryUiText.ts";

export { normalizeLibraryLanguage };
export type { LibraryLanguage };

export const LIBRARY_TEXTS: Record<
  LibraryLanguage,
  Record<string, LocalizedEntry>
> = {
  en: EN_LIBRARY_ENTRIES,
  te: TE_LIBRARY_ENTRIES,
  hi: HI_LIBRARY_ENTRIES,
  ta: TA_LIBRARY_ENTRIES,
};

export const LIBRARY_CROP_NAMES: Record<
  LibraryLanguage,
  Record<LibraryCropKey, string>
> = {
  en: { rice: "Rice", cotton: "Cotton", chilli: "Chilli" },
  te: { rice: "వరి", cotton: "పత్తి", chilli: "మిర్చి" },
  hi: { rice: "चावल", cotton: "कपास", chilli: "मिर्च" },
  ta: { rice: "நெல்", cotton: "பருத்தி", chilli: "மிளகாய்" },
};

export function getLibraryEntries(
  language?: string
): LocalizedLibraryEntry[] {
  const lang = normalizeLibraryLanguage(language);
  const texts = LIBRARY_TEXTS[lang];
  const fallback = LIBRARY_TEXTS.en;
  return LIBRARY_ENTRIES.map((meta) => {
    const localized = texts[meta.id] || fallback[meta.id];
    return {
      ...meta,
      name: localized?.name || meta.id,
      scientificName: localized?.scientificName || "",
      summary: localized?.summary || "",
      symptoms: localized?.symptoms || [],
      prevention: localized?.prevention || [],
      organic: localized?.organic || [],
      chemical: localized?.chemical || [],
    };
  });
}

export function getLibraryEntry(
  language: string | undefined,
  entryId: string
): LocalizedLibraryEntry | undefined {
  return getLibraryEntries(language).find((entry) => entry.id === entryId);
}

export function getEntryText(
  language: string | undefined,
  entryId: string
): LocalizedEntry | undefined {
  const lang = normalizeLibraryLanguage(language);
  return LIBRARY_TEXTS[lang][entryId] || LIBRARY_TEXTS.en[entryId];
}

export function getLibraryCropName(
  language: string | undefined,
  crop: LibraryCropKey
): string {
  const lang = normalizeLibraryLanguage(language);
  return LIBRARY_CROP_NAMES[lang][crop] || LIBRARY_CROP_NAMES.en[crop];
}
