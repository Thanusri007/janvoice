"""One isolated, visible browser per local PAN conversation. No submit or arbitrary click API."""
import base64
import re
from datetime import date, datetime
from urllib.parse import urlsplit

from playwright.sync_api import Error, sync_playwright

ORIGIN = "https://onlineservices.proteantech.in"
PATHS = {"new": "/paam/endUserRegisterContact.html", "reprint": "/paam/ReprintEPan.html"}
FORMS = {"new": "registerForm", "reprint": "reprintDownloadEPan"}
# Both the ID and the field name must match. No selectors supplied by the client.
FIELDS = {
    "new": {
        "first": ("f_name_end", "firstName"),
        "middle": ("m_name_end", "middleName"),
        "last": ("l_name_end", "lastName"),
        "dob": ("date_of_birth_reg", "dateOfBirth"),
        "email": ("email_id2", "emailId"),
        "mobile": ("rvContactNo", "rvContactNo"),
    },
    "reprint": {
        "pan": ("reprintrvPanNum", "pan_num"),
        "aadhaar": ("reprintRVAadhaarNum", "aadhaar"),
        "month": ("month", "dobMonth"),
        "year": ("year", "dobYear"),
    },
}
FORM_93 = re.compile(r"New PAN\s*-\s*Form No\.\s*93\s*\(Indian Citizen\)", re.I)


def validate(field, value):
    if not isinstance(value, str) or not value or len(value) > 75:
        return False
    if field == "dob":
        try:
            born = datetime.strptime(value, "%d/%m/%Y").date()
            return born.strftime("%d/%m/%Y") == value and 1900 <= born.year and born <= date.today()
        except ValueError:
            return False
    if field == "year":
        return bool(re.fullmatch("[0-9]{4}", value)) and 1900 <= int(value) <= date.today().year
    patterns = {
        "first": r"[A-Z][A-Z ]{1,24}", "middle": r"[A-Z][A-Z ]{0,24}",
        "last": r"[A-Z][A-Z ]{1,74}", "mobile": r"[6-9][0-9]{9}",
        "email": r"(?=.{3,40}$)[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}",
        "pan": r"[A-Z]{3}P[A-Z][0-9]{4}[A-Z]", "aadhaar": r"[2-9][0-9]{11}",
        "month": r"0[1-9]|1[0-2]",
    }
    return field in patterns and bool(re.fullmatch(patterns[field], value))


def preview_targets(controls, clip=None):
    """Map a preview to reviewed field names. Never accept clicks at raw coordinates."""
    targets = {}
    for key, control in controls.items():
        box = control.evaluate("""(e,clip)=>{
            const target=e.tagName==="SELECT" && e.nextElementSibling?.classList.contains("select2")
                ? e.nextElementSibling : e;
            const b=target.getBoundingClientRect();
            const x=clip ? b.x+scrollX-clip.x : b.x, y=clip ? b.y+scrollY-clip.y : b.y;
            const w=clip?.width||innerWidth, h=clip?.height||innerHeight;
            if (x<0||y<0||b.width<8||b.height<8||x+b.width>w+1||y+b.height>h+1)return null;
            return [x/w*100,y/h*100,b.width/w*100,b.height/h*100];
        }""", clip)
        if box:
            targets[key] = box
    return targets


