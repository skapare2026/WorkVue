package com.skapare.workvue;

import org.json.JSONObject;
import java.net.URL;
import javax.net.ssl.HttpsURLConnection;
import java.nio.charset.StandardCharsets;
import java.io.InputStream;
import java.io.ByteArrayOutputStream;

final class NativeApi {
    static boolean trustedEndpoint(String endpoint) {
        try { URL u = new URL(endpoint); return "https".equals(u.getProtocol()) && u.getPort() == -1
            && (u.getHost().equals("skapare.app") || u.getHost().equals("hr.skapare.app"))
            && u.getPath().equals("/api/public/mobile/v1/location"); } catch (Exception e) { return false; }
    }
    static JSONObject post(String endpoint, String token, String apiKey, JSONObject body) throws Exception {
        HttpsURLConnection c = (HttpsURLConnection) new URL(endpoint).openConnection();
        c.setInstanceFollowRedirects(false); c.setConnectTimeout(10000); c.setReadTimeout(10000);
        c.setRequestMethod("POST"); c.setRequestProperty("Content-Type", "application/json");
        if (token != null) c.setRequestProperty("Authorization", "Bearer " + token);
        if (apiKey != null) c.setRequestProperty("apikey", apiKey);
        c.setDoOutput(true);
        try {
            try (java.io.OutputStream output = c.getOutputStream()) { output.write(body.toString().getBytes(StandardCharsets.UTF_8)); }
            int status = c.getResponseCode();
            if (status < 200 || status >= 300) throw new IllegalStateException("Authorized connection failed [" + status + "]");
            try (InputStream input = c.getInputStream(); ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
                byte[] buffer = new byte[4096]; int count;
                while ((count = input.read(buffer)) != -1) { bytes.write(buffer, 0, count); if (bytes.size() > 200000) throw new IllegalStateException("Response too large"); }
                return new JSONObject(bytes.toString("UTF-8"));
            }
        } finally { c.disconnect(); }
    }
}
