/* सब्ज़ी एक्सप्रेस — प्लेटफ़ॉर्म परत
   Firebase लॉगिन, अपने-आप अपडेट, कैमरा स्कैनर, ब्लूटूथ प्रिंटर, A4 प्रिंट, फोटो।
   ऐप का बाकी कोड (index.html) पहले जैसा ही S.db.collection(...) API इस्तेमाल करता है। */
(function(){
"use strict";
const CFG=window.SE_CONFIG||{};
const N=window.SENative||{isNative:false};
const SE=window.SE={version:window.SE_BUILD||"dev",isNative:!!N.isNative,cfg:CFG};
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const ls={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
const STAFF_DOMAIN="staff.sabjiexpress.in";
const staffEmail=(ph,v)=>`${ph}.v${v||1}@${STAFF_DOMAIN}`;
const staffPass=(ph,pin)=>`se-${pin}-${ph}`;
// मालिक की ईमेल कोड में साफ़ नहीं लिखी — सिर्फ़ उसकी "छाप" (SHA-256), ताकि Public कोड में ईमेल न दिखे
const OH={};
async function isOwnerMail(email){email=String(email||"").trim().toLowerCase();if(!email||!CFG.ownerHash)return false;if(email in OH)return OH[email];
  try{const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(email));OH[email]=[...new Uint8Array(d)].map(b=>b.toString(16).padStart(2,"0")).join("")===String(CFG.ownerHash).toLowerCase()}catch(e){OH[email]=false}return OH[email]}
SE.configured=!!(CFG.firebase&&CFG.firebase.apiKey&&!/^PASTE/.test(CFG.firebase.apiKey));

/* ---------- Firebase शुरू ---------- */
let app=null,db=null,auth=null;
function initFB(){
  if(app)return;
  app=firebase.initializeApp(CFG.firebase);
  db=firebase.firestore();
  try{db.settings({ignoreUndefinedProperties:true,merge:true})}catch(e){}
  // फोन में पक्की कॉपी: इंटरनेट न हो तब भी पुराना डेटा दिखे और नए बिल जुड़ते रहें
  db.enablePersistence({synchronizeTabs:true}).catch(()=>{});
  auth=firebase.auth();
  SE.db=db;SE.auth=auth;SE.FieldValue=firebase.firestore.FieldValue;
}
SE.inc=n=>firebase.firestore.FieldValue.increment(n);

/* ---------- लॉगिन स्क्रीन ---------- */
function lockEl(){return $("#lock")}
function drawLogin(st){
  const L=lockEl();L.hidden=false;
  if(st.mode==="owner"){
    L.innerHTML=`<div style="font-size:44px">🥬</div><h2>सब्ज़ी एक्सप्रेस</h2>
    <p class="note" style="margin:-8px 0 0">${st.create?"मालिक का नया खाता बनाएँ":"मालिक लॉगिन"}</p>
    <div class="lgform">
      <input class="inp" id="lgEmail" type="email" autocomplete="username" placeholder="ईमेल" value="${esc(st.email||"")}">
      <input class="inp" id="lgPass" type="password" autocomplete="${st.create?"new-password":"current-password"}" placeholder="पासवर्ड (कम से कम 6 अक्षर)">
      ${st.err?`<p class="lgerr">${esc(st.err)}</p>`:""}${st.msg?`<p class="lgmsg">${esc(st.msg)}</p>`:""}
      <button class="big" data-lg="owner-go">${st.busy?"रुकिए…":st.create?"खाता बनाएँ":"लॉगिन करें"}</button>
      <button class="lnk" data-lg="owner-toggle">${st.create?"पहले से खाता है? लॉगिन करें":"पहली बार? नया खाता बनाएँ"}</button>
      ${st.create?"":`<button class="lnk" data-lg="owner-reset">पासवर्ड भूल गए?</button>`}
      <button class="lnk" data-lg="to-staff">← कर्मचारी लॉगिन</button></div>`;
    return}
  if(st.mode==="verify"){
    L.innerHTML=`<div style="font-size:44px">📧</div><h2>ईमेल पक्का करें</h2>
    <p class="note">${esc(st.email)} पर एक लिंक भेजा है। Gmail खोलकर लिंक दबाएँ, फिर यहाँ "हो गया" दबाएँ।</p>
    ${st.err?`<p class="lgerr">${esc(st.err)}</p>`:""}
    <div class="lgform"><button class="big" data-lg="verify-done">हो गया</button><button class="lnk" data-lg="verify-resend">लिंक दोबारा भेजें</button><button class="lnk" data-lg="logout">दूसरा खाता</button></div>`;
    return}
  L.innerHTML=`<div style="font-size:44px">🥬</div><h2>सब्ज़ी एक्सप्रेस</h2>
    ${st.step==="pin"?`<p class="note" style="margin:-8px 0 0">📱 ${esc(st.phone)} — अपना 4 अंक का PIN डालें</p>
      <div class="dots ${st.err?"bad":""}" aria-label="PIN">${[0,1,2,3].map(i=>`<i class="${i<st.pin.length?"f":""}"></i>`).join("")}</div>`
    :`<p class="note" style="margin:-8px 0 0">अपना मोबाइल नंबर डालें</p><div class="lgphone" aria-live="polite">${esc(st.phone||"")||'<span class="note">10 अंक</span>'}</div>`}
    ${st.err?`<p class="lgerr">${esc(st.err)}</p>`:""}${st.busy?'<p class="note">जाँच रहे हैं…</p>':""}
    <div class="pad">${[1,2,3,4,5,6,7,8,9].map(n=>`<button data-k="${n}">${n}</button>`).join("")}<button class="t" data-k="c">साफ़</button><button data-k="0">0</button><button class="t" data-k="b" aria-label="एक अंक हटाएँ">⌫</button></div>
    ${st.step==="pin"?`<button class="lnk" data-lg="back">← नंबर बदलें</button>`:""}
    <button class="lnk" data-lg="to-owner">मालिक लॉगिन</button>`;
}
const errHi=e=>{const c=(e&&e.code)||"";
  if(/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c))return "गलत नंबर/PIN या पासवर्ड";
  if(/too-many-requests/.test(c))return "बहुत बार गलत हुआ — थोड़ी देर बाद कोशिश करें";
  if(/network/.test(c))return "इंटरनेट नहीं है — पहली बार लॉगिन के लिए नेट चाहिए";
  if(/email-already-in-use/.test(c))return "यह ईमेल पहले से है — लॉगिन करें";
  if(/weak-password/.test(c))return "पासवर्ड कम से कम 6 अक्षर का रखें";
  if(/invalid-email/.test(c))return "ईमेल सही लिखें";
  return "नहीं हुआ ("+(c||"error")+")"};

function loginFlow(){
  return new Promise(resolve=>{
    const st={mode:"staff",step:"phone",phone:"",pin:"",err:"",busy:false};
    const L=lockEl();
    const draw=()=>drawLogin(st);
    draw();
    const tryStaff=async()=>{
      st.busy=true;st.err="";draw();
      try{
        let v=1;try{const x=await db.doc("staffIndex/"+st.phone).get();if(x.exists)v=+x.data().v||1}catch(e){}
        await auth.signInWithEmailAndPassword(staffEmail(st.phone,v),staffPass(st.phone,st.pin));
        try{const h=await SE.pinHash(st.phone,st.pin);localStorage.setItem("se_pinh",h);localStorage.setItem("se_pinph",st.phone);localStorage.setItem("se_act",String(Date.now()))}catch(e){}
      }catch(e){st.busy=false;st.pin="";st.err=errHi(e);draw()}
    };
    L.onclick=async e=>{
      const lg=e.target.closest("[data-lg]");
      if(lg){const a=lg.dataset.lg;st.err="";st.msg="";
        if(a==="to-owner"){st.mode="owner";draw();return}
        if(a==="to-staff"){st.mode="staff";st.step="phone";draw();return}
        if(a==="back"){st.step="phone";st.pin="";draw();return}
        if(a==="owner-toggle"){st.create=!st.create;draw();return}
        if(a==="logout"){await auth.signOut();st.mode="owner";draw();return}
        if(a==="owner-reset"){const em=$("#lgEmail").value.trim();if(!em){st.err="पहले ईमेल लिखें";draw();return}
          try{await auth.sendPasswordResetEmail(em);st.msg="पासवर्ड बदलने का लिंक "+em+" पर भेज दिया"}catch(x){st.err=errHi(x)}draw();return}
        if(a==="owner-go"){const em=$("#lgEmail").value.trim(),pw=$("#lgPass").value;st.email=em;
          if(!em||pw.length<6){st.err="ईमेल और 6+ अक्षर का पासवर्ड डालें";draw();return}
          st.busy=true;draw();
          try{if(st.create){const r=await auth.createUserWithEmailAndPassword(em,pw);await r.user.sendEmailVerification()}else await auth.signInWithEmailAndPassword(em,pw)}
          catch(x){st.err=errHi(x)}st.busy=false;if(st.err)draw();return}
        if(a==="verify-resend"){try{await auth.currentUser.sendEmailVerification();st.err="लिंक दोबारा भेजा"}catch(x){st.err=errHi(x)}draw();return}
        if(a==="verify-done"){try{await auth.currentUser.reload();await auth.currentUser.getIdToken(true)}catch(x){}
          if(auth.currentUser&&auth.currentUser.emailVerified){done(auth.currentUser)}else{st.err="अभी पक्का नहीं हुआ — Gmail में लिंक दबाएँ";draw()}return}
        return}
      const k=e.target.closest("[data-k]");if(!k||st.mode!=="staff"||st.busy)return;
      const v=k.dataset.k;st.err="";
      if(st.step==="phone"){
        if(v==="c")st.phone="";else if(v==="b")st.phone=st.phone.slice(0,-1);else if(st.phone.length<10)st.phone+=v;
        if(st.phone.length===10){st.step="pin";st.pin=""}
        draw();return}
      if(v==="c")st.pin="";else if(v==="b")st.pin=st.pin.slice(0,-1);else if(st.pin.length<4)st.pin+=v;
      draw();if(st.pin.length===4)tryStaff();
    };
    let finished=false;
    const done=u=>{if(finished)return;finished=true;L.onclick=null;resolve(u)};
    SE._loginWait=async u=>{
      if(!u)return;
      if(u.email&&!u.emailVerified&&await isOwnerMail(u.email)){st.mode="verify";st.email=u.email;draw();return}
      done(u)};
  });
}

/* लॉगिन के बाद तय करें: मालिक या कर्मचारी */
async function resolveRole(u){
  const isOwner=!!(u.email&&u.emailVerified&&await isOwnerMail(u.email));
  if(isOwner){
    try{await u.getIdToken(true)}catch(e){} // ईमेल पक्की होने के बाद नया टिकट — वरना सर्वर पुराना "पक्की नहीं" वाला देखता है
    try{await db.doc("staff/"+u.uid).set({name:CFG.ownerName||"विक्रम जी",owner:true,active:true,email:u.email,ts:Date.now()},{merge:true})}catch(e){}
    return {uid:u.uid,name:CFG.ownerName||"विक्रम जी",isOwner:true}}
  let d=null;
  try{const x=await db.doc("staff/"+u.uid).get({source:"default"});d=x.exists?x.data():null}catch(e){
    try{const x=await db.doc("staff/"+u.uid).get({source:"cache"});d=x.exists?x.data():null}catch(e2){}}
  if(!d||d.active===false){await auth.signOut();return null}
  return {uid:u.uid,name:d.name||"कर्मचारी",phone:d.phone||"",isOwner:false};
}

SE.start=async function(){
  if(!SE.configured||!window.firebase)return null;
  initFB();
  for(;;){
    const first=await new Promise(r=>{const un=auth.onAuthStateChanged(u=>{un();r(u)})});
    let u=first;
    if(!u||(u.email&&!u.emailVerified&&await isOwnerMail(u.email))){
      const p=loginFlow();
      const un=auth.onAuthStateChanged(x=>{if(x&&SE._loginWait)SE._loginWait(x)});
      if(u)SE._loginWait(u);
      u=await p;un();
    }
    const who=await resolveRole(u);
    if(who){const L=lockEl();L.hidden=true;L.innerHTML="";SE.me=who;
      auth.onAuthStateChanged(x=>{if(!x&&SE.me){SE.me=null;location.reload()}});
      return {db,...who}}
    const L=lockEl();L.hidden=false;
    L.innerHTML=`<div style="font-size:44px">⛔</div><h2>खाता चालू नहीं है</h2><p class="note">यह नंबर अभी चालू नहीं है। विक्रम जी से कहें कि "रेट व सेटिंग" में आपका नाम जोड़ें।</p><button class="big" onclick="location.reload()">दोबारा कोशिश करें</button>`;
    await new Promise(()=>{});
  }
};
/* मालिक को सर्वर से अनुमति मिल रही है या नहीं — गड़बड़ हो तो साफ़ कारण */
SE.ownerDiag=async function(){
  const u=auth&&auth.currentUser;if(!u)return {ok:false,why:"लॉगिन नहीं"};
  let cl={};try{cl=(await u.getIdTokenResult(true)).claims||{}}catch(e){}
  try{await db.collection("settings").doc("main").get({source:"server"});return {ok:true,cl}}
  catch(e){return {ok:false,code:e.code||"",cl,why:!cl.email_verified?"ईमेल अभी पक्की नहीं (Gmail का लिंक दबाएँ, फिर लॉग-आउट करके दोबारा लॉगिन)":"Firestore के Rules में नया कोड Publish नहीं हुआ या गलत चिपका है"}}
};
SE.pinHash=async(ph,pin)=>{const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode("se|"+ph+"|"+pin));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("")};
SE.logout=async()=>{try{localStorage.removeItem("se_pinh")}catch(e){}try{await auth.signOut()}catch(e){}location.reload()};

