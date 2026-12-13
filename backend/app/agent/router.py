from __future__ import annotations
from dataclasses import dataclass
from typing import Optional
import requests

@dataclass(frozen=True)
class Route:
 state:str|None; district:str|None; city:str|None; address:str|None; authority:str; channel_url:str; channel_type:str

# Public filing channels are listed as channels, never represented as JSON filing APIs.
STATE_CHANNELS={
 "haryana":("Haryana ULB e-Samadhan","https://grs.ulbharyana.gov.in/","web_portal"),
 "telangana":("Telangana Prajavani","https://prajavani.cgg.gov.in/","web_portal"),
}
def reverse_geocode(lat:float|None,lon:float|None)->dict:
 if lat is None or lon is None:return {}
 r=requests.get("https://nominatim.openstreetmap.org/reverse",params={"format":"jsonv2","lat":lat,"lon":lon,"zoom":16,"addressdetails":1},headers={"User-Agent":"JanVoice/1.0 (civic service routing; contact via project repository)"},timeout=3)
 r.raise_for_status(); data=r.json(); return {**data.get("address",{}),"display_name":data.get("display_name")}
def route(address:dict, state_hint:str|None=None)->Route:
 state=(address.get("state") or state_hint or "").casefold()
 if "telangana" in state: authority,url,kind=STATE_CHANNELS["telangana"]
 elif "haryana" in state: authority,url,kind=STATE_CHANNELS["haryana"]
 else: authority,url,kind="Local Urban Local Body","https://pgportal.gov.in/","web_portal"
 return Route(state=address.get("state") or state_hint,district=address.get("state_district") or address.get("county"),city=address.get("city") or address.get("town") or address.get("municipality"),address=address.get("display_name"),authority=authority,channel_url=url,channel_type=kind)
