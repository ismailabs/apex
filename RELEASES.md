# Apex GP downloads and updates

## Private preview

Run `node tools/download-preview.cjs` after building all four test files. Open the printed loopback address. The preview streams private builds from the local dist folders. Stop it with Ctrl+C. Only the preview process generates the test manifest in memory. It does not write version.json or contact a release host. Run `node tools/download-qa.cjs` for the browser checks.

The normal site serves version.json with approval off. Downloads remain disabled and the four public download routes return 503 until an approved release exists. The WebView and Electron packages exclude the browser invitation and Downloads page. Existing browser users retain local settings and the offline cache. The old web manifest is left available for installed web clients.

## Prepare a public candidate

1. Choose stable publisher application IDs and signing identities. The existing playtest IDs and keys are private to testing. Keep platform keys outside the repository. Changing from private to public IDs can create a separate settings profile.
2. Set matching numeric versions in release.js, the desktop packages and Android manifest. Increase the Android version code, bump the service worker cache and version the changed browser assets. Build all four artifacts from the reviewed source.
3. Sign the Windows NSIS installer and executable with the publisher's Authenticode identity and timestamp. Sign both Mac applications with Developer ID Application and notarize and staple before creating the ZIP archives. Keep executable bits and framework symlinks intact. For each signed desktop build, include a JSON-formatted app-update.yml in Resources with publisherName set to the certificate subject name and updaterCacheDirName set to a stable platform cache directory name. The packaged updater reads this file and refuses installation if missing. Windows uses the certificate name for verification. The native Mac updater requires a compatible code signature. The private build scripts omit this configuration.
4. Sign Android with the protected release key. Keep the application ID, provider authority and certificate consistent for future updates. Android checks APK size, SHA-512, ID, version and signing certificate before granting read access to the installer. The player must authorize installation from this source and confirm with Android.
5. Verify clean installation, offline Solo, settings, sign-in, real multiplayer and an upgrade from the previous signed version on each supported OS. Test failed downloads and wrong signatures. The Mac distribution currently uses ZIP archives containing the complete application.
6. Run `node tools/release-candidate.cjs <signed-folder> <source-commit-sha>`. It reads the four signed files and prints unapproved candidate metadata. It does not verify publisher identity or publish anything. The artifact names are defined in release.js.

## Activate only after approval

The release host must allow anonymous HTTPS downloads from the exact version tag under ismailabs/apex. After publisher approval and publication of the tested binaries, verify each uploaded file against the candidate metadata. Only then promote the reviewed metadata with approved set to true in version.json. Keep the last approved manifest unchanged during development, failed builds and partial releases. Deploy the browser bundle and manifest together. A source commit cannot independently activate an update.

Vercel maps /download/windows, /download/android, /download/macos-arm64 and /download/macos-x64 to the same handler. It redirects only to the fixed filenames on the approved tag. Recheck all public responses without GitHub credentials before announcing availability.

The mandatory flag requires the latest version. A lower minimumSupportedVersion and mandatory set to false allow optional updates for supported versions. Checks run on entry to the garage and resume. A failed check leaves local play available. Update now starts installation only from the garage. The desktop updater uses the approved asset and SHA-512 directly, without a separate latest feed or install-on-exit. Browser reload is limited to once per newer approved version per session. To withdraw a release, disable approval and deploy the corrected manifest. Existing installations never downgrade automatically.
