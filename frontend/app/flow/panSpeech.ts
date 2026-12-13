export type Intent = "new" | "reprint" | "bank" | "choose";
export function cardIntent(text: string): Intent | null {
  const s = text.normalize().toLowerCase();
  if (
    /(బ్యాంక|బాంక|డెబిట్|క్రెడిట్|\b(?:bank|debit|credit|atm)).*(కార్డ|card)/.test(
      s,
    )
  )
    return "bank";
  if (
    /పెన్షన్|ఫిర్యాదు|సమస్య|రాలేదు|దిద్దు|మార్పు|correction|complaint|pending|status|not received/i.test(
      s,
    )
  )
    return null;
  const pan =
    /(?:పాన్|ప్యాన్|పాన[ు]?\s*కార్డ|ప్యాన\s*కార్డ|పా(?:మ్?|ం)\s*కా[డర]|\bpan\b|pancard)/i.test(
      s,
    );
  if (!pan) return null;
  if (
    /మళ్ల|మళ్ళ|రీ ప్రింట్|రీప్రింట్|రిప్రింట్|పోయింది|పోగొట్టు|డూప్లికేట్|ఇంకో|మరో|re-?print|lost|duplicate|replacement/.test(
      s,
    )
  )
    return "reprint";
  if (/క[ొు]త్?త|మొదటి|దరఖాస్తు|అప్లై|apply|new|first/.test(s)) return "new";
  return "choose";
}

export const fields = {
  full: ["పూర్తి పేరు", "మీ document లో ఉన్నట్టు పూర్తి పేరు చెప్పండి.", "Full name"],
  postcode: [
    "PIN code",
    "మీ area PIN code లోని ఆరు digits ఒక్కొక్కటిగా చెప్పండి.",
    "Postal PIN code",
  ],
  day: [
    "పుట్టిన రోజు",
    "మీ పుట్టిన తేదీలో day మాత్రమే చెప్పండి.",
    "Day of birth",
  ],
  address: [
    "ఇంటి నంబరు",
    "మీ ఇంటి number లేదా building పేరు చెప్పండి.",
    "House or building",
  ],
  area: ["Area పేరు", "మీ area పేరు చెప్పండి.", "Locality"],
  vehicle: [
    "వాహన నంబరు",
    "Vehicle number లోని letters, digits విడివిడిగా చెప్పండి.",
    "Vehicle number",
  ],
  reference: [
    "Application reference",
    "మీ receipt లో ఉన్న application reference number చెప్పండి.",
    "Application reference",
  ],
  first: [
    "First name",
    "మీ document లో ఉన్నట్టు first name చెప్పండి. English spelling ని సరిచూసుకోండి.",
    "First name",
  ],
  middle: [
    "Middle name",
    "మీ middle name చెప్పండి. లేకపోతే ‘నాకు middle name లేదు’ అనండి.",
    "Middle name",
  ],
  last: [
    "Last name",
    "మీ last name లేదా surname చెప్పండి. Document లోని English spelling చూడండి.",
    "Last name / surname",
  ],
  dob: [
    "పుట్టిన తేదీ",
    "మీ పుట్టిన తేదీ చెప్పండి: day, month, year వరుసగా. Digits ఒక్కొక్కటిగా చెప్పండి.",
    "DD/MM/YYYY",
  ],
  email: [
    "ఈమెయిల్",
    "మీ email address ని అక్షరం అక్షరంగా చెప్పండి. లేదంటే type చేయండి.",
    "Email ID",
  ],
  mobile: [
    "మొబైల్ నంబరు",
    "మీ mobile number లోని 10 digits ఒక్కొక్కటిగా చెప్పండి.",
    "Mobile number",
  ],
  pan: [
    "PAN number",
    "మీ PAN లోని letters, digits విడిగా చెప్పండి. లేదంటే official Protean page లోనే enter చేయండి.",
    "PAN",
  ],
  aadhaar: [
    "Aadhaar number",
    "Aadhaar number ని official page లోనే enter చేయవచ్చు. ఇక్కడ voice లో చెబితే 12 digits ఒక్కొక్కటిగా చెప్పండి. OTP మాత్రం చెప్పొద్దు.",
    "Aadhaar",
  ],
  month: ["పుట్టిన నెల", "మీరు పుట్టిన month పేరు చెప్పండి.", "Month of birth"],
  year: [
    "పుట్టిన సంవత్సరం",
    "పుట్టిన year లోని నాలుగు digits ఒక్కొక్కటిగా చెప్పండి.",
    "Year of birth",
  ],
};
export type Field = keyof typeof fields;
const digits =
  "సున్నా ఒకటి రెండు మూడు నాలుగు ఐదు ఆరు ఏడు ఎనిమిది తొమ్మిది".split(" ");
