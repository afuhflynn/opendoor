import type { EducationLevel } from "../contracts/profile";

export function stripDiacritics(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function normalizeText(value: string) {
  return stripDiacritics(value)
    .toLowerCase()
    .replace(/[’']/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function tokenize(value: string) {
  return normalizeText(value).split(" ").filter(Boolean);
}

const COUNTRY_ALIASES: Record<string, string> = {
  // African countries and common nationality variants
  cameroon: "cameroon",
  cameroonian: "cameroon",
  cameroun: "cameroon",
  camerounais: "cameroon",
  nigeria: "nigeria",
  nigerian: "nigeria",
  ghana: "ghana",
  ghanaian: "ghana",
  kenya: "kenya",
  kenyan: "kenya",
  "south africa": "south africa",
  "south african": "south africa",
  rsa: "south africa",
  ethiopia: "ethiopia",
  ethiopian: "ethiopia",
  rwanda: "rwanda",
  rwandan: "rwanda",
  uganda: "uganda",
  ugandan: "uganda",
  tanzania: "tanzania",
  tanzanian: "tanzania",
  senegal: "senegal",
  senegalese: "senegal",
  "ivory coast": "cote d ivoire",
  "cote d ivoire": "cote d ivoire",
  "cote divoire": "cote d ivoire",
  "côte d’ivoire": "cote d ivoire",
  "côte d'ivoire": "cote d ivoire",
  ivorian: "cote d ivoire",
  egypt: "egypt",
  egyptian: "egypt",
  morocco: "morocco",
  moroccan: "morocco",
  tunisia: "tunisia",
  tunisian: "tunisia",
  algeria: "algeria",
  algerian: "algeria",
  zimbabwe: "zimbabwe",
  zimbabwean: "zimbabwe",
  zambia: "zambia",
  zambian: "zambia",
  botswana: "botswana",
  batswana: "botswana",
  namibia: "namibia",
  namibian: "namibia",
  mozambique: "mozambique",
  mozambican: "mozambique",
  angola: "angola",
  angolan: "angola",
  benin: "benin",
  beninese: "benin",
  burkina: "burkina faso",
  "burkina faso": "burkina faso",
  burkinabe: "burkina faso",
  mali: "mali",
  malian: "mali",
  niger: "niger",
  nigerien: "niger",
  chad: "chad",
  chadian: "chad",
  "dr congo": "democratic republic of the congo",
  drc: "democratic republic of the congo",
  "democratic republic of congo": "democratic republic of the congo",
  "democratic republic of the congo": "democratic republic of the congo",
  congolese: "democratic republic of the congo",
  gabon: "gabon",
  gabonese: "gabon",
  togo: "togo",
  togolese: "togo",
  "sierra leone": "sierra leone",
  "sierra leonean": "sierra leone",
  liberia: "liberia",
  liberian: "liberia",
  gambia: "gambia",
  gambian: "gambia",
  guinea: "guinea",
  guinean: "guinea",
  "equatorial guinea": "equatorial guinea",
  madagascar: "madagascar",
  malagasy: "madagascar",
  mauritius: "mauritius",
  mauritian: "mauritius",
  somalia: "somalia",
  somali: "somalia",
  sudan: "sudan",
  sudanese: "sudan",
  "south sudan": "south sudan",
  "south sudanese": "south sudan",
  libya: "libya",
  libyan: "libya",
  lesotho: "lesotho",
  basotho: "lesotho",
  eswatini: "eswatini",
  swaziland: "eswatini",
  malawi: "malawi",
  malawian: "malawi",
  central: "central african republic",
  "central african republic": "central african republic",
  "central african": "central african republic",
  // Common global destinations
  "united states": "united states",
  "united states of america": "united states",
  usa: "united states",
  us: "united states",
  american: "united states",
  "united kingdom": "united kingdom",
  uk: "united kingdom",
  britain: "united kingdom",
  british: "united kingdom",
  england: "united kingdom",
  english: "united kingdom",
  canada: "canada",
  canadian: "canada",
  germany: "germany",
  german: "germany",
  france: "france",
  french: "france",
  netherlands: "netherlands",
  dutch: "netherlands",
  switzerland: "switzerland",
  swiss: "switzerland",
  sweden: "sweden",
  swedish: "sweden",
  norway: "norway",
  norwegian: "norway",
  denmark: "denmark",
  danish: "denmark",
  ireland: "ireland",
  irish: "ireland",
  india: "india",
  indian: "india",
  china: "china",
  chinese: "china",
  japan: "japan",
  japanese: "japan",
  brazil: "brazil",
  brazilian: "brazil",
  australia: "australia",
  australian: "australia",
  "south korea": "south korea",
  korean: "south korea",
  "united arab emirates": "united arab emirates",
  uae: "united arab emirates",
  emirati: "united arab emirates",
  qatar: "qatar",
  qatari: "qatar",
  "saudi arabia": "saudi arabia",
  saudi: "saudi arabia",
  turkey: "turkey",
  turkish: "turkey",
  turkiye: "turkey",
};

export function normalizeCountry(value: string | undefined | null) {
  if (!value) return "";
  const key = normalizeText(value);
  if (!key) return "";
  return COUNTRY_ALIASES[key] ?? key;
}

export function countriesMatch(
  a: string | undefined | null,
  b: string | undefined | null,
) {
  const left = normalizeCountry(a);
  const right = normalizeCountry(b);
  return Boolean(left && right && left === right);
}

const AFRICAN_COUNTRIES = new Set([
  "algeria",
  "angola",
  "benin",
  "botswana",
  "burkina faso",
  "burundi",
  "cameroon",
  "cape verde",
  "central african republic",
  "chad",
  "comoros",
  "cote d ivoire",
  "democratic republic of the congo",
  "djibouti",
  "egypt",
  "equatorial guinea",
  "eritrea",
  "eswatini",
  "ethiopia",
  "gabon",
  "gambia",
  "ghana",
  "guinea",
  "guinea bissau",
  "kenya",
  "lesotho",
  "liberia",
  "libya",
  "madagascar",
  "malawi",
  "mali",
  "mauritania",
  "mauritius",
  "morocco",
  "mozambique",
  "namibia",
  "niger",
  "nigeria",
  "rwanda",
  "sao tome and principe",
  "senegal",
  "seychelles",
  "sierra leone",
  "somalia",
  "south africa",
  "south sudan",
  "sudan",
  "tanzania",
  "togo",
  "tunisia",
  "uganda",
  "zambia",
  "zimbabwe",
]);

export function isAfricanCountry(normalizedCountry: string) {
  return AFRICAN_COUNTRIES.has(normalizedCountry);
}

const EDUCATION_ALIASES: Record<string, EducationLevel> = {
  secondary: "secondary",
  "high school": "secondary",
  highschool: "secondary",
  "secondary school": "secondary",
  baccalaureate: "secondary",
  bac: "secondary",
  undergraduate: "undergraduate",
  undergrad: "undergraduate",
  bachelor: "undergraduate",
  bachelors: "undergraduate",
  "bachelor s": "undergraduate",
  "bachelor s degree": "undergraduate",
  bsc: "undergraduate",
  ba: "undergraduate",
  "first degree": "undergraduate",
  postgraduate: "postgraduate",
  postgrad: "postgraduate",
  masters: "postgraduate",
  master: "postgraduate",
  msc: "postgraduate",
  ma: "postgraduate",
  mba: "postgraduate",
  "master s": "postgraduate",
  graduate: "graduate",
  phd: "graduate",
  doctorate: "graduate",
  doctoral: "graduate",
  "doctor of philosophy": "graduate",
  other: "other",
};

export function normalizeEducationLevel(
  value: string | undefined | null,
): EducationLevel | undefined {
  if (!value) return undefined;
  const key = normalizeText(value);
  if (!key) return undefined;
  return EDUCATION_ALIASES[key];
}

const EDUCATION_RANK: Record<EducationLevel, number> = {
  secondary: 0,
  undergraduate: 1,
  postgraduate: 2,
  graduate: 3,
  other: -1,
};

export function educationRank(level: EducationLevel | undefined) {
  return level ? EDUCATION_RANK[level] : -1;
}

const CATEGORY_ALIASES: Record<string, string> = {
  scholarship: "scholarship",
  scholarships: "scholarship",
  fellowship: "fellowship",
  fellowships: "fellowship",
  grant: "grant",
  grants: "grant",
  funding: "grant",
  internship: "internship",
  internships: "internship",
  hackathon: "hackathon",
  hackathons: "hackathon",
  accelerator: "accelerator",
  accelerators: "accelerator",
  incubation: "accelerator",
  incubator: "accelerator",
  competition: "competition",
  competitions: "competition",
  challenge: "competition",
  award: "competition",
  awards: "competition",
  conference: "conference",
  conferences: "conference",
  summit: "conference",
  job: "job",
  jobs: "job",
  employment: "job",
  other: "other",
};

export function normalizeCategory(value: string | undefined | null) {
  if (!value) return "";
  const key = normalizeText(value).replace(/\s+/g, " ");
  return CATEGORY_ALIASES[key] ?? key;
}

const FUNDING_ALIASES: Record<string, string> = {
  "fully funded": "fully_funded",
  fully_funded: "fully_funded",
  "full funding": "fully_funded",
  "full scholarship": "fully_funded",
  "fully funded scholarship": "fully_funded",
  "partially funded": "partially_funded",
  partially_funded: "partially_funded",
  "partial funding": "partially_funded",
  "partial scholarship": "partially_funded",
  paid: "paid",
  stipend: "paid",
  stipended: "paid",
  salaried: "paid",
  salary: "paid",
  "paid internship": "paid",
  unpaid: "unpaid",
  volunteer: "unpaid",
  "unpaid internship": "unpaid",
  unknown: "unknown",
};

export function normalizeFunding(value: string | undefined | null) {
  if (!value) return "unknown";
  const key = normalizeText(value);
  return FUNDING_ALIASES[key] ?? "unknown";
}

export function normalizeWorkMode(value: string | undefined | null) {
  if (!value) return "";
  const key = normalizeText(value);
  if (key === "remote" || key === "online" || key === "virtual")
    return "remote";
  if (key === "hybrid") return "hybrid";
  if (key === "onsite" || key === "on site" || key === "in person")
    return "onsite";
  return key;
}

export function parseDate(
  value: string | number | Date | undefined | null,
): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }
  if (value instanceof Date) {
    const time = value.getTime();
    return Number.isFinite(time) ? time : undefined;
  }
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function calculateAge(
  dateOfBirth: string | number | Date | undefined | null,
  at: string | number | Date = Date.now(),
) {
  const dob = parseDate(dateOfBirth);
  const atTime = parseDate(at);
  if (dob === undefined || atTime === undefined) return undefined;
  const birth = new Date(dob);
  const target = new Date(atTime);
  if (birth.getTime() > target.getTime()) return undefined;
  let age = target.getUTCFullYear() - birth.getUTCFullYear();
  const monthDiff = target.getUTCMonth() - birth.getUTCMonth();
  if (
    monthDiff < 0 ||
    (monthDiff === 0 && target.getUTCDate() < birth.getUTCDate())
  ) {
    age -= 1;
  }
  return age >= 0 ? age : undefined;
}

export function daysUntil(
  target: string | number | Date | undefined | null,
  from: string | number | Date = Date.now(),
) {
  const targetTime = parseDate(target);
  const fromTime = parseDate(from);
  if (targetTime === undefined || fromTime === undefined) return undefined;
  return Math.ceil((targetTime - fromTime) / (24 * 60 * 60 * 1000));
}

export function normalizeFieldOfStudy(value: string | undefined | null) {
  return normalizeText(value ?? "");
}

const STEM_FIELD_TOKENS = [
  "science",
  "sciences",
  "technology",
  "engineering",
  "mathematics",
  "maths",
  "math",
  "computer",
  "computing",
  "informatics",
  "data",
  "statistics",
  "physics",
  "chemistry",
  "biology",
  "biotechnology",
  "agriculture",
  "medicine",
  "health",
];

export function fieldMatches(
  userField: string | undefined | null,
  acceptedFields: readonly string[],
) {
  const normalizedUser = normalizeFieldOfStudy(userField);
  if (!normalizedUser) return false;
  const accepted = acceptedFields
    .map((field) => normalizeFieldOfStudy(field))
    .filter(Boolean);
  if (accepted.length === 0) return true;
  if (accepted.some((field) => field === "any" || field === "all")) return true;

  const userTokens = normalizedUser.split(" ");
  for (const requirement of accepted) {
    if (requirement === "stem") {
      if (userTokens.some((token) => STEM_FIELD_TOKENS.includes(token))) {
        return true;
      }
      continue;
    }
    if (normalizedUser === requirement) return true;
    if (
      normalizedUser.includes(requirement) ||
      requirement.includes(normalizedUser)
    ) {
      return true;
    }
    const requirementTokens = requirement.split(" ").filter(Boolean);
    if (
      requirementTokens.length > 1 &&
      requirementTokens.every((token) => userTokens.includes(token))
    ) {
      return true;
    }
  }
  return false;
}
