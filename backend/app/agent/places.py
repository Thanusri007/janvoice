"""Local spelling suggestions from GeoNames India, licensed under CC BY 4.0."""
import json
import unicodedata
from difflib import SequenceMatcher
from functools import lru_cache
from pathlib import Path


@lru_cache(maxsize=1)
def index():
    return json.loads(Path(__file__).with_name("places.json").read_text(encoding="utf8"))


def normalize(text):
    return "".join(c for c in unicodedata.normalize("NFC", text).casefold()
                   if c.isalpha() or unicodedata.category(c).startswith("M"))


def candidates(language, text, field, state="", district=""):
    rows = index().get(language, [])
    query = normalize(text)
    if len(query) < 2:
        return []
    def matches(row, value):
        return normalize(value) in (normalize(row[0]), normalize(row[1]))
    states = {r[3] for r in rows if r[2] == "ADM1" and matches(r, state)}
    scoped = [r for r in rows if not states or r[3] in states]
    districts = {(r[3], r[4]) for r in scoped if r[4] and matches(r, district)}
    scripts = {"gu":"GUJARATI","kn":"KANNADA","te":"TELUGU","ml":"MALAYALAM"}
    suffixes = {"gu":" જિલ્લો","kn":" ಜಿಲ್ಲೆ","te":" జిల్లా","ml":" ജില്ല"}
    scores = {}
    for native, english, kind, region, area in scoped:
        if kind == "ADM1" or (field == "village" and (kind == "ADM2" or districts and (region, area) not in districts)):
            continue
        if not any(unicodedata.name(c, "").startswith(scripts[language]) for c in native):
            continue
        if field == "district":
            native = native.removesuffix(suffixes[language])
        score = SequenceMatcher(None, query, normalize(native)).ratio()
        if score >= 0.45 and len(query) >= 4:
            scores[native] = max(scores.get(native, 0), score)
    return sorted(scores, key=lambda name: (-scores[name], name))[:4]
