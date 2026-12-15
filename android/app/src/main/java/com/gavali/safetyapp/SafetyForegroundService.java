package com.gavali.safetyapp;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;

public class SafetyForegroundService extends Service {
    public static final String ACTION_START = "ACTION_START";
    public static final String ACTION_STOP = "ACTION_STOP";
    public static final String ACTION_UPDATE_MODE = "ACTION_UPDATE_MODE";
    public static final String ACTION_STOP_MODE = "ACTION_STOP_MODE";
    public static final String BROADCAST_MODE_STOPPED = "com.gavali.safetyapp.NOTIFICATION_MODE_STOPPED";

    public static final String PREFS_STOPS = "sakhi_notif_stops";
    public static final String MODE_SOS = "sos";
    public static final String MODE_TIMER = "timer";
    public static final String MODE_JOURNEY = "journey";

    public static final String CHANNEL_SOS_ID = "sakhi_sos_ongoing_v1";
    public static final String CHANNEL_MODES_ID = "sakhi_modes_ongoing_v1";

    public static final int NOTIF_ID_SOS = 9911;
    public static final int NOTIF_ID_TIMER = 9912;
    public static final int NOTIF_ID_JOURNEY = 9913;

    private static volatile boolean isServiceRunning = false;
    private static volatile boolean sosActive = false;
    private static volatile boolean timerActive = false;
    private static volatile boolean journeyActive = false;

    private static volatile String sosTitle = "SOS Emergency Active";
    private static volatile String sosBody = "Continuous protection active. Tap Turn Off SOS when you are safe.";
    private static volatile String timerTitle = "Safety Timer Running";
    private static volatile String timerBody = "Auto-SOS triggers if countdown completes without check-in.";
    private static volatile long timerExpiresAtMs = 0L;
    private static volatile String journeyTitle = "Journey Mode Active";
    private static volatile String journeyBody = "Live route surveillance active.";

    private PowerManager.WakeLock wakeLock;

    public static boolean isRunning() {
        return isServiceRunning;
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        createNotificationChannels();

        String action = intent != null ? intent.getAction() : ACTION_START;

        if (ACTION_STOP.equals(action)) {
            sosActive = false;
            timerActive = false;
            journeyActive = false;
            cancelAllNotifications();
            stopSelfCleanly();
            return START_NOT_STICKY;
        }

        if (ACTION_STOP_MODE.equals(action)) {
            String mode = intent.getStringExtra("mode");
            handleStopModeFromNotification(mode);
            return hasAnyActiveMode() ? START_STICKY : START_NOT_STICKY;
        }

        if (ACTION_UPDATE_MODE.equals(action)) {
            String mode = intent.getStringExtra("mode");
            boolean active = intent.getBooleanExtra("active", false);
            String title = intent.getStringExtra("title");
            String body = intent.getStringExtra("body");
            long expiresAtMs = intent.getLongExtra("expiresAtMs", 0L);

            if (MODE_SOS.equals(mode)) {
                sosActive = active;
                if (title != null && !title.isEmpty()) sosTitle = title;
                if (body != null && !body.isEmpty()) sosBody = body;
            } else if (MODE_TIMER.equals(mode)) {
                timerActive = active;
                timerExpiresAtMs = expiresAtMs;
                if (title != null && !title.isEmpty()) timerTitle = title;
                if (body != null && !body.isEmpty()) timerBody = body;
            } else if (MODE_JOURNEY.equals(mode)) {
                journeyActive = active;
                if (title != null && !title.isEmpty()) journeyTitle = title;
                if (body != null && !body.isEmpty()) journeyBody = body;
            }

            if (active && mode != null) {
                SharedPreferences prefs = getSharedPreferences(PREFS_STOPS, MODE_PRIVATE);
                prefs.edit().remove("stopped_" + mode).apply();
            }

            syncNotificationsAndForeground();
            return hasAnyActiveMode() ? START_STICKY : START_NOT_STICKY;
        }

        // Default ACTION_START activates SOS monitor for backward compatibility
        sosActive = true;
        syncNotificationsAndForeground();
        return START_STICKY;
    }

