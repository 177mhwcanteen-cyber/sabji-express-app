// 🔒 संस्था-पहरा (15-12-2026, विक्रम जी) — यह रिपो सार्वजनिक है।
// build से पहले चलता है; कुछ ग़लत मिले तो build रुकता है (बिलिंग पर कोई असर नहीं — सिर्फ़ नया अपडेट नहीं बनता)।
// रोकता है: (1) 177 MH / भैरव का डेटा या Firebase  (2) ख़रीद भाव, दुकानदार, कॉपी का हिसाब (वह निजी रिपो sabji-hisab में)
//           (3) अनजान UPI / 10 अंक के फ़ोन नंबर  (4) web/migrate.json में ख़रीद भाव.
// उपयोग: node scripts/org-guard.mjs   (जाँच: node scripts/org-guard.mjs --test)
import fs from "node:fs";
import path from "node:path";
const R = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
// जो नंबर/UPI जानबूझकर ऐप में हैं (सब्ज़ी एक्सप्रेस के अपने; दुकानदार कभी नहीं)
const OK_UPI = new Set(["9460409552@okbizaxis", "pawan@ybl" /* se-pay का नकली उदाहरण */]);
const OK_PH = new Set(["9460409552", "9509553600", "8209593527", "8528629338", "8619845800", "9166753417"]);
const UPI_RE = /[A-Za-z0-9._-]{2,}@(ybl|axl|pty|ptys|paytm|okaxis|oksbi|okicici|okhdfcbank|okbizaxis|ibl|apl|yapl|hdfcbank|icici|sbi|axisbank|kotak|federal|indus|upi)\b/g;
const PH_RE = /(?<![0-9])[6-9][0-9]{9}(?![0-9])/g;
const RULES = [
  [/\borg\s*:\s*["'](mh177|bhairav)["']/, "177/भैरव का org निशान"],
  [/"_org"\s*:\s*"(mh177|bhairav)"/, "177/भैरव का migrate निशान"],
  [/projectId\s*:\s*["'](mh177-canteen|bhairav-canteen)/, "177/भैरव का Firebase"],
  [/\bchatBuy\s*:\s*\[\s*\[/, "ख़रीद-बिल (chatBuy) — निजी रिपो में रखो"],
  [/\bsup\s*:\s*\[\s*(SD\(|\{)/, "दुकानदार-सूची (sup) — निजी रिपो में रखो"],
  [/\bcost\s*:\s*\{\s*[a-z]+\s*:\s*\d/, "ख़रीद भाव की सूची (cost:{…}) — निजी रिपो में रखो"],
  [/\bkharid\s*:\s*\[\s*[\[{]/, "कॉपी की ख़रीद (kharid) — निजी रिपो में रखो"],
  [/\bbuy\s*:\s*\[\s*\{\s*id\s*:/, "पुरानी ख़रीद (buy) — निजी रिपो में रखो"],
];
export function check(files) {
  const bad = [];
  for (const [f, t] of files) {
    for (const [re, why] of RULES) if (re.test(t)) bad.push(`${f}: ${why}`);
    for (const m of t.matchAll(UPI_RE)) if (!OK_UPI.has(m[0])) bad.push(`${f}: अनजान UPI ${m[0].replace(/^(..).*@/, "$1…@")}`);
    for (const m of t.matchAll(PH_RE)) if (!OK_PH.has(m[0])) bad.push(`${f}: अनजान फ़ोन ${m[0].slice(0, 3)}…`);
    if (f.endsWith("migrate.json")) {
      try { const j = JSON.parse(t);
        if (j._org && j._org !== "sabji") bad.push(`${f}: दूसरी संस्था (${j._org})`);
        for (const [id, it] of Object.entries(j.items || {}))
          if (+it.cost > 0 || it.buyHist || it.lastBuy) { bad.push(`${f}: ${id} में ख़रीद भाव`); break; }
      } catch (e) { bad.push(`${f}: JSON टूटा`); }
    }
  }
  return bad;
}
function walk(d, out) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (!["img", "node_modules"].includes(e.name)) walk(p, out); }
    else if (/\.(js|mjs|html|json|webmanifest)$/.test(e.name)) out.push([path.relative(R, p), fs.readFileSync(p, "utf8")]);
  }
  return out;
}
if (process.argv.includes("--test")) {
  const t = (s, n) => { const b = check([["x.js", s]]); if (b.length !== n) { console.error("❌", s, b); process.exit(1); } };
  t('const A={sale:{aloo:20}}', 0); t('const C={cost:{aloo:20}}', 1); t('chatBuy:[["2026"', 1); t('sup:[SD("a"', 1);
  t('pa=dukan123@ybl', 1); t('9460409552@okbizaxis', 0); t('ph:"9876543210"', 1); t('org:"mh177"', 1); t('org:"sabji"', 0);
  const m = check([["web/migrate.json", '{"items":{"a":{"cost":5}}}']]); if (m.length !== 1) { console.error("❌ migrate", m); process.exit(1); }
  console.log("✅ org-guard जाँच पास");
} else {
  const files = walk(path.join(R, "web"), []);
  const cfg = files.find(([f]) => f === path.join("web", "config.js"));
  const bad = check(files);
  if (!cfg || !/\borg\s*:\s*["']sabji["']/.test(cfg[1])) bad.push("web/config.js: org:\"sabji\" नहीं");
  if (bad.length) { console.error("⛔ संस्था-पहरा: build रुका —\n  " + bad.join("\n  ")); process.exit(1); }
  console.log(`🔒 संस्था-पहरा: ${files.length} फ़ाइलें ठीक (सब्ज़ी एक्सप्रेस, कोई ख़रीद भाव/दुकानदार नहीं)`);
}
