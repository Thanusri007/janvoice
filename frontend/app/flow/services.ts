import { cardIntent } from "./panSpeech";

export type Service = {
  id: string;
  name: string;
  te: string;
  host: string;
  url: string;
  help: string;
  note: string;
};
export const aadhaar = ["centre", "download", "pvc", "update", "appointment"];
const pan = ["new", "reprint", "panhelp"];
const stateServices = ["telangana", "andhra", "india"];
const issue = ["grievance", "register", "prajavani"];
const pension = ["pension", "prajavani", "andhra", "india"];
const first =
  /కొత్త|కొత |నమోదు|తెరవ|new|create|register|sign up|नया|नवीन|புதிய|ಹೊಸ|പുതിയ|નવું/;
const change =
  /update|మార్చ|మార్పు|సవరణ|చిరునామా|అడ్రస్|అప్డేట్|అప్‌డేట్|అప్ డేట్|దిద్ద|correct|address|बदल|पता|திருத்த|ಬದಲ|മാറ്റ|બદલ/;
const telangana = /తెలంగాణ|telangana|హైదరా|hyderabad|तेलंगाना/;
const andhra = /ఆంధ్ర|andhra|విజయవాడ|విశాఖ|వైజాగ్|आंध्र/;
const topics: [RegExp, string[]][] = [
  [
    /driv|licen[sc]|sarathi|డ్రైవ|లైసె|లైసన్|డ్రయి|लाइसेंस|परवाना|லைசென்ஸ்|ಲೈಸೆನ್ಸ್|ലൈസൻ|લાઇસન્સ/,
    ["driving"],
  ],
  [
    /వాహన|రిజిస్ట్రేషన్ నంబ|vehicle|vahan|\brc\b|वाहन|வாகன|ವಾಹನ|വാഹന|વાહન/,
    ["vehicle"],
  ],
  [
    /vot|election|ఓట|వోట|मतदाता|मतदार|वोटर|வாக்காள|ಮತದಾರ|വോട്ട|મતદાર/,
    ["voter"],
  ],
  [
    /ration|రేషన్|రేషన|బియ్యం కార్డ|राशन|रेशन|ரேஷன்|ಪಡಿತರ|റേഷൻ|રેશન/,
    ["ration"],
  ],
  [
    /scholarship|స్కాలర్|ఉపకార|విద్యా దీవెన|छात्रवृत्ति|शिष्यवृत्ती|உதவித்தொகை|ವಿದ್ಯಾರ್ಥಿವೇತನ|സ്കോളർഷിപ്പ്|શિષ્યવૃત્તિ/,
    ["student"],
  ],
  [
    /pm.?kisan|రైతు|కిసాన్|కిసాన|किसान|शेतकरी|விவசாய|ರೈತ|കർഷക|કિસાન/,
    ["farmer"],
  ],
  [/epfo?|\bpf\b|\buan\b|provident|పీఎఫ్|పి ఎఫ్|पीएफ|पी एफ/, ["pf"]],
  [
    /income tax|itr\b|e.?filing|పన్ను|ఇన్కమ్ టాక్స్|आयकर|வருமான வரி|ತೆರಿಗೆ|നികുതി|આવકવેરા/,
    ["tax"],
  ],
  [/\babha\b|health account|ఆభా|ఆరోగ్య ఖాతా|आभा/, ["health"]],
  [/shram|శ్రమ్|श्रम|શ્રમ/, ["worker"]],
  [/పథక|scheme|योजना|திட்டம்|ಯೋಜನೆ|പദ്ധതി|યોજના/, ["schemes"]],
  [
    /complain|grievance|cpgrams|ఫిర్యా|నీళ్లు|త్రాగు నీ|తాగు నీ|రోడ్డు|వీధి|కరెంట్|చెత్త|శుభ్రత|pothole|drinking water|streetlight|garbage|electricity|शिकायत|तक्रार|புகார்|ದೂರು|പരാതി|ફરિયાદ/,
    issue,
  ],
];

