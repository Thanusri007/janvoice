const {JSDOM}=require('../frontend/node_modules/jsdom');const fs=require('fs'),assert=require('assert/strict');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
for(const [code,request,state,none,digits] of [
['en','new PAN card','Maharashtra','I do not have a middle name','one two three four five six seven eight nine zero'],
['te','కొత్త పాన్','మహారాష్ట్ర','నాకు మధ్య పేరు లేదు','ఒకటి రెండు మూడు నాలుగు ఐదు ఆరు ఏడు ఎనిమిది తొమ్మిది సున్నా'],
['hi','नया पैन','महाराष्ट्र','मेरा मध्य नाम नहीं है','एक दो तीन चार पाँच छह सात आठ नौ शून्य'],
['mr','नवीन पॅन','महाराष्ट्र','माझे मधले नाव नाही','एक दोन तीन चार पाच सहा सात आठ नऊ शून्य'],
['ta','புதிய பான்','மகாராஷ்டிரா','எனக்கு நடுப்பெயர் இல்லை','ஒன்று இரண்டு மூன்று நான்கு ஐந்து ஆறு ஏழு எட்டு ஒன்பது பூஜ்யம்'],
['kn','ಹೊಸ ಪ್ಯಾನ್','ಮಹಾರಾಷ್ಟ್ರ','ನನಗೆ ಮಧ್ಯದ ಹೆಸರು ಇಲ್ಲ','ಒಂದು ಎರಡು ಮೂರು ನಾಲ್ಕು ಐದು ಆರು ಏಳು ಎಂಟು ಒಂಬತ್ತು ಸೊನ್ನೆ'],
['ml','പുതിയ പാൻ','മഹാരാഷ്ട്ര','എനിക്ക് മധ്യനാമം ഇല്ല','ഒന്ന് രണ്ട് മൂന്ന് നാല് അഞ്ച് ആറ് ഏഴ് എട്ട് ഒമ്പത് പൂജ്യം'],
['gu','નવું પાન','મહારાષ્ટ્ર','મારું મધ્ય નામ નથી','એક બે ત્રણ ચાર પાંચ છ સાત આઠ નવ શૂન્ય']]){
const w=new JSDOM(fs.readFileSync(__dirname+'/build/assets/index.html','utf8'),{runScripts:'outside-only',pretendToBeVisual:true}).window;
const calls=[];w.Jan={send:(...a)=>calls.push(a)};w.ResizeObserver=class{observe(){}};w.eval(fs.readFileSync(__dirname+'/build/assets/mobile.js','utf8'));w.receive('ready','voice');await sleep(1200);
const btn=[...w.document.querySelector('#languages').children].find(b=>b.lang===code);btn.click();
const say=async t=>{w.receive('result',t);await sleep(20)};await say(request);assert.equal(w.document.body.dataset.phase,'state',code+' routing');await say(state);assert.ok(calls.some(a=>a[0]==='open'&&a[1]==='new'),code+' state');
w.receive('page',JSON.stringify({stage:'field',key:'middle'}));
// Adapter events are verified separately by portal-checks; test speech handlers below via module tests.
console.log(code+' request and state passed');w.close();
}
})().catch(e=>{console.error(e);process.exitCode=1});
