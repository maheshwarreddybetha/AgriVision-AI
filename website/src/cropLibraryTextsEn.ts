import type { LocalizedEntry } from "./cropLibrary";

export const EN_LIBRARY_ENTRIES: Record<string, LocalizedEntry> = {
  "rice-blast": {
    name: "Rice Blast",
    scientificName: "Magnaporthe oryzae (Pyricularia oryzae)",
    summary:
      "A fungal disease that attacks leaves, nodes and neck of the rice panicle. Severe neck blast can cause empty grains and heavy yield loss.",
    symptoms: [
      "Spindle-shaped spots with grey centres and brown margins on leaves",
      "Spots enlarge and merge, turning large areas of the leaf dry",
      "Dark brown or black band at the panicle neck (neck blast)",
      "Grains become shrivelled or remain empty in severe infections",
    ],
    prevention: [
      "Use resistant varieties recommended for your region",
      "Treat seed with Trichoderma or hot-water treatment before sowing",
      "Avoid excess nitrogen; apply balanced NPK as per soil test",
      "Remove and destroy infected stubble and volunteer rice plants",
      "Maintain field drainage and avoid prolonged leaf wetness",
    ],
    organic: [
      "Spray neem seed kernel extract (5%) or neem oil (0.5%) at early signs",
      "Apply Pseudomonas fluorescens or Trichoderma harzianum as foliar spray",
      "Use well-decomposed compost and avoid excess urea",
      "Burn or compost infected residue instead of leaving it in the field",
    ],
    chemical: [
      "Tricyclazole 75 WP",
      "Hexaconazole 5 EC",
      "Validamycin 3 L",
      "Isoprothiolane 40 EC",
    ],
  },
  "rice-bacterial-leaf-blight": {
    name: "Bacterial Leaf Blight (BLB)",
    scientificName: "Xanthomonas oryzae pv. oryzae",
    summary:
      "A bacterial disease spread by infected seed, irrigation water and wounds. It thrives in warm, humid, nitrogen-rich fields.",
    symptoms: [
      "Water-soaked stripes along leaf margins turning yellow to white",
      "Wavy margins; whole leaf dries from tip to base",
      "Bacterial ooze droplets on young lesions in the morning",
      "In severe cases the flag leaf dries and grains are poorly filled",
    ],
    prevention: [
      "Use certified disease-free seed from a trusted source",
      "Avoid excess nitrogen and split nitrogen doses",
      "Drain fields periodically; do not flood infected plots into healthy ones",
      "Destroy infected plants and stubble after harvest",
      "Choose BLB-resistant varieties where available",
    ],
    organic: [
      "Seed treatment with Pseudomonas fluorescens (10 g/kg seed)",
      "Soil application of neem cake and well-rotten FYM",
      "Spray cow-dung slurry extracts early in the season",
      "Remove infected tillers and burn them away from the field",
    ],
    chemical: [
      "Copper oxychloride 50 WP",
      "Streptocycline (streptomycin + tetracycline) — as per local advisory",
      "Copper hydroxide sprays where locally recommended",
      "Zinc sulphate + lime sprays as per local advisory",
    ],
  },
  "rice-brown-planthopper": {
    name: "Brown Planthopper (BPH)",
    scientificName: "Nilaparvata lugens",
    summary:
      "A sucking insect pest that damages rice by feeding at the base and spreading ragged-stunt and grassy-stunt viruses. Heavy attack causes hopper burn.",
    symptoms: [
      "Yellowing and drying of plants in patches, starting at the base",
      "Hopper burn: circular patches of burnt-looking plants",
      "Brown planthoppers clustered at the base of tillers",
      "Honeydew and sooty mould on plant base",
    ],
    prevention: [
      "Plant resistant varieties and avoid very dense planting",
      "Avoid excess nitrogen; keep fields drained at peak season",
      "Install light traps and yellow sticky traps for monitoring",
      "Conserve spiders and mirid bugs (natural predators)",
      "Synchronised planting in the village reduces build-up",
    ],
    organic: [
      "Spray neem oil (0.5%) or neem seed kernel extract (5%)",
      "Apply Beauveria bassiana or Metarhizium anisopliae formulations",
      "Conserve predators: avoid broad-spectrum early sprays",
      "Use fermented botanical extracts as feeding deterrent",
    ],
    chemical: [
      "Pymetrozine 50 WG",
      "Imidacloprid 17.8 SL (use sparingly; resistance risk)",
      "Thiamethoxam 25 WG",
      "Buprofezin 25 SC",
    ],
  },
  "rice-nitrogen-deficiency": {
    name: "Nitrogen Deficiency",
    scientificName: "Nutrient deficiency (N)",
    summary:
      "Nitrogen shortage makes rice pale and stunted, with poor tillering and reduced grain filling. Excess or shortage both reduce yield.",
    symptoms: [
      "Uniform pale-green to yellow colour of leaves, oldest leaves first",
      "Stunted growth with few tillers",
      "Poor panicle emergence and light, shrivelled grains",
      "In severe cases, leaves yellow fully and plants die early",
    ],
    prevention: [
      "Base fertilizer dose on a soil-test recommendation",
      "Apply nitrogen in split doses matched to crop stage",
      "Incorporate green manure / Sesbania before transplanting",
      "Apply well-rotten FYM or compost to improve soil N supply",
    ],
    organic: [
      "Top-dress with vermicompost or enriched FYM",
      "Use Azospirillum / Azotobacter biofertilizer with seed treatment",
      "Apply panchagavya or jeevamrutham sprays during tillering",
      "Grow legume green-manure crops in rotation",
    ],
    chemical: [
      "Urea (46% N) — recommended nutrient source",
      "DAP / complexes only as per soil test",
      "Calcium ammonium nitrate (CAN) where locally recommended",
      "Urea super granules (USG) in transplanted rice",
    ],
  },
  "rice-zinc-deficiency": {
    name: "Zinc Deficiency (Khaira)",
    scientificName: "Nutrient deficiency (Zn)",
    summary:
      "Zinc shortage causes khaira disease in rice — rusty spots, stunting and poor grain set, especially in calcareous or high-pH soils.",
    symptoms: [
      "Rusty-brown blotches and spots on leaves 2-4 weeks after transplanting",
      "Stunted plants with poor tillering",
      "Leaves turn brown, dry and may die back from tips",
      "Delayed flowering and poor grain filling in severe cases",
    ],
    prevention: [
      "Apply zinc sulphate as basal dose based on soil test",
      "Correct high soil pH / excess lime where needed",
      "Avoid over-liming and heavy phosphorus doses that block zinc",
      "Use zinc-efficient varieties in problem soils",
    ],
    organic: [
      "Apply zinc-enriched compost / FYM (zinc sulphate mixed in manure)",
      "Foliar spray of fermented plant extracts enriched with zinc sulphate",
      "Seedling root dip in zinc sulphate solution before transplanting",
      "Add green manure to improve zinc availability",
    ],
    chemical: [
      "Zinc sulphate heptahydrate — soil application",
      "Zinc sulphate foliar spray (0.5%) for correction",
      "Chelated zinc (Zn-EDTA) foliar spray where available",
      "Zinc oxide suspensions as per local recommendation",
    ],
  },
  "cotton-bollworm": {
    name: "Cotton Bollworm Complex",
    scientificName: "Helicoverpa armigera / Pectinophora gossypiella",
    summary:
      "Caterpillars bore into squares, flowers and bolls, causing shedding and poor boll development. Bollworm damage is a major yield-loss factor in cotton.",
    symptoms: [
      "Bored holes in squares and bolls with larval excreta nearby",
      "Larvae (green/brown with stripes) feeding inside bolls",
      "Flared squares and shed buds below plants",
      "Damaged bolls fail to open fully; lint is stained",
    ],
    prevention: [
      "Grow Bt cotton / resistant hybrids where recommended",
      "Use pheromone traps for monitoring and mass trapping",
      "Destroy crop residue and volunteer cotton plants after harvest",
      "Avoid late nitrogen that causes excessive vegetative growth",
      "Scout twice a week during flowering and boll formation",
    ],
    organic: [
      "Spray HaNPV (Helicoverpa NPV) on young larvae",
      "Apply neem seed kernel extract (5%) or Bt formulations",
      "Release Trichogramma egg parasitoids",
      "Use bird perches to encourage predatory birds",
    ],
    chemical: [
      "Emamectin benzoate 5 SG",
      "Indoxacarb 14.5 SC",
      "Chlorantraniliprole 18.5 SC",
      "Spinosad 45 SC",
    ],
  },
  "cotton-whitefly": {
    name: "Cotton Whitefly",
    scientificName: "Bemisia tabaci",
    summary:
      "A sucking pest that weakens plants, produces honeydew (sooty mould) and transmits cotton leaf curl virus. Outbreaks follow excess insecticide use.",
    symptoms: [
      "Tiny white flies rise in a cloud when plants are disturbed",
      "Nymphs clustered on underside of leaves",
      "Sticky honeydew and black sooty mould on leaves and bolls",
      "Weakened, stunted plants with poor boll opening",
    ],
    prevention: [
      "Avoid repeated broad-spectrum insecticide sprays",
      "Use yellow sticky traps for early detection",
      "Remove weed hosts around fields",
      "Plant recommended varieties and maintain balanced nutrition",
      "Use need-based sprays only after scouting",
    ],
    organic: [
      "Spray neem oil (0.5-1%) to suppress nymphs",
      "Apply Beauveria bassiana formulations",
      "Conserve Encarsia and other parasitoids/predators",
      "Wash off honeydew/sooty mould with mild soap solution",
    ],
    chemical: [
      "Diafenthiuron 50 WP",
      "Pyriproxyfen 10 EC",
      "Thiamethoxam 25 WG",
      "Spiromesifen 22.9 SC",
    ],
  },
  "cotton-leaf-curl": {
    name: "Cotton Leaf Curl Disease",
    scientificName: "Cotton leaf curl virus (Begomovirus)",
    summary:
      "A whitefly-transmitted viral disease causing leaf curling, stunting and boll failure. It spreads rapidly in susceptible varieties during warm weather.",
    symptoms: [
      "Upward and downward curling of leaves with thickened veins",
      "Enations (leaf-like growths) on underside of leaves",
      "Stunted plants with reduced boll formation",
      "Severe cases: no boll setting and heavy yield loss",
    ],
    prevention: [
      "Grow leaf-curl-resistant varieties/hybrids",
      "Control whitefly vector early in the season",
      "Remove infected plants promptly during scouting",
      "Avoid overlapping cotton crops that host whitefly year-round",
      "Use clean, certified seed and recommended spacing",
    ],
    organic: [
      "Spray neem oil (0.5%) to reduce whitefly feeding",
      "Install yellow sticky traps to monitor vector",
      "Spray fermented plant extracts as deterrent",
      "Uproot and destroy infected plants (do not compost)",
    ],
    chemical: [
      "No direct chemical cure — control the whitefly vector",
      "Diafenthiuron 50 WP (against whitefly)",
      "Pyriproxyfen 10 EC (against whitefly)",
      "Thiamethoxam 25 WG (against whitefly)",
    ],
  },
  "cotton-fusarium-wilt": {
    name: "Fusarium Wilt of Cotton",
    scientificName: "Fusarium oxysporum f. sp. vasinfectum",
    summary:
      "A soil-borne fungal wilt that blocks water movement in the stem. Plants wilt, yellow and die, often in patches that worsen year after year.",
    symptoms: [
      "Yellowing and drooping of leaves, starting on one side",
      "Wilting even when soil moisture is adequate",
      "Brown discolouration of stem vascular tissue when cut open",
      "Premature leaf shed and dead plants in patches",
    ],
    prevention: [
      "Use resistant varieties/hybrids",
      "Rotate with non-host crops for 2-3 seasons",
      "Avoid fields with known wilt history for susceptible varieties",
      "Clean equipment moving from infested to clean fields",
      "Maintain balanced nutrition; avoid excess nitrogen",
    ],
    organic: [
      "Apply Trichoderma-enriched FYM at planting",
      "Soil drench with Pseudomonas fluorescens formulations",
      "Add well-decomposed compost to improve soil biology",
      "Solarise nursery/field soil during hot summer",
    ],
    chemical: [
      "Carbendazim 50 WP — seed treatment / soil drench",
      "Thiophanate-methyl — soil drench where locally recommended",
      "Thiram — seed treatment",
      "Note: fungicides give limited control; resistance and rotation are key",
    ],
  },
  "cotton-nitrogen-deficiency": {
    name: "Nitrogen Deficiency (Cotton)",
    scientificName: "Nutrient deficiency (N)",
    summary:
      "Nitrogen shortage in cotton causes pale, stunted plants with poor boll development. Cotton has high nitrogen demand during squaring and boll filling.",
    symptoms: [
      "Pale green to yellow leaves, oldest leaves first",
      "Slow, stunted growth with short internodes",
      "Fewer squares and bolls; premature shedding",
      "Purple-red tint may appear on stems in severe shortage",
    ],
    prevention: [
      "Apply nitrogen in splits based on soil test",
      "Time top-dressing with squaring/flowering demand",
      "Incorporate legume green manure before sowing",
      "Avoid leaching losses: split doses before irrigation/rain",
    ],
    organic: [
      "Top-dress with vermicompost / enriched FYM",
      "Use Azotobacter biofertilizer with seed treatment",
      "Apply panchagavya sprays during squaring",
      "Intercrop with legumes to add nitrogen",
    ],
    chemical: [
      "Urea (46% N) — recommended nutrient source",
      "Calcium ammonium nitrate (CAN) where recommended",
      "Complex fertilizers as per soil test",
      "Foliar urea (2%) only as emergency correction",
    ],
  },
  "chilli-thrips": {
    name: "Chilli Thrips",
    scientificName: "Scirtothrips dorsalis",
    summary:
      "Tiny sucking insects that scrape young leaves, causing silvery spots, upward curling and stunting. They also transmit viruses (e.g., peanut bud necrosis).",
    symptoms: [
      "Silvery-white spots and streaks on young leaves",
      "Leaves curl upward/inward, edges turn brown",
      "Stunted, bushy plants with poor flowering",
      "Small black insects visible on leaf undersides",
    ],
    prevention: [
      "Use reflective/silver-blue sticky traps for monitoring",
      "Avoid excess nitrogen flushes of soft growth",
      "Remove weed hosts and volunteer plants near fields",
      "Irrigate judiciously; avoid prolonged water stress",
      "Scout twice weekly during early crop growth",
    ],
    organic: [
      "Spray neem oil (0.5%) or NSKE (5%) on young growth",
      "Apply Beauveria bassiana / Lecanicillium formulations",
      "Conserve Orius and other thrips predators",
      "Use blue sticky traps to mass-trap adults",
    ],
    chemical: [
      "Fipronil 5 SC",
      "Imidacloprid 17.8 SL (rotate; resistance risk)",
      "Spinosad 45 SC",
      "Chlorantraniliprole 18.5 SC (as per label)",
    ],
  },
  "chilli-anthracnose-dieback": {
    name: "Anthracnose / Die-back",
    scientificName: "Colletotrichum capsici",
    summary:
      "A fungal disease of chilli fruit and shoots. Sunken spots on ripe fruit cause fruit rot; twig infection causes die-back from tips downward.",
    symptoms: [
      "Sunken, circular dark spots with concentric rings on ripe fruit",
      "Pinkish spore masses in wet weather on fruit lesions",
      "Die-back of tender shoots from the tip downward",
      "Infected fruit shrivel, mummify and drop prematurely",
    ],
    prevention: [
      "Use certified, disease-free seed; treat seed before sowing",
      "Remove and destroy infected fruit and twigs",
      "Avoid overhead irrigation; improve field drainage",
      "Space plants for good air circulation",
      "Mulch to prevent soil splash onto fruit",
    ],
    organic: [
      "Spray Trichoderma / Pseudomonas formulations on foliage and fruit",
      "Neem-based sprays for suppression",
      "Apply compost tea / fermented extracts preventively",
      "Harvest ripe fruit promptly; do not leave rotting fruit on plants",
    ],
    chemical: [
      "Carbendazim 50 WP",
      "Mancozeb 75 WP",
      "Hexaconazole 5 EC",
      "Azoxystrobin-based fungicides as per label",
    ],
  },
  "chilli-bacterial-spot": {
    name: "Bacterial Leaf Spot",
    scientificName: "Xanthomonas vesicatoria",
    summary:
      "Bacterial spots on leaves and fruit during warm, wet weather. Spread by water splash, tools and infected seed/transplants.",
    symptoms: [
      "Small water-soaked spots on leaves turning dark brown/black with yellow halo",
      "Spots merge; leaves yellow, dry and drop",
      "Raised, scabby spots on fruit surface",
      "Severe infection defoliates plants and weakens fruit set",
    ],
    prevention: [
      "Use pathogen-free seed and healthy transplants",
      "Avoid overhead irrigation; water at the base",
      "Disinfect tools and trays between batches",
      "Rotate away from solanaceous crops for 2 seasons",
      "Control weeds that harbour the bacterium",
    ],
    organic: [
      "Spray copper-based organic inputs (Bordeaux mixture)",
      "Apply Pseudomonas fluorescens as foliar spray",
      "Neem extracts to reduce spread",
      "Remove and burn badly infected plants",
    ],
    chemical: [
      "Copper oxychloride 50 WP",
      "Copper hydroxide formulations",
      "Streptocycline — only as per local advisory",
      "Kasugamycin where locally recommended",
    ],
  },
  "chilli-yellow-mite": {
    name: "Yellow Mite (Broad Mite)",
    scientificName: "Polyphagotarsonemus latus",
    summary:
      "A microscopic mite that feeds on young growth, causing downward leaf curling, browning and stunting. Damage is often mistaken for virus.",
    symptoms: [
      "Young leaves curl downward and turn glossy brown-bronze",
      "Leaf margins curl under; plants remain stunted",
      "Fruits become corky, russeted and deformed",
      "Symptoms concentrated at growing tips",
    ],
    prevention: [
      "Use mite-free transplants from clean nurseries",
      "Scout young leaves weekly with a hand lens",
      "Avoid excess nitrogen that produces soft, mite-friendly growth",
      "Destroy infested nursery seedlings; do not transplant",
      "Maintain field hygiene and remove alternate hosts",
    ],
    organic: [
      "Spray neem oil (0.5%) targeting growing tips",
      "Apply Verticillium / Beauveria formulations",
      "Encourage predatory mites (Amblyseius spp.)",
      "Wash/rogue severely infested plants",
    ],
    chemical: [
      "Dicofol 18.5 EC (where still permitted)",
      "Spiromesifen 22.9 SC",
      "Fenazaquin 10 EC",
      "Wettable sulphur sprays as per local recommendation",
    ],
  },
  "chilli-zinc-deficiency": {
    name: "Zinc Deficiency (Chilli)",
    scientificName: "Nutrient deficiency (Zn)",
    summary:
      "Zinc shortage in chilli causes small, chlorotic leaves, shortened internodes and poor fruit set, especially in sandy or high-pH soils.",
    symptoms: [
      "Small, narrow leaves with interveinal chlorosis (little-leaf)",
      "Shortened internodes giving a rosetted appearance",
      "Bronze/brown patches on older leaves in severe cases",
      "Poor flowering and fruit setting",
    ],
    prevention: [
      "Apply zinc sulphate basally based on soil test",
      "Avoid excess phosphorus that induces zinc lock-up",
      "Correct high pH with organic matter additions",
      "Use balanced fertilization; do not skip micronutrients",
    ],
    organic: [
      "Apply zinc-enriched FYM/compost",
      "Foliar spray of zinc sulphate with lime (neutralised spray)",
      "Use fermented micronutrient extracts (prepared with ZnSO4)",
      "Improve soil organic matter to release locked zinc",
    ],
    chemical: [
      "Zinc sulphate heptahydrate — soil application",
      "Zinc sulphate foliar spray (0.5%) for correction",
      "Chelated zinc (Zn-EDTA) foliar feeds",
      "Zinc oxide / basic zinc sulphate suspensions per label",
    ],
  },
};