/* मालिक नया कर्मचारी जोड़े — मोबाइल + 4 अंक PIN */
SE.addStaff=async function(name,phone,pin){
  phone=String(phone).replace(/\D/g,"").slice(-10);
  if(!name||phone.length!==10||!/^\d{4}$/.test(pin))throw {msg:"नाम, 10 अंक का मोबाइल और 4 अंक का PIN डालें"};
  let v=1;try{const x=await db.doc("staffIndex/"+phone).get();if(x.exists)v=(+x.data().v||1)+1}catch(e){}
  const sec=firebase.apps.find(a=>a.name==="sec")||firebase.initializeApp(CFG.firebase,"sec");
  const r=await sec.auth().createUserWithEmailAndPassword(staffEmail(phone,v),staffPass(phone,pin));
  const uid=r.user.uid;await sec.auth().signOut();
  // पुराने खाते (उसी नंबर के) बंद — PIN बदलने पर पुराना PIN काम नहीं करेगा
  try{const old=await db.collection("staff").where("phone","==",phone).get();for(const d of old.docs)if(d.id!==uid&&d.data().active!==false)await d.ref.update({active:false,offTs:Date.now(),offWhy:"नया PIN"})}catch(e){}
  await db.doc("staff/"+uid).set({name,phone,pin,active:true,owner:false,ts:Date.now(),by:auth.currentUser.uid});
  await db.doc("staffIndex/"+phone).set({v});
  return uid;
};
SE.setStaffActive=(uid,on)=>db.doc("staff/"+uid).update({active:!!on,[on?"onTs":"offTs"]:Date.now()});

