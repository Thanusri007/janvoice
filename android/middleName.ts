import {languageSupport} from "./languageSupport"
// Whisper may join Telugu words or split "middle name" across syllables.
// Keep the negative ending mandatory, including after phonetic alternatives.
const none="(?:లేదు|లేదండి|లేదండీ|లేదుసార్|ఉండదు|le+dh?[uo](?:andi|ndi|s[ai]r|gaaru)?|le+dh?andi)"
const middle="(?:మధ్య(?:లో)?|మిడిల్|మిడిలు|మిడ్డిల్|మిడల్|middle|mid[ia]l|madh?ya|madh?i)(?:పేరు|నేమ్|నేము|నేం|name|neim|pe+r[uo])"
const owner="(?:నాకు|నాకైతే|నా|నాకేం|నాకేమీ|naa?ku|naa?|my)?"
const fullAnswer=new RegExp("^"+owner+"(?:అసలు)?"+middle+"(?:అనేది|ఏమీ|ఏం|ఏది|అంటూ|అసలు|ఒకటి|anedi)?"+none+"$")
const shortAnswer=new RegExp("^"+owner+none+"$")

// Match a whole answer, never a substring of a person's name.
export function middleNameIntent(text:string):"absent"|"short"|"other" {
  const words=text.normalize("NFC").toLowerCase()
    .replace(/['’\u200c\u200d]/g,"").replace(/[.,!?।:;“”"\s-]+/g," ").trim()
  const s=words.replace(/ /g,"").replace(/\p{Script=Latin}+/gu,w=>w.normalize("NFD").replace(/\p{M}/gu,""))
  // Keep short, ambiguous negatives out of this phonetic match.
  if(/^(?:naa?k[uo])?(?:mad+h?[iy]a|magye|madh?i)pe+r[uo]l[ei]+a?dh?[uo]$/.test(s))return "absent"
  const normalized=(v:string)=>v.normalize("NFC").toLowerCase().replace(/[\s.,!?।]+/g,"")
  for(const l of Object.values(languageSupport)){
    if(normalized(words)===normalized(l.absent))return "absent"
    if(normalized(words)===normalized(l.short))return "short"
  }
  if(/^(?:मेरा (?:कोई )?(?:मध्य|बीच का) नाम नहीं है|मुझे मध्य नाम नहीं है|माझे मधले नाव नाही|माझं मधलं नाव नाही|எனக்கு நடு பெயர் இல்லை|எனக்கு நடுப்பெயர் இல்லை|ನನಗೆ ಮಧ್ಯದ ಹೆಸರು ಇಲ್ಲ|എനിക്ക് മധ്യ നാമം ഇല്ല|എനിക്ക് മധ്യനാമം ഇല്ല|મારું મધ્ય નામ નથી|મારે મધ્ય નામ નથી)$/.test(words))return "absent"

  if (fullAnswer.test(s)
      || /^naa?kumidi(?:l)?n(?:eim|ame)le(?:dhu|du)?$/.test(s)
      || /^(?:i )?(?:(?:do not|dont|didnt) have|have no|havent got|no|without) (?:(?:a|my|any) )?middle name$/.test(words)
      || /^(?:my )?middle name (?:is )?(?:none|not applicable|not there)$/.test(words)
      || /^(?:skip|దాటవేయండి)(?:my|the)?(?:middlename|మధ్యపేరు|మిడిల్నేమ్)$/.test(s))return "absent"
  if(shortAnswer.test(s)
     || /^(?:no|none|nope|not applicable|i dont have one|i do not have one|next|స్కిప్|తర్వాత|నెక్స్ట్|దాటేయండి|స్కిప్ చేయండి)$/.test(words))return "short"
  return "other"
}
