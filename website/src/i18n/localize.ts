// Generated locale bundles for the 19 Scheduled Languages that do not have
// fully hand-written strings yet. Each bundle is produced offline by
// scripts/generate-locales.mjs (`npm run i18n:generate`) and committed in
// ./generatedLocales.ts, so the app never calls a translation API at runtime.
// A plain TS module is used (instead of JSON imports) so the same code runs
// under Vite, `tsc`, and the Node `--experimental-strip-types` test runner.

import { GENERATED_LOCALES as BUNDLES } from "./generatedLocales.ts";

export type LocaleBundle = Record<string, unknown>;

export const GENERATED_LOCALES: Record<string, LocaleBundle> = BUNDLES;

export const GENERATED_LANGUAGE_CODES: readonly string[] =
  Object.keys(BUNDLES).sort();

export function getGeneratedLocale(language?: string | null): LocaleBundle | null {
  const code = String(language || "en").trim().toLowerCase().split("-")[0];
  return GENERATED_LOCALES[code] || null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Deep-merges a generated locale bundle over a base (English) strings object.
 * Missing keys, empty strings and non-string leaves fall back to the base, so
 * a partial translation can never produce blank UI text.
 */
export function mergeLocale<T extends object>(base: T, overlay: unknown): T {
  if (!isPlainObject(overlay)) return base;
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [key, value] of Object.entries(overlay)) {
    const baseValue = out[key];
    if (isPlainObject(value) && isPlainObject(baseValue)) {
      out[key] = mergeLocale(baseValue, value);
    } else if (typeof value === "string" && value.trim() !== "") {
      out[key] = value;
    } else if (Array.isArray(value) && Array.isArray(baseValue)) {
      out[key] = value.length === baseValue.length ? value : baseValue;
    }
    // Anything else (missing key handled above, numbers, functions in base)
    // keeps the base value.
  }
  return out as T;
}

/**
 * Looks up a value in a generated bundle by dotted key
 * (e.g. "cropNames.Cotton"). Returns undefined when absent so callers can
 * fall back to their existing dictionaries.
 */
/**
 * Resolves a dotted key against a language's generated bundle, e.g.
 * getLocalizedString("kn", "cropDicts.names.Cotton").
 */
export function getLocalizedString(
  language: string | null | undefined,
  dottedKey: string
): string | undefined {
  return getLocaleString(getGeneratedLocale(language), dottedKey);
}

export type TemplateFn = (...args: never[]) => string;

/**
 * Converts a generated template string ("{0} entries shown", "{0} → {1} in
 * {2} hrs") back into a function. Falls back to the supplied English function
 * when the template is missing or has no placeholders.
 */
export function asTemplateFn<T extends (...args: never[]) => string>(
  template: unknown,
  fallback: T
): T {
  if (typeof template === "string" && /\{\d+\}/.test(template)) {
    return ((...args: unknown[]) =>
      template.replace(/\{(\d+)\}/g, (_match, index: string) => {
        const value = args[Number(index)];
        return value === undefined || value === null ? "" : String(value);
      })) as unknown as T;
  }
  return fallback;
}

export function getLocaleValue(
  bundle: LocaleBundle | null,
  dottedKey: string
): unknown {
  if (!bundle) return undefined;
  let current: unknown = bundle;
  for (const part of dottedKey.split(".")) {
    if (!isPlainObject(current)) return undefined;
    current = current[part];
  }
  return current;
}

export function getLocaleString(
  bundle: LocaleBundle | null,
  dottedKey: string
): string | undefined {
  const value = getLocaleValue(bundle, dottedKey);
  return typeof value === "string" && value.trim() !== "" ? value : undefined;
}

export function getLocaleDict(
  bundle: LocaleBundle | null,
  dottedKey: string
): Record<string, string> | null {
  const value = getLocaleValue(bundle, dottedKey);
  if (!isPlainObject(value)) return null;
  const out: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === "string" && entry.trim() !== "") out[key] = entry;
  }
  return out;
}
