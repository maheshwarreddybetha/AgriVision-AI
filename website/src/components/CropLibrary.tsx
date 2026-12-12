import { useMemo, useState } from "react";
import {
  LIBRARY_CROPS,
  searchLibraryEntries,
  type LibraryCategoryFilter,
  type LibraryCropFilter,
  type LibraryTypeId,
  type LocalizedLibraryEntry,
} from "../cropLibrary";
import { getLibraryCropName, getLibraryEntries } from "../cropLibraryTexts";
import {
  getLibraryUiStrings,
  type CropLibraryUiStrings,
} from "../cropLibraryUiText";

type Props = {
  language?: string;
};

const CATEGORY_ICONS: Record<LocalizedLibraryEntry["category"], string> = {
  pest: "🐛",
  disease: "🦠",
  deficiency: "🧪",
};

const CATEGORY_BADGE_CLASSES: Record<
  LocalizedLibraryEntry["category"],
  string
> = {
  pest: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100",
  disease: "bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-100",
  deficiency:
    "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-100",
};

function categoryLabel(
  strings: CropLibraryUiStrings,
  category: LocalizedLibraryEntry["category"]
): string {
  if (category === "pest") return strings.pestLabel;
  if (category === "disease") return strings.diseaseLabel;
  return strings.deficiencyLabel;
}

function typeLabel(
  strings: CropLibraryUiStrings,
  type: LibraryTypeId
): string {
  const labels: Record<LibraryTypeId, string> = {
    fungal: strings.fungalLabel,
    bacterial: strings.bacterialLabel,
    viral: strings.viralLabel,
    insect: strings.insectLabel,
    mite: strings.miteLabel,
    nutrient: strings.nutrientLabel,
  };
  return labels[type];
}

function DetailSection({
  title,
  items,
}: {
  title: string;
  items: string[];
}) {
  if (items.length === 0) return null;
  return (
    <div>
      <h3 className="text-sm font-bold">{title}</h3>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-sm opacity-90">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

export default function CropLibrary({ language = "en" }: Props) {
  const [query, setQuery] = useState("");
  const [cropFilter, setCropFilter] = useState<LibraryCropFilter>("all");
  const [categoryFilter, setCategoryFilter] =
    useState<LibraryCategoryFilter>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const strings = getLibraryUiStrings(language);
  const entries = useMemo(() => getLibraryEntries(language), [language]);

  const visibleEntries = useMemo(
    () =>
      searchLibraryEntries(entries, {
        crop: cropFilter,
        category: categoryFilter,
        query,
      }),
    [entries, cropFilter, categoryFilter, query]
  );

  const clearFilters = () => {
    setQuery("");
    setCropFilter("all");
    setCategoryFilter("all");
  };

  const cropOptions: { key: LibraryCropFilter; label: string }[] = [
    { key: "all", label: strings.allLabel },
    ...LIBRARY_CROPS.map((crop) => ({
      key: crop as LibraryCropFilter,
      label:
        crop === "rice"
          ? strings.riceLabel
          : crop === "cotton"
            ? strings.cottonLabel
            : strings.chilliLabel,
    })),
  ];

  const categoryOptions: { key: LibraryCategoryFilter; label: string }[] = [
    { key: "all", label: strings.allLabel },
    { key: "pest", label: strings.pestLabel },
    { key: "disease", label: strings.diseaseLabel },
    { key: "deficiency", label: strings.deficiencyLabel },
  ];

  const selectClass =
    "mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900";

  return (
    <section className="mx-auto max-w-6xl space-y-5 pb-10">
      <header className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-6 dark:border-emerald-900 dark:from-emerald-950/50 dark:to-slate-950">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-300">
          AYVAM AI · Pests &amp; Diseases Library
        </p>
        <h1 className="mt-2 text-2xl font-bold">{strings.title}</h1>
        <p className="mt-2 max-w-3xl text-sm opacity-80">{strings.subtitle}</p>
        <p className="mt-3 inline-block rounded-full bg-emerald-700 px-3 py-1 text-xs font-bold text-white">
          📴 {strings.offlineBadge}
        </p>
      </header>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block text-sm font-semibold">
            {strings.searchLabel}
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={strings.searchPlaceholder}
              className={selectClass}
            />
          </label>
          <label className="block text-sm font-semibold">
            {strings.cropFilterLabel}
            <select
              value={cropFilter}
              onChange={(event) =>
                setCropFilter(event.target.value as LibraryCropFilter)
              }
              className={selectClass}
            >
              {cropOptions.map((option) => (
                <option key={option.key} value={option.key}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-semibold">
            {strings.categoryFilterLabel}
            <select
              value={categoryFilter}
              onChange={(event) =>
                setCategoryFilter(event.target.value as LibraryCategoryFilter)
              }
              className={selectClass}
            >
              {categoryOptions.map((option) => (
                <option key={option.key} value={option.key}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="mt-3 text-xs font-semibold opacity-70">
          {strings.resultsLabel(visibleEntries.length)}
        </p>
      </div>
      {visibleEntries.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-bold">{strings.noResultsTitle}</h2>
          <p className="mt-2 text-sm opacity-80">{strings.noResultsHint}</p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-4 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-600"
          >
            {strings.clearFiltersLabel}
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visibleEntries.map((entry) => {
            const expanded = expandedId === entry.id;
            return (
              <article
                key={entry.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h2 className="text-lg font-bold">
                    {CATEGORY_ICONS[entry.category]} {entry.name}
                  </h2>
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${CATEGORY_BADGE_CLASSES[entry.category]}`}>
                    {categoryLabel(strings, entry.category)}
                  </span>
                </div>
                <p className="mt-1 text-xs italic opacity-70">
                  {entry.scientificName} · {getLibraryCropName(language, entry.crop)} · {typeLabel(strings, entry.type)}
                </p>
                <p className="mt-2 text-sm opacity-90">{entry.summary}</p>
                <button
                  type="button"
                  onClick={() => setExpandedId(expanded ? null : entry.id)}
                  aria-expanded={expanded}
                  className="mt-4 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-600"
                >
                  {expanded ? strings.hideDetailsLabel : strings.showDetailsLabel}
                </button>
                {expanded && (
                  <div className="mt-4 space-y-4 border-t border-slate-200 pt-4 dark:border-slate-800">
                    <DetailSection title={strings.symptomsLabel} items={entry.symptoms} />
                    <DetailSection title={strings.preventionLabel} items={entry.prevention} />
                    <DetailSection title={strings.organicLabel} items={entry.organic} />
                    <DetailSection title={strings.chemicalLabel} items={entry.chemical} />
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
        {strings.disclaimer}
      </p>
    </section>
  );
}

