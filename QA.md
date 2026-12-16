## Apex GP upgrade · December 2026

- [x] Ran both requested skills commands, reviewed their output and used isolated Edge sessions. QA dependencies and screenshots live in the temporary directory.
- [x] Baseline at fea6fd0. Direct-file drive and restart passed. Node passed 11/12. Multiplayer received 600/600 loopback packets and opened both peers before timing out on host start readiness.
- [x] Captured 1366×768 and 640×360 garage screenshots over localhost. Intel UHD 0x8A56 via ANGLE D3D11, 1366×768 Sepang Low cockpit, 5.2 seconds after lights out, mirrors and shadows off. Single player 49.5 FPS with frame p50/p95/p99 of 16.6/17.0/33.5 ms, split 45.4 FPS at 16.7/33.7/50.6 ms.

# Apex GP local implementation and verification

### Circuits and single player

- [x] Generated lap lengths from the XZ centre lines. Classic 2.047 km, Sepang 5.542 km, Monte Carlo 3.335 km, Spa 7.004 km and Silverstone 5.891 km.
- [x] Monaco now measures 13–15.98 m at 768/834 samples. The Fairmont approaches taper to 10.2 m at the narrowest point, with at least 1 m to each rail. The suggested line stays at least 2.8 m inside the asphalt. Checked clearance between the two legs, all five AI difficulties and views near the hairpin, tunnel and harbour chicane.
- [x] Playwright drove, braked, reset and restarted a one-car race. A simulated driver supplied steering and pedal inputs through the 120 Hz loop for a full Monaco lap. Total 74.875 s, timed lap 73.883 s. Only total and best time appeared on the Solo results screen. Restoring AI returned the grid to 16 cars.
- [x] Repeated the circuit swap sequence. Monaco returned to 179 geometries and 36 textures, Spa to 162 and 24, Sepang to 172 and 27, Silverstone to 171 and 24.

### Settings, audio and layout

- [x] Saved mute state survived settings changes. Old mix sliders are removed. Rendered all eight engines offline. Stereo separation test detected both driver signals 800 m apart at the lowest preset.
- [x] Checked Epic and Ultra at device pixel ratio 2. Resolution caps were 1.6 and 2, shadow maps 2048 and 4096, far planes 1750 and 2600 m.
- [x] All eight showroom cars rotated. A captured drag held the same angle while pressed and 1.5 s after release. Rotation resumed by 2.55 s. Reduced motion disables automatic rotation.
- [x] Touch-emulated Edge passed three fullscreen cycles in Graphics, browser exit, denied-request recovery, mid-race exit, camera tap and windowed restart. Physical Android, iOS, gyro, controllers and installed app launch were unavailable.
- [x] Checked 640×360, 844×390, 1024×560, 1366×768, 1920×1080 and 2560×1080 menus and eight-player lobby. Controls help and long results scroll inside their panels. Checked both split camera controls, acceleration and HUD clearance at 1024×560.
- [x] The inputs and HUD use local Barlow Condensed and Lucide artwork. See [asset sources and notices](assets/NOTICES.txt).

### Performance

Edge on Intel UHD 0x8A56 via ANGLE D3D11, 1366×768 Sepang, 16-car grid, cockpit, Medium with shadows and centre mirrors active. Sampled full render intervals for 5.2 s after a 1 s warmup following lights out.

| Mode | Frames | FPS | p50 ms | p95 ms | p99 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Single player | 279 | 53.4 | 16.7 | 33.3 | 49.9 |
| Split-screen | 143 | 27.4 | 33.3 | 50.3 | 99.8 |

Medium missed the 16.7 ms target at p95 in both modes. Split-screen also exceeded 33.3 ms. Auto retains adaptive scaling and its 30 Hz fallback. These readings describe this desktop GPU only.

### Release checks

