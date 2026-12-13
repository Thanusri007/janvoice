import type { CSSProperties } from "react";

import {languages} from "./languages";
import "./landing.css";
import HeroWave from "./HeroWave";
import ScrollExperience from "./ScrollExperience";
import CityMap, {type CityEntry} from "./CityMap";
import FeatureAccordion, {type FeatureItem} from "./FeatureAccordion";
import MotionToggle from "./MotionToggle";
import VoiceMark from "./VoiceMark";
const apk="https://github.com/hydra-eng/janvoice-android/releases/download/v1.4.4/JanVoice.apk";
const portraits=["4514bbefeb8f","52e5c92bebe4","a01070241dbf","340509928349","4a53c07f05c0","8f5377f78a28","756b225d3e8b","af1b7570d933","da7787eace74","867de793c432"];
const features: readonly FeatureItem[]=[
 ["Speak naturally","Say what you need, like “I lost my PAN card” or “I need a driving licence.” Whisper transcribes your words on your phone."],
 ["Answer in your language","Pick one of eight languages. Listen to the question, tap the microphone and answer in your language. A pulsing ring shows when the mic is on."],
 ["Open the official page","Say your state. JanVoice opens a desktop view of the service in a 16:9 window. Expand it or pinch to zoom."],
 ["Check before filling","On supported forms, review the English spelling or number before JanVoice fills a field. Complete private steps on the portal yourself."],
];
const cities: readonly CityEntry[]=[
 ["Delhi","नमस्ते",30.627,29.375,"hi"],
 ["Mumbai","नमस्कार",17.634,59.226,"mr"],
 ["Hyderabad","నమస్కారం",34.461,64.518,"te"],
 ["Chennai","வணக்கம்",39.813,77.982,"ta"],
 ["Kochi","നമസ്കാരം",27.801,87.846,"ml"],
 ["Bengaluru","ನಮಸ್ಕಾರ",31.785,78.329,"kn"],
 ["Ahmedabad","નમસ્તે",16.713,46.873,"gu"],
];
const languagePlaces=[
 ["తెలుగు","ఒక మంచి రేపటి కోసం","Telugu","te"],
 ["ગુજરાતી","આપનો અવાજ, આપનો અધિકાર","Gujarati","gu"],
 ["ಕನ್ನಡ","ನಿಮ್ಮ ಊರಿನ ಧ್ವನಿ","Kannada","kn"],
 ["മലയാളം","നിങ്ങളുടെ ശബ്ദം, നിങ്ങളുടെ നാട്","Malayalam","ml"],
 ["हिन्दी","आपकी बात, आपकी पहचान","Hindi","hi"],
 ["தமிழ்","உங்கள் குரல், உங்கள் உரிமை","Tamil","ta"],
 ["मराठी","तुमचा आवाज, तुमचा हक्क","Marathi","mr"],
 ["English","Your story belongs here","English","en"],
] as const;
const faq=[
 ["Which phones can install JanVoice?","The APK is for 64-bit Android 10 or newer on ARM64 and x86-64 devices. Download it on your phone, open the file and follow Android’s installation prompts."],
 ["Which languages can I use?","Telugu, Hindi, Tamil, Malayalam, Gujarati, Kannada, Marathi and English. Spoken guidance depends on a compatible Android voice. You can also follow the prompts on screen."],
 ["Do I need a Google account?","You can use the app as a guest or sign in with Google. Each profile has its own recent services on this phone. Signing in to JanVoice doesn’t sign you in to a government portal."],
 ["What does history save?","Reopen your last 15 services with the same state and language. JanVoice history excludes recordings, form answers and login details. You may need to sign in again on the official page."],
 ["Do I need internet access?","Whisper runs on your phone. Government websites need an internet connection. Your Android speech settings determine whether spoken replies need a connection too."],
 ["What happens to my recording?","JanVoice transcribes microphone audio in memory on your device. The official site receives the details you enter or approve. Keep OTPs and passwords on the official page."],
 ["Will JanVoice submit my application?","You review the application and submit it yourself. Save any receipt or reference the official portal provides."],
 ["What if a page looks different?","Voice filling works only on recognized fields. You can interact with the page directly or open the service in your browser. You may need to sign in again."],
];
function ScrollProgress(){
 return <div className="pageProgress" aria-hidden="true"/>;
}
function Brand(){return <span className="jbrand"><VoiceMark/> JanVoice</span>}
const journeySummary=[
 ["Choose a language","Pick the language you want to hear and speak."],
 ["Describe your task","Ask for a first PAN, a reprint or another supported service."],
 ["Say your state","JanVoice uses your location to narrow down the service."],
 ["Open the portal","Check the web address above the live form."],
 ["Review your answers","Speak, correct the spelling and confirm each supported field."],
 ["Finish privately","Complete verification and submit on the official page."]
] as const;
const journeyDetails=[
 ["01","Choose a language","Select your preferred language on the first screen. Use the speaker to hear a question again."],
 ["02","Tell JanVoice what you need","Tap the microphone and describe your task. For PAN, for example, say whether you need a first card or a reprint."],
 ["03","Name your state","Say your state or union territory. Some services use a state portal, while others use one national address."],
 ["04","Check the website","Look at the domain above the live page. Expand the window to see more of a long form."],
 ["05","Review each answer","For supported fields, speak an answer and check the proposed text against your documents. Correct it before filling."],
 ["06","Finish on the portal","Complete login and verification privately, check any fees and approve the final submission yourself. Keep the official receipt."],
] as const;
function JourneyDetails(){return <section className="jsection journeyDetails" id="voice-journey"><small>THE JANVOICE JOURNEY · 01—06</small><h2>Every step,<br/><em>in your hands.</em></h2><p>Here’s how to use the microphone alongside a live application form.</p><div className="journeyDetailsGrid">{journeyDetails.map(([n,title,body])=><article key={n}><small>JOURNEY / {n}</small><h3>{title}</h3><p>{body}</p></article>)}</div></section>}

