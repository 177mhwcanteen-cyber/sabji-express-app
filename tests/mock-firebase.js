/* टेस्ट के लिए नकली Firebase (असली नेटवर्क नहीं) */
(()=>{const D=window.__MOCK__||{};window.__MOCK__=D;const subs=[];
const clone=x=>JSON.parse(JSON.stringify(x));
function coll(p){D[p]=D[p]||{};return D[p]}
let quiet=0;const notify=()=>{if(!quiet)setTimeout(()=>subs.forEach(s=>s()),0)};
function snapDoc(p,id){const c=D[p]||{};const ex=id in c;return {exists:ex,id,ref:docRef(p+"/"+id),data:()=>ex?clone(c[id]):undefined}}
function applyInc(old,d){const o={...(old||{})};for(const [k,v] of Object.entries(d)){if(v&&v.__inc!=null)o[k]=(+o[k]||0)+v.__inc;else if(v&&v.__union){const cur=o[k]||[];o[k]=cur.concat(v.__union.filter(x=>!cur.some(y=>JSON.stringify(y)===JSON.stringify(x))))}/* असली Firestore जैसा: जो पहले से है वह दोबारा नहीं */else o[k]=v}return o}
function docRef(full){const p=full.split("/");const id=p.pop();const cp=p.join("/");return {id,
 get:async()=>snapDoc(cp,id),
 set:async(d,opt)=>{const c=coll(cp);c[id]=clone(applyInc(opt&&opt.merge?c[id]:{},d));notify()},
 update:async d=>{if(!(id in coll(cp)))throw {code:"not-found"};coll(cp)[id]=clone(applyInc(coll(cp)[id],d));notify()},
 delete:async()=>{delete coll(cp)[id];notify()},
 onSnapshot:(fn)=>{const s=()=>fn(snapDoc(cp,id));subs.push(s);setTimeout(s,5);return ()=>{}}}}
const OPS={"in":(a,b)=>(b||[]).includes(a),"==":(a,b)=>a===b,">=":(a,b)=>a>=b,"<=":(a,b)=>a<=b,">":(a,b)=>a>b,"<":(a,b)=>a<b};
function q(path,filt){const F=filt||[];const ok=id=>F.every(f=>OPS[f[1]]((D[path][id]||{})[f[0]],f[2]));const o={where:(f,op,v)=>q(path,F.concat([[f,op,v]])),/* 15-12: कई where एक साथ (असली Firestore जैसा) */orderBy:()=>o,limit:()=>o,doc:id=>docRef(path+"/"+id),add:async d=>{const id="a"+Date.now().toString(36)+Math.random().toString(36).slice(2,5);await docRef(path+"/"+id).set(d);return docRef(path+"/"+id)},
 get:async()=>({docs:Object.keys(D[path]||{}).filter(ok).map(id=>snapDoc(path,id))}),
 onSnapshot:(fn)=>{const s=()=>fn({docs:Object.keys(D[path]||{}).filter(ok).map(id=>snapDoc(path,id))});subs.push(s);setTimeout(s,5);return ()=>{}}};return o}
const db={collection:q,doc:docRef,settings(){},batch(){const ops=[];const w={set:(r,d,o)=>{ops.push(()=>r.set(d,o));return w},update:(r,d)=>{ops.push(()=>r.update(d));return w},delete:r=>{ops.push(()=>r.delete());return w},commit:async()=>{quiet++;try{for(const f of ops)await f()}finally{quiet--}notify()}};return w},enablePersistence:async()=>{},runTransaction:async fn=>fn({get:r=>r.get(),set:(r,d,o)=>r.set(d,o),update:(r,d)=>r.update(d)})};
const U=window.__USERS__||{};window.__USERS__=U;
function mkAuth(){const ls=[];const a={currentUser:null,
 onAuthStateChanged(cb){ls.push(cb);setTimeout(()=>cb(a.currentUser),5);return ()=>{const i=ls.indexOf(cb);if(i>-1)ls.splice(i,1)}},
 _fire(){ls.slice().forEach(cb=>cb(a.currentUser))},
 async signInWithEmailAndPassword(e,p){const u=U[e];if(!u||u.pw!==p)throw {code:"auth/invalid-credential"};a.currentUser={uid:u.uid,email:e,emailVerified:u.v!==false,reload:async()=>{},getIdToken:async()=>"t",sendEmailVerification:async()=>{}};a._fire();return {user:a.currentUser}},
 async createUserWithEmailAndPassword(e,p){if(U[e])throw {code:"auth/email-already-in-use"};const uid="u"+Object.keys(U).length+Date.now()%1000;U[e]={uid,pw:p,v:true};a.currentUser={uid,email:e,emailVerified:true,sendEmailVerification:async()=>{},reload:async()=>{},getIdToken:async()=>"t"};a._fire();return {user:a.currentUser}},
 async signOut(){a.currentUser=null;a._fire()},async sendPasswordResetEmail(){}};return a}
const main=mkAuth();
const fb={apps:[],initializeApp(cfg,name){const app={name:name||"[DEFAULT]",auth:name?(()=>{const x=mkAuth();return ()=>x})():()=>main};fb.apps.push(app);return app},
 firestore:Object.assign(()=>db,{FieldValue:{increment:n=>({__inc:n}),arrayUnion:(...a)=>({__union:a})}}),auth:()=>main};
window.firebase=fb;window.SENative={isNative:false};})();
