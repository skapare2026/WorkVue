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

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const encoded = process.env['GOOGLE_SERVICES_JSON_BASE64'];
    if (!encoded) throw new Error('Missing protected Android Firebase configuration');
    const config = validateAndroidFirebase(JSON.parse(Buffer.from(encoded, 'base64').toString('utf8')));
    writeFileSync('android/app/google-services.json', JSON.stringify(config, null, 2), { mode: 0o600 });
    console.log('Validated Android Firebase configuration (no private key).');
  } catch (error) {
    console.error(error instanceof SyntaxError ? 'Invalid Firebase JSON' : error.message);
    process.exitCode = 1;
  }
}