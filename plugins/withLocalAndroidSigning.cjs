const { withAppBuildGradle } = require('@expo/config-plugins');

const start = '// @random-quote/local-upload-signing:start';
const end = '// @random-quote/local-upload-signing:end';

module.exports = (config) => withAppBuildGradle(config, (config) => {
  if (config.modResults.language !== 'groovy') {
    throw new Error('Local Android signing requires a Groovy app/build.gradle.');
  }

  const signing = `
${start}
// Credentials stay outside source control and are read only on this computer.
def localUploadFile = rootProject.file('../credentials.json')
def localUploadData = localUploadFile.exists() ? new groovy.json.JsonSlurper().parse(localUploadFile).android.keystore : null

android {
    signingConfigs {
        localUpload {
            if (localUploadData != null) {
                storeFile rootProject.file('../' + localUploadData.keystorePath)
                storePassword localUploadData.keystorePassword
                keyAlias localUploadData.keyAlias
                keyPassword localUploadData.keyPassword
            }
        }
    }
    buildTypes {
        release {
            signingConfig signingConfigs.localUpload
            minifyEnabled false
            shrinkResources false
        }
    }
}

tasks.configureEach { task ->
    if (task.name == 'validateSigningRelease' || task.name == 'bundleRelease' || task.name == 'assembleRelease') {
        task.doFirst {
            if (localUploadData == null) {
                throw new GradleException('Missing local upload credentials: credentials.json')
            }
        }
    }
}

// The Android SDK Ninja version needs object file paths below Windows MAX_PATH.
def localCmakeArguments = android.defaultConfig.externalNativeBuild.cmake.arguments
localCmakeArguments.removeAll { it.startsWith('-DCMAKE_OBJECT_PATH_MAX=') }
localCmakeArguments.add('-DCMAKE_OBJECT_PATH_MAX=240')
${end}
`;

  const previous = config.modResults.contents;
  const first = previous.indexOf(start);
  const last = previous.indexOf(end);
  const clean = first >= 0 && last >= first
    ? previous.slice(0, first) + previous.slice(last + end.length)
    : previous;
  config.modResults.contents = clean.trimEnd() + '\n' + signing;
  return config;
});
