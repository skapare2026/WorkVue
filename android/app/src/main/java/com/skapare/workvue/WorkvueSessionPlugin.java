package com.skapare.workvue;

import android.content.Intent;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "WorkvueSession")
public class WorkvueSessionPlugin extends Plugin {
    private String scoped(PluginCall call) {
        return bridge.getWebView().getUrl().split("/", 4)[2] + "/" + call.getString("key", "wv-native-session");
    }
    @PluginMethod public void notificationsConfigured(PluginCall call) {
        JSObject out = new JSObject(); out.put("configured", getContext().getResources().getIdentifier("google_app_id", "string", getContext().getPackageName()) != 0); call.resolve(out);
    }
    @PluginMethod public void get(PluginCall call) {
        try { JSObject out = new JSObject(); out.put("value", new SecureVault(getContext()).get(scoped(call))); call.resolve(out); }
        catch (Exception e) { call.reject("Device secure storage unavailable; sign in again"); }
    }
    @PluginMethod public void set(PluginCall call) {
        try { String value = call.getString("value"); if (value == null) { call.reject("Value required"); return; }
            new SecureVault(getContext()).set(scoped(call), value); call.resolve(); }
        catch (Exception e) { call.reject("Could not save the secure session"); }
    }
    @PluginMethod public void remove(PluginCall call) {
        new SecureVault(getContext()).remove(scoped(call));
        getContext().stopService(new Intent(getContext(), WorkvueLocationService.class));
        new SecureVault(getContext()).remove("tracking.config"); call.resolve();
    }
}
