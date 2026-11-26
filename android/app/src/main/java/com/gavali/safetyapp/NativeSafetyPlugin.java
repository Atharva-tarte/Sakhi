package com.gavali.safetyapp;

import android.Manifest;
import android.app.Activity;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.telephony.SmsManager;
import android.telephony.SubscriptionInfo;
import android.telephony.SubscriptionManager;
import android.telephony.TelephonyManager;

import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import com.google.android.gms.auth.api.signin.GoogleSignIn;
import com.google.android.gms.auth.api.signin.GoogleSignInAccount;
import com.google.android.gms.auth.api.signin.GoogleSignInClient;
import com.google.android.gms.auth.api.signin.GoogleSignInOptions;
import com.google.android.gms.common.ConnectionResult;
import com.google.android.gms.common.GoogleApiAvailability;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.tasks.Task;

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
        )
    }
)
public class NativeSafetyPlugin extends Plugin {

    private static final AtomicInteger actionCounter = new AtomicInteger(1000);
    private static final Set<String> INDIAN_EMERGENCY_NUMBERS = new HashSet<>(
        Arrays.asList("112", "100", "101", "102", "108", "1091", "181", "1098", "911")
    );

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

        // Check Google Play Services availability
        int gmsStatus = GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(context);
        boolean gmsAvailable = (gmsStatus == ConnectionResult.SUCCESS);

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
     * Native Google Sign-In using Google Play Services.
     */
    @PluginMethod
    public void nativeGoogleSignIn(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("ACTIVITY_UNAVAILABLE", "Android host activity is unavailable.");
            return;
        }

        Context context = getContext();
        int gmsStatus = GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(context);
        if (gmsStatus != ConnectionResult.SUCCESS) {
            call.reject("GOOGLE_PLAY_SERVICES_UNAVAILABLE", "Google Play Services is not available or disabled on this device.");
            return;
        }

        String serverClientId = call.getString("serverClientId");

