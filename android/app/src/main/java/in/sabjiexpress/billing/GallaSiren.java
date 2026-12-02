package in.sabjiexpress.billing;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.Iterator;
import java.util.Locale;
import java.util.Random;

/**
 * 🚨 02-12-2026 (विक्रम जी): गल्ला-सायरन ऐप बंद हो तब भी बजे — सिर्फ़ साथी के फोन पर।
 * योजना (हर घंटे का अनजान पल, टालना, हो गया) JS वाले GTK जैसी ही; दोनों आपस में मिलते हैं (BtPrinter.sirenSync)।
 * गिनती ऐप में ही होती है — "💵 अभी गिनें" ऐप खोलकर गिनती की खिड़की खोलता है; गिनते ही JS "हो गया" लिखता है।
 * मालिक के फोन पर कभी नहीं (JS on=false भेजता है → सेवा बंद)।
 */
public class GallaSiren extends Service {
    static final String PREF = "se_gsir";
    static final String CH_RUN = "se_gsir_run", CH_RING = "se_gsir_ring2";
    static final int NID_RUN = 4701, NID_RING = 4702;
    static final String A_SNZ = "in.sabjiexpress.billing.GSIR_SNZ", A_MUTE = "in.sabjiexpress.billing.GSIR_MUTE",
        A_TICK = "in.sabjiexpress.billing.GSIR_TICK";
    static final String EXTRA_GO = "gsirGo";
    static final long RING_MS = 60000L;

    static volatile GallaSiren inst;
    static volatile boolean running = false;
    static volatile int ringingH = -1;

