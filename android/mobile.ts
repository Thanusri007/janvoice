import {registryCopy} from "./registryCopy"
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
import {civicChoice,civicCategory,civicCopy,civicPortal,type CivicCategory} from "./civic"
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
let civicIssue="",civicType:CivicCategory="general_civic",civicPlace=""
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
const editing=()=>["intent","problem","state","field","review","setup","next","civicIssue","civicConfirm"].includes(phase)
function speechTask(){
  if(phase!=="field")return phase
  if(numeric(key))return "number"
  if(key==="middle")return "middle"
  return ["first","last","full"].includes(key)?"name":phase
}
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
  $("complaintsList").replaceChildren()
  show("myComplaints",mode==="intent")
  text("myComplaints",registryCopy(lang).history)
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
  waitingForLogin=null;complaintPhotos=[]
  clearTimeout(screenTimer);clearTimeout(loadTimer)
  practice=-1;answers={};delete document.body.dataset.practice
  tools.clear()
  revision++;context=[];pending=region=selected=speech=seen=civicIssue=civicPlace="";phase="picker";closing=false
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
  text("reset",l[9]);showIntent()
}
function showIntent(){
  waitingForLogin=null;complaintPhotos=[]
  const words=civicCopy[lang]
  step("intent",words.question,words.complaint,beginComplaint,words.service,()=>step("problem",c.ask))
}
let signedName="", waitingForLogin:(()=>void)|null=null
const photoLabels={
  en:["Take photo","Choose photo","Remove","Photos","Couldn’t open the photo. Try again."],
  te:["ఫోటో తీయండి","ఫోటో ఎంచుకోండి","తీసేయండి","ఫోటోలు","ఫోటో తెరవలేదు. మళ్లీ ట్రై చేయండి."],
  kn:["ಫೋಟೋ ತೆಗೆಯಿರಿ","ಫೋಟೋ ಆಯ್ಕೆ ಮಾಡಿ","ತೆಗೆದುಹಾಕಿ","ಫೋಟೋಗಳು","ಫೋಟೋ ತೆರೆಯಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ."],
  hi:["फोटो लें","फोटो चुनें","हटाएँ","फोटो","फोटो नहीं खुली। फिर कोशिश करें।"],
  mr:["फोटो काढा","फोटो निवडा","काढा","फोटो","फोटो उघडला नाही. पुन्हा प्रयत्न करा."],
  gu:["ફોટો લો","ફોટો પસંદ કરો","દૂર કરો","ફોટા","ફોટો ખુલ્યો નથી. ફરી પ્રયાસ કરો."],
  ta:["படம் எடுக்க","படம் தேர்வு","நீக்கு","படங்கள்","படம் திறக்கவில்லை. மீண்டும் முயலவும்."],
  ml:["ഫോട്ടോ എടുക്കുക","ഫോട്ടോ തിരഞ്ഞെടുക്കുക","നീക്കുക","ഫോട്ടോകൾ","ഫോട്ടോ തുറന്നില്ല. വീണ്ടും ശ്രമിക്കുക."]
}
let complaintPhotos:string[]=[]
let complaintKey="", nextPage=""
function withAccount(action:()=>void){
  if(signedName){action();return}
  const w=registryCopy(lang)
  step("registryLogin",w.login,w.login,()=>{waitingForLogin=action;send("auth")},civicCopy[lang].back,showIntent)
}
function beginComplaint(seed=""){
  selected="";context=[];answers={};region="";complaintPhotos=[]
  withAccount(()=>{
    complaintKey=crypto.randomUUID()
    if(seed){acceptComplaint(seed,false);return}
    speakToFile()

  })
}
const speakInstructions={
  en:"Add photos if you like. Tap the mic and describe the issue and street. When you finish speaking, JanVoice will email BBMP.",
  te:"ఫోటోలు ఉంటే ముందు జోడించండి. మైక్ నొక్కి సమస్య, వీధి పేరు చెప్పండి. మీరు చెప్పడం పూర్తయితే BBMPకి email పంపుతాం.",
  kn:"ಬೇಕಿದ್ದರೆ ಮೊದಲು ಫೋಟೋ ಸೇರಿಸಿ. ಮೈಕ್ ಒತ್ತಿ ಸಮಸ್ಯೆ ಮತ್ತು ರಸ್ತೆಯ ಹೆಸರು ಹೇಳಿ. ಮಾತು ಮುಗಿದಾಗ ಬಿಬಿಎಂಪಿಗೆ ಇಮೇಲ್ ಕಳುಹಿಸುತ್ತೇವೆ.",
  hi:"चाहें तो पहले फोटो जोड़ें। माइक दबाकर समस्या और सड़क का नाम बताएं। बोलना पूरा होने पर BBMP को ईमेल जाएगा।",
  mr:"हवे असल्यास आधी फोटो जोडा. माइक दाबून समस्या आणि रस्त्याचे नाव सांगा. बोलणे संपल्यावर BBMP ला ईमेल जाईल.",
  gu:"ઇચ્છો તો પહેલાં ફોટા ઉમેરો. માઇક દબાવી સમસ્યા અને રસ્તાનું નામ કહો. બોલવાનું પૂરું થતાં BBMP ને ઈમેલ જશે.",
  ta:"விரும்பினால் முதலில் படம் சேர்க்கவும். மைக்கை அழுத்தி பிரச்சினையையும் தெருவின் பெயரையும் சொல்லுங்கள். பேசி முடித்ததும் BBMPக்கு மின்னஞ்சல் அனுப்பப்படும்.",
  ml:"വേണമെങ്കിൽ ആദ്യം ഫോട്ടോ ചേർക്കൂ. മൈക്ക് അമർത്തി പ്രശ്നവും തെരുവിന്റെ പേരും പറയൂ. പറഞ്ഞു കഴിഞ്ഞാൽ BBMPയ്ക്ക് ഇമെയിൽ അയയ്ക്കും."
}
function speakToFile(){
  step("civicIssue",speakInstructions[lang],"",()=>{},civicCopy[lang].back,showIntent)
  text("heard","BBMP Head Office · comm@bbmp.gov.in")
  renderPhotos()
}
function acceptComplaint(input:string,sendNow=true){
  civicIssue=input.trim()
  civicType=civicCategory(input)||"general_civic"
  if(!civicIssue)return retry()
  if(sendNow)submitComplaint();else reviewComplaint()
}
function reviewComplaint(){
  const w=registryCopy(lang)
  step("civicConfirm",civicIssue+" · BBMP, Bengaluru",w.send,submitComplaint,civicCopy[lang].back,()=>beginComplaint())
  text("heard","BBMP Head Office · comm@bbmp.gov.in")
  renderPhotos()
}
function renderPhotos(){
  const box=$("complaintsList"), words=photoLabels[lang]
  const count=document.createElement("p")
  count.textContent=words[3]+" · "+complaintPhotos.length+"/3"
  box.append(count)
  function button(label:string, handler:()=>void){
    const button=document.createElement("button");button.textContent=label
    button.onclick=handler;box.append(button)
  }
  complaintPhotos.forEach((photo,i)=>{
    const preview=document.createElement("img")
    preview.src="data:image/jpeg;base64,"+photo
    preview.alt=words[3]+" "+(i+1);preview.width=100;box.append(preview)
    button(words[2]+" "+(i+1),()=>{complaintPhotos.splice(i,1);refreshPhotos()})
  })
  if(complaintPhotos.length<3){
    button(words[0],()=>send("complaintPhoto","camera",complaintKey))
    button(words[1],()=>send("complaintPhoto","gallery",complaintKey))
  }
}
function refreshPhotos(){
  $("complaintsList").replaceChildren();renderPhotos()
}
function submitComplaint(){
  if(!["civicIssue","intent","civicConfirm"].includes(phase))return
  step("registrySending",registryCopy(lang).saving)
  send("registrySend",JSON.stringify({photos:complaintPhotos,request_id:complaintKey,transcript:civicIssue,category:civicType,language:lang}))
}
type Receipt={ticket_id:string;transcript:string;authority:string;recipient:string;place:string;status:string;created_at:string;photo_count?:string;official_reference?:string}
function ticketText(row:Receipt){
  const w=registryCopy(lang)
  const status=row.status==="sent"?w.sent:row.status==="failed"?w.failed:w.unknown
  return [w.ticket+" "+row.ticket_id,row.transcript,row.authority,row.recipient,status].join(". ")

}
function addReceipt(row:Receipt){
  const card=document.createElement("article")
  const heading=document.createElement("h3");heading.textContent=row.ticket_id;card.append(heading)
  const w=registryCopy(lang)
  for(const line of [row.transcript,row.place,row.authority,row.recipient, row.official_reference, row.photo_count ? photoLabels[lang][3]+" · "+row.photo_count : "",
    new Date(row.created_at).toLocaleString(lang+"-IN"),row.status==="sent"?w.sent:row.status==="failed"?w.failed:w.unknown]){
    if(!line)continue
    const p=document.createElement("p");p.textContent=line;card.append(p)
  }
  const speak=document.createElement("button");speak.textContent=c.replay
  speak.onclick=()=>say(ticketText(row));card.append(speak)
  const share=document.createElement("button")
  share.textContent={en:"Share ticket",te:"టికెట్ షేర్ చేయండి",kn:"ಟಿಕೆಟ್ ಹಂಚಿಕೊಳ್ಳಿ",hi:"टिकट साझा करें",mr:"तिकीट शेअर करा",ta:"டிக்கெட்டைப் பகிரவும்",ml:"ടിക്കറ്റ് പങ്കിടൂ",gu:"ટિકિટ શેર કરો"}[lang]
  share.onclick=()=>send("shareReceipt",ticketText(row))
  card.append(share)
  $("complaintsList").append(card)
}
function myComplaints(page=""){
  withAccount(()=>{
    const w=registryCopy(lang)
    step("registryHistory",w.history,"",()=>{},civicCopy[lang].back,showIntent)
    send("registryList",page)
  })
}
$("myComplaints").onclick=()=>myComplaints()
function profile(){
  phase="profile";show("picker",false);show("account",false);show("profile",true)
  show("reset",true);text("reset","← Back")
}
function account([name,records]:[string,[string,string,keyof typeof lines,number][]]){
  signedName=name
  if(name&&phase==="registryLogin"&&waitingForLogin){const next=waitingForLogin;waitingForLogin=null;next()}
  const auth=$("auth") as HTMLButtonElement
  auth.disabled=false
  auth.textContent=name?"Sign out":"Sign in with Google"
  text("identity",name||"Guest · Sign in to keep separate histories on this phone.")
  text("authError","")
  text("historyLink","Previous sessions ("+records.length+")   →")
  text("recent",records.length?"":"Your recently opened services will appear here.")
  for(const [service,state,code,date] of records){
    const language=languages.find(x=>x[0]===code)
    if(service.startsWith("civic-") || !language || !Object.prototype.hasOwnProperty.call(services,service))continue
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
    input=input.replace(/(?:^|\s)(?:naa?ku(?:ku)?\s*)?[kc][aou]t+h?a\s*pa+[nm]g?(?=\s*[ck]a+r[dt])/ig," కొత్త పాన్ ")
      .replace(/\b[kc][ou]t+h?a\s*paa?n\b/ig,"కొత్త పాన్")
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
      step("problem","మళ్లీ చెప్పండి. ఉదాహరణకి Aadhaar download, కొత్త PAN apply, లేదా PAN download. వేరే service అయితే దాని పేరు చెప్పండి.",
        "Aadhaar download",()=>identify("Aadhaar download"),"PAN card",()=>step("problem","కొత్త PAN apply చేయాలా, లేక PAN download చేయాలా?",
          "కొత్త PAN",()=>identify("కొత్త PAN"),"PAN download",()=>identify("PAN download")))
    }else {step("problem",l[5]);text("heard",input)}
    return
  }
  context=matches
  if(matches.includes("new")&&matches.length>1)step("problem",lang==="te"?"PAN గురించి అడుగుతున్నారు. First time apply చేయాలా, download చేయాలా, reprint కావాలా, లేక details మార్చాలా?":l[7])
  else if(matches.length===5&&matches.includes("pvc"))step("problem",lang==="te"?"Aadhaar గురించి అడుగుతున్నారు. Enroll చేయాలా, download చేయాలా, update చేయాలా, లేక PVC card కావాలా?":l[8])
  else {
    const intro=lang==="te"&&matches.length===1?services[matches[0]].te+". ":""
    chooseState(intro+l[0],heard)
  }
  if(matches.includes("new")&&matches.length>1||matches.length===5&&matches.includes("pvc"))text("heard",heard)
}
const languageState:Partial<Record<keyof typeof lines,string>>={kn:"Karnataka",ta:"Tamil Nadu",ml:"Kerala",gu:"Gujarat",mr:"Maharashtra"}
const stateAnnouncement:Record<keyof typeof lines,string>={
 en:"Based on your language, the selected state is {state}.",
  te:"మీరు {state} ని select చేశారు.",
 hi:"आपकी भाषा के अनुसार {state} चुना गया है।",
 ta:"உங்கள் மொழியின் அடிப்படையில் {state} தேர்ந்தெடுக்கப்பட்டது.",
 mr:"तुमच्या भाषेनुसार {state} निवडले आहे.",
 kn:"ನಿಮ್ಮ ಭಾಷೆಯ ಆಧಾರದ ಮೇಲೆ {state} ಆಯ್ಕೆ ಮಾಡಲಾಗಿದೆ.",
 gu:"તમારી ભાષા પ્રમાણે {state} પસંદ કર્યું છે.",
 ml:"നിങ്ങളുടെ ഭാഷയുടെ അടിസ്ഥാനത്തിൽ {state} തിരഞ്ഞെടുത്തു."
}
function chooseState(question:string,heard:string){
 if(lang==="te"){
   const ask=question.replace(l[0],"మీరు Telangana లో ఉంటారా, Andhra Pradesh లోనా?")
   step("state",ask,"Telangana",()=>openPortal("Telangana"),"Andhra Pradesh",()=>openPortal("Andhra Pradesh"))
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
    .replace(/th?[ei]l+[aei]+n+[gk]h?[a]+n+[a]+|telengana|telangann?$|తెల[ం౦]గ[ా]?న[ా]?|తెల[ం౦]గణ[ా]?|తెలంగాణా|तेलंगाना|तेलंगणा/g,"telangana")
    .replace(/a+ndh?ra+prad[eai]+sh/g,"andhrapradesh")
  const aliases={தமிழ்நாடு:"Tamil Nadu",ಕರ್ನಾಟಕ:"Karnataka",കേരളം:"Kerala",ગુજરાત:"Gujarat",ಆಂಧ್ರಪ್ರದೇಶ:"Andhra Pradesh","ஆந்திரப் பிரதேசம்":"Andhra Pradesh",तेलंगाना:"Telangana",महाराष्ट्र:"Maharashtra",மகாராஷ்டிரா:"Maharashtra",ಮಹಾರಾಷ್ಟ್ರ:"Maharashtra",മഹാരാഷ്ട്ര:"Maharashtra",મહારાષ્ટ્ર:"Maharashtra",ap:"Andhra Pradesh",ts:"Telangana",tg:"Telangana",up:"Uttar Pradesh",mp:"Madhya Pradesh",ఆంధ్ర:"Andhra Pradesh",తెలంగాన:"Telangana",తెలంగాణా:"Telangana",orissa:"Odisha"}
  if(Object.prototype.hasOwnProperty.call(aliases,value))return aliases[value]
  const options=states.filter(row=>row.some(a=>value.includes(clean(a))))
  if(/^(?:andhra|aandhra|andrapradesh|ఆంద్ర|ఆంధ్రప్రదేశ్|ఆంధ్రప్రదేష్)$/.test(value))return "Andhra Pradesh"
  return options.length===1?options[0][0]:""
}
function openPortal(input:string){
  region=stateOf(input)
  if(!region){
    if(lang==="te")chooseState(g.retry+" "+l[0],input)
    else {step("state",g.retry+" "+l[0]);text("heard",input)}
    return
  }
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
  loadTimer=window.setTimeout(slowPortal,18000)
}
function slowPortal(){
  if(!selected||closing)return
  step("manual",c.open+"…",registryCopy(lang).retry,launch,c.show,()=>send("external"))
}
function unavailable(reason=""){
  if(!selected||closing)return
  clearTimeout(loadTimer)
  clearTimeout(screenTimer)
  routeAnnouncement="";show("portal",false);send("hidePortal");
  const networkFailure=["WebView -2","WebView -6","WebView -8"].includes(reason)
  if(networkFailure){
    const messages={
      en:"Couldn’t reach the website. Check Wi-Fi or mobile data, then try again.",
      te:"వెబ్‌సైట్‌కి కనెక్ట్ కాలేదు. Wi-Fi లేదా మొబైల్ డేటా చెక్ చేసి మళ్లీ ట్రై చేయండి.",
      hi:"वेबसाइट नहीं खुली। वाई-फ़ाई या मोबाइल डेटा जाँचकर फिर कोशिश करें।",
      kn:"ವೆಬ್‌ಸೈಟ್ ಸಂಪರ್ಕ ಸಿಗಲಿಲ್ಲ. ವೈಫೈ ಅಥವಾ ಮೊಬೈಲ್ ಡೇಟಾ ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
      mr:"वेबसाइट उघडली नाही. वायफाय किंवा मोबाइल डेटा तपासून पुन्हा प्रयत्न करा.",
      gu:"સાઇટ સાથે જોડાણ થયું નથી. વાઇફાઇ કે મોબાઇલ ડેટા તપાસીને ફરી પ્રયાસ કરો.",
      ta:"தளத்தைத் திறக்க முடியவில்லை. வைஃபை அல்லது மொபைல் டேட்டாவைச் சரிபார்த்து மீண்டும் முயலவும்.",
      ml:"സൈറ്റ് തുറന്നില്ല. വൈഫൈ അല്ലെങ്കിൽ മൊബൈൽ ഡാറ്റ പരിശോധിച്ച് വീണ്ടും ശ്രമിക്കുക."
    }
    step("error",messages[lang],registryCopy(lang).retry,launch,c.show,()=>send("external"))
    text("heard",new URL(services[selected].url).host+" · "+reason)
    const internet=document.createElement("button")
    internet.textContent="Wi-Fi / Mobile data"
    internet.onclick=()=>send("internetSettings")
    $("complaintsList").append(internet)
    return
  }
  const uidai=lang==="te"&&selected==="download"
  step("error",uidai?"Aadhaar download అర్థమైంది, కానీ myAadhaar page open కాలేదు. మళ్లీ try చేయండి లేదా browser లో తెరవండి.":c.blocked,registryCopy(lang).retry,launch,c.show,()=>send("external"))
  if(reason)text("heard",new URL(services[selected].url).host+" · "+reason)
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
  screenTimer=window.setTimeout(()=>{if(phase==="busy"){inspect();screenTimer=window.setTimeout(()=>{if(phase==="busy")slowPortal()},4000)}},4500)
}
function screen(r:any){
  if((!selected&&practice<0)||closing||phase==="error")return
  if(!r || r.stage==="empty"){
    clearTimeout(screenTimer)
    screenTimer=window.setTimeout(()=>{if(selected&&!closing&&phase!=="error")inspect()},1400)
    return
  }
  clearTimeout(screenTimer)
  clearTimeout(loadTimer)
  seen=(r?.stage||"manual")+"/"+(r?.key||"")
  if(r?.stage==="accessBlocked"){
    const messages={
      en:"The official site blocked this request. Try again later or open the official site in your browser.",
      te:"ఈ request ని official site block చేసింది. కాసేపటి తర్వాత try చేయండి లేదా browser లో తెరవండి.",
      hi:"आधिकारिक साइट ने अनुरोध रोक दिया। थोड़ी देर बाद फिर कोशिश करें या ब्राउज़र में खोलें।",
      kn:"ಅಧಿಕೃತ ತಾಣವು ವಿನಂತಿಯನ್ನು ತಡೆದಿದೆ. ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ತೆರೆಯಿರಿ.",
      mr:"अधिकृत साइटने विनंती रोखली. थोड्या वेळाने पुन्हा प्रयत्न करा किंवा ब्राउझरमध्ये उघडा.",
      ta:"அதிகாரப்பூர்வ தளம் கோரிக்கையைத் தடுத்தது. சிறிது நேரம் கழித்து முயலவும் அல்லது உலாவியில் திறக்கவும்.",
      ml:"ഔദ്യോഗിക സൈറ്റ് ഈ അഭ്യർത്ഥന തടഞ്ഞു. അൽപ്പസമയം കഴിഞ്ഞ് ശ്രമിക്കുക അല്ലെങ്കിൽ ബ്രൗസറിൽ തുറക്കുക.",
      gu:"સત્તાવાર સાઇટે વિનંતી અટકાવી છે. થોડી વાર પછી પ્રયાસ કરો અથવા બ્રાઉઝરમાં ખોલો."
    }
    show("portal",false);send("hidePortal")
    step("error",messages[lang],registryCopy(lang).retry,launch,c.show,()=>send("external"));return
  }
  if(r?.stage==="filled"){
    if(r.key===key&&pending&&!["pan","aadhaar"].includes(key))answers[key]=pending
    step("filled","✓ "+g.filled+" · "+c.label(key),"",()=>{},"",()=>{},false)
    pending=""
    screenTimer=window.setTimeout(inspect,easy?1500:850);return
  }
  if(r?.stage==="refresh"){
    screenTimer=window.setTimeout(inspect,300);return
  }
  if(selected==="driving" && r?.stage==="drivingHome"){
    const menu={en:"Choose Driving Licence or Learner Licence from the menu.",te:"మెనూలో Driving Licence లేదా Learner Licence ఎంచుకోండి.",hi:"मेन्यू में Driving Licence या Learner Licence चुनें।",kn:"ಮೆನುವಿನಲ್ಲಿ Driving Licence ಅಥವಾ Learner Licence ಆಯ್ಕೆಮಾಡಿ.",ta:"மெனுவில் Driving Licence அல்லது Learner Licence தேர்வு செய்யவும்.",ml:"മെനുവിൽ Driving Licence അല്ലെങ്കിൽ Learner Licence തിരഞ്ഞെടുക്കുക.",mr:"मेनूमधून Driving Licence किंवा Learner Licence निवडा.",gu:"મેનુમાં Driving Licence અથવા Learner Licence પસંદ કરો."}
    step("manual",localizedState(region)+" · "+menu[lang],c.read,inspect,c.show,()=>send("external"));return
  }
  if(selected==="download" && r?.stage==="uidaiDownload"){
    const guide={en:"Enter your ID and CAPTCHA on myAadhaar. Enter the OTP there yourself.",te:"myAadhaar పేజీలో మీ ID, CAPTCHA ఎంటర్ చేయండి. OTP వస్తే అక్కడే మీరే టైప్ చేయండి.",hi:"myAadhaar पर अपनी ID और CAPTCHA भरें। OTP वहीं खुद डालें।",kn:"myAadhaar ಪುಟದಲ್ಲಿ ನಿಮ್ಮ ID ಮತ್ತು CAPTCHA ನಮೂದಿಸಿ. OTP ಅಲ್ಲಿಯೇ ನೀವೇ ಹಾಕಿ.",ta:"myAadhaar பக்கத்தில் உங்கள் ID மற்றும் CAPTCHA உள்ளிடவும். OTP ஐ அங்கே நீங்களே உள்ளிடவும்.",ml:"myAadhaar പേജിൽ ID, CAPTCHA എന്നിവ നൽകുക. OTP അവിടെ നേരിട്ട് നൽകുക.",mr:"myAadhaar वर ID आणि CAPTCHA भरा. OTP तिथे स्वतः टाका.",gu:"myAadhaar પર ID અને CAPTCHA ભરો. OTP ત્યાં જાતે દાખલ કરો."}
    step("manual",guide[lang],c.read,inspect,c.show,()=>send("external"));return
  }
  if(r?.stage==="uidaiHome"||r?.stage==="uidaiError"){
    const failed=r.stage==="uidaiError"
    const msg=lang==="te"?(failed?"ఆధార్ డౌన్‌లోడ్ సేవ తెరుచుకోలేదు. మళ్లీ ప్రయత్నించండి లేదా బ్రౌజర్‌లో తెరవండి.":"ఆధార్ డౌన్‌లోడ్ పేజీ తెరవాలా? అవును అనండి."):(failed?"UIDAI could not open Download Aadhaar. Retry or open in your browser.":"Open Download Aadhaar?")
    step("setup",msg,failed?g.retry:c.next,()=>failed?launch():command("setup"),c.show,()=>send("external"));return
  }
  if(selected.startsWith("civic-")&&r?.stage==="civicReceipt"){
    const words=civicCopy[lang]
    const reference=typeof r.reference==="string"?r.reference.trim():""
    const message=words.receipt+(reference?(lang==="te"?" సూచన సంఖ్య: ":" Reference: ")+reference:"")
    step("manual",message,c.read,inspect,c.show,()=>send("external"));return
  }
  if(selected.startsWith("civic-")&&r?.stage==="civicForm"){
    const words=civicCopy[lang]
    let message=words.form
    if(r.noLogin){
      const noLogin:Record<string,string>={en:" This Dhanbad Municipal Corporation-branded page shows no login or OTP prompt. Its host is dmcdhanbad.com; verify it is the right official portal before sharing personal details.",te:" ధన్‌బాద్ మున్సిపల్ కార్పొరేషన్ పేరుతో ఉన్న ఈ పేజీలో లాగిన్ లేదా ఓటీపీ అడగలేదు. dmcdhanbad.com చిరునామా సరైన అధికారిక పోర్టల్‌దేనని నిర్ధారించుకుని వ్యక్తిగత వివరాలు ఇవ్వండి.",hi:" धनबाद नगर निगम के नाम वाले इस पेज पर लॉगिन या OTP नहीं दिखा। निजी जानकारी देने से पहले dmcdhanbad.com पते की पुष्टि करें।",mr:" धनबाद महानगरपालिकेच्या नावाच्या या पानावर लॉगिन किंवा OTP दिसत नाही. वैयक्तिक माहिती देण्यापूर्वी dmcdhanbad.com पत्ता तपासा.",ta:" தனபாத் மாநகராட்சி எனக் குறிப்பிடும் இந்தப் பக்கத்தில் உள்நுழைவு அல்லது OTP இல்லை. தனிப்பட்ட விவரங்களை வழங்கும் முன் dmcdhanbad.com முகவரியை உறுதிப்படுத்தவும்.",kn:"ಧನ್ಬಾದ್ ನಗರ ನಿಗಮದ ಹೆಸರಿನ ಈ ಪುಟದಲ್ಲಿ ಸೈನ್-ಇನ್ ಅಥವಾ OTP ಕಾಣಲಿಲ್ಲ. ವೈಯಕ್ತಿಕ ವಿವರ ನೀಡುವ ಮೊದಲು dmcdhanbad.com ವಿಳಾಸ ಸರಿಯೇ ಎಂದು ಪರಿಶೀಲಿಸಿ.",ml:"ധൻബാദ് മുനിസിപ്പൽ കോർപ്പറേഷൻ എന്ന് പറയുന്ന ഈ പേജിൽ സൈൻ-ഇൻ അല്ലെങ്കിൽ OTP കാണുന്നില്ല. വ്യക്തിഗത വിവരങ്ങൾ നൽകുന്നതിന് മുമ്പ് dmcdhanbad.com വിലാസം ഉറപ്പാക്കുക.",gu:"ધનબાદ મહાનગરપાલિકાના નામવાળા આ પેજ પર સાઇન-ઇન અથવા OTP નથી. વ્યક્તિગત વિગતો આપતા પહેલાં dmcdhanbad.com સરનામાની પુષ્ટિ કરો."}
      message+=noLogin[lang]||noLogin.en
    }
    step("manual",message,c.read,inspect,c.show,()=>send("external"));return
  }
  if(selected.startsWith("civic-")&&r?.stage==="civicAuth"){
    const usePhone={en:"Use my SIM number",te:"నా సిమ్ నంబర్ వాడండి",hi:"मेरे SIM का नंबर लें",mr:"माझा SIM नंबर वापरा",ta:"என் SIM எண்ணைப் பயன்படுத்து",kn:"ನನ್ನ SIM ಸಂಖ್ಯೆಯನ್ನು ಬಳಸಿ",ml:"എന്റെ SIM നമ്പർ ഉപയോഗിക്കുക",gu:"મારો SIM નંબર વાપરો"}
    if(r.mobile)step("manual",civicCopy[lang].auth,usePhone[lang],()=>send("phoneHint"),c.read,inspect)
    else step("manual",civicCopy[lang].auth,c.read,inspect,c.show,()=>send("external"))
    return
  }
  if(selected.startsWith("civic-")&&r?.stage==="civicEntry"){
    const apGuest:Record<string,string>={
      en:"The Andhra Pradesh Government PGRS manual describes a Register Grievance path without an account. Open that option. The portal may ask you to solve a CAPTCHA; check the complaint and submit it yourself.",
      te:"ఆంధ్రప్రదేశ్ ప్రభుత్వ PGRS మార్గదర్శకంలో ఖాతా లేకుండా ఫిర్యాదు నమోదు చేసే మార్గం ఉంది. Register Grievance ఎంచుకోండి. క్యాప్చా అడగవచ్చు; ఫిర్యాదును చూసి మీరే సమర్పించండి.",
      hi:"आंध्र प्रदेश सरकार की PGRS मार्गदर्शिका में बिना खाते के शिकायत दर्ज करने का विकल्प दिया गया है। Register Grievance चुनें। CAPTCHA आ सकता है; शिकायत जाँचकर स्वयं जमा करें।",
      mr:"आंध्र प्रदेश सरकारच्या PGRS मार्गदर्शिकेत खात्याशिवाय तक्रार नोंदवण्याचा पर्याय आहे. Register Grievance निवडा. CAPTCHA लागू शकतो; तपशील तपासून तक्रार स्वतः सादर करा.",
      ta:"ஆந்திரப் பிரதேச அரசின் PGRS வழிகாட்டியில் கணக்கு இல்லாமல் புகார் அளிக்கும் வழி உள்ளது. Register Grievance என்பதைத் தேர்ந்தெடுக்கவும். CAPTCHA வரலாம்; புகாரைச் சரிபார்த்து நீங்களே சமர்ப்பிக்கவும்.",
      kn:"ಆಂಧ್ರ ಪ್ರದೇಶ ಸರ್ಕಾರದ PGRS ಮಾರ್ಗದರ್ಶಿಯಲ್ಲಿ ಖಾತೆಯಿಲ್ಲದೆ ದೂರು ದಾಖಲಿಸುವ ಆಯ್ಕೆ ಇದೆ. Register Grievance ಆಯ್ಕೆಮಾಡಿ. CAPTCHA ಕೇಳಬಹುದು; ದೂರನ್ನು ಪರಿಶೀಲಿಸಿ ನೀವೇ ಸಲ್ಲಿಸಿ.",
      ml:"ആന്ധ്രാപ്രദേശ് സർക്കാർ PGRS മാർഗ്ഗനിർദ്ദേശത്തിൽ അക്കൗണ്ട് ഇല്ലാതെ പരാതി നൽകാനുള്ള വഴി പറയുന്നു. Register Grievance തിരഞ്ഞെടുക്കുക. CAPTCHA ആവശ്യമായേക്കാം; പരാതി പരിശോധിച്ച് നിങ്ങൾ തന്നെ സമർപ്പിക്കുക.",
      gu:"આંધ્ર પ્રદેશ સરકારની PGRS માર્ગદર્શિકામાં ખાતા વિના ફરિયાદ નોંધાવવાનો વિકલ્પ છે. Register Grievance પસંદ કરો. CAPTCHA આવી શકે; ફરિયાદ ચકાસીને તમે જાતે સબમિટ કરો."
    }
    const odishaCall:Record<string,string>={en:"Call 1929",te:"1929కు కాల్ చేయండి",hi:"1929 पर कॉल करें",mr:"1929 वर कॉल करा",ta:"1929-க்கு அழைக்கவும்",kn:"1929ಕ್ಕೆ ಕರೆ ಮಾಡಿ",ml:"1929-ലേക്ക് വിളിക്കുക",gu:"1929 પર કૉલ કરો"}
    const odishaHelp:Record<string,string>={
      en:"Odisha's official Sahar Sathi site says its 24/7 support centre can register a civic complaint for you by phone. JanVoice will open the dialer; you choose whether to call.",
      te:"ఒడిశా ప్రభుత్వ సహర్ సాథీ ప్రకారం 24/7 సహాయ కేంద్రం ఫోన్‌లో మీ తరఫున పౌర ఫిర్యాదు నమోదు చేయగలదు. JanVoice డయలర్ తెరుస్తుంది; కాల్ చేయాలా వద్దా మీరు నిర్ణయించండి.",
      hi:"ओडिशा की आधिकारिक सहर साथी साइट के अनुसार 24/7 सहायता केंद्र फोन पर आपकी नागरिक शिकायत दर्ज कर सकता है। JanVoice डायलर खोलेगा; कॉल करना आपके हाथ में है।",
      mr:"ओडिशाच्या अधिकृत सहर साथी संकेतस्थळानुसार 24/7 मदत केंद्र फोनवर तुमची नागरी तक्रार नोंदवू शकते. JanVoice डायलर उघडेल; कॉल करायचा निर्णय तुमचा आहे.",
      ta:"ஒடிசாவின் அதிகாரப்பூர்வ சஹர் சாத்தி தளத்தின்படி, 24/7 உதவி மையம் தொலைபேசியில் உங்கள் குடிமைப் புகாரைப் பதிவு செய்யலாம். JanVoice டயலரைத் திறக்கும்; அழைப்பது உங்கள் முடிவு.",
      kn:"ಒಡಿಶಾದ ಅಧಿಕೃತ ಸಹರ್ ಸಾಥಿ ತಾಣದ ಪ್ರಕಾರ 24/7 ಸಹಾಯ ಕೇಂದ್ರವು ಫೋನ್ ಮೂಲಕ ನಿಮ್ಮ ನಾಗರಿಕ ದೂರನ್ನು ದಾಖಲಿಸಬಹುದು. JanVoice ಡಯಲರ್ ತೆರೆಯುತ್ತದೆ; ಕರೆ ಮಾಡಬೇಕೇ ಎಂಬುದು ನಿಮ್ಮ ನಿರ್ಧಾರ.",
      ml:"ഒഡീഷയുടെ ഔദ്യോഗിക സഹർ സാഥി സൈറ്റ് പ്രകാരം 24/7 സഹായകേന്ദ്രം ഫോണിലൂടെ നിങ്ങളുടെ പൗരപരാതി രജിസ്റ്റർ ചെയ്യാം. JanVoice ഡയലർ തുറക്കും; വിളിക്കണമോ എന്ന് നിങ്ങൾ തീരുമാനിക്കുക.",
      gu:"ઓડિશાની સત્તાવાર સહર સાથી સાઇટ મુજબ 24/7 સહાય કેન્દ્ર ફોન પર તમારી નાગરિક ફરિયાદ નોંધાવી શકે છે. JanVoice ડાયલર ખોલશે; કૉલ કરવો કે નહીં તે તમે નક્કી કરો."
    }
    if(selected==="civic-odisha"){
      step("manual",odishaHelp[lang],odishaCall[lang],()=>send("dial","1929"),c.read,inspect);return
    }
    const nidaanGuest:Record<string,string>={
      en:"Choose Guest User / Register Complaint on the official NIDAAN portal. Its citizen manual documents a guest route without account creation. It does not promise every later step is OTP-free; if asked, handle the verification yourself.",
      te:"అధికారిక NIDAAN పోర్టల్‌లో Guest User / Register Complaint ఎంచుకోండి. పౌరుల మార్గదర్శిని ఖాతా సృష్టించకుండా గెస్ట్ మార్గాన్ని చూపుతుంది. తర్వాతి దశల్లో OTP ఉండదని హామీ లేదు; అడిగితే ధృవీకరణను మీరే చేయండి.",
      hi:"आधिकारिक NIDAAN पोर्टल पर Guest User / Register Complaint चुनें। नागरिक पुस्तिका बिना खाता बनाए अतिथि मार्ग बताती है। आगे OTP न आने की गारंटी नहीं; माँगे जाने पर सत्यापन स्वयं करें।",
      mr:"अधिकृत NIDAAN पोर्टलवर Guest User / Register Complaint निवडा. नागरिक पुस्तिकेत खाते न बनवता अतिथी मार्ग दिला आहे. पुढे OTP नसेल याची हमी नाही; मागितल्यास पडताळणी स्वतः करा.",
      ta:"அதிகாரப்பூர்வ NIDAAN தளத்தில் Guest User / Register Complaint என்பதைத் தேர்ந்தெடுக்கவும். கணக்கு உருவாக்காமல் விருந்தினர் வழி இருப்பதாக குடிமக்கள் கையேடு கூறுகிறது. அடுத்த படிகளில் OTP வராது என உறுதி இல்லை; கேட்டால் நீங்களே சரிபார்க்கவும்.",
      kn:"ಅಧಿಕೃತ NIDAAN ಪೋರ್ಟಲ್‌ನಲ್ಲಿ Guest User / Register Complaint ಆಯ್ಕೆಮಾಡಿ. ಖಾತೆ ರಚಿಸದೆ ಅತಿಥಿ ಮಾರ್ಗವಿದೆ ಎಂದು ನಾಗರಿಕರ ಕೈಪಿಡಿ ತಿಳಿಸುತ್ತದೆ. ಮುಂದಿನ ಹಂತಗಳಲ್ಲಿ OTP ಇರುವುದಿಲ್ಲ ಎಂಬ ಖಾತರಿ ಇಲ್ಲ; ಕೇಳಿದರೆ ನೀವೇ ಪರಿಶೀಲಿಸಿ.",
      ml:"ഔദ്യോഗിക NIDAAN പോർട്ടലിൽ Guest User / Register Complaint തിരഞ്ഞെടുക്കുക. അക്കൗണ്ട് സൃഷ്ടിക്കാതെ അതിഥി മാർഗം ഉണ്ടെന്ന് പൗര മാർഗ്ഗനിർദ്ദേശം പറയുന്നു. തുടർന്നുള്ള ഘട്ടങ്ങളിൽ OTP ഉണ്ടാകില്ലെന്ന് ഉറപ്പില്ല; ചോദിച്ചാൽ നിങ്ങൾ തന്നെ പരിശോധിക്കുക.",
      gu:"સત્તાવાર NIDAAN પોર્ટલમાં Guest User / Register Complaint પસંદ કરો. નાગરિક માર્ગદર્શિકા ખાતું બનાવ્યા વિના મહેમાન માર્ગ બતાવે છે. આગળ OTP નહીં આવે તેની ખાતરી નથી; પૂછાય તો ચકાસણી તમે જાતે કરો."
    }
    const entryMessage=selected==="civic-ap"?apGuest[lang]:selected==="civic-chhattisgarh"&&r.guest?nidaanGuest[lang]:civicCopy[lang].entry
    step("manual",entryMessage,c.read,inspect,c.show,()=>send("external"));return
  }
  if(r?.stage==="setup"){
    step("setup",l[4],c.next,()=>command("setup"),c.read,inspect);return
  }
  if(r?.stage==="next"){step("next",c.next+"?",c.next,()=>command("next"),c.read,inspect);return}
  if(["field","invalid"].includes(r?.stage)&&Object.prototype.hasOwnProperty.call(fields,r.key)){
    key=r.key;pending=""
    const question=key==="aadhaar" && lang==="te"?"Aadhaar number కావాలి. Official page లో మీరే enter చేయొచ్చు, లేదా 12 digits ఒక్కొక్కటిగా చెప్పండి. OTP మాత్రం చెప్పొద్దు.":c.question(key).replace(/ లేదా టైపు చేయండి\.| లేదా టైప్ చేయండి\./g,"")
    const requiredMiddle=key==="middle"&&r.required
    const ask=requiredMiddle?(lang==="te"?"ఈ form లో middle name required గా ఉంది. Official page లో ఆ field check చేయండి.":lang==="en"?"This form requires a middle name. Check the field on the page.":c.label(key)):question
    const dateHint="మీ date of birth చెప్పండి: day, month, year వరుసగా. Digits ఒక్కొక్కటిగా చెప్పండి. అవసరమైతే ప్రతి digit తర్వాత mic మళ్లీ నొక్కండి."
    const usePhone={en:"Use my SIM number",te:"నా సిమ్ నంబర్ వాడండి",hi:"मेरे SIM का नंबर लें",mr:"माझा SIM नंबर वापरा",ta:"என் SIM எண்ணைப் பயன்படுத்து",kn:"ನನ್ನ SIM ಸಂಖ್ಯೆಯನ್ನು ಬಳಸಿ",ml:"എന്റെ SIM നമ്പർ ഉപയോഗിക്കുക",gu:"મારો SIM નંબર વાપરો"}
    step("field",(r.stage==="invalid"?c.invalid+" ":"")+(key==="dob"&&lang==="te"?dateHint:ask),key==="mobile"?usePhone[lang]:c.read,key==="mobile"?()=>send("phoneHint"):inspect,requiredMiddle?"":c.skip,()=>command("skip",key))
    return
  }
  const cookies={te:"ఈ page cookies గురించి అడుగుతోంది. ⛶ నొక్కితే పెద్దగా కనిపిస్తుంది. మీకు సరిపోయే option ఎంచుకోండి.",en:"Choose your cookie preferences on the page. Tap ⛶ for a larger view.",hi:"पेज बड़ा करने के लिए ⛶ दबाएँ और कुकी विकल्प चुनें।",mr:"पान मोठे करण्यासाठी ⛶ दाबा आणि कुकी पर्याय निवडा.",kn:"ಪುಟ ದೊಡ್ಡದಾಗಿಸಲು ⛶ ಒತ್ತಿ ಮತ್ತು ಕುಕೀ ಆಯ್ಕೆ ಮಾಡಿ.",ta:"பக்கத்தை பெரிதாக்க ⛶ அழுத்தி குக்கிகளைத் தேர்வு செய்யவும்.",ml:"പേജ് വലുതാക്കാൻ ⛶ അമർത്തി കുക്കികൾ തിരഞ്ഞെടുക്കുക.",gu:"પાનું મોટું કરવા ⛶ દબાવો અને કુકી પસંદ કરો."}
  const instruction={cookies:cookies[lang],otp:l[1],captcha:lang==="te"?"ఈ CAPTCHA ని page లో మీరే complete చేసి, తర్వాత ‘Read page’ నొక్కండి.":l[2],login:l[3],mobileLogin:g.mobileLogin,choice:g.choice,consent:g.consent,payment:g.payment}[r?.stage]
  const help=lang==="te"?services[selected].note:lang==="en"?services[selected].help:""
  const extra=lang==="te"?{upload:"Document upload చేయాలి. Page లో Choose file నొక్కి, అడిగిన file ఎంచుకోండి.",token:"Application token number ని official page లో మీరే enter చేయండి.",officer:"Assessing Officer code అడుగుతోంది. Official page లో మీకు సరైన option check చేయండి."}:lang==="en"?{upload:"Tap Choose file on the page and select the requested document.",token:"Enter your application token directly on the portal.",officer:"Check the assessing officer details on the page before choosing."}:{}
  if(["trackPan","epan","download"].includes(selected)&&["choice","captcha","manual"].includes(r?.stage)&&help){
    step("manual",help+" "+(instruction||""),c.read,inspect,c.show,()=>send("external"));return
  }
  if(r?.stage==="validation"){step("manual",errors[lang],c.read,inspect);return}
  if(r?.stage==="preview"||r?.stage==="receipt"){
    const label=r.stage==="preview"?(lang==="te"?"అన్ని details check చేసి, చివర్లో మీరే Submit చేయండి.":"Check every detail before submitting yourself."):(lang==="te"?"Receipt/reference number save చేసుకోండి.":"Keep the official acknowledgment number.")
    step("manual",label,c.read,inspect);return
  }
  const civicFallback=selected.startsWith("civic-")?civicCopy[lang].unknown:""
  step("manual",extra[r?.stage]||instruction||civicFallback||[help,c.manual].filter(Boolean).join(" "),c.read,inspect,c.show,()=>send("external"))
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
  if(phase==="state" && stateOf(input))return openPortal(input)
  if(lang==="te"){
    // Repeated decoder fragments and mixed-script noise are not field values.
    if(phase==="problem")input=input.replace(/(?:\uFFFD|(.{2,10})\1{3,}).*$/u,"").trim()
    else if(input.includes("\uFFFD")||(!numberTurn&&/(.{2,10})\1{4,}/u.test(input)&&!(/^[0-9౦-౯\s]+$/.test(input)||/^(సున్నా\s*)+$/.test(input))))return retry()
    if(key==="middle"&&/^(?:da[dt]a|daata)\s*ve[yeia]+ndi$/i.test(input))input="దాటవేయండి"
    if(/^(avunu|aunu|awunu|sare)$/i.test(input)||(["setup","review","next"].includes(phase)&&/^(aonu|avonu|sari)$/i.test(input)))input="అవును"
    if(/^(kaadu|kadu)$/i.test(input)||(["setup","review","next"].includes(phase)&&/^[kc]a+do{1,2}$|^cadu$/i.test(input)))input="కాదు"
    if(!["problem","intent","civicIssue","civicConfirm"].includes(phase)&&/[\u0900-\u0bff\u0c80-\u0dff\u3040-\u30ff\u4e00-\u9fff]/.test(input))return retry()
  }
  const cmd=voiceCommand(input)
  if(cmd==="repeat")return say(speech)
  if(cmd==="help")return tools.menu()
  if(cmd==="family")return tools.help()
  if(cmd==="review")return tools.review()
  if(cmd==="back"){
    if(phase==="review")return alternate()
    if(practice>=0){practice=Math.max(0,practice-1);return practiceScreen()}
    if(phase==="intent"||phase==="civicIssue"||phase==="civicLocation")return showIntent()
    if(phase==="state"){context=[];return step("problem",c.ask)}
    if(selected)return send("back")
    return end()
  }
  if(phase==="intent"){
    const choice=civicChoice(input)
    const category=civicCategory(input)
    if(choice==="complaint"||category)return beginComplaint(category?input:"")
    if(choice==="service"){
      const matches=matchServices(input,[],true)
      if(matches.length){step("problem",c.ask);return identify(input)}
      return step("problem",c.ask)
    }
    return retry()
  }
  if(phase==="civicIssue")return acceptComplaint(input)
  if(phase==="civicConfirm"){
    if([registryCopy(lang).send,c.fill,c.next].includes(input)||/^(yes|send|confirm|ok|అవును|సరే|हाँ|हां|हो|ஆம்|ಹೌದು|അതെ|હા)$/i.test(input))submitComplaint()
    else reviewComplaint()
    return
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
  if(name&&lang==="te")input=input.replace(/^naa?[\s-]*(?:inti[\s-]+)?p(?:e+i?|ē|è|ie)r[uo]?[\s-]+/i,"").replace(/^["“](.+)["”]$/,"$1")
  if(name&&/^(?:my (?:middle )?name is )?(?:not|none|null|no name)$/i.test(input))return retry()
  const spelled=name&&/^(?:[a-z][., -]+){2,}[a-z]$/i.test(input)
  if(spelled)input=input.replace(/[., -]+/g,"")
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
function acceptPhoneHint(value:string){
  let digits=value.replace(/\D/g,"")
  if(digits.length===12&&digits.startsWith("91"))digits=digits.slice(2)
  if(!/^[6-9]\d{9}$/.test(digits)){
    if(phase==="manual"&&seen.startsWith("civicAuth/")){
      key="mobile";screen({stage:"field",key:"mobile"})
    }else if(phase==="field"&&key==="mobile")say(g.retry)
    return
  }
  key="mobile";pending=digits;partial=""
  command("fill","mobile",digits)
  text("heard","••••••"+digits.slice(-4))
  say(g.filled)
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
  thinking=true;refresh();send("mic",lang,speechTask())
}
$("fix").onclick=()=>send(denied?"settings":"ttsSettings")
$("rescan").onclick=inspect
$("replay").onclick=()=>{if(!listening&&!thinking)say(speech)}
// Detect same-document form transitions without repeating the same question.
window.setInterval(()=>{
  if(tools.open() || paused || !selected || listening||thinking || !["field","review","manual","setup","next"].includes(phase))return
  send("watch")
},2400)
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
    case "authError":if(phase==="registryLogin")say(registryCopy(lang).login+" "+registryCopy(lang).retry);$("auth").removeAttribute("disabled");text("authError","Sign-in did not finish. Retry with Google Play services and an internet connection, or continue as a guest.");break
    case "position":position();break
    case "complaintPhoto":{
      const [draft,photo]=JSON.parse(data)
      if(!["civicIssue","civicConfirm"].includes(phase) || draft!==complaintKey)break
      if(photo && complaintPhotos.length<3){complaintPhotos.push(photo);refreshPhotos()}
      else say(photoLabels[lang][4])
      break
    }
    case "registryReceipt":{
      if(phase!=="registrySending")break
      const row=JSON.parse(data), w=registryCopy(lang)
      step("registryReceipt",ticketText(row),w.history,()=>myComplaints(),civicCopy[lang].back,showIntent)
      complaintPhotos=[];addReceipt(row);break
    }
    case "registryList":{
      if(phase!=="registryHistory")break
      const result=JSON.parse(data), w=registryCopy(lang)
      nextPage=result.next||""
      step("registryHistory",result.items.length?w.history:w.empty,nextPage?w.next:"",()=>myComplaints(nextPage),civicCopy[lang].back,showIntent)
      for(const row of result.items)addReceipt(row)
      break
    }
    case "registryError":{
      if(!["registryHistory","registrySending"].includes(phase))break
      const w=registryCopy(lang),history=phase==="registryHistory"
      step("registryError",data==="outside"?w.outside:data==="permission"?w.permission:data==="auth"?w.login:w.network,
        w.retry,history?()=>myComplaints():reviewComplaint,w.history,()=>myComplaints())
      break
    }
    case "phoneHint":if(data)acceptPhoneHint(data);else if(phase==="manual"&&seen.startsWith("civicAuth/")){key="mobile";screen({stage:"field",key:"mobile"})}else if(phase==="field"&&key==="mobile")say(g.retry);break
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
    case "permission":if(editing())send("mic",lang,speechTask());break
    case "back":end();break
    case "listening":thinking=false;listening=true;denied=false;refresh();break
    case "decoding":listening=false;thinking=true;refresh();break
    case "modelError":thinking=listening=false;refresh();say(g.unavailable);text("status",g.unavailable);break
    case "idle":thinking=listening=false;refresh();break
    case "stateOptions":{
      if(phase!=="state")break
      listening=thinking=false
      refresh()
      const options:string[]=JSON.parse(data)
      const first=options[0]||""
      const candidates=[...new Set(options.map(stateOf).filter(Boolean))]
      const command=voiceCommand(first)||/^(yes|no|ok|continue|next|అవును|సరే|కాదు|కొనసాగించండి|नहीं|हाँ)$/i.test(first.trim())
      const choice=first && !command && candidates.length===1 && !stateOf(first)?candidates[0]:first
      response(choice).catch(retry)
      break
    }
    case "result":thinking=listening=false;refresh();if(editing())response(data).catch(retry);break
    case "error":if(selected)unavailable(data);break
    case "loading":{
      clearTimeout(loadTimer);text("host",data)
      const announcement=routeAnnouncement
      routeAnnouncement=""
      step("loading",(announcement?announcement+" "+c.open:c.open)+"…","",()=>{},"",()=>{},!!announcement)
      loadTimer=window.setTimeout(slowPortal,18000)
      break
    }
    case "screen":if(phase!=="error")screen(JSON.parse(data));break
  }
}
send("init")