/* ---------- फोटो ---------- */
SE.bundled=new Set(window.SE_PHOTOS||[]);
SE.photos={};
SE.photoSrc=function(it){if(!it)return "";if(SE.photos[it.id])return SE.photos[it.id];if(it.photo&&SE.bundled.has(it.id))return "img/"+it.id+".jpg";return ""};
SE.watchPhotos=function(onChange){if(!db)return;db.collection("photos").onSnapshot(s=>{SE.photos={};s.docs.forEach(d=>{const x=d.data();if(x&&x.d)SE.photos[d.id]=x.d});onChange&&onChange()},()=>{})};
SE.savePhoto=async function(id,blob){
  const url=await new Promise((res,rej)=>{const img=new Image(),u=URL.createObjectURL(blob);img.onload=()=>{const m=420,sc=Math.min(1,m/Math.max(img.width,img.height));const c=document.createElement("canvas");c.width=Math.round(img.width*sc);c.height=Math.round(img.height*sc);c.getContext("2d").drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(u);res(c.toDataURL("image/jpeg",.8))};img.onerror=rej;img.src=u});
  await db.doc("photos/"+id).set({d:url,ts:Date.now()});SE.photos[id]=url;return "fs"+Date.now();
};

/* ---------- कैमरा स्कैनर ---------- */
let mlReady=null;
async function nativeScan(){
  const B=N.BarcodeScanner;
  if(!mlReady)mlReady=(async()=>{try{const a=await B.isGoogleBarcodeScannerModuleAvailable();if(!a.available){await B.installGoogleBarcodeScannerModule();await new Promise(r=>setTimeout(r,2500))}}catch(e){}})();
  await mlReady;
  const F=N.BarcodeFormat;
  const r=await B.scan({formats:[F.Ean13,F.Ean8,F.UpcA,F.UpcE,F.Code128,F.Code39,F.Code93,F.Itf,F.QrCode]});
  return (r&&r.barcodes&&r.barcodes[0]&&r.barcodes[0].rawValue)||null;
}
/* Chrome (वेब) में लाइव कैमरा — BarcodeDetector */
function webLiveScan(){
  return new Promise(async resolve=>{
    let stream=null,stop=false;
    const ov=document.createElement("div");ov.className="camov";
    ov.innerHTML=`<video playsinline muted></video><div class="camframe"></div><p>बारकोड को चौखटे में लाएँ — अपने-आप पढ़ लेगा</p><button class="big ghost">बंद करें</button>`;
    document.body.appendChild(ov);
    const end=v=>{stop=true;try{stream&&stream.getTracks().forEach(t=>t.stop())}catch(e){}ov.remove();resolve(v)};
    ov.querySelector("button").onclick=()=>end(null);
    try{
      stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:"environment",width:{ideal:1280}},audio:false});
      const v=ov.querySelector("video");v.srcObject=stream;await v.play();
      const bd=new BarcodeDetector({formats:["ean_13","ean_8","upc_a","upc_e","code_128","code_39","itf","qr_code"]});
      const tick=async()=>{if(stop)return;try{const r=await bd.detect(v);if(r&&r.length){end(r[0].rawValue);return}}catch(e){}setTimeout(tick,120)};tick();
    }catch(e){end(undefined)}
  });
}
SE.canLiveScan=()=>SE.isNative||("BarcodeDetector" in window&&!!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia));
/* null = बंद किया, undefined = यह फोन लाइव स्कैन नहीं कर सकता */
SE.scan=async function(){
  if(SE.isNative){try{return await nativeScan()}catch(e){const m=String(e&&e.message||"");if(/cancel/i.test(m))return null;throw e}}
  if("BarcodeDetector" in window)return webLiveScan();
  return undefined;
};

