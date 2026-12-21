# ApexGP Windows playtest 0.4.0

From this folder on x64 Windows, run the following with Node 26 and npm 12.

    npm ci
    $env:CSC_IDENTITY_AUTO_DISCOVERY = 'false'
    $env:ELECTRON_BUILDER_COMPRESSION_LEVEL = '3'
    npm run build
    npm run qa
    node connectivity.cjs
    npm run qa:online

The build needs internet access for dependencies and packaging tools. The output
is dist\ApexGP-Setup-0.4.0.exe, an unsigned per-user NSIS installer with automatic
launch. It contains Electron, the game, local fonts and circuits, and pinned
copies of the three browser libraries. The desktop build does not register a
service worker or load the website. See game\NOTICES.txt and
game\CIRCUIT-LICENSE.md after staging. Electron includes its own license files.

Choose Single Player, set Rivals to Solo, then start the race. Settings stay in
the current Windows user's ApexGP profile, separate from browser preferences.
To remove the app use Windows Settings > Apps > Installed apps > ApexGP.

## Online

Open Online and choose Sign in with Google. Complete the Google prompt in your
default browser. When the browser asks you to return, switch to ApexGP. Create
a room or join a friend's four-digit code. Both players must be ready. The host
starts the race. Keep the app open while signing in. Back cancels a pending
browser handoff. After three minutes, start a new attempt.

The desktop build uses the same Supabase project, publishable key, lobby,
Realtime, TURN and PeerJS code as the website. The renderer uses the bundled
Supabase SDK in PKCE mode with in-memory storage. Sign out revokes the current
session only. Quitting discards the local session without signing out other
devices. You will need to sign in again on the next launch.

The main process opens a fixed Google authorization route on the project.
It accepts a single code via an ephemeral loopback listener and a random
callback path. The existing Supabase redirect rule http://localhost:*/**
covers this path. No external web content loads in the game. Keep the
callback hostname, both loopback bindings and redirect rules in sync. Never
put Google secrets, service keys or session tokens into the package.

## Verification

QA runs the packaged executable twice using one temporary profile. To test the
installed binary after closing the app, use the following command.

    node qa.cjs "$env:LOCALAPPDATA\Programs\apexgp-windows-test\ApexGP.exe"

The offline script prints the profile path for screenshots. It emulates
an offline connection and fails if the game requests remote content.
The connectivity probe reads public Auth settings, connects to Realtime
and checks the Google redirect without following it. The online script
drives two packaged processes with simulated users, test token responses
and the repository's in-memory coordinator. It requires PeerJS signaling
and real WebRTC. Both scripts replace the browser launch in QA only.
The automated checks do not cover real Google consent, authenticated room
access or connectivity across separate networks. See ../QA.md for manual checks.

Run `node update-qa.cjs` to exercise the packaged update panel with a simulated
HTTPS response. This private build has no publisher configuration. See
[release preparation](../RELEASES.md) for the download and update checks.
