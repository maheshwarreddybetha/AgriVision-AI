const postalRecords = require("india-pincode-lookup/pincodes.json");

const REVERSE_CACHE_MS = 24 * 60 * 60 * 1000;
const reverseCache = new Map();
let reverseQueue = Promise.resolve();
let lastReverseRequestAt = 0;

// Used to separate legacy pre-2016 Andhra Pradesh postal records from Telangana
const TELANGANA_DISTRICTS = new Set([
  "adilabad",
  "hyderabad",
  "k.v.rangareddy",
  "karim nagar",
  "khammam",
  "mahabub nagar",
  "medak",
  "nalgonda",
  "nizamabad",
  "warangal",
]);

const TELANGANA_33 = {
  "Adilabad": ["Adilabad Rural", "Adilabad Urban", "Bazarhatnoor", "Bela", "Boath", "Gadiguda", "Gudihathnoor", "Ichoda", "Indervelly", "Jainath", "Mavala", "Narnoor", "Neradigonda", "Sirikonda", "Talamadugu", "Tamsi", "Utnoor"],
  "Bhadradri Kothagudem": ["Allapalli", "Annapureddipalli", "Aswaraopeta", "Aswapuram", "Bhadrachalam", "Burgampahad", "Chandrugonda", "Cherla", "Chunchupalli", "Dammapeta", "Dummugudem", "Gundala", "Julurpad", "Karakagudem", "Kothagudem", "Laxmidevipalli", "Manuguru", "Mulakalapalli", "Palwancha", "Pinapaka", "Sujathanagar", "Tekulapalli", "Yellandu"],
  "Hanumakonda": ["Atmakur", "Bheemadevarpalle", "Damera", "Dharmasagar", "Elkathurthy", "Hanamkonda", "Hasanparthy", "Inavole", "Kamalapur", "Kazipet", "Nadikuda", "Parkal", "Shayampet", "Velair"],
  "Hyderabad": ["Amberpet", "Ameerpet", "Asifnagar", "Bahadurpura", "Bandlaguda", "Charminar", "Golconda", "Himayathnagar", "Khairatabad", "Marredpally", "Musheerabad", "Nampally", "Saidabad", "Secunderabad", "Shaikpet", "Tirumalagiri"],
  "Jagtial": ["Beerpur", "Buggaram", "Dharmapuri", "Gollapalli", "Ibrahimpatnam", "Jagtial", "Jagtial Rural", "Kathlapur", "Kodimial", "Korutla", "Mallapur", "Mallial", "Medipalli", "Metpalli", "Pegadapalli", "Raikal", "Sarangapur", "Velgatoor"],
  "Jangaon": ["Bachannapeta", "Chilpur", "Devaruppula", "Ghanpur Station", "Jangaon", "Kodakandla", "Lingalaghanpur", "Narmetta", "Palakurthi", "Raghunathpalle", "Tarigoppula", "Zaffergadh"],
  "Jayashankar Bhupalpally": ["Bhupalpally", "Chityal", "Ghanpur Mulug", "Kataram", "Mahadevpur", "Malharrao", "Maha Mutharam", "Mogullapally", "Palimela", "Regonda", "Tekumatla"],
  "Jogulamba Gadwal": ["Alampur", "Dharoor", "Gadwal", "Gattu", "Ieeja", "Itikyal", "Kaloor Timmanadoddi", "Maldakal", "Manopad", "Rajoli", "Undavelly", "Waddepally"],
  "Kamareddy": ["Banswada", "Bhiknoor", "Bibipet", "Bichkunda", "Birkoor", "Domakonda", "Gandhari", "Jukkal", "Kamareddy", "Lingampet", "Machareddy", "Madnoor", "Nagireddypet", "Nasrullabad", "Nizamsagar", "Pedda Kodapgal", "Pitlam", "Rajampet", "Ramareddy", "Sadashivanagar", "Tadwai", "Yellareddy"],
  "Karimnagar": ["Chigurumamidi", "Choppadandi", "Ellandakunta", "Gangadhara", "Ganneruvaram", "Huzurabad", "Jammikunta", "Karimnagar", "Karimnagar Rural", "Kothapally", "Manakondur", "Ramadugu", "Saidapur", "Shankarapatnam", "Thimmapur", "Veenavanka"],
  "Khammam": ["Bonakal", "Chintakani", "Enkoor", "Kallur", "Kamepalli", "Khammam Rural", "Khammam Urban", "Konijerla", "Kusumanchi", "Madhira", "Mudigonda", "Nelakondapalli", "Penuballi", "Raghunadhapalem", "Sathupalli", "Singareni", "Thallada", "Thirumalayapalem", "Vemsoor", "Wyra", "Yerrupalem"],
  "Kumuram Bheem Asifabad": ["Asifabad", "Bejjur", "Chintalamanepally", "Dahegaon", "Jainoor", "Kagaznagar", "Kerameri", "Kouthala", "Lingapur", "Penchikalpet", "Rebbena", "Sirpur T", "Sirpur U", "Tiryani", "Wankidi"],
  "Mahabubabad": ["Bayyaram", "Chinnagudur", "Danthalapally", "Dornakal", "Gangaram", "Garla", "Gudur", "Kesamudram", "Kothaguda", "Kuravi", "Mahabubabad", "Maripeda", "Narsimhulapet", "Nellikudur", "Peddavangara", "Thorrur"],
  "Mahabubnagar": ["Addakal", "Balanagar", "Bhoothpur", "Chinnachintakunta", "Devarkadra", "Gandeed", "Hanwada", "Jadcherla", "Koilkonda", "Mahabubnagar Rural", "Mahabubnagar Urban", "Midjil", "Mohammadabad", "Moosapet", "Nawabpet", "Rajapur"],
  "Mancherial": ["Bellampalli", "Bheemaram", "Bheemini", "Chennur", "Dandepally", "Hajipur", "Jaipur", "Jannaram", "Kannepally", "Kasipet", "Kotapally", "Luxettipet", "Mancherial", "Mandamarri", "Naspur", "Nennal", "Tandur", "Vemanpally"],
  "Medak": ["Alladurg", "Chegunta", "Chilipched", "Haveli Ghanpur", "Kowdipally", "Kulcharam", "Manoharabad", "Masaipet", "Medak", "Narsapur", "Narsingi", "Nizampet", "Papannapet", "Ramayampet", "Regode", "Shankarampet A", "Shankarampet R", "Shivampet", "Tekmal", "Toopran", "Yeldurthy"],
  "Medchal-Malkajgiri": ["Alwal", "Bachupally", "Balanagar", "Dundigal Gandimaisamma", "Ghatkesar", "Kapra", "Keesara", "Kukatpally", "Malkajgiri", "Medchal", "Medipally", "Muduchinthalapally", "Quthbullapur", "Shamirpet", "Uppal"],
  "Mulugu": ["Eturunagaram", "Govindaraopet", "Kannaigudem", "Mangapet", "Mulugu", "Tadvai", "Venkatapur", "Venkatapuram", "Wazeedu"],
  "Nagarkurnool": ["Achampet", "Amrabad", "Balmoor", "Bijinapally", "Charakonda", "Kalwakurthy", "Kodair", "Kollapur", "Lingal", "Nagarkurnool", "Padara", "Peddakothapally", "Pentlavelli", "Tadoor", "Telkapally", "Thimmajipet", "Uppununthala", "Urkonda", "Vangoor", "Veldanda"],
  "Nalgonda": ["Adavidevulapally", "Anumula", "Chandampet", "Chandur", "Chintapally", "Chityal", "Dameracherla", "Devarakonda", "Gundlapally", "Gurrampode", "Kanagal", "Kattangur", "Kethepally", "Kondamallepally", "Madugulapally", "Marriguda", "Miryalaguda", "Munugode", "Nakrekal", "Nalgonda", "Nampally", "Narketpally", "Neredugomma", "Nidamanoor", "P.A.Pally", "Peddavoora", "Shaligouraram", "Thipparthy", "Tirumalagiri Sagar", "Vemulapally"],
  "Narayanpet": ["Damargidda", "Dhanwada", "Kosgi", "Krishna", "Maddur", "Maganoor", "Makthal", "Marikal", "Narayanpet", "Narva", "Utkoor"],
  "Nirmal": ["Basar", "Bhainsa", "Dasturabad", "Dilawarpur", "Kaddam Peddur", "Khanapur", "Kubeer", "Kuntala", "Laxmanchanda", "Lokeswaram", "Mamda", "Mudhole", "Narsapur G", "Nirmal", "Nirmal Rural", "Pembi", "Sarangapur", "Soan", "Tanoor"],
  "Nizamabad": ["Armoor", "Balkonda", "Bheemgal", "Bodhan", "Dharpally", "Dichpally", "Indalwai", "Jakranpally", "Kammarpally", "Kotgiri", "Makloor", "Mendora", "Morthad", "Mugpal", "Mupkal", "Nandipet", "Navipet", "Nizamabad North", "Nizamabad Rural", "Nizamabad South", "Renjal", "Rudrur", "Sirkonda", "Varni", "Velpur", "Yedpally", "Yergatla"],
  "Peddapalli": ["Anthergaon", "Dharmaram", "Eligaid", "Julapalli", "Kamanpur", "Manthani", "Mutharam Manthani", "Odela", "Peddapalli", "Ramagiri", "Ramagundam", "Srirampur", "Sultanabad"],
  "Rajanna Sircilla": ["Boinpally", "Chandurthi", "Ellanthakunta", "Gambhiraopet", "Illanthakunta", "Konaraopet", "Mustabad", "Rudrangi", "Sircilla", "Thangallapally", "Veernapally", "Vemulawada", "Vemulawada Rural", "Yellareddypet"],
  "Ranga Reddy": ["Abdullapurmet", "Amangal", "Balapur", "Chevella", "Chowdergudem", "Farooqnagar", "Gandipet", "Hayathnagar", "Ibrahimpatnam", "Jilled Chowdergudem", "Kadthal", "Kandukur", "Keshampet", "Kondurg", "Kothur", "Madgul", "Maheshwaram", "Manchal", "Moinabad", "Nandigama", "Rajendranagar", "Saroornagar", "Serilingampally", "Shabad", "Shamshabad", "Shankarpally", "Talakondapally", "Yacharam"],
  "Sangareddy": ["Ameenpur", "Andole", "Gummadidala", "Hathnoora", "Jharasangam", "Jinnaram", "Kalher", "Kandi", "Kangti", "Kohir", "Kondapur", "Manoor", "Mogudampally", "Munipally", "Nagalgidda", "Narayankhed", "Nyalkal", "Patancheru", "Pulkal", "Raikode", "Ramchandrapuram", "Sadasivpet", "Sangareddy", "Sirgapoor", "Vatpally", "Zahirabad"],
  "Siddipet": ["Akkannapet", "Bejjanki", "Cheriyal", "Chinnakodur", "Doultabad", "Dubbak", "Gajwel", "Husnabad", "Jagdevpur", "Koheda", "Komuravelly", "Kondapak", "Maddur", "Markook", "Mirdoddi", "Mulugu", "Nangnoor", "Narayanaraopet", "Raipole", "Siddipet Rural", "Siddipet Urban", "Thoguta", "Wargal"],
  "Suryapet": ["Ananthagiri", "Atmakur S", "Chilkur", "Chinthalapalem", "Chivvemla", "Garidepally", "Huzurnagar", "Jajireddygudem", "Kodad", "Maddirala", "Mattampally", "Mellacheruvu", "Mothey", "Munagala", "Nadigudem", "Nagaram", "Neredcherla", "Noothankal", "Palakeedu", "Penpahad", "Suryapet", "Thirumalagiri", "Thungathurthy"],
  "Vikarabad": ["Bantwaram", "Basheerabad", "Bomraspet", "Dharur", "Doma", "Doulthabad", "Kodangal", "Kotepally", "Kulkacherla", "Marpally", "Mominpet", "Nawabpet", "Pargi", "Peddemul", "Pudur", "Tandur", "Vikarabad", "Yelal"],
  "Wanaparthy": ["Amarchinta", "Atmakur", "Chinnambavi", "Ghanpur", "Gopalpet", "Kothakota", "Madanapur", "Pangal", "Pebbair", "Peddamandadi", "Revally", "Srirangapur", "Veepangandla", "Wanaparthy"],
  "Warangal": ["Chennaraopet", "Duggondi", "Geesugonda", "Khanapur", "Khila Warangal", "Nallabelly", "Narsampet", "Nekkonda", "Parvathagiri", "Raiparthy", "Sangem", "Warangal", "Wardhannapet"],
  "Yadadri Bhuvanagiri": ["Addagudur", "Alair", "Atmakur M", "Bibinagar", "Bhongir", "Bommalaramaram", "Choutuppal", "Gundala", "Mothkur", "Motakondur", "Narayanpur", "Pochampally", "Rajapet", "Ramannapet", "Thurkapally", "Valigonda", "Yadagirigutta"],
};

