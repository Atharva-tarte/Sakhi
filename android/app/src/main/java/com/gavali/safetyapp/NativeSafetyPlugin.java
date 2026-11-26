package com.gavali.safetyapp;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.telephony.SmsManager;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import org.json.JSONException;
import java.util.ArrayList;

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
        )
    }
)
public class NativeSafetyPlugin extends Plugin {

    @PluginMethod
    public void isNative(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("isNative", true);
        ret.put("platform", "android");
        ret.put("apiLevel", Build.VERSION.SDK_INT);
        call.resolve(ret);
    }

    @PluginMethod
    public void sendNativeSms(PluginCall call) {
        String message = call.getString("message");
        if (message == null || message.trim().isEmpty()) {
            call.reject("EMERGENCY_SMS_EMPTY", "Emergency SMS message cannot be empty.");
            return;
        }

        // Check SEND_SMS permission
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.SEND_SMS) != PackageManager.PERMISSION_GRANTED) {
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
            call.reject("PERMISSION_DENIED", "SEND_SMS permission was denied by user.");
        }
    }

    private void executeSmsDispatch(PluginCall call, String message) {
        try {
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
                call.reject("NO_RECIPIENTS", "No valid recipient phone numbers provided.");
                return;
            }

            SmsManager smsManager;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                smsManager = getContext().getSystemService(SmsManager.class);
            } else {
                smsManager = SmsManager.getDefault();
            }

            if (smsManager == null) {
                call.reject("NO_SMS_MANAGER", "Device does not have an active SMS service or SIM card.");
                return;
            }

            JSArray results = new JSArray();
            int successCount = 0;
            int failCount = 0;

            for (String rawPhone : targetNumbers) {
                String cleanPhone = rawPhone.replaceAll("[^0-9+]", "");
                JSObject r = new JSObject();
                r.put("phoneNumber", cleanPhone);

                try {
                    ArrayList<String> parts = smsManager.divideMessage(message);
                    smsManager.sendMultipartTextMessage(cleanPhone, null, parts, null, null);
                    r.put("status", "sent");
                    r.put("dispatched", true);
                    r.put("partsCount", parts.size());
                    r.put("timestamp", System.currentTimeMillis());
                    successCount++;
                } catch (Exception ex) {
                    r.put("status", "failed");
                    r.put("dispatched", false);
                    r.put("error", ex.getMessage());
                    failCount++;
                }
                results.put(r);
            }

            JSObject response = new JSObject();
            response.put("success", successCount > 0);
            response.put("totalRecipients", targetNumbers.size());
            response.put("successCount", successCount);
            response.put("failCount", failCount);
            response.put("results", results);
            response.put("provider", "native_device_sim");
            call.resolve(response);

        } catch (Exception e) {
            call.reject("SMS_DISPATCH_EXCEPTION", "Failed to dispatch SMS: " + e.getMessage());
        }
    }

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
            if (ContextCompat.checkSelfPermission(context, Manifest.permission.CALL_PHONE) == PackageManager.PERMISSION_GRANTED) {
                Intent callIntent = new Intent(Intent.ACTION_CALL, Uri.parse("tel:" + cleanPhone));
                callIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                context.startActivity(callIntent);
                JSObject ret = new JSObject();
                ret.put("success", true);
                ret.put("mode", "ACTION_CALL");
                ret.put("phoneNumber", cleanPhone);
                call.resolve(ret);
            } else {
                Intent dialIntent = new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + cleanPhone));
                dialIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                context.startActivity(dialIntent);
                JSObject ret = new JSObject();
                ret.put("success", true);
                ret.put("mode", "ACTION_DIAL");
                ret.put("phoneNumber", cleanPhone);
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
