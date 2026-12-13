// Run against the packaged WebView assets after build.py. Mock only the Android bridge.
const {JSDOM}=require("../frontend/node_modules/jsdom")
const fs=require("node:fs"),assert=require("node:assert/strict")
const read=name=>fs.readFileSync(__dirname+"/build/assets/"+name,"utf8")
const {window:w}=new JSDOM(read("index.html"),{runScripts:"outside-only",pretendToBeVisual:true,url:"file:///android_asset/index.html"})
const $=id=>w.document.getElementById(id)
const calls=[]
w.Jan={send:(...args)=>calls.push(args)}
w.ResizeObserver=class{observe(){}}
$("sheet").showModal=function(){this.open=true}
$("sheet").close=function(){this.open=false}
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
async function run(){
 w.eval(read("mobile.js"))
 w.receive("ready","voice")
 await sleep(1200)
 const say=async word=>{w.receive("result",word);await sleep(10)}
 const tap=id=>$(id).click()
 const phase=p=>assert.equal(w.document.body.dataset.phase,p,$("prompt").textContent)
 const serviceLabel=s=>({"కొత్త పాన్":"First PAN apply","ఆధార్ డౌన్‌లోడ్":"Aadhaar download","ఈ పాన్ డౌన్‌లోడ్":"e-PAN download"})[s]
 const langs=$("languages").children
 assert.equal(langs.length,8)
 for(const btn of Array.from(langs)){
   btn.click();phase("intent");tap("skip");phase("problem")
   assert.ok($("mic").getAttribute("aria-label"))
   tap("reset")
 }
 langs[0].click();tap("skip")
 tap("mic");tap("mic")
 assert.equal(calls.filter(([k])=>k==="mic").length,1)
 w.receive("listening","")
 assert.equal($("mic").getAttribute("aria-pressed"),"true")
 tap("mic");assert.equal(calls.at(-1)[0],"stop")
 w.receive("decoding","");assert.ok($("mic").disabled)
 w.receive("result","");phase("problem");assert.ok(!$("action").hidden)
 w.receive("denied","");assert.ok(!$("mic").disabled)
 w.receive("suspended","");w.receive("resume","")
 await say("పాన్ సాధన")
 await say("అవును")
 await say("రవి");phase("review")
 await say("1.5.10.10.10.10.10.10.");phase("field")
 for(const word of ["అవును","yes","no","కాదు","next","My name is not"]){await say(word);phase("field")}
 for(const answer of ["Napeiro Kumar","Napeer Kumar","K-U-M-A-R"]){
   await say(answer);phase("review");assert.equal($("heard").textContent,"KUMAR")
   await say("కాదు");phase("field")
 }
 await say("Na peeru ravi.");phase("review");assert.equal($("heard").textContent,"RAVI")
 await say("కాదు");phase("field")
 for(const word of ["రవి","అవును"])await say(word)
 for(const phrase of ["నాకు మధ్య పేరు లేదు","మధ్యపేరు లేదు","నాకు మిడిల్ నేమ్ లేదండి","లేదు","naaku middle name ledhu","I don't have my middle name","no middle name","దాటవేయండి","NAKUMADI PERULEEDU.","NAKU MIDIN EIMLE.","Ledo.","Nako Madhya Péru Leado","Naku ma di peru le du","Naku magye peeru ledo","NAKO MADDIAPE RULEDU","NAKO MADYA PERULIDU"]){
   assert.match($("prompt").textContent,/middle name/i)
   await say(phrase);phase("field")
   assert.match($("prompt").textContent,/last name/i,phrase)
   await say("back")
 }
 await say("రాజు");phase("review");await say("లేదు");phase("field")
 assert.match($("prompt").textContent,/middle name/i)
 await say("రాజు");phase("review");await say("నాకు మధ్య పేరు లేదు")
 assert.match($("prompt").textContent,/last name/i)
 await say("నాకు మధ్య పేరు లేదు");phase("field")
 for(const word of ["కుమార్","అవును"])await say(word)
 await say("31021998");phase("field")
 await say("29022023");phase("field")
 await say("01012099");phase("field")
 for(const [input,expected] of [
   ["౧౫/౦౮/౧౯౯౮","15/08/1998"],["5-8-2001","05/08/2001"],
   ["ఒకటి ఐదు సున్నా ఎనిమిది ఒకటి తొమ్మిది తొమ్మిది ఎనిమిది","15/08/1998"],
   ["పదిహేను ఆగస్టు పంతొమ్మిది వందల తొంభై ఎనిమిది","15/08/1998"],
   ["ఐదు జూన్ రెండు వేల ఒకటి","05/06/2001"],
   ["Padiheno agas tu panto midi vandalutumbai geni midi.","15/08/1998"],
   ["29 February 2000","29/02/2000"]
 ]){
   await say(input);phase("review");assert.equal($("heard").textContent,expected,input)
   await say("కాదు");phase("field")
 }
 for(const word of ["ఐదు","ఎనిమిది","రెండు వేల ఒకటి"])await say(word)
 phase("review");assert.equal($("heard").textContent,"05/08/2001")
 await say("కాదు")
 for(const digit of ["ఒకటి","ఐదు","సున్నా","ఎనిమిది","ఒకటి","తొమ్మిది","తొమ్మిది","ఎనిమిది"])await say(digit)
 phase("review");assert.equal($("heard").textContent,"15/08/1998")
 await say("కాదు")
 for(const part of ["Vokati Aidhu.","ఆగస్టు","ఒకటి","తొమ్మిది","ఐదు","వెనక్కి","తొమ్మిది"]) {
   await say(part);phase("field")
 }
 await say("ఎనిమిది");phase("review");assert.equal($("heard").textContent,"15/08/1998")
 await say("అవును");await say("ravi@example.com");await say("అవును")
 for(const part of ["తొమ్మిది","సున్నా సున్నా","000","సున్నా సున్నా సున్నా సున్నా"])await say(part)
 phase("review");assert.equal($("heard").textContent,"9000000000");await say("అవును")
 for(let i=0;i<3;i++)tap("action")
 for(const value of ["12","HYDERABAD","500001"]){
   await say(value);phase("review");await say("అవును")
 }
 for(let i=0;i<4;i++)tap("action")
 assert.match($("caption").textContent,/18 \/ 18/)
 tap("summary")
 assert.ok(!$("content").textContent.includes("RAJU"))
 for(const v of ["RAVI","KUMAR","15/08/1998","500001","HYDERABAD","9000000000","ravi@example.com"])assert.ok($("content").textContent.includes(v))
 assert.ok(!calls.some(([k])=>["open","fill","personal"].includes(k)))
 tap("dismiss");tap("action");phase("intent");tap("skip");phase("problem")
 for(const [first,second,expected] of [
   ["ఆధార్","కొత్త పాన్ కార్డు","కొత్త పాన్"],
   ["పాన్","ఆధార్ డౌన్‌లోడ్","ఆధార్ డౌన్‌లోడ్"],
   ["ఆధార్","download my ePAN","ఈ పాన్ డౌన్‌లోడ్"]
 ]){
   await say(first);phase("problem");await say(second);phase("state")
   assert.equal($("heard").textContent,second);assert.ok($("prompt").textContent.includes(serviceLabel(expected)))
   await say("కాదు");phase("problem")
 }
 for(const [phrase,service] of [
   ["నా దగ్గర ఆధార్ కార్డు లేదు నాకు ఆధార్ కార్డు డౌన్లోడ్ కావాలి","ఆధార్ డౌన్‌లోడ్"],
   ["నా ఆధార్ కార్డు పోయింది మళ్లీ డౌన్‌లోడ్ చేసుకోవాలి","ఆధార్ డౌన్‌లోడ్"],
   ["నాకు పాన్ కార్డు లేదు మొదటిసారి అప్లై చేయాలి","కొత్త పాన్"],
   ["నేను నా పాన్ కార్డు డౌన్లోడ్ చేసుకోవాలనుకుంటున్నాను","ఈ పాన్ డౌన్‌లోడ్"],
   ["Naakupan kadu ledo, maadutisari aplei chiayali.","కొత్త పాన్"],
   ["Nenu nápám kaadu dumluo chais kovalanu kuntu nánu.","ఈ పాన్ డౌన్‌లోడ్"],
   ["Naadagera aadar kaadu lehdu naku aadar kaadu download kaavaali?","ఆధార్ డౌన్‌లోడ్"],
   ["Naku paan kaadu lehdu. Madhati sahaaya plai cei ali.","కొత్త పాన్"],
   ["download my new PAN card","ఈ పాన్ డౌన్‌లోడ్"],["download ePAN","ఈ పాన్ డౌన్‌లోడ్"],
   ["Adar down low.","ఆధార్ డౌన్‌లోడ్"],["Adha Download","ఆధార్ డౌన్‌లోడ్"],
   ["Pankard Kuthudhi Kavali.","కొత్త పాన్"],["PAN DOWNLUD","ఈ పాన్ డౌన్‌లోడ్"],
   ["Adar down loop","ఆధార్ డౌన్‌లోడ్"],["నా ఆధార్ కార్డు డౌన్లోడ్ చేయాలి","ఆధార్ డౌన్‌లోడ్"],
   ["I want to download my Aadhar card","ఆధార్ డౌన్‌లోడ్"],["ADR card download","ఆధార్ డౌన్‌లోడ్"],
   ["PAN DOWN LUD","ఈ పాన్ డౌన్‌లోడ్"],["నా పాన్ కార్డు డౌన్‌లోడ్","ఈ పాన్ డౌన్‌లోడ్"],
   ["నాకు కొత్త పాన్ కార్డు కావాలి","కొత్త పాన్"],["PAN-CARD-KOT-DEE-KABALI","కొత్త పాన్"]
 ]){
   await say(phrase);phase("state");assert.ok($("prompt").textContent.includes(serviceLabel(service)),phrase)
   assert.equal($("action").hidden,false)
   await say("అవును");phase("state")
   await say("కొనసాగించండి");phase("state")
   assert.equal(calls.some(([k])=>k==="open"),false)
   tap("reset");langs[0].click();tap("skip")
 }
 await say("Adar");phase("problem");await say("డౌన్ లోడ్");phase("state")
 tap("reset");langs[0].click();tap("skip")
 await say("ADR");phase("problem")
 await say("Naku kutapan kaad kaovali.");phase("state")
 await say("తెలంగాణ")
 assert.ok(calls.some(([k,id,state])=>k==="open"&&id==="new"&&state==="Telangana"))
 w.receive("network","off");assert.equal($("connection").hidden,false)
 w.receive("network","on");assert.equal($("connection").hidden,true)
 tap("reset");phase("exit")
 w.receive("error","");phase("exit")
 tap("action");w.receive("loading","old.example");assert.equal($("picker").hidden,false)
 assert.notEqual(w.document.body.dataset.phase,"loading")
 assert.equal(calls.filter(([k])=>k==="open").length,1)
 console.log("Passed 8 language starts, Telugu practice, correction, validation, review, routing and reconnection")
}
run().catch(e=>{console.error(e.message,e.stack.slice(-400));process.exitCode=1}).finally(()=>w.close())
