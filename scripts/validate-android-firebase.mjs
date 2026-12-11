import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function validateAndroidFirebase(config) {
  if (config?.private_key || config?.type === 'service_account') {
    throw new Error('Service-account keys are forbidden in the Android app');
  }
  if (config?.project_info?.project_id !== 'workvue-68bd6') {
    throw new Error('Android Firebase configuration must use workvue-68bd6');
  }
  const clients = config?.client;
  const match = Array.isArray(clients) && clients.find(client =>
    client?.client_info?.android_client_info?.package_name === 'com.skapare.workvue');
  if (!match?.client_info?.mobilesdk_app_id || !Array.isArray(match.api_key) ||
      !match.api_key.some(key => typeof key?.current_key === 'string' && key.current_key.length > 0)) {
    throw new Error('Configuration must include the com.skapare.workvue Android app ID and public API key');
  }
  return config;
}

// Accepts GOOGLE_SERVICES_JSON_BASE64 (Base64) or GOOGLE_SERVICES_JSON (raw JSON or Base64).
export function decodeFirebaseConfig(env) {
  const value = (env.GOOGLE_SERVICES_JSON_BASE64 || env.GOOGLE_SERVICES_JSON || '').trim();
  if (!value) throw new Error('Missing protected Android Firebase configuration (GOOGLE_SERVICES_JSON or GOOGLE_SERVICES_JSON_BASE64)');
  const text = value.startsWith('{') ? value : Buffer.from(value, 'base64').toString('utf8');
  return JSON.parse(text);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const config = validateAndroidFirebase(decodeFirebaseConfig(process.env));
    writeFileSync('android/app/google-services.json', JSON.stringify(config, null, 2), { mode: 0o600 });
    console.log('Validated Android Firebase configuration (no private key).');
  } catch (error) {
    console.error(error instanceof SyntaxError ? 'Invalid Firebase JSON' : error.message);
    process.exitCode = 1;
  }
}