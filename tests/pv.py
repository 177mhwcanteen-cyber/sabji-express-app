"""🟢12 कल का भाव (15-12-2026, विक्रम जी: "कल का भाव जोड़ो") — pub/rates में `pv`:
आज बदला भाव → pv = कल का (आज दो बार बदला तो priceLog का सबसे पहला पुराना), आज नहीं बदला → pv नहीं, pv = आज वाला तो नहीं;
पुराना ढाँचा (id n e u s c p h b o) वैसा ही; ख़रीद भाव (cost) कभी नहीं। उपयोग: python3 tests/pv.py <www> <shots>"""
import asyncio, json, os, sys, threading, http.server, functools, re
from playwright.async_api import async_playwright
H=os.path.dirname(os.path.abspath(__file__)); R=os.path.join(H,".."); WWW=os.path.abspath(sys.argv[1]); SHOTS=sys.argv[2] if len(sys.argv)>2 else "/tmp"; PORT=8835
os.makedirs(SHOTS,exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",PORT),functools.partial(Q,directory=WWW));threading.Thread(target=srv.serve_forever,daemon=True).start()
MOCK=open(H+"/mock-firebase.js",encoding="utf8").read()+"\ntry{firebase.firestore.FieldValue.delete=firebase.firestore.FieldValue.delete||(()=>null)}catch(e){}\n"+open(os.path.join(R,"node_modules/jsbarcode/dist/JsBarcode.all.min.js"),encoding="utf8").read()
CFG="""window.SE_CONFIG={org:"sabji",firebase:{apiKey:"TEST",projectId:"t"},ownerHash:"465bf0ff70fca5f4025f1dab7dd7a1ad8298b39f1635f64b0ad3cfa0bb78c334",ownerName:"विक्रम जी",updateUrl:"",photoUrl:""};"""

async def main():
    errs=[]
    users={"sabziexpress3600@gmail.com":{"uid":"own","pw":"secret123"}}
    async with async_playwright() as p:
        b=await p.chromium.launch()
        ctx=await b.new_context(viewport={"width":360,"height":800},service_workers="block");pg=await ctx.new_page()
        pg.on("pageerror",lambda e: errs.append(str(e)))
        await pg.add_init_script(f"window.__MOCK__={{}};window.__USERS__={json.dumps(users)};window.print=()=>{{}};window.confirm=()=>true;window.alert=()=>{{}};")
        await pg.route("**/lib/vendor.js",lambda r: r.fulfill(body=MOCK,content_type="application/javascript"))
        await pg.route("**/config.js",lambda r: r.fulfill(body=CFG,content_type="application/javascript"))
        await pg.route(re.compile(r"^(?!http://127\.0\.0\.1).*"),lambda r: r.abort())
        await pg.goto(f"http://127.0.0.1:{PORT}/index.html");await pg.wait_for_selector("#lock:not([hidden])")
        await pg.click('[data-lg="to-owner"]');await pg.fill("#lgEmail","sabziexpress3600@gmail.com");await pg.fill("#lgPass","secret123")
        await pg.click('[data-lg="owner-go"]');await pg.wait_for_selector("#lock",state="hidden");await pg.wait_for_timeout(1200)
        r=await pg.evaluate("""async()=>{const td=Date.now(),y=td-26*3600e3;let got=null;
          S.priceLog=[{itemId:'t2',field:'sale',old:40,new:50,ts:td-60000},{itemId:'t2',field:'sale',old:50,new:60,ts:td-30000},{itemId:'t1',field:'cost',old:9,new:11,ts:td-1000}];
          S.items=[{id:'t1',name:'टमाटर',unit:'kg',sale:40,cost:25,ratePrev:30,rateTs:td-5000,cat:'veg'},
                   {id:'t2',name:'आलू',unit:'kg',sale:60,cost:20,ratePrev:50,rateTs:td-30000,cat:'veg'},
                   {id:'t3',name:'प्याज',unit:'kg',sale:35,cost:18,ratePrev:30,rateTs:y,cat:'veg'},
                   {id:'t4',name:'मूली',unit:'kg',sale:30,cost:10,ratePrev:30,rateTs:td,cat:'veg'}];
          const realDb=S.db;S.db={collection:c=>({doc:d=>({set:async v=>{got={c,d,v}}})})};
          try{await SX.pubRates(true)}finally{S.db=realDb}
          if(!got)return {err:'pub/rates नहीं लिखा'};const by={};got.v.items.forEach(i=>by[i.id]=i);
          return {c:got.c,d:got.d,pv:[by.t1&&by.t1.pv,by.t2&&by.t2.pv,by.t3&&by.t3.pv,by.t4&&by.t4.pv],keys:Object.keys(by.t1).sort(),raw:JSON.stringify(got.v)}}""")
        print("कल का भाव",json.dumps({k:v for k,v in r.items() if k!="raw"},ensure_ascii=False))
        assert not r.get("err"), r
        assert r["c"]=="pub" and r["d"]=="rates", r
        assert r["pv"][0]==30, "आज बदला → कल का भाव (ratePrev) "+str(r["pv"])
        assert r["pv"][1]==40, "आज दो बार बदला → priceLog का सबसे पहला पुराना "+str(r["pv"])
        assert r["pv"][2] is None, "कल बदला → आज pv नहीं "+str(r["pv"])
        assert r["pv"][3] is None, "भाव वही → pv नहीं "+str(r["pv"])
        assert set(["id","n","u","s","c","p","h"])<=set(r["keys"]) and set(r["keys"])<=set(["id","n","e","u","s","c","p","h","b","o","pv"]), r["keys"]
        it=json.loads(r["raw"])["items"]
        assert "cost" not in r["raw"] and not any(v in (25,20,18,10) for i in it for k,v in i.items() if k in ("s","pv")), "ख़रीद भाव खुले में"
        bad=[e for e in errs if "Firebase" not in e]
        assert not bad, bad
        print("✅ कल का भाव: pv सही, पुराना ढाँचा वही, ख़रीद भाव नहीं")
    srv.shutdown()

asyncio.run(main())
