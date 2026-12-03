# Apex GP

**Apex GP is a 3D open-wheel racing game that runs directly in your web browser.** Pick a car, choose a circuit, line up on the grid and race against AI drivers—or compete with other players online. It is built as a lightweight web game using Three.js and plain HTML, CSS and JavaScript.

**[Play Apex GP](https://apex.ismailstudio.my/)** · **[View the source code](https://github.com/ismailabs/apex)**

No launcher or desktop installation is required. Open the game link on a desktop, tablet or supported mobile browser and start racing.

## The game

Apex GP brings the feel of open-wheel circuit racing into an accessible browser experience. It combines real-time 3D rendering, a custom driving and vehicle simulation, AI opponents, multiple circuits and several ways to play.

### What you can do

- **Choose your car** — select from 8 playable cars, each with its own visual design.
- **Race on 12 circuits** — compete on a mix of original environments and circuits inspired by real racing venues, including Sepang, Monaco, Spa and Silverstone.
- **Race against AI** — take on computer-controlled opponents with multiple difficulty settings.
- **Play online** — create or join a room and race with other players, with support for up to 8 players in an online room.
- **Play locally** — use split-screen multiplayer on a shared device.
- **Adapt to the conditions** — experience changing weather and track conditions.
- **Choose how you control the car** — use a keyboard, gamepad, touch controls or mobile gyroscope steering.
- **Race with sound and race information** — follow the on-screen racing HUD, minimap and audio feedback while driving.

## Controls

Apex GP supports different input methods so you can play on desktop and mobile.

| Input | How it works |
| --- | --- |
| Keyboard | Steer, accelerate and brake using the on-screen key guide in the game |
| Gamepad | Use analogue steering and triggers where supported |
| Touch | Use the on-screen mobile driving controls |
| Gyroscope | Tilt a compatible phone to steer |
| Split-screen | Multiple local players can share a device with supported controls |

The exact key bindings and available control settings are shown in the game.

## Technology

Apex GP is built with web technologies:

- **Three.js** for real-time 3D graphics and rendering.
- **HTML, CSS and vanilla JavaScript** for the game interface and application logic.
- **Custom JavaScript systems** for vehicle handling, race simulation, AI drivers, circuits, collisions, audio and input.
- **Supabase** for online identity, rooms, player state and realtime coordination.
- **PeerJS / WebRTC** for live peer-to-peer multiplayer data.
- **Progressive Web App (PWA)** features for install metadata and caching of supported static resources.

There is no React, Vue or other frontend framework, and no frontend build step is required to run the current game from source.

## Project structure

The game is intentionally kept straightforward to run and explore. The main game runtime lives in `index.html`, with supporting systems split into separate files.

| File or folder | What it does |
| --- | --- |
| `index.html` | Main game: interface, Three.js scene, car models, physics, AI, collisions, race state, HUD, audio, controls and game loop |
| `maps.js` | Circuit definitions, track-data generation, environments, weather and map outlines |
| `net.js` | Supabase integration, online room state, shared race clock and peer networking bridge |
| `net-codec.js` | Multiplayer snapshot encoding, validation, interpolation and race-position ranking |
| `lobby-ui.js` | Sign-in, online lobby, room flow and peer-connection lifecycle |
| `supabase/migrations/` | Database schema, security policies and multiplayer database functions |
| `sw.js`, `manifest.webmanifest`, `icons/` | PWA metadata, service worker, caching and app icons |
| `tests/` | Node.js regression tests and browser-based multiplayer test page |
| `tools/` | Development utilities and geometry / car-model tooling |

## Run it locally

You can run the project with a simple local HTTP server.

```bash
git clone https://github.com/ismailabs/apex.git
cd apex
python -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000).

Use an HTTP server rather than opening `index.html` directly. ES modules and service workers require an HTTP(S) origin. The game loads some libraries and fonts from CDNs, so an internet connection is needed for those resources. Production deployments should use HTTPS.

## Tests and diagnostics

Run the regression tests from the repository root:

```bash
node tests/gamepad.test.js
node tests/gyro.test.js
node tests/maps.test.js
node tests/meta-pwa.test.js
node tests/net.test.js
```

For the browser-based PeerJS loopback check, serve the project locally and open `tests/peer-loopback.html`.

Append `?debug=1` to the game URL to display multiplayer diagnostics, including connection state, packet rates, remote snapshots and FPS. Browser-console messages are also available for network troubleshooting.

**Known maintenance note:** `tests/maps.test.js` still contains assertions for the original 8 circuit IDs, while the current game defines 12 circuits. Update that test before treating its result as a reliable check of the current circuit list. The older `hypercars.js` file is not used by the current runtime; the active 8-car registry and builders are in `index.html`.

## Multiplayer and compatibility notes

Some parts of the game communicate through shared interfaces, so changes need to be coordinated:

- `index.html` exposes `window.APEX_MULTIPLAYER`, which the lobby uses to select cars and maps, start races and deliver remote race events.
- `net.js` exposes `window.APEX_MULTIPLAYER_NET` for peer links, snapshots and race-control messages.
- Fast PeerJS snapshots use a **9-value Float32 packet**: sequence, position (x/y/z), yaw, speed, steering, laps and track index. Keep the encoder, decoder, sender, receiver and tests in sync if this format changes.
- Supabase manages identity, room/player state, leader and map selection, and the shared race clock. PeerJS/WebRTC carries live race data.
- Circuit IDs, car IDs, database RPC names, columns and browser globals are integration contracts. Check all their callers before changing them.

## Contributing

Apex GP is an actively developed project. When making changes:

1. Read the relevant implementation and its callers before editing.
2. Keep changes focused and preserve existing interfaces unless the change intentionally updates them.
3. For database changes, add an ordered migration and review its security policies and RPC callers.
4. Run the relevant tests and verify the game in a browser. Be clear about anything that could not be tested.
5. Update this README when game features, architecture, setup steps or integration contracts change.

---

Apex GP is an independent project.