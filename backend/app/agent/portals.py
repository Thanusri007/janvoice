"""Public service entry points. Only server-owned URLs can launch a browser."""
from dataclasses import dataclass
from urllib.parse import urlsplit

from app.agent.pan_portal import ORIGIN, PATHS


@dataclass(frozen=True)
class Service:
    name: str
    te: str
    url: str
    help: str
    note: str

    @property
    def host(self):
        return urlsplit(self.url).netloc


SERVICES = {
    "new": Service("First PAN · Form 93", "కొత్త పాన్", ORIGIN + PATHS["new"],
        "For an Indian individual who has never had a PAN. Check spelling against your documents.",
        "భారత పౌరులై ఇప్పటివరకు పాన్ లేనివారికి ఫారం తొంభై మూడు. మీ పత్రాలతో పేరు సరిచూడండి."),
    "reprint": Service("PAN reprint", "పాన్ మరో కాపీ", ORIGIN + PATHS["reprint"],
        "Check the address and Protean reprint eligibility before ordering.",
        "చివరి దరఖాస్తును ప్రోటీన్ ప్రాసెస్ చేసి ఉంటే లేదా ఇన్‌స్టంట్ ఈ పాన్ పొందితే, అదే చిరునామాకు మరో కార్డు కోరవచ్చు."),
    "panhelp": Service("PAN corrections & services", "పాన్ సవరణలు", "https://www.incometaxindia.gov.in/en/pan",
        "Choose the correction route for an existing PAN.", "ఇప్పటికే పాన్ ఉంటే వివరాలు సవరించే సేవను ఎంచుకోండి."),
    "centre": Service("Aadhaar centre by PIN", "ఆధార్ కేంద్రం వెతకండి", "https://bhuvan.nrsc.gov.in/aadhaar/",
        "Find a nearby centre for first enrolment or an in-person update. Check availability before visiting.",
        "కొత్త ఆధార్ నమోదు లేదా మార్పుల కోసం దగ్గరలోని కేంద్రం వెతుకుదాం. వెళ్లే ముందు అక్కడ సేవలు అందుబాటులో ఉన్నాయో తెలుసుకోండి."),
    "download": Service("Download e-Aadhaar", "ఆధార్ డౌన్‌లోడ్", "https://myaadhaar.uidai.gov.in/genricDownloadAadhaar/en",
        "Download your electronic copy. Complete verification directly on myAadhaar.", "ఆధార్ కాపీ కోసం మై ఆధార్ పేజీలో మీరే ధృవీకరణ పూర్తి చేయండి."),
    "pvc": Service("Order Aadhaar PVC", "ఆధార్ పీవీసీ కార్డు", "https://myaadhaar.uidai.gov.in/genricPVC",
        "Check the delivery details and fee before ordering.", "కార్డు ఆర్డర్ చేసే ముందు చిరునామా, రుసుము సరిచూడండి."),
    "update": Service("Update Aadhaar", "ఆధార్ వివరాలు మార్చండి", "https://myaadhaar.uidai.gov.in/",
        "Sign in to see which updates are available online. Some need a centre visit.", "లాగిన్ చేసి ఆన్‌లైన్‌లో మార్చగల వివరాలు చూడండి. కొన్ని మార్పులకు కేంద్రానికి వెళ్లాలి."),
    "appointment": Service("Aadhaar appointment", "ఆధార్ అపాయింట్‌మెంట్", "https://bookappointment.uidai.gov.in/",
        "Choose an enrolment centre and a time on UIDAI.", "ఆధార్ కేంద్రం, సమయం ఎంచుకోండి."),
    "passport": Service("Passport Seva registration", "పాస్‌పోర్ట్ ఖాతా నమోదు", "https://www.passportindia.gov.in/forms/registration",
        "Register a new account. The passport application follows sign-in.", "కొత్త ఖాతా కోసం నమోదు చేసుకోండి. లాగిన్ తర్వాత పాస్‌పోర్ట్ దరఖాస్తు పూర్తి చేయండి."),
    "passportHome": Service("Passport Seva", "పాస్‌పోర్ట్ సేవలు", "https://www.passportindia.gov.in/",
        "Sign in to apply, renew or check progress.", "పాస్‌పోర్ట్, రెన్యువల్ లేదా స్థితి కోసం లాగిన్ చేయండి."),
    "locker": Service("DigiLocker sign up", "డిజిలాకర్ ఖాతా తెరవండి", "https://accounts.digilocker.gov.in/v3/signup_request",
        "Register to access digital documents. Complete verification in DigiLocker.", "డిజిటల్ పత్రాల కోసం ఖాతా తెరవండి. ధృవీకరణ డిజిలాకర్‌లో పూర్తి చేయండి."),
    "documents": Service("DigiLocker documents", "డిజిలాకర్ పత్రాలు", "https://www.digilocker.gov.in/",
        "Sign in to find issued documents.", "మీ పత్రాల కోసం లాగిన్ చేయండి."),
    "driving": Service("Driving licence · Sarathi", "డ్రైవింగ్ లైసెన్స్", "https://sarathi.parivahan.gov.in/sarathiservice/",
        "Choose the state where you want to apply on Sarathi.", "సారథి పేజీలో దరఖాస్తు చేసే రాష్ట్రాన్ని ఎంచుకోండి."),
    "vehicle": Service("Vehicle RC · VAHAN", "వాహన రిజిస్ట్రేషన్", "https://vahan.parivahan.gov.in/vahanservice/",
        "Check your vehicle registration number before proceeding.", "మీ వాహనం రిజిస్ట్రేషన్ నంబరు సరిచూడండి."),
    "voter": Service("Voter services", "ఓటరు కార్డు", "https://voters.eci.gov.in/",
        "Choose registration, a correction or electoral roll search.", "కొత్త నమోదు, సవరణ లేదా ఓటరు జాబితాలో శోధన ఎంచుకోండి."),
    "register": Service("CPGRAMS sign up", "ఫిర్యాదు ఖాతా నమోదు", "https://pgportal.gov.in/Registration",
        "Create a CPGRAMS account before lodging a public grievance.", "ప్రజా ఫిర్యాదు చేసేందుకు ముందుగా ఖాతా తెరవండి."),
    "grievance": Service("Public grievance · CPGRAMS", "ప్రజా ఫిర్యాదు", "https://pgportal.gov.in/",
        "Choose Lodge Public Grievance or View Status.", "ఫిర్యాదు నమోదు లేదా స్థితి చూడడం ఎంచుకోండి."),
    "pension": Service("Central pension grievance", "కేంద్ర ప్రభుత్వ పెన్షన్ ఫిర్యాదు", "https://pgportal.gov.in/pension/",
        "For central government pension grievances. Check your pension authority.", "కేంద్ర ప్రభుత్వ పెన్షన్ ఫిర్యాదులకు మాత్రమే. మీ పెన్షన్ శాఖను సరిచూడండి."),
    "telangana": Service("Telangana MeeSeva", "తెలంగాణ మీ సేవ", "https://ts.meeseva.telangana.gov.in/",
        "Find certificate services or check an existing application.", "సర్టిఫికేట్ సేవలు లేదా పాత దరఖాస్తు స్థితి చూడండి."),
    "andhra": Service("Andhra Pradesh Seva", "ఆంధ్రప్రదేశ్ సేవలు", "https://apseva.ap.gov.in/",
        "Look up a service request or find citizen services.", "దరఖాస్తు స్థితి లేదా పౌర సేవలు చూడండి."),
    "prajavani": Service("Telangana Prajavani", "తెలంగాణ ప్రజావాణి", "https://prajavani.cgg.gov.in/",
        "Check the public grievance options available for your district.", "మీ జిల్లాకు అందుబాటులో ఉన్న ఫిర్యాదు సేవలు చూడండి."),
    "ration": Service("Ration card · NFSA", "రేషన్ కార్డు", "https://nfsa.gov.in/portal/appl/",
        "Choose your state or union territory for ration card applications.", "రేషన్ కార్డు దరఖాస్తు కోసం మీ రాష్ట్రాన్ని ఎంచుకోండి."),
    "student": Service("National scholarships", "ఉపకార వేతనాలు", "https://scholarships.gov.in/Students",
        "Use the student section to register or check your application.", "నమోదు లేదా దరఖాస్తు స్థితి కోసం విద్యార్థుల విభాగం చూడండి."),
    "tax": Service("Income tax e-Filing", "ఆదాయపు పన్ను", "https://www.incometax.gov.in/iec/foportal/",
        "Sign in to manage tax returns.", "ఆదాయపు పన్ను రిటర్నుల కోసం లాగిన్ చేయండి."),
    "pf": Service("EPFO member services", "ఉద్యోగుల పీఎఫ్", "https://unifiedportal-mem.epfindia.gov.in/memberinterface/",
        "Use the EPFO member login directly.", "పీఎఫ్ సేవల కోసం సభ్యుల పేజీలో లాగిన్ చేయండి."),
    "farmer": Service("PM Kisan", "పీఎం కిసాన్", "https://pmkisan.gov.in/",
        "Look for New Farmer Registration or Know Your Status.", "కొత్త రైతు నమోదు లేదా స్థితి చూడడం ఎంచుకోండి."),
    "health": Service("ABHA health account", "ఆభా ఆరోగ్య ఖాతా", "https://abha.abdm.gov.in/",
        "Create an ABHA number or sign in to your health account.", "ఆభా నంబరు సృష్టించండి లేదా ఖాతాలో లాగిన్ చేయండి."),
    "worker": Service("eShram", "ఈ శ్రమ్", "https://eshram.gov.in/",
        "Choose your language and the worker service you need.", "మీ భాష, అవసరమైన కార్మిక సేవను ఎంచుకోండి."),
    "schemes": Service("Find a scheme", "ప్రభుత్వ పథకాలు", "https://www.myscheme.gov.in/search",
        "Check the scheme and eligibility on myScheme.", "మై స్కీమ్‌లో పథకం అర్హతలు చూడండి."),
    "india": Service("National Portal of India", "భారత ప్రభుత్వ సేవలు", "https://www.india.gov.in/services",
        "Browse the official directory for other departments and state services.", "ఇతర శాఖలు, రాష్ట్ర సేవల కోసం జాతీయ సేవల జాబితా చూడండి."),
}
