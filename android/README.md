# ApexGP for Android • private test 0.4.0

Copy `dist/ApexGP-Android-0.4.0.apk` to the phone and open the APK in Files. Android
8.0 or later, a current Android System WebView with WebGL and local app
installation support are needed. The test package ID is
my.ismailstudio.apexgp.playtest. Its local test certificate is separate from
the future release identity.

The full game is packaged as assets. A native Activity requests sensor
landscape and immersive mode. Android can override the orientation request
in multi-window mode and on some large screens. The game retains its
rotate prompt. Settings are local to the application. Uninstalling clears
them. Android asks for permission to install from this source only when you request an APK update.

For Online choose Sign in with Google, finish in the external browser, then
switch back to ApexGP. A random single-use localhost path receives the
Supabase authorization code. Update checks and downloads use separate messages alongside PKCE login on the origin-targeted WebMessagePort. The session
is held in memory. If the OS stops the game during sign-in, retry from
Online. See [QA](../QA.md) for checks and limitations.

## Rebuild on Windows x64

From the repository root with Node 26 and Python 3.14:

    npm ci --prefix windows
    ./tools/playtest-deps.ps1 -Platform android
    python android/build.py
    node android/qa.cjs

Set APEX_BROWSER to your Chromium executable for QA. The portable dependency
script uses pinned Temurin, Google Maven and AOSP artifacts. The key and
password are generated in %LOCALAPPDATA%\ApexGP-Playtest-Tools outside the
repo. Keep them private. They are for local testing only and are needed to
update this test package in place. Use a separate protected signing identity
for release. The build verifies the APK with apksig and compares its contents
with the staged assets. The Java test exercises the actual loopback listener
on the host JVM:

    $bin = "$env:LOCALAPPDATA\ApexGP-Playtest-Tools\jdk-21.0.13.1+2\bin"
    & "$bin\javac.exe" -d android/build/test android/src/Login.java android/LoginTest.java
    & "$bin\java.exe" -ea -cp android/build/test my.ismailstudio.apexgp.playtest.LoginTest