    private final Handler h = new Handler(Looper.getMainLooper());
    private MediaPlayer mp;
    private long ringEnd = 0;
    private PowerManager.WakeLock wl;
    private final Random rnd = new Random();

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREF, Context.MODE_PRIVATE); }

    static String today() {
        Calendar k = Calendar.getInstance();
        return String.format(Locale.US, "%04d-%02d-%02d", k.get(Calendar.YEAR), k.get(Calendar.MONTH) + 1, k.get(Calendar.DAY_OF_MONTH));
    }

    static long hStart(int hr) {
        Calendar k = Calendar.getInstance();
        k.set(Calendar.HOUR_OF_DAY, hr); k.set(Calendar.MINUTE, 0); k.set(Calendar.SECOND, 0); k.set(Calendar.MILLISECOND, 0);
        return k.getTimeInMillis();
    }

    /** "9-14,17-21" → [9..13, 17..20] */
    static ArrayList<Integer> hours(Context c) {
        ArrayList<Integer> o = new ArrayList<>();
        String w = prefs(c).getString("wins", "9-14,17-21");
        for (String p : w.split(",")) {
            String[] a = p.trim().split("-");
            if (a.length != 2) continue;
            try {
                int f = Integer.parseInt(a[0].trim()), t = Integer.parseInt(a[1].trim());
                for (int x = f; x < t; x++) if (x >= 0 && x < 24 && !o.contains(x)) o.add(x);
            } catch (Exception ignore) { }
        }
        java.util.Collections.sort(o);
        return o;
    }

    /** आज की योजना {h:{due,snz,rung,first,done}} — दिन बदला तो नई */
    static synchronized JSONObject plan(Context c) {
        SharedPreferences p = prefs(c);
        try {
            if (today().equals(p.getString("d", ""))) return new JSONObject(p.getString("st", "{}"));
        } catch (Exception ignore) { }
        p.edit().putString("d", today()).putString("st", "{}").apply();
        return new JSONObject();
    }

    static synchronized void savePlan(Context c, JSONObject st) {
        prefs(c).edit().putString("d", today()).putString("st", st.toString()).apply();
    }

    /** घटना JS तक (ऐप खुलते ही gtrk.log में जाती है) */
    static synchronized void ev(Context c, String e, int hr) {
        try {
            SharedPreferences p = prefs(c);
            JSONArray a = new JSONArray(p.getString("ev", "[]"));
            if (a.length() > 200) a = new JSONArray();
            JSONObject o = new JSONObject();
            o.put("ev", e); o.put("h", hr); o.put("ts", System.currentTimeMillis()); o.put("d", today()); o.put("nat", 1);
            a.put(o);
            p.edit().putString("ev", a.toString()).apply();
        } catch (Exception ignore) { }
    }

    static JSONObject slot(JSONObject st, int hr, Random r) throws Exception {
        String k = String.valueOf(hr);
        JSONObject x = st.optJSONObject(k);
        if (x == null) {
            x = new JSONObject();
            x.put("due", hStart(hr) + (5 + r.nextInt(46)) * 60000L);
            x.put("snz", 0); x.put("rung", 0); x.put("done", 0);
            st.put(k, x);
        }
        return x;
    }

    /** JS और सेवा की योजना मिलाना: हो गया = कोई भी; टाला/बजा = ज़्यादा वाला; पल = जिसने ज़्यादा काम किया उसका */
    static synchronized JSONObject merge(Context c, JSONObject js) {
        JSONObject st = plan(c);
        try {
            if (js != null) {
                Iterator<String> it = js.keys();
                while (it.hasNext()) {
                    String k = it.next();
                    JSONObject a = js.optJSONObject(k);
                    if (a == null) continue;
                    JSONObject b = st.optJSONObject(k);
                    if (b == null) { st.put(k, new JSONObject(a.toString())); continue; }
                    int as = a.optInt("snz", 0), bs = b.optInt("snz", 0), ar = a.optInt("rung", 0), br = b.optInt("rung", 0);
                    boolean jsNewer = as > bs || (as == bs && ar > br) || a.optLong("act", 0) > b.optLong("act", 0);
                    JSONObject m = new JSONObject();
                    m.put("due", jsNewer ? a.optLong("due", b.optLong("due")) : b.optLong("due", a.optLong("due")));
                    m.put("snz", Math.max(as, bs));
                    m.put("rung", Math.max(ar, br));
                    m.put("done", (a.optInt("done", 0) | b.optInt("done", 0)));
                    long af = a.optLong("first", 0), bf = b.optLong("first", 0);
                    if (af > 0 || bf > 0) m.put("first", af == 0 ? bf : bf == 0 ? af : Math.min(af, bf));
                    m.put("act", Math.max(a.optLong("act", 0), b.optLong("act", 0)));
                    st.put(k, m);
                }
            }
        } catch (Exception ignore) { }
        savePlan(c, st);
        return st;
    }

    @Override
    public IBinder onBind(Intent i) { return null; }

    @Override
    public void onCreate() {
        super.onCreate();
        inst = this;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        inst = this;
        if (!prefs(this).getBoolean("on", false)) { stopAll(); return START_NOT_STICKY; }
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && nm != null) {
            NotificationChannel a = new NotificationChannel(CH_RUN, "गल्ला पहरा (चालू)", NotificationManager.IMPORTANCE_MIN);
            a.setShowBadge(false);
            nm.createNotificationChannel(a);
            NotificationChannel b = new NotificationChannel(CH_RING, "🚨 गल्ला सायरन", NotificationManager.IMPORTANCE_HIGH);
            b.setSound(null, null); // आवाज़ हम खुद अलार्म-धारा पर बजाते हैं (साइलेंट में भी)
            b.enableVibration(true);
            b.setVibrationPattern(new long[]{0, 700, 400, 700, 400, 700});
            b.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            b.setBypassDnd(true);
            nm.createNotificationChannel(b);
        }
        Notification n = builder(CH_RUN)
            .setContentTitle("💵 गल्ला पहरा चालू")
            .setContentText(winTxt() + " · हर घंटे गल्ला गिनना है")
            .setSmallIcon(getApplicationInfo().icon)
            .setContentIntent(openPi(-1))
            .setOngoing(true)
            .build();
        try {
            if (Build.VERSION.SDK_INT >= 34) startForeground(NID_RUN, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
            else startForeground(NID_RUN, n);
        } catch (Exception e) {
            stopSelf();
            return START_NOT_STICKY;
        }
        running = true;
        String a = intent != null ? intent.getAction() : null;
        if (A_SNZ.equals(a)) snooze();
        else if (A_MUTE.equals(a)) stopSound();
        h.removeCallbacks(loop);
        h.post(loop);
        return START_STICKY;
    }

    private String winTxt() {
        return prefs(this).getString("wins", "9-14,17-21").replace(",", ", ");
    }

    private Notification.Builder builder(String ch) {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.O ? new Notification.Builder(this, ch) : new Notification.Builder(this);
    }

    private PendingIntent openPi(int hr) {
        Intent o = new Intent(this, MainActivity.class);
        o.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (hr >= 0) o.putExtra(EXTRA_GO, hr);
        int pf = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        return PendingIntent.getActivity(this, hr >= 0 ? 100 + hr : 99, o, pf);
    }

    private PendingIntent actPi(String act, int code) {
        Intent i = new Intent(this, Act.class).setAction(act);
        int pf = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        return PendingIntent.getBroadcast(this, code, i, pf);
    }

    private final Runnable loop = new Runnable() {
        public void run() {
            try { tick(); } catch (Exception ignore) { }
            if (running) h.postDelayed(this, 30000L);
        }
    };

    /** हर 30 सेकंड: कोई घंटा बजने लायक? */
    private void tick() throws Exception {
        SharedPreferences p = prefs(this);
        if (!p.getBoolean("on", false)) { stopAll(); return; }
        long now = System.currentTimeMillis();
        if (ringingH >= 0) {
            if (now > ringEnd) noResponse();
            return;
        }
        // ऐप सामने खुला हो तो ऐप खुद बजाता है (दोहरा नहीं)
        if (now - p.getLong("fg", 0) < 50000L) { wake(now + 60000L); return; }
        Calendar k = Calendar.getInstance();
        int H = k.get(Calendar.HOUR_OF_DAY);
        JSONObject st = plan(this);
        long nextDue = 0;
        int ring = -1;
        for (int hr : hours(this)) {
            if (hr > H) break;
            long s0 = hStart(hr);
            JSONObject old = st.optJSONObject(String.valueOf(hr));
            boolean pendRung = old != null && old.optInt("rung", 0) > 0 && old.optInt("done", 0) == 0;
            if (now - s0 > 180 * 60000L || (now - s0 > 100 * 60000L && !pendRung)) continue;
            JSONObject x = slot(st, hr, rnd);
            if (x.optInt("done", 0) == 1) continue;
            long due = x.optLong("due", 0);
            if (now >= due) { ring = hr; break; }
            if (nextDue == 0 || due < nextDue) nextDue = due;
        }
        savePlan(this, st);
        if (ring >= 0) startRing(ring);
        else wake(nextDue > 0 ? nextDue : now + 15 * 60000L);
    }

    /** फोन सो जाए तब भी अगला पल न छूटे — AlarmManager से जगाना (बिना खास इजाज़त, कुछ सेकंड आगे-पीछे) */
    private void wake(long at) {
        try {
            AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
            Intent i = new Intent(this, Act.class).setAction(A_TICK);
            int pf = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
            PendingIntent pi = PendingIntent.getBroadcast(this, 7, i, pf);
            long in = Math.max(20000L, at - System.currentTimeMillis());
            if (Build.VERSION.SDK_INT >= 23) am.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, SystemClock.elapsedRealtime() + in, pi);
            else am.set(AlarmManager.ELAPSED_REALTIME_WAKEUP, SystemClock.elapsedRealtime() + in, pi);
        } catch (Exception ignore) { }
    }

    private synchronized void startRing(int hr) throws Exception {
        JSONObject st = plan(this);
        JSONObject x = slot(st, hr, rnd);
        x.put("rung", x.optInt("rung", 0) + 1);
        if (x.optLong("first", 0) == 0) x.put("first", System.currentTimeMillis());
        x.put("act", System.currentTimeMillis());
        savePlan(this, st);
        ev(this, "ring", hr);
        ringingH = hr;
        ringEnd = System.currentTimeMillis() + RING_MS;
        boolean can = x.optInt("snz", 0) < 2;
        String who = prefs(this).getString("name", "");
        Notification.Builder b = builder(CH_RING)
            .setContentTitle("🚨 गल्ला गिनने का समय!")
            .setContentText((who.isEmpty() ? "" : who + " जी, ") + "अभी गल्ला गिनें — विक्रम जी ने बोला है 🙏")
            .setStyle(new Notification.BigTextStyle().bigText((who.isEmpty() ? "" : who + " जी, ") + "विक्रम जी ने बोला है — अभी गल्ला खोलकर नोट गिनें और ऐप में रकम डालें (1 मिनट)।"
                + (can ? "" : "\n⏰ इस घंटे 2 बार टाल चुके — अब गिनना ज़रूरी है")))
            .setSmallIcon(getApplicationInfo().icon)
            .setContentIntent(openPi(hr))
            .setFullScreenIntent(openPi(hr), true)
            .setCategory(Notification.CATEGORY_ALARM)
            .setPriority(Notification.PRIORITY_MAX)
            .setAutoCancel(true)
            .setOngoing(true)
            .addAction(new Notification.Action.Builder(null, "💵 अभी गिनें", openPi(hr)).build());
        if (can) b.addAction(new Notification.Action.Builder(null, "⏰ 20 मिनट बाद", actPi(A_SNZ, 1)).build());
        b.addAction(new Notification.Action.Builder(null, "🔇 आवाज़ बंद", actPi(A_MUTE, 2)).build());
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(NID_RING, b.build());
        startSound();
        h.postDelayed(new Runnable() { public void run() { try { if (ringingH >= 0 && System.currentTimeMillis() >= ringEnd) noResponse(); } catch (Exception ignore) { } } }, RING_MS + 500);
    }

    /** 60 सेकंड कोई जवाब नहीं → 🔕 दर्ज, 5 मिनट बाद फिर */
    private synchronized void noResponse() throws Exception {
        int hr = ringingH;
        stopSound();
        ringingH = -1;
        if (hr < 0) return;
        ev(this, "nores", hr);
        JSONObject st = plan(this);
        JSONObject x = slot(st, hr, rnd);
        x.put("due", System.currentTimeMillis() + 5 * 60000L);
        x.put("act", System.currentTimeMillis());
        savePlan(this, st);
        cancelRing();
        wake(System.currentTimeMillis() + 5 * 60000L);
    }

    private synchronized void snooze() {
        try {
            JSONObject st = plan(this);
            Calendar k = Calendar.getInstance();
            int hr = ringingH >= 0 ? ringingH : k.get(Calendar.HOUR_OF_DAY);
            JSONObject x = slot(st, hr, rnd);
            if (x.optInt("snz", 0) >= 2) { stopSound(); return; }
            x.put("snz", x.optInt("snz", 0) + 1);
            x.put("due", System.currentTimeMillis() + (20 + rnd.nextInt(5)) * 60000L);
            x.put("act", System.currentTimeMillis());
            savePlan(this, st);
            ev(this, "snz", hr);
            ringingH = -1;
            stopSound();
            cancelRing();
            wake(x.optLong("due"));
        } catch (Exception ignore) { }
    }

    /** "💵 अभी गिनें" दबाया (MainActivity से) — आवाज़ बंद, 10 मिनट में गिनती न हुई तो फिर */
    static void go(Context c, int hr) {
        try {
            ev(c, "go", hr);
            JSONObject st = plan(c);
            JSONObject x = slot(st, hr, new Random());
            x.put("due", System.currentTimeMillis() + 10 * 60000L);
            x.put("act", System.currentTimeMillis());
            savePlan(c, st);
            prefs(c).edit().putInt("open", hr).apply();
        } catch (Exception ignore) { }
        GallaSiren s = inst;
        if (s != null) { ringingH = -1; s.stopSound(); s.cancelRing(); }
    }

    private void cancelRing() {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(NID_RING);
    }

    private Uri alarmUri() {
        Uri u = null;
        try { u = RingtoneManager.getActualDefaultRingtoneUri(this, RingtoneManager.TYPE_ALARM); } catch (Exception ignore) { }
        if (u == null) u = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
        if (u == null) u = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
        return u;
    }

    private synchronized void startSound() {
        stopSound();
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm != null) { wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "se:gsir"); wl.acquire(RING_MS + 5000); }
        } catch (Exception ignore) { }
        try {
            mp = new MediaPlayer();
            mp.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
            mp.setDataSource(this, alarmUri());
            mp.setLooping(true);
            mp.prepare();
            mp.start();
        } catch (Exception e) {
            mp = null;
        }
    }

    synchronized void stopSound() {
        try { if (mp != null) { mp.stop(); mp.release(); } } catch (Exception ignore) { }
        mp = null;
        try { if (wl != null && wl.isHeld()) wl.release(); } catch (Exception ignore) { }
        wl = null;
    }

    private void stopAll() {
        running = false;
        ringingH = -1;
        h.removeCallbacks(loop);
        stopSound();
        cancelRing();
        try { stopForeground(true); } catch (Exception ignore) { }
        stopSelf();
    }

    @Override
    public void onDestroy() {
        running = false;
        h.removeCallbacks(loop);
        stopSound();
        if (inst == this) inst = null;
        super.onDestroy();
    }

    static void start(Context c) {
        try {
            Intent it = new Intent(c, GallaSiren.class);
            androidx.core.content.ContextCompat.startForegroundService(c, it);
        } catch (Exception ignore) { }
    }

    /** सूचना के बटन (⏰/🔇) और AlarmManager का जगाना */
    public static class Act extends BroadcastReceiver {
        @Override
        public void onReceive(Context c, Intent i) {
            String a = i.getAction();
            GallaSiren s = inst;
            if (A_SNZ.equals(a)) { if (s != null) s.snooze(); else { Intent x = new Intent(c, GallaSiren.class).setAction(A_SNZ); try { androidx.core.content.ContextCompat.startForegroundService(c, x); } catch (Exception ignore) { } } }
            else if (A_MUTE.equals(a)) { if (s != null) s.stopSound(); }
            else if (A_TICK.equals(a)) {
                if (!prefs(c).getBoolean("on", false)) return;
                if (s != null) { s.h.removeCallbacks(s.loop); s.h.post(s.loop); }
                else start(c);
            }
        }
    }

    /** फोन दोबारा चालू हो तो पहरा फिर शुरू */
    public static class Boot extends BroadcastReceiver {
        @Override
        public void onReceive(Context c, Intent i) {
            if (prefs(c).getBoolean("on", false)) start(c);
        }
    }
}
