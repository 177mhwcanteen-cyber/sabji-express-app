"""🔥 पढ़ाई-मीटर (15-12-2026, 177 का se-reads.js = window.SRD सब्ज़ी में): हर फ़ोन की Firebase पढ़ाई/लिखाई हिस्सा-वार गिनती,
हाज़िरी (presence.rd) में सार, मालिक को रिपोर्ट → 🔥 में सब फ़ोन मिलाकर + आधी सीमा पर पीली पट्टी (कभी रोक नहीं, कोई आवाज़ नहीं);
हाज़िरी की लिखाई कुछ न बदले तो 2.5 मिनट में एक बार।  उपयोग: python3 tests/reads.py <www> <shots>"""
import asyncio, json, os, sys, threading, http.server, functools, re
from playwright.async_api import async_playwright
H=os.path.dirname(os.path.abspath(__file__)); R=os.path.join(H,".."); WWW=os.path.abspath(sys.argv[1]); SHOTS=os.path.abspath(sys.argv[2] if len(sys.argv)>2 else "/tmp"); os.makedirs(SHOTS,exist_ok=True); PORT=8831
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",PORT),functools.partial(Q,directory=WWW));threading.Thread(target=srv.serve_forever,daemon=True).start()
MOCK=open(H+"/mock-firebase.js",encoding="utf8").read()+"\ntry{firebase.firestore.FieldValue.delete=firebase.firestore.FieldValue.delete||(()=>null)}catch(e){}\n"+open(os.path.join(R,"node_modules/jsbarcode/dist/JsBarcode.all.min.js"),encoding="utf8").read()
CFG="""window.SE_CONFIG={org:"sabji",firebase:{apiKey:"TEST",projectId:"t"},ownerHash:"465bf0ff70fca5f4025f1dab7dd7a1ad8298b39f1635f64b0ad3cfa0bb78c334",ownerName:"विक्रम जी",updateUrl:"",photoUrl:""};"""
errs=[];OWN="sabziexpress3600@gmail.com"
async def main():
    users={OWN:{"uid":"own","pw":"secret123"}}
    async with async_playwright() as p:
        b=await p.chromium.launch();ctx=await b.new_context(viewport={"width":360,"height":780},service_workers="block")
        pg=await ctx.new_page();pg.on("pageerror",lambda e: errs.append(str(e)))
        await pg.add_init_script(f"window.__MOCK__={{}};window.__USERS__={json.dumps(users)};window.print=()=>{{}};window.confirm=()=>true;window.alert=()=>{{}};window.__beeps=0;try{{const A=window.AudioContext;window.AudioContext=function(){{window.__beeps++;return new A()}}}}catch(e){{}};navigator.vibrate=()=>{{window.__beeps++;return true}};")
        await pg.route("**/lib/vendor.js",lambda r: r.fulfill(body=MOCK,content_type="application/javascript"))
        await pg.route("**/config.js",lambda r: r.fulfill(body=CFG,content_type="application/javascript"))
        await pg.route(re.compile(r"^(?!http://127\.0\.0\.1).*"),lambda r: r.abort())
        await pg.goto(f"http://127.0.0.1:{PORT}/index.html");await pg.wait_for_selector("#lock:not([hidden])")
        await pg.click('[data-lg="to-owner"]');await pg.fill("#lgEmail",OWN);await pg.fill("#lgPass","secret123")
        await pg.click('[data-lg="owner-go"]');await pg.wait_for_selector("#lock",state="hidden");await pg.wait_for_timeout(1500)
        assert await pg.evaluate("!!window.SRD&&S.isOwner"), "SRD लोड / मालिक"
        # (नकली Firebase में prototype नहीं, इसलिए परत असली SDK पर ही लगती है — यहाँ गिनती SRD.add से जाँचते हैं)
        # 1️⃣ हिस्से के नाम
        nm=await pg.evaluate("['days/2026-12-13/bills','days/2026-12-13/bills/L13-7','presence/abc123xyz','settings/main','days/2026-12-13/meta/stock','items/tamatar'].map(SRD.norm)")
        assert nm==['days/*/bills','days/*/bills/*','presence/*','settings/main','days/*/meta/stock','items/*'], nm
        q=await pg.evaluate("SRD.qday()");assert len(q)==10 and q[4]=="-", q
        # 2️⃣ लिखाई/पढ़ाई गिनती
        await pg.evaluate("SRD.reset()")
        await pg.evaluate("SRD.add('w','settings/zz',1);SRD.add('r','settings/zz',1);SRD.add('w','pstock/x1',1);SRD.add('r','days/2026-12-15/bills',40)")
        c=await pg.evaluate("SRD.mine()");print("गिनती:",c["r"],c["w"],c["q"])
        assert c["w"]>=2 and c["r"]>=41 and c["p"].get("days/*/bills",0)>=40 and c["q"].get("settings/zz",0)>=1 and c["q"].get("pstock/*",0)>=1, c
        # 3️⃣ हाज़िरी: rd सार जाता है; कुछ न बदला तो दोबारा नहीं लिखती; 2.5 मिनट बाद लिखती
        await pg.evaluate("beat._k='';beat._t=0")
        r1=await pg.evaluate("(async()=>{await beat();const v=Object.values(__MOCK__.presence||{})[0]||{};return {ts:v.ts,rd:v.rd,name:v.name}})()")
        assert r1["rd"] and r1["rd"]["w"]>=2 and r1["name"], r1
        await pg.wait_for_timeout(30)
        r2=await pg.evaluate("(async()=>{await beat();return (Object.values(__MOCK__.presence||{})[0]||{}).ts})()")
        assert r2==r1["ts"], ("बिना बदलाव फिर लिखा",r1["ts"],r2)
        r3=await pg.evaluate("(async()=>{beat._t=Date.now()-200000;await beat();return (Object.values(__MOCK__.presence||{})[0]||{}).ts})()")
        assert r3>r1["ts"], ("2.5 मिनट बाद भी नहीं लिखा",r1["ts"],r3)
        # 4️⃣ सब फ़ोन मिलाकर + रिपोर्ट की 🔥 पंक्ति
        await pg.evaluate("S.presence=[{name:'कमल',ts:Date.now(),rd:{d:SRD.qday(),r:12000,w:900,top:[['days/*/bills',7000],['items/*',3000]],tw:[['presence/*',400]],ts:Date.now()}},{name:'पुराना',ts:Date.now()-3*864e5,rd:{d:'2020-01-01',r:99999,w:1,top:[],tw:[]}}]")
        t=await pg.evaluate("SRD.total()");print("कुल:",t["r"],t["n"]);assert t["r"]>=12000 and t["r"]<99999 and t["n"]==2, t
        await pg.evaluate("SRD.open()");await pg.wait_for_timeout(400)
        h=await pg.evaluate("document.querySelector('#p-report').innerText")
        assert "आज की पढ़ाई" in h and "दिन के बिल" in h and "कमल" in h and "50,000" in h, h[:600]
        sw=await pg.evaluate("document.documentElement.scrollWidth");assert sw<=362, ("360px से बाहर",sw)
        await pg.screenshot(path=os.path.join(SHOTS,"reads-report.png"),full_page=False)
        # 4b पुराने ऐप वाला फ़ोन → अंदाज़ा जुड़े
        sl=await pg.evaluate("(()=>{S.presence.push({name:'पुराना ऐप',ts:Date.now()});const L=SRD.silent().map(x=>x.name),se=SRD.total().se;S.presence.pop();return [L,se]})()")
        assert sl[0]==['पुराना ऐप'] and sl[1]>=3000, sl
        # 5️⃣ आधी सीमा → पीली पट्टी (एक बार), कोई रोक/आवाज़ नहीं
        await pg.evaluate("localStorage.removeItem('srd_warn_'+SRD.qday())")
        assert await pg.evaluate("SRD.check()")==0
        await pg.evaluate("S.presence[0].rd.r=30000")
        b0=await pg.evaluate("window.__beeps")
        assert await pg.evaluate("SRD.check()")==50
        assert await pg.evaluate("document.querySelectorAll('#srdNag').length")==1
        await pg.screenshot(path=os.path.join(SHOTS,"reads-nag.png"))
        await pg.evaluate("document.getElementById('srdNag').remove()");await pg.evaluate("SRD.check()")
        assert await pg.evaluate("document.querySelectorAll('#srdNag').length")==0
        assert await pg.evaluate("window.__beeps")==b0, "मालिक के फ़ोन पर आवाज़/झटका"
        assert await pg.evaluate("!document.querySelector('#sheet .scrim')")
        # 6️⃣ बिलिंग चालू: बिल-टैब खुले
        await pg.evaluate("S.tab='bill';showTab()");assert await pg.evaluate("!document.querySelector('#p-bill').hidden")
        assert not errs, errs[:3]
        print("✅ पढ़ाई-मीटर टेस्ट पास")
        await b.close()
asyncio.run(main())
