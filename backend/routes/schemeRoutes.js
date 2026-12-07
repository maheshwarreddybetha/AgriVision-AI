const SCHEME_TAGS = {
  FULL: "Fully Eligible",
  LOCATION: "Location Specific",
  ACTION: "Requires Action",
};

const NATIONAL_SCHEMES = [
  {
    id: "pm-kisan",
    name: "PM-KISAN Samman Nidhi",
    level: "National",
    summary:
      "Income-support scheme for eligible landholding farmer families. Land records, family details, and exclusion rules are checked by the authorities.",
    documents: [
      { id: "aadhaar", label: "Aadhaar card", required: true },
      { id: "land-record", label: "Land ownership record / Pattadar Passbook", required: true },
      { id: "bank", label: "Bank account details linked to Aadhaar", required: true },
      { id: "mobile", label: "Mobile number for verification", required: false },
    ],
    steps: [
      "Check the latest PM-KISAN eligibility and exclusion rules on the official portal.",
      "Complete farmer registration and e-KYC using the official PM-KISAN service.",
      "Submit or correct land-record and bank details through the designated state or district office.",
      "Track the application and resolve any verification or payment status requests.",
    ],
    verifyUrl: "https://pmkisan.gov.in/",
  },
  {
    id: "pmfby",
    name: "PM Fasal Bima Yojana (PMFBY)",
    level: "National",
    summary:
      "Crop insurance is available only for notified crops, areas, and seasons. Check the current notification before applying.",
    documents: [
      { id: "aadhaar", label: "Aadhaar card", required: true },
      { id: "land-record", label: "Land record or valid cultivation/lease proof", required: true },
      { id: "bank", label: "Bank account details", required: true },
      { id: "sowing", label: "Sowing certificate or crop declaration, if requested", required: true },
    ],
    steps: [
      "Confirm that your crop, district, and season are notified for insurance.",
      "Check the enrolment window and premium through an authorized bank, insurer, or official portal.",
      "Submit the crop and land details with the requested documents before the deadline.",
      "Keep the application receipt and follow the insurer's instructions if a loss is reported.",
    ],
    verifyUrl: "https://pmfby.gov.in/",
  },
  {
    id: "smam",
    name: "Sub-Mission on Agricultural Mechanization (SMAM)",
    level: "National",
    summary:
      "Mechanization assistance may be available for eligible equipment, farmer groups, and categories under current state targets.",
    documents: [
      { id: "aadhaar", label: "Aadhaar card", required: true },
      { id: "land-record", label: "Land record or farmer-group registration", required: true },
      { id: "bank", label: "Bank account details", required: true },
      { id: "quotation", label: "Equipment quotation from an approved supplier", required: true },
    ],
    steps: [
      "Ask the district agriculture office which equipment and applicant categories are currently supported.",
      "Check the state application window, subsidy ceiling, and approved supplier list.",
      "Apply and obtain written approval before purchasing equipment.",
      "Submit the invoice, installation evidence, and bank details as directed by the department.",
    ],
    verifyUrl: "https://agrimachinery.nic.in/",
  },
  {
    id: "pmksy-micro-irrigation",
    name: "PMKSY — Per Drop More Crop",
    level: "National / State administered",
    summary:
      "Micro-irrigation assistance is administered through state programmes; availability and rates depend on local rules and funds.",
    documents: [
      { id: "aadhaar", label: "Aadhaar card", required: true },
      { id: "land-record", label: "Land record / Pattadar Passbook", required: true },
      { id: "bank", label: "Bank account details", required: true },
      { id: "water", label: "Water source and proposed system details", required: true },
    ],
    steps: [
      "Contact the district horticulture or agriculture office to check current local eligibility.",
      "Obtain a quotation from an approved micro-irrigation supplier.",
      "Apply for approval before installation and keep the acknowledgement.",
      "Complete inspection and claim steps required by the state department.",
    ],
    verifyUrl: "https://pmksy.gov.in/",
  },
];

const STATE_SCHEMES = [
  {
    id: "telangana-rythu-bharosa",
    state: "Telangana",
    name: "Telangana Rythu Bharosa",
    level: "State",
    summary:
      "State farmer-support programme. Current eligibility, land-record rules, and payment terms must be confirmed with Telangana authorities.",
    documents: [
      { id: "aadhaar", label: "Aadhaar card", required: true },
      { id: "land-record", label: "Pattadar Passbook / updated land record", required: true },
      { id: "bank", label: "Bank account details", required: true },
    ],
    steps: [
      "Confirm the current programme rules and application process with the local agriculture office.",
      "Check that land records and farmer details are current in the state system.",
      "Submit requested documents through the official channel or designated local office.",
      "Retain the acknowledgement and follow up on any verification request.",
    ],
    verifyUrl: "https://agri.telangana.gov.in/",
  },
  {
    id: "andhra-annadata",
    state: "Andhra Pradesh",
    name: "Andhra Pradesh farmer income-support programmes",
    level: "State",
    summary:
      "State and centrally supported income assistance may be available. Verify the currently active programme and combined benefit rules locally.",
    documents: [
      { id: "aadhaar", label: "Aadhaar card", required: true },
      { id: "land-record", label: "Land or cultivation record", required: true },
      { id: "bank", label: "Bank account details", required: true },
    ],
    steps: [
      "Ask the village or mandal agriculture office which income-support programme is currently active.",
      "Confirm how state assistance interacts with PM-KISAN and check exclusions.",
      "Update land, Aadhaar, and bank records with the designated office.",
      "Track the application through the official state channel.",
    ],
    verifyUrl: "https://apagrisnet.gov.in/",
  },
  {
    id: "maharashtra-namo-shetkari",
    state: "Maharashtra",
    name: "Namo Shetkari Mahasanman Nidhi",
    level: "State",
    summary:
      "State income-support programme linked to farmer records and PM-KISAN status. Confirm current eligibility and enrolment status.",
    documents: [
      { id: "aadhaar", label: "Aadhaar card", required: true },
      { id: "land-record", label: "Updated land record", required: true },
      { id: "bank", label: "Aadhaar-linked bank account", required: true },
      { id: "pm-kisan", label: "PM-KISAN registration/status", required: false },
    ],
    steps: [
      "Check current state eligibility and PM-KISAN linkage through an official channel.",
      "Correct land, Aadhaar, and bank details if any records do not match.",
      "Contact the taluka agriculture office for unresolved registration or payment issues.",
      "Keep application and grievance references for follow-up.",
    ],
    verifyUrl: "https://krishi.maharashtra.gov.in/",
  },
];

