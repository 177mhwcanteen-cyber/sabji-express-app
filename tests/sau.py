"""🕵️ ऑडिटर की नज़र (15-12-2026, 177 का SAU सब्ज़ी के डेटा पर): टूटा बिल-क्रम, साथी-वार जोखिम, 🔴 बातें,
✏️ आज भाव बदले, चुप घंटी (ऐप खुलने की सूचना में, कोई बीप नहीं), साथी को कुछ नहीं दिखता, बिलिंग कभी नहीं रुकती।
उपयोग: python3 tests/sau.py <www> <shots>"""
import asyncio, json, os, sys, threading, http.server, functools, re
from playwright.async_api import async_playwright
H=os.path.dirname(os.path.abspath(__file__)); R=os.path.join(H,".."); WWW=os.path.abspath(sys.argv[1]); SHOTS=sys.argv[2] if len(sys.argv)>2 else "/tmp"; PORT=8829
os.makedirs(SHOTS,exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",PORT),functools.partial(Q,directory=WWW));threading.Thread(target=srv.serve_forever,daemon=True).start()
MOCK=open(H+"/mock-firebase.js",encoding="utf8").read()+"\ntry{firebase.firestore.FieldValue.delete=firebase.firestore.FieldValue.delete||(()=>null)}catch(e){}\n"+open(os.path.join(R,"node_modules/jsbarcode/dist/JsBarcode.all.min.js"),encoding="utf8").read()
CFG="""window.SE_CONFIG={org:"sabji",firebase:{apiKey:"TEST",projectId:"t"},ownerHash:"465bf0ff70fca5f4025f1dab7dd7a1ad8298b39f1635f64b0ad3cfa0bb78c334",ownerName:"विक्रम जी",updateUrl:"",photoUrl:""};"""
errs=[]
SEED="""()=>{const d=S.billsDate,t0=Date.now()-3600e3;const B=(s,o)=>Object.assign({no:SF.encodeBill(d,s,0),date:d,ts:t0+s*60e3,mode:'walk',byName:'कमल',total:100,pay:{cash:100},settled:true,lines:[{id:'aloo',name:'आलू',unit:'kg',qty:2,rate:50,board:50,amt:100}]},o||{});
  S.dayBills=[B(1),B(2,{disc:20}),B(4,{cancelled:true,cancelReason:'ग्राहक ने मना किया'}),B(5,{byName:'राजू',edits:[{ts:t0,byName:'राजू',totalBefore:300,totalAfter:180,diff:'टमाटर हटाया'}]}),
    B(6,{byName:'राजू',lines:[{id:'aloo',name:'आलू',unit:'kg',qty:4,rate:30,board:50,amt:120,changed:true},{id:'pyaj',name:'प्याज',unit:'kg',qty:1,rate:0,amt:0,free:true}]}),
    {no:SF.encodeBill(d,7,3),date:d,ts:t0+9e5,mode:'walk',byName:'कमल',total:50,pay:{cash:50},lines:[]}];
  S.priceLog=[{itemId:'aloo',name:'आलू',field:'sale',old:50,new:25,ts:Date.now()-6e5,byName:'राजू',w:'पिछले से 50% कम'},{itemId:'pyaj',name:'प्याज',field:'sale',old:40,new:45,ts:Date.now()-5e5,byName:'विक्रम जी'},{itemId:'seb',name:'सेब',field:'sale',old:120,new:110,ts:Date.now()-3*864e5,byName:'कमल'}];
  S.close={hist:[{ts:t0+2e6,counted:900,expected:1000,diff:-100,byName:'कमल'},{ts:t0+3e6,counted:1000,expected:1005,diff:-5,byName:'कमल'}]};
  S.gl={log:[{id:'g1',kind:'out',why:'दूसरा काम',amt:500,note:'',ts:t0+1e6,byName:'राजू'},{id:'g2',kind:'out',why:'दूसरा काम',amt:300,note:'दूध वाले को',ts:t0+1.1e6,byName:'राजू'}]};
  S.stock=Object.assign(S.stock||{},{wlog:[{id:'tamatar',name:'टमाटर',unit:'kg',qty:8,reason:'सड़ा',ts:t0,by:'u2',byName:'कमल'},{id:'tamatar',name:'टमाटर',unit:'kg',qty:1,reason:'रात की गिनती में',ts:t0,by:'u2',byName:'कमल'}]});
  if(!item('tamatar'))S.items.push({id:'tamatar',name:'टमाटर',unit:'kg',sale:30,active:true,cat:'sabzi'});if(!SF._c0)SF._c0=SF.costOf;SF.costOf=it=>it&&it.id==='tamatar'?20:SF._c0(it);/* खरीद भाव पक्का: पैक/सुनने से न बदले */localStorage.removeItem('se_saub_'+d);return d}"""
async def main():
    users={"sabziexpress3600@gmail.com":{"uid":"own","pw":"secret123"}}
    async with async_playwright() as p:
        b=await p.chromium.launch();ctx=await b.new_context(viewport={"width":360,"height":780},service_workers="block")
        pg=await ctx.new_page();pg.on("pageerror",lambda e: errs.append(str(e)))
        await pg.add_init_script(f"window.__MOCK__={{}};window.__USERS__={json.dumps(users)};window.print=()=>{{}};window.confirm=()=>true;window.alert=()=>{{}};")
        await pg.route("**/lib/vendor.js",lambda r: r.fulfill(body=MOCK,content_type="application/javascript"))
        await pg.route("**/config.js",lambda r: r.fulfill(body=CFG,content_type="application/javascript"))
        await pg.route(re.compile(r"^(?!http://127\.0\.0\.1).*"),lambda r: r.abort())
        await pg.goto(f"http://127.0.0.1:{PORT}/index.html");await pg.wait_for_selector("#lock:not([hidden])")
        await pg.click('[data-lg="to-owner"]');await pg.fill("#lgEmail","sabziexpress3600@gmail.com");await pg.fill("#lgPass","secret123")
        await pg.click('[data-lg="owner-go"]');await pg.wait_for_selector("#lock",state="hidden");await pg.wait_for_timeout(1500)
        assert await pg.evaluate("!!window.SAU&&S.isOwner"), "SAU लोड / मालिक"
        await pg.evaluate(SEED)
        c=await pg.evaluate("SF.costOf(item('tamatar'))"); assert c==20, f"खरीद भाव {c}"
        # 1) टूटा क्रम: 1,2,4,5,6 सर्वर + 7 फ़ोन-क्रम → 3 गायब
        g=await pg.evaluate("SAU.gaps()"); assert g==[3], g
        # 2) साथी-वार
        rows=await pg.evaluate("SAU.rows().map(o=>({nm:o.nm,red:o.red,canc:o.canc,edit:o.edit,disc:o.disc,rate:o.rate,free:o.free,wst:o.wst,wstAmt:o.wstAmt,gl:o.gl,why:o.why}))")
        R={o["nm"]:o for o in rows}; print(json.dumps(R,ensure_ascii=False)[:900])
        k,r=R["कमल"],R["राजू"]
        assert k["canc"]==1 and k["disc"]==1 and k["gl"]==1 and k["wst"]==2 and k["wstAmt"]==180, k
        assert k["red"]==2, k   # गल्ला ₹100 कम + ₹160 खराबी बिना फ़ोटो (रात की गिनती वाली 🔴 नहीं)
        assert r["edit"]==1 and r["free"]==1 and r["rate"]==2 and r["gl"]==1, r
        assert r["red"]==3, r   # कुल घटा बदला + बहुत कम भाव + ₹500 बिना कारण (नोट वाला ₹300 नहीं)
        assert not any("📤" in w and "₹300" in w for w in r["why"]), r["why"]
        # 3) चुप घंटी: नई 🔴 बातें गिनती में, कार्ड देखने पर शून्य; कोई beep/vibrate नहीं
        await pg.evaluate("window.__bz=0;navigator.vibrate=()=>{__bz++;return true};window.AudioContext=function(){__bz++;return {}};window.toast0=toast;window.__T=[];toast=(m)=>{__T.push(m)}")
        f=await pg.evaluate("SAU.fresh()"); assert f==6, f
        await pg.evaluate("ownerOpenNote()"); T=await pg.evaluate("__T"); assert any(x and "6 नई जोखिम-बात" in str(x) for x in T), T
        # 4) रिपोर्ट में कार्ड
        await pg.click('[data-tab="report"]'); await pg.evaluate("S.repSel='';renderReport()"); await pg.wait_for_timeout(400)
        txt=await pg.inner_text("#p-report")
        for s in ["ऑडिटर की नज़र","बिल नंबर का क्रम टूटा","#3","कमल","राजू","आज भाव बदले (2)"]: assert s in txt, s
        assert "सेब" not in await pg.inner_text(".sau-rt"), "3 दिन पुराना भाव आज की सूची में नहीं"
        assert await pg.evaluate("SAU.fresh()")==0, "कार्ड देखा = नई बात शून्य"
        assert await pg.evaluate("__bz")==0, "मालिक के फ़ोन पर कोई बीप/झटका नहीं"
        sw=await pg.evaluate("document.documentElement.scrollWidth"); assert sw<=360, f"स्क्रीन से बाहर {sw}"
        await pg.locator(".sau").screenshot(path=f"{SHOTS}/sau-1-card-360.png")
        await pg.screenshot(path=f"{SHOTS}/sau-2-report-360.png",full_page=True)
        # 5) नई 🔴 बात आई = फिर गिनती में
        # (एक ही evaluate में — बीच में Firebase-सुनना S.priceLog बदल दे तो नई बात खो जाती थी; CI में कभी-कभी फ़ेल)
        f1=await pg.evaluate("[(S.priceLog=[{itemId:'gobhi',name:'गोभी',field:'sale',old:60,new:20,ts:Date.now(),byName:'कमल',w:'खरीद से नीचे'}].concat(S.priceLog||[])),SAU.fresh(),(()=>{const d=S.billsDate,s=new Set(JSON.parse(localStorage.getItem('se_saub_'+d)||'[]'));return SAU.reds(d).filter(k=>!s.has(k))})()]")
        f1=f1[1:]; assert f1[0]==1, f1
        # 6) साथी के फ़ोन पर कुछ नहीं, और बिलिंग चलती रहे
        h=await pg.evaluate("(()=>{S.isOwner=false;const x=[SAU.html(),SAU.ratesHTML(),SAU.note(),SAU.rows().length];S.isOwner=true;return x})()")
        assert h==["","","",0], h
        await pg.evaluate("toast=toast0;S.tab='bill';showTab()"); await pg.wait_for_timeout(200)
        n0=await pg.evaluate("S.dayBills.length")
        await pg.evaluate("""async()=>{S.mode='walk';S.cart=[{key:'k1',id:'aloo',name:'आलू',unit:'kg',qty:1,rate:50,board:50,amt:50}];S.chk={no:'',disc:0,pay:'cash',given:'',cashPart:'',upiOk:false};await saveBill()}"""); await pg.wait_for_timeout(1500)
        assert await pg.evaluate("S.dayBills.length")>n0 or await pg.evaluate("S.cart.length")==0, "बिल बना"
        assert not errs, errs
        print("✅ ऑडिटर टेस्ट पास")
        await b.close()
asyncio.run(main())
