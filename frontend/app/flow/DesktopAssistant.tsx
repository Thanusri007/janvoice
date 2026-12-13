"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { API_BASE, transcribeAudioBlob } from "@/services/api";
import { useSpeechSynthesis } from "@/hooks/useSpeechSynthesis";
import { useVoiceRecorder } from "@/hooks/useVoiceRecorder";
import type { LanguageCode } from "@/types/janvoice";
import VoiceMark from "../VoiceMark";
import ProfileMenu from "../ProfileMenu";
import { languages } from "../languages";
import { matchServices, clarify, type Service } from "./services";
import { fields, months, prepare, readSpelling, type Field } from "./panSpeech";
import { copy } from "./guideCopy";
import { usePortal, type Screen } from "./usePortal";
import "./flow.css";
import "./service.css";

const localVoice = process.env.NEXT_PUBLIC_VOICE_API_ENABLED !== "false";
const normal = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/[.!।?]+$/, "");
const restricted = new Set(["pan", "aadhaar"]);
const numbers: Partial<Record<Field, number>> = {
  dob: 8,
  year: 4,
  mobile: 10,
  aadhaar: 12,
  month: 2,
  postcode: 6,
};

export default function HomePage() {
  const [lang, setLang] = useState<LanguageCode>();
  const [services, setServices] = useState<Service[]>([]);
  const [offline, setOffline] = useState(false);
  const [seed, setSeed] = useState("");
  const [attempt, refresh] = useState(0);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const selected = languages.find(([code]) => code === q.get("lang"));
    if (selected) setLang(selected[0]);
    setSeed(q.get("service") === "pan" ? "pan" : "");
    if (
      !localVoice ||
      !["localhost", "127.0.0.1"].includes(location.hostname) ||
      !/^http:\/\/(localhost|127\.0\.0\.1):8000$/.test(API_BASE)
    ) {
      setOffline(true);
      return;
    }
    const controller = new AbortController();
    setOffline(false);
    fetch(API_BASE + "/api/portals", {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (res) => {
        if (!res.ok) throw Error();
        const data = await res.json();
        if (!controller.signal.aborted) setServices(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setOffline(true);
      });
    return () => controller.abort();
  }, [attempt]);
  const choose = (language?: LanguageCode) => {
    setLang(language);
    setSeed("");
    window.history.replaceState(
      null,
      "",
      language ? "/flow?lang=" + language : "/flow",
    );
  };
  if (lang && services.length)
    return (
      <Assistant
        lang={lang}
        directory={services}
        seed={seed}
        back={() => choose()}
      />
    );
  return (
    <main className="studio">
      <header className="mast">
        <Link href="/" className="wordmark">
          <VoiceMark />
          JanVoice
        </Link>
        <nav>
          <Link href="/flow/records">Grievance records ↗</Link>
          <ProfileMenu />
        </nav>
      </header>
      <div className="studioGrid">
        <aside className="folio">
          <small>CIVIC VOICE DESK</small>
          <h1>Government services</h1>
          <p>
            Tell Jan what you need. Get help with the official form in your
            language.
          </p>
          <div className="soundline" aria-hidden="true">
            {Array.from({ length: 39 }, (_, i) => (
              <i
                key={i}
                style={{
                  height:
                    10 + Math.abs(Math.sin(i * 0.42) * Math.cos(i * 0.16)) * 44,
                  animationDelay: i * -0.12 + "s",
                }}
              />
            ))}
          </div>
          <ol>
            {[
              "Choose your language",
              "Describe what you need",
              "Review the official form",
              "Finish on the portal",
            ].map((t, i) => (
              <li key={t} aria-current={i === 0 ? "step" : undefined}>
                <b>0{i + 1}</b>
                {t}
              </li>
            ))}
          </ol>
        </aside>
        <section className="desk">
          <small>01 / LANGUAGE EDITION</small>
          <h2>
            Which language
            <br />
            feels like <em>home?</em>
          </h2>
          <p>Choose the language for your transcript and spoken replies.</p>
          <div className="editions">
            {languages.map(([code, name, native, greeting], i) => (
              <button
                className={"edition " + (lang === code ? "picked" : "")}
                key={code}
                lang={code}
                aria-pressed={lang === code}
                onClick={() => choose(code)}
              >
                <span>
                  {code.toUpperCase()} / 0{i + 1}
                </span>
                <strong>{native}</strong>
                <footer>
                  {name} <b aria-hidden="true">{lang === code ? "●" : "○"}</b>
                </footer>
                <i aria-hidden="true">{greeting}</i>
              </button>
            ))}
          </div>
          {offline && (
            <p role="alert" className="notice">
              The voice assistant needs the local JanVoice server on this
              computer.{" "}
              {localVoice && (
                <button onClick={() => refresh((n) => n + 1)}>Retry</button>
              )}{" "}
              <a
                href="https://www.india.gov.in/services"
                target="_blank"
                rel="noreferrer"
              >
                Browse official services ↗
              </a>
            </p>
          )}
        </section>
      </div>
    </main>
  );
}

