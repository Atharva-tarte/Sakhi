package com.gavali.safetyapp;

import android.Manifest;
import android.accounts.AccountManager;
import android.app.Activity;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.util.Base64;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Handler;
import android.os.Looper;
import android.telephony.SmsManager;
import android.telephony.SubscriptionInfo;
import android.telephony.SubscriptionManager;
import android.telephony.TelephonyManager;
import android.provider.ContactsContract;
import android.provider.Settings;
import android.database.Cursor;
import android.text.TextUtils;

import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;
import androidx.core.location.LocationManagerCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import org.json.JSONException;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.atomic.AtomicInteger;

@CapacitorPlugin(
    name = "NativeSafety",
    permissions = {
        @Permission(
            alias = "sms",
            strings = { Manifest.permission.SEND_SMS }
        ),
        @Permission(
            alias = "call",
            strings = { Manifest.permission.CALL_PHONE }
        ),
        @Permission(
            alias = "location",
            strings = { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }
        ),
        @Permission(
            alias = "emergency",
            strings = {
                Manifest.permission.SEND_SMS,
                Manifest.permission.CALL_PHONE,
                Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.ACCESS_COARSE_LOCATION,
                Manifest.permission.READ_CONTACTS,
                Manifest.permission.READ_PHONE_STATE
            }
        ),
        @Permission(
            alias = "notifications",
            strings = { Manifest.permission.POST_NOTIFICATIONS }
        )
    }
)
public class NativeSafetyPlugin extends Plugin {

    private static final AtomicInteger actionCounter = new AtomicInteger(1000);
    private static volatile Location latestKnownNativeLocation = null;
    private LocationListener continuousNetListener = null;
    private LocationListener continuousGpsListener = null;
    private LocationListener continuousFusedListener = null;
    private BroadcastReceiver notificationStopReceiver = null;
    private static final Set<String> INDIAN_EMERGENCY_NUMBERS = new HashSet<>(
        Arrays.asList("112", "100", "101", "102", "108", "1091", "181", "1098", "911")
    );

    @Override
    public void load() {
        super.load();
        registerNotificationStopReceiver();
    }

    @Override
    protected void handleOnDestroy() {
        if (notificationStopReceiver != null) {
            try {
                getContext().unregisterReceiver(notificationStopReceiver);
            } catch (Exception ignored) {}
            notificationStopReceiver = null;
        }
        super.handleOnDestroy();
    }

