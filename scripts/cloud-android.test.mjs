import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

// Command-flow tests only. No real signing keys, Firebase keys or APKs are produced.
function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'workvue-cloud-test-'));
  mkdirSync(join(root, 'scripts'));
  mkdirSync(join(root, 'android'));
  copyFileSync(new URL('./cloud-android.sh', import.meta.url), join(root, 'scripts/cloud-android.sh'));
  const log = join(root, 'calls');
  writeFileSync(join(root, 'android/gradlew'), '#!/bin/bash\nprintf "%s\\n" "$*" >> "$RUN_LOG"\n', { mode: 0o755 });
  const env = { ...process.env, RUN_LOG: log, BUILD_NUMBER: '12' };
  for (const name of ['CM_KEYSTORE_PATH', 'CM_KEYSTORE_PASSWORD', 'CM_KEY_ALIAS', 'CM_KEY_PASSWORD', 'WORKVUE_VERSION_CODE']) delete env[name];
  return { root, log, env, run: (mode, overrides = {}) => spawnSync('bash', [join(root, 'scripts/cloud-android.sh'), mode], { env: { ...env, ...overrides }, encoding: 'utf8' }) };
}
test('debug runs tests then builds APK', () => {
  const f = fixture();
  try {
    assert.equal(f.run('debug').status, 0);
    assert.deepEqual(readFileSync(f.log, 'utf8').trim().split('\n'), [
      ':app:testDebugUnitTest --no-daemon --max-workers=2',
      ':app:assembleDebug --no-daemon --max-workers=2',
    ]);
  } finally { rmSync(f.root, { recursive: true, force: true }); }
});
test('release refuses missing protected owner key before Gradle', () => {
  const f = fixture();
  try {
    const result = f.run('release');
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /CM_KEYSTORE_PATH/);
  } finally { rmSync(f.root, { recursive: true, force: true }); }
});
test('version code must be positive', () => {
  const f = fixture();
  try {
    assert.notEqual(f.run('debug', { WORKVUE_VERSION_CODE: '0' }).status, 0);
    assert.notEqual(f.run('debug', { WORKVUE_VERSION_CODE: '-1' }).status, 0);
  } finally { rmSync(f.root, { recursive: true, force: true }); }
});