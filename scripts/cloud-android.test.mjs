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
});function sdkFixture({ java = '21.0.5', withSdkmanager = true, present = [] } = {}) {
  const f = fixture();
  const bin = join(f.root, 'bin');
  const sdk = join(f.root, 'sdk');
  mkdirSync(bin);
  mkdirSync(sdk);
  writeFileSync(join(bin, 'java'), `#!/bin/bash\necho 'openjdk version "${java}" 2024-01-01' >&2\n`, { mode: 0o755 });
  writeFileSync(join(bin, 'node'), '#!/bin/bash\necho v22.12.0\n', { mode: 0o755 });
  for (const dir of present) mkdirSync(join(sdk, dir), { recursive: true });
  if (withSdkmanager) {
    mkdirSync(join(sdk, 'cmdline-tools/latest/bin'), { recursive: true });
    // Logs its arguments and creates the requested package folders, like the real tool.
    writeFileSync(join(sdk, 'cmdline-tools/latest/bin/sdkmanager'),
      '#!/bin/bash\nprintf "%s\\n" "$*" >> "$RUN_LOG"\nfor a in "$@"; do case "$a" in --*) ;; *) mkdir -p "$SDK_DIR/${a//;//}";; esac; done\n', { mode: 0o755 });
  }
  const cmEnv = join(f.root, 'cm_env');
  writeFileSync(cmEnv, '');
  const overrides = { PATH: `${bin}:/usr/bin:/bin`, ANDROID_SDK_ROOT: sdk, ANDROID_HOME: '', SDK_DIR: sdk, CM_ENV: cmEnv };
  return { ...f, sdk, cmEnv, preflight: (extra = {}) => f.run('preflight', { ...overrides, ...extra }) };
}
test('preflight finds sdkmanager in cmdline-tools/latest and installs only missing packages', () => {
  const f = sdkFixture({ present: ['platform-tools', 'build-tools/35.0.0'] });
  try {
    const result = f.preflight();
    assert.equal(result.status, 0, result.stderr);
    const calls = readFileSync(f.log, 'utf8').trim().split('\n');
    assert.equal(calls[0], `--sdk_root=${f.sdk} --licenses`);
    assert.equal(calls[1], `--sdk_root=${f.sdk} --install platforms;android-36 build-tools;36.0.0`);
    const env = readFileSync(f.cmEnv, 'utf8');
    assert.match(env, new RegExp(`^ANDROID_HOME=${f.sdk}$`, 'm'));
    assert.match(env, new RegExp(`^PATH=${f.sdk}/cmdline-tools/latest/bin:${f.sdk}/platform-tools:`, 'm'));
  } finally { rmSync(f.root, { recursive: true, force: true }); }
});
test('preflight fails clearly when the SDK has no sdkmanager', () => {
  const f = sdkFixture({ withSdkmanager: false });
  try {
    const result = f.preflight();
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /sdkmanager not found/);
  } finally { rmSync(f.root, { recursive: true, force: true }); }
});
test('preflight refuses Java older than 21', () => {
  const f = sdkFixture({ java: '17.0.9' });
  try {
    const result = f.preflight();
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Java 21 or newer/);
  } finally { rmSync(f.root, { recursive: true, force: true }); }
});
test('preflight fails when no Android SDK folder exists', () => {
  const f = sdkFixture();
  try {
    const result = f.preflight({ ANDROID_SDK_ROOT: join(f.root, 'missing') });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Android SDK not found/);
  } finally { rmSync(f.root, { recursive: true, force: true }); }
});
