"""🚨 बिल-कतार (15-12-2026, 177 से): एक बिल पक्की गलती (permission-denied) से अटके तो बाकी बिल फिर भी जाएँ;
पट्टी पर कारण; 3 बार के बाद अटका बिल days/_obx में → विक्रम जी का फोन उसे साथी के नाम से चढ़ाए। नेट वाली गलती पर कतार रुके।
बिल-सेव पर "अनुमति नहीं" से बिलिंग रुकती नहीं (बिल कतार में, saveErr)।
उपयोग: python3 tests/obq.py <www फ़ोल्डर>"""
import asyncio, os, sys, threading, http.server, functools
from playwright.async_api import async_playwright

WWW = os.path.abspath(sys.argv[1])
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8772), functools.partial(http.server.SimpleHTTPRequestHandler, directory=WWW))
srv.RequestHandlerClass.log_message = lambda *a: None
threading.Thread(target=srv.serve_forever, daemon=True).start()
errs = []

FAKE = """(()=>{const D={};window.__D=D;window.__bad=new Set();window.__soft=new Set();
  const doc=(c,id)=>{const k=c+'/'+id;return {id,ref:null,
    async set(v){const no=c.match(/\\/bills$/)?id:'';if(no&&__bad.has(no))throw {code:'permission-denied',message:'Missing or insufficient permissions.'};
      if(no&&__soft.has(no))throw {code:'unavailable',message:'offline'};D[k]=JSON.parse(JSON.stringify(v));},
    async get(){return {exists:k in D,data:()=>D[k],id}},async update(v){D[k]={...(D[k]||{}),...v}},async delete(){delete D[k]}}};
  const col=c=>({doc:id=>doc(c,id),async get(){const ds=Object.keys(D).filter(k=>k.startsWith(c+'/')&&!k.slice(c.length+1).includes('/')).map(k=>{const id=k.slice(c.length+1),d=doc(c,id);d.ref=d;return {id,data:()=>D[k],ref:d}});return {docs:ds,size:ds.length}},
    where(){return this},orderBy(){return this},limit(){return this},onSnapshot(){return ()=>{}}});
  return {collection:col,doc:p=>{const i=p.lastIndexOf('/');return doc(p.slice(0,i),p.slice(i+1))}}})()"""


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await (await b.new_context(viewport={"width": 360, "height": 780}, service_workers="block")).new_page()
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.route("**/config.js", lambda r: r.fulfill(body="window.SE_CONFIG={};", content_type="application/javascript"))
        await pg.goto("http://127.0.0.1:8772/index.html"); await pg.wait_for_timeout(1500)
        r = await pg.evaluate("""async()=>{const d=today(),o={};S.db=""" + FAKE + """;S.demo=false;S.uid='u1';S.isOwner=false;
          const mk=no=>({bill:{no,ts:Date.now(),date:d,by:'u1',byName:'कमल',mode:'walk',lines:[],sub:10,total:10,pay:{cash:10,upi:0,udhar:0},payMode:'cash',cost:0,settled:true,cancelled:false,partyId:'',partyName:'VIP',custPhone:'',custName:''},done:{},localStock:true});
          __bad.add('QX1');saveOutbox([mk('QX1'),mk('QX2'),mk('QX3')]);
          await flushOutbox();o.a=outbox().map(x=>x.bill.no);o.err=(outbox()[0]||{}).err;o.bar=document.getElementById('netbar').textContent;
          o.saved23=('days/'+d+'/bills/QX2' in __D)&&('days/'+d+'/bills/QX3' in __D);
          await flushOutbox();await flushOutbox();o.b=outbox().map(x=>x.bill.no);o.obx=Object.keys(__D).filter(k=>k.startsWith('days/_obx/meta/'));
          /* नेट वाली गलती: कतार रुके, बिल फोन में रहें */
          __soft.add('QS1');saveOutbox([mk('QS1'),mk('QS2')]);await flushOutbox();o.soft=outbox().map(x=>x.bill.no);o.softBar=document.getElementById('netbar').textContent;__soft.clear();await flushOutbox();o.soft2=outbox().length;
          /* विक्रम जी का फोन: बचाया बिल साथी के नाम से चढ़े, डिब्बा खाली */
          __bad.clear();S.isOwner=true;o.own=await OBR.owner();o.obx2=Object.keys(__D).filter(k=>k.startsWith('days/_obx/meta/')).length;
          const q=__D['days/'+d+'/bills/QX1'];o.saved1=!!q;o.by=q&&q.by;S.isOwner=false;return o}""")
        print({k: v for k, v in r.items() if k != "bar"}, r["bar"])
        assert r["a"] == ["QX1"] and r["saved23"] and r["err"]["c"] == "permission-denied" and r["err"]["n"] == 1 and "अनुमति" in r["bar"], r
        assert r["b"] == [] and len(r["obx"]) == 1, r
        assert r["soft"] == ["QS1", "QS2"] and "नेट" in r["softBar"] and r["soft2"] == 0, r
        assert r["own"] == 1 and r["obx2"] == 0 and r["saved1"] and r["by"] == "u1", r
        assert not errs, errs
        print("✅ बिल-कतार टेस्ट पास")
        await b.close()

asyncio.run(main())
