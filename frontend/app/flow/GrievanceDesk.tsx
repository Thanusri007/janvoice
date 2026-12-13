"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  fetchSystemStatus,
  JanVoiceApiError,
  fetchApplicationPacket,
  sendAgentTurn,
  trackGrievanceById,
  transcribeAudioBlob,
  janVoiceFetch,
} from "@/services/api";
import { useSpeechSynthesis } from "@/hooks/useSpeechSynthesis";
import { useVoiceRecorder } from "@/hooks/useVoiceRecorder";
import type {
  AgentTurnResponse,
  ApplicationPacket,
  GrievanceRecord,
  LanguageCode,
  OfficialTrackingRecord,
  SystemStatus,
} from "@/types/janvoice";

import Link from "next/link";
import { languages } from "../languages";
import { API_BASE } from "@/services/api";
import VoiceMark from "../VoiceMark";
import ProfileMenu from "../ProfileMenu";
import ApplicationHandoff from "./ApplicationHandoff";
import CivicComplaintPanel from "./CivicComplaintPanel";
import "./flow.css";
const LANGUAGES = languages.map(([code,name,native]) => ({code,name,native,bcp47:code+"-IN"}));
const voiceApiEnabled = process.env.NEXT_PUBLIC_VOICE_API_ENABLED !== "false";
const firebaseRecords = process.env.NEXT_PUBLIC_STORAGE_BACKEND === "firestore";
type Resource = {id:string;name:string;notes:string;url:string;source_url:string};
export default function HomePage() {
  const [activeTab, setActiveTab] = useState<"file" | "application" | "track" | "civic">("file");
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [language, setLanguage] = useState<LanguageCode>("en");
  const [agentState, setAgentState] = useState<AgentTurnResponse | null>(null);
  const [transcriptText, setTranscriptText] = useState("");
  const [correctionField,setCorrectionField]=useState("");
  const [lastHeard,setLastHeard]=useState("");
  const [lowConfidence, setLowConfidence] = useState(false);

  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Tracking state
  const [trackId, setTrackId] = useState("");
  const [trackedRecord, setTrackedRecord] = useState<GrievanceRecord | null>(null);
  const [trackError, setTrackError] = useState<string | null>(null);

  const [savedSession,setSavedSession]=useState("");
  const [resources,setResources]=useState<Resource[]>([]);
  const [consent,setConsent]=useState(false);
  const [applicationPacket,setApplicationPacket]=useState<ApplicationPacket|null>(null);
  useEffect(()=>{
    const preferred=new URLSearchParams(location.search).get("lang");
    const match=LANGUAGES.find(l=>l.code===preferred);
    if(match)setLanguage(match.code);
    setSavedSession(voiceApiEnabled ? localStorage.getItem("janvoice-session")||"" : "");
  },[]);
  useEffect(()=>{
    const draft=agentState?.draft;
    setResources([]);
    if(!draft?.category || !draft.state)return;
    const controller=new AbortController();
    const params=new URLSearchParams({category:draft.category,state:draft.state});
    janVoiceFetch(API_BASE+"/api/services/discover?"+params,{signal:controller.signal})
      .then(r=>r.ok?r.json():null).then(d=>{if(!controller.signal.aborted)setResources(d?.services||[])})
      .catch(()=>{});
    return ()=>controller.abort();
  },[agentState?.draft.category,agentState?.draft.state]);
  async function resume(){
    setBusy(true);setErrorMsg(null);
    try{
      const r=await janVoiceFetch(API_BASE+"/api/sessions/"+encodeURIComponent(savedSession));
      if(!r.ok)throw Error("Could not reopen this draft.");
      const d=await r.json();
      setLanguage(d.language);
      setAgentState({...d,agent_message:d.next_prompt,ready_for_confirmation:d.state==="AWAITING_CONFIRMATION",suggested_categories:systemStatus?.categories||[]});
      tts.speak(d.next_prompt,d.language+"-IN",d.language);
    }catch(e){setErrorMsg(String(e))}finally{setBusy(false)}
  }
  async function forget(){
    if(!window.confirm("Delete this session and its JanVoice grievance record?"))return;
    setBusy(true);
    try{
      const r=await janVoiceFetch(API_BASE+"/api/sessions/"+encodeURIComponent(savedSession),{method:"DELETE"});
      if(!r.ok && r.status!==404)throw Error("Could not delete this session.");
      localStorage.removeItem("janvoice-session");setSavedSession("");setAgentState(null);setTranscriptText("");setApplicationPacket(null);setTrackedRecord(null);tts.stop();recorder.cancelRecording();
    }catch(e){setErrorMsg(String(e))}finally{setBusy(false)}
  }
  const recorder = useVoiceRecorder();
  const tts = useSpeechSynthesis();


  const loadStatus = useCallback(async () => {
    if (!voiceApiEnabled) {
      setStatusError("Voice, grievance saving and tracking are offline in this static deployment. No audio or grievance details will be collected or saved.");
      return;
    }
    try {
      const status = await fetchSystemStatus();
      setSystemStatus(status);
      setStatusError(null);
    } catch (err) {
      setStatusError(
        err instanceof Error
          ? err.message
          : "Cannot reach JanVoice backend at http://127.0.0.1:8000."
      );
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const currentLangObj = LANGUAGES.find((l) => l.code === language) || LANGUAGES[1];

  const handleStartSession = async (selectedLang: LanguageCode) => {
    if (!voiceApiEnabled) return;
    setLanguage(selectedLang); setLastHeard("");setCorrectionField("");
    setErrorMsg(null);
    setTranscriptText("");
    setLowConfidence(false);
    setBusy(true);
    setBusyLabel("Starting session...");
    try {
      const res = await sendAgentTurn({ language: selectedLang, action: "start" });
      setAgentState(res);
      localStorage.setItem("janvoice-session",res.session_id);setSavedSession(res.session_id);
      const langInfo = LANGUAGES.find((l) => l.code === selectedLang) || LANGUAGES[1];
      tts.speak(res.agent_message, langInfo.bcp47, selectedLang);
    } catch (err) {
      setErrorMsg(err instanceof JanVoiceApiError ? err.message : "Failed to start session.");
    } finally {
      setBusy(false);
      setBusyLabel("");
    }
  };

  const handleStopAndTranscribe = async () => {
    setErrorMsg(null);
    const blob = await recorder.stopRecording();
    if (!blob) return;

    setBusy(true);
    setBusyLabel("Transcribing speech locally...");
    try {
      const result = await transcribeAudioBlob(blob, language);
      setTranscriptText(result.transcript);
      if(!result.low_confidence && agentState?.ready_for_confirmation && correctionField){
        setLastHeard(result.transcript);
        tts.speak(result.transcript,currentLangObj.bcp47,language);
      } else if(agentState && ["COLLECTING_DISTRICT","COLLECTING_VILLAGE"].includes(agentState.state)){
        setLastHeard(result.transcript);
        tts.speak(result.transcript,currentLangObj.bcp47,language);
      } else if(!result.low_confidence && !agentState?.ready_for_confirmation){
        const reply=await sendAgentTurn({session_id:agentState?.session_id,language,action:"message",user_input:result.transcript});
        setAgentState(reply);setLastHeard(result.transcript);setTranscriptText("");
        tts.speak(reply.agent_message,currentLangObj.bcp47,language);
      }
      setLowConfidence(result.low_confidence);
    } catch (err) {
      setErrorMsg(
        err instanceof JanVoiceApiError
          ? `${err.code}: ${err.message}`
          : "Speech transcription failed. You can type your response below."
      );
    } finally {
      setBusy(false);
      setBusyLabel("");
    }
  };

  const handleSendResponse = async (overrideText?: string) => {
    if (!agentState) return;
    const textToSend = (overrideText ?? transcriptText).trim();
    if (!textToSend) {
      setErrorMsg("Please record your voice or type your response before continuing.");
      return;
    }

    setErrorMsg(null);
    setBusy(true);
    setBusyLabel("Processing your response...");
    try {
      const res = await sendAgentTurn({
        session_id: agentState.session_id,
        language,
        action: agentState.ready_for_confirmation && /^(confirm|నిర్ధారించండి|पुष्टि करें|உறுதி செய்|സ്ഥിരീകരിക്കുക|પુષ્ટિ કરો|ದೃಢೀಕರಿಸಿ|पुष्टी करा)[.!।]?$/i.test(textToSend) ? "confirm" : "message",
        user_input: textToSend,
      });
      setAgentState(res);
      setTranscriptText("");
      setLowConfidence(false);
      tts.speak(res.agent_message, currentLangObj.bcp47, language);
    } catch (err) {
      setErrorMsg(err instanceof JanVoiceApiError ? err.message : "Could not process response.");
    } finally {
      setBusy(false);
      setBusyLabel("");
    }
  };

  const handleUpdateField = async (fieldName: string, fieldValue: string) => {
    if (!agentState) return;
    setErrorMsg(null);
    setBusy(true);
    setBusyLabel("Updating summary...");
    try {
      const res = await sendAgentTurn({
        session_id: agentState.session_id,
        language,
        action: "update_field",
        field_name: fieldName,
        field_value: fieldValue,
      });
      setAgentState(res);
      setTranscriptText("");setCorrectionField("");
      tts.speak(fieldValue+". "+res.agent_message,currentLangObj.bcp47,language);
    } catch (err) {
      setErrorMsg(err instanceof JanVoiceApiError ? err.message : "Failed to update field.");
    } finally {
      setBusy(false);
      setBusyLabel("");
    }
  };

  const handleConfirmSave = async () => {
    if (!agentState) return;
    setErrorMsg(null);
    setBusy(true);
    setBusyLabel("Saving grievance...");
    try {
      const res = await sendAgentTurn({
        session_id: agentState.session_id,
        language,
        action: "confirm",
      });
      setAgentState(res);
      tts.speak(res.agent_message, currentLangObj.bcp47, language);
    } catch (err) {
      setErrorMsg(err instanceof JanVoiceApiError ? err.message : "Failed to save grievance.");
    } finally {
      setBusy(false);
      setBusyLabel("");
    }
  };

  const openHandoff = async (referenceId: string) => {
    setBusy(true);setBusyLabel("Preparing your local filing notes...");setErrorMsg(null);
    try {
      const packet = await fetchApplicationPacket(referenceId);
      setApplicationPacket(packet);setActiveTab("application");
    } catch (err) {
      setErrorMsg(err instanceof JanVoiceApiError ? err.message : "Could not prepare the filing notes.");
    } finally { setBusy(false);setBusyLabel(""); }
  };

  const handleTrackSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackError(null);
    setTrackedRecord(null);
    if (!trackId.trim()) {
      setTrackError("Please enter your JanVoice Reference ID.");
      return;
    }
    try {
      const record = await trackGrievanceById(trackId);
      setTrackedRecord(record);
    } catch (err) {
      setTrackError(
        err instanceof JanVoiceApiError ? err.message : "Could not find that reference ID."
      );
    }
  };

  const review = !!agentState?.ready_for_confirmation;
  const saved = agentState?.state === "SAVED";
  const recording = recorder.status === "recording";
  const locked = busy || recording || recorder.status === "requesting_permission";
  const fields = ["complaint","category","state","district","village","citizen_name","pension_id"] as const;
  const placeTurn = ["COLLECTING_DISTRICT","COLLECTING_VILLAGE"].includes(agentState?.state || "");
  const [names,setNames]=useState<string[]>([]);
  const field=placeTurn?(agentState?.state==="COLLECTING_DISTRICT"?"district":"village"):review?correctionField:"";
  const stateName=agentState?.draft.state||"";
  const districtName=agentState?.draft.district||"";
  useEffect(()=>{
    setNames([]);
    if(!["district","village"].includes(field)||!transcriptText.trim())return;
    const controller=new AbortController();
    const timer=setTimeout(async()=>{
      try{
        const params=new URLSearchParams({language,text:transcriptText,field,state:stateName,district:districtName});
        const res=await janVoiceFetch(API_BASE+"/api/places?"+params,{signal:controller.signal});
        if(res.ok){const data=await res.json();if(!controller.signal.aborted)setNames(data.names);}
      }catch{}
    },180);
    return ()=>{clearTimeout(timer);controller.abort()};
  },[field,language,transcriptText,stateName,districtName]);
  const speak = (text:string) => tts.speak(text,currentLangObj.bcp47,language);
  const step = !agentState ? 0 : saved ? 3 : review ? 2 : 1;
  const restart = () => {tts.stop();recorder.cancelRecording();setAgentState(null);setTranscriptText("");setLastHeard("");setErrorMsg(null);};
  return <main className="studio">
    <header className="mast"><Link href="/" className="wordmark"><VoiceMark active={recording || tts.isPlaying} levelRef={recorder.audioLevelRef}/> JanVoice</Link><nav aria-label="Workspace"><button aria-pressed={activeTab==="file"} disabled={locked} onClick={()=>setActiveTab("file")}>File grievance</button><button aria-pressed={activeTab==="application"} disabled={locked||!applicationPacket||!voiceApiEnabled} onClick={()=>setActiveTab("application")}>Portal handoff</button><button aria-pressed={activeTab==="track"} disabled={locked||!voiceApiEnabled} onClick={()=>setActiveTab("track")}>Track Status</button><button aria-pressed={activeTab==="civic"} disabled={locked||!voiceApiEnabled} onClick={()=>setActiveTab("civic")}>Civic issue</button></nav><div className="mastActions"><ProfileMenu/></div></header>
    <div className="studioGrid"><aside className="folio"><small>CIVIC VOICE DESK</small><h1>{activeTab==="track"?"Your records":"Your grievance"}</h1><p>One conversation, from your first words to a record you can keep.</p>
    <div className="soundline" aria-hidden="true">{Array.from({length:39},(_,i)=><i key={i} style={{height:10+Math.abs(Math.sin(i*.42)*Math.cos(i*.16))*44,animationDelay:(i*-.12)+"s"}}/>)}</div>
    <ol>{["Set your language","Tell your story","Check the details","Keep your reference"].map((t,i)=><li key={t} aria-current={i===step?"step":undefined}><b>0{i+1}</b>{t}</li>)}</ol>
    <p className="fine">Your record stays on this installation. Complete official filing on the relevant government portal.</p>
    {savedSession&&<div className="actions">{!agentState&&<button disabled={locked} onClick={resume}>Resume session</button>}<button disabled={locked} onClick={forget}>Delete session</button></div>}</aside>
    <section className="desk" aria-label="Conversation workspace">
    {[statusError,errorMsg,recorder.error?.message,tts.ttsError].filter(Boolean).map((e,i)=><p className="notice" role="alert" key={i}>{e}</p>)}
    {systemStatus&&!systemStatus.speech_model.installed&&<p className="notice">Local Speech Model Setup Required for Whisper. You can still type.</p>}
    {activeTab==="civic"?<CivicComplaintPanel language={language}/>:activeTab==="track"?<section aria-label="Track Grievance"><small>RECORD LOOKUP</small><h2>Find your grievance.</h2><form onSubmit={handleTrackSearch}><label>JanVoice reference ID<input aria-label="JanVoice Reference ID" value={trackId} placeholder="JV-…" onChange={e=>setTrackId(e.target.value)}/></label><button className="action">Search</button></form>{trackError&&<p role="alert">{trackError}</p>}{trackedRecord&&<div className="receipt"><small>JanVoice record · {trackedRecord.status}</small><h3>{trackedRecord.reference_id}</h3><p>{trackedRecord.complaint}</p><p>{[trackedRecord.category,trackedRecord.village,trackedRecord.district,trackedRecord.state].join(" · ")}</p>{trackedRecord.official_portal_reference&&<p className="reportedStatus"><b>Citizen-reported portal record:</b><br/>Reference {trackedRecord.official_portal_reference}<br/>Status {trackedRecord.official_status?.replaceAll("_"," ")}<br/>{trackedRecord.official_next_step||"No next step saved."}<br/>Last updated {trackedRecord.official_updated_at}</p>}<button onClick={()=>openHandoff(trackedRecord.reference_id)}>Prepare / update portal handoff</button></div>}</section>
    :activeTab==="application"&&applicationPacket?<ApplicationHandoff packet={applicationPacket} sessionId={agentState?.session_id||trackedRecord?.session_id||savedSession} onTrackingSaved={(tracking:OfficialTrackingRecord)=>{setApplicationPacket({...applicationPacket,official_tracking:tracking});if(trackedRecord)setTrackedRecord({...trackedRecord,official_service_id:tracking.official_service_id,official_portal_reference:tracking.portal_reference,official_status:tracking.status,official_next_step:tracking.next_step,official_updated_at:tracking.updated_at});}} />
    :!agentState?<><small>01 / LANGUAGE EDITION</small><h2>Which language<br/>feels like <em>home?</em></h2><p>Choose the language for your transcript and spoken replies.</p>
    <div className="editions">{languages.map(([code,name,native,greeting],i)=><button className={"edition "+(language===code?"picked":"")} key={code} lang={code} aria-pressed={language===code} onClick={()=>setLanguage(code)}><span>{code.toUpperCase()} / 0{i+1}</span><strong>{native}</strong><footer>{name} <b aria-hidden="true">{language===code?"●":"○"}</b></footer><i aria-hidden="true">{greeting}</i></button>)}</div>
    {voiceApiEnabled?<><label className="consent"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>{firebaseRecords?"Save my transcript, name, and grievance in my JanVoice account. Optional pension/member ID is stored in Firebase; JanVoice does not add field-level encryption. Audio is deleted after transcription. Delete the session to remove the saved details.":"Save my transcript, name, and grievance locally. Optional pension/member ID is stored in local SQLite without app-level encryption. Audio is deleted after transcription; delete the session to remove saved details."}</label><button className="action" disabled={!consent||busy} onClick={()=>handleStartSession(language)}>Begin in {currentLangObj.name} →</button></>:<p className="fine">Voice filing is offline in this static deployment. No recording or grievance details will be sent or saved.</p>}</>
    :saved?<section aria-label="Grievance Saved" className="receipt"><small>04 / JANVOICE RECORD</small><h2>JanVoice draft saved.</h2><p>{agentState.agent_message}</p><p>This is a JanVoice reference, not an official government filing. Continue on the official portal to submit.</p><code>{agentState.reference_id}</code><div className="actions"><button className="action" onClick={()=>agentState.reference_id&&openHandoff(agentState.reference_id)}>Prepare government portal handoff</button><button onClick={()=>{setTrackId(agentState.reference_id||"");setActiveTab("track")}}>Track this JanVoice record</button><button onClick={restart}>File another grievance</button></div></section>
    :<><small>{review?"03 / REVIEW":"02 / CONVERSATION"} · {currentLangObj.native}</small><h2 className="question" lang={language}>{agentState.agent_message}</h2>
    <div className="actions"><button onClick={()=>speak([agentState.agent_message,...(review?fields.map(k=>agentState.draft[k]):[])].filter(Boolean).join(". "))}>Listen again</button><button onClick={tts.toggleMute}>{tts.muted?"Unmute":"Mute"}</button><button disabled={locked} onClick={restart}>Start over</button>{tts.autoplayBlocked&&<button onClick={tts.retryPlay}>Play response</button>}</div>
    {review&&<div className="ledger">{fields.map(f=><label key={f}>{f}<input id={"edit-"+f} key={agentState.draft[f]} defaultValue={agentState.draft[f]||""} disabled={locked} onBlur={e=>{if(e.target.value!==agentState.draft[f])handleUpdateField(f,e.target.value)}}/></label>)}<label>Record a correction<select value={correctionField} onChange={e=>setCorrectionField(e.target.value)}><option value="">Select a field</option>{fields.map(f=><option key={f}>{f}</option>)}</select></label></div>}
    {agentState.state==="CLASSIFYING_CATEGORY"&&<div className="choices"><small>Quick Category Select:</small>{agentState.suggested_categories.map(c=><button disabled={locked} key={c} onClick={()=>handleSendResponse(c)}>{c}</button>)}</div>}
    <div className="console"><button className="micro" disabled={busy||recorder.status==="requesting_permission"} onClick={recording?handleStopAndTranscribe:()=>{tts.stop();recorder.startRecording()}}>{recording?"Stop & Transcribe ("+recorder.durationSeconds+"s)":"Start Speaking"}</button>{recording&&<button onClick={recorder.cancelRecording}>Cancel recording</button>}
    {lastHeard&&<p><small>LAST HEARD</small><br/>{lastHeard}</p>}
    <label>{placeTurn?"Check the spelling of the place name":"Your response"}<textarea id="transcript-box" disabled={locked} value={transcriptText} onChange={e=>setTranscriptText(e.target.value)} placeholder="Speak or type your answer" /></label>
    {names.length>0&&<div className="choices"><small>Possible spellings · GeoNames India</small>{names.map(name=><button key={name} lang={language} onClick={()=>{setTranscriptText(name);speak(name)}}>{name}</button>)}</div>}
    {lowConfidence&&<p role="status">Please check the wording before continuing.</p>}
    <button disabled={locked||!transcriptText.trim()} onClick={()=>review&&correctionField?handleUpdateField(correctionField,transcriptText):handleSendResponse()}>{review&&correctionField?"Apply correction":"Continue"}</button></div>
    {review&&<button className="action" disabled={locked} onClick={handleConfirmSave}>Confirm &amp; Save Complaint</button>}</>}
    {busy&&<p role="status">{busyLabel||"Working…"}</p>}
    {resources.length>0&&activeTab==="file"&&<aside className="resources"><h3>Official service resources</h3>{resources.map(r=><article key={r.id}><a href={r.url}>{r.name} ↗</a><p>{r.notes} <a href={r.source_url}>Source</a></p></article>)}</aside>}
    </section></div></main>;
}