/* ---------- ब्लूटूथ थर्मल प्रिंटर (58/80mm, ESC/POS इमेज) ---------- */
SE.printer={
  get addr(){return ls.get("se_prn")||""},get name(){return ls.get("se_prn_n")||""},
  /* चौड़ाई डॉट में: 58mm=384, 80mm=576, 4 इंच (Xprinter XP-D4601B जैसे)=800 */
  get mm(){return ls.get("se_prn_w")||"58"},
  get width(){const m=this.mm;return m==="100"?800:m==="80"?576:384},
  get type(){return ls.get("se_prn_t")||(this.mm==="100"?"tspl":"escpos")},
  async list(){if(!SE.isNative)throw {msg:"प्रिंटर सिर्फ़ Android ऐप में जुड़ता है"};const r=await N.BtPrinter.list();return r.devices||[]},
  pick(addr,name,w,t){ls.set("se_prn",addr);ls.set("se_prn_n",name||addr);if(w)ls.set("se_prn_w",String(w));ls.set("se_prn_t",t||(String(w)==="100"?"tspl":"escpos"))},
};
function wrapLines(ctx,text,maxW){const words=String(text).split(" ");const out=[];let cur="";for(const w of words){const t=cur?cur+" "+w:w;if(ctx.measureText(t).width>maxW&&cur){out.push(cur);cur=w}else cur=t}if(cur)out.push(cur);return out}
/* कागज़ जैसी रसीद की तस्वीर — प्रिंट, PDF और WhatsApp तीनों में यही */
/* 🧾 छोटी पर्ची (विक्रम जी 27-11, docs/PARCHI-PROMPT): नाम · बिल नं+समय · सामान · कुल · बड़ा QR (रकम भरी) · धन्यवाद — बस */
SE.slimCanvas=function(b,o,widthPx){
  /* 28-11 (विक्रम जी): अंग्रेज़ी, सब बीच में (SBI रोल के किनारों पर नीला लोगो — दोनों ओर ~7% खाली), बड़े अक्षर, QR छोटा और बीच में */
  /* 28-11 (2): SBI रोल पर दाईं ओर लोगो ज़्यादा अंदर आता है → दाएँ 13% खाली, बाएँ 7.5% */
  const W=widthPx||SE.printer.width,k=W/384,fs=n=>Math.round(n*k),P=Math.round(W*0.075),PR=Math.round(W*0.13),CW=W-P-PR,MID=P+CW/2;
  const F='"Mukta","Noto Sans","Noto Sans Devanagari",sans-serif',FB='"Baloo 2","Mukta","Noto Sans",sans-serif';
  const c=document.createElement("canvas");c.width=W;c.height=4000;const x=c.getContext("2d");
  x.fillStyle="#fff";x.fillRect(0,0,W,c.height);x.fillStyle="#000";x.textBaseline="top";let y=fs(6);
  const font=(sz,w)=>{x.font=`${w||600} ${sz}px ${F}`};
  const C=(t,sz,w,fam)=>{x.font=`${w||600} ${sz}px ${fam||F}`;for(const ln of wrapLines(x,t,CW)){const tw=x.measureText(ln).width;x.fillText(ln,MID-tw/2,y);y+=Math.round(sz*1.22)}};
  const LR=(l,r,sz,w)=>{font(sz,w);const rw=x.measureText(r).width;x.fillText(l,P,y);x.fillText(r,W-PR-rw,y);y+=Math.round(sz*1.3)};
  const fit=(t,max)=>{if(x.measureText(t).width<=max)return t;while(t.length>1&&x.measureText(t+"…").width>max)t=t.slice(0,-1);return t+"…"};
  const DASH=()=>{y+=fs(3);for(let i=P;i<W-PR;i+=fs(9))x.fillRect(i,y,fs(5),Math.max(2,fs(2)));y+=fs(8)};
  const LINE=()=>{y+=fs(2);x.fillRect(P,y,CW,Math.max(2,fs(3)));y+=fs(8)};
  C("SABJI EXPRESS",fs(36),800,FB);y-=fs(4);
  C("Fresh Vegetables & Fruits",fs(15),600);y+=fs(4);
  LINE();
  const dt=String(o.date||"");LR("Bill: "+b.no,dt.replace(/(\d\d-\d\d-)\d\d(\d\d)/,"$1$2"),fs(17),700);
  DASH();
  /* सामान: नाम (अंग्रेज़ी) | मात्रा × भाव | रकम */
  const en=l=>{try{const it=l.id&&typeof item==="function"?item(l.id):null;return (window.SN&&SN.en&&(SN.en(it||l.name)))||l.name||""}catch(e){return l.name||""}};
  const unit=u=>u==="kg"?"kg":u==="g"?"g":u==="pc"||u==="nag"?"pc":u==="dozen"?"dz":(u||"");
  /* सामान (विक्रम जी 28-11): नाम = अंग्रेज़ी + हिंदी ("Banana केला"), मात्रा × भाव ठीक रकम के पास, बीच की खाली जगह नाम को */
  const sz=fs(19),c3=W-PR;font(sz,800);const amW=Math.max(x.measureText("₹0000").width,...(b.lines||[]).map(l=>x.measureText("₹"+r2(l.amt)).width));
  const c2=c3-amW-fs(10);/* मात्रा-भाव का दायाँ किनारा */
  font(fs(13),800);x.fillText("ITEM",P,y);{const t="QTY × RATE";x.fillText(t,c2-x.measureText(t).width,y)}{const t="AMT";x.fillText(t,c3-x.measureText(t).width,y)}y+=fs(19);
  (b.lines||[]).forEach(l=>{const am="₹"+r2(l.amt),q=(+l.qty%1?(+l.qty).toFixed(2).replace(/0$/,""):l.qty)+unit(l.unit)+(l.free?" free":"×"+r2(l.rate));
    font(sz,800);const aw=x.measureText(am).width;x.fillText(am,c3-aw,y);
    font(fs(16),600);const qw=x.measureText(q).width;x.fillText(q,c2-qw,y+fs(2));
    const e=en(l),hi=String(l.name||"").replace(/\s*\(.*\)/,"").trim(),room=c2-qw-P-fs(8);
    font(sz,700);const ew=x.measureText(e).width;
    if(e&&hi&&e!==hi&&ew<room){x.fillText(e,P,y);font(fs(17),600);x.fillText(fit(hi,room-ew-fs(6)),P+ew+fs(6),y+fs(1))}
    else{font(sz,700);x.fillText(fit(e||hi,room),P,y)}
    y+=Math.round(sz*1.38)});
  DASH();
  {font(fs(16),700);x.fillText((b.lines||[]).length+" item"+((b.lines||[]).length>1?"s":""),P,y+fs(12));
   x.font=`800 ${fs(34)}px ${FB}`;const t="TOTAL ₹"+r2(b.total),tw=x.measureText(t).width;x.fillText(t,W-PR-tw,y);y+=fs(42)}
  const p=b.pay;if(p&&o.paid!==false){const parts=[p.upi?"UPI ₹"+p.upi:"",p.cash?"Cash ₹"+p.cash:"",p.udhar?"Credit ₹"+p.udhar:""].filter(Boolean);if(parts.length)C((p.udhar&&!p.upi&&!p.cash?"":"✔ PAID · ")+parts.join(" · "),fs(17),800)}
  if(o.qr){LINE();C(o.qrLabel||"SCAN & PAY",fs(20),800);y+=fs(8);
    const s=Math.round(W*0.56);x.imageSmoothingEnabled=false;x.drawImage(o.qr,Math.round(MID-s/2),y,s,s);y+=s+fs(8);
    if(o.upi)C("UPI: "+o.upi,fs(14),600)}
  else LINE();
  y+=fs(2);C("Thank you! Visit again",fs(17),700);
  if(o.phone)C("Order: "+o.phone,fs(14),600);
  y+=fs(10);
  const out=document.createElement("canvas");out.width=W;out.height=Math.ceil(y);out.getContext("2d").drawImage(c,0,0);return out;
};
SE.receiptCanvas=function(b,o,widthPx){
  if(o&&o.slim)return SE.slimCanvas(b,o,widthPx);
  const W=widthPx||SE.printer.width,P=Math.round(W*0.03),F='"Mukta","Noto Sans Devanagari","Noto Sans",sans-serif',FB='"Baloo 2","Mukta","Noto Sans Devanagari",sans-serif';
  const k=W/384;const fs=n=>Math.round(n*k);
  const c=document.createElement("canvas");c.width=W;c.height=6000;const x=c.getContext("2d");
  x.fillStyle="#fff";x.fillRect(0,0,W,c.height);x.fillStyle="#000";x.textBaseline="top";
  let y=fs(8);
  const T=(t,sz,al,bold,fam)=>{x.font=`${bold?"800 ":"500 "}${sz}px ${fam||F}`;for(const ln of wrapLines(x,t,W-2*P)){const w=x.measureText(ln).width;x.fillText(ln,al==="c"?(W-w)/2:al==="r"?W-P-w:P,y);y+=Math.round(sz*1.3)}};
  const LR=(l,r,sz,bold)=>{x.font=`${bold?"800 ":"500 "}${sz}px ${F}`;const rw=x.measureText(r).width;x.fillText(l,P,y);x.fillText(r,W-P-rw,y);y+=Math.round(sz*1.35)};
  const DASH=()=>{y+=fs(3);for(let i=P;i<W-P;i+=fs(10))x.fillRect(i,y,fs(6),Math.max(1,fs(1.6)));y+=fs(7)};
  const LINE=()=>{y+=fs(3);x.fillRect(P,y,W-2*P,Math.max(2,fs(2)));y+=fs(7)};
  T("🥬 "+(o.shop||"सब्ज़ी एक्सप्रेस"),fs(30),"c",true,FB);
  if(o.tag)T(o.tag,fs(15),"c");
  if(o.addr)T(o.addr,fs(16),"c");
  if(o.phone)T("📞 ऑर्डर: "+o.phone,fs(16),"c");
  LINE();
  if(o.custTag){const h=fs(34);x.fillStyle="#000";if(o.vip){x.fillRect(P,y,W-2*P,h);x.fillStyle="#fff"}else{x.lineWidth=Math.max(2,fs(2));x.strokeRect(P,y,W-2*P,h)}
    x.font=`800 ${fs(20)}px ${FB}`;const tw=x.measureText(o.custTag).width;x.fillText(o.custTag,(W-tw)/2,y+fs(6));x.fillStyle="#000";y+=h+fs(8)}
  LR("बिल नं: "+b.no,"",fs(19),true);
  LR("तारीख: "+(o.date||""),"",fs(17));
  if((b.partyName&&b.partyName!=="VIP ग्राहक")||b.custPhone)LR("ग्राहक: "+(b.partyName||"")+(b.custPhone?" · "+b.custPhone:""),"",fs(17));
  DASH();
  // टेबल: क्र. | सामान | मात्रा | भाव | रकम
  const cS=P,cN=P+W*0.07,cQ=W*0.58,cR=W*0.765,cA=W-P,sz=fs(17);
  const row=(a,bn,q,r,am,bold)=>{x.font=`${bold?"800 ":"500 "}${sz}px ${F}`;const lines=wrapLines(x,bn,cQ-cN-fs(30));const h=Math.round(sz*1.32);
    x.fillText(a,cS,y);lines.forEach((ln,i)=>x.fillText(ln,cN,y+i*h));
    const rt=(t,xr)=>{const w=x.measureText(t).width;x.fillText(t,xr-w,y)};rt(q,cQ+fs(18));rt(r,cR+fs(14));rt(am,cA);y+=h*lines.length+fs(3)};
  row("क्र.","सामान","मात्रा","भाव","रकम",true);DASH();
  (b.lines||[]).forEach((l,i)=>row(String(i+1),window.SN?SN.withEn(l.name):l.name,o.fq(l.qty,l.unit).replace(" कि.ग्रा"," kg"),l.free?"मुफ्त":"₹"+l.rate,"₹"+l.amt));
  DASH();
  const sub=r2(b.sub!=null?b.sub:(b.lines||[]).reduce((a,l)=>a+(l.amt||0),0));
  if(b.disc){LR("जोड़",`₹${sub}`,fs(18));LR("छूट",`−₹${b.disc}`,fs(18))}
  {const ro=window.SF&&SF.roff?SF.roff(b):0;if(ro)LR("जोड़ ₹"+r2(b.sub!=null?b.sub:sub)+" · राउंड ऑफ",(ro>0?"+":"−")+"₹"+Math.abs(ro).toFixed(2),fs(14))}
  LR("कुल रकम",`₹${b.total}`,fs(30),true);
  if(b.pay&&o.paid!==false&&!o.stampL){const p=b.pay;const parts=[p.cash?"नकद ₹"+p.cash:"",p.upi?"UPI ₹"+p.upi:"",p.udhar?"उधार ₹"+p.udhar:""].filter(Boolean);if(parts.length)T("भुगतान: "+parts.join(" · "),fs(16),"l")}
  if(o.balance!=null)LR("खाते में कुल बाकी",`₹${o.balance}`,fs(18),true);
  if(o.qr||o.stampL){DASH();if(o.qr)T(o.qrLabel||"स्कैन करके भुगतान करें",fs(17),"c",true);
    const s=o.qr?Math.round(W*0.44):0,pad=fs(8),y0=y+pad,sideW=Math.round((W-2*P-s)/2)-fs(12);
    if(o.qr){x.imageSmoothingEnabled=false;x.drawImage(o.qr,(W-s)/2,y0,s,s);
      const bx=(W-s)/2-pad,by=y0-pad,bw=s+2*pad,r=fs(12);x.lineWidth=Math.max(3,fs(3.5));x.strokeStyle="#000";x.beginPath();x.moveTo(bx+r,by);x.arcTo(bx+bw,by,bx+bw,by+bw,r);x.arcTo(bx+bw,by+bw,bx,by+bw,r);x.arcTo(bx,by+bw,bx,by,r);x.arcTo(bx,by,bx+bw,by,r);x.closePath();x.stroke();
      x.font=`800 ${fs(13)}px ${F}`;const tg="UPI · स्कैन करें",tw=x.measureText(tg).width+fs(14);x.fillStyle="#000";x.fillRect((W-tw)/2,by-fs(9),tw,fs(18));x.fillStyle="#fff";x.fillText(tg,(W-tw)/2+fs(7),by-fs(8));x.fillStyle="#000"}
    const stamp=(st,x0,col)=>{if(!st)return;const L=[[st.l1,fs(19),800],[st.l2,fs(16),700],[st.l3,fs(13),500]].filter(l=>l[0]);
      const lh=L.map(l=>Math.round(l[1]*1.3));const h=lh.reduce((a,b)=>a+b,0)+fs(16);const by=y0+Math.max(0,((s||h)-h)/2);
      x.save();x.translate(x0+sideW/2,by+h/2);x.rotate(col==="l"?-0.06:0.06);x.lineWidth=Math.max(2,fs(2.5));x.strokeStyle="#000";
      const rr=(a,b,w,hh,r)=>{x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+hh,r);x.arcTo(a+w,b+hh,a,b+hh,r);x.arcTo(a,b+hh,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath();x.stroke()};
      rr(-sideW/2,-h/2,sideW,h,fs(10));x.lineWidth=Math.max(1,fs(1));rr(-sideW/2+fs(4),-h/2+fs(4),sideW-fs(8),h-fs(8),fs(7));
      let yy=-h/2+fs(8);L.forEach((l,k)=>{x.font=`${l[2]} ${l[1]}px ${F}`;for(const ln of wrapLines(x,l[0],sideW-fs(14)).slice(0,2)){const w=x.measureText(ln).width;x.fillStyle="#000";x.fillText(ln,-w/2,yy);yy+=lh[k]}});x.restore();
      return by+h};
    const e1=stamp(o.stampL,P,"l")||0,e2=stamp(o.stampR,W-P-sideW,"r")||0;
    y=Math.max(y0+s+pad,e1,e2)+fs(8);if(o.qr&&o.upi)T("UPI: "+o.upi,fs(14),"c")}
  const t=o.nutri!==false&&window.SN&&SN.ofBill(b);
  if(t){DASH();T("🥗 इस थैले में आपकी सेहत (लगभग)",fs(18),"c",true);
    const cells=SN.cells(t),half=(W-2*P)/2;x.font=`500 ${fs(15)}px ${F}`;
    for(let i=0;i<cells.length;i+=2){[cells[i],cells[i+1]].forEach((c,j)=>{if(!c)return;const x0=P+j*half;x.font=`500 ${fs(15)}px ${F}`;x.fillText(c[0]+" "+c[1],x0,y);
      x.font=`800 ${fs(15)}px ${F}`;const v=c[2],vw=x.measureText(v).width;x.fillText(v,x0+half-vw-(j?fs(4):fs(18)),y)});y+=Math.round(fs(15)*1.45)}
    const hl=SN.headline(t);if(hl){y+=fs(2);T(hl,fs(16),"c",true)}
    SN.top(t,2).forEach(it=>T("• "+it.name+" ("+it.en+"): "+it.why,fs(14),"l"));
    const ch=SN.cheer(t);if(ch)T(ch,fs(15),"c",true);
    T(SN.note,fs(12),"c")}
  DASH();
  if(o.phone){const y0=y;y+=fs(8);T("📲 घर बैठे ताज़ी सब्ज़ी मँगाएँ",fs(18),"c",true);T("WhatsApp या कॉल करें",fs(15),"c");T(o.phone,fs(28),"c",true,FB);y+=fs(4);
    x.lineWidth=Math.max(2,fs(2));x.strokeRect(P,y0,W-2*P,y-y0);y+=fs(8)}
  T("🙏 धन्यवाद! फिर पधारें",fs(19),"c",true);
  if(b.byName&&!o.stampR)T("बिलर: "+b.byName,fs(14),"c");
  y+=fs(24);
  const out=document.createElement("canvas");out.width=W;out.height=Math.ceil(y);out.getContext("2d").drawImage(c,0,0);return out;
};
const r2=n=>Math.round((+n||0)*100)/100;
function canvasToEscPos(cv){
  const W=cv.width,H=cv.height,bw=W>>3;const d=cv.getContext("2d").getImageData(0,0,W,H).data;
  /* ESC @ + FS . (चीनी अक्षर-मोड बंद) + ESC t 0 — मैनेजर ऐप जैसा; वरना कई Xprinter चित्र की जगह चीनी अक्षर छापते */
  /* पहले 1200 शून्य: पिछली छपाई बीच में टूटी हो और प्रिंटर अभी भी चित्र की बाइट माँग रहा हो तो ये उसे खाली लाइन से पूरा कर देते हैं
     (वरना हमारी पर्ची की बाइट "अक्षर" बनकर छपतीं); प्रिंटर सामान्य हालत में हो तो शून्य कुछ नहीं छापते */
  const parts=[new Uint8Array(1200),[0x1b,0x40,0x1c,0x2e,0x1b,0x74,0x00]];
  for(let y0=0;y0<H;y0+=24){
    const h=Math.min(24,H-y0);const blk=new Uint8Array(8+bw*h);
    blk.set([0x1d,0x76,0x30,0x00,bw&255,bw>>8,h&255,h>>8]);
    for(let yy=0;yy<h;yy++)for(let xb=0;xb<bw;xb++){let v=0;for(let bit=0;bit<8;bit++){const i=((y0+yy)*W+xb*8+bit)*4;const lum=d[i]*.3+d[i+1]*.59+d[i+2]*.11;if(lum<150&&d[i+3]>100)v|=0x80>>bit}blk[8+yy*bw+xb]=v}
    parts.push(blk);
  }
  parts.push([0x1b,0x64,0x04],[0x1d,0x56,0x42,0x00]);
  return toB64(parts);
}
function toB64(parts){let n=0;parts.forEach(p=>n+=p.length);const all=new Uint8Array(n);let o=0;parts.forEach(p=>{all.set(p,o);o+=p.length});
  let s="";for(let i=0;i<all.length;i+=0x8000)s+=String.fromCharCode.apply(null,all.subarray(i,i+0x8000));return btoa(s)}
