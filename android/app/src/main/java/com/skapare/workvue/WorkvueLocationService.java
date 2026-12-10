package com.skapare.workvue;

import android.Manifest;
import android.app.*;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.location.Location;
import android.os.*;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import com.google.android.gms.location.*;
import com.google.android.gms.tasks.CancellationTokenSource;
import org.json.*;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.*;

/** Fail closed: server authorization is checked before every real GPS request. No offline collection. */
public class WorkvueLocationService extends Service {
    static volatile boolean running = false;
    private final ScheduledExecutorService worker = Executors.newSingleThreadScheduledExecutor();
    private FusedLocationProviderClient gps;
    private CancellationTokenSource cancellation;
    private long nextCapture = 0;
    private volatile boolean closing = false;
    private final Handler handler = new Handler(Looper.getMainLooper());
    @Override public void onCreate() {
        super.onCreate(); gps = LocationServices.getFusedLocationProviderClient(this);
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= 26) manager.createNotificationChannel(new NotificationChannel("workvue.location", "Work location", NotificationManager.IMPORTANCE_LOW));
        Intent open = new Intent(this, MainActivity.class);
        PendingIntent pending = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification notification = new NotificationCompat.Builder(this, "workvue.location").setSmallIcon(R.drawable.ic_tracking)
            .setContentTitle("WORKVUE work location").setContentText("Checked-in work tracking · open WORKVUE to check out")
            .setContentIntent(pending).setOngoing(true).setPriority(NotificationCompat.PRIORITY_LOW).build();
        startForeground(4701, notification); running = true;
        worker.scheduleWithFixedDelay(this::tick, 0, 30, TimeUnit.SECONDS);
    }
    @Override public int onStartCommand(Intent intent, int flags, int id) { return START_NOT_STICKY; }
    private void stopTracking() { closing = true; handler.post(this::stopSelf); }
    private JSONObject session(SecureVault vault, JSONObject config) throws Exception {
        String saved = vault.get(config.getString("sessionKey")); if (saved == null) throw new IllegalStateException("Signed out");
        JSONObject session = new JSONObject(saved);
        if (session.optLong("expires_at") <= System.currentTimeMillis()/1000 + 60) {
            String authUrl = config.getString("authUrl"); java.net.URL u = new java.net.URL(authUrl);
            if (!"https".equals(u.getProtocol()) || !u.getHost().endsWith(".supabase.co")) throw new IllegalStateException("Invalid authentication host");
            JSONObject refreshed = NativeApi.post(authUrl + "/auth/v1/token?grant_type=refresh_token", null, config.getString("publicKey"), new JSONObject().put("refresh_token", session.getString("refresh_token")));
            refreshed.put("expires_at", System.currentTimeMillis()/1000 + refreshed.getLong("expires_in"));
            // Logout may have raced the request; never recreate a removed session.
            if (vault.get(config.getString("sessionKey")) == null || closing) throw new IllegalStateException("Signed out");
            if (!vault.replaceIfUnchanged(config.getString("sessionKey"), saved, refreshed.toString())) throw new IllegalStateException("Session changed"); session = refreshed;
        }
        return session;
    }
    private void tick() {
        if (closing) return;
        try {
            SecureVault vault = new SecureVault(this); String raw = vault.get("tracking.config"); if (raw == null) { stopTracking(); return; }
            JSONObject config = new JSONObject(raw);
            if (!NativeApi.trustedEndpoint(config.getString("endpoint"))) { stopTracking(); return; }
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED ||
                (Build.VERSION.SDK_INT >= 29 && ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_BACKGROUND_LOCATION) != PackageManager.PERMISSION_GRANTED)) { stopTracking(); return; }
            String token = session(vault, config).getString("access_token");
            long requestedAt = SystemClock.elapsedRealtime();
            JSONObject authorization = NativeApi.post(config.getString("endpoint"), token, null, new JSONObject().put("action", "health")
                .put("device_id", config.getString("deviceId")).put("permission", "background").put("running", true).put("pending_count", 0));
            if (!authorization.optBoolean("start_allowed")) { stopTracking(); return; }
            long window = LocationWindow.remaining(authorization.getString("stop_at"), authorization.getString("server_time"), SystemClock.elapsedRealtime() - requestedAt);
            if (window <= 0) { stopTracking(); return; }
            handler.removeCallbacksAndMessages(null); handler.postDelayed(this::stopTracking, window);
            if (SystemClock.elapsedRealtime() < nextCapture) return;
            nextCapture = SystemClock.elapsedRealtime() + Math.max(1, authorization.getInt("interval_minutes"))*60000L;
            long deadline = SystemClock.elapsedRealtime() + window;
            String activeSessionId = authorization.getString("session_id");
            cancellation = new CancellationTokenSource();
            CurrentLocationRequest request = new CurrentLocationRequest.Builder().setPriority(Priority.PRIORITY_HIGH_ACCURACY).setMaxUpdateAgeMillis(0).setDurationMillis(Math.min(20000L, window)).build();
            gps.getCurrentLocation(request, cancellation.getToken()).addOnSuccessListener(location -> {
                if (location == null || closing || SystemClock.elapsedRealtime() >= deadline) return;
                if (Build.VERSION.SDK_INT >= 31 ? location.isMock() : location.isFromMockProvider()) return;
                worker.execute(() -> send(location, config, activeSessionId));
            });
        } catch (Exception e) { stopTracking(); } // No network/token/authorization means no further GPS collection.
    }
    private void send(Location location, JSONObject config, String sessionId) {
        if (closing) return;
        try {
            String token = session(new SecureVault(this), config).getString("access_token");
            JSONObject point = new JSONObject().put("id", UUID.randomUUID().toString()).put("lat", location.getLatitude()).put("lng", location.getLongitude())
                .put("accuracy", location.getAccuracy()).put("captured_at", Instant.ofEpochMilli(location.getTime()).toString());
            JSONObject response = NativeApi.post(config.getString("endpoint"), token, null, new JSONObject().put("action", "sync")
                .put("device_id", config.getString("deviceId")).put("session_id", sessionId).put("points", new JSONArray().put(point)));
            if (!response.getJSONObject("config").optBoolean("start_allowed")) stopTracking();
        } catch (Exception e) { stopTracking(); }
    }
    @Override public void onDestroy() { closing = true; running = false; if (cancellation != null) cancellation.cancel(); handler.removeCallbacksAndMessages(null); worker.shutdownNow(); stopForeground(true); super.onDestroy(); }
    @Override public IBinder onBind(Intent intent) { return null; }
}
