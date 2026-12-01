# Apex GP

**A browser-based 3D arcade racing game.** Choose a car, pick a circuit, and race three laps against seven AI rivals — or sign in and compete with friends online.

[**Play Apex GP**](https://apex.ismailstudio.my/)

![Apex GP](og-image.png)

## Features

- **3D racing:** Real-time 3D graphics powered by Three.js, with custom vehicle models, track environments, racing HUD, lap timing, and race results.
- **Eight selectable cars:** McLaren MP4/4, LaFerrari, Bugatti Chiron, Koenigsegg Jesko, Porsche 911 GT3 RS, Lamborghini Aventador SVJ, Aston Martin Valkyrie, and McLaren 720S.
- **Twelve circuits:** Classic, City, Desert, Glacier, Volcano, Forest, Jungle, Coastal, Sepang, Monaco, Spa-Francorchamps, and Silverstone. The real-world circuit layouts are simplified game versions.
- **Single-player races:** Three-lap races against seven AI opponents.
- **Online multiplayer:** Create a room or join with a four-digit code. Rooms support up to eight players.
- **Multiple control options:** Keyboard, mobile touch controls, phone gyroscope steering, and compatible gamepads.
- **Race settings:** Chase and alternate camera views, sound controls, fullscreen mode, car reset, and race restart.
- **Mobile-friendly PWA:** Installable on supported devices, with a service worker for caching the app shell and static resources.
- **Track environments and conditions:** Circuits have distinct scenery, lighting, and weather effects.

## Play

Visit **[apex.ismailstudio.my](https://apex.ismailstudio.my/)** in a modern browser. No account is needed for a single-player race.

For online multiplayer, use the **Online** option and sign in with Google. Create a room and share its four-digit code, or enter a friend's code to join.

## Controls

### Keyboard

| Action | Control |
| --- | --- |
| Accelerate | W or Up Arrow |
| Brake / reverse | S or Down Arrow |
| Steer left | A or Left Arrow |
| Steer right | D or Right Arrow |
| Handbrake | Space |
| Reset car | R |
| Change camera | C |
| Toggle sound | M |
| Open settings | Escape |
| Toggle fullscreen | F |

### Mobile

Use the on-screen steering, throttle, brake, and handbrake controls. On supported phones, enable **Gyro Control** in the menu or settings to steer by tilting your device. Landscape orientation is recommended for racing.

### Gamepad

Compatible gamepads are supported. Connect a controller and open the in-game **Settings → Gamepad / Console** section for the detected controller and button mapping.

## Run locally

Apex GP is a static web application. It uses native browser JavaScript modules and CDN-hosted libraries; there is no bundler or package-install step for the game itself.

1. Clone the repository:

   ~~~bash
   git clone https://github.com/ismailabs/apex.git
   cd apex
   ~~~

2. Start a local HTTP server:

   ~~~bash
   python -m http.server 8000
   ~~~

3. Open **http://localhost:8000** in your browser.

Use a local web server rather than opening index.html directly. The game loads JavaScript modules and registers a service worker, which require an HTTP or HTTPS origin. An internet connection is needed to load the libraries and fonts from their CDNs.

## Technology

- **HTML, CSS, and JavaScript:** Application interface, game logic, rendering coordination, and input handling.
- **Three.js r128:** 3D rendering and procedural vehicle and circuit environments.
- **Supabase JavaScript v2:** Google authentication, multiplayer rooms, room state, and synchronized race timing.
- **Supabase Realtime:** Live room and player updates.
- **PeerJS 1.5.5 / WebRTC:** Peer-to-peer multiplayer data connections.
- **Progressive Web App APIs:** Web app manifest, fullscreen/standalone support, and service-worker caching.

The project is intentionally lightweight: it does not currently use a frontend framework, bundler, or package manager.

## Online multiplayer configuration

The deployed game is already configured to use its Supabase backend. To run a separate copy with your own backend:

1. Create a Supabase project.
2. Apply the SQL migrations in **supabase/migrations/** in filename order. They create the room/player tables, access policies, multiplayer functions, and shared race clock.
3. Enable Google as an authentication provider in Supabase and configure the OAuth credentials and allowed redirect URLs for your local and production origins.
4. Update the Supabase project URL and publishable key in **net.js** to match your project.
5. Serve the game over HTTPS in production. HTTPS is required for service workers and browser motion-sensor access, and is recommended for authentication.

Online multiplayer needs a working Supabase configuration and an internet connection. The game uses Supabase for accounts and room coordination, and PeerJS/WebRTC connections for live player data.

## Project structure

| Path | Purpose |
| --- | --- |
| **index.html** | Main application: interface, game loop, racing logic, HUD, input handling, and settings. |
| **maps.js** | Circuit definitions, track geometry data, environments, and weather configuration. |
| **hypercars.js** | Procedural 3D vehicle models and car definitions. |
| **net.js** | Supabase authentication, room operations, realtime subscriptions, and race timing. |
| **lobby-ui.js** | Online sign-in, lobby, room, and peer-connection interface. |
| **net-codec.js** | Compact multiplayer snapshots, interpolation, and race-position calculations. |
| **supabase/migrations/** | Database schema, policies, and multiplayer SQL functions. |
| **tests/** | Node.js tests for input math, gyroscope controls, track data, and networking logic. |
| **icons/** | PWA icons. |
| **manifest.webmanifest** | Progressive Web App metadata. |
| **sw.js** | Service worker and resource caching. |
| **tools/** | Development utilities for extracting and rendering car-model previews. |

## Tests

Run the repository's Node.js tests from the project root:

~~~bash
node tests/gamepad.test.js
node tests/gyro.test.js
node tests/maps.test.js
node tests/net.test.js
~~~

The optional car-model preview script is:

~~~bash
tools/check.sh [laferrari|chiron|jesko|all]
~~~

It requires Node.js, Python 3, NumPy, and Pillow. Generated preview images are written to **tools/out/**.

## Deployment

Apex GP can be served by a static hosting provider. Use HTTPS for production so that the service worker, install experience, fullscreen features, and motion controls work where supported. The repository includes a **vercel.json** file with cache headers for the service worker and image/icon assets.

---

Apex GP is developed in the [ismailabs/apex repository](https://github.com/ismailabs/apex).
