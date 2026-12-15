"""(15-12-2026: 177 MH का tests/bkp.py, सब्ज़ी एक्सप्रेस के लिए — संस्था sabji)
🔐 कोई बिल कभी न अटके (13-12-2026, विक्रम जी): ⏳ पट्टी पर साफ़ कारण + बटन, ताले वाला बैकअप (Downloads/VBE-बिल-बैकअप),
📤 WhatsApp 9509553600, मालिक के फ़ोन से चढ़ाना (बिल-नंबर से दोहराव कभी नहीं), Firebase सीमा का समय (भारत), 70% चेतावनी।
नकली प्लगइन (bkpWrite/bkpRead/shareFile) + Python से ताला खोलकर जाँच (हिसाब-रिपो scripts/bkp.py वाला तरीका)।
उपयोग: python3 tests/bkp.py <www> <shots>"""
import asyncio, base64, json, os, sys, threading, http.server, functools, re
from playwright.async_api import async_playwright
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa, padding
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
H=os.path.dirname(os.path.abspath(__file__)); R=os.path.join(H,".."); WWW=os.path.abspath(sys.argv[1]); PORT=8823
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",PORT),functools.partial(Q,directory=WWW));threading.Thread(target=srv.serve_forever,daemon=True).start()
MOCK=open(H+"/mock-firebase.js",encoding="utf8").read()+"\ntry{firebase.firestore.FieldValue.delete=firebase.firestore.FieldValue.delete||(()=>null)}catch(e){}\n"+open(os.path.join(R,"node_modules/jsbarcode/dist/JsBarcode.all.min.js"),encoding="utf8").read()
HK=rsa.generate_private_key(public_exponent=65537,key_size=2048)
HPUB=base64.b64encode(HK.public_key().public_bytes(serialization.Encoding.DER,serialization.PublicFormat.SubjectPublicKeyInfo)).decode()
CFG="""window.SE_CONFIG={org:"sabji",firebase:{apiKey:"TEST",projectId:"t"},ownerHash:"465bf0ff70fca5f4025f1dab7dd7a1ad8298b39f1635f64b0ad3cfa0bb78c334",ownerName:"विक्रम जी",updateUrl:"",photoUrl:"",
 apk:{repo:"177mhwcanteen-cyber/sabji-express-app",name:"sabji-express.apk",pkg:"in.sabjiexpress.billing"},bkp:{kid:"kTEST",pub:"%s"},bkpWa:"9509553600"};""" % HPUB
OAEP=padding.OAEP(mgf=padding.MGF1(hashes.SHA256()),algorithm=hashes.SHA256(),label=None)
def hopen(c):
    w=[x for x in c["k"] if x["to"]=="hisab" and x["kid"]=="kTEST"][0]
    K=HK.decrypt(base64.b64decode(w["wk"]),OAEP)
    return json.loads(AESGCM(K).decrypt(base64.b64decode(c["iv"]),base64.b64decode(c["ct"]),None))
errs=[]
FAKE="""window.__fail=c=>{const db=S.db;if(!window.__col0)window.__col0=db.collection.bind(db);if(!c){db.collection=__col0;return}const B=(t)=>new Proxy(t,{get(o,k){const v=o[k];return typeof v==='function'?v.bind(o):v}});
  db.collection=p=>{const C=__col0(p);if(!/\\/bills$/.test(p))return C;return new Proxy(C,{get(o,k){if(k==='doc')return id=>{const d=o.doc(id);return new Proxy(d,{get(o2,k2){if(k2==='set')return async()=>{throw {code:c,message:c}};const v=o2[k2];return typeof v==='function'?v.bind(o2):v}})};const v=o[k];return typeof v==='function'?v.bind(o):v}})}};window.__F={files:{},share:[],calls:[]};const BT=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.BtPrinter||{};
 window.Capacitor=window.Capacitor||{};Capacitor.Plugins=Capacitor.Plugins||{};Capacitor.Plugins.BtPrinter=Object.assign(BT,{
  bkpWrite:async o=>{__F.calls.push('bkpWrite');__F.files[o.name]=o.text;return {ok:true,where:'Downloads/VBE-बिल-बैकअप/'+o.name,size:o.text.length}},
  bkpRead:async o=>__F.files[o.name]?{ok:true,text:__F.files[o.name]}:{ok:false},
  shareFile:async o=>{__F.share.push(o);return {ok:true}},
  openSettings:async o=>{__F.calls.push('set-'+o.what);return {}}});SE.isNative=true;"""
