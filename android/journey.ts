export const practiceSteps=[
 ["intro","Practice only. Use invented details. Say yes to start a first PAN application.","ఇది practice మాత్రమే. నిజమైన details వాడొద్దు. PAN apply practice మొదలుపెట్టడానికి ‘అవును’ అనండి."],
 ["first"],["middle"],["last"],["dob"],["email"],["mobile"],
 ["verify","On the portal, complete CAPTCHA yourself. Tap Continue to practise moving on without a code.","Official page లో CAPTCHA మీరే పూర్తి చేయాలి. ఇది practice కాబట్టి ఇక్కడ code అవసరం లేదు. Continue నొక్కండి."],
 ["token","Save the temporary token from Protean. It lets you resume the application later.","Protean ఇచ్చే temporary token save చేసుకోండి. తర్వాత application మళ్లీ continue చేయొచ్చు."],
 ["identity","Review your legal name and birth date against your documents. Never speak an OTP.","మీ documents లో ఉన్న పేరుతో, date of birth తో సరిచూడండి. OTP ఎప్పుడూ voice లో చెప్పొద్దు."],
 ["address"],["area"],["postcode"],
 ["officer","Check your assessing officer details on the official site.","Official page లో Assessing Officer details సరిచూడండి."],
 ["proof","Choose the required identity and address proofs. No document is collected here.","అడిగిన ID proof, address proof ఎంచుకోండి. మీ documents ని ఇక్కడ upload చేయడం లేదు."],
 ["preview","Review your answers. In a real application check the entire form before submitting.","మీ answers మళ్లీ check చేయండి. నిజమైన application లో మొత్తం form చూసిన తర్వాతే submit చేయండి."],
 ["payment","Check the fee and verify your identity privately. No payment is made here.","Fee ఎంత ఉందో check చేసి, identity verification మీరే చేయండి. ఇది practice కాబట్టి ఇక్కడ payment జరగదు."],
 ["done","Practice complete. Nothing was submitted. On the real site, save the acknowledgment for tracking.","Practice అయిపోయింది. ఏ application submit చేయలేదు. Official page లో acknowledgement వస్తే tracking కోసం save చేసుకోండి."]
]
const commands=[
 ["repeat","repeat|say again|మళ్లీ వినాలి|మళ్ళీ చెప్పు|మళ్లీ చెప్పు|మళ్ళీ చెప్పండి|మళ్లీ చెప్పండి|दोहराएं|फिर से बोलो|पुन्हा सांगा|மீண்டும் சொல்லுங்கள்|ಮತ್ತೆ ಹೇಳಿ|വീണ്ടും പറയൂ|ફરી કહો"],
 ["back","back|go back|వెనక్కి వెళ్ళు|వెనక్కి వెళ్లు|వెనక్కి|पीछे|मागे|பின்னால்|ಹಿಂದೆ|പിന്നോട്ട്|પાછળ"],
 ["review","read summary|review|సారాంశం|వివరాలు చదువు|వివరాలు చదవండి|सारांश|तपशील वाचा|சுருக்கம்|ಸಾರಾಂಶ|സംഗ്രഹം|સારાંશ"],
 ["help","help|explain|సహాయం|సహాయం కావాలి|వివరించు|मदद|मदत|உதவி|ಸಹಾಯ|സഹായം|મદદ"],
 ["family","family help|కుటుంబ సహాయం|परिवार की मदद|कुटुंब मदत|குடும்ப உதவி|ಕುಟುಂಬ ಸಹಾಯ|കുടുംബ സഹായം|પરિવાર મદદ"],
 ["practice","practice|practice pan|సాధన|పాన్ సాధన|अभ्यास|सराव|பயிற்சி|ಅಭ್ಯಾಸ|പരിശീലനം|પ્રેક્ટિસ"],
 ["track","track pan|pan status|track my pan|పాన్ స్థితి|పాన్ స్టేటస్|నా పాన్ స్థితి|पैन स्थिति|पॅन स्थिती|பான் நிலை|ಪ್ಯಾನ್ ಸ್ಥಿತಿ|പാൻ നില|પાન સ્થિતિ"]
]
export function voiceCommand(input:string){
 const s=input.normalize().toLowerCase().replace(/[\u200c\u200d]/g,"").trim()
 return commands.find(([_,words])=>words.split("|").includes(s))?.[0]
}
export const labels={
 te:["సహాయం","సాధన","సమీక్ష","ఇంటర్నెట్ లేదు. కనెక్షన్ వచ్చిన తర్వాత పేజీ చదవండి నొక్కండి."],
 en:["Help","Practice","Review","Offline. Check the page when your connection returns."],
 hi:["मदद","अभ्यास","समीक्षा","इंटरनेट नहीं है। फिर जुड़ने पर पेज पढ़ें।"],
 mr:["मदत","सराव","तपासा","इंटरनेट नाही. पुन्हा जोडल्यानंतर पान वाचा."],
 ta:["உதவி","பயிற்சி","சுருக்கம்","இணைப்பு இல்லை. இணைந்ததும் பக்கத்தைப் பார்க்கவும்."],
 kn:["ಸಹಾಯ","ಅಭ್ಯಾಸ","ಪರಿಶೀಲನೆ","ಇಂಟರ್ನೆಟ್ ಇಲ್ಲ. ಮರುಸಂಪರ್ಕದ ಬಳಿಕ ಪುಟ ನೋಡಿ."],
 ml:["സഹായം","പരിശീലനം","സംഗ്രഹം","ഇന്റർനെറ്റ് ലഭ്യമല്ല. കണക്ഷൻ വന്നാൽ പേജ് നോക്കുക."],
 gu:["મદદ","પ્રેક્ટિસ","સમીક્ષા","ઇન્ટરનેટ નથી. જોડાણ થાય ત્યારે પાનું વાંચો."]
}
export const errors={
 te:"పేజీలో తప్పు చూపిస్తోంది. గుర్తించిన వివరాన్ని సరిచేసి పేజీ చదవండి నొక్కండి.",
 en:"The portal flagged a problem. Check the marked entry, correct it on the page and tap Read page.",
 hi:"पेज पर त्रुटि है। चिन्हित जानकारी ठीक कर पेज पढ़ें दबाएँ।",
 mr:"चूक दिसते आहे. खूण केलेली माहिती दुरुस्त करून पान वाचा.",
 ta:"பிழை உள்ளது. குறித்த விவரத்தைச் சரிசெய்து பக்கத்தை வாசிக்கவும்.",
 kn:"ದೋಷ ಕಂಡಿದೆ. ಗುರುತಿಸಿದ ವಿವರ ಸರಿಪಡಿಸಿ ಪುಟ ಓದಿ.",
 ml:"പിശക് ഉണ്ട്. അടയാളപ്പെടുത്തിയ വിവരം തിരുത്തി പേജ് വായിക്കുക.",
 gu:"ભૂલ છે. દર્શાવેલી માહિતી સુધારી પાનું વાંચો."
}
