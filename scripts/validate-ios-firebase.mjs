import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const field = (xml, key) => xml.match(new RegExp(`<key>${key}</key>\\s*<string>([^<]*)</string>`))?.[1];

// Public GoogleService-Info.plist only: workvue-68bd6, bundle com.skapare.workvue, no private keys.
export function validateIosFirebase(xml) {
  if (/private_key|service_account|BEGIN PRIVATE KEY/.test(xml)) throw new Error('Service-account keys are forbidden in the iOS app');
  if (!xml.includes('<plist')) throw new Error('Invalid Firebase plist');
  if (field(xml, 'PROJECT_ID') !== 'workvue-68bd6') throw new Error('iOS Firebase configuration must use workvue-68bd6');
  if (field(xml, 'BUNDLE_ID') !== 'com.skapare.workvue') throw new Error('iOS Firebase configuration must be for bundle com.skapare.workvue');
  if (!field(xml, 'GOOGLE_APP_ID')?.includes(':ios:') || !field(xml, 'API_KEY') || !field(xml, 'GCM_SENDER_ID')) {
    throw new Error('Configuration must include the iOS app ID, public API key and sender ID');
  }
  return xml;
}

// GOOGLE_SERVICE_INFO_PLIST_BASE64 (Base64) or GOOGLE_SERVICE_INFO_PLIST (raw XML or Base64).
export function decodeIosFirebase(env) {
  const value = (env.GOOGLE_SERVICE_INFO_PLIST_BASE64 || env.GOOGLE_SERVICE_INFO_PLIST || '').trim();
  if (!value) throw new Error('Missing protected iOS Firebase configuration (GOOGLE_SERVICE_INFO_PLIST_BASE64)');
  return value.startsWith('<') ? value : Buffer.from(value, 'base64').toString('utf8');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    writeFileSync('ios/App/App/GoogleService-Info.plist', validateIosFirebase(decodeIosFirebase(process.env)), { mode: 0o600 });
    console.log('Validated iOS Firebase configuration (no private key).');
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