function clean(value) {
  return String(value || "").trim();
}

function samePlace(left, right) {
  return clean(left).toLocaleLowerCase() === clean(right).toLocaleLowerCase();
}

function uniqueSorted(values) {
  return [...new Set(values.map(clean).filter(Boolean))]
    .sort((left, right) => left.localeCompare(right));
}

function displayStateName(value) {
  if (samePlace(value, "Pondicherry")) return "Puducherry";
  return clean(value).toLocaleLowerCase().replace(/\b[a-z]/g, (letter) =>
    letter.toLocaleUpperCase()
  );
}

function belongsToState(row, state) {
  const district = clean(row.districtName).toLocaleLowerCase();
  const legacyAndhraRecord = samePlace(row.stateName, "Andhra Pradesh");
  if (samePlace(state, "Telangana")) {
    return legacyAndhraRecord && TELANGANA_DISTRICTS.has(district);
  }
  if (samePlace(state, "Andhra Pradesh")) {
    return legacyAndhraRecord && !TELANGANA_DISTRICTS.has(district);
  }
  if (samePlace(state, "Puducherry")) {
    return samePlace(row.stateName, "Pondicherry");
  }
  return samePlace(row.stateName, state);
}

function indiaLocationOptions({ level, state, district, block }) {
  if (samePlace(state, "Telangana")) {
    if (level === "district") {
      return Object.keys(TELANGANA_33).sort((a, b) => a.localeCompare(b));
    }
    if (level === "block") {
      const match = Object.keys(TELANGANA_33).find((d) => samePlace(d, district));
      if (match) {
        return [...TELANGANA_33[match]].sort((a, b) => a.localeCompare(b));
      }
    }
    if (level === "village" && block) {
      // Search across all Telangana postal records by mandal/taluk name
      // (ignores outdated pre-2016 district names like Nalgonda vs Suryapet)
      const telanganaRows = postalRecords.filter((row) =>
        belongsToState(row, "Telangana")
      );
      const blockMatches = telanganaRows.filter((row) =>
        samePlace(row.taluk, block)
      );
      if (blockMatches.length > 0) {
        return uniqueSorted(
          blockMatches.map((row) =>
            clean(row.officeName).replace(/\s+(?:B\.O|S\.O|H\.O)$/i, "")
          )
        );
      }
    }
  }

  let records = postalRecords;
  if (state) {
    records = records.filter((row) => belongsToState(row, state));
  }
  if (district) {
    records = records.filter((row) => samePlace(row.districtName, district));
  }
  if (block) {
    records = records.filter((row) => samePlace(row.taluk, block));
  }

  if (level === "state") {
    const states = uniqueSorted(
      postalRecords.map((row) => displayStateName(row.stateName))
    ).filter((name) => name !== "Andhra Pradesh");
    return uniqueSorted([...states, "Andhra Pradesh", "Telangana"]);
  }
  if (level === "district") {
    return uniqueSorted(records.map((row) => row.districtName));
  }
  if (level === "block") {
    return uniqueSorted(records.map((row) => row.taluk));
  }
  if (level === "village") {
    return uniqueSorted(
      records.map((row) =>
        clean(row.officeName).replace(/\s+(?:B\.O|S\.O|H\.O)$/i, "")
      )
    );
  }
  return null;
}