function normalizeText(value) {
  return typeof value === "string" ? value.trim().toLocaleLowerCase("en-IN") : "";
}

function getFarmerLocation(farmer) {
  if (farmer?.farmLocation && typeof farmer.farmLocation === "object") {
    return farmer.farmLocation;
  }
  try {
    const location = JSON.parse(farmer?.farm_location || "{}");
    return location && typeof location === "object" && !Array.isArray(location)
      ? location
      : {};
  } catch {
    return {};
  }
}

function getSchemeStatus(scheme, { state, district, crop, landArea }) {
  const hasLocation = Boolean(state && district);
  const hasArea = Number.isFinite(landArea) && landArea > 0;
  if (scheme.state && normalizeText(scheme.state) !== normalizeText(state)) {
    return null;
  }
  if (scheme.id === "pm-kisan") {
    return hasArea && hasLocation
      ? {
          tag: SCHEME_TAGS.FULL,
          reason:
            "Your saved location and declared land area match the basic profile checks. Official land-record verification and exclusion rules still apply.",
        }
      : {
          tag: SCHEME_TAGS.ACTION,
          reason: "Add your farm area and complete official eligibility checks.",
        };
  }
  if (scheme.id === "pmfby") {
    return hasLocation && crop
      ? {
          tag: SCHEME_TAGS.LOCATION,
          reason:
            "Crop insurance is district-, crop-, and season-specific. Confirm that your crop and village are notified for the current season.",
        }
      : {
          tag: SCHEME_TAGS.ACTION,
          reason: "Select a crop and add your district to check local notifications.",
        };
  }
  if (scheme.state) {
    return {
      tag: SCHEME_TAGS.LOCATION,
      reason:
        "Your saved state matches this programme. District coverage, current rules, and official verification are still required.",
    };
  }
  if (scheme.id === "pmksy-micro-irrigation" && hasLocation) {
    return {
      tag: SCHEME_TAGS.LOCATION,
      reason:
        "Availability and subsidy rates are set by state and district authorities; confirm local allocations before purchasing.",
    };
  }
  return {
    tag: SCHEME_TAGS.ACTION,
    reason: hasArea
      ? "Confirm current state targets, applicant category, and approval requirements before purchasing."
      : "Add your farm area and check the current state application window.",
  };
}

function presentScheme(scheme, context) {
  const status = getSchemeStatus(scheme, context);
  if (!status) return null;
  return {
    id: scheme.id,
    name: scheme.name,
    level: scheme.level,
    summary: scheme.summary,
    eligibilityTag: status.tag,
    eligibilityReason: status.reason,
    documents: scheme.documents,
    steps: scheme.steps,
    verifyUrl: scheme.verifyUrl,
    preliminary: true,
  };
}

function registerSchemeRoutes(app, { requireFarmer } = {}) {
  if (typeof requireFarmer !== "function") {
    throw new Error("Scheme routes require farmer session middleware.");
  }

  app.get("/api/schemes", requireFarmer, (req, res) => {
    const savedLocation = getFarmerLocation(req.farmer);
    const state = String(req.query?.state || savedLocation.state || "").trim();
    const district = String(
      req.query?.district || savedLocation.district || ""
    ).trim();
    const crop = String(req.query?.crop || "").trim().slice(0, 60);
    const rawArea = req.query?.landArea;
    const landArea =
      rawArea === undefined || rawArea === ""
        ? null
        : Number(rawArea);
    if (
      landArea !== null &&
      (!Number.isFinite(landArea) || landArea < 0 || landArea > 100000)
    ) {
      return res.status(400).json({
        success: false,
        message: "Farm area must be a valid value between 0 and 100000 acres.",
      });
    }

    const context = { state, district, crop, landArea };
    const schemes = [
      ...NATIONAL_SCHEMES,
      ...STATE_SCHEMES.filter(
        (scheme) => normalizeText(scheme.state) === normalizeText(state)
      ),
    ]
      .map((scheme) => presentScheme(scheme, context))
      .filter(Boolean);

    return res.json({
      success: true,
      location: {
        state,
        district,
        source:
          req.query?.state || req.query?.district
            ? "selected-farm"
            : "saved-profile",
      },
      landArea,
      crop,
      schemes,
      notice:
        "Eligibility results are preliminary guidance, not approval. Scheme rules, notified areas, deadlines, and funding can change; confirm with the official portal or local agriculture office.",
    });
  });
}

module.exports = {
  NATIONAL_SCHEMES,
  SCHEME_TAGS,
  STATE_SCHEMES,
  getFarmerLocation,
  getSchemeStatus,
  registerSchemeRoutes,
};