/* TSPL (लेबल प्रिंटर, जैसे Xprinter XP-D4601B) — कोई भी तस्वीर छापो */
SE.tspl=function(cv,opt){
  opt=opt||{};const W=cv.width,H=cv.height,wb=Math.ceil(W/8);const d=cv.getContext("2d").getImageData(0,0,W,H).data;
  const inv=ls.get("se_linv")==="1";const bmp=new Uint8Array(wb*H);
  for(let y=0;y<H;y++)for(let xb=0;xb<wb;xb++){let v=0;for(let b=0;b<8;b++){const px=xb*8+b;let black=false;if(px<W){const i=(y*W+px)*4;black=(d[i]*.3+d[i+1]*.59+d[i+2]*.11)<150}
      const bit=inv?black:!black;if(bit)v|=0x80>>b}bmp[y*wb+xb]=v} // TSPL में 0 = काला डॉट
  const wmm=opt.wmm||Math.round(W/8),hmm=opt.hmm||Math.ceil(H/8);
  const enc=s=>new TextEncoder().encode(s);
  const head=enc(`SIZE ${wmm} mm,${hmm} mm\r\nGAP ${opt.gap!=null?opt.gap:(ls.get("se_lgap")||"2")} mm,0 mm\r\nDIRECTION 1\r\nREFERENCE 0,0\r\nDENSITY 10\r\nCLS\r\nBITMAP 0,0,${wb},${H},0,`);
  const tail=enc(`\r\nPRINT ${opt.copies||1},1\r\nEND\r\n`);
  return toB64([head,bmp,tail]);
};
SE.escpos=canvasToEscPos;
/* 28-11: छपाई की कतार — एक पूरी हो तब अगली; वही बिल 10 सेकंड में दोबारा (अपने-आप + 🖨️ साथ) तो दूसरी नहीं जाती */
SE._prnQ=Promise.resolve();SE._prnLast={};
SE.printReceipt=function(b,o){const k=(b&&b.no)||"";const now=Date.now();
  if(k&&SE._prnLast[k]&&now-SE._prnLast[k]<10000){return Promise.resolve("dup")}if(k)SE._prnLast[k]=now;
  const run=SE._prnQ.then(()=>SE._printReceipt(b,o));SE._prnQ=run.catch(()=>{});
  run.catch(()=>{if(k)delete SE._prnLast[k]});return run};