        try {
            GoogleSignInOptions.Builder gsoBuilder = new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
                .requestEmail()
                .requestProfile();

            if (serverClientId != null && !serverClientId.trim().isEmpty() && !serverClientId.contains("placeholder")) {
                gsoBuilder.requestIdToken(serverClientId.trim());
            }

            GoogleSignInOptions gso = gsoBuilder.build();
            GoogleSignInClient client = GoogleSignIn.getClient(activity, gso);

            // Sign out first to ensure account picker dialog always prompts
            client.signOut().addOnCompleteListener(activity, task -> {
                Intent signInIntent = client.getSignInIntent();
                startActivityForResult(call, signInIntent, "handleGoogleSignInResult");
            });

        } catch (Exception e) {
            call.reject("GOOGLE_SIGN_IN_INIT_FAILED", "Failed to start Google Sign-In: " + e.getMessage());
        }
    }

    @ActivityCallback
    private void handleGoogleSignInResult(PluginCall call, ActivityResult result) {
        if (call == null) return;

        if (result.getResultCode() == Activity.RESULT_CANCELED) {
            call.reject("USER_CANCELLED", "Google sign-in was cancelled.");
            return;
        }

        Intent data = result.getData();
        if (data == null) {
            call.reject("NO_INTENT_DATA", "No authentication data received from Google Play Services.");
            return;
        }

        Task<GoogleSignInAccount> task = GoogleSignIn.getSignedInAccountFromIntent(data);
        try {
            GoogleSignInAccount account = task.getResult(ApiException.class);
            if (account == null) {
                call.reject("NULL_ACCOUNT", "Google authentication returned an empty profile.");
                return;
            }

            JSObject ret = new JSObject();
            ret.put("idToken", account.getIdToken());
            ret.put("email", account.getEmail());
            ret.put("name", account.getDisplayName());
            ret.put("googleId", account.getId());
            if (account.getPhotoUrl() != null) {
                ret.put("photoUrl", account.getPhotoUrl().toString());
            }
            ret.put("success", true);

            call.resolve(ret);

        } catch (ApiException e) {
            int statusCode = e.getStatusCode();
            String errorCode;
            String errorMsg;

            switch (statusCode) {
                case 12501: // SIGN_IN_CANCELLED
                    errorCode = "USER_CANCELLED";
                    errorMsg = "Google sign-in was cancelled.";
                    break;
                case 10: // DEVELOPER_ERROR
                    errorCode = "DEVELOPER_ERROR";
                    errorMsg = "Google OAuth configuration error (Error 10: DEVELOPER_ERROR). The package name ('com.gavali.safetyapp') and SHA-1 signing fingerprint (4F:FE:27:7B:0B:26:0D:B5:E1:3D:C4:74:C6:AD:45:8C:95:2E:29:A8) must be registered in your Google Cloud Console.";
                    break;
                case 7: // NETWORK_ERROR
                    errorCode = "NETWORK_ERROR";
                    errorMsg = "No internet connection or network error during Google authentication.";
                    break;
                case 12500: // SIGN_IN_FAILED
                    errorCode = "SIGN_IN_FAILED";
                    errorMsg = "Google Sign-In failed on device. Please check your Google account settings.";
                    break;
                default:
                    errorCode = "GOOGLE_ERROR_" + statusCode;
                    errorMsg = "Google authentication failed (Status " + statusCode + "): " + e.getMessage();
                    break;
            }

            call.reject(errorCode, errorMsg);
        }
    }

    /**
     * Send Actual SMS via Device SIM with Carrier Callbacks and Delivery Reports.
     */
    @PluginMethod
    public void sendNativeSms(PluginCall call) {
        String message = call.getString("message");
        if (message == null || message.trim().isEmpty()) {
            call.reject("EMERGENCY_SMS_EMPTY", "Emergency SMS message cannot be empty.");
            return;
        }

        Context context = getContext();

        // 1. Check Telephony Hardware
        if (!context.getPackageManager().hasSystemFeature(PackageManager.FEATURE_TELEPHONY)) {
            call.reject("NO_TELEPHONY", "Device hardware does not support cellular telephony/SMS.");
            return;
        }

        // 2. Check SIM Card State
        TelephonyManager tm = (TelephonyManager) context.getSystemService(Context.TELEPHONY_SERVICE);
        if (tm != null && tm.getSimState() == TelephonyManager.SIM_STATE_ABSENT) {
            call.reject("SIM_UNAVAILABLE", "No active SIM card detected in device. Please insert a SIM to send emergency SMS.");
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
            call.reject("PERMISSION_DENIED", "SEND_SMS permission was denied by user. SAKHI cannot send emergency SMS without permission.");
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
                call.reject("NO_RECIPIENTS", "No valid recipient emergency contact phone numbers provided.");
                return;
            }

            // Resolve appropriate SmsManager (Dual-SIM / Android 12+ aware)
            SmsManager smsManager = getDeviceSmsManager(context);
            if (smsManager == null) {
                call.reject("NO_SMS_MANAGER", "Device does not have an active SMS service or SIM card.");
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

                int flags = PendingIntent.FLAG_UPDATE_CURRENT;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    flags |= PendingIntent.FLAG_IMMUTABLE;
                }

                for (int p = 0; p < partsCount; p++) {
                    Intent sIntent = new Intent(sentAction);
                    sIntent.putExtra("part_index", p);
                    sIntent.putExtra("phone_number", cleanPhone);
                    sentIntents.add(PendingIntent.getBroadcast(context, actionId * 100 + p, sIntent, flags));

                    Intent dIntent = new Intent(deliveredAction);
                    dIntent.putExtra("part_index", p);
                    dIntent.putExtra("phone_number", cleanPhone);
                    deliveryIntents.add(PendingIntent.getBroadcast(context, actionId * 100 + p, dIntent, flags));
                }

                // Register Sent BroadcastReceiver
                registerSentReceiver(context, sentAction, cleanPhone, partsCount);

                // Register Delivered BroadcastReceiver
                registerDeliveredReceiver(context, deliveredAction, cleanPhone, partsCount);

                try {
                    smsManager.sendMultipartTextMessage(cleanPhone, null, parts, sentIntents, deliveryIntents);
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

            JSObject response = new JSObject();
            response.put("success", queuedCount > 0);
            response.put("totalRecipients", targetNumbers.size());
            response.put("queuedCount", queuedCount);
            response.put("results", initialResults);
            response.put("provider", "native_device_sim");
            response.put("messageLength", message.length());
            call.resolve(response);

        } catch (Exception e) {
            call.reject("SMS_DISPATCH_EXCEPTION", "Failed to dispatch SMS: " + e.getMessage());
        }
    }

    private SmsManager getDeviceSmsManager(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            // Android 12+ standard
            return context.getSystemService(SmsManager.class);
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP_MR1) {
            // Android 5.1 to 11: handle default SMS subscription
            int subId = SubscriptionManager.getDefaultSmsSubscriptionId();
            if (subId != SubscriptionManager.INVALID_SUBSCRIPTION_ID) {
                return SmsManager.getSmsManagerForSubscriptionId(subId);
            }
        }
        return SmsManager.getDefault();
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
            context.registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED);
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

            @Override
            public void onReceive(Context ctx, Intent intent) {
                partsDelivered++;
                int resultCode = getResultCode();

                if (partsDelivered >= totalParts) {
                    boolean isDelivered = (resultCode == Activity.RESULT_OK);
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
            context.registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED);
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
            call.reject("INVALID_PHONE", "Phone number is required for emergency call.");
            return;
        }

        String cleanPhone = phoneNumber.replaceAll("[^0-9+]", "");
        Context context = getContext();

        try {
            boolean isEmergencyService = INDIAN_EMERGENCY_NUMBERS.contains(cleanPhone) || 
                                          cleanPhone.endsWith("112") || 
                                          cleanPhone.endsWith("100");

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
            call.reject("CALL_FAILED", "Could not initiate emergency call: " + e.getMessage());
        }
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
