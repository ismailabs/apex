# Apex GP

A browser-based 3D arcade racing game built with vanilla HTML, CSS, and JavaScript. Choose from 8 cars and 12 circuits, race 3 laps against 7 AI rivals, or join online rooms of up to 8 players.

**Live game:** https://apex.ismailstudio.my/

## Runtime architecture

| File | Responsibility |
| --- | --- |
| **index.html** | Main runtime and source of truth: UI, Three.js scene/rendering, active car models and registry, physics, AI, collisions, race state, HUD, audio, keyboard/touch/gyro/gamepad input, and main loop. |
| **maps.js** | APEX_MAPS: circuit definitions, track-data generation, environment builders, weather, and map outlines. |
| **net-codec.js** | APEX_NET_CODEC: multiplayer snapshot encoding/validation, interpolation, and race-position ranking. Browser and Node compatible. |
| **net.js** | Supabase auth, room RPCs/state, Realtime subscriptions, shared race clock, and PeerJS send bridge. |
| **lobby-ui.js** | Google sign-in, room/lobby UI, leader flow, peer connection lifecycle, and multiplayer event handling. |
| **supabase/migrations/** | Database schema, RLS policies, multiplayer RPCs, Realtime setup, and shared race-clock changes. Apply in filename order. |
| **sw.js**, **manifest.webmanifest**, **icons/** | PWA install metadata, offline/static-resource caching, and app icons. |
| **tests/** | Node.js regression tests and a browser PeerJS loopback test page. |
| **tools/** | Car-model extraction, geometry/render utilities, and development assets. |

**Load order:** index.html loads Three.js r128, Supabase JS v2, PeerJS 1.5.5, maps.js, and net-codec.js before its main inline game script. It loads net.js and lobby-ui.js as ES modules at the end. There is no frontend framework, bundler, package manifest, or dependency-install step.

## Critical contracts

- Physics runs at a fixed **120 Hz** inside the animation-frame loop. Keep simulation behaviour independent of display refresh rate.
- index.html exposes **window.APEX_MULTIPLAYER**. lobby-ui.js uses it to select cars/maps, start online races, and deliver remote race events. Preserve this bridge or update both sides.
- net.js exposes **window.APEX_MULTIPLAYER_NET** for peer links, snapshots, pause/finish messages, and race-end handling.
- Fast PeerJS snapshots are **9 Float32 values**: [sequence, x, y, z, yaw, speed, steer, laps, trackIndex]. Sequence numbers must increase and every value must be finite. Change the codec, sender, receiver, and tests together.
- Supabase owns identity, room/player state, leader/map selection, and the shared race clock. PeerJS/WebRTC carries live player data through an unreliable raw **fast** channel and a reliable JSON **ctrl** channel.
- Track IDs, car IDs, RPC names, database columns, and browser globals are integration contracts. Check every consumer before changing them.
- The active car builders and 8-car registry are embedded in index.html. **hypercars.js is an older standalone 3-car extract and is not loaded by the current runtime.**

## Run locally

~~~bash
git clone https://github.com/ismailabs/apex.git
cd apex
python -m http.server 8000
~~~

Open http://localhost:8000. Use HTTP rather than opening index.html directly: ES modules and service workers require an HTTP(S) origin. Internet access is needed for CDN libraries and fonts. Production must use HTTPS.

## Tests and diagnostics

Run from the repository root:

~~~bash
node tests/gamepad.test.js
node tests/gyro.test.js
node tests/maps.test.js
node tests/meta-pwa.test.js
node tests/net.test.js
~~~

Open tests/peer-loopback.html through the local server for the browser-based PeerJS loopback check. Add/update focused tests when changing simulation math, maps, controls, networking, or PWA behaviour.

Append **?debug=1** to the game URL to show multiplayer diagnostics: Realtime status, peer/ICE state, packet rates, remote snapshots, and FPS. Check the browser console for [net], [peer], [conn], and [snap] logs.

**Known stale assets — verify before relying on them:**
- tests/maps.test.js still asserts the original 8 map IDs; the current runtime has 12 circuits.
- tools/extract.js searches for the old 3-car registry return marker; the current index.html registry has changed. Fix the extractor before using tools/check.sh.

## Working rules for AI agents

1. Read the relevant implementation and its callers before editing; this README is a map, not a substitute for source inspection.
2. Make the smallest coherent change. Preserve IDs, packet fields, global APIs, Supabase RPC/schema contracts, and mobile input behaviour unless the task explicitly changes them.
3. For backend changes, add an ordered migration and check its policies and RPC callers. Never commit service-role keys or other secrets.
4. Verify with relevant tests and a browser run. Report stale tests or checks that could not be run; do not claim unverified behaviour works.
5. Update this README when architecture, commands, dependencies, or integration contracts change.