    private void handleStopModeFromNotification(String mode) {
        if (mode == null) return;

        if (MODE_SOS.equals(mode)) {
            sosActive = false;
        } else if (MODE_TIMER.equals(mode)) {
            timerActive = false;
            timerExpiresAtMs = 0L;
        } else if (MODE_JOURNEY.equals(mode)) {
            journeyActive = false;
        }

        SharedPreferences prefs = getSharedPreferences(PREFS_STOPS, MODE_PRIVATE);
        prefs.edit().putLong("stopped_" + mode, System.currentTimeMillis()).apply();

        Intent stoppedBroadcast = new Intent(BROADCAST_MODE_STOPPED);
        stoppedBroadcast.setPackage(getPackageName());
        stoppedBroadcast.putExtra("mode", mode);
        sendBroadcast(stoppedBroadcast);

        syncNotificationsAndForeground();
    }

    private boolean hasAnyActiveMode() {
        return sosActive || timerActive || journeyActive;
    }

    private void syncNotificationsAndForeground() {
        NotificationManager manager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (!hasAnyActiveMode()) {
            cancelAllNotifications();
            stopSelfCleanly();
            return;
        }

        int primaryId;
        Notification primaryNotif;

        if (sosActive) {
            primaryId = NOTIF_ID_SOS;
            primaryNotif = buildModeNotification(MODE_SOS, CHANNEL_SOS_ID, sosTitle, sosBody, 0L, true, 101);
        } else if (timerActive) {
            primaryId = NOTIF_ID_TIMER;
            primaryNotif = buildModeNotification(MODE_TIMER, CHANNEL_MODES_ID, timerTitle, timerBody, timerExpiresAtMs, false, 102);
        } else {
            primaryId = NOTIF_ID_JOURNEY;
            primaryNotif = buildModeNotification(MODE_JOURNEY, CHANNEL_MODES_ID, journeyTitle, journeyBody, 0L, false, 103);
        }

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(primaryId, primaryNotif, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
            } else {
                startForeground(primaryId, primaryNotif);
            }
            isServiceRunning = true;
            acquireWakeLock();
        } catch (Exception e) {
            e.printStackTrace();
            isServiceRunning = false;
        }

