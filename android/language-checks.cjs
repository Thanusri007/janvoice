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
      assert.equal(w.document.querySelector("#action").textContent,"Telangana")
      assert.equal(w.document.querySelector("#skip").textContent,"Andhra Pradesh")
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

  // Regression cases captured from separate Telugu audio clips through Whisper.
  for(const utterance of ["Naku kutta paan cardu applai chayali.","Naaku, kothapam cardu appli chiya li.","Naakuku kattapang cardu, appliceya ali."]){
    const {w,calls}=await create("te")
    try{
      w.document.getElementById("skip").click()
      w.receive("result",utterance);await sleep(25)
      assert.equal(w.document.body.dataset.phase,"state",utterance)
      w.receive("result","TELAN GANN");await sleep(25)
      assert.ok(calls.some(([name,id,state])=>name==="open"&&id==="new"&&state==="Telangana"),utterance)
    }finally{w.close()}
  }
  for(const [choice,expectedState] of [["Telangana","Telangana"],["Andhra Pradesh","Andhra Pradesh"],["Telangāna","Telangana"],["तेलंगाना","Telangana"],["తెలంగాన","Telangana"],["Telengana","Telangana"]]){
    const {w,calls}=await create("te")
    w.receive("result","కొత్త పాన్");await sleep(20)
    w.receive("result",choice);await sleep(20)
    assert.ok(calls.some(([name,id,state])=>name==="open"&&id==="new"&&state===expectedState),`Telugu voice choice ${choice}`)
    w.close()
  }

  {
    const {w,calls}=await create("te")
    w.receive("result","కొత్త పాన్");await sleep(20)
    const choices=async (...values)=>{w.receive("stateOptions",JSON.stringify(values));await sleep(25)}
    await choices("unclear","Telangana","Andhra Pradesh")
    assert.equal(w.document.body.dataset.phase,"state")
    await choices("continue","Telangana")
    assert.ok(!calls.some(([name])=>name==="open"))
    await choices("తెలంగా","తెలంగాణ","Telengana")
    assert.ok(calls.some(([name,id,state])=>name==="open"&&state==="Telangana"))
    w.receive("error","WebView -2")
    assert.match(w.document.getElementById("heard").textContent,/WebView -2/)
    w.document.querySelector("#complaintsList button").click()
    assert.equal(calls.at(-1)[0],"internetSettings")
    w.close()
  }

  const {w,calls}=await create("te")
  w.receive("account",JSON.stringify(["Test citizen",[]]))
  const button=id=>w.document.getElementById(id)
  button("action").click()
  const actions=button("complaintsList").querySelectorAll("button")
  actions[0].click()
  const [,source,draft]=calls.at(-1)
  assert.equal(source,"camera")
  actions[1].click()
  assert.equal(calls.at(-1)[1],"gallery")
  w.receive("complaintPhoto",JSON.stringify([draft,"/9j/2Q=="]))
  assert.equal(button("complaintsList").querySelectorAll("img").length,1)
  w.receive("result","మా వీధిలో చెత్త తీయలేదు")
  await sleep(25)
  const body=JSON.parse(calls.find(([name])=>name==="registrySend")[1])
  assert.equal(body.photos.length,1)
  assert.equal(body.latitude,undefined)
  w.receive("registryReceipt",JSON.stringify({...body,ticket_id:"JV-123",authority:"BBMP Head Office",recipient:"comm@bbmp.gov.in",created_at:new Date().toISOString(),status:"sent",photo_count:"1"}))
  assert.match(button("complaintsList").textContent,/JV-123/)
  assert.match(button("complaintsList").textContent,/comm@bbmp.gov.in/)
  assert.match(button("complaintsList").textContent,/BBMP/)
  w.close()

}
run().catch(error=>{console.error(error);process.exitCode=1})
