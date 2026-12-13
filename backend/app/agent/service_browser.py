"""Bounded browser assistance for the public entry pages of reviewed services."""
import base64
import re
from urllib.parse import urlsplit

from playwright.sync_api import Error, TimeoutError as BrowserTimeout

from app.agent.pan_portal import Portal, PATHS, validate, preview_targets
from app.agent.portals import SERVICES

# An origin and path check precedes every operation. Never use citizen text as a selector.
CONTROLS = {
    "centre": {"postcode": "input#searchpin[name=searchpin][placeholder=Pincode]"},
    "locker": {
        "full": "input#name[placeholder*='Full Name']",
        "day": "select#dob_day", "month": "select#dob_month", "year": "select#dob_year",
        "email": "input#email_id[type=email]",
    },
    "register": {
        "full": "input#Name[name=Name]", "address": "input#Address1[name=Address1]",
        "area": "input#Address3[name=Address3]", "postcode": "input#Pincode[name=Pincode]",
        "mobile": "input#MobileNo[name=MobileNo]", "email": "input#EmailAddress[type=email]",
    },
    "passport": {
        "full": 'input[type=text][data-testid="text-input-outlined"][maxlength="45"]',
        "email": 'input[type=text][data-testid="text-input-outlined"][maxlength="35"]',
    },
    "vehicle": {"vehicle": "input#regnid[name=regnid][placeholder='Enter Registration Number']"},
    "telangana": {"reference": "input#searchAppl[name=searchAppl]"},
    "andhra": {"reference": "input[placeholder='Service Request Status Check']"},
    "download": {"aadhaar": 'input[placeholder*="Aadhaar Number" i][maxlength="12"]'},
    "pvc": {"aadhaar": 'input[placeholder*="Aadhaar Number" i][maxlength="12"]'},
}
DESTINATIONS = {
    "centre": {"https://bhuvan-app3.nrsc.gov.in/aadhaar/"},
    "driving": {"https://sarathi.parivahan.gov.in/sarathiservice/stateSelection.do"},
    "telangana": {"https://ts.meeseva.telangana.gov.in/meeseva/home.htm"},
    "health": {"https://abha.abdm.gov.in/abha/v3"},
    "vehicle": {"https://vahan.parivahan.gov.in/vahanservice/vahan/ui/statevalidation/homepage.xhtml"},
}
PATTERNS = {
    "full": r"[A-Z][A-Z ]{1,49}", "postcode": r"[1-9][0-9]{5}",
    "address": r"[A-Z0-9][A-Z0-9 ,./-]{0,49}", "area": r"[A-Z][A-Z0-9 .-]{0,49}",
    "day": r"0?[1-9]|[12][0-9]|3[01]", "vehicle": r"[A-Z0-9]{6,13}",
    "reference": r"[A-Za-z0-9/-]{4,35}",
}
MASK = 'input:visible,textarea:visible,select:visible,iframe:visible,[contenteditable=true],img[src*="captcha" i],canvas'
PROTECTED = 'input[autocomplete=one-time-code]:visible,input[id*="otp" i]:visible,input[name*="otp" i]:visible,input[autocomplete=cc-number]:visible'