function Assistant({
  lang,
  directory,
  seed,
  back,
}: {
  lang: LanguageCode;
  directory: Service[];
  seed: string;
  back: () => void;
}) {
  const te = lang === "te",
    t = copy(lang);
  const [prompt, setPrompt] = useState(t.ask);
  const [input, setInput] = useState("");
  const [ids, setIds] = useState<string[]>([]);
  const [selected, select] = useState<Service>();
  const [view, setView] = useState<Screen>();
  const [active, setActive] = useState<Field>();
  const [busy, setBusy] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [verified, setVerified] = useState(false);
  const [list, setList] = useState(false);
  const [filter, setFilter] = useState("");
  const [note, setNote] = useState("");
  const skipped = useRef(new Set<Field>());
  const tts = useSpeechSynthesis(),
    rec = useVoiceRecorder();
  const recording = rec.status === "recording";
  const locked =
    busy ||
    recording ||
    ["requesting_permission", "stopping"].includes(rec.status);
  const secret = !!active && restricted.has(active);
  const label = (s: Service) => (te ? s.te : s.name);
  const help = (s: Service) => (te ? s.note : s.help);
  const find = (id: string) => directory.find((s) => s.id === id);
  const portal = usePortal(() => {
    if (view) {
      setActive(undefined);
      setView({ stage: "closed" });
      answer("");
      say(t.closed);
    }
  });
  const ask = (words: string) => tts.speak(words, lang + "-IN", lang);
  function say(words: string) {
    setPrompt(words);
    void ask(words);
  }
  function answer(s: string) {
    setInput(s);
    setVerified(false);
    setReveal(false);
  }
  function clear() {
    tts.stop();
    portal.end();
    select(undefined);
    setView(undefined);
    setActive(undefined);
    setIds([]);
    setNote("");
    setFilter("");
    setList(false);
    answer("");
    skipped.current.clear();
  }
  function restart(change = false) {
    if (
      view &&
      !["closed", "blocked", "unavailable"].includes(view.stage) &&
      !window.confirm(
        te
          ? "అధికారిక విండో మూసివేయబడుతుంది. కొనసాగించాలా?"
          : "Close this portal window? Unsaved changes will be lost.",
      )
    )
      return;
    clear();
    if (change) back();
    else say(t.ask);
  }
  useEffect(() => {
    const timer = setTimeout(() => {
      if (seed) route(seed);
      else say(t.ask);
    }, 80);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (!view) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [view]);
  function suggest(s: Service) {
    select(s);
    setList(false);
    setFilter("");
    setNote("");
    say(
      label(s) +
        ". " +
        (te || lang === "en" ? help(s) : "") +
        " " +
        (te ? "తెరవడానికి తెరవండి అని చెప్పండి." : t.open),
    );
  }
  function route(raw: string) {
    const s = normal(raw);
    if (!s) return;
    setList(false);
    setFilter("");
    setNote("");
    let keys = matchServices(s, ids);
    if (!keys.length && ids.length > 1) {
      const index = ["ఒకటి", "రెండు", "మూడు", "నాలుగు", "ఐదు"].indexOf(s);
      const choice = ids[index < 0 ? Number(s) - 1 : index];
      if (choice) keys = [choice];
    }
    if (!keys.length)
      keys = directory
        .filter((v) =>
          [v.name, v.te, v.host].some((n) => n.toLowerCase().includes(s)),
        )
        .map((v) => v.id);
    if (keys[0] === "bank") {
      setIds([]);
      select(undefined);
      say(
        te
          ? "బ్యాంకు కార్డు కోసం మీ బ్యాంకును సంప్రదించండి. పాన్ కార్డు కావాలంటే పాన్ అని చెప్పండి."
          : "Please contact your bank for bank cards. Say PAN if you need a PAN card.",
      );
      return;
    }
    setIds(keys);
    select(undefined);
    if (keys.length === 1 && find(keys[0])) {
      suggest(find(keys[0])!);
      return;
    }
    if (!keys.length) {
      setList(true);
      say(t.clarify);
      return;
    }
    const options = keys.map(find).filter((s): s is Service => !!s);
    say(
      ((te || lang === "en") && clarify(keys, te)) ||
        t.clarify + " " + options.map(label).join(". "),
    );
  }
  const actions: Record<string, string> = {
    captcha: te ? "క్యాప్చాను అధికారిక పేజీలో మీరే పూర్తి చేయండి." : t.manual,
    otp: te
      ? "ఓటీపీ ఇక్కడ చెప్పకండి. అధికారిక పేజీలో మీరే నమోదు చేయండి."
      : t.manual,
    payment: te ? "మొత్తం సరిచూసి అధికారిక పేజీలో మీరే చెల్లించండి." : t.manual,
    documents: te ? "అడిగిన పత్రాలు అధికారిక పేజీలో మీరే జోడించండి." : t.manual,
    receipt: te
      ? "రసీదు వివరాలు అధికారిక పేజీలో సరిచూసి దాచుకోండి."
      : "Check the receipt on the portal.",
    token: te
      ? "ఈమెయిల్‌లో టోకెన్ చూసి మిగిలిన దశలు పూర్తి చేయండి."
      : "Check your email for the token and continue on the portal.",
    error: t.invalid,
    closed: t.closed,
    external: t.manual,
    unknown: t.manual,
    blocked: t.blocked,
    unavailable: t.blocked,
  };
  async function act(action: string, field?: Field) {
    if (!selected) return;
    if (
      action === "fill" &&
      (!active || !input.trim() || (secret && !verified))
    )
      return;
    const message =
      action === "fill" && active
        ? {
            action,
            field: active,
            value: input.trim(),
            replace: view?.fields?.[active] === true,
          }
        : { action, kind: selected.id, field };
    setNote("");
    tts.stop();
    const r = await portal.request(message);
    if (r.stage === "shown") return;
    if (["invalid", "occupied"].includes(r.stage)) {
      say(t.invalid);
      return;
    }
    if (r.stage === "changed") {
      setActive(undefined);
      setView({ stage: "unknown" });
      answer("");
      say(t.invalid + " " + t.read);
      return;
    }
    setView(r);
    if (
      (action === "up" || action === "down") &&
      r.stage === "form" &&
      active &&
      r.fields &&
      active in r.fields
    )
      return;
    answer("");
    setActive(undefined);
    if (r.stage === "form" && r.fields) {
      const visible = r.fields;
      const next =
        field && field in visible
          ? field
          : (Object.keys(visible) as Field[]).find(
              (k) => !visible[k] && !skipped.current.has(k),
            );
      setActive(next);
      const search = r.searchable
        ? te
          ? "కేంద్రాల కోసం వెతకండి అని చెప్పండి."
          : "Search for centres on Bhuvan."
        : "";
      const done = r.centres?.length
        ? te
          ? "ఆధార్ కేంద్రాలు కనిపించాయి. చిరునామాలు ఇక్కడ చూడండి. వెళ్లే ముందు కేంద్రంలో సేవలను నిర్ధారించండి."
          : "Centre addresses are listed below. Check availability before travelling."
        : action === "search"
          ? te
            ? "కేంద్రాల జాబితా ఇంకా కనిపించలేదు. పేజీ మళ్లీ చదవండి."
            : "No centre list detected yet. Refresh the page view."
          : search || t.manual;
      say(
        (r.hasError ? t.invalid + " " : "") + (next ? t.question(next) : done),
      );
      return;
    }
    say(
      r.stage === "browse"
        ? (te || lang === "en" ? help(selected) + " " : "") + t.show
        : actions[r.stage] || t.manual,
    );
  }
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setNote("");
    try {
      await fn();
    } catch {
      setNote(t.retry);
      say(t.retry);
    } finally {
      setBusy(false);
    }
  }
  async function convert(value: string) {
    if (!active) return;
    const suggestion = await prepare(active, value, lang);
    answer(suggestion);
    const size = numbers[active];
    if (
      size &&
      !new RegExp("^[0-9]{" + size + "}$").test(suggestion.replaceAll("/", ""))
    ) {
      say(t.invalid);
      return;
    }
    if (secret) {
      say(te ? "నంబరు సరిచూసి బటన్ నొక్కండి." : t.check);
      return;
    }
    say((te ? readSpelling(suggestion) : suggestion) + ". " + t.check);
  }
  async function heard(raw: string) {
    const s = normal(raw);
    if (!view) {
      if (
        selected &&
        [
          normal(t.open),
          "open",
          "yes",
          "తెరువు",
          "తెరవండి",
          "తిరవండి",
          "తెరావండి",
          "అవును",
        ].includes(s)
      ) {
        await act("open");
        return;
      }
      answer(raw);
      route(raw);
      return;
    }
    if (
      [normal(t.show), "show", "అసలు పేజీ", "అసలు పేజీ తెరవండి"].includes(s)
    ) {
      await act("show");
      return;
    }
    if (selected && !["new", "reprint"].includes(selected.id)) {
      if (/^(కిందకి|కిందకు|క్రిందికి|కింద|down|scroll down)$/.test(s)) {
        await act("down");
        return;
      }
      if (/^(పైకి|పైన|up|scroll up)$/.test(s)) {
        await act("up");
        return;
      }
    }
    const target = (Object.keys(view.fields || {}) as Field[]).find(
      (k) => normal(t.label(k)) === s || fields[k][2].toLowerCase() === s,
    );
    if (target) {
      skipped.current.delete(target);
      await act("read", target);
      return;
    }
    if ([normal(t.read), "refresh", "మళ్లీ చదవండి"].includes(s)) {
      await act("read");
      return;
    }
    if (view.searchable && /వెతక|search/.test(s)) {
      await act("search");
      return;
    }
    if (
      active &&
      input &&
      [normal(t.fill), "నింపు", "నింపండి", "fill", "confirm"].includes(s)
    ) {
      if (secret) say(te ? "మీ నంబరు సరిచూసి బటన్ నొక్కండి." : t.check);
      else await act("fill");
      return;
    }
    if (active && [normal(t.skip), "దాటండి", "skip"].includes(s)) {
      skipped.current.add(active);
      await act("read");
      return;
    }
    if (active) await convert(raw);
    else say(t.show);
  }
  async function record() {
    tts.stop();
    if (!recording) {
      await rec.startRecording();
      return;
    }
    await run(async () => {
      const blob = await rec.stopRecording();
      if (!blob) return;
      const text = te
        ? (await portal.request(blob)).text
        : (await transcribeAudioBlob(blob, lang)).transcript;
      if (!text) {
        say(t.retry);
        return;
      }
      await heard(text);
    });
  }
  useEffect(() => {
    if (recording && rec.durationSeconds >= 25) void record();
  }, [rec.durationSeconds, recording]);
  const keys = Object.keys(view?.fields || {}) as Field[];
  const unavailable =
    view && ["blocked", "closed", "unavailable"].includes(view.stage);
  const canSpeak = !view || ["form", "browse"].includes(view.stage);
  const options = list
    ? directory.filter((s) =>
        [s.name, s.te, s.host]
          .join(" ")
          .toLowerCase()
          .includes(filter.trim().toLowerCase()),
      )
    : ids.map(find).filter((s): s is Service => !!s);
  const doAction = (action: string, key?: Field) => run(() => act(action, key));
  const pick = (service: Service) => {
    answer("");
    suggest(service);
  };
  const title = active
    ? t.label(active)
    : selected
      ? label(selected)
      : view
        ? t.read
        : t.ask;
  return (
    <main className="studio serviceStudio" lang={lang}>
      <header className="mast">
        <Link href="/" className="wordmark">
          <VoiceMark
            active={recording || tts.isPlaying}
            levelRef={rec.audioLevelRef}
          />
          JanVoice
        </Link>
        <nav>
          <button disabled={locked} onClick={() => restart(true)}>
            {languages.find(([code]) => code === lang)?.[2]} ↙
          </button>
          <button disabled={locked} onClick={() => restart()}>
            {t.restart}
          </button>
          <ProfileMenu />
        </nav>
      </header>
      <div className={"svcGrid" + (view ? " connected" : "")}>
        <section className="svcTalk">
          <small>
            {view
              ? "03 / OFFICIAL PORTAL"
              : "02 / " + lang.toUpperCase() + " · JANVOICE"}
          </small>
          <h1>{title}</h1>
          <div role="status" className="svcPrompt">
            {busy
              ? te
                ? "ఒక్క క్షణం…"
                : "…"
              : prompt === title
                ? te
                  ? "మీకు కావాల్సిన ప్రభుత్వ సేవ గురించి చెప్పండి. గుర్తింపు నంబర్లు ఇప్పుడు చెప్పకండి."
                  : "PAN · Aadhaar · Passport · DigiLocker"
                : prompt}
          </div>
          {view?.stage === "browse" && (
            <p>
              {te
                ? "కిందకు, పైకి లేదా అసలు పేజీ అని చెప్పండి."
                : "↓ / ↑ · " + t.show}
            </p>
          )}
          <div className="actions">
            {canSpeak && (
              <button
                className="micro"
                disabled={locked && !recording}
                onClick={record}
              >
                <VoiceMark active={recording} levelRef={rec.audioLevelRef} />
                {recording
                  ? t.stop + " · " + rec.durationSeconds + "s"
                  : t.speak}
              </button>
            )}
            <button
              disabled={locked}
              onClick={() => (tts.isPlaying ? tts.stop() : ask(prompt))}
            >
              {tts.isPlaying ? t.stop : t.replay}
            </button>
          </div>
          {(rec.error || tts.ttsError || tts.autoplayBlocked || note) && (
            <p className="notice" role="alert">
              {note || t.retry}
            </p>
          )}
          {(!view || active) && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (locked || !input.trim()) return;
                if (!active) route(input);
                else void run(() => convert(input));
              }}
            >
              <label>
                {active ? fields[active][2] : te ? "మీ అవసరం" : "Your request"}
                {active === "month" ? (
                  <select
                    value={input}
                    disabled={locked}
                    onChange={(e) => answer(e.target.value)}
                  >
                    <option value="">—</option>
                    {months.map((m, i) => (
                      <option key={m} value={String(i + 1).padStart(2, "0")}>
                        {te ? m : i + 1}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type={secret && !reveal ? "password" : "text"}
                    disabled={locked}
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={active ? 85 : 300}
                    value={input}
                    onChange={(e) => {
                      answer(e.target.value);
                      if (!view) select(undefined);
                    }}
                    placeholder={
                      active
                        ? fields[active][2]
                        : te
                          ? "నాకు కొత్త పాన్ కార్డు కావాలి…"
                          : "I need a new PAN card…"
                    }
                  />
                )}
              </label>
              {secret && (
                <div className="svcChecks">
                  <label>
                    <input
                      type="checkbox"
                      checked={reveal}
                      onChange={(e) => setReveal(e.target.checked)}
                    />
                    {te ? "నంబరు చూపించు" : "Show number"}
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={verified}
                      onChange={(e) => setVerified(e.target.checked)}
                    />
                    {te ? "నంబరు సరిచూశాను" : "I checked the number"}
                  </label>
                </div>
              )}
              <div className="actions">
                {!selected && (
                  <button disabled={locked || !input.trim()} className="action">
                    {t.next} →
                  </button>
                )}
                {active && (
                  <>
                    {input && (
                      <button disabled={locked}>
                        {te
                          ? secret
                            ? "సరిచూడండి"
                            : "మార్చి వినండి"
                          : "Review"}
                      </button>
                    )}
                    <button
                      className="action"
                      type="button"
                      disabled={
                        locked || !input.trim() || (secret && !verified)
                      }
                      onClick={() => doAction("fill")}
                    >
                      {t.fill} →
                    </button>
                    <button
                      type="button"
                      disabled={locked}
                      onClick={() => {
                        skipped.current.add(active);
                        void doAction("read");
                      }}
                    >
                      {t.skip}
                    </button>
                  </>
                )}
              </div>
            </form>
          )}
          {selected && !view && (
            <button
              disabled={locked}
              className="action"
              onClick={() => doAction("open")}
            >
              {t.open} ↗
            </button>
          )}
          {view && (
            <div className="actions">
              {view.searchable && (
                <button
                  disabled={locked}
                  className="action"
                  onClick={() => doAction("search")}
                >
                  {te ? "కేంద్రాలు వెతకండి" : "Search Aadhaar centres"} →
                </button>
              )}
              {!unavailable && (
                <>
                  <button disabled={locked} onClick={() => doAction("read")}>
                    {t.read}
                  </button>
                  <button disabled={locked} onClick={() => doAction("show")}>
                    {t.show} ↗
                  </button>
                </>
              )}
            </div>
          )}
          <p className="fine">
            {te
              ? "వన్ టైమ్ పాస్‌వర్డ్, పాస్‌వర్డ్ లేదా బ్యాంకు పిన్ ఇక్కడ చెప్పకండి."
              : "Keep passwords, OTPs and banking PINs on the official site."}{" "}
            {view &&
              (te
                ? "జన్‌వాయిస్ మూసివేస్తే లేదా 30 నిమిషాలు స్పందించకపోతే అధికారిక విండో మూసివేయబడుతుంది."
                : "Keep this tab open. The browser closes on disconnect or after 30 minutes of inactivity.")}
          </p>
        </section>
        <section className="desk svcPanel">
          {!view ? (
            <>
              <div className="svcPanelHead">
                <small>{directory.length} / SERVICES</small>
                <button
                  disabled={locked}
                  onClick={() => {
                    setList(!list);
                    setFilter("");
                  }}
                >
                  {list ? "×" : te ? "అన్ని సేవలు" : "All services"}
                </button>
              </div>
              {selected && !list ? (
                <>
                  <h2>{label(selected)}</h2>
                  <p>{help(selected)}</p>
                  <small>{selected.host}</small>
                  <div className="actions">
                    <button
                      disabled={locked}
                      onClick={() => {
                        select(undefined);
                        answer("");
                        say(t.ask);
                      }}
                    >
                      ← {t.choose}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <h2>{t.choose}</h2>
                  {list && (
                    <input
                      aria-label={t.choose}
                      placeholder={te ? "సేవ వెతకండి" : "Find a service"}
                      value={filter}
                      onChange={(e) => setFilter(e.target.value)}
                    />
                  )}
                  <div className="svcChoices">
                    {(list || options.length
                      ? options
                      : [
                          "new",
                          "centre",
                          "passport",
                          "locker",
                          "driving",
                          "grievance",
                        ].map((id) => find(id)!)
                    ).map((s) => (
                      <button
                        disabled={locked}
                        key={s.id}
                        onClick={() => pick(s)}
                      >
                        <span>{label(s)}</span>
                        <small>{s.host} ↗</small>
                      </button>
                    ))}
                  </div>
                  {list && !options.length && (
                    <button
                      disabled={locked}
                      onClick={() => pick(find("india")!)}
                    >
                      {label(find("india")!)} ↗
                    </button>
                  )}
                </>
              )}
            </>
          ) : (
            selected && (
              <>
                <div className="svcPanelHead">
                  <small>{selected.host}</small>
                  {!unavailable && (
                    <button disabled={locked} onClick={() => doAction("read")}>
                      ↻ {t.read}
                    </button>
                  )}
                </div>
                {view.image ? (
                  <div className="svcScreen">
                    <div className="svcFrame">
                      <img
                        src={"data:image/jpeg;base64," + view.image}
                        alt={label(selected)}
                      />
                      {keys.map((k) => {
                        const box = view.targets?.[k];
                        if (!box) return null;
                        return (
                          <button
                            key={k}
                            type="button"
                            disabled={locked}
                            title={t.label(k)}
                            aria-label={t.label(k)}
                            aria-pressed={active === k}
                            style={{
                              left: box[0] + "%",
                              top: box[1] + "%",
                              width: box[2] + "%",
                              height: box[3] + "%",
                            }}
                            onClick={() => {
                              skipped.current.delete(k);
                              void doAction("read", k);
                            }}
                          />
                        );
                      })}
                    </div>
                    <div className="svcPanelHead">
                      <small>
                        {te
                          ? "చివరిగా చదివిన పేజీ · వివరాలు దాచాం"
                          : "Last view · inputs masked"}
                      </small>
                      {selected.id !== "new" && selected.id !== "reprint" && (
                        <div className="actions">
                          {(["up", "down"] as const).map((a, i) => (
                            <button
                              key={a}
                              disabled={locked}
                              aria-label={a}
                              onClick={() => doAction(a)}
                            >
                              {i ? "↓" : "↑"}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <p>{unavailable ? t.blocked : t.manual}</p>
                )}
                {keys.length > 0 && (
                  <div className="svcFields">
                    {keys.map((k) => (
                      <button
                        key={k}
                        aria-pressed={active === k}
                        disabled={locked}
                        onClick={() => {
                          skipped.current.delete(k);
                          void doAction("read", k);
                        }}
                      >
                        {view.fields?.[k]
                          ? "✓ "
                          : skipped.current.has(k)
                            ? "– "
                            : "○ "}
                        {t.label(k)}
                      </button>
                    ))}
                  </div>
                )}
                {!!view.centres?.length && (
                  <ol className="svcResults">
                    {view.centres.map((row) => (
                      <li key={row}>{row}</li>
                    ))}
                  </ol>
                )}
                <p className="fine">
                  {selected.id === "centre"
                    ? te
                      ? "వెళ్లే ముందు కేంద్రంలో సేవలు అందుబాటులో ఉన్నాయో సరిచూడండి."
                      : "Check availability before travelling."
                    : t.manual}
                </p>
                {unavailable ? (
                  <>
                    <a
                      className="portalAction"
                      href={selected.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {t.show} ↗
                    </a>
                    {["appointment", "update", "download", "pvc"].includes(
                      selected.id,
                    ) && (
                      <button
                        disabled={locked}
                        onClick={() => {
                          clear();
                          pick(find("centre")!);
                        }}
                      >
                        {label(find("centre")!)}
                      </button>
                    )}
                  </>
                ) : (
                  <button disabled={locked} onClick={() => doAction("handoff")}>
                    {te ? "నేనే కొనసాగిస్తాను" : "Continue manually"} ↗
                  </button>
                )}
              </>
            )
          )}
        </section>
      </div>
    </main>
  );
}
