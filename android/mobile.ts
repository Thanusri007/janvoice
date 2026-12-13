import {languageSupport} from "./languageSupport"
import {createTools} from "./extras"
import {middleNameIntent} from "./middleName"
import {numeric,numberPart,digitCount,dobText} from "./teluguNumbers"
import {voiceCommand,practiceSteps,labels,errors} from "./journey"
import {languages} from "../frontend/app/languages"
import {copy} from "../frontend/app/flow/guideCopy"
import {matchServices} from "../frontend/app/flow/services"
import {prepare,fields,readSpelling,type Field} from "../frontend/app/flow/panSpeech"
import {guidance} from "./guidance"
import {lines} from "./prompts"
import states from "./build/states.json"
import services from "./build/assets/services.json"

declare const Jan:{send:(name:string,a:string,b:string)=>void}
const send=(name:string,a="",b="")=>Jan.send(name,a,b)
const $=(id:string)=>document.getElementById(id)!

const text=(id:string,value:string)=>{const e=$(id);if(e.textContent!==value)e.textContent=value}
const show=(id:string,visible:boolean)=>{const e=$(id);if(e.hidden===visible)e.hidden=!visible}
let easy=false
function readingMode(on:boolean){
  easy=on
  document.body.classList.toggle("easy",on)
  $("easy").setAttribute("aria-pressed",String(on))
}
$("easy").onclick=()=>{readingMode(!easy);send("easy",String(easy))}
let lang:keyof typeof lines="te", c=copy(lang), l=lines[lang]
let phase="splash", context:string[]=[],selected="",region="",routeAnnouncement="",prompt="",speech="",pending="",key:Field="full"
let model=false,listening=false,thinking=false,noVoice=false,closing=false
let g=guidance(lang),denied=false,paused=false,seen=""
let practice=-1,connected=true
let answers:Partial<Record<Field,string>>={}
let revision=0,screenTimer=0,loadTimer=0
let partial=""
const stateScripts:Partial<Record<keyof typeof lines,RegExp>>={
  te:/\p{Script=Telugu}/u,hi:/\p{Script=Devanagari}/u,mr:/\p{Script=Devanagari}/u,
  ta:/\p{Script=Tamil}/u,kn:/\p{Script=Kannada}/u,gu:/\p{Script=Gujarati}/u,
  ml:/\p{Script=Malayalam}/u
}
function localizedState(name:string){
  const names=states.find(row=>row[0]===name)
  if(!names)return name
  if(lang==="en")return names[0]
  const script=stateScripts[lang]
  return names.find((value,index)=>index>0&&script?.test(value))||name
}
let apply:()=>void=()=>{}, alternate:()=>void=()=>{}
const editing=()=>["problem","state","field","review","setup","next"].includes(phase)
function position(){
  if($("portal").hidden)return
  const {left,top,width,height}=$("viewport").getBoundingClientRect()
  send("box",JSON.stringify([left,top,width,height,innerWidth,document.body.classList.contains("enlarged")]))
}
new ResizeObserver(position).observe($("viewport"))
window.addEventListener("resize",position)
function refresh(){
  const [help,tryIt,review,offline]=labels[lang]
  text("tools",help);text("summary",review);text("practice",tryIt+" · PAN")
  show("connection",!connected&&practice<0);text("connection",offline)
  show("practice",phase==="problem"&&practice<0&&["te","en"].includes(lang))
  show("summary",!!Object.keys(answers).length)
  show("utilities",!["loading","busy","exit","filled"].includes(phase))
  for(const id of ["tools","summary","practice"])$(id).toggleAttribute("disabled",thinking||listening)
  document.body.classList.toggle("active",listening)
  show("mic",phase!=="lesson")
  const scanning=phase==="manual"
  const locked=thinking||(!model&&!scanning)||(!editing()&&!scanning)
  const mic=$("mic") as HTMLButtonElement
  mic.dataset.scan=String(scanning)
  mic.disabled=locked
  mic.setAttribute("aria-pressed",String(listening))
  mic.setAttribute("aria-label",listening?c.stop:scanning?c.read:c.speak)
  text("status",listening?g.listening:thinking?g.processing:!model?g.unavailable:scanning?g.check:editing()?g.speak:"")
  text("fix",denied?g.denied:g.settings)
  show("fix",(denied||noVoice)&&!listening&&!thinking)
  $("replay").setAttribute("aria-label",c.replay)
  $("rescan").setAttribute("aria-label",c.read)
  show("rescan",!!selected && !closing && !["loading","busy","error","exit","filled","manual"].includes(phase))
  for(const id of ["action","skip","rescan","replay"])$(id).toggleAttribute("disabled",listening||thinking)
}
function say(value:string){speech=value;send("say",lang,value)}
function step(mode:string,message:string,primary="",fn=()=>{},second="",other=()=>{},read=true){
  if(read&&routeAnnouncement){message=routeAnnouncement+" "+message;routeAnnouncement=""}
  partial=""
  revision++;phase=mode;prompt=message;closing=false
  clearTimeout(screenTimer)
  send("silence");listening=thinking=false
  document.body.dataset.phase=mode
  if(["exit","error"].includes(mode))document.body.classList.remove("enlarged")
  text("heard","");text("prompt",message);$("reading").scrollTop=0
  show("action",!!primary);show("skip",!!second)
  text("skip",second);text("action",primary)
  apply=fn;alternate=other
  const localRegion=region==="India"?(lang==="te"?"భారతదేశం":region):localizedState(region)
  text("caption",selected?((lang==="te"?services[selected].te:services[selected].name)+" · "+localRegion):languages.find(x=>x[0]===lang)![2])
  if(practice>=0)text("caption",labels[lang][1]+" · PAN · "+(practice+1)+" / "+practiceSteps.length)
  refresh()
  speech=message
  if(read)say(message)
}
function picker(){
  clearTimeout(screenTimer);clearTimeout(loadTimer)
  practice=-1;answers={};delete document.body.dataset.practice
  tools.clear()
  revision++;context=[];pending=region=selected=speech=seen="";phase="picker";closing=false
  apply=alternate=()=>{}
  show("profile",false);show("account",true)
  send("close");document.body.classList.remove("active","enlarged")
  show("splash",false);document.querySelector("main")!.hidden=false
  show("picker",true);show("reset",false);show("desk",false);show("portal",false)
  text("heard","");text("prompt","")
}
for(const [code,name,native] of languages){
  const button=document.createElement("button"),label=document.createElement("small")
  button.lang=code;button.textContent=native;label.textContent=name;button.append(label)
  button.onclick=()=>start(code)
  $("languages").append(button)
}
function start(code:keyof typeof lines){
  lang=code;c=copy(code);l=lines[code];g=guidance(code);noVoice=false
  document.documentElement.lang=code
  send("language",code)
  show("picker",false);show("profile",false);show("account",false);show("desk",true);show("reset",true)
  $("expand").setAttribute("aria-label",code==="te"?"పేజీ పెద్దగా చూడండి":"Zoom page")
  text("reset",l[9]);step("problem",c.ask)
}
function profile(){
  phase="profile";show("picker",false);show("account",false);show("profile",true)
  show("reset",true);text("reset","← Back")
}
function account([name,records]:[string,[string,string,keyof typeof lines,number][]]){
  const auth=$("auth") as HTMLButtonElement
  auth.disabled=false
  auth.textContent=name?"Sign out":"Sign in with Google"
  text("identity",name||"Guest · Sign in to keep separate histories on this phone.")
  text("authError","")
  text("historyLink","Previous sessions ("+records.length+")   →")
  text("recent",records.length?"":"Your recently opened services will appear here.")
  for(const [service,state,code,date] of records){
    const language=languages.find(x=>x[0]===code)
    if(!language || !Object.prototype.hasOwnProperty.call(services,service))continue
    const row=document.createElement("div"),open=document.createElement("button"),details=document.createElement("small"),remove=document.createElement("button")
    row.className="session"
    open.textContent=code==="te"?services[service].te:services[service].name
    details.textContent=language[2]+" · "+state+" · "+new Date(date).toLocaleDateString("en-IN")
    open.append(details)
    open.onclick=()=>{
      if(auth.disabled)return
      start(code);context=[service];region=state;selected=service;launch()
    }
    remove.textContent="×";remove.setAttribute("aria-label","Remove "+open.textContent)
    remove.onclick=()=>send("forget",String(date))
    row.append(open,remove);$("recent").append(row)
  }
}
$("account").onclick=$("historyLink").onclick=profile
$("auth").onclick=()=>{
  $("auth").toggleAttribute("disabled",true);text("authError","");send("auth")
}
function end(){
  if(tools.open()){tools.close();return}
  if(practice>=0){practice=-1;answers={};delete document.body.dataset.practice;start(lang);return}
  if(phase==="profile"){picker();return}
  if(document.body.classList.contains("enlarged")){toggleSize();return}
  if(phase==="picker"||phase==="splash"){send("exit");return}
  if(closing){closing=false;step("manual",c.manual,c.read,inspect);inspect();return}
  if(!selected){picker();return}
  step("exit",l[10],l[9],picker,c.read,()=>{closing=false;if(phase==="exit"){step("manual",c.manual,c.read,inspect);inspect()}})
  closing=true
}
function toggleSize(){
  document.body.classList.toggle("enlarged")
  requestAnimationFrame(position)
}
function identify(input:string){
  const heard=input
  if(lang==="te"){
    // Normalize joined words from romanized Telugu without changing names or form values.
    input=input.replace(/\b[kc][ou]t+h?a\s*paa?n\b/ig,"కొత్త పాన్")
      .replace(/\bpaa?n\s*k(?:aa?|a)r?[dt]u?\b/ig,"పాన్ కార్డు")
      .replace(/\b[kc][ou]t+h?(?:a|ha|ta|thi|[au -]?dh?(?:i|ee))\b/ig,"కొత్త")
      .replace(/\b(?:na|naa|ee)[ -]?pan\b/ig,"పాన్")
    // Keep Telugu vowel signs. Fold accents only inside Latin transliterations.
    input=input.replace(/\p{Script=Latin}+/gu,w=>w.normalize("NFD").replace(/\p{M}/gu,""))
      .replace(/\b(?:naa?)?paa?m\s+[ck]aa?r?[dt]u?\b/ig," పాన్ ")
      .replace(/\b(?:dum|dam|dhum)\s*l(?:uo|o[dt]h?)/ig," download ")
      .replace(/\bm[ao]+dh?[au]ti(?:\s*sa+r[iy])?|\b(?:a\s*)?pl(?:ai|ei)\b/ig," new ")
      .replace(/\b(?:naa?|naaku|naku)?paa?n[gk]?(?:\s*[ck]a+r?[dt]u?)?\b/ig," పాన్ ")
      .replace(/\b(?:naa?|naaku|naku)?aa?d+h?aa?r(?:u|card)?\b/ig," ఆధార్ ")
      .replace(/(?:డౌన్|డౌన|డాన్|డౌం)\s*లో[డదట]|(?:down|daun|doun|dhamm|dawn)[ -]*l[ou]a?[dt]h?/ig," download ")
      .replace(/మొదటి\s*సారి|ఫస్ట్\s*టై[ంమ]|తొలిసారి|మొట్టమొదటి|ఫస్ట్|కొత్తగా|అప్ల[యై]|దరఖాస్తు|moda[td]i\s*saari|modati\s*sari|kott?h?a(?:ga)?|appl(?:y|ai|ei)|darakha?st/ig," new ")
      .replace(/పోగొట్టుకున్న|పోయింది|మిస్సయింది|poyindi|pogottu/ig," lost ")
      .replace(/డౌన్లోడ్|డౌన్ లోడ్/g," download ")
    if(/(?:download|డౌన్లోడ్)\s*(?:వద్దు|కాదు|అక్కర్లేదు)/i.test(input))input=input.replace(/download/ig," ")
    if(/(?:కొత్త|new)\s*(?:వద్దు|కాదు|అక్కర్లేదు)/i.test(input))input=input.replace(/కొత్త|new/ig," ")
  }
  const s=input.toLowerCase()
  let matches=matchServices(input,context,true)
  if(lang==="te"&&matches[0]==="centre"&&matches.length===3)matches=["centre"]
  if(!matches.length){
    if(context.includes("new")&& /copy|మరో|प्रत|નકલ|மறுபதிப்பு|ಮರುಮುದ್ರಣ|പുനഃമുദ്രണം/.test(s))matches=["reprint"]
    if(context.includes("new")&& /सुधार|સુધારો/.test(s))matches=["panhelp"]
    if(context.includes("new")&& /first|మొదటి|पहली/.test(s))matches=["new"]
    if(context.includes("pvc")&&/నమోదు|नामांकन|नोंदणी|નોંધણી|பதிவு|ನೋಂದಣಿ|രജിസ്/.test(s))matches=["centre"]
  }
  if(!matches.length || !Object.hasOwnProperty.call(services,matches[0])){
    if(lang==="te"){
      step("problem","వినిపించలేదు. ఆధార్ డౌన్‌లోడ్, కొత్త పాన్ లేదా పాన్ డౌన్‌లోడ్ అని చెప్పండి. వేరే సేవ కావాలంటే దాని పేరు చెప్పండి.",
        "ఆధార్ డౌన్‌లోడ్",()=>identify("ఆధార్ డౌన్‌లోడ్"),"పాన్ కార్డు",()=>step("problem","కొత్త పాన్ కావాలా లేదా ఈ పాన్ డౌన్‌లోడ్ కావాలా?",
          "కొత్త పాన్",()=>identify("కొత్త పాన్"),"ఈ పాన్ డౌన్‌లోడ్",()=>identify("పాన్ డౌన్‌లోడ్")))
    }else {step("problem",l[5]);text("heard",input)}
    return
  }
  context=matches
  if(matches.includes("new")&&matches.length>1)step("problem",lang==="te"?"పాన్ గురించి అడుగుతున్నారు. మొదటిసారి దరఖాస్తు చేయాలా, డౌన్‌లోడ్ చేయాలా, మరో కార్డు కావాలా లేదా సవరణ చేయాలా?":l[7])
  else if(matches.length===5&&matches.includes("pvc"))step("problem",lang==="te"?"ఆధార్ గురించి అడుగుతున్నారు. మొదటిసారి నమోదు చేసుకోవాలా, డౌన్‌లోడ్ చేయాలా లేదా వివరాలు మార్చాలా?":l[8])
  else {
    const intro=lang==="te"&&matches.length===1?services[matches[0]].te+". ":""
    chooseState(intro+l[0],heard)
  }
  if(matches.includes("new")&&matches.length>1||matches.length===5&&matches.includes("pvc"))text("heard",heard)
}
const languageState:Partial<Record<keyof typeof lines,string>>={kn:"Karnataka",ta:"Tamil Nadu",ml:"Kerala",gu:"Gujarat",mr:"Maharashtra"}
const stateAnnouncement:Record<keyof typeof lines,string>={
 en:"Based on your language, the selected state is {state}.",
 te:"మీరు {state} రాష్ట్రాన్ని ఎంచుకున్నారు.",
 hi:"आपकी भाषा के अनुसार {state} चुना गया है।",
 ta:"உங்கள் மொழியின் அடிப்படையில் {state} தேர்ந்தெடுக்கப்பட்டது.",
 mr:"तुमच्या भाषेनुसार {state} निवडले आहे.",
 kn:"ನಿಮ್ಮ ಭಾಷೆಯ ಆಧಾರದ ಮೇಲೆ {state} ಆಯ್ಕೆ ಮಾಡಲಾಗಿದೆ.",
 gu:"તમારી ભાષા પ્રમાણે {state} પસંદ કર્યું છે.",
 ml:"നിങ്ങളുടെ ഭാഷയുടെ അടിസ്ഥാനത്തിൽ {state} തിരഞ്ഞെടുത്തു."
}
function chooseState(question:string,heard:string){
 if(lang==="te"){
  const ask=question.replace(l[0],"మీరు తెలంగాణలోనా లేదా ఆంధ్రప్రదేశ్‌లోనా?")
  step("state",ask,"తెలంగాణ",()=>openPortal("Telangana"),"ఆంధ్రప్రదేశ్",()=>openPortal("Andhra Pradesh"))
  text("heard",heard);return
 }
 const automatic=languageState[lang]
 if(automatic){openPortal(automatic);return}
 step("state",question)
 text("heard",heard)
}
const clean=(s:string)=>s.normalize().toLowerCase().replace(/[\s.,!?।\u200c\u200d-]/g,"")
function stateOf(s:string){
  const value=clean(s.replace(/\p{Script=Latin}+/gu,w=>w.normalize("NFD").replace(/\p{M}/gu,"")))
    .replace(/th?el[ae]n[gk]ha?nna|th?el[ae]ngh?ana+a?/g,"telangana")
    .replace(/a+ndh?ra+prad[eai]+sh/g,"andhrapradesh")
  const aliases={தமிழ்நாடு:"Tamil Nadu",ಕರ್ನಾಟಕ:"Karnataka",കേരളം:"Kerala",ગુજરાત:"Gujarat",ಆಂಧ್ರಪ್ರದೇಶ:"Andhra Pradesh","ஆந்திரப் பிரதேசம்":"Andhra Pradesh",तेलंगाना:"Telangana",महाराष्ट्र:"Maharashtra",மகாராஷ்டிரா:"Maharashtra",ಮಹಾರಾಷ್ಟ್ರ:"Maharashtra",മഹാരാഷ്ട്ര:"Maharashtra",મહારાષ્ટ્ર:"Maharashtra",ap:"Andhra Pradesh",ts:"Telangana",tg:"Telangana",up:"Uttar Pradesh",mp:"Madhya Pradesh",ఆంధ్ర:"Andhra Pradesh",తెలంగాన:"Telangana",తెలంగాణా:"Telangana",orissa:"Odisha"}
  if(Object.prototype.hasOwnProperty.call(aliases,value))return aliases[value]
  const options=states.filter(row=>row.some(a=>value.includes(clean(a))))
  return options.length===1?options[0][0]:""
}
function openPortal(input:string){
  region=stateOf(input)
  if(!region){if(lang==="te"){retry();return}step("state",g.retry+" "+l[0]);text("heard",input);return}
  routeAnnouncement=stateAnnouncement[lang].replace("{state}",localizedState(region))
  selected=context[0]
  if(context.includes("india")||["telangana","andhra","prajavani","grievance"].includes(selected)){
    const grievance=context.includes("grievance")||context.includes("prajavani")
    selected=region==="Telangana"?(grievance?"prajavani":"telangana"):region==="Andhra Pradesh"?"andhra":grievance?"grievance":"india"
  }
  launch()
}
function launch(){
  clearTimeout(loadTimer)
  answers={}
  seen=""
  document.body.classList.toggle("enlarged",easy)
  show("portal",true)
  const service=services[selected]
  text("host",new URL(service.url).host)
  send("open",selected,region);position()
  step("loading",c.open+"…","",()=>{},"",()=>{},false)
  loadTimer=window.setTimeout(unavailable,20000)
}
function unavailable(){
  if(!selected||closing)return
  clearTimeout(loadTimer)
  const uidai=lang==="te"&&selected==="download"
  step("error",uidai?"ఆధార్ డౌన్‌లోడ్ అని అర్థమైంది. మై ఆధార్ పేజీ తెరుచుకోలేదు. మళ్లీ ప్రయత్నించండి లేదా బ్రౌజర్‌లో తెరవండి.":c.blocked,c.show,()=>send("external"),uidai?"మళ్లీ ప్రయత్నించండి":g.retry,()=>{if(connected)launch();else say(labels[lang][3])})
}
function inspect(){if(practice>=0)practiceScreen();else send("inspect")}
function command(action:string,k="",v=""){
  if(listening||thinking)return
  if(action==="skip")pending=""
  if(practice>=0){
    if(action==="fill")answers[k as Field]=v
    if(action==="skip")delete answers[k as Field]
    practice++;practiceScreen();return
  }
  step("busy","…","",()=>{},"",()=>{},false)
  send(action,k,v)
  screenTimer=window.setTimeout(()=>{if(phase==="busy"){inspect();screenTimer=window.setTimeout(()=>{if(phase==="busy")unavailable()},4000)}},4500)
}
function screen(r:any){
  if((!selected&&practice<0)||closing||phase==="error")return
  clearTimeout(screenTimer)
  clearTimeout(loadTimer)
  seen=(r?.stage||"manual")+"/"+(r?.key||"")
  if(r?.stage==="filled"){
    if(r.key===key&&pending&&!["pan","aadhaar"].includes(key))answers[key]=pending
    step("filled","✓ "+g.filled+" · "+c.label(key),"",()=>{},"",()=>{},false)
    pending=""
    screenTimer=window.setTimeout(inspect,easy?1500:850);return
  }
  if(r?.stage==="refresh"){
    screenTimer=window.setTimeout(inspect,300);return
  }
  if(r?.stage==="uidaiHome"||r?.stage==="uidaiError"){
    const failed=r.stage==="uidaiError"
    const msg=lang==="te"?(failed?"ఆధార్ డౌన్‌లోడ్ సేవ తెరుచుకోలేదు. మళ్లీ ప్రయత్నించండి లేదా బ్రౌజర్‌లో తెరవండి.":"ఆధార్ డౌన్‌లోడ్ పేజీ తెరవాలా? అవును అనండి."):(failed?"UIDAI could not open Download Aadhaar. Retry or open in your browser.":"Open Download Aadhaar?")
    step("setup",msg,failed?g.retry:c.next,()=>failed?launch():command("setup"),c.show,()=>send("external"));return
  }
  if(r?.stage==="setup"){
    step("setup",l[4],c.next,()=>command("setup"),c.read,inspect);return
  }
  if(r?.stage==="next"){step("next",c.next+"?",c.next,()=>command("next"),c.read,inspect);return}
  if(["field","invalid"].includes(r?.stage)&&Object.prototype.hasOwnProperty.call(fields,r.key)){
    key=r.key;pending=""
    const question=key==="aadhaar" && lang==="te"?"ఆధార్ నంబరు కావాలి. పేజీలో మీరే నమోదు చేయవచ్చు లేదా పన్నెండు అంకెలు విడిగా చెప్పండి. ఓటీపీ చెప్పకండి.":c.question(key).replace(/ లేదా టైపు చేయండి\.| లేదా టైప్ చేయండి\./g,"")
    const requiredMiddle=key==="middle"&&r.required
    const ask=requiredMiddle?(lang==="te"?"ఈ ఫారంలో మధ్య పేరు తప్పనిసరి. పేజీలో వివరాలు సరిచూడండి.":lang==="en"?"This form requires a middle name. Check the field on the page.":c.label(key)):question
    const dateHint="పుట్టిన తేదీ చెప్పండి. రోజు, నెల, సంవత్సరం కలిపి ఎనిమిది అంకెలు చెప్పండి. ఒక్కో అంకెకు మైక్ మళ్లీ నొక్కవచ్చు."
    step("field",(r.stage==="invalid"?c.invalid+" ":"")+(key==="dob"&&lang==="te"?dateHint:ask),c.read,inspect,requiredMiddle?"":c.skip,()=>command("skip",key))
    return
  }
  const cookies={te:"కుకీల గురించి అడుగుతోంది. పేజీ పెద్దగా చూడటానికి ⛶ నొక్కండి. మీకు నచ్చిన ఎంపికను నొక్కండి.",en:"Choose your cookie preferences on the page. Tap ⛶ for a larger view.",hi:"पेज बड़ा करने के लिए ⛶ दबाएँ और कुकी विकल्प चुनें।",mr:"पान मोठे करण्यासाठी ⛶ दाबा आणि कुकी पर्याय निवडा.",kn:"ಪುಟ ದೊಡ್ಡದಾಗಿಸಲು ⛶ ಒತ್ತಿ ಮತ್ತು ಕುಕೀ ಆಯ್ಕೆ ಮಾಡಿ.",ta:"பக்கத்தை பெரிதாக்க ⛶ அழுத்தி குக்கிகளைத் தேர்வு செய்யவும்.",ml:"പേജ് വലുതാക്കാൻ ⛶ അമർത്തി കുക്കികൾ തിരഞ്ഞെടുക്കുക.",gu:"પાનું મોટું કરવા ⛶ દબાવો અને કુકી પસંદ કરો."}
  const instruction={cookies:cookies[lang],otp:l[1],captcha:lang==="te"?"పేజీలో క్యాప్చాను మీరే పూర్తి చేయండి. తర్వాత పేజీ చదవండి నొక్కండి.":l[2],login:l[3],mobileLogin:g.mobileLogin,choice:g.choice,consent:g.consent,payment:g.payment}[r?.stage]
  const help=lang==="te"?services[selected].note:lang==="en"?services[selected].help:""
  const extra=lang==="te"?{upload:"పత్రం జత చేయాలి. పేజీలో ఫైల్ ఎంపికను నొక్కి, కావాల్సిన పత్రాన్ని ఎంచుకోండి.",token:"దరఖాస్తు టోకెన్ నంబరును అధికారిక పేజీలో మీరే నమోదు చేయండి.",officer:"పన్ను అధికారి కోడ్ అడుగుతోంది. పేజీలో మీకు వర్తించే ఎంపికను సరిచూడండి."}:lang==="en"?{upload:"Tap Choose file on the page and select the requested document.",token:"Enter your application token directly on the portal.",officer:"Check the assessing officer details on the page before choosing."}:{}
  if(["trackPan","epan","download"].includes(selected)&&["choice","captcha","manual"].includes(r?.stage)&&help){
    step("manual",help+" "+(instruction||""),c.read,inspect,c.show,()=>send("external"));return
  }
  if(r?.stage==="validation"){step("manual",errors[lang],c.read,inspect);return}
  if(r?.stage==="preview"||r?.stage==="receipt"){
    const label=r.stage==="preview"?(lang==="te"?"అన్ని వివరాలు చూసి మీరే సమర్పించండి.":"Check every detail before submitting yourself."):(lang==="te"?"రసీదు సంఖ్యను భద్రపరచండి.":"Keep the official acknowledgment number.")
    step("manual",label,c.read,inspect);return
  }
  step("manual",extra[r?.stage]||instruction||[help,c.manual].filter(Boolean).join(" "),c.read,inspect,c.show,()=>send("external"))
}
const valid={
  first:/^[A-Z][A-Z .'-]*$/,middle:/^[A-Z][A-Z .'-]*$/,last:/^[A-Z][A-Z .'-]*$/,full:/^[A-Z][A-Z .'-]*$/,
  postcode:/^[1-9]\d{5}$/,mobile:/^[6-9]\d{9}$/,aadhaar:/^[2-9]\d{11}$/,pan:/^[A-Z]{5}\d{4}[A-Z]$/,
  day:/^(0?[1-9]|[12]\d|3[01])$/,month:/^(0[1-9]|1[0-2])$/,year:/^(19|20)\d{2}$/,
  dob:/^(0[1-9]|[12]\d|3[01])\/(0[1-9]|1[0-2])\/(19|20)\d{2}$/,email:/^[^@\s]+@[^@\s]+\.[^@\s]+$/,
  reference:/^[A-Z0-9/-]{4,35}$/,vehicle:/^[A-Z0-9]{6,13}$/,area:/^[A-Z0-9 .,-]+$/,address:/^[A-Z0-9 ./,-]+$/
}
function retry(){
  if(phase==="problem"&&lang==="te")return identify("")
  if(phase==="review"){pending="";step("field",c.question(key),c.read,inspect,"",()=>{},false)}
  text("prompt",g.retry+" "+prompt);say(g.retry+" "+prompt)
}
function progress(value:string){
  const size=digitCount(key)
  const left=size-value.length
  const remaining=key==="dob"?(value.length<2?2:value.length<4?4:8)-value.length:left
  const words=languageSupport[lang]
  step("field",c.label(key)+" · "+words.more.replace("{n}",String(remaining)),
    words.undo,()=>undoDigit(),words.reset,()=>screen({stage:"field",key}))
  partial=value
  text("heard",key==="dob"?dobText(value):key==="aadhaar"?value.replace(/\d(?=\d{4})/g,"•"):value)
}
function undoDigit(){
  if(partial.length>1)progress(partial.slice(0,-1))
  else screen({stage:"field",key})
}
async function response(transcript:string){
  let input=transcript.trim().replace(/[।.!?]+$/,"")
  const numberTurn=numeric(key)&&["field","review"].includes(phase)
  if(numberTurn&&partial){
    if(input===languageSupport[lang].reset||/^(?:మళ్లీ మొదలు|మొదటి నుంచి|clear|reset|start over)$/i.test(input))return screen({stage:"field",key})
    if(input===languageSupport[lang].undo||/^(?:వెనక్కి|చివరి అంకె తీసేయండి|తీసేయండి|undo|back|delete)$/i.test(input))return undoDigit()
  }
  if(!input)return retry()
  if(lang==="te"){
    // Repeated decoder fragments and mixed-script noise are not field values.
    if(phase==="problem")input=input.replace(/(?:\uFFFD|(.{2,10})\1{3,}).*$/u,"").trim()
    else if(input.includes("\uFFFD")||(!numberTurn&&/(.{2,10})\1{4,}/u.test(input)&&!(/^[0-9౦-౯\s]+$/.test(input)||/^(సున్నా\s*)+$/.test(input))))return retry()
    if(key==="middle"&&/^(?:da[dt]a|daata)\s*ve[yeia]+ndi$/i.test(input))input="దాటవేయండి"
    if(/^(avunu|aunu|awunu|sare)$/i.test(input))input="అవును"
    if(/^(kaadu|kadu)$/i.test(input))input="కాదు"
    if(phase!=="problem"&&/[\u0900-\u0bff\u0c80-\u0dff\u3040-\u30ff\u4e00-\u9fff]/.test(input))return retry()
  }
  const cmd=voiceCommand(input)
  if(cmd==="repeat")return say(speech)
  if(cmd==="help")return tools.menu()
  if(cmd==="family")return tools.help()
  if(cmd==="review")return tools.review()
  if(cmd==="back"){
    if(phase==="review")return alternate()
    if(practice>=0){practice=Math.max(0,practice-1);return practiceScreen()}
    if(phase==="state"){context=[];return step("problem",c.ask)}
    if(selected)return send("back")
    return end()
  }
  if(phase==="problem"&&cmd==="practice"&&["en","te"].includes(lang))return beginPractice()
  if(phase==="problem"&&cmd==="track")return track()
  if(phase==="problem")return identify(input)
  const negative=/^(no|కాదు|మళ్లీ|नहीं|नाही|இல்லை|ಇಲ್ಲ|ഇല്ല|ના)$/i.test(input)||input===g.retry
  if(phase==="state"){
    if(/^(?:yes|continue|next|ok|అవును|సరే|కొనసాగించండి)$/i.test(input))return retry()
    if(negative){context=[];return step("problem",c.ask)}
    return openPortal(input)
  }
  if(!editing())return
  if(phase==="field"||phase==="review"){
    const intent=middleNameIntent(input)
    if(intent==="absent"||intent==="short"){
      if(key==="middle"&&(intent==="absent"||phase==="field"))return command("skip",key)
      return retry()
    }
  }
  const ok=/^(yes|continue|next|confirm|ok|అవును|సరే|నింపండి|కొనసాగించండి|हाँ|हां|हो|ஆம்|ಹೌದು|അതെ|હા)$/i.test(input)||[c.fill,c.next].includes(input)
  if(phase==="setup"||phase==="next")return ok?apply():retry()
  if(phase==="field"&&(ok||negative||!!cmd))return retry()
  if(phase==="review"){
    if(ok)return apply()
    if(/^(no|కాదు|మళ్లీ|नहीं|नाही|இல்லை|ಇಲ್ಲ|ഇല്ല|ના)$/i.test(input)||input===g.retry)return alternate()
  }
  if(practice>=0&&key!=="middle"&&[c.skip,"skip","దాటవేయండి"].includes(input))return retry()
  if(input===c.skip||/^(skip|దాటవేయండి)$/i.test(input))return command("skip",key)
  const id=revision
  const name=["first","last","middle","full"].includes(key)
  if(name&&lang==="te")input=input.replace(/^naa?[\s-]+(?:inti[\s-]+)?p(?:e+|ē|è)ru[\s-]+/i,"").replace(/^["“](.+)["”]$/,"$1")
  const raw=name?input.replace(/^(?:my (?:first |last |full )?name is|i am|నా (?:పూర్తి |ఇంటి )?పేరు|मेरा नाम|माझे नाव|माझं नाव|என் பெயர்|ನನ್ನ ಹೆಸರು|എന്റെ പേര്|મારું નામ)\s+/i,"").replace(/\s+(?:है|आहे)$/,"")
    :["address","area"].includes(key)?input:spokenDigits(input)
  let v:string
  if(numberTurn){
    const part=numberPart(key,input,partial)
    if(!part)return retry()
    const limit=digitCount(key)
    let combined=limit&&part.length===limit?part:partial+part
    if(limit&&combined.length>limit)return retry()
    if(key==="dob"){
      // A day cannot begin with 4–9 and a month cannot begin with 2–9.
      if(combined.length===1&&Number(part)>3)combined="0"+part
      if(combined.length===3&&Number(combined[2])>1)combined=combined.slice(0,2)+"0"+combined[2]
      const day=Number(combined.slice(0,2)),month=Number(combined.slice(2,4))
      if(combined.length>=2&&(day<1||day>31)||combined.length>=4&&(month<1||month>12))return retry()
    }
    if(limit&&combined.length<limit){pending="";return progress(combined)}
    v=key==="dob"?dobText(combined):combined
  }else v=await prepare(key,raw,lang)
  if(id!==revision)return
  if(!validValue(key,v)){
    if(phase==="review"||partial){pending="";screen({stage:"field",key})}
    text("heard",lang==="te"&&/[^\x20-\x7e\u0c00-\u0c7f]/.test(v)?"":v);text("prompt",c.invalid+" "+g.retry);say(c.invalid+" "+g.retry);return
  }
  pending=v
  const sensitive=["pan","aadhaar","mobile","dob","email","reference"].includes(key)
  const read=lang==="te"&&["first","last","middle","full"].includes(key)?readSpelling(v):v
  step("review",c.label(key)+" · "+g.approve,c.fill,()=>command("fill",key,v),g.retry,()=>screen({stage:"field",key}),false)
  const nativeName=name&&/[\u0900-\u0d7f]/.test(raw)
  text("heard",nativeName?raw+" · "+v:v)
  if(lang==="te"&&key==="dob"){
    const [d,m,y]=v.split("/")
    say("రోజు "+d+", నెల "+m+", సంవత్సరం "+y+". "+g.approve)
  }else say(sensitive?g.approve:read+". "+g.approve)
}
function validValue(k:Field,value:string){
  if(value.length>80||!valid[k]?.test(value.toUpperCase()))return false
  if(k==="year")return Number(value)<=new Date().getFullYear()
  if(k!=="dob")return true
  const [day,month,year]=value.split("/").map(Number)
  const birth=new Date(year,month-1,day)
  return birth.getDate()===day&&birth.getMonth()===month-1&&birth<=new Date()
}
const digits=new Map<string,string>()
for(const line of [
  "zero one two three four five six seven eight nine",
  "sunna okati rendu moodu naalugu aidu aaru edu enimidi tommidi",
  "शून्य एक दो तीन चार पाँच छह सात आठ नौ",
  "जीरो एक दोन तीन चार पांच सहा सात आठ नऊ",
  "பூஜ்ஜியம் ஒன்று இரண்டு மூன்று நான்கு ஐந்து ஆறு ஏழு எட்டு ஒன்பது",
  "ಶೂನ್ಯ ಒಂದು ಎರಡು ಮೂರು ನಾಲ್ಕು ಐದು ಆರು ಏಳು ಎಂಟು ಒಂಬತ್ತು",
  "പൂജ്യം ഒന്ന് രണ്ട് മൂന്ന് നാല് അഞ്ച് ആറ് ഏഴ് എട്ട് ഒമ്പത്",
  "શૂન્ય એક બે ત્રણ ચાર પાંચ છ સાત આઠ નવ"
])line.split(" ").forEach((word,n)=>digits.set(word,String(n)))
function spokenDigits(value:string){return value.split(/[\s,]+/).map(word=>digits.get(word.toLowerCase())??word).join(" ")}
function track(){
  if(selected){send("externalTrack");return}
  if(phase==="profile")start(lang)
  selected="trackPan";region="India";context=[selected];launch()
}
function beginPractice(){
  if(selected)return
  answers={};practice=0;document.body.dataset.practice="true";practiceScreen()
}
function practiceScreen(){
  const [id,en,te]=practiceSteps[practice]
  if(Object.hasOwnProperty.call(fields,id)){
    screen({stage:"field",key:id})
    if(id!=="middle")show("skip",false)
    return
  }
  const advance=()=>{if(id==="done")return end();practice++;practiceScreen()}
  step(id==="intro"?"setup":"lesson",lang==="te"?te:en,id==="done"?l[9]:c.next,advance,
    id==="preview"?labels[lang][2]:"",()=>tools.review())
  if(id!=="intro")show("mic",false)
}
function guide(){
  if(phase==="review")return c.label(key)+" · "+g.approve
  if(phase==="problem")return c.ask+" "+(lang==="te"?"మళ్లీ చెప్పు, వెనక్కి, వివరాలు చదువు, పాన్ స్థితి లేదా పాన్ సాధన అనవచ్చు.":lang==="en"?"Say repeat, go back, read summary, track PAN or practice PAN.":"")
  return prompt
}
const tools=createTools({
 send,lang:()=>lang,practice:()=>practice>=0,values:()=>answers,guide,
 field:()=>phase==="field"?key:null,label:(k:Field)=>c.label(k),
 valid:validValue,
 use:(k:Field,v:string)=>{if(phase==="field"&&key===k)response(v).catch(retry)},
 resume:()=>{position();if(selected&&phase==="manual")send("watch")},
 track
})
$("files").onclick=tools.history
$("tools").onclick=tools.menu
$("summary").onclick=tools.review
$("practice").onclick=beginPractice
$("reset").onclick=end
$("action").onclick=()=>apply()
$("skip").onclick=()=>alternate()
$("external").onclick=()=>send("external")
$("expand").onclick=toggleSize
$("previous").onclick=()=>send("back")
$("mic").onclick=()=>{
  if(phase==="manual"){inspect();return}
  if(!editing()||thinking||paused||tools.open())return
  if(listening){send("stop");return}
  thinking=true;refresh();send("mic",lang,phase==="field"&&numeric(key)?"number":phase)
}
$("fix").onclick=()=>send(denied?"settings":"ttsSettings")
$("rescan").onclick=inspect
$("replay").onclick=()=>{if(!listening&&!thinking)say(speech)}
// Detect same-document form transitions without repeating the same question.
window.setInterval(()=>{
  if(tools.open() || paused || !selected || listening||thinking || !["field","review","manual","setup","next"].includes(phase))return
  send("watch")
},1800)
;(window as any).receive=(type:string,data:string)=>{
  if((!selected||closing)&&["loading","screen","watch","error"].includes(type))return
  if(["ocr","attached","scanCancel","personalError","saved","personal"].includes(type))return tools.event(type,data)
  if(type==="network"){
    const reconnect=!connected&&data==="on"
    connected=data==="on";refresh()
    if(!connected&&selected&&!tools.open()&&!paused&&!listening&&!thinking)say(labels[lang][3])
    if(reconnect&&selected&&!paused&&!tools.open()&&phase==="manual")send("watch")
    return
  }
  if(tools.open()&&["watch","result","screen"].includes(type))return
  switch(type){
    case "easy":readingMode(data==="true");break
    case "account":account(JSON.parse(data));break
    case "authError":$("auth").removeAttribute("disabled");text("authError","Sign-in did not finish. Retry with Google Play services and an internet connection, or continue as a guest.");break
    case "position":position();break
    case "resume":paused=false;noVoice=false;position();refresh();if(phase==="manual")send("watch");break
    case "suspended":paused=true;listening=thinking=false;refresh();break
    case "denied":denied=true;listening=thinking=false;refresh();say(g.denied);break
    case "watch":{
      if(paused||listening||thinking||!["field","review","manual","setup","next"].includes(phase))break
      const report=JSON.parse(data)
      if(report && report.stage+"/"+(report.key||"")!==seen){
        if(report.stage==="field")inspect()
        else screen(report)
      }
      break
    }
    case "ready":model=data==="voice";setTimeout(picker,Math.max(0,1150-performance.now()));break
    case "noVoice":noVoice=true;refresh();break
    case "permission":if(editing())send("mic",lang,phase==="field"&&numeric(key)?"number":phase);break
    case "back":end();break
    case "listening":thinking=false;listening=true;denied=false;refresh();break
    case "decoding":listening=false;thinking=true;refresh();break
    case "idle":thinking=listening=false;refresh();break
    case "result":thinking=listening=false;refresh();if(editing())response(data).catch(retry);break
    case "error":if(selected)unavailable();break
    case "loading":{
      clearTimeout(loadTimer);text("host",data)
      const announcement=routeAnnouncement
      routeAnnouncement=""
      step("loading",(announcement?announcement+" "+c.open:c.open)+"…","",()=>{},"",()=>{},!!announcement)
      loadTimer=window.setTimeout(unavailable,20000)
      break
    }
    case "screen":if(phase==="error"&&data!=="null")phase="loading";screen(JSON.parse(data));break
  }
}
send("init")
