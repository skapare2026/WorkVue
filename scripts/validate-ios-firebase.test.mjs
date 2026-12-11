import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateIosFirebase, decodeIosFirebase } from './validate-ios-firebase.mjs';
const plist = (o = {}) => {
  const v = { PROJECT_ID: 'workvue-68bd6', BUNDLE_ID: 'com.skapare.workvue', GOOGLE_APP_ID: '1:123:ios:abc', API_KEY: 'public-test', GCM_SENDER_ID: '123', ...o };
  return `<?xml version="1.0"?><plist version="1.0"><dict>${Object.entries(v).map(([k, x]) => `<key>${k}</key><string>${x}</string>`).join('')}</dict></plist>`;
};
test('accepts WORKVUE iOS on workvue-68bd6', () => assert.ok(validateIosFirebase(plist())));
test('rejects another Firebase project', () => assert.throws(() => validateIosFirebase(plist({ PROJECT_ID: 'skapare-b7bf6' })), /workvue-68bd6/));
test('rejects another bundle ID', () => assert.throws(() => validateIosFirebase(plist({ BUNDLE_ID: 'com.other' })), /com.skapare.workvue/));
test('rejects an Android app ID', () => assert.throws(() => validateIosFirebase(plist({ GOOGLE_APP_ID: '1:1:android:x' })), /iOS app ID/));
test('refuses service-account keys', () => assert.throws(() => validateIosFirebase(JSON.stringify({ type: 'service_account', private_key: 'x' })), /forbidden/));
test('reads raw XML and Base64', () => {
  assert.ok(validateIosFirebase(decodeIosFirebase({ GOOGLE_SERVICE_INFO_PLIST: plist() })));
  assert.ok(validateIosFirebase(decodeIosFirebase({ GOOGLE_SERVICE_INFO_PLIST_BASE64: Buffer.from(plist()).toString('base64') })));
});
test('fails when missing', () => assert.throws(() => decodeIosFirebase({}), /Missing protected/));
