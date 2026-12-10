import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateAndroidFirebase } from './validate-android-firebase.mjs';
const valid = () => ({ project_info: { project_id: 'workvue-68bd6' }, client: [{
  client_info: { android_client_info: { package_name: 'com.skapare.workvue' }, mobilesdk_app_id: '1:123:android:test' },
  api_key: [{ current_key: 'public-test-config' }],
}] });
test('accepts WORKVUE Android on workvue-68bd6', () => assert.equal(validateAndroidFirebase(valid()).project_info.project_id, 'workvue-68bd6'));
test('rejects the replaced Firebase project', () => {
  const config = valid(); config.project_info.project_id = 'skapare-b7bf6';
  assert.throws(() => validateAndroidFirebase(config), /workvue-68bd6/);
});
test('rejects another Android package', () => {
  const config = valid(); config.client[0].client_info.android_client_info.package_name = 'com.other.app';
  assert.throws(() => validateAndroidFirebase(config), /com.skapare.workvue/);
});
test('refuses service-account configuration', () => assert.throws(() => validateAndroidFirebase({ ...valid(), type: 'service_account', private_key: 'not-a-real-key' }), /forbidden/));
test('requires usable Android public configuration', () => {
  const config = valid(); config.client[0].api_key = [];
  assert.throws(() => validateAndroidFirebase(config), /public API key/);
});