export default function Home(){
 return <main className="jhome"><ScrollProgress/><ScrollExperience/><div className="jhero"><HeroWave/><span className="heroGhost" aria-hidden="true">VOICE</span><header className="jnav"><Brand/><nav><a href="#features">Features</a><a href="#journey">How it works</a><a href="#faq">FAQs</a></nav><div className="jnavActions"><a className="jcta small" href={apk}>Download APK ↓</a></div></header>
 <section className="jintro"><div><small>CIVIC SERVICES · INDIA</small><h1>Your voice.<br/><em>Your service.</em></h1><p>Ask for a PAN card, Aadhaar service or driving licence in your language. JanVoice opens the official page and guides you through supported fields.</p><a id="download" className="jcta" href={apk}>Download JanVoice APK <b>↓</b></a></div>
 <CityMap cities={cities}/></section>
 <div className="heroNote"><span>ANDROID 10+ · 64-BIT</span><b className="heroStatement"><span className="heroStatementTrack"><span>One voice can move a whole system.</span><span aria-hidden="true">One voice can move a whole system.</span></span></b><i>01 / 08 languages</i></div><div className="voiceStrip"><div><b>08</b><span>Language editions</span></div><div><b>◉</b><span>On-device Whisper</span></div><div><b>↳</b><span>Review before filling</span></div></div><div className="jpeople" aria-hidden="true">{portraits.slice(0,8).map((p,i)=><img style={{"--i":i} as CSSProperties} key={p} src={'/voices/'+p+'.webp'} alt="" loading="lazy" decoding="async"/>)}</div></div>
 <section id="features" className="jsection"><small>FEATURES</small><h2>Public services, <em>in your words.</em></h2><div className="jfeatures"><figure><img src="/voices/ccff4302fef3.jpg" alt="A citizen speaking into his phone at a civic office" loading="lazy" decoding="async"/><figcaption>Civic services <span>↗</span></figcaption></figure><FeatureAccordion items={features}/></div></section>
 <section className="voicesWall h-section" aria-label="A voice first public service"><span className="h-ghost" aria-hidden="true">VOICES</span><header className="wallHead h-head"><div><small>PUBLIC SERVICE, IN YOUR VOICE</small><h2>Different voices.<br/><em>One clear path forward.</em></h2><p>Speak as you are. Review each detail. Keep the reference close.</p></div><div className="h-meta"><span className="h-hint">KEEP SCROLLING <b>→</b></span><span className="h-counter"><b className="h-current">01</b> / 06</span><div className="h-progress"><span/></div></div></header><div className="wallPortraits h-track">{portraits.slice(0,6).map((p,i)=><figure key={p} className={"portrait voicePerson p"+i}><img src={"/voices/"+p+".webp"} alt="Illustrated JanVoice community member" width="420" height="460" loading="lazy" decoding="async"/><figcaption>{["LISTEN","UNDERSTAND","FOLLOW THROUGH","YOUR LANGUAGE","YOUR PLACE","YOUR CHOICE"][i]}</figcaption></figure>)}</div><div className="wallStamp" aria-hidden="true">JAN<br/>VOICE<br/>◉</div></section>
 <section className="jroute h-section" id="journey"><span className="h-ghost" aria-hidden="true">JOURNEY</span><header className="h-head jrouteHead"><div><small>HOW IT WORKS · SIX CLEAR STEPS</small><h2>From first word to <em>official form.</em></h2></div><div className="h-meta"><span className="h-counter"><b className="h-current">01</b> / 06</span><div className="h-progress"><span/></div></div></header><div className="h-track jsteps">{journeySummary.map(([title,detail],i)=><article key={title} className="h-card"><strong>STEP 0{i+1} / 06</strong><h3>{title}</h3><p>{detail}</p><span aria-hidden="true">↘</span></article>)}</div></section>
 <JourneyDetails/><section className="jsection languageAtlas h-section"><span className="h-ghost" aria-hidden="true">LANGUAGES</span><header className="h-head"><div><small>THE MANY VOICES OF INDIA</small><h2>Choose the words<br/><em>that feel like yours.</em></h2><p>Choose your language when you open the Android app.</p></div><div className="h-meta"><span className="h-counter"><b className="h-current">01</b> / 08</span><div className="h-progress"><span/></div></div></header><div className="jlangs h-track">{languagePlaces.map(([native,line,name,code],i)=><a className="h-card" href="#download" key={code} style={{"--tile":i} as CSSProperties}><small>0{i+1} / LANGUAGE</small><strong lang={code}>{native}</strong><span lang={code}>{line}</span><b>GET THE APP ↗</b></a>)}</div></section>
 <section className="jsection signal"><div><small>INSIDE A VOICE TURN</small><h2>From sound to <em>speech.</em></h2><p>JanVoice includes the multilingual Whisper model in the APK. It converts your speech into text on the phone. Android reads the next prompt in your chosen language when a voice is installed.</p></div><div className="scope" aria-hidden="true">{[3,5,7,10,13,8,4,6,11,14,9,6,3,5,8,11,7,4,6,12,15,9,4,8,13,10,5,3].map((v,i)=><i key={i} style={{animationDelay:(i*-.19)+"s"}}>{("#+:."[i%4]+"\n").repeat(v)}</i>)}</div></section>
 <section className="jsection tools"><small>YOUR APPLICATION</small><h2>Stay in <em>control.</em></h2><div className="toolgrid">{[["01","Correct a detail","Speak again to correct a proposed value, then say yes to fill the highlighted field."],["02","Expand the page","Switch from the compact window to a full view for small print and long forms."],["03","Verify privately","Type passwords, OTPs and CAPTCHA answers directly into the official page."],["04","Keep your receipt","Save the reference from the portal before ending the session."]].map(([n,t,d])=><article key={n}><small>{n}</small><h3>{t}</h3><p>{d}</p></article>)}</div></section>
 <section className="fieldNotes"><div className="fieldHeader"><small>BUILT AROUND THE MOMENT YOU SPEAK</small><span>JANVOICE / FIELD NOTES 01—04</span></div><div className="fieldGrid">{[["01","PAN services","Distinguish a first application from a reprint before opening a form."],["02","Aadhaar","Find an enrolment centre or ask about a download or PVC card."],["03","Driving licences","Open Sarathi and select the matching state where supported."],["04","Civic issues","Describe a local problem and open a grievance portal for your area."]].map(([n,t,d])=><article key={n}><b>{n}</b><h3>{t}</h3><p>{d}</p><span aria-hidden="true">↗</span></article>)}</div></section>
 <div className="jribbon" aria-hidden="true"><div>{[0,1].map(i=><span key={i}>{languages.map(l=>l[2]).join('　✦　')}　✦　</span>)}</div></div>
 <section id="faq" className="jsection jfaq"><div><small>FAQs</small><h2>Before <em>you speak.</em></h2></div><div>{faq.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>
 <footer><MotionToggle/><Brand/><h2>Ready to <em>speak?</em></h2><a className="jcta" href={apk}>Download JanVoice APK ↓</a></footer></main>
}
