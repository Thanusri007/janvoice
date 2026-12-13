"""Build a native-script place index from GeoNames India (CC BY 4.0)."""
import csv
import io
import json
import urllib.request
import zipfile
from pathlib import Path

BASE = "https://download.geonames.org/export/dump/"
def rows(resource, filename):
    with urllib.request.urlopen(BASE + resource, timeout=90) as response:
        zipped = zipfile.ZipFile(io.BytesIO(response.read()))
    with zipped.open(filename) as raw:
        yield from csv.reader(io.TextIOWrapper(raw, encoding="utf-8"), delimiter="\t", quoting=csv.QUOTE_NONE)

def main():
    places = {r[0]: (r[1], r[7], r[10], r[11]) for r in rows("IN.zip","IN.txt")
              if r[6]=="P" or r[7] in {"ADM1","ADM2"}}
    entries = {}
    for _, place, language, name, *_ in rows("alternatenames/IN.zip","IN.txt"):
        if language in {"gu","kn","ml","te"} and place in places:
            english, kind, state, district = places[place]
            entries.setdefault(language, []).append([name, english, kind, state, district])
    target = Path(__file__).resolve().parents[1] / "backend/app/agent/places.json"
    target.write_text(json.dumps(entries, ensure_ascii=False,separators=(",",":")),encoding="utf8")
    print({key:len(value) for key,value in entries.items()})

if __name__=="__main__":
    main()
