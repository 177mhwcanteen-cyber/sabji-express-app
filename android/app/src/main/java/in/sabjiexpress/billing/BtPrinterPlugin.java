package in.sabjiexpress.billing;

import android.Manifest;
import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothSocket;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.pdf.PdfDocument;
import android.net.Uri;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileOutputStream;
import android.os.Build;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.util.Base64;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.OutputStream;
import java.util.Set;
import java.util.UUID;

/**
 * सब्ज़ी एक्सप्रेस — ब्लूटूथ थर्मल प्रिंटर (ESC/POS, Bluetooth Classic SPP) और A4 प्रिंट/PDF।
 * JS: BtPrinter.list(), BtPrinter.print({address, data(base64)}), BtPrinter.printHtml({html, name})
 */
@CapacitorPlugin(
    name = "BtPrinter",
    permissions = {
        @Permission(alias = "bt", strings = { Manifest.permission.BLUETOOTH_CONNECT }),
        @Permission(alias = "loc", strings = { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }),
        @Permission(alias = "notif", strings = { Manifest.permission.POST_NOTIFICATIONS })
    }
)
public class BtPrinterPlugin extends Plugin {
    private static final UUID SPP = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");
    /* 28-11: एक समय में एक ही छपाई — दो पर्चियाँ साथ गईं तो बाइट आपस में मिलकर "जापानी/चीनी अक्षर" छपते थे */
    private static final Object PRINT_LOCK = new Object();
    private WebView printView; // प्रिंट पूरा होने तक रखना ज़रूरी