        if (manager != null) {
            if (sosActive && primaryId != NOTIF_ID_SOS) {
                manager.notify(NOTIF_ID_SOS, buildModeNotification(MODE_SOS, CHANNEL_SOS_ID, sosTitle, sosBody, 0L, true, 101));
            } else if (!sosActive) {
                manager.cancel(NOTIF_ID_SOS);
            }

            if (timerActive && primaryId != NOTIF_ID_TIMER) {
                manager.notify(NOTIF_ID_TIMER, buildModeNotification(MODE_TIMER, CHANNEL_MODES_ID, timerTitle, timerBody, timerExpiresAtMs, false, 102));
            } else if (!timerActive) {
                manager.cancel(NOTIF_ID_TIMER);
            }

            if (journeyActive && primaryId != NOTIF_ID_JOURNEY) {
                manager.notify(NOTIF_ID_JOURNEY, buildModeNotification(MODE_JOURNEY, CHANNEL_MODES_ID, journeyTitle, journeyBody, 0L, false, 103));
            } else if (!journeyActive) {
                manager.cancel(NOTIF_ID_JOURNEY);
            }
        }
    }

    private void cancelAllNotifications() {
        NotificationManager manager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager != null) {
            manager.cancel(NOTIF_ID_SOS);
            manager.cancel(NOTIF_ID_TIMER);
            manager.cancel(NOTIF_ID_JOURNEY);
        }
    }

    private void stopSelfCleanly() {
        isServiceRunning = false;
        if (wakeLock != null && wakeLock.isHeld()) {
            try {
                wakeLock.release();
            } catch (Exception ignored) {}
            wakeLock = null;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(STOP_FOREGROUND_REMOVE);
        } else {
            stopForeground(true);
        }
        stopSelf();
    }

    private void createNotificationChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager manager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (manager == null) return;

            NotificationChannel sosChannel = new NotificationChannel(
                CHANNEL_SOS_ID,
                "Sakhi Emergency SOS Alerts",
                NotificationManager.IMPORTANCE_HIGH
            );
            sosChannel.setDescription("Continuous un-dismissible notification while SOS Emergency is active");
            sosChannel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            manager.createNotificationChannel(sosChannel);

            NotificationChannel modesChannel = new NotificationChannel(
                CHANNEL_MODES_ID,
                "Sakhi Safety Timer & Journey Monitor",
                NotificationManager.IMPORTANCE_LOW
            );
            modesChannel.setDescription("Ongoing Safety Timer and Journey Mode monitoring controls");
            modesChannel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            manager.createNotificationChannel(modesChannel);
        }
    }

    private Notification buildModeNotification(
        String mode,
        String channelId,
        String title,
        String body,
        long expiresAtMs,
        boolean highPriority,
        int stopReqCode
    ) {
        Intent launchIntent = getPackageManager().getLaunchIntentForPackage(getPackageName());
        PendingIntent launchPendingIntent = null;
        int immFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            immFlags |= PendingIntent.FLAG_IMMUTABLE;
        }
        if (launchIntent != null) {
            launchIntent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            launchPendingIntent = PendingIntent.getActivity(this, 0, launchIntent, immFlags);
        }

        Intent stopModeIntent = new Intent(this, SafetyForegroundService.class);
        stopModeIntent.setAction(ACTION_STOP_MODE);
        stopModeIntent.putExtra("mode", mode);
        PendingIntent stopPendingIntent = PendingIntent.getService(this, stopReqCode, stopModeIntent, immFlags);

        String stopLabel = "Turn Off";
        if (MODE_SOS.equals(mode)) stopLabel = "Turn Off SOS";
        else if (MODE_TIMER.equals(mode)) stopLabel = "Turn Off Timer";
        else if (MODE_JOURNEY.equals(mode)) stopLabel = "End Journey";

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, channelId)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setSmallIcon(highPriority ? android.R.drawable.ic_dialog_alert : android.R.drawable.ic_menu_compass)
            .setOngoing(true)
            .setAutoCancel(false)
            .setOnlyAlertOnce(true)
            .setCategory(highPriority ? NotificationCompat.CATEGORY_ALARM : NotificationCompat.CATEGORY_SERVICE)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(launchPendingIntent)
            .setPriority(highPriority ? NotificationCompat.PRIORITY_HIGH : NotificationCompat.PRIORITY_LOW)
            .addAction(android.R.drawable.ic_menu_close_clear_cancel, stopLabel, stopPendingIntent);

        if (MODE_TIMER.equals(mode) && expiresAtMs > System.currentTimeMillis()) {
            builder.setWhen(expiresAtMs)
                .setShowWhen(true)
                .setUsesChronometer(true);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                builder.setChronometerCountDown(true);
            }
        }

        return builder.build();
    }

    private void acquireWakeLock() {
        if (wakeLock == null) {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Sakhi:SafetyWakeLock");
                wakeLock.acquire(12 * 60 * 60 * 1000L);
            }
        }
    }

    @Override
    public void onDestroy() {
        isServiceRunning = false;
        sosActive = false;
        timerActive = false;
        journeyActive = false;
        if (wakeLock != null && wakeLock.isHeld()) {
            try {
                wakeLock.release();
            } catch (Exception ignored) {}
            wakeLock = null;
        }
        super.onDestroy();
    }
}