    private void registerNotificationStopReceiver() {
        if (notificationStopReceiver != null) return;
        notificationStopReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (intent != null && SafetyForegroundService.BROADCAST_MODE_STOPPED.equals(intent.getAction())) {
                    String mode = intent.getStringExtra("mode");
                    if (mode != null && !mode.isEmpty()) {
                        JSObject data = new JSObject();
                        data.put("mode", mode);
                        data.put("timestamp", System.currentTimeMillis());
                        notifyListeners("notificationModeStopped", data);
                    }
                }
            }
        };
        IntentFilter filter = new IntentFilter(SafetyForegroundService.BROADCAST_MODE_STOPPED);
        ContextCompat.registerReceiver(getContext(), notificationStopReceiver, filter, ContextCompat.RECEIVER_NOT_EXPORTED);
    }

    @PluginMethod
    public void isNative(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("isNative", true);
        ret.put("platform", "android");
        ret.put("apiLevel", Build.VERSION.SDK_INT);
        ret.put("release", Build.VERSION.RELEASE);
        call.resolve(ret);
    }

    /**
     * Check Device Readiness: Telephony, SIM card, Permissions, Foreground Service status.
     */
    @PluginMethod
    public void checkReadiness(PluginCall call) {
        Context context = getContext();
        PackageManager pm = context.getPackageManager();
        boolean hasTelephony = pm.hasSystemFeature(PackageManager.FEATURE_TELEPHONY);

        TelephonyManager tm = (TelephonyManager) context.getSystemService(Context.TELEPHONY_SERVICE);
        int simState = (tm != null) ? tm.getSimState() : TelephonyManager.SIM_STATE_UNKNOWN;

        String simStateStr;
        switch (simState) {
            case TelephonyManager.SIM_STATE_READY:
                simStateStr = "ready";
                break;
            case TelephonyManager.SIM_STATE_ABSENT:
                simStateStr = "absent";
                break;
            case TelephonyManager.SIM_STATE_PIN_REQUIRED:
            case TelephonyManager.SIM_STATE_PUK_REQUIRED:
            case TelephonyManager.SIM_STATE_NETWORK_LOCKED:
                simStateStr = "locked";
                break;
            default:
                simStateStr = "unknown";
                break;
        }

        boolean hasSmsPermission = ContextCompat.checkSelfPermission(context, Manifest.permission.SEND_SMS) == PackageManager.PERMISSION_GRANTED;
        boolean hasCallPermission = ContextCompat.checkSelfPermission(context, Manifest.permission.CALL_PHONE) == PackageManager.PERMISSION_GRANTED;
        boolean hasFineLocPermission = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        
        boolean hasBgLocPermission = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            hasBgLocPermission = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_BACKGROUND_LOCATION) == PackageManager.PERMISSION_GRANTED;
        }

        boolean hasNotificationPermission = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            hasNotificationPermission = ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
        }

        // Check Google Play Services availability via PackageManager (zero SDK dependency)
        boolean gmsAvailable = false;
        try {
            pm.getPackageInfo("com.google.android.gms", 0);
            gmsAvailable = true;
        } catch (PackageManager.NameNotFoundException ignored) {}

        JSObject ret = new JSObject();
        ret.put("hasTelephonyHardware", hasTelephony);
        ret.put("simState", simStateStr);
        ret.put("simReady", "ready".equals(simStateStr));
        ret.put("hasSmsPermission", hasSmsPermission);
        ret.put("hasCallPermission", hasCallPermission);
        ret.put("hasFineLocationPermission", hasFineLocPermission);
        ret.put("hasBackgroundLocationPermission", hasBgLocPermission);
        ret.put("hasNotificationPermission", hasNotificationPermission);
        ret.put("hasGooglePlayServices", gmsAvailable);
        ret.put("isServiceRunning", SafetyForegroundService.isRunning());
        ret.put("apiLevel", Build.VERSION.SDK_INT);
        ret.put("osVersion", Build.VERSION.RELEASE);

        call.resolve(ret);
    }

    /**
     * Native Android Google Account Picker (Zero localhost redirect failure).
     */
    @PluginMethod
    public void pickGoogleAccount(PluginCall call) {
        try {
            Intent intent;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                intent = AccountManager.newChooseAccountIntent(
                    null,
                    null,
                    new String[]{"com.google"},
                    "Choose your Google account to sign in to Sakhi",
                    null,
                    null,
                    null
                );
            } else {
                intent = AccountManager.newChooseAccountIntent(
                    null,
                    null,
                    new String[]{"com.google"},
                    true,
                    "Choose your Google account to sign in to Sakhi",
                    null,
                    null,
                    null
                );
            }
            startActivityForResult(call, intent, "pickGoogleAccountResult");
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("success", false);
            ret.put("error", e.getMessage());
            call.resolve(ret);
        }
    }

    @ActivityCallback
    private void pickGoogleAccountResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
            String accountName = result.getData().getStringExtra(AccountManager.KEY_ACCOUNT_NAME);
            String accountType = result.getData().getStringExtra(AccountManager.KEY_ACCOUNT_TYPE);
            if (accountName != null && !accountName.trim().isEmpty()) {
                String cleanEmail = accountName.trim();
                String photoUrl = resolveContactPhotoDataUrl(getContext(), cleanEmail);
                JSObject ret = new JSObject();
                ret.put("success", true);
                ret.put("email", cleanEmail);
                ret.put("accountType", accountType != null ? accountType : "com.google");
                if (photoUrl != null && !photoUrl.isEmpty()) {
                    ret.put("photoUrl", photoUrl);
                }
                call.resolve(ret);
                return;
            }
        }
        JSObject ret = new JSObject();
        ret.put("success", false);
        ret.put("cancelled", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void getGoogleAccountPhoto(PluginCall call) {
        String email = call.getString("email", "");
        String photoUrl = resolveContactPhotoDataUrl(getContext(), email);
        JSObject ret = new JSObject();
        ret.put("success", photoUrl != null && !photoUrl.isEmpty());
        if (photoUrl != null && !photoUrl.isEmpty()) {
            ret.put("photoUrl", photoUrl);
        }
        call.resolve(ret);
    }

    private String resolveContactPhotoDataUrl(Context context, String email) {
        if (context == null) return null;
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED) {
            return null;
        }
        String photoUriStr = null;

        // 1. Try matching Email in Android Contacts (synced Google Contacts)
        if (email != null && !email.trim().isEmpty()) {
            String[] proj = new String[]{
                ContactsContract.CommonDataKinds.Email.PHOTO_THUMBNAIL_URI,
                ContactsContract.CommonDataKinds.Email.PHOTO_URI
            };
            try (Cursor c = context.getContentResolver().query(
                ContactsContract.CommonDataKinds.Email.CONTENT_URI,
                proj,
                "LOWER(" + ContactsContract.CommonDataKinds.Email.ADDRESS + ") = ?",
                new String[]{email.trim().toLowerCase()},
                null
            )) {
                if (c != null && c.moveToFirst()) {
                    photoUriStr = c.getString(0);
                    if (photoUriStr == null) photoUriStr = c.getString(1);
                }
            } catch (Exception ignored) {}
        }

        // 2. Fallback to Android device owner "Me" Profile synced from primary Google account
        if (photoUriStr == null) {
            String[] profileProj = new String[]{
                ContactsContract.Profile.PHOTO_THUMBNAIL_URI,
                ContactsContract.Profile.PHOTO_URI
            };
            try (Cursor p = context.getContentResolver().query(
                ContactsContract.Profile.CONTENT_URI,
                profileProj,
                null,
                null,
                null
            )) {
                if (p != null && p.moveToFirst()) {
                    photoUriStr = p.getString(0);
                    if (photoUriStr == null) photoUriStr = p.getString(1);
                }
            } catch (Exception ignored) {}
        }

        if (photoUriStr == null || photoUriStr.isEmpty()) return null;

        try (InputStream is = context.getContentResolver().openInputStream(Uri.parse(photoUriStr))) {
            if (is == null) return null;
            ByteArrayOutputStream buffer = new ByteArrayOutputStream();
            byte[] chunk = new byte[4096];
            int n;
            int total = 0;
            while ((n = is.read(chunk)) != -1 && total < 262144) {
                buffer.write(chunk, 0, n);
                total += n;
            }
            byte[] bytes = buffer.toByteArray();
            if (bytes.length == 0) return null;
            return "data:image/jpeg;base64," + Base64.encodeToString(bytes, Base64.NO_WRAP);
        } catch (Exception ignored) {
            return null;
        }
    }

    private JSObject buildPermissionsStatusObject(Context context) {
        boolean hasSms = ContextCompat.checkSelfPermission(context, Manifest.permission.SEND_SMS) == PackageManager.PERMISSION_GRANTED;
        boolean hasCall = ContextCompat.checkSelfPermission(context, Manifest.permission.CALL_PHONE) == PackageManager.PERMISSION_GRANTED;
        boolean hasFine = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        boolean hasCoarse = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        boolean hasLoc = hasFine || hasCoarse;
        boolean hasContacts = ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED;
        boolean hasPhoneState = ContextCompat.checkSelfPermission(context, Manifest.permission.READ_PHONE_STATE) == PackageManager.PERMISSION_GRANTED;
        boolean hasNotifs = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            hasNotifs = ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
        }
        boolean locationEnabled = true;
        try {
            LocationManager lm = (LocationManager) context.getSystemService(Context.LOCATION_SERVICE);
            if (lm != null) {
                locationEnabled = LocationManagerCompat.isLocationEnabled(lm);
            }
        } catch (Exception ignored) {}

        boolean coreGranted = hasSms && hasCall && hasLoc && hasContacts;
        boolean allGranted = coreGranted && hasPhoneState && hasNotifs;

        JSObject ret = new JSObject();
        ret.put("granted", coreGranted);
        ret.put("allGranted", allGranted);
        ret.put("sms", hasSms);
        ret.put("call", hasCall);
        ret.put("location", hasLoc);
        ret.put("fineLocation", hasFine);
        ret.put("contacts", hasContacts);
        ret.put("phoneState", hasPhoneState);
        ret.put("notifications", hasNotifs);
        ret.put("locationEnabled", locationEnabled);
        ret.put("apiLevel", Build.VERSION.SDK_INT);
        return ret;
    }

    @PluginMethod
    public void getPermissionsStatus(PluginCall call) {
        call.resolve(buildPermissionsStatusObject(getContext()));
    }

    /**
     * Proactively request ALL core emergency permissions (SMS, Call, Location, Contacts, Phone State, Notifications).
     */
    @PluginMethod
    public void requestEmergencyPermissions(PluginCall call) {
        Context context = getContext();
        JSObject status = buildPermissionsStatusObject(context);
        if (status.optBoolean("allGranted", false)) {
            startContinuousListenersInternal(context);
            status.put("alreadyGranted", true);
            call.resolve(status);
            return;
        }

        boolean coreMissing = !status.optBoolean("sms", false)
            || !status.optBoolean("call", false)
            || !status.optBoolean("location", false)
            || !status.optBoolean("contacts", false)
            || !status.optBoolean("phoneState", false);

        if (coreMissing) {
            requestPermissionForAlias("emergency", call, "emergencyPermissionsCallback");
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !status.optBoolean("notifications", true)) {
            requestPermissionForAlias("notifications", call, "notificationsPermissionsCallback");
        } else {
            call.resolve(status);
        }
    }

    @PermissionCallback
    private void emergencyPermissionsCallback(PluginCall call) {
        Context context = getContext();
        JSObject status = buildPermissionsStatusObject(context);
        if (status.optBoolean("location", false)) {
            startContinuousListenersInternal(context);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !status.optBoolean("notifications", true)) {
            requestPermissionForAlias("notifications", call, "notificationsPermissionsCallback");
            return;
        }
        call.resolve(status);
    }

    @PermissionCallback
    private void notificationsPermissionsCallback(PluginCall call) {
        Context context = getContext();
        JSObject status = buildPermissionsStatusObject(context);
        if (status.optBoolean("location", false)) {
            startContinuousListenersInternal(context);
        }
        call.resolve(status);
    }

    /**
     * Open Android App Info / Permissions screen directly in 1 tap.
     */
    @PluginMethod
    public void openAppSettings(PluginCall call) {
        try {
            Context context = getContext();
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            intent.setData(Uri.fromParts("package", context.getPackageName(), null));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
            JSObject ret = new JSObject();
            ret.put("opened", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Unable to open App Settings: " + e.getMessage(), "SETTINGS_ERROR", e);
        }
    }

    /**
     * Open Android Device Location / GPS toggle settings directly in 1 tap.
     */
    @PluginMethod
    public void openLocationSettings(PluginCall call) {
        try {
            Context context = getContext();
            Intent intent = new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
            JSObject ret = new JSObject();
            ret.put("opened", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Unable to open Location Settings: " + e.getMessage(), "SETTINGS_ERROR", e);
        }
    }

    /**
     * Fast Native Multi-Provider Location Acquisition + Continuous Pre-Warming.
     * Listens concurrently to NETWORK_PROVIDER (instant indoor Wi-Fi/Cell fix),
     * GPS_PROVIDER (high accuracy), and FUSED_PROVIDER (API 31+), pushing live
     * coordinates straight into WebView LocationService via nativeLocationUpdate events.
     */
    @PluginMethod
    public void startNativeLocationUpdates(PluginCall call) {
        Context context = getContext();
        boolean hasFine = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        boolean hasCoarse = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        if (!hasFine && !hasCoarse) {
            JSObject ret = new JSObject();
            ret.put("started", false);
            ret.put("reason", "PERMISSION_DENIED");
            call.resolve(ret);
            return;
        }
        startContinuousListenersInternal(context);
        JSObject ret = new JSObject();
        ret.put("started", true);
        if (latestKnownNativeLocation != null) {
            ret.put("latitude", latestKnownNativeLocation.getLatitude());
            ret.put("longitude", latestKnownNativeLocation.getLongitude());
            ret.put("accuracy", latestKnownNativeLocation.getAccuracy());
        }
        call.resolve(ret);
    }

    private void emitNativeLocationToJs(Location loc) {
        if (loc == null) return;
        if (latestKnownNativeLocation == null || loc.getTime() >= latestKnownNativeLocation.getTime()
            || loc.getAccuracy() < latestKnownNativeLocation.getAccuracy()) {
            latestKnownNativeLocation = loc;
        }
        JSObject event = new JSObject();
        event.put("latitude", loc.getLatitude());
        event.put("longitude", loc.getLongitude());
        event.put("accuracy", loc.getAccuracy());
        event.put("altitude", loc.hasAltitude() ? loc.getAltitude() : null);
        event.put("speed", loc.hasSpeed() ? loc.getSpeed() : null);
        event.put("heading", loc.hasBearing() ? loc.getBearing() : null);
        event.put("provider", loc.getProvider() != null ? loc.getProvider() : "native");
        event.put("timestamp", loc.getTime() > 0 ? loc.getTime() : System.currentTimeMillis());
        notifyListeners("nativeLocationUpdate", event);
    }

    private void startContinuousListenersInternal(Context context) {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED
            && ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            return;
        }
        LocationManager lm = (LocationManager) context.getSystemService(Context.LOCATION_SERVICE);
        if (lm == null) return;

        // Seed cache immediately with freshest last-known location
        Location cached = pickBestLastKnownLocation(context, lm);
        if (cached != null) {
            emitNativeLocationToJs(cached);
        }

        Handler mainHandler = new Handler(Looper.getMainLooper());
        mainHandler.post(() -> {
            if (ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED
                && ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                return;
            }
            try {
                if (continuousNetListener == null && lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                    continuousNetListener = new LocationListener() {
                        @Override public void onLocationChanged(Location loc) { emitNativeLocationToJs(loc); }
                        @Override public void onStatusChanged(String p, int s, Bundle e) {}
                        @Override public void onProviderEnabled(String p) {}
                        @Override public void onProviderDisabled(String p) {}
                    };
                    lm.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 4000L, 5f, continuousNetListener, Looper.getMainLooper());
                }
            } catch (Exception ignored) {}

            try {
                if (continuousGpsListener == null && lm.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                    continuousGpsListener = new LocationListener() {
                        @Override public void onLocationChanged(Location loc) { emitNativeLocationToJs(loc); }
                        @Override public void onStatusChanged(String p, int s, Bundle e) {}
                        @Override public void onProviderEnabled(String p) {}
                        @Override public void onProviderDisabled(String p) {}
                    };
                    lm.requestLocationUpdates(LocationManager.GPS_PROVIDER, 3000L, 3f, continuousGpsListener, Looper.getMainLooper());
                }
            } catch (Exception ignored) {}

            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && continuousFusedListener == null && lm.isProviderEnabled(LocationManager.FUSED_PROVIDER)) {
                    continuousFusedListener = new LocationListener() {
                        @Override public void onLocationChanged(Location loc) { emitNativeLocationToJs(loc); }
                        @Override public void onStatusChanged(String p, int s, Bundle e) {}
                        @Override public void onProviderEnabled(String p) {}
                        @Override public void onProviderDisabled(String p) {}
                    };
                    lm.requestLocationUpdates(LocationManager.FUSED_PROVIDER, 3500L, 5f, continuousFusedListener, Looper.getMainLooper());
                }
            } catch (Exception ignored) {}
        });
    }

    @PluginMethod
    public void getBestLocation(PluginCall call) {
        Context context = getContext();
        boolean hasFine = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        boolean hasCoarse = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        if (!hasFine && !hasCoarse) {
            requestPermissionForAlias("location", call, "locationPermissionCallback");
            return;
        }
        resolveBestLocationInternal(call);
    }

    @PermissionCallback
    private void locationPermissionCallback(PluginCall call) {
        Context context = getContext();
        boolean hasFine = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        boolean hasCoarse = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        if (hasFine || hasCoarse) {
            resolveBestLocationInternal(call);
        } else {
            JSObject ret = new JSObject();
            ret.put("success", false);
            ret.put("reason", "LOCATION_PERMISSION_DENIED");
            call.resolve(ret);
        }
    }

    private void resolveBestLocationInternal(PluginCall call) {
        Context context = getContext();
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED
            && ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            JSObject ret = new JSObject();
            ret.put("success", false);
            ret.put("reason", "LOCATION_PERMISSION_DENIED");
            call.resolve(ret);
            return;
        }

        LocationManager lm = (LocationManager) context.getSystemService(Context.LOCATION_SERVICE);
        if (lm == null) {
            JSObject ret = new JSObject();
            ret.put("success", false);
            ret.put("reason", "NO_LOCATION_MANAGER");
            call.resolve(ret);
            return;
        }

        // Start continuous listeners immediately so WebView map stays alive even after call resolves
        startContinuousListenersInternal(context);

        Location bestLast = pickBestLastKnownLocation(context, lm);
        if (latestKnownNativeLocation != null && (bestLast == null || latestKnownNativeLocation.getTime() > bestLast.getTime())) {
            bestLast = latestKnownNativeLocation;
        }

        long now = System.currentTimeMillis();
        // If we already have a location younger than 5 minutes, return it immediately!
        if (bestLast != null && (now - bestLast.getTime()) < 300000L) {
            resolveLocationSuccess(call, bestLast);
            return;
        }

        if (!LocationManagerCompat.isLocationEnabled(lm)) {
            if (bestLast != null) {
                resolveLocationSuccess(call, bestLast);
            } else {
                JSObject ret = new JSObject();
                ret.put("success", false);
                ret.put("reason", "LOCATION_DISABLED_ON_DEVICE");
                call.resolve(ret);
            }
            return;
        }

        // Race NETWORK_PROVIDER, GPS_PROVIDER, and FUSED_PROVIDER concurrently for up to 4.5s
        final boolean[] completed = {false};
        final Handler mainHandler = new Handler(Looper.getMainLooper());
        final CancellationSignal cancelSignal = new CancellationSignal();
        final List<LocationListener> tempListeners = new ArrayList<>();

        final Runnable cleanupTemp = () -> {
            for (LocationListener l : tempListeners) {
                try { lm.removeUpdates(l); } catch (Exception ignored) {}
            }
            tempListeners.clear();
            try { cancelSignal.cancel(); } catch (Exception ignored) {}
        };

        final Location cachedFallback = bestLast;

        mainHandler.postDelayed(() -> {
            if (!completed[0]) {
                completed[0] = true;
                cleanupTemp.run();
                Location fallbackLoc = pickBestLastKnownLocation(context, lm);
                if (fallbackLoc == null) fallbackLoc = cachedFallback;
                if (fallbackLoc == null) fallbackLoc = latestKnownNativeLocation;
                if (fallbackLoc != null) {
                    resolveLocationSuccess(call, fallbackLoc);
                } else {
                    JSObject ret = new JSObject();
                    ret.put("success", false);
                    ret.put("reason", "LOCATION_TIMEOUT");
                    call.resolve(ret);
                }
            }
        }, 4500);

        mainHandler.post(() -> {
            if (ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED
                && ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                return;
            }
            List<String> raceProviders = new ArrayList<>();
            if (lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) raceProviders.add(LocationManager.NETWORK_PROVIDER);
            if (lm.isProviderEnabled(LocationManager.GPS_PROVIDER)) raceProviders.add(LocationManager.GPS_PROVIDER);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && lm.isProviderEnabled(LocationManager.FUSED_PROVIDER)) {
                raceProviders.add(LocationManager.FUSED_PROVIDER);
            }

            if (raceProviders.isEmpty()) {
                if (!completed[0]) {
                    completed[0] = true;
                    cleanupTemp.run();
                    if (cachedFallback != null) {
                        resolveLocationSuccess(call, cachedFallback);
                    } else {
                        JSObject ret = new JSObject();
                        ret.put("success", false);
                        ret.put("reason", "LOCATION_PROVIDERS_DISABLED");
                        call.resolve(ret);
                    }
                }
                return;
            }

            for (String provider : raceProviders) {
                try {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                        lm.getCurrentLocation(provider, cancelSignal, ContextCompat.getMainExecutor(context), loc -> {
                            if (loc != null) {
                                emitNativeLocationToJs(loc);
                                if (!completed[0]) {
                                    completed[0] = true;
                                    cleanupTemp.run();
                                    resolveLocationSuccess(call, loc);
                                }
                            }
                        });
                    } else {
                        LocationListener listener = new LocationListener() {
                            @Override
                            public void onLocationChanged(Location loc) {
                                if (loc != null) {
                                    emitNativeLocationToJs(loc);
                                    if (!completed[0]) {
                                        completed[0] = true;
                                        cleanupTemp.run();
                                        resolveLocationSuccess(call, loc);
                                    }
                                }
                            }
                            @Override public void onStatusChanged(String p, int s, Bundle e) {}
                            @Override public void onProviderEnabled(String p) {}
                            @Override public void onProviderDisabled(String p) {}
                        };
                        tempListeners.add(listener);
                        lm.requestSingleUpdate(provider, listener, Looper.getMainLooper());
                    }
                } catch (Exception ignored) {}
            }
        });
    }

    private Location pickBestLastKnownLocation(Context context, LocationManager lm) {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED
            && ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            return null;
        }
        List<String> providers = new ArrayList<>();
        providers.add(LocationManager.NETWORK_PROVIDER);
        providers.add(LocationManager.GPS_PROVIDER);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            providers.add(LocationManager.FUSED_PROVIDER);
        }
        providers.add(LocationManager.PASSIVE_PROVIDER);

        Location best = null;
        for (String provider : providers) {
            try {
                Location loc = lm.getLastKnownLocation(provider);
                if (loc == null) continue;
                if (best == null || loc.getTime() > best.getTime()) {
                    best = loc;
                }
            } catch (Exception ignored) {}
        }
        return best;
    }

    private void resolveLocationSuccess(PluginCall call, Location loc) {
        emitNativeLocationToJs(loc);
        JSObject ret = new JSObject();
        ret.put("success", true);
        ret.put("latitude", loc.getLatitude());
        ret.put("longitude", loc.getLongitude());
        ret.put("accuracy", loc.getAccuracy());
        ret.put("provider", loc.getProvider() != null ? loc.getProvider() : "native");
        ret.put("timestamp", loc.getTime());
        call.resolve(ret);
    }

    /**
     * Open WhatsApp directly to a chosen emergency contact's chat pre-filled with the live location alert.
     */
    @PluginMethod
    public void shareOnWhatsApp(PluginCall call) {
        Context context = getContext();
        String phone = call.getString("phoneNumber", "");
        String message = call.getString("message", "");
        String cleanDigits = phone.replaceAll("[^0-9]", "");
        // Auto-prepend India country code 91 for standard 10-digit numbers
        if (cleanDigits.length() == 10) {
            cleanDigits = "91" + cleanDigits;
        }

        if (cleanDigits.isEmpty()) {
            call.reject("Invalid contact phone number for WhatsApp.", "INVALID_PHONE");
            return;
        }

        String waUrl = "https://api.whatsapp.com/send?phone=" + cleanDigits + "&text=" + Uri.encode(message);
        try {
            PackageManager pm = context.getPackageManager();
            Intent waIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(waUrl));
            waIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);

            // Prefer official WhatsApp, then WhatsApp Business, otherwise system handler
            boolean targeted = false;
            for (String pkg : new String[]{"com.whatsapp", "com.whatsapp.w4b"}) {
                try {
                    pm.getPackageInfo(pkg, 0);
                    waIntent.setPackage(pkg);
                    targeted = true;
                    break;
                } catch (PackageManager.NameNotFoundException ignored) {}
            }

            context.startActivity(waIntent);
            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("targetedWhatsApp", targeted);
            ret.put("phone", cleanDigits);
            call.resolve(ret);
        } catch (Exception e) {
            try {
                Intent fallback = new Intent(Intent.ACTION_VIEW, Uri.parse(waUrl));
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                context.startActivity(fallback);
                JSObject ret = new JSObject();
                ret.put("success", true);
                ret.put("fallbackBrowser", true);
                call.resolve(ret);
            } catch (Exception e2) {
                call.reject("Could not open WhatsApp: " + e2.getMessage(), "WHATSAPP_ERROR", e2);
            }
        }
    }

    /**
     * Pick a contact directly from the device's native address book (ContactsContract).
     */
    @PluginMethod
    public void pickDeviceContact(PluginCall call) {
        try {
            Intent pickContactIntent = new Intent(Intent.ACTION_PICK, ContactsContract.CommonDataKinds.Phone.CONTENT_URI);
            startActivityForResult(call, pickContactIntent, "pickDeviceContactResult");
        } catch (Exception e) {
            call.reject("Unable to open device contacts: " + e.getMessage(), "CONTACT_PICKER_ERROR", e);
        }
    }

    @ActivityCallback
    private void pickDeviceContactResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
            Uri contactUri = result.getData().getData();
            if (contactUri != null) {
                String[] projection = new String[]{
                    ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
                    ContactsContract.CommonDataKinds.Phone.NUMBER
                };
                try (Cursor cursor = getContext().getContentResolver().query(contactUri, projection, null, null, null)) {
                    if (cursor != null && cursor.moveToFirst()) {
                        int nameIndex = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME);
                        int numberIndex = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.NUMBER);
                        String name = nameIndex != -1 ? cursor.getString(nameIndex) : "";
                        String number = numberIndex != -1 ? cursor.getString(numberIndex) : "";

                        JSObject ret = new JSObject();
                        ret.put("success", true);
                        ret.put("name", name != null ? name.trim() : "");
                        ret.put("phone", number != null ? number.trim() : "");
                        call.resolve(ret);
                        return;
                    }
                } catch (Exception e) {
                    call.reject("Failed to read selected contact details: " + e.getMessage(), "QUERY_ERROR", e);
                    return;
                }
            }
        }
        JSObject ret = new JSObject();
        ret.put("success", false);
        ret.put("cancelled", true);
        ret.put("message", "Contact selection was cancelled by user.");
        call.resolve(ret);
    }

    /**
     * Send Actual SMS via Device SIM with Carrier Callbacks and Delivery Reports.
     */
    @PluginMethod
    public void sendNativeSms(PluginCall call) {
        String message = call.getString("message");
        if (message == null || message.trim().isEmpty()) {
            call.reject("Emergency SMS message cannot be empty.", "EMERGENCY_SMS_EMPTY");
            return;
        }

        Context context = getContext();

        // 1. Check Telephony Hardware
        if (!context.getPackageManager().hasSystemFeature(PackageManager.FEATURE_TELEPHONY)) {
            call.reject("Device hardware does not support cellular telephony/SMS.", "NO_TELEPHONY");
            return;
        }

        // 2. Check SIM Card State (Dual-SIM safe: allow if ANY slot/subscription is active)
        TelephonyManager tm = (TelephonyManager) context.getSystemService(Context.TELEPHONY_SERVICE);
        boolean hasActiveSim = false;
        if (tm != null) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                int s0 = tm.getSimState(0);
                int s1 = tm.getSimState(1);
                if (s0 != TelephonyManager.SIM_STATE_ABSENT || s1 != TelephonyManager.SIM_STATE_ABSENT) {
                    hasActiveSim = true;
                }
            } else if (tm.getSimState() != TelephonyManager.SIM_STATE_ABSENT) {
                hasActiveSim = true;
            }
        }
        if (!hasActiveSim && ContextCompat.checkSelfPermission(context, Manifest.permission.READ_PHONE_STATE) == PackageManager.PERMISSION_GRANTED) {
            try {
                SubscriptionManager sm = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
                    ? context.getSystemService(SubscriptionManager.class)
                    : SubscriptionManager.from(context);
                if (sm != null && sm.getActiveSubscriptionInfoList() != null && !sm.getActiveSubscriptionInfoList().isEmpty()) {
                    hasActiveSim = true;
                }
            } catch (Exception ignored) {}
        }
        if (!hasActiveSim && tm != null && tm.getSimState() == TelephonyManager.SIM_STATE_ABSENT) {
            call.reject("No active SIM card detected in device. Please insert a SIM to send emergency SMS.", "SIM_UNAVAILABLE");
            return;
        }

        // 3. Check SEND_SMS Permission
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.SEND_SMS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissionForAlias("sms", call, "smsPermissionCallback");
            return;
        }

        executeSmsDispatch(call, message);
    }

    @PermissionCallback
    private void smsPermissionCallback(PluginCall call) {
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.SEND_SMS) == PackageManager.PERMISSION_GRANTED) {
            String message = call.getString("message");
            executeSmsDispatch(call, message);
        } else {
            // If background SEND_SMS permission was denied by user, fall back to native messaging app
            openSmsAppFallback(call);
        }
    }

    private void executeSmsDispatch(PluginCall call, String message) {
        try {
            Context context = getContext();
            JSArray recipients = call.getArray("recipients");
            ArrayList<String> targetNumbers = new ArrayList<>();

            if (recipients != null) {
                for (int i = 0; i < recipients.length(); i++) {
                    try {
                        String num = recipients.getString(i);
                        if (num != null && !num.trim().isEmpty()) {
                            targetNumbers.add(num.trim());
                        }
                    } catch (JSONException ignored) {}
                }
            } else {
                String singlePhone = call.getString("phoneNumber");
                if (singlePhone != null && !singlePhone.trim().isEmpty()) {
                    targetNumbers.add(singlePhone.trim());
                }
            }

            if (targetNumbers.isEmpty()) {
                call.reject("No valid recipient emergency contact phone numbers provided.", "NO_RECIPIENTS");
                return;
            }

            Integer simNumber = call.getInt("simNumber");
            if (simNumber == null) {
                simNumber = call.getInt("simSlot");
            }

            // Resolve appropriate SmsManager (Dual-SIM / Android 12+ aware)
            SmsManager smsManager = getDeviceSmsManager(context, simNumber);
            if (smsManager == null) {
                // If SmsManager is null, fallback to native SMS app
                openSmsAppFallback(call);
                return;
            }

            JSArray initialResults = new JSArray();
            int queuedCount = 0;

            for (String rawPhone : targetNumbers) {
                final String cleanPhone = rawPhone.replaceAll("[^0-9+]", "");
                if (cleanPhone.isEmpty()) continue;

                final int actionId = actionCounter.incrementAndGet();
                final String sentAction = "com.gavali.safetyapp.SMS_SENT_" + actionId;
                final String deliveredAction = "com.gavali.safetyapp.SMS_DELIVERED_" + actionId;

                ArrayList<String> parts = smsManager.divideMessage(message);
                int partsCount = parts.size();

                ArrayList<PendingIntent> sentIntents = new ArrayList<>();
                ArrayList<PendingIntent> deliveryIntents = new ArrayList<>();

                // IMPORTANT: On Android 12+ (API 31+), PendingIntent for SmsManager MUST be MUTABLE
                // so the telephony system process can fill in result code and extra status!
                int flags = PendingIntent.FLAG_UPDATE_CURRENT;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    flags |= PendingIntent.FLAG_MUTABLE;
                } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    flags |= PendingIntent.FLAG_IMMUTABLE;
                }

                for (int p = 0; p < partsCount; p++) {
                    Intent sIntent = new Intent(sentAction);
                    sIntent.setPackage(context.getPackageName());
                    sIntent.putExtra("part_index", p);
                    sIntent.putExtra("phone_number", cleanPhone);
                    sentIntents.add(PendingIntent.getBroadcast(context, actionId * 200 + p, sIntent, flags));

                    Intent dIntent = new Intent(deliveredAction);
                    dIntent.setPackage(context.getPackageName());
                    dIntent.putExtra("part_index", p);
                    dIntent.putExtra("phone_number", cleanPhone);
                    deliveryIntents.add(PendingIntent.getBroadcast(context, actionId * 200 + 100 + p, dIntent, flags));
                }

                // Register Sent BroadcastReceiver
                registerSentReceiver(context, sentAction, cleanPhone, partsCount);

                // Register Delivered BroadcastReceiver
                registerDeliveredReceiver(context, deliveredAction, cleanPhone, partsCount);

                try {
                    if (partsCount <= 1) {
                        smsManager.sendTextMessage(cleanPhone, null, message, sentIntents.get(0), deliveryIntents.get(0));
                    } else {
                        smsManager.sendMultipartTextMessage(cleanPhone, null, parts, sentIntents, deliveryIntents);
                    }
                    queuedCount++;

                    JSObject r = new JSObject();
                    r.put("phoneNumber", cleanPhone);
                    r.put("status", "sending");
                    r.put("dispatched", true);
                    r.put("partsCount", partsCount);
                    r.put("actionId", actionId);
                    r.put("timestamp", System.currentTimeMillis());
                    initialResults.put(r);

                } catch (Exception ex) {
                    JSObject r = new JSObject();
                    r.put("phoneNumber", cleanPhone);
                    r.put("status", "failed");
                    r.put("dispatched", false);
                    r.put("error", ex.getMessage());
                    initialResults.put(r);
                }
            }

            // If background SIM dispatch queued zero messages (carrier blocked, dual-SIM error, etc.),
            // immediately trigger native SMS app fallback so the alert is NEVER lost!
            if (queuedCount == 0) {
                openSmsAppFallback(call);
                return;
            }

            JSObject response = new JSObject();
            response.put("success", true);
            response.put("totalRecipients", targetNumbers.size());
            response.put("queuedCount", queuedCount);
            response.put("results", initialResults);
            response.put("provider", "native_device_sim");
            response.put("messageLength", message.length());
            call.resolve(response);

        } catch (Exception e) {
            // Safety net: open native SMS app on uncaught error
            openSmsAppFallback(call);
        }
    }

    /**
     * Fallback to open the user's default SMS app with pre-filled numbers and emergency body
     */
    private void openSmsAppFallback(PluginCall call) {
        try {
            Context context = getContext();
            String message = call.getString("message", "");
            JSArray recipients = call.getArray("recipients");
            ArrayList<String> numbers = new ArrayList<>();
            if (recipients != null) {
                for (int i = 0; i < recipients.length(); i++) {
                    String n = recipients.optString(i, "").replaceAll("[^0-9+]", "");
                    if (!n.isEmpty()) numbers.add(n);
                }
            } else {
                String single = call.getString("phoneNumber", "").replaceAll("[^0-9+]", "");
                if (!single.isEmpty()) numbers.add(single);
            }

            String recipientString = TextUtils.join(";", numbers);
            Intent smsIntent = new Intent(Intent.ACTION_SENDTO);
            smsIntent.setData(Uri.parse("smsto:" + recipientString));
            smsIntent.putExtra("sms_body", message);
            smsIntent.putExtra(Intent.EXTRA_TEXT, message);
            smsIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(smsIntent);

            JSObject res = new JSObject();
            res.put("success", true);
            res.put("fallback", true);
            res.put("mode", "ACTION_SENDTO");
            res.put("message", "Emergency SMS app opened for manual confirmation.");
            call.resolve(res);
        } catch (Exception e) {
            call.reject("Could not dispatch emergency SMS: " + e.getMessage(), "SMS_DISPATCH_EXCEPTION", e);
        }
    }

    @PluginMethod
    public void openSmsApp(PluginCall call) {
        openSmsAppFallback(call);
    }

    private SmsManager getDeviceSmsManager(Context context, Integer simNumber) {
        SubscriptionManager sm;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            sm = context.getSystemService(SubscriptionManager.class);
        } else {
            sm = SubscriptionManager.from(context);
        }

        if (sm != null) {
            try {
                if (ContextCompat.checkSelfPermission(context, Manifest.permission.READ_PHONE_STATE) == PackageManager.PERMISSION_GRANTED) {
                    List<SubscriptionInfo> subs = sm.getActiveSubscriptionInfoList();
                    if (subs != null && !subs.isEmpty()) {
                        // 1. If explicit SIM slot requested
                        if (simNumber != null && simNumber > 0) {
                            int targetSlotIndex = simNumber - 1; // 1-based (SIM 1 -> index 0, SIM 2 -> index 1)
                            for (SubscriptionInfo info : subs) {
                                if (info.getSimSlotIndex() == targetSlotIndex) {
                                    return getSmsManagerForSubId(context, info.getSubscriptionId());
                                }
                            }
                        }

                        // 2. Default SMS subscription ID (API 24+)
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                            int subId = SubscriptionManager.getDefaultSmsSubscriptionId();
                            if (subId != SubscriptionManager.INVALID_SUBSCRIPTION_ID) {
                                return getSmsManagerForSubId(context, subId);
                            }
                        }

                        // 3. Fallback: select the first active SIM subscription
                        return getSmsManagerForSubId(context, subs.get(0).getSubscriptionId());
                    }
                } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                    int subId = SubscriptionManager.getDefaultSmsSubscriptionId();
                    if (subId != SubscriptionManager.INVALID_SUBSCRIPTION_ID) {
                        return getSmsManagerForSubId(context, subId);
                    }
                }
            } catch (Exception ignored) {}
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            return context.getSystemService(SmsManager.class);
        }
        return SmsManager.getDefault();
    }

    private SmsManager getSmsManagerForSubId(Context context, int subId) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            SmsManager defaultMgr = context.getSystemService(SmsManager.class);
            return defaultMgr != null ? defaultMgr.createForSubscriptionId(subId) : SmsManager.getSmsManagerForSubscriptionId(subId);
        } else {
            return SmsManager.getSmsManagerForSubscriptionId(subId);
        }
    }

    private void registerSentReceiver(final Context context, final String action, final String phone, final int totalParts) {
        final BroadcastReceiver receiver = new BroadcastReceiver() {
            private int partsReported = 0;
            private boolean anyFailure = false;
            private String failureReason = null;

            @Override
            public void onReceive(Context ctx, Intent intent) {
                partsReported++;
                int resultCode = getResultCode();

                if (resultCode != Activity.RESULT_OK) {
                    anyFailure = true;
                    switch (resultCode) {
                        case SmsManager.RESULT_ERROR_NO_SERVICE:
                            failureReason = "No cellular network service available.";
                            break;
                        case SmsManager.RESULT_ERROR_RADIO_OFF:
                            failureReason = "Airplane mode or cellular radio is turned off.";
                            break;
                        case SmsManager.RESULT_ERROR_NULL_PDU:
                            failureReason = "Null PDU format error.";
                            break;
                        case SmsManager.RESULT_ERROR_LIMIT_EXCEEDED:
                            failureReason = "Carrier SMS sending limit exceeded.";
                            break;
                        default:
                            failureReason = "Generic carrier transmission error (Code: " + resultCode + ").";
                            break;
                    }
                }

                if (partsReported >= totalParts) {
                    JSObject event = new JSObject();
                    event.put("phoneNumber", phone);
                    event.put("status", anyFailure ? "failed" : "sent_to_carrier");
                    event.put("stage", "sent_callback");
                    event.put("success", !anyFailure);
                    if (failureReason != null) {
                        event.put("failureReason", failureReason);
                    }
                    event.put("timestamp", System.currentTimeMillis());
                    notifyListeners("smsStatusUpdate", event);

                    try {
                        context.unregisterReceiver(this);
                    } catch (Exception ignored) {}
                }
            }
        };

        IntentFilter filter = new IntentFilter(action);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            context.registerReceiver(receiver, filter, Context.RECEIVER_EXPORTED);
        } else {
            context.registerReceiver(receiver, filter);
        }

        // Safeguard timeout to unregister receiver after 45 seconds if no response
        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            try {
                context.unregisterReceiver(receiver);
            } catch (Exception ignored) {}
        }, 45000);
    }

    private void registerDeliveredReceiver(final Context context, final String action, final String phone, final int totalParts) {
        final BroadcastReceiver receiver = new BroadcastReceiver() {
            private int partsDelivered = 0;
            private boolean anyFailure = false;

            @Override
            public void onReceive(Context ctx, Intent intent) {
                partsDelivered++;
                if (getResultCode() != Activity.RESULT_OK) anyFailure = true;

                if (partsDelivered >= totalParts) {
                    boolean isDelivered = !anyFailure;
                    JSObject event = new JSObject();
                    event.put("phoneNumber", phone);
                    event.put("status", isDelivered ? "delivered" : "undelivered");
                    event.put("stage", "delivery_report");
                    event.put("success", isDelivered);
                    event.put("timestamp", System.currentTimeMillis());
                    notifyListeners("smsStatusUpdate", event);

                    try {
                        context.unregisterReceiver(this);
                    } catch (Exception ignored) {}
                }
            }
        };

        IntentFilter filter = new IntentFilter(action);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            context.registerReceiver(receiver, filter, Context.RECEIVER_EXPORTED);
        } else {
            context.registerReceiver(receiver, filter);
        }

        // Safeguard timeout to unregister delivery receiver after 90 seconds
        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            try {
                context.unregisterReceiver(receiver);
            } catch (Exception ignored) {}
        }, 90000);
    }

    /**
     * Native Emergency Call Handling:
     * - Official emergency numbers (112, 100, 101, etc.) -> ACTION_DIAL handoff
     * - Personal emergency contacts -> ACTION_CALL direct when permitted, otherwise ACTION_DIAL
     */
    @PluginMethod
    public void makeEmergencyCall(PluginCall call) {
        String phoneNumber = call.getString("phoneNumber");
        if (phoneNumber == null || phoneNumber.trim().isEmpty()) {
            call.reject("Phone number is required for emergency call.", "INVALID_PHONE");
            return;
        }

        String cleanPhone = phoneNumber.replaceAll("[^0-9+]", "");
        if (!cleanPhone.matches("\\+?[0-9]+")) {
            call.reject("Enter a valid phone number.", "INVALID_PHONE");
            return;
        }
        boolean isEmergencyService = INDIAN_EMERGENCY_NUMBERS.contains(cleanPhone);
        if (!isEmergencyService && ContextCompat.checkSelfPermission(getContext(), Manifest.permission.CALL_PHONE) != PackageManager.PERMISSION_GRANTED) {
            requestPermissionForAlias("call", call, "callPermissionCallback");
            return;
        }
        openEmergencyCall(call, cleanPhone, isEmergencyService);
    }

    @PermissionCallback
    private void callPermissionCallback(PluginCall call) {
        String phone = call.getString("phoneNumber", "").replaceAll("[^0-9+]", "");
        if (!phone.matches("\\+?[0-9]+")) {
            call.reject("Enter a valid phone number.", "INVALID_PHONE");
            return;
        }
        openEmergencyCall(call, phone, INDIAN_EMERGENCY_NUMBERS.contains(phone));
    }

    private void openEmergencyCall(PluginCall call, String cleanPhone, boolean isEmergencyService) {
        Context context = getContext();
        try {

            if (isEmergencyService) {
                Intent dialIntent = new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + cleanPhone));
                dialIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                context.startActivity(dialIntent);

                JSObject ret = new JSObject();
                ret.put("success", true);
                ret.put("mode", "ACTION_DIAL_EMERGENCY");
                ret.put("isEmergencyService", true);
                ret.put("phoneNumber", cleanPhone);
                ret.put("note", "Opened native dialer with emergency number. Tap call button to connect.");
                call.resolve(ret);
                return;
            }

            if (ContextCompat.checkSelfPermission(context, Manifest.permission.CALL_PHONE) == PackageManager.PERMISSION_GRANTED) {
                Intent callIntent = new Intent(Intent.ACTION_CALL, Uri.parse("tel:" + cleanPhone));
                callIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                context.startActivity(callIntent);

                JSObject ret = new JSObject();
                ret.put("success", true);
                ret.put("mode", "ACTION_CALL");
                ret.put("isEmergencyService", false);
                ret.put("phoneNumber", cleanPhone);
                ret.put("note", "Initiated direct call via SIM.");
                call.resolve(ret);
            } else {
                Intent dialIntent = new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + cleanPhone));
                dialIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                context.startActivity(dialIntent);

                JSObject ret = new JSObject();
                ret.put("success", true);
                ret.put("mode", "ACTION_DIAL");
                ret.put("isEmergencyService", false);
                ret.put("phoneNumber", cleanPhone);
                ret.put("note", "CALL_PHONE permission not granted; opened native dialer.");
                call.resolve(ret);
            }
        } catch (Exception e) {
            call.reject("Could not open a call or dialer: " + e.getMessage(), "CALL_FAILED");
        }
    }

    @PluginMethod
    public void updateModeNotification(PluginCall call) {
        Context context = getContext();
        String mode = call.getString("mode", SafetyForegroundService.MODE_SOS);
        boolean active = Boolean.TRUE.equals(call.getBoolean("active", false));
        String title = call.getString("title", "");
        String body = call.getString("body", "");
        Long expiresAtObj = call.getLong("expiresAtMs", 0L);
        long expiresAtMs = expiresAtObj != null ? expiresAtObj : 0L;

        Intent intent = new Intent(context, SafetyForegroundService.class);
        intent.setAction(SafetyForegroundService.ACTION_UPDATE_MODE);
        intent.putExtra("mode", mode);
        intent.putExtra("active", active);
        intent.putExtra("title", title);
        intent.putExtra("body", body);
        intent.putExtra("expiresAtMs", expiresAtMs);

        try {
            if (active) {
                ContextCompat.startForegroundService(context, intent);
            } else {
                context.startService(intent);
            }
            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("mode", mode);
            ret.put("active", active);
            call.resolve(ret);
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("success", false);
            ret.put("error", e.getMessage());
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void consumePendingNotificationStops(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(SafetyForegroundService.PREFS_STOPS, Context.MODE_PRIVATE);
        JSArray stops = new JSArray();
        String[] modes = new String[]{
            SafetyForegroundService.MODE_SOS,
            SafetyForegroundService.MODE_TIMER,
            SafetyForegroundService.MODE_JOURNEY
        };
        SharedPreferences.Editor ed = prefs.edit();
        boolean changed = false;
        for (String m : modes) {
            long ts = prefs.getLong("stopped_" + m, 0L);
            if (ts > 0L) {
                stops.put(m);
                ed.remove("stopped_" + m);
                changed = true;
            }
        }
        if (changed) ed.apply();
        JSObject ret = new JSObject();
        ret.put("stops", stops);
        call.resolve(ret);
    }

    @PluginMethod
    public void startSafetyService(PluginCall call) {
        Context context = getContext();
        Intent intent = new Intent(context, SafetyForegroundService.class);
        intent.setAction(SafetyForegroundService.ACTION_START);
        try {
            ContextCompat.startForegroundService(context, intent);
            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("running", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("SERVICE_START_FAILED", e.getMessage());
        }
    }

    @PluginMethod
    public void stopSafetyService(PluginCall call) {
        Context context = getContext();
        Intent intent = new Intent(context, SafetyForegroundService.class);
        intent.setAction(SafetyForegroundService.ACTION_STOP);
        try {
            context.startService(intent);
            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("running", false);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("SERVICE_STOP_FAILED", e.getMessage());
        }
    }
}
