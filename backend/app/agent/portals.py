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
    "new": Service("First PAN · Form 93", "First PAN apply", ORIGIN + PATHS["new"],
        "For an Indian individual who has never had a PAN. Check spelling against your documents.",
        "మీకు ఇంతవరకు PAN లేకపోతే, first PAN కోసం Form 93. మీ document లోని spelling సరిచూసుకోండి."),
    "reprint": Service("PAN reprint", "PAN reprint", ORIGIN + PATHS["reprint"],
        "Check the address and Protean reprint eligibility before ordering.",
        "మీ గత PAN application Protean ద్వారా process అయి ఉంటే లేదా Instant e-PAN తీసుకుని ఉంటే, ఇదే address కి మరో card order చేయొచ్చు. Eligibility check చేయండి."),
    "panhelp": Service("PAN corrections & services", "PAN correction", "https://www.incometaxindia.gov.in/en/pan",
        "Choose the correction route for an existing PAN.", "మీకు PAN ఇప్పటికే ఉంటే, details correction/update కోసం ఈ service ఎంచుకోండి."),
    "centre": Service("Aadhaar centre by PIN", "Aadhaar centre", "https://bhuvan.nrsc.gov.in/aadhaar/",
        "Find a nearby centre for first enrolment or an in-person update. Check availability before visiting.",
        "మొదటిసారి Aadhaar enroll చేయాలా, లేక update కోసం దగ్గరలో centre వెతకాలా? వెళ్లే ముందు అక్కడ ఈ service అందుబాటులో ఉందో call చేసి check చేయండి."),
    "download": Service("Download e-Aadhaar", "Aadhaar download", "https://myaadhaar.uidai.gov.in/genricDownloadAadhaar/en",
        "Download your electronic copy. Complete verification directly on myAadhaar.", "myAadhaar page లో login/verification పూర్తి చేస్తే e-Aadhaar download చేసుకోవచ్చు."),
    "pvc": Service("Order Aadhaar PVC", "Aadhaar PVC card", "https://myaadhaar.uidai.gov.in/genricPVC",
        "Check the delivery details and fee before ordering.", "Aadhaar PVC card order చేసే ముందు delivery address, fee సరిచూసుకోండి."),
    "update": Service("Update Aadhaar", "Aadhaar update", "https://myaadhaar.uidai.gov.in/",
        "Sign in to see which updates are available online. Some need a centre visit.", "Login చేసి online లో ఏ Aadhaar details update చేయొచ్చో చూడండి. కొన్ని updates కోసం centre కి వెళ్లాలి."),
    "appointment": Service("Aadhaar appointment", "Aadhaar appointment", "https://bookappointment.uidai.gov.in/",
        "Choose an enrolment centre and a time on UIDAI.", "UIDAI site లో enrolment centre, time select చేయండి."),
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
    # Location-routed public complaint channels. These portals are opened for
    # the citizen; JanVoice never submits a complaint or reports an official ID
    # until the portal itself visibly returns one.
    "civic-dhanbad": Service("Dhanbad Municipal Corporation · Online complaint form", "ధన్‌బాద్ మున్సిపల్ ఫిర్యాదు ఫారం", "https://dmcdhanbad.com/online-complaint-eng",
        "Dhanbad Municipal Corporation's complaint form is available without an account on the inspected page. Confirm the authority and all details before submitting.", "ధన్‌బాద్ మున్సిపల్ ఫిర్యాదు ఫారం తెరిచింది. వివరాలు చూసి, అధికార సంస్థను నిర్ధారించి, సమర్పణను మీరే చేయండి."),
    "civic-ghmc": Service("GHMC · Lodge a grievance", "జీహెచ్‌ఎంసీ ఫిర్యాదు", "https://igs.ghmc.gov.in/operator/send_otp_mobile",
        "GHMC's official grievance intake. It begins with phone verification; enter the OTP yourself.", "జీహెచ్‌ఎంసీ అధికారిక ఫిర్యాదు నమోదు పేజీ. ముందుగా ఫోన్ ధృవీకరణ ఉంటుంది; ఓటీపీని మీరే నమోదు చేయండి."),
    "civic-gwmc": Service("Greater Warangal Municipal Corporation · Grievance registration", "గ్రేటర్ వరంగల్ ఫిర్యాదు నమోదు", "https://gwmc.gov.in/grievance_registration.aspx",
        "Official GWMC grievance registration form. Complete any required mobile verification and submit the complaint yourself.", "అధికారిక జీడబ్ల్యూఎంసీ ఫిర్యాదు నమోదు ఫారం. అవసరమైన మొబైల్ ధృవీకరణ చేసి, ఫిర్యాదును మీరే సమర్పించండి."),
    "civic-telangana": Service("Telangana Prajavani · Public grievance", "తెలంగాణ ప్రజావాణి ఫిర్యాదు", "https://prajavani.cgg.gov.in/",
        "Telangana public grievance portal. Check that your municipal issue and the responsible department are accepted before filing.", "తెలంగాణ ప్రజావాణి పోర్టల్ తెరిచింది. మీ మున్సిపల్ సమస్య, సంబంధిత శాఖను అంగీకరిస్తుందో చూసి ఫైల్ చేయండి."),
    "civic-haryana": Service("Haryana ULB e-Samadhan · Civic grievance", "హర్యానా ఈ-సమాధాన్", "https://grs.ulbharyana.gov.in/",
        "Official Haryana Urban Local Bodies grievance portal. Sign-in or mobile verification may be required before filing.", "హర్యానా పట్టణ స్థానిక సంస్థల ఫిర్యాదు పోర్టల్. నమోదు చేయడానికి లాగిన్ లేదా మొబైల్ ధృవీకరణ అవసరం కావచ్చు."),
    "civic-chennai": Service("Greater Chennai Corporation · Complaint registration", "చెన్నై కార్పొరేషన్ ఫిర్యాదు", "https://erp.chennaicorporation.gov.in/pgr/citizen/BeforeReg.do",
        "Official Greater Chennai Corporation complaint form. It begins with mobile OTP verification; this is phone verification, not a JanVoice login.", "అధికారిక గ్రేటర్ చెన్నై ఫిర్యాదు ఫారం. మొదట మొబైల్ ఓటీపీ ధృవీకరణ ఉంటుంది; ఇది ఫోన్ ధృవీకరణ, JanVoice లాగిన్ కాదు."),
    "civic-ap": Service("Andhra Pradesh PGRS · Guest grievance", "ఆంధ్రప్రదేశ్ పీజీఆర్‌ఎస్ ఫిర్యాదు", "https://pgrs.ap.gov.in/",
        "Andhra Pradesh Government PGRS. Its published citizen manual describes Register a Grievance without an account; CAPTCHA and citizen confirmation can still be required.", "ఆంధ్రప్రదేశ్ ప్రభుత్వ పీజీఆర్‌ఎస్. ప్రభుత్వ పౌర మార్గదర్శకంలో ఖాతా లేకుండా ఫిర్యాదు నమోదు చేసే మార్గం ఉంది; క్యాప్చా, పౌరుడి నిర్ధారణ అవసరం కావచ్చు."),
    "civic-odisha": Service("Odisha Sahar Sathi · Urban grievance", "ఒడిశా సహర్ సాథీ ఫిర్యాదు", "https://saharsathi.odisha.gov.in/",
        "Odisha Housing and Urban Development Department portal for urban civic complaints. Open Lodge Complaint and follow the page's requirements.", "ఒడిశా పట్టణ పౌర ఫిర్యాదుల పోర్టల్. Lodge Complaint ఎంచుకుని పేజీలోని సూచనలు అనుసరించండి."),
    "civic-chhattisgarh": Service("Chhattisgarh NIDAAN 1100 · Civic grievance", "ఛత్తీస్‌గఢ్ నిదాన్ 1100", "https://nidaan.cg.gov.in/website/",
        "Official NIDAAN 1100 urban grievance portal. Its citizen manual documents a Guest User complaint route without account creation. Later verification requirements may vary; enter OTPs and complete CAPTCHA yourself.", "అధికారిక నిదాన్ 1100 పట్టణ ఫిర్యాదు పోర్టల్. పౌరుల మార్గదర్శిని ఖాతా సృష్టించకుండా Guest User ఫిర్యాదు మార్గాన్ని చూపుతుంది. తర్వాతి ధృవీకరణ అవసరాలు మారవచ్చు; OTP, CAPTCHAలను మీరే నమోదు చేయండి."),
    "civic-south-power": Service("TGSPDCL · Consumer grievances", "దక్షిణ తెలంగాణ విద్యుత్ ఫిర్యాదు", "https://tgspdclwebportal.tgsouthernpower.org/",
        "Official TGSPDCL consumer portal for the southern distribution area. Check jurisdiction and consumer details before filing.", "దక్షిణ విద్యుత్ పంపిణీ ప్రాంతానికి అధికారిక TGSPDCL పోర్టల్. ఫైల్ చేయడానికి ముందు పరిధి, వినియోగదారు వివరాలు సరిచూడండి."),
    "civic-north-power": Service("TGNPDCL · Consumer grievance portal", "ఉత్తర తెలంగాణ విద్యుత్ ఫిర్యాదు", "https://tgnpdcl.com/",
        "Official TGNPDCL portal. Select Consumer Grievance Portal and check jurisdiction. For electrical accidents or live wires, stay away and contact emergency services.", "అధికారిక TGNPDCL పోర్టల్. Consumer Grievance Portal ఎంచుకుని పరిధి సరిచూడండి. విద్యుత్ ప్రమాదం లేదా తెగిన వైర్లకు దూరంగా ఉండి అత్యవసర సేవలకు కాల్ చేయండి."),
    "civic-national": Service("CPGRAMS · Central public grievance", "కేంద్ర ప్రజా ఫిర్యాదు పోర్టల్", "https://pgportal.gov.in/",
        "Central Government grievance portal. It is not a confirmed local municipal filing route; check whether the relevant authority accepts your issue before creating an account.", "కేంద్ర ప్రభుత్వ ఫిర్యాదు పోర్టల్. ఇది స్థానిక మున్సిపల్ నమోదు మార్గమని నిర్ధారించలేదు; ఖాతా తెరవడానికి ముందు మీ సమస్యను సంబంధిత శాఖ స్వీకరిస్తుందో చూడండి."),
}
