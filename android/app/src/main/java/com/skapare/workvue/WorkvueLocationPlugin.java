package com.skapare.workvue;

import android.Manifest;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.location.LocationManager;
import android.os.Build;
import android.provider.Settings;
import android.net.Uri;
import androidx.core.content.ContextCompat;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
import java.util.UUID;
import org.json.JSONObject;

@CapacitorPlugin(name = "WorkvueLocation", permissions = {
    @Permission(alias = "location", strings = {Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION}),
    @Permission(alias = "notifications", strings = {Manifest.permission.POST_NOTIFICATIONS})
})
public class WorkvueLocationPlugin extends Plugin {
    private boolean granted(String p) { return ContextCompat.checkSelfPermission(getContext(), p) == PackageManager.PERMISSION_GRANTED; }
    @PluginMethod public void getHealth(PluginCall call) {
        try {
            SecureVault vault = new SecureVault(getContext()); String id = vault.get("installation.id");
            if (id == null) { id = UUID.randomUUID().toString(); vault.set("installation.id", id); }
            boolean fine = granted(Manifest.permission.ACCESS_FINE_LOCATION);
            boolean background = Build.VERSION.SDK_INT < 29 || granted(Manifest.permission.ACCESS_BACKGROUND_LOCATION);
            LocationManager locations = (LocationManager) getContext().getSystemService(android.content.Context.LOCATION_SERVICE);
            boolean gpsHardware = getContext().getPackageManager().hasSystemFeature(PackageManager.FEATURE_LOCATION_GPS);
            boolean locationEnabled = locations != null && (Build.VERSION.SDK_INT >= 28 ? locations.isLocationEnabled() : locations.isProviderEnabled(LocationManager.GPS_PROVIDER) || locations.isProviderEnabled(LocationManager.NETWORK_PROVIDER));
            JSObject out = new JSObject(); out.put("installationId", id); out.put("deviceName", Build.MANUFACTURER + " " + Build.MODEL);
            out.put("gpsAvailable", gpsHardware); out.put("locationEnabled", locationEnabled);
            out.put("permission", fine ? (background ? "background" : "foreground") : "required");
            out.put("running", WorkvueLocationService.running); out.put("pendingCount", 0); call.resolve(out);
        } catch (Exception e) { call.reject("Device secure storage unavailable"); }
    }
    @PluginMethod public void requestPermissions(PluginCall call) {
        getActivity().runOnUiThread(() -> new AlertDialog.Builder(getActivity()).setTitle("WORKVUE work location")
            .setMessage("WORKVUE collects precise location while you are checked in and your organization authorizes field tracking, including when the app is closed or not in use. Your HR administrator and authorized reporting manager can view your work route. Tracking stops after check-out, sign-out or the authorized working window. Your organization's retention policy applies. Attendance uses location to check assigned office fences; it does not require continuous background access. Background tracking displays a persistent notification. You can decline or revoke permissions in Android Settings.")
            .setNegativeButton("Not now", (d,w) -> getHealth(call)).setPositiveButton("Continue", (d,w) -> requestPermissionForAlias("location", call, "locationPermission")).show());
    }
    @PermissionCallback private void locationPermission(PluginCall call) {
        if (!granted(Manifest.permission.ACCESS_FINE_LOCATION)) { getHealth(call); return; }
        if (Build.VERSION.SDK_INT >= 29 && !granted(Manifest.permission.ACCESS_BACKGROUND_LOCATION)) {
            getActivity().runOnUiThread(() -> new AlertDialog.Builder(getActivity()).setTitle("Background work location")
                .setMessage("For authorized field tracking, open Permissions → Location and select Allow all the time. Office attendance can use While using the app. Return to WORKVUE and connect your device again after changing this setting.")
                .setNegativeButton("Keep foreground only", (d,w) -> getHealth(call)).setPositiveButton("Open app settings", (d,w) -> {
                    getActivity().startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName()))); getHealth(call);
                }).show());
        } else if (Build.VERSION.SDK_INT >= 33 && !granted(Manifest.permission.POST_NOTIFICATIONS)) requestPermissionForAlias("notifications", call, "notificationPermission");
        else getHealth(call);
    }
    @PermissionCallback private void notificationPermission(PluginCall call) { getHealth(call); }
    @PluginMethod public void configure(PluginCall call) {
        try {
            String endpoint = call.getString("endpoint", "");
            if (!NativeApi.trustedEndpoint(endpoint)) { call.reject("Workspace is not approved in this Android release"); return; }
            JSONObject config = new JSONObject(); config.put("endpoint", endpoint); config.put("deviceId", call.getString("deviceId"));
            config.put("sessionKey", new java.net.URL(endpoint).getHost() + "/wv-native-session");
            config.put("authUrl", call.getString("authUrl")); config.put("publicKey", call.getString("publicKey"));
            new SecureVault(getContext()).set("tracking.config", config.toString()); call.resolve();
        } catch (Exception e) { call.reject("Could not configure work location"); }
    }
    @PluginMethod public void start(PluginCall call) {
        if (!granted(Manifest.permission.ACCESS_FINE_LOCATION) || (Build.VERSION.SDK_INT >= 29 && !granted(Manifest.permission.ACCESS_BACKGROUND_LOCATION))) { call.reject("Background location permission required"); return; }
        if (Build.VERSION.SDK_INT >= 33 && !granted(Manifest.permission.POST_NOTIFICATIONS)) { call.reject("Allow notifications to display the work tracking notice"); return; }
        try { ContextCompat.startForegroundService(getContext(), new Intent(getContext(), WorkvueLocationService.class)); call.resolve(); }
        catch (Exception e) { call.reject("Open WORKVUE before starting work tracking"); }
    }
    @PluginMethod public void stop(PluginCall call) { getContext().stopService(new Intent(getContext(), WorkvueLocationService.class)); call.resolve(); }
}
