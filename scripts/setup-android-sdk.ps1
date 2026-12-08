$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$taskProjectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$taskSdkRoot = Join-Path $taskProjectRoot '.android-sdk'
$taskToolRoot = Join-Path $taskSdkRoot 'cmdline-tools\latest'
$taskJavaPath = 'C:\Program Files\Android\Android Studio\jbr\bin\java.exe'
if ($env:JAVA_HOME -and (Test-Path -LiteralPath (Join-Path $env:JAVA_HOME 'bin\java.exe'))) {
    $taskJavaPath = Join-Path $env:JAVA_HOME 'bin\java.exe'
}
if (-not (Test-Path -LiteralPath $taskJavaPath)) {
    throw 'Java not found. Install Android Studio first.'
}

New-Item -ItemType Directory -Path $taskSdkRoot -Force | Out-Null
if (-not (Test-Path -LiteralPath (Join-Path $taskToolRoot 'bin\sdkmanager.bat'))) {
    Write-Output 'Reading Android SDK package metadata from Google...'
    $taskRepositoryPath = Join-Path $taskSdkRoot 'repository2-3.xml'
    & curl.exe --fail --silent --show-error --location --connect-timeout 30 --max-time 180 --retry 2 --output $taskRepositoryPath 'https://dl.google.com/android/repository/repository2-3.xml'
    if ($LASTEXITCODE -ne 0) { throw 'Could not download Android SDK package metadata.' }
    [xml]$taskRepository = Get-Content -LiteralPath $taskRepositoryPath -Raw
    $taskArchive = $taskRepository.SelectSingleNode("//*[local-name()='remotePackage' and @path='cmdline-tools;latest']/*[local-name()='archives']/*[local-name()='archive'][*[local-name()='host-os']='windows']/*[local-name()='complete']")
    if (-not $taskArchive) { throw 'Windows command-line tools were not found in the Google SDK repository.' }
    $taskArchiveName = $taskArchive.SelectSingleNode("*[local-name()='url']").InnerText
    if ($taskArchiveName -notmatch '^commandlinetools-win[-_a-zA-Z0-9.]*\.zip$') { throw 'Unexpected Android tools download URL.' }
    $taskChecksumNode = $taskArchive.SelectSingleNode("*[local-name()='checksum']")
    $taskAlgorithm = $taskChecksumNode.GetAttribute('type')
    if (-not $taskAlgorithm) { $taskAlgorithm = 'sha1' }
    if ($taskAlgorithm -notin @('sha1', 'sha256')) { throw 'Unsupported checksum algorithm in Google metadata.' }
    $taskArchivePath = Join-Path $taskSdkRoot $taskArchiveName
    $taskExistingHash = if (Test-Path -LiteralPath $taskArchivePath) { (Get-FileHash -LiteralPath $taskArchivePath -Algorithm $taskAlgorithm).Hash } else { '' }
    if ($taskExistingHash -ne $taskChecksumNode.InnerText.Trim()) {
        Write-Output 'Downloading Android command-line tools...'
        & curl.exe --fail --silent --show-error --location --connect-timeout 30 --max-time 600 --retry 2 --output $taskArchivePath ('https://dl.google.com/android/repository/' + $taskArchiveName)
        if ($LASTEXITCODE -ne 0) { throw 'Could not download Android command-line tools.' }
    } else {
        Write-Output 'Reusing the verified Android tools download.'
    }
    $taskActualHash = (Get-FileHash -LiteralPath $taskArchivePath -Algorithm $taskAlgorithm).Hash
    if ($taskActualHash -ne $taskChecksumNode.InnerText.Trim()) { throw 'Android tools checksum mismatch.' }
    $taskStage = Join-Path $taskSdkRoot ('.setup-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
    New-Item -ItemType Directory -Path $taskStage | Out-Null
    & tar.exe -xf $taskArchivePath -C $taskStage
    if ($LASTEXITCODE -ne 0) { throw 'Could not extract Android command-line tools.' }
    $taskSource = [IO.Path]::GetFullPath((Join-Path $taskStage 'cmdline-tools'))
    $taskTarget = [IO.Path]::GetFullPath($taskToolRoot)
    $taskAllowedPrefix = [IO.Path]::GetFullPath($taskSdkRoot) + [IO.Path]::DirectorySeparatorChar
    if (-not $taskSource.StartsWith($taskAllowedPrefix, [StringComparison]::OrdinalIgnoreCase) -or
        -not $taskTarget.StartsWith($taskAllowedPrefix, [StringComparison]::OrdinalIgnoreCase)) {
        throw 'Android tools source or destination is outside the local SDK directory.'
    }
    if (Test-Path -LiteralPath $taskTarget) { throw 'A partial command-line tools installation already exists. Inspect it before retrying.' }
    New-Item -ItemType Directory -Path (Split-Path $taskTarget) -Force | Out-Null
    Move-Item -LiteralPath $taskSource -Destination $taskTarget
}

$taskSdkArgs = @(('-Dcom.android.sdklib.toolsdir=' + $taskToolRoot), '-cp', (Join-Path $taskToolRoot 'lib\*'), 'com.android.sdklib.tool.sdkmanager.SdkManagerCli', ('--sdk_root=' + $taskSdkRoot))
Write-Output 'Accepting Android SDK licenses for the local build tools...'
1..100 | ForEach-Object { 'y' } | & $taskJavaPath @taskSdkArgs --licenses
if ($LASTEXITCODE -ne 0) { throw 'Android SDK license setup failed.' }

Write-Output 'Installing SDK 37, build tools, NDK and CMake. The first download can take several minutes...'
& $taskJavaPath @taskSdkArgs 'platform-tools' 'platforms;android-37.0' 'build-tools;37.0.0' 'ndk;27.1.12297006' 'cmake;3.22.1'
if ($LASTEXITCODE -ne 0) { throw 'Android SDK package installation failed.' }
Write-Output ('Android SDK ready: ' + $taskSdkRoot)
