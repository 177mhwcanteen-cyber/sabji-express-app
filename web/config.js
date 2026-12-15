/* सब्ज़ी एक्सप्रेस — सेटिंग
   firebase: Firebase कंसोल → Project settings → Web app से मिला कोड यहाँ आता है।
   (यह गुप्त नहीं है — डेटा की सुरक्षा firestore.rules से होती है) */
window.SE_CONFIG = {
  org: "sabji", // 🔒 संस्था-पहरा (scripts/org-guard.mjs) — कभी mh177/bhairav नहीं
  firebase: {
    apiKey: "AIzaSyBBaZF1E58Ybxemy5HPj8T3L0gnyg9eOPI",
    authDomain: "sabji-express-9a8f0.firebaseapp.com",
    projectId: "sabji-express-9a8f0",
    storageBucket: "sabji-express-9a8f0.firebasestorage.app",
    messagingSenderId: "166609299174",
    appId: "1:166609299174:web:f1740cac2f75273fbf7d27"
  },
  // मालिक की ईमेल की छाप (SHA-256) — ईमेल यहाँ साफ़ नहीं लिखी जाती
  ownerHash: "d05c53d3cdca521782c90e21f807a1add61726965096709cb1ae4f3612b96151",
  ownerName: "विक्रम जी",
  // Google Apps Script वेब-ऐप का URL (…/exec) — खरीद के बिल की फोटो Drive में भेजने के लिए
  photoUrl: "",
  updateUrl: "https://177mhwcanteen-cyber.github.io/sabji-express-app/",
  // 📲 15-12-2026: ऐप के अंदर से नया APK (web/se-apk.js) — सिर्फ़ इसी ऐप की GitHub Releases (177/भैरव से कभी न मिले)
  apk: { repo: "177mhwcanteen-cyber/sabji-express-app", name: "sabji-express.apk", pkg: "in.sabjiexpress.billing" },
  // 🔐 रुके बिल का ताले वाला बैकअप (web/se-bkp.js) — निजी रिपो sabji-hisab की chabi/pub.json (बदले तो यह भी बदलो)
  bkp: { kid: "k1797337284", pub: "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA3LBR83BsA6s280YmZlJLNSjJ3Yoyw2EYowwPEO0NDLgi7OuujVRgdL8Tf707KRJupuWEe4qAJWKjgHlsW3pk3tGEwoc2LQelbPHKfrbj+Mh+L3pa9ytllZa0zkGwyWqJTY1U0pZxBxh8A2mulltlvQgKO3xN3shCAbDLSKd6otXI8ZO5oEF9s5ODl4dBUcNC6B2Rpzbhi+yyAWFdpkcFsuYvKItg0Phj0j8tlwu1cQ1pKb0hJssETTP6gFNrWAAESVIJ4w5Hh/rN1ZRsaihUvSwwZ407dWXObTFAXtQFpUN6nisFQ6CthDkSEQScxb99DhtWGM84i8XVqt/JfxFiVwIDAQAB" },
  bkpWa: "9509553600", // 📤 रुके बिल की फ़ाइल WhatsApp पर इसी नंबर (मालिक) को
};
