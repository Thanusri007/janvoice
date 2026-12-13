from __future__ import annotations
from dataclasses import dataclass
from typing import Optional
import requests,os,json

@dataclass(frozen=True)
class Route:
 state:str|None; district:str|None; city:str|None; address:str|None; authority:str; channel_url:str; channel_type:str; email_recipient:str|None

# Public filing channels are listed as channels, never represented as JSON filing APIs.
LANGUAGE_STATE_DEFAULT={"te":"Telangana","kn":"Karnataka","ta":"Tamil Nadu","ml":"Kerala","gu":"Gujarat","mr":"Maharashtra","hi":None,"en":None}
STATE_CHANNELS={
 "haryana":("Haryana ULB e-Samadhan","https://grs.ulbharyana.gov.in/","web_portal"),
 "telangana":("Telangana Prajavani","https://prajavani.cgg.gov.in/","web_portal"),
}
def reverse_geocode(lat:float|None,lon:float|None)->dict:
 if lat is None or lon is None:return {}
 r=requests.get("https://nominatim.openstreetmap.org/reverse",params={"format":"jsonv2","lat":lat,"lon":lon,"zoom":16,"addressdetails":1},headers={"User-Agent":"JanVoice/1.0 (civic service routing; contact via project repository)"},timeout=3)
 r.raise_for_status(); data=r.json(); return {**data.get("address",{}),"display_name":data.get("display_name")}
def route(address:dict, state_hint:str|None=None, language:str="en")->Route:
 state=(address.get("state") or state_hint or LANGUAGE_STATE_DEFAULT.get(language) or "").casefold()
 if "telangana" in state: authority,url,kind=STATE_CHANNELS["telangana"]
 elif "haryana" in state: authority,url,kind=STATE_CHANNELS["haryana"]
 else: authority,url,kind="Local Urban Local Body","https://pgportal.gov.in/","web_portal"
 recipients=json.loads(os.getenv("CIVIC_EMAIL_RECIPIENTS_JSON","{}"))
 key="telangana" if "telangana" in state else "haryana" if "haryana" in state else ""
 email=recipients.get(key) if key else None
 return Route(state=address.get("state") or state_hint or LANGUAGE_STATE_DEFAULT.get(language),district=address.get("state_district") or address.get("county"),city=address.get("city") or address.get("town") or address.get("municipality"),address=address.get("display_name"),authority=authority,channel_url=url,channel_type=kind,email_recipient=email)