- [x] Direct-file QA passed launch, keyboard driving, steering, restart and settings migration. HTTP QA passed garage, lobby, touch, audio, circuit swaps and the split-screen countdown clearance check.
- [x] The localhost service worker controlled the refreshed page. The five versioned scripts and the stylesheet plus the 800 weight font returned 200 from apex-v8. With the browser offline, garage CSS, JavaScript and the local font returned 200. Three.js was absent from the inspected cache, so complete offline startup is unverified.
- [x] The software-rendered multiplayer fixture timed out during readiness, also observed on the unmodified checkout. The isolated hardware run with APEX_GPU=1 passed all four stages with original timeouts. It delivered 591/591 loopback packets and verified real PeerJS, readiness, reconnect, results and rematch against the local coordinator. A combined run later timed out launching the solo browser after passing the online stages.
- [x] Final serial run with APEX_GPU=1 and the separate Playwright browser closed passed all 12 test files, including the complete multiplayer and local regression sequence. Command was `node --test --test-concurrency=1 tests/*.test.js`.
- [x] The staged file list excludes Supabase metadata and the twelve pre-existing preview deletions. No database operations were applied.


## 2026-12-16 branding, fullscreen and HUD

- [x] Direct file launch with local Three.js r128 passed. Both images decoded from the favicon URL. Checked the animated opening, settings migration, Classic steering and restart.
- [x] Edge Chromium menu and lobby checks passed at 640×360, 844×390, 1024×560, 1366×768, 1920×1080 and 2560×1080. Checked control bounds, hit targets and lobby scrolling. Repeated circuit swaps passed the resource checks.
- [x] `node tools/browser-qa.js --mobile` passed with touch emulation at 844×390. The first settings tap entered fullscreen. After exit the menu stayed windowed until Start Race. Restart restored fullscreen after a second exit. Live performance text had a transparent background, no image and a text shadow.
- [x] Served the root on localhost port 8000 and simulated a rejected fullscreen request. The game remained playable, retried at race start and allowed a touch camera change without another request.
- [x] `node --test tests/*.test.js` passed 12/12, including the local coordinator, real WebRTC, reconnect, results and rematch. A subsequent run timed out after 5 seconds waiting for guest lap selection. An isolated rerun passed all stages with unchanged timeouts and 588/588 loopback packets delivered.
- [x] Intel UHD Graphics 0x8A56 via ANGLE D3D11, 1366×768, Sepang Low, full rendered frames with default mirrors and shadows. Solo measured 51.8 FPS with p95 33.3 ms. Split measured 30.0 FPS with p95 33.6 ms. Both exceeded the 16.7 ms target and split slightly exceeded 33.3 ms.
- [ ] Physical Android and iOS, installed app launch, orientation lock and physical gyro remain unverified. Desktop multiplayer checks do not establish mobile fullscreen behaviour across devices.

## Previous local verification

This report covers the static checkout. No deployment, data migration or production account was used. Existing local edits to Supabase CLI metadata and the twelve deleted renders in tools/out were left alone.

## Foundation

- [x] Document architecture, asset ownership, controls, networking and budgets in AGENTS.md. Correct the README.
- [x] Separate the car, handling, Web Audio, graphics and garage code without adding a runtime build step.
- [x] Keep circuit and car IDs, browser globals and the nine-float wire format. Include scripts, CSS and circuit previews in the service worker.
- [x] Provide browser screenshots, frame measurements, geometry checks and deterministic simulation tests.

## Phase 1 · Grand Prix routes

- [x] Convert coordinates into metres, preserve the direction of travel, align the grid and resample by arc length. Use shared centreline, surface widths, elevation and bank for rendering and driving.
- [x] Compare circuit silhouettes, verify length, direction, centreline intersections, start crossings and lap completion.
- [x] Reposition Spa and Silverstone landmarks by distance. Use the same route system for Sepang and Monaco.
- [ ] Survey every barrier, scenery placement and braking board from every camera. Elevation, camber, runoff, widths and scenery are approximations. Centreline checks cannot exclude all mesh overlaps.

