import { useEffect, useMemo, useRef, useState } from "react";
import {
  SUPPORTED_LANGUAGES,
  getLanguageDir,
  getLanguageLocale,
  type SupportedLanguage,
} from "../i18n/languages.ts";

type Props = {
  open: boolean;
  value: string;
  darkMode?: boolean;
  onClose: () => void;
  onSelect: (language: SupportedLanguage) => void;
};

/**
 * Searchable, mobile-friendly language picker for all 23 supported languages
 * (English + the 22 Scheduled Languages). Shows the native-script name plus
 * the English name so farmers can find their language either way.
 */
export default function LanguageSelectorModal({
  open,
  value,
  darkMode,
  onClose,
  onSelect,
}: Props) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    const timer = window.setTimeout(() => inputRef.current?.focus(), 60);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [...SUPPORTED_LANGUAGES];
    const coreOrder = ["te", "hi", "ta", "en"];
    list.sort((a, b) => {
      if (a.code === value) return -1;
      if (b.code === value) return 1;
      const ai = coreOrder.indexOf(a.code);
      const bi = coreOrder.indexOf(b.code);
      if (ai >= 0 || bi >= 0) {
        if (ai < 0) return 1;
        if (bi < 0) return -1;
        return ai - bi;
      }
      return a.englishName.localeCompare(b.englishName);
    });
    if (!q) return list;
    return list.filter(
      (lang) =>
        lang.englishName.toLowerCase().includes(q) ||
        lang.label.toLowerCase().includes(q) ||
        lang.code.toLowerCase() === q ||
        lang.locale.toLowerCase().includes(q)
    );
  }, [query, value]);

  const pick = (code: SupportedLanguage) => {
    onSelect(code);
    onClose();
  };

  if (!open) return null;


  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:ring-emerald-950";

  return (
    <div
      className={`fixed inset-0 z-[2200] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4 ${
        darkMode ? "dark" : ""
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="Choose language"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-white/50 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-950 sm:rounded-3xl">
        <header className="flex items-start justify-between gap-4 px-5 pb-3 pt-5 sm:px-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              AYVAM AI
            </p>
            <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
              🌐 Choose your language
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              English + all 22 Scheduled Languages of India
            </p>
          </div>
          <button
            type="button"
            aria-label="Close language picker"
            onClick={onClose}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-xl text-slate-500 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            ×
          </button>
        </header>

        <div className="px-5 pb-3 sm:px-6">
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search language — e.g. Telugu, తెలుగు, Urdu…"
            aria-label="Search languages"
            className={inputClass}
          />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 sm:px-6">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No language matches “{query}”.
            </p>
          ) : (
            <ul className="grid gap-2">
              {filtered.map((lang) => {
                const selected = lang.code === value;
                return (
                  <li key={lang.code}>
                    <button
                      type="button"
                      aria-pressed={selected}
                      dir={getLanguageDir(lang.code)}
                      lang={getLanguageLocale(lang.code)}
                      onClick={() => pick(lang.code)}
                      className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition hover:border-emerald-400 hover:shadow-sm ${
                        selected
                          ? "border-emerald-600 bg-emerald-50 ring-2 ring-emerald-500/20 dark:border-emerald-400 dark:bg-emerald-950/50"
                          : "border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900"
                      }`}
                    >
                      <span>
                        <span className="block text-base font-semibold text-slate-900 dark:text-white">
                          {lang.label}
                        </span>
                        <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                          {lang.englishName} · {lang.code.toUpperCase()}
                          {lang.dir === "rtl" ? " · RTL" : ""}
                        </span>
                      </span>
                      {selected && (
                        <span
                          aria-hidden="true"
                          className="text-emerald-600 dark:text-emerald-300"
                        >
                          ✓
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