SE._printReceipt=async function(b,o){
  /* ⚡ 15-12: 2 इंच छोटी पर्ची = प्रिंटर के अपने अक्षर (se-fastprint.js) — न बने तो पुरानी तस्वीर */
  const fast=SE.isNative&&window.SFP&&SFP.data?SFP.data(b,o):null;
  const cv=fast?null:SE.receiptCanvas(b,o);
  if(SE.isNative){
    if(!SE.printer.addr)throw {code:"noprinter",msg:"पहले \"रेट व सेटिंग\" में प्रिंटर चुनें"};
    const data=fast||(SE.printer.type==="tspl"?SE.tspl(cv,{gap:0}):canvasToEscPos(cv));
    /* पक्का जुड़ना: पहली बार न जुड़े (प्रिंटर अभी जागा/दूर) तो 0.8 सेकंड बाद एक बार और */
    const why=e=>String((e&&(e.message||e.msg))||e||"");
    if(!N.BtPrinter||!N.BtPrinter.print)throw {code:"oldapk",msg:"🖨️ इस फोन के ऐप (APK) में प्रिंटर का हिस्सा नहीं — नया APK डालें (👤 → ऐप अपडेट करें के नीचे वाला लिंक)"};
    try{await N.BtPrinter.print({address:SE.printer.addr,data})}catch(e1){if(e1&&e1.code==="WRITE"){SE._prnErr=why(e1);throw {code:"bt",msg:why(e1)}}
      if(/not implemented|UNIMPLEMENTED/i.test(why(e1)))throw {code:"oldapk",msg:"🖨️ नया APK डालें — पुराने ऐप में यह प्रिंटर नहीं चलता"};
      if(/अनुमति नहीं मिली/.test(why(e1)))throw {code:"perm",msg:"🖨️ Bluetooth की अनुमति दें — फोन सेटिंग → ऐप → सब्ज़ी एक्सप्रेस → अनुमति → आस-पास के डिवाइस"};
      if(/BLUETOOTH_SCAN|SecurityException/i.test(why(e1)))throw {code:"oldapk",msg:"🖨️ नया APK डालें (28-11 वाला) — पुराने ऐप में छपाई यहीं अटकती है"};
      await new Promise(r=>setTimeout(r,1200));
      try{await N.BtPrinter.print({address:SE.printer.addr,data})}catch(e2){SE._prnErr=why(e2);throw {code:"bt",msg:why(e2)||"🖨️ प्रिंटर से नहीं जुड़ा"}}}
    SE._prnErr="";return "bt"}
  const url=cv.toDataURL("image/png");
  printHTMLWeb(`<!doctype html><html><head><meta charset="utf-8"><style>@page{size:${SE.printer.mm}mm auto;margin:0}body{margin:0}img{width:100%;display:block}</style></head><body><img src="${url}"></body></html>`);
  return "web";
};
/* सीधी बाइट (base64) प्रिंटर को — 🧪 QR जाँच जैसे कामों के लिए; बिल की कतार के पीछे ही */
SE.rawPrint=function(data){const run=SE._prnQ.then(async()=>{if(!SE.isNative||!N.BtPrinter||!N.BtPrinter.print)throw {msg:"प्रिंटर सिर्फ़ Android ऐप में"};
  if(!SE.printer.addr)throw {msg:"पहले प्रिंटर चुनें"};await N.BtPrinter.print({address:SE.printer.addr,data})});SE._prnQ=run.catch(()=>{});return run};