| Circuit | Requested metres | Measured XZ metres | Difference |
| --- | ---: | ---: | ---: |
| Spa | 7004 | 7003.51 | −0.007% |
| Silverstone | 5891 | 5890.61 | −0.007% |
| Sepang | 5543 | 5542.47 | −0.010% |
| Monaco | 3337 | 3335.35 | −0.049% |

The routes use [MIT-licensed coordinates](CIRCUIT-LICENSE.md) and the supplied maps. The sampled Spa height range is about 102 m. Classic is the fifth route. The overhead menu previews are local SVGs generated by tools/previews.js. Track lengths are measured along the plan view. Circuit references include [Spa](https://www.formula1.com/en/racing/2026/belgium), [Silverstone](https://www.formula1.com/en/racing/2026/great-britain), [Sepang](https://www.formula1.com/en/latest/article/circuit-guide-everything-you-need-to-know-about-the-sepang-international-circuit.2KTLvyxBXmwVftSJxmYeZ2) and [Monaco](https://www.formula1.com/en/racing/2026/monaco).

## Phase 2 · Environments and rendering

- [x] Add layered forest cutouts, terrain, trackside details, painted runoff, asphalt and braking lines. Adapt the Wing, Raidillon stand, Ferris wheel, Sepang canopy and Monaco harbour and tunnel to the circuits.
- [x] Build the selected environment on race entry or when confirming online readiness. Dispose map resources during swaps. Reuse the racing car meshes in the garage.
- [x] Add manual Low through Epic quality and Auto. Sample actual race frames, adjust scale, draw distance, shadows, car detail and automatic mirrors. Keep simulation independent.
- [x] Exercise all circuits with 16 cars. Review visuals and capture frame data on Intel UHD.
- [ ] Confirm sustained frame-time budgets over long races and profile memory over extended sessions. Verify physical phones, discrete GPUs and large online rooms.

## Phase 3 · Cars and handling

- [x] Retain the eight procedural models, individual wheelbases and body dimensions, lights, paint, contact shadows and distance-based detail.
- [x] Restore steering, acceleration, grip, braking, reversing, handbrake, drag and hill response from [3035016](https://github.com/ismailabs/apex/commit/3035016e883d019cd817abd8adeb5511f4242720). The AI uses the original controller with a width clamp for the reconstructed tracks. Contact dimensions and barriers remain fitted to the new meshes.
- [x] Compare all eight player cars with the upstream function at each of 1,520 ticks per car, including a direction change, braking while turning, gravel, handbrake, reverse and analog steering. The test covers free driving, excluding wall and car contacts.
- [x] Keep gear changes fully automatic. Engine revs, shift sounds, suspension and wheel animations read the resulting motion. Garage specifications describe the vehicle being depicted. All players have the same power and handling.
- [ ] Check bodywork and camera placement against physical cars. Mesh details remain approximations.

To repeat the direct comparison, pass a copy of the original index.html as the argument to node tests/dynamics.test.js. With no argument, the test compares with a stored digest of the original trajectory.

## Phase 4 · Garage, menus and audio

- [x] Replace the old selector with a rotatable car studio, race setup bar, galleries and separate split-screen configuration. Redesign telemetry and tabbed settings.
- [x] Check primary actions at 640 × 360, 844 × 390, 1024 × 560, 1366 × 768, 1920 × 1080 and 2560 × 1080. The online layout test uses eight simulated occupants. Split racing stays disabled below 1024 × 560.
- [x] Listen to eight offline Web Audio renders with idle, rising RPM, shifts and lift-off. Peak sample amplitudes were 0.33–0.46 before master compression. Original synthesis uses no redistributed recordings. The sound remains synthetic.
- [x] Set per-bus and master levels, reduce distant voices on Low, and use a delayed engine signal inside the Monaco tunnel.
- [ ] Verify extended driving on physical controllers, gyroscopes and mobile speakers. Test live authenticated lobbies across separate networks.

## Loading and controls · 16 December 2026

- [x] Open index.html as a local file in Chromium. Verify the opening animation, decode the original favicon relative to the document, check the five settings tabs and preserve volume while removing old driving options. Accelerate, steer and release the wheel on Classic with the 720S, then restart.
- [x] Show the loading screen before starting a solo or split race and preparing an online grid. Respect reduced motion. Keep the server clock authoritative.
- [x] Repeat the hosted six-size menu checks. Run the two-client test with hardware rendering and a simulated Supabase coordinator. Loopback delivered all 571 packets. Host and guest transmitted 110 and 112 snapshots per second and rendered at 28 and 27 FPS. Disconnect recovery, finish, spectating, rematch, lobby removal and 1/3/20-lap solo and split checks passed.
- [ ] Run cross-device authenticated online tests. The results below give earlier performance measurements from the graphics overhaul. They predate the handling restoration.

## Repeat locally

- Serve the checkout over HTTP for normal play. No package installation is required by the game.
- Run individual Node tests under tests/. The full grid run is CPU intensive. Run browser tests sequentially for reliable timing.
- For tools/browser-qa.js set NODE_PATH to a temporary installation containing playwright-core and three@0.128.0 and set APEX_BROWSER to a Chromium executable. Launch from the repository root. This fixture serves local files through Playwright, blocks external resources and stubs the online modules. Screenshots go to the OS temp folder under apex-qa.
- Run node tools/file-qa.js for direct launch. Run node tools/browser-qa.js for the garage and lobby, add --audio for audio.wav or --bench for driving measurements. APEX_NOSNAP=1 disables screenshots. APEX_MAP selects a circuit index.
- Use --views for eight sets of front, side, rear, garage, chase and cockpit captures. Use --switch for repeated circuit resource checks. Run these options separately.
- Run node tests/multiplayer-e2e.test.js with APEX_BROWSER and APEX_GPU=1 for hardware rendering. It uses a local Supabase coordinator and real browser WebRTC. The external libraries and signalling service require connectivity.

## Earlier integration evidence · 16 December 2026

- [x] Passed all ten standalone regression scripts for camera, dynamics, gamepad, graphics, full AI grids, gyro, maps, PWA metadata, networking and split screen. The graphics test exercises the 30 FPS fallback, recovery and manual quality persistence. The AI run covers all 320 finishes before the handling restoration. Git whitespace checks passed.
- [x] Checked all eight model bounds and wheelbases with --views. Width measurements include mirrors. Saved six views per model in the local temporary capture directory.
- [x] Checked nine circuit loads in a fixed grid scene. When revisiting a track, Three.js reported the same counts of geometries, textures and programs. Spa had 169 / 24 / 29, Silverstone 178 / 24 / 28, Sepang 179 / 27 / 28 and Monaco 186 / 36 / 30. This checks for growth in these counters only.
- [x] Completed the simulated lobby lifecycle with real WebRTC, including a disconnect, finish, spectating, rematch, kick and lap settings. The original isolated throughput test suspended drawing during its measurement. The host sent/received 91/101 snapshots per second and the guest 99/89. The standalone loopback in that run received all 566 packets.
- [x] Pass the 45 Hz bidirectional snapshot threshold with both clients rendering. The final run passed with host 92/89 Hz and guest 89/92 Hz. Both rendered the race with zero rejected packets.
- [ ] Sustain that rate across repeated runs on this machine. On the first fully rendered run both clients transmitted 36 Hz. After adding render pacing and allowing 2.4 seconds for graphics settings to settle, the host sent/received 17/29 Hz and guest 30/17 Hz. Host and guest rendered at 18 and 25 FPS with 149.8 and 51.1 ms p95 respectively. No packets were rejected. The standalone loopback delivered all 577 packets at 115.4 Hz with 2.5 ms p95 latency.

The online timer and renderer share the browser main thread. Following a delay the game may run several 120 Hz steps and send only the latest state. The loopback does not simulate this workload. The machine reported about 270 MB free physical memory near the two-browser test. These measurements may reflect memory pressure.

### Driving performance

Chromium on Intel UHD, 1366 × 768, Auto, 16 cars. Early samples were roughly 32–35 FPS solo and 21–26 split. Intermediate optimizations reached 41–51 solo and 25–36 split in one run. Repeat measurements varied considerably. A later pass before frame pacing measured 9.7–41.4 solo and 5.4–9.6 split. These short start-grid samples do not establish sustained performance or a repeatable improvement.

The final benchmark measures actual draws after a 2.9 second warmup, including both split viewports. It reports mean FPS and p95 intervals. Draws, triangles, geometries and textures are counters at the last sampled frame. Build time measures local scene preparation. Auto can skip drawing while simulation and input processing continue.

| Circuit | Mode | FPS | p95 ms | Draws | Triangles | Build ms | Geometries | Textures |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Spa | Solo | 8.7 | 349.7 | 164 | 103381 | 8371 | 163 | 24 |
| Silverstone | Solo | 20.6 | 116.6 | 182 | 101883 | 1340 | 231 | 24 |
| Sepang | Solo | 43.2 | 33.5 | 256 | 115683 | 1251 | 233 | 27 |
| Monaco | Solo | 8.7 | 649.4 | 189 | 125236 | 742 | 238 | 36 |
| Classic | Solo | 19.1 | 133.1 | 253 | 105789 | 1096 | 273 | 12 |
| Spa | Split | 14.2 | 199.9 | 340 | 216110 | 4012 | 229 | 24 |
| Silverstone | Split | 10.8 | 333.1 | 436 | 229884 | 1205 | 303 | 25 |
| Sepang | Split | 8.8 | 249.2 | 377 | 200532 | 1903 | 271 | 26 |
| Monaco | Split | 9.1 | 333.0 | 431 | 293766 | 3268 | 364 | 38 |
| Spa repeat | Solo | 10.8 | 266.5 | 164 | 103369 | 2828 | 321 | 24 |

Before merging distant wheels and bodies the paced run gave 24.3–53.9 FPS solo, 15.4–26.3 split and 9.3 on the Spa repeat. After the merge, Spa split dropped from 426 to 340 draws and Monaco split from 597 to 431. Frame-time targets still failed. The fixed-grid resource check above preceded this merge. The moving benchmark changes car visibility and detail levels, so its counters include additional car buffers over time.

The next fully rendered network run sustained 106/98 and 97/106 Hz with no rejected packets. It reached the rematch and lobby kick, then reported an unavailable race clock. The client now tracks returned race epochs to discard late room updates.

The additional compatibility test passed for version mismatches, saved progress, out-of-order race updates and rematches. The next browser run timed out at the countdown HUD check despite receiving race packets. To keep scene construction outside the shared countdown, the client now prepares the lobby circuit before committing readiness and rechecks the route on start or reconnect.

### Final multiplayer verification

The first run with circuit preparation passed the countdown but fell to 9 FPS on both clients and 13/15 Hz on the host. The harness now evaluates the same throughput assertion last to collect lifecycle evidence even on slow runs.

The final hardware-rendered Chromium test exited successfully. Loopback delivered all 600 packets in five seconds. Both browsers completed race startup, movement and collision checks, peer recovery, spectating, results, rematch and leader removal. No RPC or page errors were reported. Solo and split lap-setting checks passed. Host and guest rendered at 29 and 27 FPS with p95 intervals of 49.7 and 66.4 ms. This passes functional coverage using the simulated coordinator. The frame-time budget remains open. Browser cleanup was subsequently made idempotent to avoid a second close request to the guest.

## 2026-12-16 · W11, RB20 and W16

- [x] Eleven selectable cars, original eight IDs and 16 grid positions preserved. The 1,520-tick handling trace matched for every profile. All 12 Node suites passed across runs. Two attempts timed out at host load and PeerJS connection respectively. The isolated multiplayer rerun passed with no timeout changes.
- [x] Local coordinator and two separate Edge processes with real PeerJS/WebRTC. Both verified the visible remote model and profile IDs for W11 versus RB20, repeated after reconnect, finished, and verified W16 versus RB20 in the rematch. No production database access or live account test.
- [x] Playwright CLI and headless Edge on localhost. Selected each new car through the picker, started, accelerated and switched chase/cockpit in single player and split. Tested W11/RB20 in both orders and W16/W16 with independent models. Checked picker and garage control bounds at 640×360, 1024×560 including split, and 2560×1080. Direct file QA passed including Classic driving and restart.
- [x] Reviewed front, side, garage and chase screenshots against the supplied photos. W11 has a rounded narrow nose, taller tyre sidewalls and upright rear plates. RB20 has a wider tip, high shoulders, undercut pods and a deeply curved rear wing. W16 has a long silver nose, descending sidepods and a shallower wing. Chase comparisons use the rear shapes visible in the oblique photos. The 12 reference images were used for study only. Meshes and canvas artwork are generated in code. No external images or models distributed.

### Frame measurements

Intel UHD Graphics 0x8A56 via ANGLE D3D11, 1280×720 Spa, AI grid. Full animation frame intervals in milliseconds, p50/p95. Short runs measure this machine only. Draws and triangles are isolated full-detail renders. Auto selected Low with mirrors and shadows off. Sampled 90 frames solo and 180 frames split after warmup.

| Car | Draws | Triangles | Solo chase | Split chase | Player 2 |
| --- | ---: | ---: | ---: | ---: | --- |
| MP4/4 | 35 | 15,088 | 16.6/17.2 | 16.7/17.1 | MP4/4 |
| W11 | 34 | 8,030 | 16.6/16.8 | 16.7/17.0 | RB20 |
| RB20 | 30 | 7,910 | 16.7/16.8 | 16.7/33.3 | W11 |
| W16 | 29 | 7,902 | 16.6/16.8 | 16.6/17.2 | W16 |

An earlier 60-frame W11/RB20 split run reached 50 ms p95. Split timing varies and a locked 60 FPS is not established.

Medium cockpit, shadows and low mirrors confirmed active. For 90 frames solo, MP4/4 measured 16.6/16.8, W11 16.7/17.0, RB20 16.7/17.2 and W16 16.6/17.0. Split measured 33.1/34.1 for MP4/4 twins, 33.3/50.6 for W11/RB20 and 32.9/33.6 for W16 twins. A 180-frame repeat measured 33.1/34.0 for W11/RB20, 17.0/33.4 for MP4/4 twins and 31.8/33.7 for RB20/W11. Medium split can exceed the 33.3 ms fallback target.

## 2026-12-16 · Mercedes colours and Monaco width

- [x] Compared the garage and chase views with 55144a6 and inspected both cars together in split screen. W11 uses racing green, cream and vintage gold. W16 uses ice silver, electric cyan and graphite. Livery updates use the existing procedural artwork.
- [x] Monaco's full asphalt width (min/mean/max) went from 10.20/13.71/15.98 m to 16/16/16 m. Wall spacing went from 12.20/16.65/18.97 m to 28/28/28 m. The 834 samples give a 3,336.66 m lap. The nearest centreline points at least 12 samples apart are 34.27 m apart. Checked that neither rail folds backwards. Other four circuits' serialized track data matched 55144a6 exactly.
- [x] All 16 AI drivers completed a lap on each of the five difficulty settings. Direct-file launch, Classic drive and restart passed. Two Edge clients on the local coordinator with real PeerJS verified W11/W16 on Monaco, reconnect, results and RB20/W16 rematch. An initial rematch readiness timeout prompted waiting for the shared roster and reconnected peer before readying. Simulation version apex5 prevents mixed layouts.
- [x] Playwright CLI keyboard starts, acceleration and camera switching passed in solo and split. An automated W16 solo lap using the existing AI for inputs covered 834/834 stations in 81.24 s. Inspected Sainte Dévote, Casino, Fairmont, tunnel, Nouvelle Chicane and Swimming Pool. Fixed a terrain intrusion at the tunnel exit. Sampled 27 lateral positions per station on Low and High. No scenery surface detected 0.12–3 m above the road at those points.
- [x] 1280×720 headless Edge, Low chase, full frame intervals p50/p95 in ms. W11 16.6/16.8 and W16 16.6/17.3 over 90 frames each, split W11/W16 16.7/33.7 over 180 frames. After terrain correction the W16 automated lap measured 16.7/17.2 over 4,705 intervals.
- [x] All 12 suites passed with node --test --test-concurrency=1 tests/*.test.js. Compared full-detail triangle positions with 55144a6 across all cars and material colours for the nine unchanged cars. All matched. W11 has 8,030 triangles and W16 has 7,902.
- [x] Intel UHD Graphics 0x8A56 via ANGLE D3D11, 1280×720 Medium cockpit with low mirrors and shadows active, 90 frame intervals each. W11 16.7/51.4 ms, W16 16.7/33.3 ms, split W11/W16 33.3/50.1 ms. Medium has occasional slow frames beyond the 33.3 ms fallback budget on this GPU.

## 2026-12-16 — Ferrari 499P #50 local review
- [x] Original procedural car and printed graphics. User image 1 guided paint and markings. Angles 2–8 guided shape only. No photos or third-party assets shipped. Dimensions and audio are game approximations.
- [x] All 12 Node suites passed across runs with APEX_GPU=1, including the 1,520-tick handling comparison. Rechecked meta-pwa separately after updating script version assertions. Direct-file QA passed.
- [x] Playwright CLI on Edge. Garage picker checked at 640×360, 1280×720 and 1920×810. Drove solo and split, checked wheel rotation, cockpit, chase, mirrors and independent #50 models. Two local coordinator clients showed remote 499p model, matching spec and visible group on the McLaren client. GPU E2E covered reconnect, results and a rematch with the 499P.
- [x] Intel UHD 0x8A56, ANGLE D3D11. Full-frame intervals p50/p95 in ms during development, 90 samples per chase run. Auto Low at 1280×720 solo 16.6/19.2 and 1024×560 split 17.3/23.7. Medium with shadows solo 25.3/45.7 and split 34.2/43.6. Medium solo cockpit with mirrors and shadows 19.9/35.4 over 60 samples. Medium exceeded 33.3 ms at p95. No physical mobile tests.
- [x] Bodywork revised after the first visual review.

## 2026-12-17 — Ferrari 499P #50 bodywork review
- [x] Playwright CLI, Edge, Spa High 1600×900. Both chase captures used the default camera at 1.94167 s, 121.501 km/h, X −187.6804 m, Z −705.3506 m. Fixed input and held the simulation tick for screenshots. Matching front, side, front and rear three-quarter garage captures saved outside the repo.
- [x] Checked acceleration, steering, wheel spin, cockpit, independent #50 split shells and a braking/roll pose. Shortened the pod ends to clear the arches and reduced visual pitch/roll on the fairing only. No visible wheel breakthrough in final views.
- [x] Garage before/after 53/53 calls and 17,004/16,576 triangles. Intel UHD Graphics 0x8A56, ANGLE D3D11. Auto Low at 1280×720 solo, 90 frame intervals per run, p50/p95 before 16.2/37.0 ms and after 16.6/21.6 ms. Short samples with varying traffic. High capture runs showed slow frames. No physical mobile run.
- [x] All 12 Node suites passed with APEX_GPU=1 and test concurrency 1. Local coordinator verified the visible remote 499p in a rematch. Direct-file QA passed.
- [x] User approved the refined car for release.