function reverseGeocode(latitude, longitude) {
  const cacheKey = `${latitude.toFixed(4)},${longitude.toFixed(4)}`;
  const cached = reverseCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return Promise.resolve(cached.data);
  }

  const request = reverseQueue.then(async () => {
    const waitMs = Math.max(0, 1000 - (Date.now() - lastReverseRequestAt));
    if (waitMs) {
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }

    lastReverseRequestAt = Date.now();
    const url = new URL("https://nominatim.openstreetmap.org/reverse");
    url.search = new URLSearchParams({
      format: "jsonv2",
      lat: String(latitude),
      lon: String(longitude),
      zoom: "10",
      addressdetails: "1",
    }).toString();

    const response = await fetch(url, {
      headers: {
        "User-Agent": "AYVAM-AI/1.0 (location lookup)",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      throw new Error(`Reverse geocoder returned ${response.status}.`);
    }

    const result = await response.json();
    const data = {
      displayName: String(result.display_name || ""),
      address: result.address || {},
    };
    reverseCache.set(cacheKey, {
      data,
      expiresAt: Date.now() + REVERSE_CACHE_MS,
    });
    return data;
  });

  reverseQueue = request.catch(() => {});
  return request;
}

module.exports = function registerLocationRoutes(app) {
  app.get("/api/locations/india", (req, res) => {
    const level = clean(req.query.level);
    if (!["state", "district", "block", "village"].includes(level)) {
      return res.status(400).json({
        success: false,
        message: "Choose a valid location level.",
      });
    }

    const state = clean(req.query.state);
    const district = clean(req.query.district);
    const block = clean(req.query.block);
    if (level !== "state" && !state) {
      return res.status(400).json({
        success: false,
        message: "Select a state first.",
      });
    }
    if (["block", "village"].includes(level) && !district) {
      return res.status(400).json({
        success: false,
        message: "Select a district first.",
      });
    }
    if (level === "village" && !block) {
      return res.status(400).json({
        success: false,
        message: "Select a mandal or block first.",
      });
    }

    return res.json({
      success: true,
      level,
      options: indiaLocationOptions({ level, state, district, block }),
      source: "India Post office directory, distributed by india-pincode-lookup",
    });
  });

  app.get("/api/locations/reverse", async (req, res) => {
    const latitude = Number(req.query.latitude);
    const longitude = Number(req.query.longitude);
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid latitude and longitude are required.",
      });
    }

    try {
      const location = await reverseGeocode(latitude, longitude);
      return res.json({ success: true, location });
    } catch (error) {
      console.error("Reverse geocoding failed:", error.message);
      return res.status(502).json({
        success: false,
        message: "Unable to look up this location. Please select it manually.",
      });
    }
  });
};
