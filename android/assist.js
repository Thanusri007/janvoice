(function(action,id,state,url,field,value){
  "use strict"
  if(location.href!==url || location.protocol!=="https:")return {stage:"manual"}
  if (/the url you requested has been blocked|web page blocked/i.test(document.title) ||
      /^web page blocked!?$/i.test(document.querySelector("h1")?.textContent?.trim() || ""))
    return {stage:"accessBlocked"}
  if(id==="new" && !document.body?.innerText?.trim() && !document.querySelector("input,select,button"))return {stage:"empty"}
  const rule=(/*RULES*/)[id]
  if(!rule)return {stage:"manual"}
  const origin=new URL(location.href).origin
  const uidaiRedirect=origin==="https://myaadhaarbeta.uidai.gov.in"&&["download","pvc","update"].includes(id)
  if(!uidaiRedirect&&!rule.paths.some(path=>new URL(path).origin===origin))return {stage:"manual"}
  if(!window.__janVoiceWatch){
    const watch={dirty:true,last:0}
    const flag=()=>{watch.dirty=true}
    new MutationObserver(flag).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:["class","disabled","hidden","readonly","style"]})
    for(const type of ["input","change","click","hashchange","popstate"])window.addEventListener(type,flag,true)
    window.__janVoiceWatch=watch
  }
  const watch=window.__janVoiceWatch
  if(action==="watch"&&!watch.dirty&&performance.now()-watch.last<8000)return null
  watch.dirty=false;watch.last=performance.now()
  const visible=e=>e && e.getClientRects().length>0 && getComputedStyle(e).visibility==="visible" && !e.disabled && !e.closest("[hidden],[inert]")
  const all=selector=>Array.from(document.querySelectorAll(selector)).filter(visible)
  const one=selector=>{const nodes=all(selector);return nodes.length===1?nodes[0]:null}
  const labels=e=>Array.from(e.labels||[]).map(l=>l.textContent.trim())
  const marker=e=>[e.id,e.name,e.autocomplete,e.placeholder,e.getAttribute("aria-label"),...labels(e)].join(" ")
  const controls=all("input,select,textarea")
  const has=re=>controls.some(e=>re.test(marker(e)))
  const guide=stage=>({stage})
  if(id==="download"&&location.pathname==="/"){
    const message=document.body?.innerText||""
    if(/(?:failed to load|unexpected error.{0,30})\s*download aadhaar service/i.test(message))return guide("uidaiError")
    const link=Array.from(document.querySelectorAll("div,a,button")).find(e=>e.childElementCount===0&&e.textContent.trim()==="Download Aadhaar"&&visible(e))
    if(link){
      if(action==="setup"){link.click();return guide("refresh")}
      if(action==="inspect")link.scrollIntoView({block:"center"})
      return guide("uidaiHome")
    }
  }
  for(const node of document.querySelectorAll('div[style*="display: contents"]')){
    const banner=node.shadowRoot
    if(!banner)continue
    const choices=Array.from(banner.querySelectorAll("button")).filter(visible)
    const has=label=>choices.some(b=>b.textContent.trim().toLowerCase()===label)
    if(has("reject all")||has("allow selection")){
      const allow=choices.filter(b=>b.textContent.trim().toLowerCase()==="allow all")
      if(origin==="https://onlineservices.proteantech.in"&&has("reject all")&&has("allow selection")&&allow.length===1&&!watch.cookies){
        watch.cookies=true
        allow[0].click()
        return guide("refresh")
      }
      return guide("cookies")
    }
  }
  const clear=()=>{
    for(const node of document.querySelectorAll("[data-jv-outline]")){
      node.style.outline=node.dataset.jvOutline
      delete node.dataset.jvOutline
      delete node.dataset.jvField
    }
  }
  const required=e=>e.required||e.getAttribute("aria-required")==="true"
  const show=(e,stage,key)=>{
    if(action==="watch")return {stage,key,required:required(e)}
    clear()
    e.dataset.jvField=key
    e.scrollIntoView({block:"center",inline:"nearest"})
    if(!e.hasAttribute("data-jv-outline")){
      e.setAttribute("data-jv-outline",e.style.outline)
      e.style.outline="5px solid #3577ff"
    }
    return {stage,key,required:required(e)}
  }
  const civic=id.startsWith("civic-")
  if(civic){
    const bodyText=document.body?.innerText||""
    const title=document.title||""
    const headingText=all("h1,h2,h3,legend").map(e=>e.textContent||"").join(" ")
    const success=/(?:complaint|grievance).{0,70}(?:successfully|has been|is)\s*(?:registered|submitted|filed|received)|(?:successfully|has been)\s*(?:registered|submitted|filed|received).{0,70}(?:complaint|grievance)/i.test(bodyText)
    const ref=bodyText.match(/(?:complaint|grievance|ticket|token|registration)\s*(?:reference\s*)?(?:number|no\.?|id|#)\s*[:#\-]?\s*([A-Z0-9][A-Z0-9/\-]{3,31})/i)
    if(success&&ref)return {stage:"civicReceipt",reference:ref[1]}
    const complaintHeading=/(?:complaint|grievance).{0,35}(?:register|registration|lodge|file|form)|(?:register|registration|lodge|file).{0,35}(?:complaint|grievance)/i.test(title+" "+headingText+" "+bodyText.slice(0,1200))
    const authRequired=has(/otp|one.?time|verification.?code|mobile.?verification/i)||/\bOTP\b|one.?time password|verification code/i.test(bodyText)||all("input[type=password]").length>0||/(?:sign.?in|log.?in)\s+(?:to|before|for)/i.test(title+" "+headingText)
    const complaintLink=all("a,button,input[type=button]").some(e=>/complaint|grievance/i.test((e.textContent||e.value||"").trim()))
    const hasForm=all("form").some(form=>form.querySelectorAll("input:not([type=hidden]),select,textarea").length>=2)
    if(id==="civic-ap"&&location.hostname==="pgrs.ap.gov.in"&&!hasForm&&/register grievance/i.test(bodyText))return {stage:"civicEntry",guest:true}
    const phoneFields=controls.filter(e=>["tel","text","number"].includes(e.type)&&
      /mobile|phone|telephone|contact number/i.test(marker(e))&&
      !/otp|one.time|password|passcode|captcha|security|pin|account|login|username/i.test(marker(e))&&
      !e.readOnly)
    const fillCivicMobile=(inputs,number)=>{
      if(inputs.length!==1||!/^[6-9]\d{9}$/.test(number||""))return guide("manual")
      const e=inputs[0]
      if(e.value.trim()||e.disabled||e.readOnly||e.closest("[hidden],[inert]"))return guide("manual")
      if(e.form&&new URL(e.form.action||location.href,location.href).origin!==origin)return guide("manual")
      const proto=e.tagName==="TEXTAREA"?HTMLTextAreaElement.prototype:HTMLInputElement.prototype
      Object.getOwnPropertyDescriptor(proto,"value").set.call(e,number)
      for(const type of ["input","change","blur"])e.dispatchEvent(new Event(type,{bubbles:true}))
      if(e.value!==number||!e.validity.valid){Object.getOwnPropertyDescriptor(proto,"value").set.call(e,"");return guide("manual")}
      e.dataset.jvFilled="1";e.scrollIntoView({block:"center"});return {stage:"filled",key:"mobile"}
    }
    const directForm=hasForm&&complaintHeading
    if(directForm&&authRequired){
      if(action==="fill"&&field==="mobile")return fillCivicMobile(phoneFields,value)
      return {stage:"civicAuth",mobile:phoneFields.length===1}
    }
    if(directForm)return {stage:"civicForm",noLogin:id==="civic-dhanbad"}
    if(authRequired&&complaintHeading){
      if(action==="fill"&&field==="mobile")return fillCivicMobile(phoneFields,value)
      return {stage:"civicAuth",mobile:phoneFields.length===1}
    }
    if(complaintLink)return {stage:"civicEntry",guest:id==="civic-chhattisgarh"}
    if(id==="civic-chhattisgarh"&&/guest\s*user|register\s*(?:a\s*)?complaint/i.test(bodyText))return {stage:"civicEntry",guest:true}
  }
  if(has(/otp|one.time|verification.?code|auth.?code/i))return guide("otp")
  if(has(/cvv|cc-|card.?number|upi.?pin|netbanking/i) || /\/payment/i.test(location.pathname))return guide("payment")
  if(id==="download" && /^\/genericDownloadAadhaar\/en\/?$/i.test(location.pathname) &&
      /download aadhaar/i.test(document.body.innerText))return guide("uidaiDownload")
  const captcha=has(/captcha|security.?code/i)||all('iframe[src*="captcha" i],img[src*="captcha" i],.g-recaptcha').length
  const login=all("input[type=password]").length
  if(all("input[type=file]").length)return guide("upload")
  if(has(/token.?number|token.?no|resume.?token/i))return guide("token")
  if(has(/ao.?code|ao.?type|assessing.?officer/i))return guide("officer")
  if(all('[aria-invalid=true],.invalid-feedback,.field-validation-error,[role=alert]').some(e=>e.getAttribute("aria-invalid")==="true"||/invalid|required|incorrect|mandatory|failed|error/i.test(e.textContent)))return guide("validation")
  if(!civic&&all("h1,h2,h3,legend").some(e=>/acknowledg(e)?ment receipt|application submitted successfully/i.test(e.textContent)))return guide("receipt")
  if(all("h1,h2,h3,legend").some(e=>/review your application|preview application/i.test(e.textContent)))return guide("preview")
  if(id==="driving" && location.pathname==="/sarathiservice/stateSelectBean.do" &&
      /transport department/i.test(document.body.innerText) && document.body.innerText.toLowerCase().includes(state.toLowerCase()))return guide("drivingHome")
  const buttons=all("button,input[type=submit],input[type=button]").map(e=>(e.textContent||e.value||"").trim())
  const auth=/login|sign.?in|authenticate/i.test(location.pathname) || buttons.some(t=>/^(?:get|request|send|generate|resend)\s*(?:an\s*)?otp/i.test(t)) ||
    (buttons.some(t=>/^(?:log|sign)\s*in$/i.test(t)) && !has(/first.?name|last.?name|full.?name/i))
  const mobile=has(/mobile|phone|username|tel-national/i)
  const mobileLogin=mobile && (auth||login)
  const fallback=()=>guide(mobileLogin?"mobileLogin":login||auth?"login":captcha?"captcha":
    all("input[type=checkbox]").length?"consent":all("select").length?"choice":"manual")
  const known=rule.paths.some(path=>path.split("?")[0].replace(/\/$/,"")===(location.origin+location.pathname).replace(/\/$/,""))
  if(mobileLogin || login || auth && !known)return fallback()
  const change=(e,v)=>{
    const proto=e.tagName==="SELECT"?HTMLSelectElement.prototype:HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(proto,"value").set.call(e,v)
    for(const type of ["input","change","blur"])e.dispatchEvent(new Event(type,{bubbles:true}))
  }
  if(id==="driving"&&known&&action==="inspect"){
    const menu=one('select#stfNameId[name=stName]')
    const match=menu&&Array.from(menu.options).find(o=>o.text.trim().toLowerCase()===state.toLowerCase())
    if(match && menu.value!==match.value&&!menu.dataset.jvApplied){
      menu.dataset.jvApplied="1";change(menu,match.value);return guide("refresh")
    }
  }
  if(id==="new"&&known){
    const menu=document.querySelector('form#registerForm select#type[name=requestType]')
    const category=document.querySelector('form#registerForm select#cat_applicant1[name=category]')
    const form=/^New PAN\s*-\s*Form No\.\s*93\s*\(Indian Citizen\)$/i
    if(!menu)return fallback()
    if(!form.test(menu.selectedOptions[0]?.text.trim()||"") || (category && category.value!=="P")){
      if(action!=="setup")return guide("setup")
      const option=Array.from(menu.options).find(o=>form.test(o.text.trim()))
      if(!option)return guide("manual")
      menu.selectedIndex=option.index
      menu.dispatchEvent(new Event("change",{bubbles:true}))
      const group=document.querySelector("form#registerForm select#cat_applicant1")
      if(group && Array.from(group.options).some(o=>o.value==="P"&&/^individual$/i.test(o.text.trim())))change(group,"P")
      return guide("refresh")
    }
  }
  // Only unambiguous ordinary fields on the service's own HTTPS origin.
  // Never use nearby paragraph text or model output as a selector.
  const patterns={
    full:/^(?:applicant(?:'s)? name|name of (?:the )?applicant|full name(?: of applicant)?|name|name as per aadhaar)$/,
    first:/^(?:first name|given name)$/,middle:/^middle name$/,last:/^(?:last name|surname|family name)$/,
    area:/^(?:locality|area)$/,postcode:/^(?:postal code|postal pin code|pin code|pincode|zip code)$/,
    email:/^(?:email|e-mail|email address|email id)$/,address:/^(?:house number|house no|building name)$/,
    dob:/^(?:dob|date of birth)$/,mobile:/^(?:mobile number|phone number|mobile no)$/
  }
  const targets=new Map()
  for(const [key,selector] of Object.entries(known?rule.fields:{})){
    const e=one(selector)
    if(e)targets.set(e,key)
  }
  if(!auth && !login){
    const extra=new Map()
    for(const e of controls){
      if(targets.has(e)||e.tagName!=="INPUT"||!["text","tel","email","date"].includes(e.type)||e.readOnly)continue
      if(e.form && new URL(e.form.action||location.href,location.href).origin!==location.origin)continue
      if(/otp|pass(?:word|code)|search|captcha|security|credit|debit|login|user.?name|guardian|spouse|father|mother|nominee|emergency|transaction|payment|bank|account|pin\b(?!\s*code)|confirm|token|secret|verify|registered|beneficiary/i.test(marker(e)))continue
      const cues=[...labels(e),e.getAttribute("aria-label"),e.placeholder].filter(Boolean)
        .map(t=>t.toLowerCase().trim().replace(/^enter (?:your )?/,"").replace(/[\s*:.]+$/,""))
      const keys=Object.keys(patterns).filter(k=>cues.some(t=>patterns[k].test(t)))
      if(e.type==="date"&&keys[0]!=="dob")continue
      if(keys.length===1)extra.set(keys[0],extra.has(keys[0])?null:e)
    }
    for(const [key,e] of extra)if(e&&![...targets.values()].includes(key))targets.set(e,key)
  }
  let filled=0
  for(const e of controls){
    const key=targets.get(e)
    if(!key)continue
    if(!e||e.readOnly||!["text","email","tel","number","select-one","date"].includes(e.type))continue
    if(e.form&&new URL(e.form.action||location.href,location.href).origin!==origin)continue
    if(/password|captcha|otp|pin(?!code)|cc-|secret/i.test(marker(e)) && key!=="postcode")continue
    if(e.dataset.jvFilled)filled++
    if(e.dataset.jvSkip || (e.value.trim() && !(e.tagName==="SELECT"&&/^(-|0$|select|day|month|year)/i.test(e.selectedOptions[0]?.text.trim()))))continue
    if(field!==key || e.dataset.jvField!==key || !["skip","fill"].includes(action))return show(e,"field",key)
    if(action==="skip"&&required(e))return show(e,"invalid",key)
    if(action==="skip")e.dataset.jvSkip="1"
    else {
      if(!value || value.length>80 || (e.maxLength>0&&value.length>e.maxLength))return show(e,"invalid",key)
      if(e.tagName==="SELECT"){
        const option=Array.from(e.options).find(o=>Number(o.value)===Number(value)&&!o.disabled)
        if(!option)return show(e,"invalid",key)
        value=option.value
      }
      if(key==="dob"&&e.type==="date"){
        if(!/^\d\d\/\d\d\/\d{4}$/.test(value))return show(e,"invalid",key)
        value=value.split("/").reverse().join("-")
      }
      change(e,value)
      if(e.value.toLowerCase()!==value.toLowerCase()||!e.validity.valid){
        if(e.value.toLowerCase()===value.toLowerCase())change(e,"")
        return show(e,"invalid",key)
      }
      e.dataset.jvFilled="1"
      e.style.outline="5px solid #12783f"
      e.scrollIntoView({block:"center",inline:"nearest"})
      return {stage:"filled",key}
    }
    e.style.outline=e.getAttribute("data-jv-outline")||""
    e.removeAttribute("data-jv-outline")
    delete e.dataset.jvField
    return guide("refresh")
  }
  clear()
  if(!known||login||captcha||all("input[type=checkbox],input[type=radio]").length)return fallback()
  const next=all("button[type=button],input[type=button]").filter(e=>/^next$/i.test((e.textContent||e.value).trim()))
  if(filled && next.length===1 && !next[0].dataset.jvUsed && !/pay|accept|consent|submit|order|confirm/i.test(marker(next[0]))){
    if(action==="next"){next[0].dataset.jvUsed="1";next[0].click();return guide("refresh")}
    return guide("next")
  }
  return fallback()
})