/* बिल PDF बनाकर ग्राहक के WhatsApp पर */
SE.shareReceipt=async function(b,o,phone,text){
  const cv=SE.receiptCanvas(b,o,768);const png=cv.toDataURL("image/png").split(",")[1];
  const name="SabjiExpress_"+String(b.no||"bill").replace(/[^A-Za-z0-9]/g,"");
  if(SE.isNative){
    try{await N.BtPrinter.shareFile({data:png,name,pdf:true,phone:phone||"",text:text||""});return "pdf"}
    catch(e){const m=String(e&&e.message||"");if(/not implemented|UNIMPLEMENTED/i.test(m))throw {code:"oldapk",msg:"PDF शेयर के लिए नई APK इंस्टॉल करें (लिंक वही है)"};throw e}
  }
  // वेब: फोन का शेयर (WhatsApp चुनें) — न चले तो फोटो डाउनलोड
  const blob=await new Promise(r=>cv.toBlob(r,"image/png"));const file=new File([blob],name+".png",{type:"image/png"});
  if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],text:text||""});return "share"}
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name+".png";document.body.appendChild(a);a.click();a.remove();
  return "download";
};
function printHTMLWeb(html){
  const f=document.createElement("iframe");f.style.cssText="position:fixed;right:0;bottom:0;width:0;height:0;border:0";document.body.appendChild(f);
  const d=f.contentWindow.document;d.open();d.write(html);d.close();
  const go=()=>{try{f.contentWindow.focus();f.contentWindow.print()}catch(e){}setTimeout(()=>f.remove(),60000)};
  const imgs=[...d.images];if(!imgs.length)setTimeout(go,300);else Promise.all(imgs.map(i=>i.complete?1:new Promise(r=>{i.onload=i.onerror=r}))).then(()=>setTimeout(go,200));
}
/* A4 रिपोर्ट — प्रिंट या PDF सेव */
SE.printA4=async function(title,bodyHTML){
  const html=`<!doctype html><html lang="hi"><head><meta charset="utf-8"><title>${esc(title)}</title><style>
  @page{size:A4;margin:14mm}body{font-family:"Noto Sans Devanagari","Noto Sans",sans-serif;color:#111;font-size:15px;line-height:1.45}
  h1{font-size:24px;margin:0 0 2px}h2,h3{font-size:18px;margin:14px 0 6px}.sub{color:#555;margin:0 0 12px}
  table{width:100%;border-collapse:collapse;margin:6px 0 12px}th,td{border:1px solid #bbb;padding:5px 7px;text-align:left;vertical-align:top}th{background:#eef5ee}
  td.r,th.r{text-align:right}.tot td{font-weight:700;background:#f6f6f6}button,input,select,.noprint{display:none!important}
  </style></head><body><h1>🥬 सब्ज़ी एक्सप्रेस</h1><p class="sub">${esc(title)} · छपा: ${new Date().toLocaleString("hi-IN")}</p>${bodyHTML}</body></html>`;
  if(SE.isNative){await N.BtPrinter.printHtml({html,name:title});return}
  printHTMLWeb(html);
};

/* 🔐 ज़िप का SHA-256 (Capgo 8.5x इसके बिना डाउनलोड नहीं करता)। version.json में हो तो वही, नहीं तो खुद फ़ाइल लाकर गिनो।
   साथ में जाँच: फ़ाइल मिली? (HTTP, आकार, सच में ज़िप "PK") — ताकि ग़लती का असली कारण दिखे। */
SE._zipCk=async function(v,url,D){if(v&&v.checksum&&!D)return v.checksum;
  try{const r=await fetch(url+(url.includes("?")?"&":"?")+"ck="+Date.now(),{cache:"no-store"});const b=new Uint8Array(await r.arrayBuffer());
    const h=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b))).map(x=>x.toString(16).padStart(2,"0")).join("");
    if(D)D.probe="HTTP "+r.status+" · "+Math.round(b.length/1024)+" KB · "+(b[0]===80&&b[1]===75?"ज़िप ✓":"ज़िप नहीं ✗")+(v&&v.checksum?" · checksum "+(v.checksum===h?"✓":"✗ अलग"):"");
    return r.ok?((v&&v.checksum)||h):(v&&v.checksum)||""}catch(e){if(D)D.probe="फ़ाइल नहीं आई: "+String(e.message||e).slice(0,80);return (v&&v.checksum)||""}};
/* ---------- अपने-आप अपडेट (APK दोबारा नहीं भेजनी पड़ेगी) ----------
   🩹 07-11-2026 सुधार: पहले "मैं ठीक चल रहा हूँ" (notifyAppReady) सिर्फ़ लॉगिन के 4 सेकंड बाद बोला जाता था।
   Capgo 15 सेकंड में यह न सुने तो नया संस्करण "खराब" मानकर पुराना वापस लगा देता है (rollback) — इसी से
   "अपडेट दबाया पर लगा नहीं" होता था। अब ऐप खुलते ही बोलते हैं, लॉगिन से पहले भी जाँचते हैं,
   और अगली बार खुलने पर पक्का करते हैं कि नया संस्करण सच में लगा (न लगे तो साफ़ बताकर दोबारा)। */
const _U=()=>SE.isNative&&N.CapacitorUpdater;
if(_U()){try{N.CapacitorUpdater.notifyAppReady().catch(()=>{})}catch(e){}
  document.addEventListener("DOMContentLoaded",()=>{try{N.CapacitorUpdater.notifyAppReady().catch(()=>{})}catch(e){}})}
/* पिछली बार कौन-सा संस्करण लगाने चले थे — लगा या वापस हो गया? */
SE.updInfo=(()=>{try{const o=JSON.parse(ls.get("se_upd_try")||"null");if(!o||!o.v)return null;ls.set("se_upd_try","");
  if(o.v===SE.version)return {ok:true,v:o.v};if(Date.now()-(+o.ts||0)<30*60000)return {ok:false,v:o.v,from:SE.version};}catch(e){}return null})();
const _markTry=v=>ls.set("se_upd_try",JSON.stringify({v,ts:Date.now(),from:SE.version}));
/* अटका/खराब बंडल हटाओ ताकि दोबारा साफ़ डाउनलोड हो */
async function _dropBundles(U,ver){try{const l=await U.list();for(const x of (l.bundles||[]))if(x.version===ver||x.status==="error")try{await U.delete({id:x.id})}catch(e){}}catch(e){}}
SE.checkUpdate=async function(toast){
  if(!_U()||!CFG.updateUrl)return;
  const U=N.CapacitorUpdater;
  try{await U.notifyAppReady()}catch(e){}
  if(toast&&SE.updInfo){const I=SE.updInfo;SE.updInfo=null;
    if(I.ok)toast("✅ अपडेट लग गया — संस्करण "+I.v);
    else{toast("⚠ पिछला अपडेट ("+I.v+") नहीं लगा — फिर से ला रहे हैं");ls.set("se_upd_ready","");await _dropBundles(U,I.v)}}
  if(SE._chk)return;SE._chk=1;
  try{
    const r=await fetch(CFG.updateUrl.replace(/\/?$/,"/")+"update/version.json?t="+Date.now(),{cache:"no-store"});
    if(!r.ok)return;const v=await r.json();
    if(!v||!v.version||v.version===SE.version)return;
    if(v.minNative&&+v.minNative>+(window.SE_NATIVE_MIN||1)){toast&&toast("नई APK आई है — विक्रम जी से नया ऐप लें");return}
    const pend=ls.get("se_upd_ready");
    let b;
    if(pend===v.version){try{const l=await U.list();b=(l.bundles||[]).find(x=>x.version===v.version&&x.status!=="error")}catch(e){}}
    // पिछली बार डाउनलोड हो चुका — ऐप खुलते ही (कोई बिल चालू न हो तो) तुरंत लगा दो
    if(b&&!SE._busy()){toast&&toast("✨ नया अपडेट "+v.version+" लग रहा है…");try{_markTry(v.version);await U.set({id:b.id});return}catch(e){}}
    if(!b){const zu=new URL(v.url,CFG.updateUrl.replace(/\/?$/,"/")).href;b=await U.download({url:zu,version:v.version,checksum:await SE._zipCk(v,zu)});ls.set("se_upd_ready",v.version)}
    SE._pendingBundle=b;
    toast&&toast("✨ नया अपडेट "+v.version+" आ गया — ऐप बंद करके खोलते ही लग जाएगा");
    if(!SE._asl){SE._asl=1;N.App.addListener("appStateChange",async s=>{if(!s.isActive&&SE._pendingBundle&&!SE._busy()){try{_markTry(SE._pendingBundle.version||"");await U.set({id:SE._pendingBundle.id})}catch(e){}}})}
  }catch(e){}finally{SE._chk=0}
};
/* लॉगिन का इंतज़ार किए बिना भी जाँचो (लॉगिन पन्ने पर अटका पुराना ऐप भी नया हो जाए) */
if(_U())setTimeout(()=>SE.checkUpdate(),6000);
SE._busy=()=>false;
/* 🔄 अपने-आप अपडेट (177 MH से, 13-11-2026): ऐप खुला रहे तब भी हर 30 मिनट और फोन पर वापस आते ही जाँच;
   अपडेट उतर चुका हो और कोई बिल चालू न हो तो खुद लग जाता है — बटन दबाने की ज़रूरत नहीं */
