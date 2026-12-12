import type { StageId } from "./cropCalendar";

export const EN_STAGE_TITLES: Record<StageId, string> = {
  landPrep: "Land Prep & Basal Dose",
  germination: "Germination & Establishment",
  weeding: "Weeding & Intercultivation",
  topDressing: "Top Dressing",
  flowering: "Flowering & Pest Watch",
  harvest: "Harvest",
};

export const EN_TASK_TITLES: Record<string, string> = {
  "landPrep-1": "Plough and level the field",
  "landPrep-2": "Apply basal fertilizer + FYM",
  "landPrep-3": "Prepare seed / nursery",
  "germ-1": "Sow seeds / transplant seedlings",
  "germ-2": "Gap filling and first irrigation",
  "germ-3": "Establishment check",
  "weed-1": "First weeding",
  "weed-2": "Second weeding / intercultivation",
  "weed-3": "Third weeding / intercultivation",
  "top-1": "Apply top dressing (urea)",
  "flower-1": "Flowering watch",
  "flower-2": "Pest and disease monitoring",
  "harvest-1": "Check harvest readiness",
  "harvest-2": "Harvest",
};

export const EN_TASK_DESCS: Record<string, string> = {
  "landPrep-1":
    "Plough once and level the field so water spreads evenly; remove stones and debris.",
  "landPrep-2":
    "Apply the full basal dose of fertilizer and well-rotten farmyard manure before sowing.",
  "landPrep-3":
    "Soak and pre-germinate rice seed; for cotton and chilli raise hardened seedlings in a nursery bed.",
  "germ-1":
    "Sow at recommended spacing or transplant healthy seedlings at the 2-3 leaf stage.",
  "germ-2":
    "Fill gaps with spare seedlings, give light irrigation and check germination percentage.",
  "germ-3": "Confirm a uniform stand; remove weak or overcrowded seedlings.",
  "weed-1":
    "Weed before weed competition reduces early crop growth (around 20-30 days after sowing).",
  "weed-2":
    "Repeat weeding and intercultivate; light earthing-up supports roots.",
  "weed-3": "Keep the field clean through flowering with a final weeding/intercultivation.",
  "top-1":
    "Apply nitrogen top dressing as per soil test/local advice, then irrigate lightly.",
  "flower-1":
    "Walk the field daily during flowering and look for pest signs on leaves and bolls/fruits.",
  "flower-2":
    "Scout regularly, use pheromone traps, and spray only need-based after expert advice.",
  "harvest-1":
    "Assess grain/boll/fruit maturity and arrange labour, bags and transport.",
  "harvest-2":
    "Harvest at maturity: thresh and clean paddy, pick mature cotton bolls or chilli fruits.",
};