// Return bounded choices, never infer an application or submit from speech.
export function matchServices(input: string, context: string[] = [], supportsEpan = false): string[] {
  const s = input
    .normalize()
    .toLowerCase()
    .replace(/[\u200c\u200d]/g, "")
    .trim();
  if (!s) return [];
  const card = cardIntent(s);
  if (card === "bank") return ["bank"];
  const hasPan =
    !!card || /పాన్|ప్యాన్|\be?pan\b|पैन|पॅन|பான்|ಪ್ಯಾನ್|പാൻ|પાન/.test(s);
  // Spoken forms of Aadhaar vary across scripts. Short ambiguous acronyms
  // need a service cue. Never rewrite personal details in the form.
  const downloading = /d[ao]wn[\s-]*l(?:o[au]?d|oop|ow\b|ud)|డ[ౌాో]న్?\s*ల[ోొ]డ|डाउनलोड|டவுன்|பதிவிற|ಡೌನ್|ഡൗൺ|ડાઉન/.test(s);
  const hasAadhaar =
    /[ఆఅ][ధదథ][ా]?ర|ఆధా|ఆథా|\b(?:e[\s-]?)?aa?d+h?aa?r(?:u|card)?\b|आधार|आदार|ஆதார்|ஆதார|ಆಧಾರ್|ആധാർ|આધાર/.test(s) ||
    (/\b(?:a[. -]?d[. -]?r|aa?dh?aa?)\b/.test(s) && (downloading || /\bcard\b|కార్డు/.test(s)));
  if (hasPan && hasAadhaar) return ["tax", "panhelp", "update"];
  if (supportsEpan && hasPan && downloading) return ["epan"];
  if (hasAadhaar || (!hasPan && context === aadhaar)) {
    if (/appointment|అపా[యి]|అప్పా|अपॉइंटमेंट/.test(s)) return ["appointment"];
    if (downloading)
      return ["download"];
    if (/centre|center|కేంద్ర|ఎక్కడ|enrol|केन्द्र|केंद्र/.test(s))
      return ["centre"];
    if (/pvc|పీవీ|పి వి|ప్లాస్టిక్|plastic|order|ఆర్డ|पीवीसी/.test(s))
      return ["pvc"];
    if (change.test(s)) return ["update", "centre"];
    if (first.test(s)) return ["centre", "appointment", "pvc"];
    if (hasAadhaar) return aadhaar;
  }
  if (hasPan || (!hasAadhaar && context === pan)) {
    if (supportsEpan && downloading) return ["epan"];
    if (change.test(s) || /status|స్థితి/.test(s)) return ["panhelp"];
    if (card === "reprint" || /reprint|మళ్ళ|మళ్ల|పోయింది|మరో|दोबारा/.test(s))
      return ["reprint"];
    if (first.test(s) || card === "new") return ["new"];
    if (hasPan) return pan;
  }
  if (
    /passport|పాస్\s*పో|పాస్పో|पासपोर्ट|கடவுச்சீட்டு|பாஸ்போர்ட்|ಪಾಸ್‌?ಪೋರ್ಟ್|പാസ്പോർട്ട്|પાસપોર્ટ/.test(
      s,
    )
  )
    return /renew|login|status|రెన్యూ|లాగిన్/.test(s)
      ? ["passportHome"]
      : ["passport", "passportHome"];
  if (/digi\s*locker|డిజి|डिजि|டிஜி|ಡಿಜಿ|ഡിജി|ડિજિ/.test(s))
    return first.test(s) ? ["locker"] : ["documents", "locker"];
  if (
    /pension|పెన్ష|పింఛ|పించ|ఆసరా|पेंशन|पेन्शन|ஓய்வூதிய|ಪಿಂಚಣಿ|പെൻഷൻ|પેન્શન/.test(
      s,
    ) ||
    context === pension
  ) {
    if (telangana.test(s) || /ఆసరా/.test(s)) return ["prajavani", "telangana"];
    if (andhra.test(s)) return ["andhra"];
    if (/central|కేంద్ర|केंद्र/.test(s)) return ["pension"];
    if (context !== pension) return pension;
  }
  for (const [pattern, keys] of topics)
    if (pattern.test(s)) {
      if (keys === issue && telangana.test(s))
        return ["prajavani", "grievance"];
      if (keys === issue && first.test(s) && /account|sign up|ఖాతా/.test(s))
        return ["register"];
      return keys;
    }
  if (telangana.test(s)) return ["telangana"];
  if (andhra.test(s)) return ["andhra"];
  if (
    /certificate|birth|death|income|caste|meeseva|సర్టి|పుట్టిన|జనన|మరణ|కుల|ఆదాయ|మీ సేవ|మీసేవ|प्रमाण|சான்றிதழ்|ಪ್ರಮಾಣ|സർട്ടിഫി|પ્રમાણ/.test(
      s,
    )
  )
    return stateServices;
  return [];
}
export function clarify(ids: string[], te: boolean) {
  if (ids === aadhaar)
    return te
      ? "ఆధార్ కోసం ఏ సేవ కావాలి? కేంద్రం, డౌన్‌లోడ్, పీవీసీ కార్డు, మార్పులు లేదా అపాయింట్‌మెంట్ అని చెప్పండి."
      : "Which Aadhaar service do you need? Choose a centre, download, PVC card, update or appointment.";
  if (ids === pan)
    return te
      ? "కొత్త పాన్ కావాలా, మరో కాపీ కావాలా, లేదా వివరాలు మార్చాలా?"
      : "Is this your first PAN, a reprint or a correction?";
  if (ids === stateServices)
    return te
      ? "మీరు ఏ రాష్ట్రంలో ఉంటున్నారు?"
      : "Which state do you need this service in?";
  if (ids === pension)
    return te
      ? "మీరు ఏ రాష్ట్రంలో ఉంటున్నారు? కేంద్ర ప్రభుత్వ పెన్షన్ అయితే కేంద్రం అని చెప్పండి."
      : "Which state is this for? Say central for a central government pension.";
  return "";
}
