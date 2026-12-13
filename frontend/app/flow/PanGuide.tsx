"use client";

import { useEffect, useRef, useState } from "react";
import { useVoiceRecorder } from "@/hooks/useVoiceRecorder";
import { useSpeechSynthesis } from "@/hooks/useSpeechSynthesis";
import { API_BASE } from "@/services/api";
import { cardIntent, fields, months, prepare, readSpelling, type Field, type Intent } from "./panSpeech";
import VoiceMark from "../VoiceMark";
import "./pan.css";

type Service = "new" | "reprint";
type View = {stage:string;fields?:Partial<Record<Field,boolean>>;focus?:Field;image?:string;hasError?:boolean;text?:string};
const urls = {
  new:"https://onlineservices.proteantech.in/paam/endUserRegisterContact.html",
  reprint:"https://onlineservices.proteantech.in/paam/ReprintEPan.html",
};
const choices = {
  choose:"కొత్త పాన్ కావాలా? ఇప్పటికే పాన్ ఉంటే మళ్లీ కార్డు కావాలా? కొత్త పాన్ లేదా రీప్రింట్ అని చెప్పండి.",
  bank:"మీరు బ్యాంకు కార్డు గురించి మాట్లాడారా? డెబిట్ లేదా క్రెడిట్ కార్డు కోసం మీ బ్యాంకును సంప్రదించండి. పాన్ కార్డు కావాలంటే కింద ఎంచుకోండి.",
  new:"మీరు భారత పౌరులై, మీకు ఇంతకు ముందు పాన్ లేకపోతే మాత్రమే కొత్త పాన్ కోసం ఫారం తొంభై మూడు తెరవండి. తెరవడానికి తెరువు అని చెప్పండి.",
  reprint:"మీ చివరి దరఖాస్తును ప్రోటీన్ ప్రాసెస్ చేసి ఉంటే లేదా ఇన్‌స్టంట్ ఈ పాన్ పొందితే, అదే చిరునామాకు మరో కార్డు కోరవచ్చు. తెరవడానికి తెరువు అని చెప్పండి.",
};
const steps:Record<string,string> = {
  unknown:"అనుకున్న ఫారం కనిపించడం లేదు. అధికారిక పేజీని తనిఖీ చేసి మళ్లీ చదవండి.",
  manual:"ఈ పేజీలోని వివరాలను మీరే పరిశీలించండి. పేజీ మారినప్పుడు మళ్లీ చదవండి.",
  external:"ఇప్పుడు వేరే పేజీ తెరుచుకుంది. దాని చిరునామా చూసి మీరే కొనసాగండి. ఇక్కడ వివరాలు చెప్పకండి.",
  otp:"ఓటీపీ అడుగుతోంది. దాన్ని అధికారిక పేజీలో మీరే నమోదు చేయండి. ఇక్కడ చెప్పకండి.",
  error:"ఫారంలో లోపం కనిపిస్తోంది. గుర్తించిన వివరాలు సరిచేసి మళ్లీ తనిఖీ చేయండి.",
  captcha:"సమ్మతి వివరాలు చదివి మీరే నిర్ణయించండి. క్యాప్చాను అధికారిక పేజీలో మీరే పూర్తి చేయండి. వివరాలను పరిశీలించి మీరే సమర్పించండి.",
  token:"టోకెన్ గురించి సమాచారం ఉంది. మీ ఈమెయిల్ తనిఖీ చేసి టోకెన్ దాచుకోండి. దరఖాస్తు మిగిలిన దశలు పూర్తి చేయండి.",
  payment:"చెల్లింపు పేజీ కనిపిస్తోంది. మొత్తాన్ని చూసి మీరే చెల్లించండి. పిన్ లేదా ఓటీపీ ఇక్కడ చెప్పకండి.",
  documents:"పత్రాలు అప్‌లోడ్ చేసే దశ కనిపిస్తోంది. కోరిన పత్రాలను అధికారిక పేజీలో మీరే జోడించండి.",
  personal:"వ్యక్తిగత వివరాలు లేదా చిరునామా అడుగుతోంది. మీ పత్రాలతో పోల్చి అధికారిక పేజీలో నమోదు చేయండి.",
  receipt:"రసీదు నంబరు గురించి సమాచారం ఉంది. అధికారిక స్థితి చూసి రసీదును దాచుకోండి.",
  closed:"కనెక్షన్ ముగిసింది. మళ్లీ ప్రారంభించండి.",
  invalid:"వివరాలు సరైన రూపంలో లేవు. అక్షరాలు లేదా అంకెలు సరిచూడండి.",
  occupied:"ఈ గడిలో ఇప్పటికే వివరాలు ఉన్నాయి. పేజీని మళ్లీ చదివి సరిచూసుకోండి.",
  changed:"మార్పును నిర్ధారించలేకపోయాను. పేజీని మళ్లీ చదివి వివరాలు సరిచూడండి.",
  speechError:"సరిగ్గా వినిపించలేదు. మరొకసారి చెప్పండి లేదా టైప్ చేయండి.",
  unavailable:"పేజీతో కనెక్ట్ కాలేకపోయాను. అధికారిక పేజీ చూసి మళ్లీ ప్రయత్నించండి.",
};
const reviewMessage = "మీ వివరాలను అధికారిక పేజీలో సరిచూసుకోండి. సమ్మతి, క్యాప్చా, ఓటీపీ, చెల్లింపు, చివరి సమర్పణ మీరే చేయాలి.";
const digitCounts:Partial<Record<Field,number>>={dob:8,year:4,mobile:10,aadhaar:12,month:2};
const isService = (i:Intent):i is Service => i==="new"||i==="reprint";

