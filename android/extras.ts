import {fields,type Field} from "../frontend/app/flow/panSpeech"
const $=(id:string)=>document.getElementById(id)!
const sheet=$("sheet") as HTMLDialogElement
const panel=$("content")
export const profileKeys:Field[]=["first","middle","last","dob","email","mobile","address","area","postcode"]
export function suggestions(raw:string){
 const result:Record<string,string>={}
 const patterns:Record<string,RegExp>={
 first:/^(?:first name|given name)\s*[:\-]?\s*([a-z .'-]+)$/i,
 last:/^(?:last name|surname)\s*[:\-]?\s*([a-z .'-]+)$/i,
 dob:/\b(\d\d[/-]\d\d[/-](?:19|20)\d\d)\b/,
 postcode:/\b(?:pin(?:\s*code)?|postal code)\s*[:\-]?\s*(\d{6})\b/i,
 email:/([\w.+-]+@[\w.-]+\.\w+)/,
 mobile:/^(?:mobile|phone)(?: number)?\s*[:\-]?\s*([6-9]\d{9})$/i}
 for(const line of raw.split("\n"))for(const [key,re] of Object.entries(patterns)){
   const value=re.exec(line.trim())?.[1]?.trim()
   if(value)result[key]=key==="dob"?value.replace(/-/g,"/"):value
 }
 return result
}
type Receipt={ref:string,uri?:string}
export function createTools(api:any){
 const {send}=api
 const t=(en:string,te:string)=>api.lang()==="te"?te:en
 let data:{profile?:Record<string,string>,receipts?:Receipt[]}={}
 let onLoad=()=>{},afterSave=()=>{},draft:Record<string,string>={},attachment="",reference=""
 let origin:HTMLElement|null=null
 const notice=(s="")=>$("notice").textContent=s
 function el(tag:string,value:string){
   const e=document.createElement(tag);e.textContent=value;panel.append(e);return e
 }
 const info=(s:string)=>el("p",s)
 function btn(label:string,fn:()=>void,primary=false){
   const b=el("button",label);b.onclick=fn;if(primary)b.className="primary";return b
 }
 function input(label:string,value="",type="text"){
   const e=document.createElement("input")
   e.type=type;e.autocomplete="off";e.spellcheck=false;e.maxLength=80;e.value=value
   el("label",label).append(e);return e
 }
 function open(title:string){
   if(!sheet.open){
     origin=document.activeElement as HTMLElement;send("silence");send("cover","yes")
     sheet.showModal()
   }
   $("sheetTitle").textContent=title
   $("dismiss").setAttribute("aria-label",t("Close","మూసివేయండి"))
   panel.replaceChildren();notice();sheet.scrollTop=0;$("dismiss").focus()
 }
 function clear(){data={};draft={};attachment=reference="";onLoad=afterSave=()=>{}}
 function close(){
   send("silence");sheet.close();panel.replaceChildren();clear();send("cover","no");origin?.focus();api.resume()
 }
 $("dismiss").onclick=close
 sheet.oncancel=e=>{e.preventDefault();close()}
 function load(fn:()=>void){
   open(t("Opening…","తెరుస్తున్నాను…"));onLoad=fn;send("personal","read")
 }
 function save(fn:()=>void){
   afterSave=fn;send("personal","save",JSON.stringify(data))
 }
 function edit(){
   open(t("My details","నా వివరాలు"))
   info(t("Only save on a phone you trust. Guest details are shared by guests on this phone.","మీ సొంత ఫోన్‌లోనే భద్రపరచండి. అతిథి ఖాతా వివరాలు ఈ ఫోన్‌లోని ఇతర అతిథులకూ కనిపిస్తాయి."))
   const entries:Record<string,HTMLInputElement>={}
   function copy(){for(const k of profileKeys)draft[k]=entries[k].value.trim()}
   function scan(op:string){copy();notice(t("Reading printed English…","ఆంగ్ల అక్షరాలు చదువుతున్నాను…"));send("personal",op)}
   btn(t("Take a photo","ఫోటో తీయండి"),()=>scan("photo"))
   btn(t("Scan a saved image","ఫోటో నుండి చదవండి"),()=>scan("scan"))
   info(t("Check every value. Only these fields are saved. The scan stays on this device.","అన్ని వివరాలను పరిశీలించండి. ఈ ఫీల్డ్‌లు మాత్రమే సేవ్ అవుతాయి."))
   for(const k of profileKeys)entries[k]=input(api.label(k),draft[k]||"")
   btn(t("Save encrypted on phone","ఫోన్‌లో భద్రపరచండి"),()=>{
     copy()
     for(const k of profileKeys)if(draft[k]&&!api.valid(k,draft[k])){
       entries[k].focus();notice(api.label(k)+" · "+t("Check this value","సరిచూడండి"));return
     }
     data.profile={...draft};save(()=>{home();notice(t("Saved","భద్రపరచాను"))})
   },true)
   btn(t("Delete saved details","వివరాలు తొలగించండి"),()=>confirm(()=>{delete data.profile;draft={};save(home)}))
 }
 function confirm(fn:()=>void){
   open(t("Delete this record?","తొలగించాలా?"))
   btn(t("Cancel","వద్దు"),home);btn(t("Delete","తొలగించండి"),fn)
 }
 function receipts(){
   open(t("PAN receipts","పాన్ రసీదులు"))
   info(t("Enter the 15 digits on your Protean acknowledgment. A temporary token is different. Your optional attachment stays at its original location.","ప్రోటీన్ రసీదులో 15 అంకెల సంఖ్య నమోదు చేయండి. తాత్కాలిక టోకెన్ వేరు. జత చేసిన ఫైలు పాత స్థానంలోనే ఉంటుంది."))
   const ref=input(t("Acknowledgment number","రసీదు సంఖ్య"),reference,"tel")
   btn(t("Link a PDF or image","పత్రాన్ని జత చేయండి"),()=>{reference=ref.value;send("personal","attach")})
   btn(t("Save receipt","రసీదు భద్రపరచండి"),()=>{
      const n=ref.value.replace(/\s/g,"")
      if(!/^\d{15}$/.test(n)){notice(t("Enter 15 digits","15 అంకెలు నమోదు చేయండి"));return}
      const rows=data.receipts||[]
      const uri=attachment||rows.find(r=>r.ref===n)?.uri
      data.receipts=[{ref:n,uri},...rows.filter(r=>r.ref!==n)].slice(0,30)
      reference=attachment="";save(receipts)
   },true)
   for(const r of data.receipts||[]){
     el("h3",r.ref)
     if(r.uri)btn(t("View attachment","పత్రం చూడండి"),()=>send("personal","view",r.ref))
     btn(t("Remove receipt","రసీదు తొలగించండి"),()=>confirm(()=>{data.receipts=data.receipts?.filter(v=>v.ref!==r.ref);save(receipts)}))
   }
   btn(t("Open official PAN tracker","పాన్ స్థితి చూడండి"),()=>{close();api.track()},true)
 }
 function home(){
   open(t("Private records","వ్యక్తిగత వివరాలు"))
   btn(t("Profile & document scanner","నా వివరాలు · స్కానర్"),()=>{draft={...data.profile};edit()})
   btn(t("PAN receipts & tracking","పాన్ రసీదులు · స్థితి"),receipts)
 }
 function review(){
   open(t("Check your answers","మీ సమాధానాలు"))
   const rows=Object.entries(api.values()).filter(([k,v])=>v&&Object.hasOwnProperty.call(fields,k))
   if(!rows.length){info(t("No confirmed answers yet.","ఇంకా వివరాలు నింపలేదు."));return}
   info(t("These are JanVoice entries. Check any edits made directly on the site separately.","ఇవి జన్‌వాయిస్ నింపిన వివరాలు. పేజీలో మీరు చేసిన మార్పులను విడిగా సరిచూడండి."))
   const labels=rows.map(([k,v])=>api.label(k)+" — "+v)
   for(const s of labels)info(s)
   btn(t("Read these details aloud","ఈ వివరాలు చదవండి"),()=>send("say",api.lang(),labels.join(". ")),true)
   btn(t("Stop","ఆపండి"),()=>send("silence"))
   if(!api.practice())btn(t("Choose details to save","భద్రపరచే వివరాలు ఎంచుకోండి"),()=>load(()=>{
     draft={...data.profile}
     for(const [k,v] of rows)if(profileKeys.includes(k as Field))draft[k]=String(v)
     edit()
   }))
 }
 function help(){
   open(t("Help from a family member","కుటుంబ సభ్యుల సహాయం"))
   info(t("Show this screen to a person you trust. Hand the phone back before entering private details.","ఈ స్క్రీన్‌ను నమ్మకమైన వ్యక్తికి చూపండి. వ్యక్తిగత వివరాలకు ముందు ఫోన్ తిరిగి తీసుకోండి."))
   const instruction=api.guide()
   info(instruction)
   btn(t("Read guidance","సూచన వినండి"),()=>send("say",api.lang(),instruction))
   btn(t("Return to applicant","తిరిగి వెళ్ళండి"),close,true)
 }
 function menu(){
   open(t("Help & tools","సహాయం"))
   info(api.guide())
   btn(t("Repeat instructions","మళ్ళీ వినండి"),()=>send("say",api.lang(),api.guide()))
   btn(t("Family help","కుటుంబ సహాయం"),help)
   btn(t("Review answers","సమాధానాలు చూడండి"),review)
   if(!api.practice()){
     const field=api.field()
     if(field&&profileKeys.includes(field))btn(t("Use saved answer","భద్రపరచిన సమాధానం"),()=>load(()=>{
        const value=data.profile?.[field]
        if(!value){home();notice(t("No saved answer yet","వివరం భద్రపరచలేదు"));return}
        close();api.use(field,value)
     }),true)
     btn(t("My details & scanner","నా వివరాలు · స్కానర్"),()=>load(home))
     btn(t("Receipts & PAN tracking","రసీదులు · పాన్ స్థితి"),()=>load(receipts))
   }
 }
 function event(type:string,value:string){
   if(!sheet.open)return
   if(type==="personal"||type==="saved"){
     data=JSON.parse(value);(type==="saved"?afterSave:onLoad)()
   }else if(type==="ocr"){
     const found=suggestions(value)
     for(const [k,v] of Object.entries(found))if(!draft[k])draft[k]=v
     edit()
     notice(Object.keys(found).length?t("Review the suggestions","వివరాలు సరిచూడండి"):t("No supported fields found","వివరాలు గుర్తించలేదు"))
   }else if(type==="attached"){attachment=value;receipts();notice(t("File linked. Tap Save.","పత్రం జత అయింది. సేవ్ నొక్కండి."))}
   else if(type==="scanCancel")notice()
   else if(type==="personalError")notice(t("Unable to open or save. Please retry.","తెరవడం లేదా భద్రపరచడం కుదరలేదు. మళ్లీ ప్రయత్నించండి."))
 }
 return {open:()=>sheet.open,close,clear,menu,help,review,event,history:()=>load(home),track:()=>load(receipts)}
}
