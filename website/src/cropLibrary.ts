export type LibraryCropKey = "rice" | "cotton" | "chilli";
export type LibraryCategory = "pest" | "disease" | "deficiency";
export type LibraryTypeId =
  | "fungal"
  | "bacterial"
  | "viral"
  | "insect"
  | "mite"
  | "nutrient";

export interface LibraryEntryMeta {
  id: string;
  crop: LibraryCropKey;
  category: LibraryCategory;
  type: LibraryTypeId;
  keywords: string[];
}

export interface LocalizedEntry {
  name: string;
  scientificName: string;
  summary: string;
  symptoms: string[];
  prevention: string[];
  organic: string[];
  chemical: string[];
}

export interface LocalizedLibraryEntry extends LibraryEntryMeta, LocalizedEntry {}

export type LibraryCropFilter = "all" | LibraryCropKey;
export type LibraryCategoryFilter = "all" | LibraryCategory;

export interface LibraryFilters {
  crop: LibraryCropFilter;
  category: LibraryCategoryFilter;
  query: string;
}

export const LIBRARY_CROPS: LibraryCropKey[] = ["rice", "cotton", "chilli"];

export const LIBRARY_CATEGORIES: LibraryCategory[] = [
  "pest",
  "disease",
  "deficiency",
];

export const LIBRARY_ENTRIES: LibraryEntryMeta[] = [
  // Rice
  {
    id: "rice-blast",
    crop: "rice",
    category: "disease",
    type: "fungal",
    keywords: [
      "rice blast", "paddy blast", "magnaporthe", "pyricularia",
      "eye spot", "spindle spots", "neck blast", "node blast",
    ],
  },
  {
    id: "rice-bacterial-leaf-blight",
    crop: "rice",
    category: "disease",
    type: "bacterial",
    keywords: [
      "bacterial leaf blight", "blb", "xanthomonas", "kresek",
      "leaf blight", "paddy blight",
    ],
  },
  {
    id: "rice-brown-planthopper",
    crop: "rice",
    category: "pest",
    type: "insect",
    keywords: [
      "brown planthopper", "bph", "nilaparvata", "hopper burn",
      "planthopper",
    ],
  },
  {
    id: "rice-nitrogen-deficiency",
    crop: "rice",
    category: "deficiency",
    type: "nutrient",
    keywords: [
      "nitrogen deficiency", "nitrogen", "urea deficiency", "yellowing",
      "pale green", "stunting",
    ],
  },
  {
    id: "rice-zinc-deficiency",
    crop: "rice",
    category: "deficiency",
    type: "nutrient",
    keywords: [
      "zinc deficiency", "khaira disease", "khaira", "zinc", "zn",
      "rusty spots",
    ],
  },
  // Cotton
  {
    id: "cotton-bollworm",
    crop: "cotton",
    category: "pest",
    type: "insect",
    keywords: [
      "bollworm", "american bollworm", "helicoverpa", "helicoverpa armigera",
      "pink bollworm", "pectinophora", "boll damage", "larva",
    ],
  },
  {
    id: "cotton-whitefly",
    crop: "cotton",
    category: "pest",
    type: "insect",
    keywords: [
      "whitefly", "bemisia", "bemisia tabaci", "sucking pest", "honeydew",
      "sooty mould", "white fly",
    ],
  },
  {
    id: "cotton-leaf-curl",
    crop: "cotton",
    category: "disease",
    type: "viral",
    keywords: [
      "leaf curl", "cotton leaf curl virus", "clcv", "begomovirus",
      "curling leaves", "stunting",
    ],
  },
  {
    id: "cotton-fusarium-wilt",
    crop: "cotton",
    category: "disease",
    type: "fungal",
    keywords: [
      "fusarium wilt", "wilt", "fusarium oxysporum",
      "vascular browning", "drooping",
    ],
  },
  {
    id: "cotton-nitrogen-deficiency",
    crop: "cotton",
    category: "deficiency",
    type: "nutrient",
    keywords: [
      "nitrogen deficiency", "nitrogen", "pale leaves", "stunting",
      "poor growth",
    ],
  },
  // Chilli
  {
    id: "chilli-thrips",
    crop: "chilli",
    category: "pest",
    type: "insect",
    keywords: [
      "thrips", "scirtothrips", "sucking pest", "leaf curl",
      "silvery spots", "chilli thrips",
    ],
  },
  {
    id: "chilli-anthracnose-dieback",
    crop: "chilli",
    category: "disease",
    type: "fungal",
    keywords: [
      "anthracnose", "die-back", "dieback", "colletotrichum",
      "fruit rot", "capsicum anthracnose",
    ],
  },
  {
    id: "chilli-bacterial-spot",
    crop: "chilli",
    category: "disease",
    type: "bacterial",
    keywords: [
      "bacterial spot", "bacterial leaf spot", "xanthomonas",
      "spot disease", "leaf spot bacteria",
    ],
  },
  {
    id: "chilli-yellow-mite",
    crop: "chilli",
    category: "pest",
    type: "mite",
    keywords: [
      "yellow mite", "broad mite", "polyphagotarsonemus",
      "mite", "downward curling",
    ],
  },
  {
    id: "chilli-zinc-deficiency",
    crop: "chilli",
    category: "deficiency",
    type: "nutrient",
    keywords: [
      "zinc deficiency", "zinc", "zn", "small leaves",
      "little leaf", "chlorosis",
    ],
  },
];

export function filterLibraryEntries(
  entries: LibraryEntryMeta[],
  filters: LibraryFilters
): LibraryEntryMeta[] {
  const query = (filters.query || "").trim().toLowerCase();
  return entries.filter((entry) => {
    if (filters.crop !== "all" && entry.crop !== filters.crop) return false;
    if (filters.category !== "all" && entry.category !== filters.category) {
      return false;
    }
    if (!query) return true;
    return entry.keywords.some((keyword) =>
      keyword.toLowerCase().includes(query)
    );
  });
}

export function searchLibraryEntries(
  entries: LocalizedLibraryEntry[],
  filters: LibraryFilters
): LocalizedLibraryEntry[] {
  const query = (filters.query || "").trim().toLowerCase();
  return entries.filter((entry) => {
    if (filters.crop !== "all" && entry.crop !== filters.crop) return false;
    if (filters.category !== "all" && entry.category !== filters.category) {
      return false;
    }
    if (!query) return true;
    const haystack = [
      entry.name,
      entry.scientificName,
      entry.summary,
      ...entry.symptoms,
      ...entry.keywords,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(query);
  });
}

export function normalizeKeyword(value?: string): string {
  return (value || "").trim().toLowerCase();
}
