"""Build with the Windows SDK tools and the frontend's installed packages."""
import hashlib
import json
import os
import secrets
import shutil
import subprocess
import sys
import xml.etree.ElementTree as ET
from pathlib import Path


APP = Path(__file__).resolve().parent
ROOT = APP.parent
SDK = Path(os.environ["ANDROID_HOME"])
TOOLS = SDK / "build-tools" / "37.0.0"
JAR = SDK / "platforms" / "android-37.0" / "android.jar"
OUT = ROOT / "output/android"
OUT.mkdir(parents=True, exist_ok=True)
BUILD = APP / "build"
ASSETS = BUILD / "assets"
for directory in [BUILD, ASSETS, BUILD / "classes", BUILD / "dex"]:
    directory.mkdir(exist_ok=True)

def run(*args, **kw):
    subprocess.run([str(a) for a in args], cwd=BUILD, check=True, **kw)

sys.path.insert(0, str(ROOT / "backend"))
from app.agent.portals import SERVICES
from app.agent.portals import Service
SERVICES["epan"]=Service("Get e-PAN","e-PAN download","https://onlineservices.proteantech.in/paam/requestAndDownloadEPAN.html","For a PAN last processed through Protean. Select PAN or acknowledgment number. Check any fees before continuing.","మీ PAN application Protean ద్వారా process అయితే, e-PAN download చేయొచ్చు. PAN లేదా acknowledgement number ఎంచుకోండి. Fee ఉంటే check చేయండి.")
SERVICES["trackPan"]=Service("Track PAN","PAN status","https://tin.tin.proteantech.in/pantan/StatusTrack.html?language=en","Select PAN, enter the 15-digit acknowledgment and verify directly on the portal.","PAN ఎంచుకుని, receipt లోని 15-digit acknowledgement number enter చేసి status చూడండి.")
import build_native
names = {}
for lang in ["en","te","hi","ta","mr","kn","gu","ml"]:
    for item in ET.parse(BUILD/f"{lang}.xml").iter("subdivision"):
        code=item.attrib["type"]
        if code.startswith("in") and len(code)==4 and item.text:
            code={"ints":"intg","inct":"incg","inuk":"inut","indn":"indh","indd":"indh"}.get(code,code)
            names.setdefault(code,[]).append(item.text)
for code,name in {"intg":"Telangana","incg":"Chhattisgarh","inut":"Uttarakhand","indh":"Dadra and Nagar Haveli and Daman and Diu"}.items():
    names[code].insert(0,name)
(BUILD/"states.json").write_text(json.dumps(list(names.values()),ensure_ascii=False),encoding="utf-8")
shutil.copyfile(BUILD/"CLDR-LICENSE.txt",ASSETS/"CLDR-LICENSE.txt")
shutil.copyfile(ROOT/"frontend/public/voices/display.ttf",ASSETS/"display.ttf")
shutil.copyfile(BUILD/"whisper.cpp/LICENSE",ASSETS/"whisper.cpp-LICENSE.txt")
shutil.copyfile(BUILD/"whisper-LICENSE.txt",ASSETS/"whisper-LICENSE.txt")
(ASSETS / "services.json").write_text(json.dumps({k:vars(v) for k,v in SERVICES.items()},ensure_ascii=False),encoding="utf-8")
from app.agent.service_browser import CONTROLS, DESTINATIONS
from app.agent.pan_portal import FIELDS, FORMS
controls = dict(CONTROLS)
controls["epan"] = {
    "pan": "form#ePanRequest input#reqPanId[name=reqPan]",
    "aadhaar": "form#ePanRequest input#reqAadhaarId[name=aadhaar]",
    "reference": "form#ePanRequest input#reqAckId[name=reqAck]",
    "month": "form#ePanRequest select#reqMonthId[name=reqDobMonth]",
    "year": "form#ePanRequest input#reqYearId[name=reqDobYear]",
}
for service, fields in FIELDS.items():
    controls[service] = {key:f'form#{FORMS[service]} {"select" if key=="month" else "input"}#{ident}[name="{name}"]'
                         for key,(ident,name) in fields.items()}
rules={k:dict(paths=[v.url,*sorted(DESTINATIONS.get(k,[]))],fields=controls.get(k,{})) for k,v in SERVICES.items()}
(ASSETS/"assist.js").write_text((APP/"assist.js").read_text(encoding="utf8").replace("/*RULES*/",json.dumps(rules)).strip(),encoding="utf8")
for file in ["index.html", "mobile.css"]:
    shutil.copyfile(APP / file, ASSETS / file)
shutil.copyfile(ROOT / "frontend/node_modules/@indic-transliteration/sanscript/LICENSE", ASSETS / "Sanscript-LICENSE.txt")
run("node", APP / "bundle.cjs")
for abi in ["arm64-v8a","x86_64"]:
    dest=BUILD/"jni"/abi
    dest.mkdir(parents=True,exist_ok=True)
    shutil.copy2(BUILD/abi/"libjanvoice.so",dest/"libjanvoice.so")
shutil.copy2(BUILD/"ggml-base-q5_1.bin",ASSETS/"whisper.bin")
gradle = os.environ.get("JANVOICE_GRADLE") or shutil.which("gradle") or next(
    (Path.home()/".gradle/wrapper/dists/gradle-9.6.1-bin").glob("*/gradle-*/bin/gradle.bat"))
run(gradle,"-p",APP,"assembleRelease","--console=plain")
unsigned=next((BUILD/"packaging/outputs/apk/release").glob("*-unsigned.apk"))
# Keep the update key outside the repo and the password protected by Windows DPAPI.
secure=Path.home()/".android"/"janvoice-release"
secure.mkdir(parents=True,exist_ok=True)
key=secure/"release.p12"
secret=secure/"secret.dpapi"
if not secret.exists() or not secret.stat().st_size:
    if key.exists():
        raise RuntimeError("Restore the signing password before continuing.")
    with secret.open("wb") as f:
        run("pwsh.exe","-NoProfile","-Command",
            "[Console]::ReadLine() | ConvertTo-SecureString -AsPlainText -Force | ConvertFrom-SecureString",
            input=(secrets.token_hex(32)+"\n").encode(),stdout=f)
with secret.open("rb") as f:
    password=subprocess.check_output(["pwsh.exe","-NoProfile","-Command",
        "$s=ConvertTo-SecureString -String ([Console]::ReadLine()); [Console]::Write([System.Net.NetworkCredential]::new('', $s).Password)"],stdin=f).decode().strip()
if len(password)!=64:
    raise RuntimeError("Could not unlock the JanVoice signing password.")
private_env={**os.environ,"JV_SIGN_PASSWORD":password}
if not key.exists():
    run("keytool","-genkeypair","-alias","janvoice","-keyalg","RSA","-keysize","3072",
        "-validity","10000","-dname","CN=JanVoice Android","-keystore",key,"-storetype","PKCS12",
        "-storepass:env","JV_SIGN_PASSWORD","-keypass:env","JV_SIGN_PASSWORD",env=private_env)
apk=OUT/"JanVoice.apk"
run(TOOLS/"apksigner.bat","sign","--ks",key,"--ks-key-alias","janvoice","--ks-pass","env:JV_SIGN_PASSWORD",
    "--v4-signing-enabled","false","--out",apk,unsigned,env=private_env)
checksum=hashlib.sha256(apk.read_bytes()).hexdigest()
(OUT/"JanVoice.apk.sha256").write_text(checksum+"  JanVoice.apk\n",encoding="ascii")
print(apk,apk.stat().st_size,checksum)