    private boolean needPerm() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && getPermissionState("bt") != PermissionState.GRANTED;
    }

    private BluetoothAdapter adapter() {
        BluetoothManager m = (BluetoothManager) getContext().getSystemService(Context.BLUETOOTH_SERVICE);
        return m == null ? null : m.getAdapter();
    }

    @PluginMethod
    public void list(PluginCall call) {
        if (needPerm()) { requestPermissionForAlias("bt", call, "afterPermList"); return; }
        doList(call);
    }

    @PermissionCallback
    private void afterPermList(PluginCall call) {
        if (needPerm()) { call.reject("Bluetooth की अनुमति नहीं मिली"); return; }
        doList(call);
    }

    @SuppressLint("MissingPermission")
    private void doList(PluginCall call) {
        BluetoothAdapter a = adapter();
        if (a == null) { call.reject("इस फोन में Bluetooth नहीं है"); return; }
        if (!a.isEnabled()) { call.reject("फोन का Bluetooth चालू करें"); return; }
        JSArray arr = new JSArray();
        Set<BluetoothDevice> bonded = a.getBondedDevices();
        if (bonded != null) for (BluetoothDevice d : bonded) {
            JSObject o = new JSObject();
            o.put("name", d.getName());
            o.put("address", d.getAddress());
            arr.put(o);
        }
        JSObject r = new JSObject();
        r.put("devices", arr);
        call.resolve(r);
    }

    @PluginMethod
    public void print(PluginCall call) {
        if (needPerm()) { requestPermissionForAlias("bt", call, "afterPermPrint"); return; }
        doPrint(call);
    }

    @PermissionCallback
    private void afterPermPrint(PluginCall call) {
        if (needPerm()) { call.reject("Bluetooth की अनुमति नहीं मिली"); return; }
        doPrint(call);
    }

    @SuppressLint("MissingPermission")
    private void doPrint(final PluginCall call) {
        final String address = call.getString("address");
        final String data = call.getString("data");
        if (address == null || data == null) { call.reject("प्रिंटर या डेटा नहीं"); return; }
        new Thread(() -> { synchronized (PRINT_LOCK) {
            BluetoothSocket s = null;
            boolean sending = false;
            try {
                BluetoothAdapter a = adapter();
                if (a == null || !a.isEnabled()) throw new Exception("फोन का Bluetooth चालू करें");
                /* 28-11: Android 12+ में cancelDiscovery को BLUETOOTH_SCAN चाहिए — न हो तो SecurityException से छपाई ही रुक जाती थी (मैनेजर ऐप इसे runCatching में रखता है) */
                try { a.cancelDiscovery(); } catch (Exception ignore) {}
                BluetoothDevice dev = a.getRemoteDevice(address);
                byte[] bytes = Base64.decode(data, Base64.DEFAULT);
                /* 27-11: VBE मैनेजर ऐप वाला पक्का तरीका (वहाँ यही Xprinter XP-P502A ठीक छपता है) —
                   सुरक्षित → बिना-सुरक्षा → सीधा चैनल 1 (कई सस्ते प्रिंटर में "read failed, socket might closed" का इलाज) */
                Exception last = null;
                for (int k = 0; k < 3 && s == null; k++) {
                    BluetoothSocket t = null;
                    try {
                        if (k == 0) t = dev.createRfcommSocketToServiceRecord(SPP);
                        else if (k == 1) t = dev.createInsecureRfcommSocketToServiceRecord(SPP);
                        else t = (BluetoothSocket) dev.getClass().getMethod("createRfcommSocket", int.class).invoke(dev, 1);
                        t.connect(); s = t;
                    } catch (Exception ex) { last = ex; try { if (t != null) t.close(); } catch (Exception ignore) {} Thread.sleep(300); }
                }
                if (s == null) throw (last != null ? last : new Exception("जुड़ा नहीं"));
                OutputStream out = s.getOutputStream();
                sending = true;
                /* छोटे प्रिंटर का बफ़र छोटा — 128 बाइट, बीच में 25 ms (तेज़ भेजने पर बाइट छूटते/चीनी अक्षर छपते) */
                int chunk = 128;
                for (int i = 0; i < bytes.length; i += chunk) {
                    out.write(bytes, i, Math.min(chunk, bytes.length - i));
                    out.flush();
                    Thread.sleep(25);
                }
                Thread.sleep(1500);
                call.resolve();
            } catch (Exception e) {
                String m = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
                /* भेजते-भेजते टूटा तो WRITE — JS दोबारा नहीं भेजता (आधी पर्ची के ऊपर पूरी फिर जाती तो कचरा छपता) */
                call.reject((sending ? "पर्ची भेजते समय प्रिंटर छूट गया — पास रखकर 🖨️ फिर दबाएँ (" : "प्रिंटर से नहीं जुड़ा — चालू है? पास है? किसी दूसरे ऐप से तो नहीं जुड़ा? (") + (m.length() > 60 ? m.substring(0, 60) : m) + ")", sending ? "WRITE" : "CONNECT");
            } finally {
                try { if (s != null) s.close(); } catch (Exception ignore) {}
            }
        } }).start();
    }

    @PluginMethod
    public void printHtml(final PluginCall call) {
        final String html = call.getString("html", "");
        final String name = call.getString("name", "सब्ज़ी एक्सप्रेस रिपोर्ट");
        getActivity().runOnUiThread(() -> {
            try {
                WebView wv = new WebView(getActivity());
                wv.getSettings().setJavaScriptEnabled(false);
                wv.setWebViewClient(new WebViewClient() {
                    @Override
                    public void onPageFinished(WebView view, String url) {
                        PrintManager pm = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
                        PrintDocumentAdapter ad = view.createPrintDocumentAdapter(name);
                        PrintAttributes attrs = new PrintAttributes.Builder()
                            .setMediaSize(PrintAttributes.MediaSize.ISO_A4).build();
                        pm.print(name, ad, attrs);
                        call.resolve();
                    }
                });
                printView = wv;
                wv.loadDataWithBaseURL("https://localhost/", html, "text/html", "UTF-8", null);
            } catch (Exception e) {
                call.reject("प्रिंट नहीं खुला: " + e.getMessage());
            }
        });
    }

    /** बिल PDF/फोटो बनाकर WhatsApp (या कोई भी ऐप) से भेजना। phone 10 अंक हो तो सीधे उसी नंबर की चैट खुलती है। */
    @PluginMethod
    public void shareFile(PluginCall call) {
        try {
            String b64 = call.getString("data");
            String name = call.getString("name", "bill").replaceAll("[^A-Za-z0-9_-]", "_");
            boolean pdf = Boolean.TRUE.equals(call.getBoolean("pdf", true));
            String phone = call.getString("phone", "");
            String text = call.getString("text", "");
            String mime = call.getString("mime", "");
            String ext = call.getString("ext", "").replaceAll("[^A-Za-z0-9]", "");
            byte[] bytes = Base64.decode(b64, Base64.DEFAULT);
            File dir = new File(getContext().getCacheDir(), "share");
            dir.mkdirs();
            File f;
            if (mime != null && !mime.isEmpty() && ext != null && !ext.isEmpty()) {
                f = new File(dir, name + "." + ext);
                FileOutputStream os = new FileOutputStream(f);
                os.write(bytes);
                os.close();
            } else if (pdf) {
                Bitmap bm = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
                PdfDocument doc = new PdfDocument();
                PdfDocument.PageInfo pi = new PdfDocument.PageInfo.Builder(bm.getWidth(), bm.getHeight(), 1).create();
                PdfDocument.Page pg = doc.startPage(pi);
                pg.getCanvas().drawColor(Color.WHITE);
                pg.getCanvas().drawBitmap(bm, 0, 0, null);
                doc.finishPage(pg);
                f = new File(dir, name + ".pdf");
                FileOutputStream os = new FileOutputStream(f);
                doc.writeTo(os);
                os.close();
                doc.close();
            } else {
                f = new File(dir, name + ".png");
                FileOutputStream os = new FileOutputStream(f);
                os.write(bytes);
                os.close();
            }
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
            Intent it = new Intent(Intent.ACTION_SEND);
            it.setType(mime != null && !mime.isEmpty() ? mime : (pdf ? "application/pdf" : "image/png"));
            it.putExtra(Intent.EXTRA_STREAM, uri);
            if (text != null && !text.isEmpty()) it.putExtra(Intent.EXTRA_TEXT, text);
            it.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            if (phone != null && phone.length() == 10) {
                it.putExtra("jid", "91" + phone + "@s.whatsapp.net");
                for (String pkg : new String[] { "com.whatsapp", "com.whatsapp.w4b" }) {
                    try {
                        it.setPackage(pkg);
                        getActivity().startActivity(it);
                        call.resolve();
                        return;
                    } catch (ActivityNotFoundException ignore) { }
                }
                it.setPackage(null);
                it.removeExtra("jid");
            }
            Intent ch = Intent.createChooser(it, "बिल भेजें");
            ch.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(ch);
            call.resolve();
        } catch (Exception e) {
            call.reject("शेयर नहीं हुआ: " + e.getMessage());
        }
    }

    /* ================= 📍 गाड़ी की लोकेशन ================= */
    private boolean locOk() { return getPermissionState("loc") == PermissionState.GRANTED; }

    private boolean gpsOn() {
        android.location.LocationManager lm = (android.location.LocationManager) getContext().getSystemService(Context.LOCATION_SERVICE);
        if (lm == null) return false;
        try { return lm.isProviderEnabled(android.location.LocationManager.GPS_PROVIDER); } catch (Exception e) { return false; }
    }

    private JSObject trackState() {
        JSObject o = new JSObject();
        o.put("perm", locOk());
        o.put("gps", gpsOn());
        o.put("running", TrackService.running);
        o.put("lastFix", TrackService.lastFix);
        return o;
    }

    @PluginMethod
    public void trackStatus(PluginCall call) { call.resolve(trackState()); }

    @PluginMethod
    public void trackStart(PluginCall call) {
        if (!locOk()) { requestPermissionForAlias("loc", call, "afterLoc"); return; }
        startTrack(call);
    }

    @PermissionCallback
    private void afterLoc(PluginCall call) {
        if (!locOk()) { call.resolve(trackState()); return; }
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notif") != PermissionState.GRANTED) {
            requestPermissionForAlias("notif", call, "afterNotif");
            return;
        }
        startTrack(call);
    }

    @PermissionCallback
    private void afterNotif(PluginCall call) { startTrack(call); }

    private void startTrack(PluginCall call) {
        try {
            Intent it = new Intent(getContext(), TrackService.class);
            it.putExtra("name", call.getString("name", ""));
            androidx.core.content.ContextCompat.startForegroundService(getContext(), it);
        } catch (Exception e) {
            JSObject o = trackState();
            o.put("error", String.valueOf(e.getMessage()));
            call.resolve(o);
            return;
        }
        call.resolve(trackState());
    }

    @PluginMethod
    public void trackStop(PluginCall call) {
        try { getContext().stopService(new Intent(getContext(), TrackService.class)); } catch (Exception ignore) { }
        call.resolve(trackState());
    }

    @PluginMethod
    public void trackDrain(PluginCall call) {
        JSObject o = trackState();
        o.put("data", TrackService.drain(getContext()));
        call.resolve(o);
    }

    /* ================= 🚨 गल्ला-सायरन (ऐप बंद हो तब भी) — 02-12-2026 ================= */
    private JSObject sirenOut(org.json.JSONObject st) {
        JSObject o = new JSObject();
        android.content.SharedPreferences p = GallaSiren.prefs(getContext());
        o.put("native", true);
        o.put("running", GallaSiren.running);
        o.put("d", GallaSiren.today());
        o.put("st", st == null ? "{}" : st.toString());
        o.put("ev", p.getString("ev", "[]"));
        o.put("open", p.getInt("open", -1));
        o.put("notif", Build.VERSION.SDK_INT < 33 || getPermissionState("notif") == PermissionState.GRANTED);
        boolean bat = true;
        try {
            android.os.PowerManager pm = (android.os.PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
            if (pm != null && Build.VERSION.SDK_INT >= 23) bat = pm.isIgnoringBatteryOptimizations(getContext().getPackageName());
        } catch (Exception ignore) { }
        o.put("battery", bat);
        p.edit().putString("ev", "[]").putInt("open", -1).apply();
        return o;
    }

    /** JS हर 20 सेकंड: {on, name, wins:"9-14,17-21", d, st(JSON), fg} → मिली-जुली योजना + सेवा की घटनाएँ */
    @PluginMethod
    public void sirenSync(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        if (on && Build.VERSION.SDK_INT >= 33 && getPermissionState("notif") != PermissionState.GRANTED
            && !GallaSiren.prefs(getContext()).getBoolean("askedN", false)) {
            GallaSiren.prefs(getContext()).edit().putBoolean("askedN", true).apply();
            requestPermissionForAlias("notif", call, "afterSirNotif");
            return;
        }
        doSiren(call);
    }

    @PermissionCallback
    private void afterSirNotif(PluginCall call) { doSiren(call); }

    private void doSiren(PluginCall call) {
        Context c = getContext();
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        android.content.SharedPreferences.Editor e = GallaSiren.prefs(c).edit();
        e.putBoolean("on", on);
        e.putString("name", call.getString("name", ""));
        String w = call.getString("wins", "");
        if (w != null && w.length() > 0) e.putString("wins", w);
        if (Boolean.TRUE.equals(call.getBoolean("fg", false))) e.putLong("fg", System.currentTimeMillis());
        e.apply();
        org.json.JSONObject js = null;
        try {
            String d = call.getString("d", "");
            if (GallaSiren.today().equals(d)) js = new org.json.JSONObject(call.getString("st", "{}"));
        } catch (Exception ignore) { }
        org.json.JSONObject st = GallaSiren.merge(c, js);
        if (on) { if (!GallaSiren.running) GallaSiren.start(c); }
        else if (GallaSiren.running || GallaSiren.inst != null) {
            try { c.stopService(new Intent(c, GallaSiren.class)); } catch (Exception ignore) { }
        }
        call.resolve(sirenOut(st));
    }

    /** बैटरी-बचत से छूट (वरना कुछ फोन बंद ऐप की सेवा रोक देते हैं) */
    @PluginMethod
    public void sirenBattery(PluginCall call) {
        try {
            Intent it = new Intent(android.provider.Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getContext().getPackageName()));
            it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getActivity().startActivity(it);
        } catch (Exception ex) {
            try {
                Intent it = new Intent(android.provider.Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
                it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getActivity().startActivity(it);
            } catch (Exception ignore) { }
        }
        call.resolve();
    }

    @PluginMethod
    public void openLocationSettings(PluginCall call) {
        try {
            Intent it = new Intent(android.provider.Settings.ACTION_LOCATION_SOURCE_SETTINGS);
            it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getActivity().startActivity(it);
        } catch (Exception ignore) { }
        call.resolve();
    }

    /* ✉️ SMS ऐप खोलकर संदेश तैयार */
    @PluginMethod
    public void sms(PluginCall call) {
        try {
            Intent it = new Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:" + call.getString("phone", "")));
            it.putExtra("sms_body", call.getString("text", ""));
            getActivity().startActivity(it);
            call.resolve();
        } catch (Exception e) { call.reject("SMS नहीं खुला: " + e.getMessage()); }
    }

    /* टेक्स्ट फाइल (AI ऑडिट पैक) बनाकर भेजना/सेव करना */
    @PluginMethod
    public void shareText(PluginCall call) {
        try {
            String name = call.getString("name", "report").replaceAll("[^A-Za-z0-9_.-]", "_");
            File dir = new File(getContext().getCacheDir(), "share");
            dir.mkdirs();
            File f = new File(dir, name);
            FileOutputStream os = new FileOutputStream(f);
            os.write(call.getString("text", "").getBytes("UTF-8"));
            os.close();
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
            Intent it = new Intent(Intent.ACTION_SEND);
            it.setType(call.getString("mime", "text/plain"));
            it.putExtra(Intent.EXTRA_STREAM, uri);
            it.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            Intent ch = Intent.createChooser(it, "फाइल भेजें / सेव करें");
            ch.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(ch);
            call.resolve();
        } catch (Exception e) { call.reject("फाइल नहीं बनी: " + e.getMessage()); }
    }

    /* ===== 15-12-2026 (विक्रम जी: "हाँ, APK वाला काम बनाओ") — 177 MH से हू-ब-हू: सेटिंग खोलना, ऐप के अंदर APK, रुके बिल का ताले वाला बैकअप ===== */
    @PluginMethod
    public void openSettings(PluginCall call) {
        String what = call.getString("what", "app"); Context c = getContext();
        try {
            Intent i;
            switch (what) {
                case "net": i = Build.VERSION.SDK_INT >= 29 ? new Intent(android.provider.Settings.Panel.ACTION_INTERNET_CONNECTIVITY) : new Intent(android.provider.Settings.ACTION_WIRELESS_SETTINGS); break;
                case "a11y": i = new Intent(android.provider.Settings.ACTION_ACCESSIBILITY_SETTINGS); break;
                case "battery": i = new Intent(android.provider.Settings.ACTION_BATTERY_SAVER_SETTINGS); break;
                case "air": i = new Intent(android.provider.Settings.ACTION_AIRPLANE_MODE_SETTINGS); break; /* 13-12: बिल अटके तो एरोप्लेन बंद-चालू */
                case "wifi": i = new Intent(android.provider.Settings.ACTION_WIFI_SETTINGS); break;
                default: i = new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + c.getPackageName()));
            }
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); c.startActivity(i); call.resolve();
        } catch (Exception e) { call.reject("settings: " + e.getMessage()); }
    }

    /* ================= 📲 13-12-2026 (विक्रम जी): ऐप के अंदर से नया APK — डाउनलोड + इंस्टॉल-स्क्रीन =================
       सिर्फ़ इसी संस्था के GitHub Releases का लिंक (repo JS से, लिंक github.com/<repo>/releases/download/ से ही शुरू हो),
       फ़ाइल का package इसी ऐप का हो और संस्करण नया हो — तभी इंस्टॉल-स्क्रीन। हमेशा ऊपर से इंस्टॉल (पुराना ऐप हटाना नहीं, डेटा/बिल सुरक्षित)। */
    private long myCode() {
        try {
            android.content.pm.PackageInfo pi = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            return Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode;
        } catch (Exception e) { return 0; }
    }
    private boolean canInstall() {
        try { return Build.VERSION.SDK_INT < 26 || getContext().getPackageManager().canRequestPackageInstalls(); } catch (Exception e) { return false; }
    }
    private File apkFile() { File d = new File(getContext().getCacheDir(), "apk"); d.mkdirs(); return new File(d, "naya.apk"); }

    @PluginMethod
    public void apkInfo(PluginCall call) {
        JSObject r = new JSObject();
        r.put("code", myCode()); r.put("pkg", getContext().getPackageName()); r.put("can", canInstall()); r.put("sdk", Build.VERSION.SDK_INT);
        call.resolve(r);
    }
    @PluginMethod
    public void apkPerm(PluginCall call) {
        JSObject r = new JSObject(); boolean can = canInstall(); r.put("can", can);
        if (!can && Boolean.TRUE.equals(call.getBoolean("open", false)) && Build.VERSION.SDK_INT >= 26) {
            try {
                Intent i = new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); getContext().startActivity(i); r.put("opened", true);
            } catch (Exception e) { r.put("opened", false); }
        }
        call.resolve(r);
    }
    @PluginMethod
    public void apkGet(final PluginCall call) {
        final String repo = call.getString("repo", "");
        final String url = call.getString("url", "");
        if (repo == null || !repo.matches("[\\w.-]+/[\\w.-]+") || url == null || url.contains("..")
            || !url.startsWith("https://github.com/" + repo + "/releases/download/") || !url.endsWith(".apk")) { call.reject("गलत लिंक — सिर्फ़ इसी ऐप के GitHub Releases से"); return; }
        new Thread(() -> {
            File f = apkFile(); File tmp = new File(f.getPath() + ".part");
            try {
                java.net.HttpURLConnection cn = null; String u = url;
                for (int hop = 0; ; hop++) {
                    if (hop > 6) throw new Exception("बहुत redirect");
                    cn = (java.net.HttpURLConnection) new java.net.URL(u).openConnection();
                    cn.setInstanceFollowRedirects(false); cn.setConnectTimeout(20000); cn.setReadTimeout(40000);
                    cn.setRequestProperty("User-Agent", "sabji-express-app");
                    int st = cn.getResponseCode();
                    if (st >= 300 && st < 400) {
                        String loc = cn.getHeaderField("Location"); cn.disconnect();
                        if (loc == null) throw new Exception("redirect");
                        String h = Uri.parse(loc).getHost();
                        if (!loc.startsWith("https://") || h == null || !(h.equals("github.com") || h.endsWith(".githubusercontent.com"))) throw new Exception("अनजाना पता");
                        u = loc; continue;
                    }
                    if (st != 200) throw new Exception("HTTP " + st);
                    break;
                }
                long tot = cn.getContentLengthLong(), got = 0; int last = -1;
                try (java.io.InputStream in = cn.getInputStream(); FileOutputStream os = new FileOutputStream(tmp)) {
                    byte[] buf = new byte[65536]; int n;
                    while ((n = in.read(buf)) > 0) {
                        os.write(buf, 0, n); got += n;
                        int pc = tot > 0 ? (int) (got * 100 / tot) : -1;
                        if (pc != last && (pc < 0 ? got % (1 << 20) < 65536 : true)) { last = pc; JSObject p = new JSObject(); p.put("pc", pc); p.put("got", got); p.put("tot", tot); notifyListeners("apkProgress", p); }
                    }
                }
                cn.disconnect();
                if (tot > 0 && got != tot) throw new Exception("फ़ाइल अधूरी आई");
                f.delete(); if (!tmp.renameTo(f)) throw new Exception("फ़ाइल सेव नहीं");
                android.content.pm.PackageInfo ai = getContext().getPackageManager().getPackageArchiveInfo(f.getPath(), 0);
                if (ai == null) { f.delete(); throw new Exception("फ़ाइल खराब/अधूरी"); }
                if (!getContext().getPackageName().equals(ai.packageName)) { f.delete(); throw new Exception("यह दूसरे ऐप/संस्था का APK है — नहीं लगेगा"); }
                long nc = Build.VERSION.SDK_INT >= 28 ? ai.getLongVersionCode() : ai.versionCode;
                JSObject r = new JSObject(); r.put("ok", true); r.put("code", nc); r.put("mine", myCode()); r.put("size", f.length()); r.put("can", canInstall());
                call.resolve(r);
            } catch (Exception e) { tmp.delete(); call.reject("डाउनलोड नहीं हुआ: " + e.getMessage()); }
        }).start();
    }
    @PluginMethod
    public void apkOpen(PluginCall call) {
        File f = apkFile();
        if (!f.exists()) { call.reject("पहले डाउनलोड करें"); return; }
        try {
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(uri, "application/vnd.android.package-archive");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            JSObject r = new JSObject(); r.put("can", canInstall()); call.resolve(r);
        } catch (Exception e) { call.reject("इंस्टॉल-स्क्रीन नहीं खुली: " + e.getMessage()); }
    }

    /* ================= 🔐 13-12-2026: रुके बिलों का ताले वाला बैकअप — फ़ोन के Downloads/VBE-बिल-बैकअप में =================
       फ़ाइल JS में पहले से ताले में (RSA+AES) आती है; यहाँ सिर्फ़ लिखना/पढ़ना। ऐप अपडेट / कैश-सफ़ाई में नहीं मिटती।
       Android 10+ : MediaStore Downloads · Android 7-9 : ऐप का बाहरी फ़ोल्डर (Android/data/<ऐप>/files/VBE-बिल-बैकअप) */
    private static final String BKP_DIR = "VBE-बिल-बैकअप";
    private String bkpName(PluginCall call) { String n = call.getString("name", "ruke-bill.vbe"); return n.replaceAll("[^A-Za-z0-9._-]", "_"); }
    private Uri bkpFind(String name) {
        if (Build.VERSION.SDK_INT < 29) return null;
        String rel = android.os.Environment.DIRECTORY_DOWNLOADS + "/" + BKP_DIR + "/";
        Uri col = android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI;
        try (android.database.Cursor c = getContext().getContentResolver().query(col, new String[] { android.provider.MediaStore.MediaColumns._ID },
                android.provider.MediaStore.MediaColumns.DISPLAY_NAME + "=? AND " + android.provider.MediaStore.MediaColumns.RELATIVE_PATH + "=?", new String[] { name, rel }, null)) {
            if (c != null && c.moveToFirst()) return android.content.ContentUris.withAppendedId(col, c.getLong(0));
        } catch (Exception ignored) {}
        return null;
    }
    @PluginMethod
    public void bkpWrite(PluginCall call) {
        String name = bkpName(call), text = call.getString("text", "");
        byte[] b = text.getBytes(java.nio.charset.StandardCharsets.UTF_8);
        try {
            JSObject r = new JSObject();
            if (Build.VERSION.SDK_INT >= 29) {
                android.content.ContentResolver cr = getContext().getContentResolver();
                Uri u = bkpFind(name);
                if (u == null) {
                    android.content.ContentValues cv = new android.content.ContentValues();
                    cv.put(android.provider.MediaStore.MediaColumns.DISPLAY_NAME, name);
                    cv.put(android.provider.MediaStore.MediaColumns.MIME_TYPE, "application/octet-stream");
                    cv.put(android.provider.MediaStore.MediaColumns.RELATIVE_PATH, android.os.Environment.DIRECTORY_DOWNLOADS + "/" + BKP_DIR + "/");
                    u = cr.insert(android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                }
                if (u == null) throw new Exception("Downloads में जगह नहीं बनी");
                try (OutputStream os = cr.openOutputStream(u, "wt")) { if (os == null) throw new Exception("लिखना नहीं खुला"); os.write(b); }
                r.put("where", "Download/" + BKP_DIR + "/" + name);
            } else {
                File d = new File(getContext().getExternalFilesDir(null), BKP_DIR); d.mkdirs();
                File f = new File(d, name);
                try (FileOutputStream os = new FileOutputStream(f)) { os.write(b); }
                r.put("where", f.getPath());
            }
            r.put("ok", true); r.put("size", b.length); call.resolve(r);
        } catch (Exception e) { call.reject("बैकअप फ़ाइल नहीं लिखी: " + e.getMessage()); }
    }
    @PluginMethod
    public void bkpRead(PluginCall call) {
        String name = bkpName(call);
        try {
            java.io.InputStream in = null;
            if (Build.VERSION.SDK_INT >= 29) { Uri u = bkpFind(name); if (u != null) in = getContext().getContentResolver().openInputStream(u); }
            else { File f = new File(new File(getContext().getExternalFilesDir(null), BKP_DIR), name); if (f.exists()) in = new java.io.FileInputStream(f); }
            JSObject r = new JSObject();
            if (in == null) { r.put("ok", false); call.resolve(r); return; }
            java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream(); byte[] buf = new byte[16384]; int n;
            try { while ((n = in.read(buf)) > 0) bo.write(buf, 0, n); } finally { in.close(); }
            r.put("ok", true); r.put("text", new String(bo.toByteArray(), java.nio.charset.StandardCharsets.UTF_8)); call.resolve(r);
        } catch (Exception e) { call.reject("बैकअप फ़ाइल नहीं पढ़ी: " + e.getMessage()); }
    }
}
