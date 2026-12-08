const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const app = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8')).expo;
const versionCode = app.android?.versionCode;

function fail(message) {
  console.error(message);
  process.exit(1);
}

if (process.platform !== 'win32') fail('This local build helper is configured for Windows.');
if (!Number.isInteger(versionCode) || versionCode <= 1 || versionCode > 2100000000) {
  fail('Set android.versionCode to a valid integer greater than the previous release code (1).');
}

const javaHome = [process.env.JAVA_HOME, 'C:/Program Files/Android/Android Studio/jbr']
  .filter(Boolean).find((dir) => fs.existsSync(path.join(dir, 'bin/java.exe')));
const sdkRoot = [
  process.env.ANDROID_HOME,
  process.env.ANDROID_SDK_ROOT,
  path.join(root, '.android-sdk'),
  path.join(os.homedir(), 'AppData/Local/Android/Sdk'),
].filter(Boolean).find((dir) => ['android-37.0', 'android-37'].some((platform) =>
  fs.existsSync(path.join(dir, 'platforms', platform, 'android.jar'))));

if (!javaHome) fail('Java was not found. Install Android Studio or configure JAVA_HOME.');
if (!sdkRoot) fail('Android SDK 37 was not found. Run npm.cmd run setup:android:local first.');

const credentialsPath = path.join(root, 'credentials.json');
if (!fs.existsSync(credentialsPath)) fail('Local upload credentials were not found: credentials.json');
const credentials = JSON.parse(fs.readFileSync(credentialsPath, 'utf8')).android?.keystore;
if (!credentials || !fs.existsSync(path.resolve(root, credentials.keystorePath))) {
  fail('The configured upload keystore was not found.');
}

const buildEnv = {
  ...process.env,
  JAVA_HOME: javaHome,
  PATH: path.join(javaHome, 'bin') + path.delimiter + process.env.PATH,
  ANDROID_HOME: sdkRoot,
  ANDROID_SDK_ROOT: sdkRoot,
  GRADLE_USER_HOME: path.join(root, '.gradle-local'),
  NODE_ENV: 'production',
  EXPO_NO_TELEMETRY: '1',
  CI: '1',
};

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    env: buildEnv,
    stdio: 'inherit',
    windowsHide: true,
    ...options,
  });
  if (result.error) fail(result.error.message);
  if (result.status !== 0) fail('Local Android build command failed (exit ' + result.status + ').');
  return result;
}

// Use the installed Expo CLI only to generate native files; no Expo account is used.
if (!process.argv.includes('--skip-prebuild') || !fs.existsSync(path.join(root, 'android/app/build.gradle'))) {
  run(process.execPath, [require.resolve('expo/bin/cli'), 'prebuild', '--platform', 'android', '--no-install']);
}
const androidRoot = path.join(root, 'android');
fs.writeFileSync(path.join(androidRoot, 'local.properties'),
  'sdk.dir=' + sdkRoot.replaceAll('\\', '/').replaceAll(':', '\\:') + '\n');

run(process.env.ComSpec || 'cmd.exe', ['/d', '/c', 'gradlew.bat',
  ':app:bundleRelease', ':app:assembleRelease', '--no-daemon', '--console=plain', '--max-workers=2'],
  { cwd: androidRoot });

const bundle = path.join(androidRoot, 'app/build/outputs/bundle/release/app-release.aab');
const apk = path.join(androidRoot, 'app/build/outputs/apk/release/app-release.apk');
const buildTools = path.join(sdkRoot, 'build-tools/37.0.0');
const expectedCertificate = new crypto.X509Certificate(
  fs.readFileSync(path.join(root, '.credentials/upload_certificate.pem')),
);

// A release must be signed with the new upload key, rather than the template debug key.
run(path.join(javaHome, 'bin/jarsigner.exe'), ['-verify', bundle]);
const certificateResult = spawnSync(path.join(javaHome, 'bin/keytool.exe'),
  ['-printcert', '-rfc', '-jarfile', bundle], { encoding: 'utf8', windowsHide: true });
if (certificateResult.status !== 0) fail('Could not inspect the bundle signing certificate.');
const pem = certificateResult.stdout.match(/-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/);
if (!pem || new crypto.X509Certificate(pem[0]).fingerprint256 !== expectedCertificate.fingerprint256) {
  fail('The bundle was not signed with the expected upload certificate.');
}

require('./verify-android-bundle.cjs')(bundle, javaHome);

run(path.join(buildTools, 'zipalign.exe'), ['-c', '-P', '16', '4', apk]);
run(path.join(javaHome, 'bin/java.exe'), ['-jar', path.join(buildTools, 'lib/apksigner.jar'), 'verify', apk]);
const metadata = spawnSync(path.join(buildTools, 'aapt2.exe'), ['dump', 'badging', apk],
  { encoding: 'utf8', windowsHide: true });
if (metadata.status !== 0 || !metadata.stdout.includes("name='" + app.android.package + "'") ||
    !metadata.stdout.includes("versionCode='" + versionCode + "'")) {
  fail('The generated APK package or version does not match app.json.');
}
const targetSdk = Number(metadata.stdout.match(/targetSdkVersion:'(\d+)'/)?.[1]);
if (!Number.isInteger(targetSdk) || targetSdk < 36) fail('The APK must target Android API 36 or higher.');

const inspection = path.join(root, 'artifacts', '.inspect-' + Date.now());
fs.mkdirSync(inspection, { recursive: true });
run(path.join(javaHome, 'bin/jar.exe'), ['xf', apk, 'lib'], { cwd: inspection });
const objdump = path.join(sdkRoot, 'ndk/27.1.12297006/toolchains/llvm/prebuilt/windows-x86_64/bin/llvm-objdump.exe');
let nativeLibraryCount = 0;
for (const architecture of ['arm64-v8a', 'x86_64']) {
  const directory = path.join(inspection, 'lib', architecture);
  if (!fs.existsSync(directory)) continue;
  for (const name of fs.readdirSync(directory).filter((name) => name.endsWith('.so'))) {
    const result = spawnSync(objdump, ['-p', path.join(directory, name)],
      { encoding: 'utf8', windowsHide: true });
    if (result.status !== 0) fail('Could not inspect native library: ' + architecture + '/' + name);
    const loads = result.stdout.split(/\r?\n/).filter((line) => /^\s*LOAD\s/.test(line));
    if (!loads.length || loads.some((line) => Number(line.match(/align 2\*\*(\d+)/)?.[1]) < 14 || !/align 2\*\*\d+/.test(line))) {
      fail('Native library does not have 16 KB ELF alignment: ' + architecture + '/' + name);
    }
    nativeLibraryCount++;
  }
}
if (!nativeLibraryCount) fail('Expected 64-bit native libraries were not found.');
const destination = path.join(root, 'artifacts');
fs.mkdirSync(destination, { recursive: true });
for (const [file, extension] of [[bundle, 'aab'], [apk, 'apk']]) {
  const output = path.join(destination, 'random-quote-' + app.version + '-' + versionCode + '.' + extension);
  fs.copyFileSync(file, output);
  console.log('Generated: ' + output);
}
console.log('Upload certificate and APK signature verified. Target API: ' + targetSdk + '.');
console.log('16 KB ZIP and ELF alignment verified for ' + nativeLibraryCount + ' native libraries.');
console.log('Execution on a 16 KB Android device still needs verification.');
console.log('The new upload key must be active in Play Console before submission.');