export default function PanGuide({intent,onExit}:{intent:Intent;onExit:()=>void}) {
  const [choice,setChoice] = useState(intent);
  const [service,setService] = useState<Service>();
  const [view,setView] = useState<View>({stage:"choose"});
  const [pending,setPending] = useState("");
  const [converting,setConverting]=useState(false);
  const [draft,setDraft] = useState("");
  const [prompt,setPrompt] = useState(choices[intent]);
  const [revealed,setRevealed] = useState(false);
  const [manual,setManual] = useState(false);
  const [checked,setChecked] = useState(false);
  const [review,setReview] = useState(false);
  const socket = useRef<WebSocket|null>(null);
  const skipped = useRef(new Set<Field>());
  const timer = useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const tts=useSpeechSynthesis();
  const recorder=useVoiceRecorder();
  const recording=recorder.status==="recording";
  const locked=!!pending||converting||recording||recorder.status==="requesting_permission"||recorder.status==="stopping";
  const keys=Object.keys(view.fields??{}) as Field[];
  const active=view.stage==="form"&&!manual&&!review?view.focus:undefined;
  const privateField=active==="aadhaar"||active==="pan";
  const shortAnswer=(s:string)=>s.trim().replace(/[.!।]+$/,"");
  const say=(s:string)=>{setPrompt(s);void tts.speak(s,"te-IN","te")};
  const resetAnswer=()=>{setDraft("");setRevealed(false);setChecked(false)};
  const disconnect=()=>{
    clearTimeout(timer.current);
    const ws=socket.current;
    socket.current=null;
    ws?.close();
  };
  useEffect(()=>{
    const initial=setTimeout(()=>say(choices[intent]),100);
    return ()=>{clearTimeout(initial);disconnect()};
  },[intent]);

  function reset() {
    tts.stop();disconnect();resetAnswer();skipped.current.clear();
    setService(undefined);setChoice("choose");setPending("");setView({stage:"choose"});
    setReview(false);setManual(false);say(choices.choose);
  }
  function exit() {
    if(service&&!window.confirm("జన్‌వాయిస్‌తో తెరిచిన అధికారిక విండో కూడా మూసివేయబడుతుంది. బయటకు వెళ్లాలా?")) return;
    disconnect();tts.stop();onExit();
  }

  function send(message:Record<string,unknown>|Blob, label:string) {
    if (pending) return;
    tts.stop();setPending(label);
    const ws=socket.current??new WebSocket(API_BASE.replace(/^http/,"ws")+"/api/pan");
    socket.current=ws;
    const lost=()=>{
      if(socket.current!==ws)return;
      disconnect();setPending("");resetAnswer();setView({stage:"closed"});say(steps.closed);
    };
    ws.onclose=lost;
    ws.onerror=lost;
    timer.current=setTimeout(lost,55000);
    ws.onmessage=async event=>{
      if(socket.current!==ws)return;
      clearTimeout(timer.current);
      const reply:View=JSON.parse(event.data);
      if(reply.stage==="dictation"){
        setPending("");
        try{await heard(reply.text??"")}catch{say(steps.speechError)}
        return;
      } else if(reply.stage==="shown"){
        // The real browser is in front. Retain the current answer.
      } else if(["invalid","occupied","speechError","unavailable","changed"].includes(reply.stage)){
        say(steps[reply.stage]);
        if(reply.stage==="unavailable"&&view.stage==="choose")setView({stage:"unavailable"});
      } else {
        resetAnswer();
        if(reply.stage==="form"&&reply.fields){
          const f=reply.fields;
          const requested=message instanceof Blob?undefined:message.field as Field|undefined;
          const focus=!(message instanceof Blob)&&message.action==="read"&&requested&&requested in f?requested:
            (Object.keys(f) as Field[]).find(k=>!f[k]&&!skipped.current.has(k));
          const complete=!focus;
          setReview(complete);
          setView({...reply,focus});
          const prefix=reply.hasError?steps.error+" ":"";
          say(prefix+(focus?fields[focus][1]:reviewMessage));
        } else {
          setView(reply);say(steps[reply.stage]??steps.manual);
        }
      }
      setPending("");
    };
    const transmit=()=>ws.send(message instanceof Blob?message:JSON.stringify(message));
    if(ws.readyState===WebSocket.OPEN) transmit();
    else if(ws.readyState===WebSocket.CONNECTING) ws.onopen=transmit;
    else lost();
  }

  function open(kind:Service){
    setService(kind);resetAnswer();send({action:"open",kind},"అధికారిక పేజీ తెరుస్తున్నాను…");
  }
  function select(i:Intent){setChoice(i);say(choices[i])}
  function read(field?:Field){send({action:"read",field},"పేజీ చదువుతున్నాను…")}
  function skip(){
    if(active)skipped.current.add(active);
    read();
  }
  function fill(){
    if(!active||!draft.trim())return;
    send({action:"fill",field:active,value:draft.trim(),replace:view.fields?.[active]===true},"గడిని నింపుతున్నాను…");
  }
  async function heard(text:string) {
    const answer=shortAnswer(text);
    if(!service){
      if(isService(choice)&&/^(తెరువు|తెరవండి|తిరవండి|తెరావాండి|తెరావండి|ఓపెన్|ఓపెన్ చేయండి|అవును)$/.test(answer))open(choice);
      else select(cardIntent(answer)??(/రీప్రింట్|మళ్లీ|మళ్ళీ|పోయింది/.test(answer)?"reprint":/కొత్త/.test(answer)?"new":"choose"));
      return;
    }
    if(!active)return;
    if(/^(వదిలేయండి|దాటవేయండి|దాటండి|స్కిప్)$/.test(answer)&&["first","middle"].includes(active)){skip();return}
    if(/^(సరి|నింపు|నింపండి|సరే|నమోదు చేయండి)$/.test(answer)&&draft&&!privateField){fill();return}
    if(/^(మళ్ళీ|మళ్లీ|మళ్లీ చెప్పండి)$/.test(answer)){say(fields[active][1]);return}
    await suggest(active,answer);
  }
  async function suggest(active:Field,answer:string){
    setConverting(true);
    let value:string;
    try {value=await prepare(active,answer)}
    catch {say(steps.speechError);return}
    finally {setConverting(false)}
    setDraft(value);setChecked(false);setRevealed(false);
    const count = digitCounts[active];
    if(count && !new RegExp("^[0-9]{"+count+"}$").test(value.replaceAll("/",""))){
      say("అంకెలు సరిపోలేదు. ఒక్కొక్క అంకె స్పష్టంగా మళ్లీ చెప్పండి లేదా టైప్ చేయండి.");return;
    }
    say(privateField?"నంబరు సరిచూసి కింద బటన్ నొక్కండి.":"ఇలా విన్నాను. "+readSpelling(value)+". సరైనదైతే నింపండి అని చెప్పండి. లేదా మళ్లీ చెప్పండి.");
  }
  async function record(){
    if(!recording){tts.stop();await recorder.startRecording();return}
    const blob=await recorder.stopRecording();
    if(blob)send(blob,"మీ మాటలు వింటున్నాను…");
  }
  useEffect(()=>{if(recording&&recorder.durationSeconds>=25)void record()},[recording,recorder.durationSeconds]);

  return <section className="panGuide" lang="te" aria-label="పాన్ సహాయం">
    <div className="panTop"><b>JanVoice <span>/ PAN</span></b>
      <button disabled={locked} onClick={exit}>← వెనక్కి</button>
    </div>
    <div className="panSplit"><div className="panTalk">
      <small>{service==="new"?"FORM 93 · INDIA":service==="reprint"?"PAN · REPRINT":"తెలుగు  /  PAN SERVICES"}</small>
      <h1>{active?fields[active][0]:service?(manual?"అధికారిక పేజీ":"మీ దరఖాస్తు"):"పాన్ కార్డు సహాయం"}</h1>
      <div role="status" className="panPrompt">{pending||prompt}</div>
      <div className="actions">
        {!manual&&(active||!service)&&view.stage!=="closed"&&<button className="micro" disabled={locked&&!recording} onClick={record}>
          <VoiceMark active={recording||tts.isPlaying} levelRef={recorder.audioLevelRef}/>{recording?"ఆపండి · "+recorder.durationSeconds+"s":"మాట్లాడండి"}</button>}
        <button disabled={locked} onClick={()=>tts.isPlaying?tts.stop():say(prompt)}>{tts.isPlaying?"ఆపండి":"మళ్లీ వినండి"}</button>
      </div>
      {recorder.error&&<p role="alert">మైక్ అందుబాటులో లేదు. అనుమతి ఇవ్వండి లేదా టైప్ చేయండి.</p>}
      {(tts.ttsError||tts.autoplayBlocked)&&<p role="alert">శబ్దం రాకపోతే మళ్లీ వినండి బటన్ నొక్కండి.</p>}
      {!service&&view.stage!=="closed"&&<>
        <div className="panOptions">{(["new","reprint"] as const).map(i=>
          <button key={i} disabled={locked} aria-pressed={choice===i} onClick={()=>select(i)}>{i==="new"?"కొత్త పాన్":"మరో కాపీ"}<small>{i==="new"?"FORM 93":"REPRINT"}</small></button>)}</div>
        {isService(choice)&&<button className="action" disabled={locked} onClick={()=>open(choice)}>ప్రోటీన్ పేజీ తెరవండి ↗</button>}
      </>}
      {active&&<>
        <label>{fields[active][2]}
          {active==="month"?<select disabled={locked} value={draft} onChange={e=>setDraft(e.target.value)}>
            <option value="">నెల ఎంచుకోండి</option>
            {months.map((m,i)=><option key={m} value={String(i+1).padStart(2,"0")}>{m}</option>)}
          </select>:<input key={active} autoComplete="off" spellCheck={false} type={privateField&&!revealed?"password":"text"}
            disabled={locked} value={draft} onChange={e=>{setDraft(e.target.value);setChecked(false)}}/>}
        </label>
        {privateField&&<label className="panCheck"><input type="checkbox" checked={revealed} onChange={e=>setRevealed(e.target.checked)}/> నంబరు చూపించు</label>}
        {privateField&&<label className="panCheck"><input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)}/> నంబరు సరిచూశాను</label>}
        <div className="actions">{/[\u0c00-\u0c7f]/.test(draft)&&<button disabled={locked} onClick={()=>void suggest(active,draft)}>తెలుగు నుంచి మార్చండి</button>}
        <button className="action" disabled={locked||!draft.trim()||(privateField&&!checked)} onClick={fill}>{view.fields?.[active]?"వివరం మార్చండి":"నింపండి"} →</button>
        {["first","middle"].includes(active)&&<button disabled={locked} onClick={skip}>దాటవేయండి</button>}</div>
      </>}
      {service&&view.stage!=="closed"&&<div className="actions">
        <button disabled={locked} onClick={()=>read()}>పేజీ మళ్లీ చదవండి</button>
        <button disabled={locked} onClick={()=>send({action:"show"},"తెరుస్తున్నాను…")}>అసలు పేజీ ↗</button>
        {!manual&&<button className={review?"action":""} disabled={locked} onClick={()=>{setManual(true);resetAnswer();setView({stage:"manual"});send({action:"handoff"},"పేజీ తెరుస్తున్నాను…")}}>నేనే కొనసాగిస్తాను ↗</button>}
      </div>}
      {view.stage==="closed"||view.stage==="unavailable"?<button disabled={locked} onClick={reset}>మళ్లీ ప్రారంభించండి</button>:null}
    </div>
    <aside className="panPortal">
      <small>{service?"PROTEAN  /  onlineservices.proteantech.in":"ప్రారంభించే ముందు"}</small>
      {!service?<><h2>మీ మాటల్లో చెప్పండి</h2><p>“నాకు కొత్త పాన్ కార్డు కావాలి”</p><p>“నా పాన్ కార్డు పోయింది. మరో కాపీ కావాలి”</p>
      <p>మీ మాటలను ఈ కంప్యూటర్‌లోనే వచనంగా మారుస్తాం. నింపండి అన్నప్పుడు ఆ వివరాలు ప్రోటీన్ పేజీలో చేరతాయి. పేర్ల స్పెల్లింగ్ పత్రాలతో పోల్చుకోండి.</p></>:<>
      {view.image&&<figure><img src={"data:image/jpeg;base64,"+view.image} alt="ప్రోటీన్ ఫారంలోని ప్రస్తుత భాగం"/><figcaption>చివరిగా చదివిన భాగం · వ్యక్తిగత వివరాలు దాచాం</figcaption></figure>}
      {view.fields&&<><h2>ఫారంలో వివరాలు</h2><div className="panFields">{keys.map(k=>
        <button key={k} disabled={locked} aria-pressed={k===active} onClick={()=>{skipped.current.delete(k);read(k)}}>{fields[k][0]}<span>{view.fields?.[k]?"నింపారు":skipped.current.has(k)?"దాటారు":"ఖాళీ"}</span></button>)}</div></>}
      <p>జన్‌వాయిస్ తెరిచి ఉంచండి. మూసివేస్తే లేదా 30 నిమిషాలు స్పందించకపోతే అధికారిక విండో కూడా మూసివేయబడుతుంది.</p>
      {["unavailable","closed","unknown"].includes(view.stage)&&<a href={urls[service]} target="_blank" rel="noopener noreferrer">వేరే ట్యాబ్‌లో నేరుగా తెరవండి ↗</a>}
      </>}
      <p className="panNote">{reviewMessage} పిన్ లేదా ఓటీపీ ఇక్కడ చెప్పకండి.</p>
    </aside></div>
  </section>
}
