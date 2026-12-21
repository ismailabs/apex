# ApexGP for macOS • private test 0.4.0

Choose the arm64 ZIP for Apple Silicon or the x64 ZIP for Intel. The Electron
runtime declares macOS 13 or later. Transfer the ZIP intact to a Mac, extract
it there with Archive Utility and drag ApexGP.app into Applications. Extracting
on Windows first can lose framework links and executable permissions.

These Mac test builds use local ad-hoc signatures. They do not carry a
Developer ID or notarization ticket. Gatekeeper may prevent launch. Before
public release, verify on macOS, sign with the publisher's Developer ID,
notarize and staple the distribution. Do not disable Gatekeeper.

The app uses the same bundled game and browser-based PKCE login as Windows.
The Mac menu includes standard application, editing and window commands.
Settings are local to the app. Closing the game discards its login session.

## Packaging from Windows x64

From the root with Node 26 and Python 3.14:

    npm ci --prefix windows
    ./tools/playtest-deps.ps1 -Platform macos
    python macos/build.py

The script checks the official Electron archives against the pinned checksums,
builds one app.asar, brands each app and its helpers, signs with rcodesign,
checks nested code references and packaged resources, and writes ZIPs with
POSIX metadata. To regression-test the same JavaScript archive on Windows:

    $env:APEX_QA_ASAR = (Get-ChildItem macos/build -Directory | Sort-Object LastWriteTime -Descending | Select-Object -First 1).FullName + '\app.asar'
    node windows/qa.cjs windows/node_modules/electron/dist/electron.exe
    node windows/online-qa.cjs windows/node_modules/electron/dist/electron.exe
    Remove-Item Env:APEX_QA_ASAR

Run native checks on each target Mac. In addition to launching the game,
verify with Apple's codesign tool and test the browser return and an actual
race. See [QA](../QA.md) for what has been verified so far.