SE.autoUpdateLoop=function(toast){if(SE._loop)return;SE._loop=1;
  const go=async()=>{if(!_U())return;if(SE._pendingBundle&&!SE._busy()){try{toast&&toast("✨ नया अपडेट लग रहा है — ऐप 2 सेकंड में दोबारा खुलेगा");await new Promise(r=>setTimeout(r,1800));if(SE._busy())return;_markTry(SE._pendingBundle.version||"");await N.CapacitorUpdater.set({id:SE._pendingBundle.id})}catch(e){}return}SE.checkUpdate(toast)};
  setInterval(()=>{if(document.visibilityState==="visible")go()},30*60000);
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&Date.now()-(SE._lastChk||0)>10*60000){SE._lastChk=Date.now();go()}})};
/* 🔄 "ऐप अपडेट करें" बटन (177 MH से, 27-11-2026): जाँचो → डाउनलोड (प्रतिशत) → लगाओ → ऐप दोबारा खुले; न लगे तो असली कारण + पूरा नया APK का लिंक */
SE.latest=async function(){const r=await fetch(CFG.updateUrl.replace(/\/?$/,"/")+"update/version.json?t="+Date.now(),{cache:"no-store"});if(!r.ok)throw new Error("सर्वर "+r.status);return r.json()};
SE.updateNow=async function(say){
  say=say||(()=>{});
  if(!CFG.updateUrl){say("अपडेट का पता सेट नहीं है","bad");return}
  if(!navigator.onLine){say("इंटरनेट बंद है — चालू करके दोबारा दबाएँ","bad");return}
  say("🔍 नया संस्करण देख रहे हैं…");
  let v;try{v=await SE.latest()}catch(e){say("GitHub से जवाब नहीं आया — थोड़ी देर बाद दबाएँ","bad");return}
  if(!v||!v.version){say("संस्करण नहीं मिला","bad");return}
  if(v.version===SE.version){say("✅ ऐप पूरा नया है — संस्करण "+SE.version,"ok");return}
  if(SE.isNative&&v.minNative&&+v.minNative>+(window.SE_NATIVE_MIN||1)){say("नई APK चाहिए — नीचे के बटन से नया ऐप (sabji-express.apk) डाउनलोड करके इंस्टॉल करें","bad");return}
  if(SE.isNative&&N.CapacitorUpdater){const U=N.CapacitorUpdater;let h=null;
    try{h=await U.addListener("download",e=>{const pc=Math.round(+e.percent||0);say("⬇️ नया संस्करण "+v.version+" आ रहा है… "+pc+"%","busy",pc)})}catch(e){}
    /* 🩺 हर कदम का असली कारण पकड़ो (पहले सिर्फ़ "नेटवर्क" लिखा आता था) — Sentry में भी जाता है */
    const D={to:v.version,from:SE.version,steps:[]};const st=(k,e)=>D.steps.push(k+(e?": "+String(e.message||e.code||e).slice(0,160):""));
    try{try{const pv=await U.getPluginVersion();D.plugin=pv&&pv.version}catch(e){}try{const c=await U.current();D.cur=c&&c.bundle&&c.bundle.version;D.native=c&&c.native}catch(e){}
      try{if(U.getFailedUpdate){const f=await U.getFailedUpdate();if(f)D.failed=JSON.stringify(f).slice(0,200)}}catch(e){}
      let b=null;try{const l=await U.list();D.list=(l.bundles||[]).map(x=>x.version+":"+x.status).join(",").slice(0,200);b=(l.bundles||[]).find(x=>x.version===v.version&&x.status!=="error")}catch(e){st("list",e)}
      if(!b)await _dropBundles(U,v.version);
      if(!b){const base=new URL(v.url,CFG.updateUrl.replace(/\/?$/,"/")).href;D.url=base;
        const ck=await SE._zipCk(v,base,D);D.ck=ck?ck.slice(0,12):"";
        try{b=await U.download({url:base,version:v.version,checksum:ck});st("download-1 ok")}
        catch(e1){st("download-1",e1);say("⬇️ दोबारा कोशिश… (नेटवर्क धीमा)","busy",0);await _dropBundles(U,v.version);
          await new Promise(r=>setTimeout(r,2500));
          /* दूसरी बार अलग नाम से (पिछला अधूरा/खराब बंडल उसी नाम से अटका न रहे) */
          try{b=await U.download({url:base+"?t="+Date.now(),version:v.version+"-r"+Date.now().toString(36).slice(-4),checksum:ck});st("download-2 ok")}catch(e2){st("download-2",e2);throw e2}}}
      try{h&&h.remove()}catch(e){}
      say("✨ लग रहा है — ऐप 2 सेकंड में दोबारा खुलेगा","ok",100);try{SE.beforeUpdate&&SE.beforeUpdate()}catch(e){}
      await new Promise(r=>setTimeout(r,900));_markTry(v.version);try{await U.set({id:b.id})}catch(e3){st("set",e3);throw e3}
    }catch(e){try{h&&h.remove()}catch(x){}const why=(D.steps.filter(x=>!/ ok$/.test(x)).pop()||String(e.message||e).slice(0,120)).replace(/\?t=\d+/,"")+(D.probe?" · फ़ाइल: "+D.probe:"");
      try{window.SEW&&SEW.report("OTA अपडेट नहीं हुआ: "+why,D)}catch(x){}try{ls.set("se_upd_diag",JSON.stringify({...D,ts:Date.now()}))}catch(x){}
      say("अपडेट नहीं हुआ — कारण: "+why+" · 1 मिनट बाद दोबारा दबाएँ, या नीचे से पूरा नया ऐप लें","bad");
      const bx=document.querySelector(".updbox");if(bx&&!bx.querySelector(".apkl")){const a2=document.createElement("a");a2.className="big ghost apkl";a2.style.cssText="display:block;text-align:center;text-decoration:none;margin-top:8px";a2.href="https://github.com/177mhwcanteen-cyber/sabji-express-app/releases/latest/download/sabji-express.apk";a2.target="_blank";a2.rel="noopener";a2.textContent="📲 पूरा नया ऐप (APK) डाउनलोड करें — डेटा सुरक्षित रहेगा";bx.appendChild(a2)}}
    return}
  // वेब (Chrome): पुराना कैश हटाकर नया पेज
  say("✨ नया संस्करण "+v.version+" लग रहा है…","ok",100);try{SE.beforeUpdate&&SE.beforeUpdate()}catch(e){}
  try{if(navigator.serviceWorker){const rs=await navigator.serviceWorker.getRegistrations();await Promise.all(rs.map(r=>r.unregister()))}if(window.caches){const ks=await caches.keys();await Promise.all(ks.map(k=>caches.delete(k)))}}catch(e){}
  location.replace(location.pathname+"?v="+encodeURIComponent(v.version));
};
SE.applyUpdateNow=async()=>{if(SE._pendingBundle)try{_markTry(SE._pendingBundle.version||"");await N.CapacitorUpdater.set({id:SE._pendingBundle.id})}catch(e){}};

/* वेब (Chrome) के लिए ऑफ़लाइन कैश */
if(!SE.isNative&&"serviceWorker" in navigator&&location.protocol==="https:"){window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}))}
})();