class ServiceBrowser(Portal):
    def on_entry(self):
        url = urlsplit(self.page.url)
        return (url.scheme == "https" and not url.query and url._replace(fragment="").geturl()
                in {SERVICES[self.kind].url, *DESTINATIONS.get(self.kind, set())}
                and url.fragment in ("", "/home"))

    def open(self, kind):
        if kind not in SERVICES:
            raise ValueError
        if kind in PATHS:
            return super().open(kind)
        self.launch(kind)
        self.page.on("dialog", lambda dialog: dialog.dismiss())
        try:
            response = self.page.goto(SERVICES[kind].url, wait_until="domcontentloaded", timeout=22000)
            if not response or not response.ok:
                return {"stage": "blocked"}
            if not self.on_entry():
                return {"stage": "external"}
            if kind == "centre":
                self.page.get_by_text("Search by PIN Code", exact=True).click(timeout=6500)
            if kind in CONTROLS:
                self.page.locator(next(iter(CONTROLS[kind].values()))).first.wait_for(timeout=5500)
            else:
                self.page.wait_for_function("document.body.innerText.trim().length>45", timeout=5500)
        except BrowserTimeout:
            return {"stage": "unavailable"}
        except Error:
            return {"stage": "blocked"}
        return self.read()

    def available(self):
        if self.manual or not self.on_entry() or self.page.locator(PROTECTED).count():
            return {}
        if self.kind == "passport":
            content = self.page.locator("body").inner_text()
            if not all(label in content for label in ("User Registration", "Full Name", "Email ID")):
                return {}
        result = {}
        for name, selector in CONTROLS.get(self.kind, {}).items():
            target = self.page.locator(selector + ":visible")
            if target.count() != 1 or not target.is_editable():
                continue
            if target.evaluate("""e=>e.tagName==='SELECT' ? !e.onchange?.toString().includes('submit')
                : ['text','email','tel'].includes(e.type) && !/password|otp|captcha|security code/i.test(
                  [e.name,e.id,e.placeholder,e.autocomplete].join(' '))"""):
                result[name] = target
        return result

    def read(self, focus=None):
        if self.kind in PATHS:
            return super().read(focus)
        if not self.on_entry():
            return {"stage": "external"}
        if self.page.locator(PROTECTED).count():
            return {"stage": "otp"}
        if self.manual:
            return {"stage": "manual"}
        body = self.page.locator("body").inner_text().strip()
        if len(body) < 25 or re.search(r"Web Page Blocked|Access Denied|403 Forbidden|Request Rejected", body, re.I):
            return {"stage": "blocked"}
        controls = self.available()
        fields = {key: box.evaluate("""e=>e.tagName==='SELECT'
            ? e.selectedIndex>0 : !!e.value.trim()""") for key, box in controls.items()}
        result = {"stage": "form" if fields else "browse", "fields": fields,
                  "focus": focus if focus in fields else next((k for k in fields if not fields[k]), None),
                  "hasError": bool(self.page.locator('[aria-invalid=true]:visible,.alert-danger:visible').count())}
        if self.kind == "centre":
            result["searchable"] = bool(fields.get("postcode"))
            if result["searchable"]:
                pin = controls["postcode"].input_value()
                if re.fullmatch(PATTERNS["postcode"], pin):
                    rows = self.page.locator("table:visible tr:visible").evaluate_all("""(rows,pin)=>rows
                        .filter(row=>!row.querySelector('table') && row.innerText.includes('('+pin+')'))
                        .map(row=>row.innerText.trim().slice(0,320)).slice(0,40)""", pin)
                    result["centres"] = list(dict.fromkeys(rows))
        if focus in controls:
            controls[focus].scroll_into_view_if_needed()
        try:
            shot = self.page.screenshot(type="jpeg", quality=68, timeout=3000,
                                        mask=[self.page.locator(MASK)], mask_color="#26344d")
            if self.on_entry() and not self.page.locator(PROTECTED).count():
                result["image"] = base64.b64encode(shot).decode("ascii")
                result["targets"] = preview_targets(controls)
        except Error:
            pass
        return result

    def handle(self, message):
        action = message.get("action")
        if action == "open" or self.kind in PATHS or not self.page or self.page.is_closed() or action == "show":
            return super().handle(message)
        if action == "handoff":
            self.manual = True
            self.set_window("normal")
            return self.read()
        if not self.on_entry() or self.manual:
            return self.read()
        field = message.get("field")
        if action == "read":
            return self.read(field)
        if action in ("up", "down"):
            self.page.evaluate("n=>scrollBy(0,n*innerHeight*.7)", 1 if action == "down" else -1)
            return self.read()
        controls = self.available()
        if action == "search" and self.kind == "centre" and "postcode" in controls:
            if not re.fullmatch(PATTERNS["postcode"], controls["postcode"].input_value()):
                return {"stage": "invalid"}
            self.page.locator("#searchpin + span button[type=button]").click()
            try:
                self.page.wait_for_function("""pin=>document.body.innerText.includes('('+pin+')')
                    || /no (data|centres?|centers?|records?) found/i.test(document.body.innerText)""",
                    arg=controls["postcode"].input_value(), timeout=8500)
            except BrowserTimeout:
                pass
            return self.read()
        if action != "fill" or field not in controls:
            return {"stage": "changed"}
        value = message.get("value")
        if not isinstance(value, str) or not (re.fullmatch(PATTERNS[field], value)
                                              if field in PATTERNS else validate(field, value)):
            return {"stage": "invalid"}
        target = controls[field]
        dropdown = field in {"day", "month", "year"}
        occupied = target.evaluate("e=>e.selectedIndex>0") if dropdown else target.input_value()
        if occupied and message.get("replace") is not True:
            return {"stage": "occupied"}
        if dropdown:
            value = str(int(value))
            target.select_option(value=value)
        else:
            if target.evaluate("e=>e.maxLength>0 ? e.maxLength : 100") < len(value):
                return {"stage": "invalid"}
            target.fill(value)
            target.blur()
        if not self.on_entry() or target.input_value().casefold() != value.casefold():
            return {"stage": "changed"}
        return self.read()