async def main():
    users={"sabziexpress3600@gmail.com":{"uid":"own","pw":"secret123"}}
    async with async_playwright() as p:
        b=await p.chromium.launch();ctx=await b.new_context(viewport={"width":400,"height":860},service_workers="block")
        pg=await ctx.new_page();pg.on("pageerror",lambda e: errs.append(str(e)))
        await pg.add_init_script(f"window.__MOCK__={{}};window.__USERS__={json.dumps(users)};window.print=()=>{{}};window.confirm=()=>true;window.alert=()=>{{}};")
        await pg.route("**/lib/vendor.js",lambda r: r.fulfill(body=MOCK,content_type="application/javascript"))
        await pg.route("**/config.js",lambda r: r.fulfill(body=CFG,content_type="application/javascript"))
        await pg.route(re.compile(r"^(?!http://127\.0\.0\.1).*"),lambda r: r.abort())
        await pg.goto(f"http://127.0.0.1:{PORT}/index.html");await pg.wait_for_selector("#lock:not([hidden])")
        await pg.click('[data-lg="to-owner"]');await pg.fill("#lgEmail","sabziexpress3600@gmail.com");await pg.fill("#lgPass","secret123")
        await pg.click('[data-lg="owner-go"]');await pg.wait_for_selector("#lock",state="hidden");await pg.wait_for_timeout(1500)
        # 1) Firebase सीमा कब खुलेगी (भारत का समय) + कारण
        q=await pg.evaluate("""()=>({w:SBK.quotaOpen(Date.parse('2026-12-13T04:30:00Z')).txt,w2:SBK.quotaOpen(Date.parse('2026-12-13T09:30:00Z')).txt,
          s:SBK.quotaOpen(Date.parse('2026-06-10T04:30:00Z')).txt,
          k:['unavailable','resource-exhausted','permission-denied','unauthenticated','xyz',''].map(c=>SBK.reason(c).k),
          qt:SBK.reason('resource-exhausted').t,rt:SBK.reason('permission-denied').t,nd:SBK.reason('unavailable').do})""")
        print(q)
        assert q["w"]=="आज दोपहर 1:30 बजे" and q["w2"]=="कल दोपहर 1:30 बजे" and q["s"]=="आज दोपहर 12:30 बजे", q
        assert q["k"]==["net","quota","rule","rule","other","wait"] and "भारत का समय" in q["qt"] and "अनुमति" in q["rt"] and "नेट दोबारा जोड़ें" in q["nd"], q
        # 2) साथी का फ़ोन: 2 बिल रुके (सीमा भरी) → पट्टी पर कारण + बटन; ताले वाला बैकअप फ़ाइल में
        await pg.evaluate(FAKE)
        r=await pg.evaluate("""async()=>{const d=new Date().toISOString().slice(0,10),mk=(no,t)=>({bill:{no,ts:Date.now(),date:d,by:S.uid,byName:'दिनेश',mode:'walk',lines:[{name:'ZQRUM',qty:1,rate:t,amt:t}],sub:t,total:t,pay:{udhar:0},payMode:'cash',cost:0,settled:true,cancelled:false,partyId:'',partyName:'',custPhone:'',custName:''},done:{},localStock:true});
          window.__mk=mk;__fail('resource-exhausted');
          S.isOwner=false;saveOutbox([mk('QA1',100),mk('QA2',250)]);await flushOutbox();netbar();const nb=document.getElementById('netbar');
          const o={bar:nb.textContent,btn:[...nb.querySelectorAll('[data-sbk]')].map(x=>x.dataset.sbk),hid:nb.hidden};
          o.ok=await SBK.backup(true);o.st=SBK.st;o.file=__F.files['ruke-bill-sabji.vbe'];o.cov=await SBK.covered();netbar();o.bar2=nb.textContent;return o}""")
        print({k:v for k,v in r.items() if k!="file"})
        assert not r["hid"] and "2 बिल भेजने बाकी" in r["bar"] and "Firebase" in r["bar"] and "भारत का समय" in r["bar"], r["bar"]
        assert r["btn"]==["send","net","wa"], r["btn"]
        assert r["ok"] and r["st"]["n"]==2 and "VBE-बिल-बैकअप" in r["st"]["where"] and r["cov"] and "ताले वाला बैकअप: 2 बिल" in r["bar2"], r
        F=json.loads(r["file"]);assert F["t"]=="vbe-bkp" and F["org"]=="sabji" and F["wa"]=="9509553600" and len(F["chunks"])==1, F
        c=F["chunks"][0];assert c["nos"]==["QA1","QA2"] and c["sum"]==350 and "QA1" not in c["ct"] and "ZQRUM" not in r["file"], c
        J=hopen(c);assert J["org"]=="sabji" and [i["bill"]["no"] for i in J["items"]]==["QA1","QA2"] and J["items"][0]["bill"]["lines"][0]["name"]=="ZQRUM", J
        # 3) नया बिल → नया टुकड़ा; पहले दो पक्के होकर कतार से गए → उनका टुकड़ा हटे; तीसरा बचा रहे
        r2=await pg.evaluate("""async()=>{const o=outbox();o.push(__mk('QA3',40));saveOutbox(o);await SBK.backup();const a=JSON.parse(__F.files['ruke-bill-sabji.vbe']).chunks.map(c=>c.nos);
          SBK.ok('QA1');SBK.ok('QA2');saveOutbox(outbox().filter(x=>x.bill.no==='QA3'));await SBK.backup();const b=JSON.parse(__F.files['ruke-bill-sabji.vbe']).chunks.map(c=>c.nos);
          /* फ़ोन की याद मिटी (ऐप का डेटा साफ़) — फ़ाइल फिर भी बचे */localStorage.removeItem('se_bkp_file');const f=await SBK.readFile();return {a,b,after:f.chunks.map(c=>c.nos)}}""")
        print(r2);assert r2["a"]==[["QA1","QA2"],["QA3"]] and r2["b"]==[["QA3"]] and r2["after"]==[["QA3"]], r2
        # 4) 📤 मालिक को WhatsApp — वही ताले वाली फ़ाइल
        w=await pg.evaluate("""async()=>{const ok=await SBK.wa();const s=__F.share[0]||{};return {ok,phone:s.phone,ext:s.ext,mime:s.mime,name:s.name,txt:s.text,data:s.data}}""")
        print({k:v for k,v in w.items() if k!="data"})
        assert w["ok"] and w["phone"]=="9509553600" and w["ext"]=="vbe" and w["name"].startswith("VBE-ruke-bill-sabji-") and "1 (₹40)" in w["txt"], w
        WF=json.loads(base64.b64decode(w["data"]).decode());assert [c["nos"] for c in WF["chunks"]]==[["QA3"]], WF
        # 5) नेट बटन → मदद-शीट (नेट नहीं) + सेटिंग खोलना
        n=await pg.evaluate("""async()=>{__fail('unavailable');S.obErr='unavailable';await SBK.net();const sh=document.getElementById('sheet');
          const t=sh.textContent;sh.querySelector('[data-sbk="set-air"]')&&sh.querySelector('[data-sbk="set-air"]').click();await new Promise(r=>setTimeout(r,100));return {t,calls:__F.calls}}""")
        print(n["calls"]);assert "एरोप्लेन" in n["t"] and "set-air" in n["calls"], n
        # 6) मालिक का फ़ोन: चाबी बने; फ़ाइल चढ़े — दोहराव कभी नहीं; दूसरी संस्था मना; बिना मालिक-चाबी वाला टुकड़ा = 🔒
        o=await pg.evaluate("""async()=>{const d=new Date().toISOString().slice(0,10);__fail(null);S.obErr='';S.isOwner=true;SBK._ok=0;S.settings=S.settings||{};delete S.settings.obk;
          await SBK.ownerKey();const oc=(await S.db.doc('ownerCfg/obk').get()).data()||{};const sm=(await S.db.doc('settings/main').get()).data()||{};const pb=(await S.db.doc('pub/obk').get()).data()||{};
          S.settings.obk=sm.obk;
          /* साथी के फ़ोन की फ़ाइल: QB2 पहले से सर्वर पर */
          await commitBill({bill:__mk('QB2',70).bill,done:{},localStock:true});
          const L=await SBK.lock(JSON.stringify({org:'sabji',byName:'दिनेश',items:[__mk('QB1',60),__mk('QB2',70)]}));
          const F={t:'vbe-bkp',v:1,org:'sabji',chunks:[{nos:['QB1','QB2'],n:2,sum:130,...L}]};
          const r1=await SBK.importText(JSON.stringify(F));const r2=await SBK.importText(JSON.stringify(F));
          const g1=(await S.db.collection('days/'+d+'/bills').doc('QB1').get()).exists;
          let bad='';try{await SBK.importText(JSON.stringify({...F,org:'mh177'}))}catch(e){bad=e.message}
          /* सिर्फ़ हिसाब-चाबी वाला टुकड़ा (मालिक की चाबी से पहले का) */
          const H=await (async()=>{const s=S.settings.obk;delete S.settings.obk;localStorage.removeItem('sbk_okey');const x=await SBK.lock(JSON.stringify({org:'sabji',items:[__mk('QB3',5)]}));S.settings.obk=s;return x})();
          const r3=await SBK.importText(JSON.stringify({t:'vbe-bkp',v:1,org:'sabji',chunks:[{nos:['QB3'],n:1,sum:5,...H}]}));
          return {oc:!!(oc.priv&&oc.pub&&oc.kid),sm:sm.obk&&sm.obk.kid===oc.kid&&!sm.obk.priv,pb:pb.kid===oc.kid&&pb.pub===oc.pub&&!pb.priv,kto:L.k.map(x=>x.to),r1,r2,g1,bad,r3,card:SBK.cardHTML()}}""")
        print({k:v for k,v in o.items() if k!="card"})
        assert o["oc"] and o["sm"] and o["pb"] and o["kto"]==["hisab","owner"], o
        assert o["r1"]["add"]==1 and o["r1"]["dup"]==1 and o["r2"]["add"]==0 and o["r2"]["dup"]==2 and o["g1"], o
        assert "दूसरी संस्था" in o["bad"] and o["r3"]["lock"]==1 and o["r3"]["add"]==0 and "रुके बिल की फ़ाइल चढ़ाएँ" in o["card"], o
        # 7) Claude की रखी फ़ाइल (claude-data/claude/obk) — GitHub raw से अपने-आप, एक बार
        PULLF=json.dumps({"files":[{"name":"sabji-1312-1200-abc.vbe","ts":1}]})
        body=await pg.evaluate("""async()=>{const L=await SBK.lock(JSON.stringify({org:'sabji',items:[__mk('QC1',9)]}));return JSON.stringify({t:'vbe-bkp',v:1,org:'sabji',chunks:[{nos:['QC1'],n:1,sum:9,...L}]})}""")
        hits=[]
        async def gh(rt):
            hits.append(rt.request.url);u=rt.request.url
            await rt.fulfill(body=PULLF if "index.json" in u else body,content_type="application/json")
        await pg.route(re.compile(r"^https://raw\.githubusercontent\.com/177mhwcanteen-cyber/sabji-express-app/claude-data/claude/obk/.*"),gh)
        pl=await pg.evaluate("""async()=>{const d=new Date().toISOString().slice(0,10);await SBK.pull();const a=(await S.db.collection('days/'+d+'/bills').doc('QC1').get()).exists;const n1=SBK.last;await SBK.pull();return {a,n1,seen:Object.keys(JSON.parse(localStorage.getItem('sbk_seen')||'{}'))}}""")
        print(pl,len(hits));assert pl["a"] and pl["n1"]["add"]==1 and pl["seen"]==["sabji-1312-1200-abc.vbe"] and len(hits)==3, (pl,hits)
        # 8) 70% पर पीली चेतावनी
        lv=await pg.evaluate("""()=>window.SRD?[SRD.level({r:0,w:0,n:1}),SRD.level({r:0,w:SRD.LIM.w*.72,n:1}),SRD.level({r:0,w:SRD.LIM.w*.85,n:1})]:null""")
        print(lv);assert lv is None or (lv[1]==70 and lv[2]==80), lv
        assert not errs, errs
        print("✅ रुके बिल / ताले वाला बैकअप टेस्ट पास")
        await b.close()
asyncio.run(main())
