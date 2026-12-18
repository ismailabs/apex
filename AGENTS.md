# Apex GP project guide

## Runtime
Serve the root over HTTP (python -m http.server 8000). Also check direct file launch for local modes with node tools/file-qa.js. Static HTML and classic scripts run with Three.js r128. Keep the build-free browser entry point and CommonJS exports for numerical tests. Use SI units, positive Y up, XZ road coordinates and radians. Keep simulation at 120 Hz independent of rendering and network cadence.

- index.html owns the loading screens, original 120 Hz driving physics, race states, player input, cameras, HUD and the APEX_MULTIPLAYER bridge.
- circuits.js owns the GP centre lines and surface profiles. maps.js owns Classic, environments, AI paths and map outlines. singapore.js builds the Marina Bay night environment. Use metres from the timing line for landmarks.
- vehicles.js owns the active car builders. dynamics.js owns vehicle dimensions and engine telemetry. hypercars.js and tools/hc_extracted.js are historical, never runtime sources.
- graphics.js owns device scaling and rendering budgets. garage.js and garage.css own the showroom and menu controls. sound.js owns Web Audio.
- lobby-ui.js, net.js and net-codec.js coordinate rooms, WebRTC and adaptive snapshots. Preserve car and track IDs and nine Float32 fields. Bump simulation compatibility when layout or physics changes. Do not apply database changes as part of local tests.
- Update sw.js when changing runtime files. Keep generated test results out of tracked tools/out and Supabase metadata.

## Workflow
Read callers and current git status first. Preserve user changes. Keep checklists and measured results in QA.md. Include sources and redistribution notices for assets. Use reference photos for study only unless licensed. No purchases or releases without explicit direction.

Run node --test tests/*.test.js (or each test individually). Browser E2E requires Chromium and external library and PeerJS signalling access. Use the local coordinator for multiplayer checks. Validate controls, navigation, camera, track swaps, reconnect, race results and rematch. Check 640x360 through ultrawide, split minimum 1024x560. Check for clipped controls as well as scrolling.

WASD / arrows drive. Space handbrake, R reset, C camera, B rear view, M sound, Escape settings. Gears change automatically. Controller triggers drive. Retain touch and gyro.

Measure full frames including mirrors, shadows and split views. Target 16.7 ms at 60 Hz, fall back to 33.3 ms on slower hardware. Report actual frame percentiles and GPU identity. Do not infer physical device performance from software rendering. Reuse geometry and materials. Dispose owned GPU and audio resources on replacement.
