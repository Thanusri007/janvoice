"""Small, source-backed pilot service directory. Records are suggestions, not submission integrations."""

from datetime import date
from typing import Dict, List, Optional

VERIFIED_ON = "2026-12-12"
SERVICES: List[Dict[str, object]] = [
    {
        "id": "telangana-prajavani-general",
        "name": "Telangana Prajavani grievance portal",
        "department": "Government of Telangana",
        "categories": ["Drinking water", "Roads and potholes", "Streetlights", "Electricity", "Garbage and sanitation", "Drainage", "Public infrastructure", "Pension or social benefit", "Ration card or food distribution", "Healthcare service", "Education service", "Housing or land service", "Employment or livelihood scheme", "Certificate or identity service", "Other"],
        "states": ["Telangana"],
        "url": "https://prajavani.cgg.gov.in/",
        "source_url": "https://medak.telangana.gov.in/service/how-to-lodge-a-grievance/",
        "source_name": "Medak District, Government of Telangana",
        "submission_supported": False,
        "form_prefill_supported": False,
        "route_type": "state_grievance_portal",
        "notes": "Official district guidance points citizens to Prajavani for public grievances. JanVoice prepares a reviewable handoff packet; the citizen completes and submits the portal form.",
    },
    {
        "id": "telangana-aasara-pension",
        "name": "Aasara social security pensions",
        "department": "Department of Rural Development, Government of Telangana",
        "categories": ["Pension or social benefit"],
        "states": ["Telangana"],
        "url": "https://www.aasara.telangana.gov.in/",
        "source_url": "https://www.telangana.gov.in/state-web-directory/",
        "source_name": "Telangana State Web Directory",
        "submission_supported": False,
        "form_prefill_supported": False,
        "route_type": "scheme_information",
        "notes": "Official state directory identifies the Aasara social security pension portal. Telangana's MeeSeva FAQ describes Aasara applications through MeeSeva; the correct route for a missing payment must be confirmed by the citizen.",
        "application_url": "https://mgov.telangana.gov.in/",
        "application_source_url": "https://www.mgov.telangana.gov.in/faqnew.html",
        "application_source_name": "Government of Telangana MeeSeva FAQ",
    },
    {
        "id": "india-cpgrams-pension",
        "name": "CPENGRAMS pension grievance portal",
        "department": "Department of Pension & Pensioners' Welfare, Government of India",
        "categories": ["Pension or social benefit"],
        "states": ["Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal", "Delhi", "Puducherry", "Jammu and Kashmir", "Ladakh"],
        "url": "https://www.pgportal.gov.in/pension/",
        "source_url": "https://www.pgportal.gov.in/pension/",
        "source_name": "CPENGRAMS, Government of India",
        "submission_supported": False,
        "form_prefill_supported": False,
        "route_type": "central_pension_grievance",
        "notes": "Use only for a pension administered by the Government of India Department of Pension & Pensioners' Welfare. The citizen must confirm the pension authority; this is not the default route for a Telangana state Aasara pension.",
    },
    {
        "id": "india-cpgrams-general",
        "name": "CPGRAMS public grievance portal",
        "department": "Department of Administrative Reforms & Public Grievances, Government of India",
        "categories": ["Other"],
        "states": [],
        "url": "https://pgportal.gov.in/",
        "source_url": "https://pgportal.gov.in/",
        "source_name": "CPGRAMS, Government of India",
        "submission_supported": False,
        "form_prefill_supported": False,
        "route_type": "national_public_grievance",
        "notes": "National public grievance service. Confirm that the issue and authority are in scope. The citizen completes portal authentication, CAPTCHA, and final submission.",
    },
]


def discover_services(category: Optional[str] = None, state: Optional[str] = None) -> List[Dict[str, object]]:
    """Return source-backed candidates; never claim an authoritative routing decision."""
    results = []
    for service in SERVICES:
        if category and category not in service["categories"]:
            continue
        states = service["states"]
        if state and states and state.casefold() not in [str(item).casefold() for item in states]:
            continue
        results.append({
            **service,
            "verified_on": VERIFIED_ON,
            "routing_confidence": "candidate; citizen should confirm",
            "submission_supported": False,
            "form_prefill_supported": False,
        })
    return results


def get_service(service_id: str) -> Optional[Dict[str, object]]:
    """Return one reviewed service record by stable ID."""
    service = next((item for item in SERVICES if item["id"] == service_id), None)
    if not service:
        return None
    return {
        **service,
        "verified_on": VERIFIED_ON,
        "routing_confidence": "candidate; citizen should confirm",
        "submission_supported": False,
        "form_prefill_supported": False,
    }
