# Apex GP

**Apex GP is a 3D circuit racing game that runs directly in your web browser.** Pick a car, choose a circuit, line up on the grid and race against AI drivers—or compete with other players online.

![Apex GP](og-image.png)

**[Play Apex GP](https://apex.ismailstudio.my/)**

No launcher or desktop installation is required. Open the game link on a desktop, tablet or supported mobile browser and start racing.

## The game

Apex GP brings the feel of Grand Prix and hypercar racing into an accessible browser experience. It combines real-time 3D rendering, a custom driving and vehicle simulation, AI opponents, multiple circuits and several ways to play.

### What you can do

- **Choose your car** — select from 24 cars with shared arcade handling, individual styling and distinct engine sounds. Each local player can fit or remove the Jesko Attack’s roof.
- **Customise your paint** — choose from ten colours or restore Original on 18 cars, including the Lotus Evija, Rimac Nevera R, Aspark Owl, Estrema Fulminea and Lamborghini Terzo Millennio. Each split-screen player can save a different finish for the same car.
- **Race on 12 circuits** — choose Classic, Monte Carlo, Nürburgring 24h, Spa Francorchamps, Silverstone, Suzuka, Interlagos, Circuit of the Americas, Marina Bay, Bahrain, Sepang or Shanghai.
- **Race against AI** — race in a field of 32 including one or two local players. Choose Ignition, Slipstream, Apex, Redline or Overdrive.
- **Play online** — create or join a room and race with other players, with support for up to 8 players in an online room.
- **Play locally** — use split-screen multiplayer on a shared device.
- **Circuit leaderboards** — each driver ranks once per circuit with their fastest valid lap. Other distinct times stay in private lap history. New accounts get a unique Racer number. You can change it in Profile.
- **Drive Around the World** — choose New drive in Single Player to explore 200 km from Sunrise Coast to Crown Peak with civilian traffic, alternate roads and changing weather. Each drive starts at the coast.
- **Configure your race** — type 1–50 laps or use the − and + buttons. For circuits, choose Performance, Adaptive or Cinematic under Settings → Graphics. Advanced Graphics includes motion blur, resolution, shadows and experimental wet reflections.
- **Choose how you control the car** — use a keyboard, gamepad, touch controls or mobile gyroscope steering.
- **Race with sound and race information** — read the centred tachometer, speed, gear and lap times. Under HUD, choose Full circuit or Follow driver. Split screen gives each player a map.

## Controls

Apex GP supports different input methods so you can play on desktop and mobile.

| Input | How it works |
| --- | --- |
| Keyboard | Steer, accelerate and brake using the on-screen key guide in the game |
| Gamepad | Use analogue steering and triggers where supported |
| Touch | Use the on-screen mobile driving controls |
| Gyroscope | Tilt a compatible phone to steer |
| Split-screen | Multiple local players can share a device with supported controls |

Gears change automatically. Use WASD or the arrow keys to drive, Space for the handbrake and hold the brake after stopping to reverse. Split screen needs at least 1024 × 560 CSS pixels.

In the garage, drag the vehicle to rotate it. Pick a car and circuit with the arrow keys or gallery buttons. During a race use Escape for settings, R to recover, C to change camera and M to mute. Online races keep running while settings are open.

In **Split Screen**, each player can drag their own car, select its name to browse models or use **Customise** to change the paint. Select **Controls** on either side to remap that player's keys. Use the shared bar below the cars to choose a circuit, race one-on-one or add AI, set difficulty, choose weather and set the lap count.

In **Online**, create a room or enter a room code. Use the same car picker and **Customise** controls to change your entry before you ready up. Select another driver's thumbnail to inspect their car. Drag the model or focus the preview and press the left or right arrow. Home resets its angle. Inspecting another driver leaves your car and ready status unchanged. The leader sets the circuit, weather and laps.

On **Profile**, sign in and select the pencil to change your public name, icon and icon colour. Press F to toggle fullscreen on Profile and Leaderboard. Typing in a text field keeps keyboard input in that field.

Loading percentages count completed setup tasks, including preparation of the first frame. The game builds the circuit and additional cars when a race needs them.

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
| `index.html` | Loading screens, 120 Hz arcade handling, race loop, Three.js scene, AI, collisions, HUD and input |
| `garage.js`, `garage.css` | 3D showroom, race configuration and settings |
| `singapore.js` | Marina Bay waterfront, landmarks, city blocks and race lighting. |
| `trackside.js`, `venues.js` | Circuit landmarks, country flags, spectator stands, signs and baked floodlighting |
| `circuits.js`, `assets/` | Local circuit coordinates and previews. See [data licence](CIRCUIT-LICENSE.md). Regenerate outlines with `node tools/previews.js` |
| `vehicles.js`, `dynamics.js` | Original car meshes, levels of detail, dimensions and engine telemetry |
| `effects.js` | Pooled tyre smoke, impact debris and exhaust jets |
| `graphics.js`, `circuit-fx.js`, `circuit-render.js` | Rendering budgets, circuit graphics options and camera effects. See [circuit art references](CIRCUIT-REFERENCES.md) |
| `world-*.js` | Around the World road network, traffic, terrain, scenery, weather and solo drive |
| `sound.js` | Original Web Audio synthesis |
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

You can open index.html directly for single player or split screen. The browser needs network access to load Three.js. Use HTTP on localhost or HTTPS for online play and PWA support.

## Tests and diagnostics

Run the regression tests from the repository root:

```bash
node tests/gamepad.test.js
node tests/camera.test.js
node tests/gyro.test.js
node tests/splitscreen.test.js
node tests/maps.test.js
node tests/meta-pwa.test.js
node tests/net.test.js
```

For the browser-based PeerJS loopback check, serve the project locally and open `tests/peer-loopback.html`.

Append `?debug=1` to the game URL to display multiplayer diagnostics, including connection state, packet rates, remote snapshots and FPS. Browser-console messages are also available for network troubleshooting.

See [QA.md](QA.md) for validation, hardware results and outstanding work. The active 24-car registry and builders live in vehicles.js. The older hypercars.js is historical.

## Multiplayer and compatibility notes

Some parts of the game communicate through shared interfaces, so changes need to be coordinated:

- `index.html` exposes `window.APEX_MULTIPLAYER`, which the lobby uses to select cars and maps, start races and deliver remote race events.
- `net.js` exposes `window.APEX_MULTIPLAYER_NET` for peer links, snapshots and race-control messages.
- Fast PeerJS snapshots use a **9-value Float32 packet**: sequence, position (x/y/z), yaw, speed, steering, laps and track index. Keep the encoder, decoder, sender, receiver and tests in sync if this format changes.
- Supabase manages identity, room/player state, leader and map selection, and the shared race clock. PeerJS/WebRTC carries live race data.
- Apply the [electric hypercar migration](supabase/migrations/20261229120000_electric_hypercars.sql) before publishing this roster so signed-in drivers can save paints and records for the four new cars.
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