const letters =
  "ఏ బీ సీ డీ ఈ ఎఫ్ జీ హెచ్ ఐ జే కే ఎల్ ఎమ్ ఎన్ ఓ పీ క్యూ ఆర్ ఎస్ టీ యూ వీ డబ్ల్యూ ఎక్స్ వై జెడ్".split(
    " ",
  );
const spell = Object.fromEntries(
  letters.map((l, i) => [l, String.fromCharCode(65 + i)]),
);
const sounds: Record<string, string> = {
  ...spell,
  ఎ: "A",
  బి: "B",
  సి: "C",
  డి: "D",
  ఇ: "E",
  జి: "G",
  హెచ్: "H",
  జె: "J",
  కె: "K",
  ఎం: "M",
  పి: "P",
  టి: "T",
  యు: "U",
  వి: "V",
  జడ్: "Z",
  జీరో: "0",
  సున్న: "0",
  ఒక: "1",
  వన్: "1",
  టూ: "2",
  త్రీ: "3",
  ఫోర్: "4",
  అయిదు: "5",
  ఫైవ్: "5",
  సిక్స్: "6",
  సెవెన్: "7",
  ఎయిట్: "8",
  నైన్: "9",
  డాట్: ".",
  ఆట్: "@",
  ఎట్: "@",
  అట్: "@",
  జిమెయిల్: "gmail",
  జీమెయిల్: "gmail",
  కామ్: "com",
  కాం: "com",
  ...Object.fromEntries(digits.map((d, i) => [d, String(i)])),
};
export const months =
  "జనవరి ఫిబ్రవరి మార్చి ఏప్రిల్ మే జూన్ జూలై ఆగస్టు సెప్టెంబర్ అక్టోబర్ నవంబర్ డిసెంబర్".split(
    " ",
  );

export function readSpelling(value: string) {
  return Array.from(value.toUpperCase())
    .map((c) =>
      /[A-Z]/.test(c)
        ? letters[c.charCodeAt(0) - 65]
        : c === " "
          ? "ఖాళీ"
          : digits[Number(c)] || c,
    )
    .join(", ");
}

export async function prepare(field: Field, text: string, language = "te") {
  const raw = text
    .normalize()
    .replace(/[౦-౯०-९૦-૯೦-೯൦-൯௦-௯]/g, (c) => String((c.charCodeAt(0) % 16) - 6))
    .replace(/[.,।!?]+$/g, "")
    .trim();
  if (["first", "middle", "last", "full", "area", "address"].includes(field)) {
    const name = raw.replace(/^(?:నా (?:ఇంటి )?పేరు|పేరు)\s+/, "");
    if (!/[\u0900-\u0d7f]/.test(name)) return name.toUpperCase();
    const { default: Sanscript } = await import(
      "@indic-transliteration/sanscript"
    );
    const schemes: Record<string, string> = {
      te: "telugu",
      hi: "devanagari",
      mr: "devanagari",
      kn: "kannada",
      ml: "malayalam",
      gu: "gujarati",
      ta: "tamil",
    };
    return Sanscript.t(name, schemes[language] ?? "telugu", "iast")
      .replace(/[ṛṝ]/g, "ri")
      .replace(/[śṣ]/g, "sh")
      .replace(/[ṃṁ](?=[kgcjṭḍtd])/g, "n")
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toUpperCase();
  }
  if (field === "month") {
    const words = raw
      .split(/\s+/)
      .map((w) => w.replace(/(?:లో|నెల|మ్|ం)$/, ""));
    const matched = months.filter((month) => words.includes(month));
    if (matched.length === 1)
      return String(months.indexOf(matched[0]) + 1).padStart(2, "0");
  }
  const value = raw
    .replace(/^(?:నా )?(?:మొబైల్ )?నంబ(?:రు|ర్)\s+/, "")
    .replace(/ఎట్ ది రేట్|యాట్ ది రేట్/g, "@")
    .replace(/జి మెయిల్/g, "gmail")
    .replace(/[\u0c00-\u0c7f]+/g, (w) => sounds[w] ?? w)
    .replace(/[\s,]+/g, "");
  if (field === "dob" && /^\d{8}$/.test(value))
    return value.slice(0, 2) + "/" + value.slice(2, 4) + "/" + value.slice(4);
  if (field === "month") return value.padStart(2, "0");
  if (field === "pan" || field === "vehicle" || field === "reference")
    return value.toUpperCase();
  return value;
}
