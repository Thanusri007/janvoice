from __future__ import annotations
from dataclasses import dataclass
from typing import Optional
import requests,os,json
import threading,time

@dataclass(frozen=True)
class Route:
 state:str|None; district:str|None; city:str|None; address:str|None; authority:str; channel_url:str; channel_type:str; email_recipient:str|None

# Public filing channels are listed as channels, never represented as JSON filing APIs.
LANGUAGE_STATE_DEFAULT={"te":"Telangana","kn":"Karnataka","ta":"Tamil Nadu","ml":"Kerala","gu":"Gujarat","mr":"Maharashtra","hi":None,"en":None}
STATE_CHANNELS={
 "haryana":("Haryana ULB e-Samadhan","https://grs.ulbharyana.gov.in/","web_portal"),
 "telangana":("Telangana Prajavani","https://prajavani.cgg.gov.in/","web_portal"),
}
_geo_lock=threading.Lock()
_geo_cache:dict[tuple[float,float],tuple[float,dict]]={}
_last_geo_request=0.0
def reverse_geocode(lat:float|None,lon:float|None)->dict:
 global _last_geo_request
 if lat is None or lon is None:return {}
 key=(round(lat,4),round(lon,4))
 with _geo_lock:
  cached=_geo_cache.get(key)
  if cached and cached[0]>time.time():return cached[1]
  delay=1.05-(time.monotonic()-_last_geo_request)
  if delay>0:time.sleep(delay)
  headers={"User-Agent":f"JanVoice/1.0 (civic service routing; {os.getenv('NOMINATIM_CONTACT','janvoice civic app')})"}
  r=requests.get("https://nominatim.openstreetmap.org/reverse",params={"format":"jsonv2","lat":lat,"lon":lon,"zoom":16,"addressdetails":1},headers=headers,timeout=1.6)
  _last_geo_request=time.monotonic();r.raise_for_status(); data=r.json()
  result={**data.get("address",{}),"display_name":data.get("display_name")}
  _geo_cache[key]=(time.time()+86400,result)
  return result
def route(address:dict, state_hint:str|None=None, language:str="en")->Route:
 state=(address.get("state") or state_hint or LANGUAGE_STATE_DEFAULT.get(language) or "").casefold()
 city=(address.get("city") or address.get("town") or address.get("municipality") or "")
 if "warangal" in city.casefold() and "telangana" in state:
  authority,url,kind="Greater Warangal Municipal Corporation","https://gwmc.gov.in/grievance_registration.aspx","web_portal"
 elif "hyderabad" in city.casefold() and "telangana" in state:
  authority,url,kind="Greater Hyderabad Municipal Corporation","https://www.ghmc.gov.in/","web_portal"
 elif "telangana" in state: authority,url,kind=STATE_CHANNELS["telangana"]
 elif "haryana" in state: authority,url,kind=STATE_CHANNELS["haryana"]
 else: authority,url,kind="Local Urban Local Body","https://pgportal.gov.in/","web_portal"
 recipients=json.loads(os.getenv("CIVIC_EMAIL_RECIPIENTS_JSON","{}"))
 key="gwmc" if authority=="Greater Warangal Municipal Corporation" else "ghmc" if authority=="Greater Hyderabad Municipal Corporation" else "telangana_prajavani" if "telangana" in state else "haryana_ulb" if "haryana" in state else ""
 email=recipients.get(key) if key else None
 return Route(state=address.get("state") or state_hint or LANGUAGE_STATE_DEFAULT.get(language),district=address.get("state_district") or address.get("county"),city=city or None,address=address.get("display_name"),authority=authority,channel_url=url,channel_type=kind,email_recipient=email)
