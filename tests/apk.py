"""(15-12-2026: 177 MH का tests/apk.py, सब्ज़ी एक्सप्रेस के लिए — संस्था sabji)
📲 ऐप के अंदर से नया APK (13-12-2026, विक्रम जी): GitHub Releases latest → ऊपर पट्टी (ज़रूरी = लाल), सिर्फ़ इसी संस्था का रिपो,
बटन → पहले रुके बिल (भेजो/ताले वाला बैकअप) → ऐप के अंदर डाउनलोड → इंस्टॉल-स्क्रीन; "पुराना ऐप हटाओ" कभी नहीं; पुराना APK = पक्का लिंक;
मालिक को हर फ़ोन का APK + वेब संस्करण (पुराना लाल); ☰ में "ऐप की जाँच"। नकली प्लगइन + नकली GitHub।
उपयोग: python3 tests/apk.py <www> <shots>"""
import asyncio, json, os, sys, threading, http.server, functools, re
from playwright.async_api import async_playwright
H=os.path.dirname(os.path.abspath(__file__)); R=os.path.join(H,".."); WWW=os.path.abspath(sys.argv[1]); SHOTS=sys.argv[2] if len(sys.argv)>2 else "/tmp"; PORT=8824
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",PORT),functools.partial(Q,directory=WWW));threading.Thread(target=srv.serve_forever,daemon=True).start()
MOCK=open(H+"/mock-firebase.js",encoding="utf8").read()+"\ntry{firebase.firestore.FieldValue.delete=firebase.firestore.FieldValue.delete||(()=>null)}catch(e){}\n"+open(os.path.join(R,"node_modules/jsbarcode/dist/JsBarcode.all.min.js"),encoding="utf8").read()
REPO="177mhwcanteen-cyber/sabji-express-app"
CFG="""window.SE_CONFIG={org:"sabji",firebase:{apiKey:"TEST",projectId:"t"},ownerHash:"465bf0ff70fca5f4025f1dab7dd7a1ad8298b39f1635f64b0ad3cfa0bb78c334",ownerName:"विक्रम जी",updateUrl:"",photoUrl:"",
 apk:{repo:"%s",name:"sabji-express.apk",pkg:"in.sabjiexpress.billing"},bkpWa:"9509553600"};""" % REPO
REL={"v":None}
def rel(code,zaruri=False,repo=REPO,name="sabji-express.apk"):
    tag=f"app-v1.{code}.1213"
    return {"tag_name":tag,"published_at":"2026-12-13T10:00:00Z","body":("🔴 ज़रूरी: ऐप की मशीन (प्रिंटर/अनुमति/इंस्टॉल) बदली — सब फ़ोन पर लगाएँ" if zaruri else "ऐप में ☰ → 🔄 ऐप की जाँच"),
            "assets":[{"name":name,"size":9000000,"browser_download_url":f"https://github.com/{repo}/releases/download/{tag}/{name}"}]}
FAKE="""window.__fail=c=>{const db=S.db;if(!window.__col0)window.__col0=db.collection.bind(db);if(!c){db.collection=__col0;return}const B=(t)=>new Proxy(t,{get(o,k){const v=o[k];return typeof v==='function'?v.bind(o):v}});
  db.collection=p=>{const C=__col0(p);if(!/\\/bills$/.test(p))return C;return new Proxy(C,{get(o,k){if(k==='doc')return id=>{const d=o.doc(id);return new Proxy(d,{get(o2,k2){if(k2==='set')return async()=>{throw {code:c,message:c}};const v=o2[k2];return typeof v==='function'?v.bind(o2):v}})};const v=o[k];return typeof v==='function'?v.bind(o):v}})}};window.__F={calls:[],files:{},L:null};const BT=(window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.BtPrinter)||{};
 window.Capacitor=window.Capacitor||{};Capacitor.Plugins=Capacitor.Plugins||{};Capacitor.Plugins.BtPrinter=Object.assign(BT,{
  apkInfo:async()=>({code:500,pkg:'in.sabjiexpress.billing',can:false,sdk:33}),
  addListener:async(n,f)=>{__F.L=f;return {remove(){__F.calls.push('unlisten')}}},
  apkGet:async o=>{__F.calls.push('apkGet:'+o.url+'|'+o.repo);__F.L&&__F.L({pc:50});return {ok:true,code:999,mine:true,size:9000000,can:false}},
  apkOpen:async()=>{__F.calls.push('apkOpen');return {ok:true,can:false}},
  bkpWrite:async o=>{__F.calls.push('bkpWrite');__F.files[o.name]=o.text;return {ok:true,where:'Downloads/VBE-बिल-बैकअप/'+o.name}},
  bkpRead:async o=>__F.files[o.name]?{ok:true,text:__F.files[o.name]}:{ok:false}});SE.isNative=true;SAK.mine=null;"""
