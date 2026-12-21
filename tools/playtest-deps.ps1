# Portable test-build dependencies. No PATH or machine-wide SDK changes.
param([ValidateSet('android','macos','both')][string]$Platform = 'both')
$ErrorActionPreference = 'Stop'
$cache = if ($env:APEX_TOOLS) { $env:APEX_TOOLS } else { Join-Path $env:LOCALAPPDATA 'ApexGP-Playtest-Tools' }
New-Item -ItemType Directory -Path $cache -Force | Out-Null

function Get-ApexPackage([string]$Name, [string]$Url, [string]$Sha256) {
    $path = Join-Path $cache $Name
    if (!(Test-Path -LiteralPath $path)) {
        curl.exe --silent --show-error --fail --location --retry 3 --output "$path.part" $Url
        if ($LASTEXITCODE -or (Get-FileHash -LiteralPath "$path.part").Hash -ne $Sha256) {
            throw "Download or checksum failed for $Name"
        }
        Move-Item -LiteralPath "$path.part" -Destination $path
    }
    if ((Get-FileHash -LiteralPath $path).Hash -ne $Sha256) { throw "Unexpected checksum for $Name" }
}
if ($Platform -ne 'macos') {
    Get-ApexPackage 'jdk.zip' 'https://github.com/adoptium/temurin21-binaries/releases/download/jdk-21.0.13.1%2B2/OpenJDK21U-jdk_x64_windows_hotspot_21.0.13.1_2.zip' 'bbebea1469996b276683c9299c227b294f85c847039c82633218186a4ad4fbf2'
    if (!(Test-Path -LiteralPath "$cache\jdk-21.0.13.1+2\bin\java.exe")) {
        tar.exe -xf "$cache\jdk.zip" -C $cache
        if ($LASTEXITCODE) { throw 'JDK extraction failed' }
    }
    $maven = 'https://dl.google.com/dl/android/maven2/com/android/tools'
    Get-ApexPackage 'aapt2.jar' "$maven/build/aapt2/9.5.3-16666295/aapt2-9.5.3-16666295-windows.jar" '0cca28660dd8f8ac75c28023c14e929392e6d094ddac1564945d6ceca8fc6df8'
    Get-ApexPackage 'apksig.jar' "$maven/build/apksig/9.5.3/apksig-9.5.3.jar" '7ae2e5980c77d853e3513074ee7c822bbdcdcde1668889d17faa7fe8bc8aa821'
    Get-ApexPackage 'r8.jar' "$maven/r8/9.6.3/r8-9.6.3.jar" '1b6a1ae2e088c7821256c71e1e5df7b0d0b1e4ed397bede779bfe116754895ac'
    Get-ApexPackage 'android-35.txt' 'https://android.googlesource.com/platform/prebuilts/sdk/+/refs/heads/main/35/public/android.jar?format=TEXT' '2983733ea44ec808d25ce4cfd64eb48ff32b0cf540921839c2043a0ee8e0b71f'
    [IO.File]::WriteAllBytes("$cache\android.jar", [Convert]::FromBase64String([IO.File]::ReadAllText("$cache\android-35.txt")))
}
if ($Platform -ne 'android') {
    Get-ApexPackage 'apple-codesign.zip' 'https://github.com/indygreg/apple-platform-rs/releases/download/apple-codesign/0.29.0/apple-codesign-0.29.0-x86_64-pc-windows-msvc.zip' '54bb500e2da7a8de02fcae0f331d1cac6e6d7173b4281042ff9c528ba3159aaa'
    tar.exe -xf "$cache\apple-codesign.zip" -C $cache
    if ($LASTEXITCODE) { throw 'rcodesign extraction failed' }
    $release = 'https://github.com/electron/electron/releases/download/v45.8.2'
    Get-ApexPackage 'mac-arm64.zip' "$release/electron-v45.8.2-darwin-arm64.zip" '4b70082b29acbb746d1a0d4f20290ca7f988f2c07a29a2082b2b3b88bac79b1e'
    Get-ApexPackage 'mac-x64.zip' "$release/electron-v45.8.2-darwin-x64.zip" '5f24b6b10fdc4c40ca1ff4927cc4f7f29a3743f63230a4970d10c282f5b8ab2f'
}
"Verified playtest dependencies in $cache"
