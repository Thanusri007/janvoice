from __future__ import annotations
import re
from typing import Literal
from pydantic import BaseModel, Field

Category = Literal["streetlight","roads","flooding_drainage","electricity","sanitation","water_supply","general_civic"]
class Triage(BaseModel):
    category: Category
    urgency: Literal["HIGH","NORMAL"]
    formal_text: str
    location_text: str | None = None

_KEYWORDS: dict[Category, tuple[str,...]] = {
 "streetlight":("streetlight","street light","lamp post","light pole","street lamp","స్ట్రీట్ లైట్","ಬೀದಿ ದೀಪ","தெரு விளக்கு","પથદીવો","सड़क की बत्ती"),
 "roads":("road","pothole","pavement","footpath","రహదారి","ರಸ್ತೆ","சாலை","રસ્તો","सड़क","रस्ता","റോഡ്"),
 "flooding_drainage":("flood","flooding","waterlogging","drain","sewer","manhole","వరద","నీరు నిలిచింది","ನೀರು","வெள்ளம்","પૂર","बाढ़","पाणी साचले"),
 "electricity":("electric","power cut","wire","live wire","transformer","విద్యుత్","ವಿದ್ಯುತ್","மின்சாரம்","વીજળી","बिजली","वीज","വൈദ്യുതി"),
 "sanitation":("garbage","waste","rubbish","sanitation","చెత్త","ಕಸ","குப்பை","કચરો","कचरा","कचरा","മാലിന്യം"),
 "water_supply":("water supply","no water","drinking water","pipeline","నీటి సరఫరా","ನೀರಿನ ಪೂರೈಕೆ","குடிநீர்","પાણી","पानी","पाणी","കുടിവെള്ളം")}
_HIGH=("fallen pole","pole fell","live wire","electrocution","severe flooding","water flooding my house","open manhole","పడి పోయిన స్తంభం","తెగిన విద్యుత్ తీగ","खुला मैनहोल","उघडी वीजतार")
def classify(transcript:str)->Triage:
 s=re.sub(r"\s+"," ",transcript).strip()
 if not s: raise ValueError("transcript is required")
 low=s.casefold(); category:Category="general_civic"
 for key,terms in _KEYWORDS.items():
  if any(k.casefold() in low for k in terms): category=key; break
 urgency="HIGH" if any(x.casefold() in low for x in _HIGH) else "NORMAL"
 summary=s[0].upper()+s[1:]
 formal=f"I request the competent local authority to inspect and address the following civic issue: {summary.rstrip('.')} . Please register this representation and provide an official reference number."
 return Triage(category=category,urgency=urgency,formal_text=formal)