class Portal:
    def __init__(self):
        self.driver = self.browser = self.page = None
        self.kind = None
        self.manual = False

    def launch(self, kind):
        if self.driver:
            raise ValueError
        self.kind = kind
        self.driver = sync_playwright().start()
        for channel in ("chrome", "msedge", None):
            try:
                self.browser = self.driver.chromium.launch(
                    headless=False, channel=channel, chromium_sandbox=True,
                    args=["--window-size=1050,800"],
                )
                break
            except Error:
                continue
        if not self.browser:
            raise RuntimeError("browser")
        self.page = self.browser.new_page(no_viewport=True, accept_downloads=False)
        self.page.set_default_timeout(3500)
        self.window = self.page.context.new_cdp_session(self.page)
        self.window_id = self.window.send("Browser.getWindowForTarget")["windowId"]
        self.set_window("minimized")

    def set_window(self, state):
        self.window.send("Browser.setWindowBounds", {
            "windowId": self.window_id, "bounds": {"windowState": state}
        })
        if state == "normal":
            self.page.bring_to_front()

    def open(self, kind):
        if kind not in PATHS:
            raise ValueError
        self.launch(kind)
        response = self.page.goto(ORIGIN + PATHS[kind], wait_until="domcontentloaded", timeout=30000)
        if not response or not response.ok or not self.on_form():
            return {"stage": "unknown"}
        if kind == "new":
            # Protean reuses value 49A for forms 93 and 94. Select the exact visible label.
            application = self.form.locator('select#type[name="requestType"]')
            labels = [s for s in application.locator("option").all_text_contents() if FORM_93.fullmatch(s.strip())]
            if len(labels) != 1:
                return {"stage": "unknown"}
            application.select_option(label=labels[0].strip())
            category = self.form.locator('select#cat_applicant1[name="category"]')
            if category.is_visible() and category.input_value() != "P":
                category.select_option(label="INDIVIDUAL")
        return self.read()

    @property
    def form(self):
        return self.page.locator("form#" + FORMS[self.kind])

    def on_form(self):
        url = urlsplit(self.page.url)
        return (url.scheme == "https" and url.netloc == "onlineservices.proteantech.in"
                and url.path == PATHS[self.kind] and self.form.is_visible())

    def supported(self):
        if not self.on_form() or self.manual:
            return False
        if self.kind == "reprint":
            return True
        selected = self.form.locator("select#type option:checked").inner_text().strip()
        category = self.form.locator("#cat_applicant1")
        return bool(FORM_93.fullmatch(selected)) and (not category.is_visible() or category.input_value() == "P")

    def control(self, field):
        ident, name = FIELDS[self.kind][field]
        tag = "select" if field == "month" else 'input[type="text"]'
        return self.form.locator(f'{tag}#{ident}[name="{name}"]:visible')

    def guidance(self):
        # After the first form, inspect only known page signals on the provider origin.
        # No text, values or screenshots from a verification or payment page leave the browser.
        if not self.page.url.startswith(ORIGIN + "/paam/"):
            return {"stage": "external"}
        return {"stage": self.page.evaluate(r"""() => {
          const visible = el => el.getClientRects().length > 0;
          if ([...document.querySelectorAll('input')].some(el => visible(el) &&
            /otp|one-time-code/i.test(el.name+' '+el.id+' '+el.autocomplete))) return 'otp';
          if ([...document.querySelectorAll('.alert-danger,.validation-error,[aria-invalid=true],label.error')].some(visible)) return 'error';
          const text = document.body.innerText;
          if (/acknowledg(e)?ment number/i.test(text)) return 'receipt';
          if (/token number (has been|is) generated/i.test(text)) return 'token';
          if (/make payment|payment gateway|mode of payment/i.test(text)) return 'payment';
          if (/upload (supporting )?documents/i.test(text)) return 'documents';
          if (/personal details|contact & other details/i.test(text)) return 'personal';
          if ([...document.querySelectorAll('iframe[src*="recaptcha"],.g-recaptcha')].some(visible)) return 'captcha';
          return 'manual';
        }""")}

    def read(self, focus=None):
        if not self.supported():
            return self.guidance() if self.manual or not self.on_form() else {"stage": "unknown"}
        fields = {}
        for key in FIELDS[self.kind]:
            control = self.control(key)
            if control.count() != 1 or not control.is_editable():
                continue
            fields[key] = control.evaluate("""e => e.tagName === 'SELECT'
              ? /^(0[1-9]|1[0-2])$/.test(e.value) : !!e.value.trim()""")
        if fields.keys() != FIELDS[self.kind].keys():
            return {"stage": "unknown"}
        current = focus if focus in fields else next((k for k in fields if not fields[k]), next(iter(fields)))
        result = {"stage": "form", "fields": fields, "focus": current,
                  "hasError": self.form.locator(".has-error:visible, label.error:visible, [aria-invalid=true]:visible").count() > 0}
        # Capture the live field area only, excluding the consent and CAPTCHA section.
        try:
            ids = [spec[0] for spec in FIELDS[self.kind].values()]
            if self.kind == "new":
                ids.append("type")
            clip = self.form.evaluate("""(form,ids) => {
                const boxes = ids.map(id=>form.querySelector('#'+id)?.closest('.form-group')?.getBoundingClientRect());
                if (boxes.some(box=>!box)) return null;
                const top = Math.min(...boxes.map(b=>b.top));
                const left = Math.min(...boxes.map(b=>b.left));
                return {x:left+scrollX,y:top+scrollY,width:Math.max(...boxes.map(b=>b.right))-left,
                        height:Math.max(...boxes.map(b=>b.bottom))-top};
            }""", ids)
            if clip and clip["height"] < 1200 and self.supported():
                shot = self.page.screenshot(type="jpeg", quality=80, timeout=2500,
                    full_page=True, clip=clip,
                    mask=[self.page.locator("input:visible, textarea:visible, iframe:visible")],
                    mask_color="#26344d", caret="hide")
                if self.on_form():
                    result["image"] = base64.b64encode(shot).decode("ascii")
                    result["targets"] = preview_targets({k: self.control(k) for k in fields}, clip)
        except Error:
            pass  # A preview failure must never cause a retry of a successful write.
        return result

    def handle(self, message):
        action = message.get("action")
        if action == "open":
            return self.open(message.get("kind"))
        if not self.page or self.page.is_closed():
            return {"stage": "closed"}
        if action == "show":
            self.set_window("normal")
            return {"stage": "shown"}
        if action == "handoff":
            self.manual = True
            self.set_window("normal")
            return self.guidance()
        field = message.get("field")
        if action == "read":
            return self.read(field)
        if action != "fill" or field not in FIELDS[self.kind] or not self.supported():
            raise ValueError
        value = message.get("value")
        if not validate(field, value):
            return {"stage": "invalid"}
        target = self.control(field)
        if target.count() != 1 or not target.is_editable():
            return {"stage": "changed"}
        if target.input_value() and field != "month" and message.get("replace") is not True:
            return {"stage": "occupied"}
        if field == "month":
            if target.input_value() in [f"{m:02}" for m in range(1, 13)] and message.get("replace") is not True:
                return {"stage": "occupied"}
            target.select_option(value=value)
        else:
            target.fill(value)
            target.blur()
        if not self.on_form() or target.input_value().casefold() != value.casefold():
            return {"stage": "changed"}
        return self.read()

    def close(self):
        try:
            if self.browser:
                self.browser.close()
        finally:
            if self.driver:
                self.driver.stop()
