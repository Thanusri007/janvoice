import {languageSupport,normalizeDigits} from "./languageSupport"
import {months, type Field} from "../frontend/app/flow/panSpeech"

const lengths:Partial<Record<Field,number>>={dob:8,mobile:10,postcode:6,aadhaar:12,year:4}
export const digitCount=(key:Field)=>lengths[key]||0
export const numeric=(key:Field)=>!!digitCount(key)||key==="day"||key==="month"
const numbers=new Map<string,string>()
const series=[
  ...Object.values(languageSupport).map(l=>l.digits),
  "సున్నా ఒకటి రెండు మూడు నాలుగు ఐదు ఆరు ఏడు ఎనిమిది తొమ్మిది",
  "జీరో వన్ టూ త్రీ ఫోర్ ఫైవ్ సిక్స్ సెవెన్ ఎయిట్ నైన్",
  "zero one two three four five six seven eight nine",
  "sunna okati rendu moodu naalugu aidu aaru edu enimidi tommidi",
  "sunnā okkaṭi reṇḍu mūḍu nālugu aidu āru ēḍu enimidi tommidi",
  "suna okati rendu mudu nalugu ayidu aru yedu enimidhi tomidi"
]
const fold=(s:string)=>s.toLowerCase().normalize("NFC").replace(/[\u200c\u200d]/g,"")
  .replace(/\p{Script=Latin}+/gu,w=>w.normalize("NFD").replace(/\p{M}/gu,""))
  .replace(/[౦-౯०-९૦-૯೦-೯൦-൯௦-௯]/g,c=>String((c.charCodeAt(0)%16)-6))
for(const row of series)row.split(" ").forEach((v,i)=>numbers.set(fold(v),String(i)))
for(const [v,n] of Object.entries({సున్న:0,సునా:0,జీరో:0,ఒక:1,ఒక్కటి:1,మూడు:3,అయిదు:5,ఏడూ:7,ఎనిమిదీ:8,తొమిది:9,సున్నలు:0,sunnaa:0,okka:1,okathi:1,rendhu:2,naalughu:4,aidu:5,aaru:6,edhu:7,thommidhi:9,tommidhi:9,ఫస్ట్:1,రెండో:2,మొదటి:1}))numbers.set(v,String(n))
for(const row of [
  "పది పదకొండు పన్నెండు పదమూడు పద్నాలుగు పదిహేను పదహారు పదిహేడు పద్దెనిమిది పంతొమ్మిది",
  "padi padakondu pannendu padamoodu padnalugu padihenu padaharu padihedu paddenimidi pantommidi",
  "ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen"
])row.split(" ").forEach((w,i)=>numbers.set(w,String(10+i)))
for(const [n,aliases] of [
  "sanna sunnah ziro sunnaa","vokati vakatti vokathi vokadii okkati","randu rendu","modu moodhu","nalughu",
  "aidhu ayidhu idu","aaroo","edoo","yenimidhi yenimidi yenmidi","thoamidhi tommidhi thommidi thommidhi"
].entries())for(const word of aliases.split(" "))if(word.length>1)numbers.set(word,String(n))
for(const [word,digit] of Object.entries({पांच:5,छः:6,जीरो:0,ज़ीरो:0,सिफर:0,பூச்சியம்:0,சுழியம்:0,ಶೂನ್ಯ:0,പൂജ്യ:0,ഒന്നു:1,രണ്ടു:2,മൂന്നു:3,നാലു:4,അഞ്ചു:5,ഏഴു:7,എട്ടു:8,ഒൻപത്:9}))numbers.set(word,String(digit))
const digitWords=[...numbers.keys()].filter(w=>numbers.get(w)!.length===1&&w.length>1).sort((a,b)=>b.length-a.length)
function joined(token:string){
  let out=""
  while(token&&out.length<12){
    const word=digitWords.find(w=>token.startsWith(w))
    if(!word)return ""
    out+=numbers.get(word)
    token=token.slice(word.length)
  }
  return token?"":out
}
numbers.set("padiheno","15")
numbers.set("పద్నాల్గు","14")
numbers.set("పందొమ్మిది","19")
const tens=new Map<string,number>()
for(const row of ["ఇరవై ముప్పై నలభై యాభై అరవై డెబ్బై ఎనభై తొంభై","ఇరవయి ముప్పయి నలబై యాబై అరవయి డెబ్బయి ఎనబై తొంబై","twenty thirty forty fifty sixty seventy eighty ninety"])
  row.split(" ").forEach((w,i)=>tens.set(w,20+10*i))
