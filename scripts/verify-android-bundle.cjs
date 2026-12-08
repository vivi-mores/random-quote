const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const version = '1.18.3';
const assetName = 'bundletool-all-' + version + '.jar';
const downloadUrl = 'https://github.com/google/bundletool/releases/download/' + version + '/' + assetName;
const tools = path.join(root, '.android-sdk/tools');
const jar = path.join(tools, assetName);
const metadataFile = path.join(tools, 'bundletool-' + version + '.json');

function command(executable, args, options = {}) {
  const result = spawnSync(executable, args, { encoding: 'utf8', windowsHide: true, ...options });
  if (result.error || result.status !== 0) {
    throw new Error('Bundle verification command failed: ' + (result.error?.message || result.stderr || executable));
  }
  return result.stdout;
}

function download(url, destination) {
  command('curl.exe', ['--fail', '--silent', '--show-error', '--location', '--connect-timeout', '30',
    '--max-time', '300', '--retry', '2', '--output', destination, url]);
}

function prepareBundletool() {
  fs.mkdirSync(tools, { recursive: true });
  if (!fs.existsSync(metadataFile)) {
    download('https://api.github.com/repos/google/bundletool/releases/tags/' + version, metadataFile);
  }
  const release = JSON.parse(fs.readFileSync(metadataFile, 'utf8'));
  const asset = release.assets?.find((asset) => asset.name === assetName);
  if (asset?.browser_download_url !== downloadUrl || !/^sha256:[a-f0-9]{64}$/.test(asset.digest || '')) {
    throw new Error('The official bundletool release did not provide the expected asset and SHA-256 digest.');
  }
  const checksum = () => fs.existsSync(jar)
    ? 'sha256:' + crypto.createHash('sha256').update(fs.readFileSync(jar)).digest('hex')
    : '';
  if (checksum() !== asset.digest) {
    console.log('Downloading the official Google bundletool for AAB verification...');
    download(downloadUrl, jar);
  }
  if (checksum() !== asset.digest) throw new Error('Bundletool SHA-256 checksum mismatch.');
  return jar;
}

function verifyBundle(bundle, javaHome) {
  const jar = prepareBundletool();
  const java = path.join(javaHome, 'bin/java.exe');
  command(java, ['-jar', jar, 'validate', '--bundle=' + bundle]);
  const config = command(java, ['-jar', jar, 'dump', 'config', '--bundle=' + bundle]);
  if (!config.includes('PAGE_ALIGNMENT_16K')) {
    throw new Error('The AAB does not request PAGE_ALIGNMENT_16K.');
  }
  console.log('AAB validated with bundletool. AAB ZIP alignment: PAGE_ALIGNMENT_16K.');
}

module.exports = verifyBundle;
module.exports.prepare = prepareBundletool;

if (require.main === module) {
  try {
    if (process.argv[2] === '--prepare') {
      prepareBundletool();
      console.log('Official bundletool downloaded and SHA-256 verified.');
      process.exit(0);
    }
    const app = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8')).expo;
    const bundle = process.argv[2] || path.join(root, 'artifacts', 'random-quote-' + app.version + '-' + app.android.versionCode + '.aab');
    const javaHome = process.env.JAVA_HOME || 'C:/Program Files/Android/Android Studio/jbr';
    verifyBundle(path.resolve(bundle), javaHome);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
