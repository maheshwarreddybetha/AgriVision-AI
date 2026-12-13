export type LibraryCropKey =
  | "rice" | "cotton" | "chilli" | "maize" | "groundnut" | "tomato"
  | "wheat" | "sugarcane" | "tur" | "soybean" | "potato" | "banana";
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

export const LIBRARY_CROPS: LibraryCropKey[] = [
  "rice", "cotton", "chilli", "maize", "groundnut", "tomato",
  "wheat", "sugarcane", "tur", "soybean", "potato", "banana",
];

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
  // Maize
  {
    id: "maize-fall-armyworm",
    crop: "maize",
    category: "pest",
    type: "insect",
    keywords: [
      "fall armyworm", "spodoptera frugiperda", "armyworm",
      "ragged holes", "whorl damage", "maize armyworm",
    ],
  },
  {
    id: "maize-turcicum-leaf-blight",
    crop: "maize",
    category: "disease",
    type: "fungal",
    keywords: [
      "turcicum leaf blight", "tlb", "exserohilum",
      "long spindle spots", "leaf blight", "maize blight",
    ],
  },
  {
    id: "maize-nitrogen-deficiency",
    crop: "maize",
    category: "deficiency",
    type: "nutrient",
    keywords: [
      "nitrogen deficiency", "n deficiency", "v-shaped yellowing",
      "pale midrib", "stunting",
    ],
  },
  // Groundnut
  {
    id: "groundnut-tikka-leaf-spot",
    crop: "groundnut",
    category: "disease",
    type: "fungal",
    keywords: [
      "tikka disease", "early leaf spot", "late leaf spot",
      "cercospora", "groundnut leaf spot", "defoliation",
    ],
  },
  {
    id: "groundnut-aphids-leafhopper",
    crop: "groundnut",
    category: "pest",
    type: "insect",
    keywords: [
      "aphids", "aphis craccivora", "leafhopper",
      "jassid", "sucking pest", "hopper burn",
    ],
  },
  {
    id: "groundnut-calcium-deficiency",
    crop: "groundnut",
    category: "deficiency",
    type: "nutrient",
    keywords: [
      "calcium deficiency", "ca deficiency", "empty pods",
      "hollow pods", "pod filling", "gypsum",
    ],
  },
  // Tomato
  {
    id: "tomato-fruit-borer",
    crop: "tomato",
    category: "pest",
    type: "insect",
    keywords: [
      "fruit borer", "helicoverpa armigera", "bollworm",
      "bored fruit", "tomato fruit borer",
    ],
  },
  {
    id: "tomato-early-blight",
    crop: "tomato",
    category: "disease",
    type: "fungal",
    keywords: [
      "early blight", "alternaria solani", "target spot",
      "concentric rings", "tomato blight",
    ],
  },
  {
    id: "tomato-blossom-end-rot",
    crop: "tomato",
    category: "deficiency",
    type: "nutrient",
    keywords: [
      "blossom end rot", "ber", "calcium deficiency",
      "black fruit tip", "fruit tip rot",
    ],
  },
  // Wheat
  {
    id: "wheat-yellow-rust",
    crop: "wheat",
    category: "disease",
    type: "fungal",
    keywords: [
      "yellow rust", "stripe rust", "puccinia striiformis",
      "rust", "leaf rust",
    ],
  },
  {
    id: "wheat-aphids",
    crop: "wheat",
    category: "pest",
    type: "insect",
    keywords: ["aphids", "wheat aphid", "sucking pest", "honeydew", "sooty mould"],
  },
  {
    id: "wheat-nitrogen-deficiency",
    crop: "wheat",
    category: "deficiency",
    type: "nutrient",
    keywords: [
      "nitrogen deficiency", "n deficiency", "pale leaves",
      "poor tillering", "yellowing",
    ],
  },
  // Sugarcane
  {
    id: "sugarcane-early-shoot-borer",
    crop: "sugarcane",
    category: "pest",
    type: "insect",
    keywords: [
      "early shoot borer", "chilo infuscatellus", "dead heart",
      "shoot borer", "sugarcane borer",
    ],
  },
  {
    id: "sugarcane-red-rot",
    crop: "sugarcane",
    category: "disease",
    type: "fungal",
    keywords: [
      "red rot", "colletotrichum falcatum", "reddish juice",
      "sour smell", "cane rot",
    ],
  },
  {
    id: "sugarcane-nitrogen-deficiency",
    crop: "sugarcane",
    category: "deficiency",
    type: "nutrient",
    keywords: [
      "nitrogen deficiency", "n deficiency", "general chlorosis",
      "poor cane girth", "pale leaves",
    ],
  },
  // Tur (Red Gram)
  {
    id: "tur-pod-borer",
    crop: "tur",
    category: "pest",
    type: "insect",
    keywords: [
      "pod borer", "helicoverpa", "maruca vitrata",
      "spotted pod borer", "pod damage",
    ],
  },
  {
    id: "tur-sterility-mosaic",
    crop: "tur",
    category: "disease",
    type: "viral",
    keywords: [
      "sterility mosaic", "smd", "mosaic virus",
      "sterility", "green mosaic",
    ],
  },
  {
    id: "tur-phosphorus-deficiency",
    crop: "tur",
    category: "deficiency",
    type: "nutrient",
    keywords: [
      "phosphorus deficiency", "p deficiency", "purple stems",
      "poor root growth", "delayed flowering",
    ],
  },
  // Soybean
  {
    id: "soybean-girdle-beetle",
    crop: "soybean",
    category: "pest",
    type: "insect",
    keywords: [
      "girdle beetle", "obereopsis", "girdled twigs",
      "stem tunnelling", "shoot feeding",
    ],
  },
  {
    id: "soybean-yellow-mosaic",
    crop: "soybean",
    category: "disease",
    type: "viral",
    keywords: [
      "yellow mosaic virus", "ymv", "yellow mosaic",
      "begomovirus", "whitefly transmitted",
    ],
  },
  {
    id: "soybean-iron-chlorosis",
    crop: "soybean",
    category: "deficiency",
    type: "nutrient",
    keywords: [
      "iron deficiency", "iron chlorosis", "interveinal chlorosis",
      "lime induced chlorosis", "fe deficiency",
    ],
  },
  // Potato
  {
    id: "potato-late-blight",
    crop: "potato",
    category: "disease",
    type: "fungal",
    keywords: [
      "late blight", "phytophthora infestans", "water soaked lesions",
      "white mould underside", "potato blight",
    ],
  },
  {
    id: "potato-aphids",
    crop: "potato",
    category: "pest",
    type: "insect",
    keywords: [
      "aphids", "myzus persicae", "green peach aphid",
      "sucking pest", "virus vector",
    ],
  },
  {
    id: "potato-potassium-deficiency",
    crop: "potato",
    category: "deficiency",
    type: "nutrient",
    keywords: [
      "potassium deficiency", "k deficiency", "leaf scorch",
      "marginal necrosis", "small tubers",
    ],
  },
  // Banana
  {
    id: "banana-sigatoka",
    crop: "banana",
    category: "disease",
    type: "fungal",
    keywords: [
      "sigatoka", "black sigatoka", "yellow sigatoka",
      "leaf streak", "mycosphaerella",
    ],
  },
  {
    id: "banana-weevil",
    crop: "banana",
    category: "pest",
    type: "insect",
    keywords: [
      "banana weevil", "cosmopolites sordidus", "rhizome tunnelling",
      "corm weevil", "toppling",
    ],
  },
  {
    id: "banana-potassium-deficiency",
    crop: "banana",
    category: "deficiency",
    type: "nutrient",
    keywords: [
      "potassium deficiency", "k deficiency", "premature ripening",
      "leaf tip necrosis", "small fingers",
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
