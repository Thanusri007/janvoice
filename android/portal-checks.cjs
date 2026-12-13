// Run after packaging. Local HTML only, no portal requests.
const {JSDOM}=require("../frontend/node_modules/jsdom")
const assert=require("node:assert/strict")
const source=require("fs").readFileSync(__dirname+"/build/assets/assist.js","utf8")
let count=0
for(const complete of [true,false]){
 const url="https://onlineservices.proteantech.in/paam/endUserRegisterContact.html"
 const {window:w}=new JSDOM('<div style="display: contents"></div><button>Allow all</button><input type="checkbox">',{url,runScripts:"outside-only"})
 w.HTMLElement.prototype.getClientRects=()=>[{}]
 const root=w.document.querySelector("div").attachShadow({mode:"open"})
 root.innerHTML="<button>Reject All</button><button>Allow all</button>"+(complete?"<button>Allow Selection</button>":"")
 let accepted=0
 root.querySelectorAll("button")[1].onclick=()=>accepted++
 const run=w.eval(source)
 for(let n=0;n<2;n++)run("inspect","new","Telangana",url,"","")
 assert.equal(accepted,complete?1:0)
 assert.equal(w.document.querySelector("input").checked,false)
 count+=2
 w.close()
}
function form(html,url="https://onlineservices.proteantech.in/paam/details",service="new"){
  const {window:w}=new JSDOM(html,{url,runScripts:"outside-only"})
  w.HTMLElement.prototype.getClientRects=function(){return this.hidden?[]:[{}]}
  w.HTMLElement.prototype.scrollIntoView=function(){}
  const helper=w.eval(source)
  const invoke=(action="inspect",field="",v="")=>helper(action,service,"Telangana",url,field,v)
  invoke.value=()=>w.document.querySelector("input").value
  return invoke
}
for(const type of ["date","text"]){
 const dob=form('<input type="'+type+'" placeholder="Date of birth">')
 assert.equal(dob().key,"dob")
 assert.equal(dob("fill","dob","15/08/1998").stage,"filled")
 assert.equal(dob.value(),type==="date"?"1998-08-15":"15/08/1998")
 count+=3
}
const epan=form('<form id="ePanRequest"><input id="reqPanId" name="reqPan"><input id="reqAadhaarId" name="aadhaar"><input id="consentId" type="checkbox"></form>',"https://onlineservices.proteantech.in/paam/requestAndDownloadEPAN.html","epan")
assert.equal(epan().key,"pan")
assert.equal(epan("fill","pan","TESTX0000Z").stage,"filled")
assert.equal(epan().key,"aadhaar")
const uidai=form('<div>Download Aadhaar</div>',"https://myaadhaar.uidai.gov.in/","download")
assert.equal(uidai().stage,"uidaiHome")
assert.equal(uidai("setup").stage,"refresh")
count+=5
for(const [html,stage] of [
 ['<div role="alert">Invalid postal code</div>',"validation"],
 ['<input aria-invalid="true">',"validation"],
 ['<h2>Preview application</h2>',"preview"],
 ['<h1>Application submitted successfully</h1>',"receipt"],
 ['<input autocomplete="one-time-code">',"otp"],
 ['<input name="tokenNumber">',"token"],
 ['<input name="aoCode">',"officer"],
 ['<input type="file">',"upload"],
 ['<input name="captcha">',"captcha"],
 ['<input name="cvv">',"payment"],
 ['<input type=password>',"login"],
 ['<input placeholder="Mobile number"><button>Send OTP</button>',"mobileLogin"],
 ['<input type=checkbox>',"consent"],
 ['<select><option>one</option></select>',"choice"],
 ['<input readonly placeholder="Full name">',"manual"],
 ['<input disabled placeholder="Full name">',"manual"],
 ['<input hidden placeholder="Full name">',"manual"],
 ['<input placeholder="Full name"><input placeholder="Full name">',"manual"],
 ['<form action="https://example.org"><input placeholder="Full name"></form>',"manual"],
 ['<input placeholder="Full name" value="EXISTING">',"manual"],
 ['<button type="submit">Next</button>',"manual"],
 ['<input placeholder="Email ID">',"field"]
]){
 assert.equal(form(html)().stage,stage,html);count++
}
for(const attr of ["","required",'aria-required="true"']){
 const middle=form('<input placeholder="Middle name" '+attr+'><input placeholder="Last name">')
 assert.equal(middle().key,"middle")
 assert.equal(middle("skip","middle").stage,attr?"invalid":"refresh")
 assert.equal(middle().key,attr?"middle":"last")
 count+=3
}
const f=form('<input placeholder="First name" required maxlength="10"><input placeholder="Last name">')
assert.equal(f().key,"first")
assert.equal(f("skip","first").stage,"invalid")
assert.equal(f("fill","first","A".repeat(20)).stage,"invalid")
assert.equal(f("fill","last","KUMAR").key,"first")
assert.equal(f("fill","first","RAVI").stage,"filled")
assert.equal(f().key,"last")
assert.equal(form('<input placeholder="Full name">',"https://example.com/")().stage,"manual")
console.log(count+7,"portal checks passed")