const monthNames=new Map<string,string>()
monthNames.set("agustu","08")
for(const row of [...Object.values(languageSupport).map(l=>l.months.split(" ")),months,"january february march april may june july august september october november december".split(" "),"janavari phibravari marchi epril me jun julai agastu septembar aktobar navambar disembar".split(" "),
  "జనవరి ఫిబ్రవరి మార్చి ఏప్రిల్ మే జూన్ జూలై ఆగస్ట్ సెప్టెంబరు అక్టోబరు నవంబరు డిసెంబరు".split(" ")])
  row.forEach((w,i)=>monthNames.set(w,String(i+1).padStart(2,"0")))

function digits(tokens:string[],calendar:boolean):string|null{
  let result=""
  for(let i=0;i<tokens.length;i++){
    const w=tokens[i]
    const v=numbers.get(w)??(/^\d+$/.test(w)?w:joined(w))
    if(v){result+=v;continue}
    const ten=tens.get(w)
    if(calendar&&ten){
      const unit=numbers.get(tokens[i+1])||tokens[i+1]||""
      if(/^[1-9]$/.test(unit)){result+=ten+Number(unit);i++}
      else result+=ten
      continue
    }
    if(calendar&&/^(?:వందల|వందలు|hundred|వేల|వేలు|thousand|vandalu|vandala|vela|velu)$/.test(w)){
      const scale=/వే|thousand|^vel/.test(w)?1000:100
      const rest=digits(tokens.slice(i+1),true)
      if(!result||rest===null||Number(rest)>=scale)return null
      return String(Number(result)*scale+Number(rest))
    }
    return null
  }
  return result
}

// Return digits only. Unknown words invalidate the entire turn.
export function numberPart(key:Field,source:string,prior:string):string|null{
  if(source.length>180)return null
  const text=fold(source).replace(/^(?:నా\s*)?(?:పుట్టిన తేదీ|పుట్టిన రోజు|పుట్టిన సంవత్సరం|మొబైల్ నంబర్|ఫోన్ నంబర్|ఆధార్ నంబర్|పిన్ కోడ్|date of birth|dob)\s*[:\-]?\s*/,"")
    .replace(/(\d)(?:st|nd|rd|th|వ తేదీ|వ)(?=\s|$)/g,"$1")
    .replace(/(\d)(?=[a-z\u0c00-\u0c7f])|([a-z\u0c00-\u0c7f])(?=\d)/g,"$& ")
    .replace(/(?:పదిహేనవ|పదిహేనో|పదిహేను వ)/g,"పదిహేను")
    .replace(/(?:పుట్టిన తేదీ|తేదీన|తేదీ|సంవత్సరంలో|సంవత్సరం|సంవత్సరము|నెలలో|నెల|స్లాష్|slash)/g," ")
    .replace(/\bagas\s*tu\b/g,"august").replace(/\bpanto\s*midi\b/g,"19")
    .replace(/\bvandalu(?=tumbai)/g,"vandalu ").replace(/\btumbai\b/g,"ninety")
    .replace(/\b(?:geni|yin)\s+midi\b/g,"enimidi")
    .replace(/\bdouble\s+(\w+)\b/g,"$1 $1").replace(/\btriple\s+(\w+)\b/g,"$1 $1 $1")
    .replace(/(\d{4})-(\d\d)-(\d\d)$/,"$3/$2/$1").trim()
  const calendar=["dob","day","month","year"].includes(key)
  if(key==="dob"){
    const dmy=/^(\d{1,2})[. /-](\d{1,2})[. /-](\d{4})$/.exec(text)
    if(dmy)return dmy[1].padStart(2,"0")+dmy[2].padStart(2,"0")+dmy[3]
  }
  const tokens=text.split(/[\s,./:–-]+/).filter(Boolean)
  if(!tokens.length||tokens.length>24)return null
  const m=tokens.findIndex(w=>monthNames.has(w))
  if(m>=0){
    const month=monthNames.get(tokens[m])!
    if(key==="month"&&tokens.length===1)return month
    if(key!=="dob")return null
    const day=digits(tokens.slice(0,m),true)
    const year=digits(tokens.slice(m+1),true)
    if(day===null||year===null||day.length>2||year.length>4||(!day&&prior.length!==2))return null
    return (day?day.padStart(2,"0"):"")+month+year
  }
  const value=digits(tokens,calendar)
  if(!value)return null
  return key==="month"?value.padStart(2,"0"):value
}

export const dobText=(digits:string)=>[digits.slice(0,2),digits.slice(2,4),digits.slice(4)].filter(Boolean).join("/")
