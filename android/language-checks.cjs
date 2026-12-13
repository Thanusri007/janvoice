// Exercise language-driven service state selection using the packaged WebView code.
// The Android bridge is mocked; no external portal is opened.
const {JSDOM}=require("../frontend/node_modules/jsdom")
const fs=require("node:fs"),assert=require("node:assert/strict")
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const mobile=fs.readFileSync(__dirname+"/build/assets/mobile.js","utf8")
const html=fs.readFileSync(__dirname+"/build/assets/index.html","utf8")
const cases=[
  ["en","new PAN card","Maharashtra","Maharashtra"],
  ["te","కొత్త పాన్","Telangana","తెలంగాణ"],
  ["hi","नया पैन","Maharashtra","महाराष्ट्र"],
  ["mr","नवीन पॅन","Maharashtra","महाराष्ट्र"],
  ["ta","புதிய பான்","Tamil Nadu","தமிழ்நாடு"],
  ["kn","ಹೊಸ ಪ್ಯಾನ್","Karnataka","ಕರ್ನಾಟಕ"],
  ["ml","പുതിയ പാൻ","Kerala","കേരളം"],
  ["gu","નવું પાન","Gujarat","ગુજરાત"]
]
async function create(code){
  const w=new JSDOM(html,{runScripts:"outside-only",pretendToBeVisual:true,url:"file:///android_asset/index.html"}).window
  const calls=[]
  w.Jan={send:(...args)=>calls.push(args)}
  w.ResizeObserver=class{observe(){}}
  w.eval(mobile);w.receive("ready","voice");await sleep(1200)
  const language=[...w.document.querySelector("#languages").children].find(button=>button.lang===code)
  assert.ok(language,`missing language ${code}`);language.click()
  return {w,calls}
}
async function run(){
  for(const [code,request,expectedState,nativeState] of cases){
    const {w,calls}=await create(code)
    w.receive("result",request)
    await sleep(25)
    if(code==="te"){
      assert.equal(w.document.body.dataset.phase,"state","Telugu must ask the citizen to choose a state")
      assert.equal(w.document.querySelector("#action").textContent,"తెలంగాణ")
      assert.equal(w.document.querySelector("#skip").textContent,"ఆంధ్రప్రదేశ్")
      w.document.querySelector("#action").click()
    }else if(["kn","ta","ml","gu","mr"].includes(code)){
      assert.ok(calls.some(([name,id,state])=>name==="open"&&id==="new"&&state===expectedState),`${code} should auto-select ${expectedState}`)
    }else{
      assert.equal(w.document.body.dataset.phase,"state",`${code} should request a state because its language spans several states`)
      w.receive("result",request==="new PAN card"?"Maharashtra":"महाराष्ट्र")
    }
    assert.ok(calls.some(([name,id,state])=>name==="open"&&id==="new"&&state===expectedState),`${code} routes to ${expectedState}`)
    w.receive("loading","pan.example")
    assert.ok(calls.some(([name,locale,message])=>name==="say"&&locale===code&&message.includes(nativeState)),`${code} announces ${nativeState} as the portal opens`)
    assert.ok(w.document.querySelector("#caption").textContent.includes(nativeState),`${code} shows ${nativeState}`)
    w.receive("screen",JSON.stringify({stage:"manual"}))
    console.log(`${code}: routed to ${expectedState} and announced in ${code}`)
    w.close()
  }

  for(const [choice,expectedState] of [["Telangana","Telangana"],["Andhra Pradesh","Andhra Pradesh"]]){
    const {w,calls}=await create("te")
    w.receive("result","కొత్త పాన్");await sleep(20)
    w.receive("result",choice);await sleep(20)
    assert.ok(calls.some(([name,id,state])=>name==="open"&&id==="new"&&state===expectedState),`Telugu voice choice ${choice}`)
    w.close()
  }

  const complaint=await create("te")
  assert.equal(complaint.w.document.body.dataset.phase,"intent","language selection must ask complaint vs service first")
  complaint.w.document.querySelector("#action").click()
  assert.equal(complaint.w.document.body.dataset.phase,"civicIssue","complaint choice asks for the issue")
  complaint.w.receive("result","మా వీధిలో చెత్త సరిగా తీసుకుపోవడం లేదు")
  assert.equal(complaint.w.document.body.dataset.phase,"civicLocating","complaint needs location-based routing")
  assert.ok(complaint.calls.some(([name])=>name==="locate"),"GPS permission/location requested only for complaints")
  complaint.w.receive("location",JSON.stringify({state:"Telangana",city:"Hyderabad",district:"Hyderabad"}))
  assert.ok(complaint.calls.some(([name,id,state])=>name==="open"&&id==="civic-ghmc"&&state==="Telangana"),"Hyderabad complaint routes to GHMC")
  complaint.w.receive("loading","igs.ghmc.gov.in")
  complaint.w.receive("screen",JSON.stringify({stage:"civicEntry"}))
  assert.match(complaint.w.document.querySelector("#prompt").textContent,/official|portal|పోర్టల్/i)
  complaint.w.close()

  const apComplaint=await create("te")
  apComplaint.w.document.querySelector("#action").click()
  apComplaint.w.receive("result","మా వీధిలో నీరు నిలిచిపోయింది")
  apComplaint.w.receive("location",JSON.stringify({state:"Andhra Pradesh",city:"Nandyal",district:"Nandyal"}))
  assert.ok(apComplaint.calls.some(([name,id])=>name==="open"&&id==="civic-ap"),"Andhra complaints route to PGRS guest filing")
  apComplaint.w.receive("screen",JSON.stringify({stage:"civicEntry",guest:true}))
  assert.match(apComplaint.w.document.querySelector("#prompt").textContent,/ఖాతా లేకుండా|CAPTCHA/)
  apComplaint.w.close()

  const odisha=await create("hi")
  odisha.w.document.querySelector("#action").click()
  odisha.w.receive("result","मेरे घर के पास की सड़क पर बड़ा गड्ढा है")
  odisha.w.receive("location",JSON.stringify({state:"Odisha",city:"Bhubaneswar",district:"Khordha"}))
  assert.ok(odisha.calls.some(([name,id])=>name==="open"&&id==="civic-odisha"),"Odisha complaints route to Sahar Sathi")
  odisha.w.receive("screen",JSON.stringify({stage:"civicEntry"}))
  assert.match(odisha.w.document.querySelector("#action").textContent,/1929/)
  odisha.w.document.querySelector("#action").click()
  assert.ok(odisha.calls.some(([name,number])=>name==="dial"&&number==="1929"),"Odisha help opens user-controlled dialer")
  odisha.w.close()
}
run().catch(error=>{console.error(error);process.exitCode=1})
