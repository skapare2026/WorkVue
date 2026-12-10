package com.skapare.workvue;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Device-bound, backup-excluded AES-GCM storage. No tokens in logs or plain preferences. */
final class SecureVault {
    private static final String ALIAS = "workvue.device.v1";
    private final SharedPreferences prefs;
    SecureVault(Context context) { prefs = context.getSharedPreferences("workvue.vault", Context.MODE_PRIVATE); }
    private static synchronized SecretKey key() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore"); store.load(null);
        if (!store.containsAlias(ALIAS)) {
            KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
            generator.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
            generator.generateKey();
        }
        return (SecretKey) store.getKey(ALIAS, null);
    }
    String get(String name) throws Exception {
        synchronized (SESSION_LOCK) {
        String value = prefs.getString(name, null); if (value == null) return null;
        String[] parts = value.split(":", 2);
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, Base64.decode(parts[0], Base64.NO_WRAP)));
        return new String(cipher.doFinal(Base64.decode(parts[1], Base64.NO_WRAP)), StandardCharsets.UTF_8);
        }
    }
    void set(String name, String value) throws Exception {
        synchronized (SESSION_LOCK) {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding"); cipher.init(Cipher.ENCRYPT_MODE, key());
        String encrypted = Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP) + ":" + Base64.encodeToString(cipher.doFinal(value.getBytes(StandardCharsets.UTF_8)), Base64.NO_WRAP);
        if (!prefs.edit().putString(name, encrypted).commit()) throw new IllegalStateException("Secure storage write failed");
        }
    }
    private static final Object SESSION_LOCK = new Object();
    boolean replaceIfUnchanged(String name, String expected, String replacement) throws Exception {
        synchronized (SESSION_LOCK) { if (!expected.equals(get(name))) return false; set(name, replacement); return true; }
    }
    void remove(String name) { synchronized (SESSION_LOCK) { prefs.edit().remove(name).commit(); } }
}
