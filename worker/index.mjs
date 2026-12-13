import { createRemoteJWKSet, importPKCS8, jwtVerify, SignJWT } from "jose";

const keys = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));
const recipient = "comm@bbmp.gov.in";
const languages = new Set(["kn","te","en","hi","mr","ta","gu","ml"]);
const categories = new Set(["streetlight","roads","flooding_drainage","electricity","sanitation","water_supply","general_civic"]);
let serviceToken, expires = 0;

async function databaseToken(env) {
  if (serviceToken && Date.now() < expires) return serviceToken;
  const account = JSON.parse(env.FIRESTORE_ACCOUNT);
  const jwt = await new SignJWT({scope:"https://www.googleapis.com/auth/datastore"})
    .setProtectedHeader({alg:"RS256"}).setIssuer(account.client_email)
    .setAudience("https://oauth2.googleapis.com/token").setIssuedAt().setExpirationTime("5m")
    .sign(await importPKCS8(account.private_key,"RS256"));
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method:"POST", body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion:jwt})
  });
  if (!response.ok) throw Error("Database credentials unavailable");
  const token = await response.json();
  serviceToken = token.access_token;
  expires = Date.now() + (token.expires_in - 120) * 1000;
  return serviceToken;
}

const json = (value,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"no-store"}});
const pack = obj=>Object.fromEntries(Object.entries(obj).map(([k,v])=>[k,{stringValue:String(v)}]));
const unpack = doc=>Object.fromEntries(Object.entries(doc.fields).map(([k,v])=>[k,v.stringValue]));
function encode64(bytes){
  let binary="";
  for(let i=0;i<bytes.length;i+=8192) binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(binary);
}
const base64url = bytes=>encode64(bytes).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");

export default {
  async fetch(req,env) {
    try {
      const url = new URL(req.url);
      if (url.pathname === "/health" && req.method === "GET") return json({service:"janvoice-complaints"});
      if (url.pathname !== "/api/v1/complaints" || !["GET","POST"].includes(req.method)) return json({error:"route"},404);
      let identity;
      try {
        const result = await jwtVerify((req.headers.get("Authorization")||"").replace(/^Bearer /,""),keys,{
          algorithms:["RS256"],audience:env.FIREBASE_PROJECT,issuer:"https://securetoken.google.com/"+env.FIREBASE_PROJECT
        });
        identity = result.payload;
        if (!identity.sub || !identity.email_verified || !identity.email || identity.firebase?.sign_in_provider !== "google.com") throw Error();
      } catch { return json({error:"sign_in"},401); }
      const coll = "https://firestore.googleapis.com/v1/projects/"+env.FIREBASE_PROJECT+
        "/databases/(default)/documents/citizens/"+encodeURIComponent(identity.sub)+"/complaints";
      const headers = {Authorization:"Bearer "+await databaseToken(env),"Content-Type":"application/json"};
      if (req.method === "GET") {
        const query = new URLSearchParams({orderBy:"created_at desc",pageSize:"50"});
        if (url.searchParams.has("page")) query.set("pageToken",url.searchParams.get("page"));
        const result = await fetch(coll+"?"+query,{headers});
        if (!result.ok) throw Error("Lookup failed");
        const data = await result.json();
        return json({items:(data.documents||[]).map(unpack),next:data.nextPageToken||""});
      }
      let b;
      try { b=await req.json(); } catch {return json({error:"invalid"},400);}
      if (!b || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(b.request_id) ||
          typeof b.transcript!=="string" || !b.transcript.trim() || b.transcript.length>4000 ||
          !languages.has(b.language) || !categories.has(b.category)) return json({error:"invalid"},400);
      const photos=b.photos ?? [];
      if (!Array.isArray(photos) || photos.length > 3 || photos.some(photo =>
          typeof photo !== "string" || photo.length > 320000 || photo.length % 4 ||
          !photo.startsWith("/9j/") || !/^[A-Za-z0-9+/]+={0,2}$/.test(photo))) return json({error:"invalid_photos"},400);
      const gmail=req.headers.get("X-Gmail-Authorization");
      if (!gmail?.startsWith("Bearer ")) return json({error:"gmail_permission"},403);
      const gmailIdentity=await fetch("https://openidconnect.googleapis.com/v1/userinfo",{
        headers:{Authorization:gmail}
      });
      if(!gmailIdentity.ok)return json({error:"gmail_permission"},403);
      const sender=await gmailIdentity.json();
      if(sender.email_verified!==true || sender.email?.toLowerCase()!==identity.email.toLowerCase())
        return json({error:"gmail_account"},403);
      const ticket="JV-"+new Date().toISOString().slice(2,10).replaceAll("-","")+"-"+
        b.request_id.replaceAll("-","").slice(0,16).toUpperCase();
      const record={ticket_id:ticket,transcript:b.transcript.trim(),language:b.language,category:b.category,
        place:typeof b.place==="string"?b.place.slice(0,300):"",photo_count:photos.length,
        recipient,authority:"BBMP Head Office, Bengaluru",created_at:new Date().toISOString(),status:"pending",official_reference:""};
      const created=await fetch(coll+"?documentId="+ticket,{method:"POST",headers,body:JSON.stringify({fields:pack(record)})});
      if (created.status===409) {
        const existing=await fetch(coll+"/"+ticket,{headers});
        if(!existing.ok)throw Error("Lookup failed");
        return json(unpack(await existing.json()));
      }
      if (!created.ok) throw Error("Save failed");
      const boundary="janvoice-"+ticket;
      const message=["Dear Bengaluru civic team,","",record.transcript,"",
        ...(record.place ? ["Reported place: "+record.place] : []),
        "JanVoice reference: "+ticket,"Recorded: "+record.created_at,
        "Please acknowledge this report and reply with the official reference."].join("\r\n");
      const wrap=value=>value.match(/.{1,76}/g).join("\r\n");
      const raw=["To: "+recipient,"Subject: Bengaluru civic complaint | "+record.category+" | "+ticket,
        "MIME-Version: 1.0",'Content-Type: multipart/mixed; boundary="'+boundary+'"',"","--"+boundary,
        'Content-Type: text/plain; charset=UTF-8',"Content-Transfer-Encoding: base64","",
        wrap(encode64(new TextEncoder().encode(message)))];
      photos.forEach((photo,index)=>raw.push("--"+boundary,"Content-Type: image/jpeg",
        'Content-Disposition: attachment; filename="photo-'+(index+1)+'.jpg"',
        "Content-Transfer-Encoding: base64","",wrap(photo)));
      raw.push("--"+boundary+"--","");
      try {
        const result=await fetch("https://gmail.googleapis.com/gmail/v1/users/"+encodeURIComponent(identity.email)+"/messages/send",{
          method:"POST",headers:{Authorization:gmail,"Content-Type":"application/json"},
          body:JSON.stringify({raw:base64url(new TextEncoder().encode(raw.join("\r\n")))})
        });
        record.status=result.ok && (await result.json()).id?"sent":result.status>=500?"unknown":"failed";
      } catch {record.status="unknown";}
      record.updated_at=new Date().toISOString();
      const saved=await fetch(coll+"/"+ticket+"?currentDocument.exists=true",{
        method:"PATCH",headers,body:JSON.stringify({fields:pack(record)})
      });
      if(!saved.ok)throw Error("Status update failed");
      return json(record,201);
    } catch {return json({error:"temporarily_unavailable"},503);}
  }
};