errs=[]
async def main():
    users={"sabziexpress3600@gmail.com":{"uid":"own","pw":"secret123"}}
    async with async_playwright() as p:
        b=await p.chromium.launch();ctx=await b.new_context(viewport={"width":400,"height":860},service_workers="block")
        pg=await ctx.new_page();pg.on("pageerror",lambda e: errs.append(str(e)))
        await pg.add_init_script(f"window.__MOCK__={{}};window.__USERS__={json.dumps(users)};window.print=()=>{{}};window.confirm=()=>true;window.alert=()=>{{}};")
        await pg.route("**/lib/vendor.js",lambda r: r.fulfill(body=MOCK,content_type="application/javascript"))
        await pg.route("**/config.js",lambda r: r.fulfill(body=CFG,content_type="application/javascript"))
        await pg.route(re.compile(r"^(?!http://127\.0\.0\.1).*"),lambda r: r.abort())
        api=[]
        async def gh(rt):
            api.append(rt.request.url)
            if REL["v"] is None: await rt.fulfill(status=404,body="{}")
            else: await rt.fulfill(body=json.dumps(REL["v"]),content_type="application/json")
        await pg.route(re.compile(r"^https://api\.github\.com/repos/.*"),gh)
        await pg.goto(f"http://127.0.0.1:{PORT}/index.html");await pg.wait_for_selector("#lock:not([hidden])")
        await pg.click('[data-lg="to-owner"]');await pg.fill("#lgEmail","sabziexpress3600@gmail.com");await pg.fill("#lgPass","secret123")
        await pg.click('[data-lg="owner-go"]');await pg.wait_for_selector("#lock",state="hidden");await pg.wait_for_timeout(1200)
        # 0) ब्राउज़र (APK नहीं): कोई पट्टी नहीं; पक्का लिंक इसी संस्था का
        z=await pg.evaluate("""()=>({link:SAK.link(),bar:document.getElementById('sakBar').hidden,card:SAK.cardHTML()})""")
        assert z["link"]==f"https://github.com/{REPO}/releases/latest/download/sabji-express.apk" and z["bar"] and "ब्राउज़र" in z["card"], z
        # 1) फ़ोन (APK v1.500), GitHub पर v1.999 ज़रूरी → लाल पट्टी
        await pg.evaluate(FAKE)
        REL["v"]=rel(999,True)
        a=await pg.evaluate("""async()=>{await SAK.me();await SAK.check(true);const el=document.getElementById('sakBar');return {n:SAK.isNew(),hid:el.hidden,cls:el.className,t:el.textContent,card:SAK.cardHTML(),rel:SAK.rel}}""")
        print({k:v for k,v in a.items() if k!="card"})
        assert a["n"] and not a["hid"] and "zr" in a["cls"] and "ज़रूरी" in a["t"] and "APK v1.999" in a["t"] and "डाउनलोड" in a["t"], a
        assert "इस ऐप से इंस्टॉल" in a["card"] and "कभी न हटाएँ" in a["card"] and "v1.500" in a["card"], a["card"]
        await pg.screenshot(path=os.path.join(SHOTS,"apk-zaruri.png"))
        # 2) आम APK = हल्की पट्टी; ✕ = 24 घंटे छिपी
        REL["v"]=rel(1000,False)
        c=await pg.evaluate("""async()=>{await SAK.check(true);const el=document.getElementById('sakBar');const o={hid:el.hidden,cls:el.className};el.querySelector('[data-sak="x"]').click();o.after=el.hidden;return o}""")
        assert not c["hid"] and "zr" not in c["cls"] and c["after"], c
        # 3) संस्था-पहरा: भैरव का APK / दूसरा रिपो कभी नहीं
        for bad in (rel(1001,repo="177mhwcanteen-cyber/bhairav-canteen-app"),rel(1001,name="bhairav-canteen.apk")):
            REL["v"]=bad
            g=await pg.evaluate("""async()=>{await SAK.check(true);return {tag:SAK.rel&&SAK.rel.tag,err:SAK.err}}""")
            assert g["tag"]=="app-v1.1000.1213" and "इस संस्था का APK नहीं" in g["err"], g
        o=await pg.evaluate("""async()=>{const m=SAK.mine;SAK.mine={...m,pkg:'in.bhairav.canteen'};const r={ok:SAK.orgOk(),n:SAK.isNew()};SAK.mine=m;return r}""")
        assert not o["ok"] and not o["n"], o
        assert all(u==f"https://api.github.com/repos/{REPO}/releases/latest" for u in api), api
        # 4) डाउनलोड: रुका बिल पहले (भेजो → न जाए तो ताले वाला बैकअप), फिर apkGet → apkOpen; मदद में "पुराना ऐप हटाओ" नहीं
        REL["v"]=rel(999,True)
        d=await pg.evaluate("""async()=>{await SAK.check(true);const dt=new Date().toISOString().slice(0,10);
          SE_CONFIG.bkp=null;SBK._ok=1;if(S.settings)delete S.settings.obk;localStorage.removeItem('sbk_okey');/* इस टेस्ट में हिसाब-चाबी नहीं → बैकअप नहीं बनेगा → इंस्टॉल रुकना चाहिए */
          __fail('unavailable');S.isOwner=false;
          saveOutbox([{bill:{no:'QZ1',ts:Date.now(),date:dt,by:S.uid,byName:'D',mode:'walk',lines:[],sub:10,total:10,pay:{udhar:0},payMode:'cash',cost:0,settled:true,cancelled:false,partyId:'',partyName:'',custPhone:'',custName:''},done:{},localStock:true}]);
          __F.calls=[];await SAK.get();const blocked=__F.calls.slice();
          /* अब ताले की चाबी हो (मालिक की खुली चाबी फ़ोन की याद में) */
          const kp=await crypto.subtle.generateKey({name:'RSA-OAEP',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['encrypt','decrypt']);
          const pub=btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.exportKey('spki',kp.publicKey))));localStorage.setItem('sbk_okey',JSON.stringify({kid:'oT',pub}));
          __F.calls=[];await SAK.get();const sh=document.getElementById('sheet').textContent;return {blocked,calls:__F.calls,sh}}""")
        print(d["blocked"],d["calls"])
        assert not any(x.startswith("apkGet") for x in d["blocked"]), d
        cl=d["calls"];gi=next(i for i,x in enumerate(cl) if x.startswith("apkGet"))
        assert "bkpWrite" in cl[:gi] and cl[gi]==f"apkGet:https://github.com/{REPO}/releases/download/app-v1.999.1213/sabji-express.apk|{REPO}" and "apkOpen" in cl[gi:], cl
        assert "इंस्टॉल" in d["sh"] and "कभी न हटाएँ" in d["sh"] and "अनइंस्टॉल" not in d["sh"], d["sh"]
        # 5) पुराना APK (apkGet नहीं): ब्राउज़र में पक्का लिंक + तरीका
        e=await pg.evaluate("""async()=>{saveOutbox([]);delete Capacitor.Plugins.BtPrinter.apkGet;const u=[];SAK.openLink=x=>u.push(x);await SAK.get();return {u,sh:document.getElementById('sheet').textContent}}""")
        assert e["u"]==[f"https://github.com/{REPO}/releases/latest/download/sabji-express.apk"] and "Downloads" in e["sh"] and "कभी न हटाएँ" in e["sh"], e
        # 6) मालिक: हर फ़ोन का APK + वेब संस्करण, पुराना लाल
        f=await pg.evaluate("""()=>{S.isOwner=true;S.presence=[{name:'दिनेश',dev:'Redmi',apk:500,ver:'2026.1201.1000',ts:Date.now()},{name:'विक्रम जी',owner:true,apk:999,ver:SE.version,ts:Date.now()},{name:'पुराना',apk:1,ts:Date.now()-9*864e5}];
          const h=SAK.phonesHTML();const d=document.createElement('div');d.innerHTML=h;return {h,old:[...d.querySelectorAll('tr.sak-old')].map(r=>r.textContent),rows:d.querySelectorAll('tr').length}}""")
        print(f["old"]);assert f["rows"]==3 and len(f["old"])==1 and "दिनेश" in f["old"][0] and "v1.500" in f["h"] and "पुराना" not in f["h"].replace("लाल = पुराना",""), f
        # 7) ☰ → 🔄 ऐप की जाँच शीट
        await pg.evaluate("SAK.open()");await pg.wait_for_timeout(400)
        t=await pg.evaluate("document.getElementById('sheet').textContent")
        assert "ऐप की जाँच" in t and "वेब-अपडेट" in t and "APK" in t and "बिल भेजने की हालत" in t and "सब फ़ोन के संस्करण" in t, t[:300]
        await pg.screenshot(path=os.path.join(SHOTS,"apk-sheet.png"))
        assert not errs, errs
        print("✅ ऐप के अंदर से APK टेस्ट पास")
        await b.close()
asyncio.run(main())
