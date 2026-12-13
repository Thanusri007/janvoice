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
  Object.defineProperty(w.document.body,"innerText",{get(){return this.textContent}})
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
const alternate=form('<div>Download Aadhaar</div>',"https://myaadhaarbeta.uidai.gov.in/","download")
assert.equal(alternate().stage,"uidaiHome")
assert.equal(form('<div>Download Aadhaar</div>',"https://example.org/","download")().stage,"manual")
assert.equal(form('<h1>Download Aadhaar</h1>',"https://myaadhaarbeta.uidai.gov.in/genericDownloadAadhaar/en","download")().stage,"uidaiDownload")
assert.equal(form('<h1>TRANSPORT DEPARTMENT, GOVERNMENT OF TELANGANA</h1>',"https://sarathi.parivahan.gov.in/sarathiservice/stateSelectBean.do","driving")().stage,"drivingHome")
count+=9
const dhanbad=form('<title>Online Complaint Registration - Dhanbad Municipal Corporation</title><h1>Dhanbad Municipal Corporation</h1><form><input name="applicant_name"><input name="mobile"><select name="category"></select><textarea name="description"></textarea><button type="submit">Submit Complaint</button></form>',"https://dmcdhanbad.com/online-complaint-eng","civic-dhanbad")
assert.equal(dhanbad().stage,"civicForm")
assert.equal(dhanbad().noLogin,true)
const chennai=form('<title>Register Complaint</title><h2>Registration of Complaint</h2><form><input name="complainantMobileTelephone"><input name="txtSMSOtp"><button>Click to Get OTP</button></form>',"https://erp.chennaicorporation.gov.in/pgr/citizen/BeforeReg.do","civic-chennai")
assert.equal(chennai().stage,"civicAuth")
const ghmc=form('<title>Welcome to IGS</title><h1>Lodge Grievance</h1><form><input name="mobile"><input name="otp"></form>',"https://igs.ghmc.gov.in/operator/send_otp_mobile","civic-ghmc")
assert.equal(ghmc().stage,"civicAuth")
const ap=form('<title>PGRS Public Grievance Redressal System</title><p>Register Grievance</p><form hidden><input name="username"><input type="password"></form>',"https://pgrs.ap.gov.in/","civic-ap")
assert.equal(ap().stage,"civicEntry")
assert.equal(ap().guest,true)
const apGuestForm=form('<title>Register Grievance</title><h1>Register Grievance</h1><form><input name="name"><input name="mobile"><textarea name="grievance"></textarea><input name="captcha"></form>',"https://pgrs.ap.gov.in/Grievance/Register","civic-ap")
assert.equal(apGuestForm().stage,"civicForm")
const receipt=form('<title>Grievance Status</title><h1>Complaint successfully registered</h1><p>Complaint Reference Number: CIV-2026-4831</p>',"https://dmcdhanbad.com/online-complaint-eng","civic-dhanbad")
assert.equal(receipt().stage,"civicReceipt")
assert.equal(receipt().reference,"CIV-2026-4831")
count+=6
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
