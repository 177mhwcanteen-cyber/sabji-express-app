/* ⏰📊 GTK — गल्ला-सायरन + पहरा-लॉग + Apache ECharts पहरा-चार्ट (विक्रम जी, 02-12-2026)
   ⚠ यह फ़ाइल दोनों रिपो (177-MH- और sabji-express-app) में एक जैसी है — सुधार करें तो दोनों में कॉपी करें।
   पूरा ब्योरा: 177 रिपो docs/गल्ला-सायरन-चार्ट-और-2इंच-प्रॉम्प्ट-02-12.txt
   ऐप का जुड़ाव GTK.use({app, counts(d), countsAsync(d), openCount(), canRing(), sirenOn(), wins(), who()}) से।
   पहरा-लॉग: days/<d>/meta/gtrk {log:[{ev,ts,h,by,u,snd}]} — सिर्फ़ arrayUnion (पुरानी लाइन कभी नहीं बदलती)। */
(function(){
"use strict";
if(window.GTK)return;
const G=window.GTK={A:{},_c:{}};
const LS={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const hh=h=>{h=((h%24)+24)%24;const a=h%12||12;return a+(h<12?" AM":" PM")};
const tm=ts=>{const d=new Date(ts);let H=d.getHours(),M=d.getMinutes();return (H%12||12)+":"+String(M).padStart(2,"0")+(H<12?" am":" pm")};
const rs=v=>"₹"+Math.round(+v||0).toLocaleString("en-IN");
const day=d=>{d=d||new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
const addDay=(d,n)=>{const x=new Date(d+"T12:00:00");x.setDate(x.getDate()+n);return day(x)};
const hStart=(d,h)=>new Date(d+"T00:00:00").getTime()+h*36e5;
const S_=()=>typeof S!=="undefined"?S:(window.__S__||{});
G.hh=hh;G.day=day;

/* ---------- ऐप से जुड़ाव ---------- */
G.use=function(a){G.A={...G.A,...a};return G};
G.wins=()=>{try{const w=G.A.wins&&G.A.wins();if(Array.isArray(w)&&w.length)return w}catch(e){}return [[9,14],[17,21]]};
G.hours=()=>{const o=[];G.wins().forEach(([f,t])=>{for(let h=f;h<t;h++)if(!o.includes(h))o.push(h)});return o.sort((a,b)=>a-b)};

/* ================= 🔊 आवाज़ें (WebAudio — कोई फ़ाइल नहीं) ================= */
G.SOUNDS=[["siren","🚨 सायरन"],["police","🚓 पुलिस हॉर्न"],["alarm","⏰ अलार्म घड़ी"],["bell","🔔 मंदिर घंटी"],["beep","📟 बीप-बीप"],["whistle","😗 सीटी"],["dhol","🥁 ढोल"],["chime","🎐 मीठी धुन"]];
G.snd=()=>{const v=LS.get("gtk_snd");return G.SOUNDS.some(s=>s[0]===v)?v:"siren"};
let AC=null,loopT=0,stopT=0,master=null;
const ctx=()=>{try{if(!AC){const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;AC=new C()}if(AC.state==="suspended")AC.resume();return AC}catch(e){return null}};
document.addEventListener("pointerdown",()=>{try{if(AC&&AC.state==="suspended")AC.resume()}catch(e){}},{passive:true});
function tone(t0,dur,f,type,vol,f2){const a=AC,o=a.createOscillator(),g=a.createGain();o.type=type||"sine";o.frequency.setValueAtTime(f,t0);if(f2)o.frequency.linearRampToValueAtTime(f2,t0+dur);
  g.gain.setValueAtTime(0.0001,t0);g.gain.exponentialRampToValueAtTime(vol||.5,t0+.02);g.gain.exponentialRampToValueAtTime(0.0001,t0+dur);o.connect(g);g.connect(master);o.start(t0);o.stop(t0+dur+.05)}
function noise(t0,dur,vol){const a=AC,b=a.createBuffer(1,Math.ceil(a.sampleRate*dur),a.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length);
  const s=a.createBufferSource(),g=a.createGain(),f=a.createBiquadFilter();f.type="lowpass";f.frequency.value=900;s.buffer=b;g.gain.value=vol||.4;s.connect(f);f.connect(g);g.connect(master);s.start(t0)}
/* हर पैटर्न: एक चक्कर (सेकंड) + उस चक्कर के सुर */
const PAT={
  siren:[1.6,t=>{tone(t,.8,620,"sawtooth",.35,1250);tone(t+.8,.8,1250,"sawtooth",.35,620)}],
  police:[1.2,t=>{tone(t,.55,740,"square",.25);tone(t+.6,.55,988,"square",.25)}],
  alarm:[1.0,t=>{for(let i=0;i<4;i++)tone(t+i*.12,.08,1050,"square",.3)}],
  bell:[1.5,t=>{tone(t,1.4,880,"sine",.55);tone(t,1.1,1760,"sine",.18);tone(t,.9,2640,"sine",.08)}],
  beep:[.8,t=>{tone(t,.12,1500,"triangle",.5);tone(t+.22,.12,1500,"triangle",.5)}],
  whistle:[1.3,t=>{tone(t,.35,2100,"sine",.4,2500);tone(t+.5,.6,2500,"sine",.4,1900)}],
  dhol:[.9,t=>{tone(t,.3,95,"sine",.9,55);noise(t,.08,.3);tone(t+.45,.25,140,"sine",.7,80);tone(t+.68,.25,140,"sine",.7,80)}],
  chime:[1.6,t=>{[523,659,784,1047].forEach((f,i)=>tone(t+i*.18,.7,f,"sine",.35))}]
};
G.play=function(kind,secs){G.stop();const a=ctx();if(!a)return false;kind=PAT[kind]?kind:G.snd();master=a.createGain();master.gain.value=.9;master.connect(a.destination);
  const [per,fn]=PAT[kind];let next=a.currentTime+.05;const sch=()=>{try{while(next<a.currentTime+.6){fn(next);next+=per}}catch(e){}};sch();loopT=setInterval(sch,200);
  try{navigator.vibrate&&navigator.vibrate([400,200,400,200,400])}catch(e){}
  stopT=setTimeout(G.stop,(secs||3)*1000);return true};
G.stop=function(){clearInterval(loopT);clearTimeout(stopT);loopT=stopT=0;try{if(master){master.gain.setValueAtTime(0,AC.currentTime);master.disconnect()}}catch(e){}master=null;try{navigator.vibrate&&navigator.vibrate(0)}catch(e){}};
G.sndHTML=function(){const s=G.snd();return `<div class="gtk-snd"><span>🔊 मेरी घंटी की आवाज़:</span>${G.SOUNDS.map(([k,v])=>`<button type="button" class="chip" data-gtksnd="${k}" aria-pressed="${s===k}">${v}</button>`).join("")}</div>`};

/* ================= 📝 पहरा-लॉग ================= */
G.log=function(ev,o){o=o||{};const s=S_();const e={ev,ts:o.ts||Date.now(),h:o.h!=null?o.h:new Date().getHours(),by:(G.A.who&&G.A.who())||"",u:s.uid||"",...(o.snd?{snd:o.snd}:{})};
  const d=o.d||day();const c=G._c[d];if(c){c.log.push(e)}
  try{if(s.demo||!s.db){(G._demo||(G._demo={}))[d]=((G._demo||{})[d]||[]).concat([e]);return Promise.resolve(e)}
    return s.db.doc("days/"+d+"/meta/gtrk").set({log:firebase.firestore.FieldValue.arrayUnion(e),ts:e.ts},{merge:true}).then(()=>e).catch(()=>e)}catch(x){return Promise.resolve(e)}};
G.load=async function(d,fresh){const c=G._c[d];if(c&&!fresh&&Date.now()-c.t<60000)return c.log;const s=S_();let log=[];
  try{if(s.demo||!s.db)log=((G._demo||{})[d]||[]).slice();else{const x=await s.db.doc("days/"+d+"/meta/gtrk").get();log=(x.exists&&x.data().log)||[]}}catch(e){log=c?c.log:[]}
  G._c[d]={t:Date.now(),log:log.slice()};return G._c[d].log};

/* ================= 🧮 हर घंटे का हाल ================= */
/* counts = [{ts, amt, by, exp?, diff?}] (open/count/close सब) */
G.rows=function(d,log,counts,hours){hours=hours||G.hours();const now=Date.now(),isT=d===day(),H=new Date().getHours();
  const C=(counts||[]).filter(c=>c&&c.ts).slice().sort((a,b)=>a.ts-b.ts),L=(log||[]).slice().sort((a,b)=>a.ts-b.ts);
  const used=new Set();/* एक गिनती एक ही घंटी का जवाब — 9 की घंटी का जवाब 10:40 तक (टालकर), उसके बाद वह घंटा छूटा */
  return hours.map(h=>{const s0=hStart(d,h),s1=s0+36e5;const R=L.filter(e=>e.h===h);const rings=R.filter(e=>e.ev==="ring");
    const r0=rings.length?rings[0].ts:null,snz=R.filter(e=>e.ev==="snz").length,nores=R.filter(e=>e.ev==="nores").length;
    let cnt=C.find(c=>c.ts>=s0&&c.ts<s1&&(!r0||c.ts<r0))||null,self=!!cnt;
    if(!cnt&&r0)cnt=C.find(c=>c.ts>=r0&&c.ts<s1+40*60000&&!used.has(c))||null;
    if(!cnt&&!r0)cnt=C.find(c=>c.ts>=s0&&c.ts<s1)||null;
    if(cnt)used.add(cnt);
    const delay=cnt&&r0&&!self?Math.max(0,Math.round((cnt.ts-r0)/60000)):cnt?0:null;
    let st;if(cnt)st=self?"self":delay<=10?"ok":delay<=30?"late":"vlate";
    else if(!isT||s1<=now)st=d>day()?"later":"miss";else if(s0<=now)st="now";else st="later";
    return {h,r0,rings:rings.length,snz,nores,cnt,delay,st,who:cnt?cnt.by:(rings[0]&&rings[0].by)||""}})};
G.sum=function(rows){const k={self:0,ok:0,late:0,vlate:0,miss:0,now:0,later:0};let snz=0,nores=0;rows.forEach(r=>{k[r.st]++;snz+=r.snz;nores+=r.nores});
  const due=rows.filter(r=>r.st!=="later"&&r.st!=="now").length,good=k.self+k.ok;return {...k,snz,nores,due,good,pct:due?Math.round(good/due*100):null}};

/* ================= 📊 Apache ECharts (सिर्फ़ मालिक की स्क्रीन पर, ज़रूरत पड़ने पर लोड) ================= */
G.ec=function(){if(window.echarts)return Promise.resolve(window.echarts);if(G._ecP)return G._ecP;
  G._ecP=new Promise((ok,no)=>{const sc=document.createElement("script");sc.src=(G.A.libBase||"lib/")+"echarts.min.js";sc.async=true;sc.onload=()=>window.echarts?ok(window.echarts):no(new Error("echarts"));sc.onerror=()=>{G._ecP=null;no(new Error("echarts load"))};document.head.appendChild(sc)});return G._ecP};
const COL={self:"#0f766e",ok:"#1e3a8a",late:"#f97316",vlate:"#dc2626",miss:"#dc2626",now:"#fbbf24",later:"#e5e7eb"};
const LBL={self:"★ खुद गिना",ok:"समय पर",late:"देर (10–30 मि.)",vlate:"बहुत देर (30+ मि.)",miss:"✗ छूटा",now:"अभी",later:"आगे"};
G.COL=COL;G.LBL=LBL;
const inst=el=>{const e=window.echarts;let c=e.getInstanceByDom(el);if(!c){c=e.init(el,null,{renderer:"canvas"});if(!G._ro){G._ro=new ResizeObserver(es=>es.forEach(x=>{try{const i=e.getInstanceByDom(x.target);i&&i.resize()}catch(_){}}))}G._ro.observe(el)}return c};
G.draw=async function(el,rows,own){if(!el)return;try{await G.ec()}catch(e){el.innerHTML='<p class="note" style="margin:6px">चार्ट लोड नहीं हुआ — ऐप अपडेट करें</p>';return}
  const c=inst(el),X=rows.map(r=>hh(r.h).replace(" ","\n")),MAXD=60;
  const bar=rows.map(r=>{const miss=r.st==="miss",v=r.cnt?(r.st==="self"?2:Math.min(r.delay,MAXD)):miss?MAXD:r.st==="now"?Math.min(MAXD,Math.max(1,Math.round((Date.now()-(r.r0||hStart(day(),r.h)))/60000))):0;
    return {value:v,itemStyle:{color:COL[r.st],borderRadius:[5,5,0,0],opacity:r.st==="later"?.35:1,decal:miss?{symbol:"rect",dashArrayX:[1,0],dashArrayY:[3,4],rotation:-.6,color:"rgba(255,255,255,.45)"}:undefined},r}});
  const amt=rows.map(r=>r.cnt&&r.cnt.amt!=null?Math.round(+r.cnt.amt):null);
  const snz=rows.map((r,i)=>r.snz?{value:[i,Math.min(MAXD,bar[i].value)+6],symbolSize:12+r.snz*5,r}:null).filter(Boolean);
  c.setOption({animationDuration:500,textStyle:{fontFamily:'"Mukta","Baloo 2",sans-serif'},
    grid:{left:34,right:own?46:12,top:28,bottom:44},
    legend:{top:0,itemWidth:12,itemHeight:8,textStyle:{fontSize:11},data:["जवाब में देर (मिनट)","टाला (⏰)"].concat(own?["गिना ₹"]:[])},
    tooltip:{trigger:"axis",confine:true,axisPointer:{type:"shadow"},formatter:ps=>{const r=rows[ps[0].dataIndex];if(!r)return "";
      const L=[`<b>${hh(r.h)}</b> — ${LBL[r.st]}`];if(r.r0)L.push("🚨 सायरन: "+tm(r.r0)+(r.rings>1?` (${r.rings} बार)`:""));
      if(r.snz)L.push("⏰ टाला: "+r.snz+" बार");if(r.nores)L.push("🔕 जवाब नहीं: "+r.nores+" बार");
      if(r.cnt)L.push("💵 गिना: "+tm(r.cnt.ts)+(r.cnt.by?" · "+esc(r.cnt.by):"")+(r.delay!=null&&r.st!=="self"?" · "+r.delay+" मि. बाद":""));
      if(own&&r.cnt&&r.cnt.amt!=null)L.push("गल्ले में "+rs(r.cnt.amt)+(r.cnt.diff!=null&&Math.abs(r.cnt.diff)>1?` · <b style="color:${r.cnt.diff<0?"#dc2626":"#1e3a8a"}">${r.cnt.diff<0?"कम ":"ज़्यादा "}${rs(Math.abs(r.cnt.diff))}</b>`:""));
      return L.join("<br>")}},
    xAxis:{type:"category",data:X,axisTick:{show:false},axisLabel:{fontSize:10,interval:0,lineHeight:12}},
    yAxis:[{type:"value",max:MAXD+12,interval:15,name:"मिनट",nameTextStyle:{fontSize:10,padding:[0,0,0,-20]},axisLabel:{fontSize:10,formatter:v=>v>MAXD?"":v},splitLine:{lineStyle:{type:"dashed",color:"#e5e7eb"}}},
      ...(own?[{type:"value",position:"right",axisLabel:{fontSize:10,formatter:v=>v>=1000?Math.round(v/100)/10+"k":v},splitLine:{show:false}}]:[])],
    series:[{name:"जवाब में देर (मिनट)",type:"bar",barMaxWidth:26,data:bar,
        label:{show:true,position:"top",fontSize:10,fontWeight:700,formatter:p=>{const r=p.data.r;return r.st==="miss"?"✗":r.st==="self"?"★":r.cnt?r.delay+"":r.st==="now"?"…":""}},
        markLine:{silent:true,symbol:"none",lineStyle:{color:"#0f766e",type:"dashed"},label:{formatter:"10 मि.",fontSize:9,position:"insideEndTop"},data:[{yAxis:10}]}},
      {name:"टाला (⏰)",type:"scatter",symbol:"circle",itemStyle:{color:"#f59e0b",borderColor:"#fff",borderWidth:2},data:snz,label:{show:true,formatter:p=>"⏰"+p.data.r.snz,fontSize:9,color:"#7c2d12",position:"top"},z:5},
      ...(own?[{name:"गिना ₹",type:"line",yAxisIndex:1,data:amt,connectNulls:true,smooth:true,symbol:"circle",symbolSize:6,lineStyle:{width:2,color:"#7c3aed"},itemStyle:{color:"#7c3aed"}}]:[])]},true)};
G.draw7=async function(el,days){if(!el)return;try{await G.ec()}catch(e){return}const c=inst(el);const K=["self","ok","late","vlate","miss"];
  c.setOption({textStyle:{fontFamily:'"Mukta","Baloo 2",sans-serif'},grid:{left:30,right:10,top:30,bottom:30},legend:{top:0,itemWidth:10,itemHeight:8,textStyle:{fontSize:10}},
    tooltip:{trigger:"axis",confine:true,axisPointer:{type:"shadow"},formatter:ps=>{const x=days[ps[0].dataIndex];return `<b>${x.lbl}</b>`+ps.map(p=>p.value?`<br>${p.marker}${p.seriesName}: ${p.value}`:"").join("")+(x.s.snz?`<br>⏰ टाला ${x.s.snz} बार`:"")+(x.s.none?"<br>इस दिन का डेटा नहीं":"")+(x.s.pct!=null?`<br><b>${x.s.pct}% समय पर</b>`:"")}},
    xAxis:{type:"category",data:days.map(x=>x.lbl),axisLabel:{fontSize:10}},yAxis:{type:"value",minInterval:1,axisLabel:{fontSize:10},name:"घंटे",nameTextStyle:{fontSize:10}},
    series:K.map(k=>({name:LBL[k],type:"bar",stack:"a",barMaxWidth:28,itemStyle:{color:COL[k]},data:days.map(x=>x.s[k]||0),
      label:k==="miss"?{show:true,position:"top",fontSize:10,fontWeight:700,formatter:p=>{const s=days[p.dataIndex].s;return s.none?"—":s.pct==null?"":s.pct+"%"}}:undefined}))},true)};

/* कार्ड: <div data-gtkcard="d"> — रेंडर के बाद GTK.fill() अपने-आप भरता है */
G.cardHTML=function(d,own){d=d||day();G._q=1;setTimeout(G.fill,30);
  return `<div class="gtk-card" data-gtkcard="${esc(d)}" data-own="${own?1:0}"><div class="gtk-h"><b>📊 हर घंटे का पहरा</b><span class="gtk-chips">…</span></div>
  <div class="gtk-ch" aria-label="हर घंटे का पहरा चार्ट"></div>
  <div class="gtk-leg">${["self","ok","late","vlate","miss"].map(k=>`<span><i style="background:${COL[k]}"></i>${LBL[k]}</span>`).join("")}<span><i style="background:#f59e0b;border-radius:50%"></i>⏰ टाला</span></div>
  <div class="gtk-tab"></div>
  <button type="button" class="chip gtk-7b" data-gtk7>📅 पिछले 7 दिन</button><div class="gtk-7" hidden></div></div>`};
G.fill=async function(){G._q=0;const cards=document.querySelectorAll("[data-gtkcard]");for(const el of cards){const d=el.dataset.gtkcard,own=el.dataset.own==="1";
  try{const log=await G.load(d),counts=G.A.counts?G.A.counts(d):[];const rows=G.rows(d,log,counts),s=G.sum(rows);
    el.querySelector(".gtk-chips").innerHTML=(s.pct!=null?`<em class="${s.pct>=80?"g":s.pct>=50?"o":"r"}">${s.pct}% समय पर</em>`:"")+`<em>✅ ${s.good}</em>${s.late+s.vlate?`<em class="o">⏳ देर ${s.late+s.vlate}</em>`:""}${s.snz?`<em class="o">⏰ टाला ${s.snz}</em>`:""}${s.miss?`<em class="r">✗ छूटा ${s.miss}</em>`:""}${s.nores?`<em class="r">🔕 ${s.nores}</em>`:""}`;
    const bad=rows.filter(r=>r.st==="miss"||r.st==="vlate"||r.snz>=2||r.nores);
    el.querySelector(".gtk-tab").innerHTML=bad.length?`<div class="gtk-bad">⚠ ${bad.map(r=>`<span>${hh(r.h)}: ${r.st==="miss"?"गिनती नहीं हुई":r.st==="vlate"?r.delay+" मि. देर":""}${r.snz>=2?" ⏰"+r.snz+" बार टाला":""}${r.nores?" 🔕 जवाब नहीं":""}${r.who?" ("+esc(r.who)+")":""}</span>`).join("")}</div>`:(s.due?'<div class="gtk-good">👍 आज अब तक हर घंटे की गिनती ठीक</div>':"");
    await G.draw(el.querySelector(".gtk-ch"),rows,own)}catch(e){console.warn("gtk",e)}}};
G.week=async function(el){const box=el.querySelector(".gtk-7");if(!box)return;box.hidden=!box.hidden;if(box.hidden)return;box.innerHTML='<div class="gtk-ch7"></div><p class="note" style="margin:2px 0">लोड हो रहा है…</p>';
  const d0=el.dataset.gtkcard,ds=[];for(let i=6;i>=0;i--)ds.push(addDay(d0,-i));const days=[];
  for(const d of ds){let counts=[];try{counts=G.A.countsAsync?await G.A.countsAsync(d):(G.A.counts?G.A.counts(d):[])}catch(e){}const log=await G.load(d);
    const dt=new Date(d+"T12:00:00"),none=!counts.length&&!log.length;/* उस दिन कोई डेटा ही नहीं (ऐप/सायरन नहीं चला) = "—", लाल नहीं */
    days.push({d,lbl:dt.getDate()+"/"+(dt.getMonth()+1),s:none?{pct:null,snz:0,none:1}:G.sum(G.rows(d,log,counts))})}
  box.querySelector(".note").remove();await G.draw7(box.querySelector(".gtk-ch7"),days)};

/* ================= 🚨 सायरन (सिर्फ़ साथी के फोन पर) ================= */
const stKey=d=>"gtk_st_"+d;
G.st=d=>{try{return JSON.parse(LS.get(stKey(d))||"{}")||{}}catch(e){return {}}};
const save=(d,o)=>LS.set(stKey(d),JSON.stringify(o));
/* 📱 02-12: ऐप बंद हो तब भी सायरन — Android सेवा (सब्ज़ी: GallaSiren.java) से योजना मिलाना। G.A.nat()=प्लगइन, G.A.natOn()=यह फोन बजे?, G.A.natReady()=लॉगिन/सेटिंग आ गई */
G._natOn=false;G._nBusy=0;
G.nsync=async function(){const P=G.A.nat&&G.A.nat();if(!P||!P.sirenSync||G._nBusy)return null;if(G.A.natReady&&!G.A.natReady())return null;
  G._nBusy=1;try{const on=!!(G.A.natOn&&G.A.natOn())&&!(G.A.sirenOn&&!G.A.sirenOn()),d=day();
    const r=await P.sirenSync({on,name:(G.A.who&&G.A.who())||"",wins:G.wins().map(w=>w[0]+"-"+w[1]).join(","),d,st:JSON.stringify(G.st(d)),fg:!document.hidden});
    G._natOn=on&&!!r;if(!r)return null;
    if(r.d===d){try{const m=JSON.parse(r.st||"{}");if(m&&typeof m==="object")save(d,m)}catch(e){}}
    let ev=[];try{ev=JSON.parse(r.ev||"[]")}catch(e){}for(const e of ev){try{G.log(e.ev,{h:e.h,ts:e.ts,d:e.d})}catch(_){}}
    if(r.open!=null&&r.open>=0){G.close();setTimeout(()=>{try{G.A.openCount&&G.A.openCount()}catch(_){}},300)}
    if(on&&r.battery===false&&!LS.get("gtk_bat")&&P.sirenBattery){LS.set("gtk_bat","1");try{await P.sirenBattery()}catch(e){}}
    return r}catch(e){console.warn("gtk nat",e);return null}finally{G._nBusy=0}};
/* हर घंटे का अनजान पल: 5–50 मिनट (Math.random — पहले से कोई नहीं जान सकता), घंटे में पहली बार देखते ही तय */
G.plan=function(d,h,st){if(!st[h])st[h]={due:hStart(d,h)+(5+Math.floor(Math.random()*46))*60000,snz:0,rung:0,done:0};return st[h]};
G.markDone=function(){const d=day(),st=G.st(d),H=new Date().getHours();G.hours().forEach(h=>{if(h<=H){const x=G.plan(d,h,st);x.done=1;x.act=Date.now()}});save(d,st);G.close(true);G.nsync()};
G.tick=function(force){try{
  if(!G.A.canRing||!G.A.canRing())return false;if(G.A.sirenOn&&!G.A.sirenOn())return false;if(document.getElementById("gtkSiren"))return false;if(document.hidden&&G._natOn)return false;/* ऐप पीछे हो तो फोन की सेवा बजाती है */
  const d=day(),now=Date.now(),H=new Date().getHours(),st=G.st(d),counts=G.A.counts?G.A.counts(d):[];let ring=null;
  for(const h of G.hours()){if(h>H)break;const s0=hStart(d,h);if(now-s0>180*60000||(now-s0>100*60000&&!(st[h]&&st[h].rung&&!st[h].done)))continue;
    const x=G.plan(d,h,st);if(x.done)continue;
    /* उस घंटे के अंदर कभी भी गिना, या सायरन के बाद (टालकर अगले घंटे में भी) गिना = हो गया */
    if(counts.some(c=>c.ts>=s0&&(c.ts<s0+36e5||(x.first&&c.ts>=x.first)))){x.done=1;continue}
    if(force||now>=x.due){ring={h,x};break}}
  save(d,st);if(!ring)return false;G.ring(d,ring.h,st);return true}catch(e){console.warn("gtk tick",e);return false}};
G.ring=function(d,h,st){const x=st[h];x.rung=(x.rung||0)+1;if(!x.first)x.first=Date.now();x.act=Date.now();save(d,st);const snd=G.snd();G.log("ring",{h,snd});
  const can=(x.snz||0)<2,who=(G.A.who&&G.A.who())||"";
  const el=document.createElement("div");el.id="gtkSiren";el.className="gtk-siren";el.setAttribute("role","alertdialog");el.setAttribute("aria-label","गल्ला गिनने का सायरन");el.dataset.h=h;
  el.innerHTML=`<div class="gtk-sbox"><div class="gtk-pulse">🚨</div><b>गल्ला गिनने का समय!</b>
    <p>${who?esc(who)+" जी, ":""}विक्रम जी ने बोला है — अभी गल्ला खोलकर नोट गिनें और रकम डालें (1 मिनट) 🙏</p>
    <button type="button" class="gtk-go" data-gtkgo>💵 अभी गिनें</button>
    ${can?`<button type="button" class="gtk-snz" data-gtksnz>⏰ अभी बिज़ी — 20 मिनट बाद याद दिलाएँ</button>`:'<p class="gtk-no">⏰ इस घंटे 2 बार टाल चुके — अब गिनना ज़रूरी है</p>'}
    <button type="button" class="gtk-mute" data-gtkmute>🔇 आवाज़ बंद</button>
    <details class="gtk-sd"><summary>🔊 आवाज़ बदलें</summary>${G.sndHTML()}</details></div>`;
  document.body.appendChild(el);G.play(snd,60);
  G._nr=setTimeout(()=>{const e=document.getElementById("gtkSiren");if(!e)return;G.log("nores",{h});const s2=G.st(d);if(s2[h]){s2[h].due=Date.now()+5*60000;s2[h].act=Date.now();save(d,s2)}G.close();G.nsync()},60000);return el};
G.close=function(){clearTimeout(G._nr);G.stop();const e=document.getElementById("gtkSiren");if(e)e.remove()};
document.addEventListener("click",e=>{const t=e.target;if(!t||!t.closest)return;let b;
  if((b=t.closest("[data-gtksnd]"))){LS.set("gtk_snd",b.dataset.gtksnd);document.querySelectorAll("[data-gtksnd]").forEach(z=>z.setAttribute("aria-pressed",String(z.dataset.gtksnd===b.dataset.gtksnd)));G.play(b.dataset.gtksnd,2.5);return}
  const box=document.getElementById("gtkSiren");
  if(box&&t.closest("[data-gtkmute]")){G.stop();return}
  if(box&&t.closest("[data-gtksnz]")){const d=day(),h=+box.dataset.h,st=G.st(d),x=G.plan(d,h,st);x.snz=(x.snz||0)+1;x.due=Date.now()+(20+Math.floor(Math.random()*5))*60000;x.act=Date.now();save(d,st);G.log("snz",{h});G.close();G.nsync();
    try{typeof toast==="function"&&toast("⏰ ठीक है — 20 मिनट में फिर याद आएगा")}catch(_){}return}
  if(box&&t.closest("[data-gtkgo]")){const d=day(),h=+box.dataset.h,st=G.st(d),x=G.plan(d,h,st);x.due=Date.now()+10*60000;x.act=Date.now();save(d,st);G.log("go",{h});G.close();G.nsync();try{G.A.openCount&&G.A.openCount()}catch(_){}return}
  if((b=t.closest("[data-gtk7]"))){const c=b.closest("[data-gtkcard]");if(c)G.week(c);return}});
document.addEventListener("visibilitychange",()=>{G.nsync().finally(()=>{if(!document.hidden)setTimeout(()=>G.tick(),1500)})});
setInterval(()=>{G.nsync().finally(()=>G.tick())},20000);

const css=document.createElement("style");css.textContent=`
.gtk-card{margin:10px 0 4px;padding:10px;border:1px solid #e5e7eb;border-radius:14px;background:#fff;color:#0f172a}
.gtk-h{display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap}.gtk-h b{font-size:15px}
.gtk-chips{display:flex;gap:4px;flex-wrap:wrap}.gtk-chips em{font-style:normal;font-size:11.5px;font-weight:700;padding:2px 7px;border-radius:99px;background:#e0e7ff;color:#1e3a8a}
.gtk-chips em.g{background:#ccfbf1;color:#0f766e}.gtk-chips em.o{background:#ffedd5;color:#c2410c}.gtk-chips em.r{background:#fee2e2;color:#b91c1c}
.gtk-ch{height:230px;width:100%;margin-top:4px}.gtk-ch7{height:200px;width:100%}
.gtk-leg{display:flex;flex-wrap:wrap;gap:4px 10px;font-size:11px;color:#475569;margin:2px 0 4px}.gtk-leg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:4px;vertical-align:-1px}
.gtk-bad{font-size:12.5px;color:#b91c1c;background:#fef2f2;border-radius:10px;padding:6px 8px;display:flex;flex-wrap:wrap;gap:2px 10px;margin:4px 0}
.gtk-good{font-size:12.5px;color:#0f766e;background:#f0fdfa;border-radius:10px;padding:6px 8px;margin:4px 0}
.gtk-7b{margin-top:4px}.gtk-card .chip{background:#eef2ff;color:#1e3a8a;border-color:#c7d2fe}
.gtk-siren{position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,.72);display:flex;align-items:center;justify-content:center;padding:16px;animation:gtkbg 1s infinite alternate}
@keyframes gtkbg{from{background:rgba(15,23,42,.72)}to{background:rgba(185,28,28,.62)}}
.gtk-sbox{background:#fff;border-radius:20px;padding:18px 16px;max-width:380px;width:100%;text-align:center;display:grid;gap:10px;box-shadow:0 20px 60px rgba(0,0,0,.4)}
.gtk-sbox>b{font-size:21px;color:#1e3a8a}.gtk-sbox p{margin:0;font-size:15px;color:#334155}
.gtk-pulse{font-size:54px;line-height:1;animation:gtkp .6s infinite alternate}@keyframes gtkp{from{transform:scale(1)}to{transform:scale(1.18)}}
.gtk-go{background:linear-gradient(135deg,#f97316,#ea580c);color:#fff;border:0;border-radius:14px;padding:14px;font-size:19px;font-weight:800;min-height:52px}
.gtk-snz{background:#eef2ff;color:#1e3a8a;border:2px solid #c7d2fe;border-radius:14px;padding:11px;font-size:15px;font-weight:700;min-height:46px}
.gtk-mute{background:none;border:0;color:#64748b;font-size:13px;padding:6px;min-height:36px}.gtk-no{color:#b91c1c!important;font-weight:700;font-size:13.5px!important}
.gtk-sd summary{font-size:13px;color:#475569;cursor:pointer;min-height:32px}.gtk-snd{display:flex;flex-wrap:wrap;gap:5px;justify-content:center;margin-top:6px;font-size:12.5px;align-items:center}
.gtk-snd>span{width:100%;color:inherit;opacity:.85}.gtk-snd .chip{min-height:34px}`;
document.head.appendChild(css);
})();
