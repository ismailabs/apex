## Combined release v60 | 2 January 2027

Tested the integrated 12-circuit renderer, 200 km Around the World solo drive and per-driver leaderboards against the v52 release at `734090f`. The earlier sections below include historical iterations. The current solo drive supersedes the previous World race and save options. The current public leaderboard uses one personal best per account and circuit. Saved attempts remain in private records.

### Release checks

- [x] Ran `tools/leaderboard-qa.js` with 1,000 additional laps and `tools/driver-db-qa.js` with the complete chain of driver migrations in disposable PostgreSQL. Verified profile ownership, name collisions, paint slots, 12 leaderboards, duplicate times, retained slower laps, ties, the top 50 and the caller's own place outside the cutoff. The old integration fixture had applied only the earlier migration. Updated both the database and browser fixtures to check the new ranking contract.
- [x] Scanned 69,002 World road intervals, 88,813,862 triangles, 294,045 anchors, 1,358 poses and 258,122 seams across three detail levels. No holes, floating anchors or obstructions. The solo, flow, controls, incidents, layout, performance and moving checks passed. Confirmed civilian traffic, preserved old storage, solo restart, branch and summit travel, recovery and circuit AI on return.
- [x] Checked local file launch and clean and upgrade service worker installs. Used an archive of the actual v52 Git commit for the upgrade. Both v60 installs cached 56 entries and loaded offline.
- [x] The first run passed 122/123. The runner's screenshot directory was missing, so the multiplayer check stopped writing its lobby capture. Recreated the output directory and reran the full serial hardware suite without optional captures.
- [x] Final hardware-backed run passed 123/123 with no skips in 286.2 s using `APEX_GPU=1 node --test --test-concurrency=1 tests/*.test.js`. The local two-peer coordinator passed collision, reconnect, results and rematch checks. Send/receive rates were 80/82 Hz for the host and 82/81 Hz for the guest.
- [x] `tools/driver-qa.js` passed with a disposable database, simulated sign-in, the real game UI, 180 paint combinations, per-driver rankings, account and screen changes, keybindings, split play and cameras. The Supabase dry run selected only `20270101082205_leaderboard_personal_bests.sql` with no seeds or roles.

### Circuit frame measurements

Edge 159.0.4402.78 using Intel UHD Graphics 0x8A56, ANGLE D3D11, 1366 × 768, DPR 1 on the 60 Hz PC. Used the interactive loader, both mirrors and automatic shadows. Each row uses five opening seconds followed by 45 measured seconds. Grid and split both have 32 cars. Singapore uses Night Rain. Classic and Silverstone use Sunny. Times are milliseconds except the last column. GPU p95 is sampled every 30 rendered frames. Fallback excludes the intentional Cinematic 30 FPS cap.

| Circuit | View | Mode | Frames | FPS | p50 | p95 | p99 | Worst | GPU p95 | Load | Fallback s |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| singapore | solo | Adaptive | 2638 | 58.6 | 16.7 | 17 | 33 | 350.3 | 14.26 | 9877 | 0.0 |
| singapore | grid | Adaptive | 2547 | 56.6 | 16.7 | 17.1 | 33.4 | 333.1 | 16.61 | 5352 | 0.0 |
| singapore | split | Adaptive | 2518 | 55.9 | 16.7 | 33.2 | 33.8 | 117.9 | 16.47 | 515 | 0.0 |
| classic | solo | Adaptive | 2669 | 59.3 | 16.7 | 16.8 | 17.4 | 166.5 | 13.09 | 2617 | 0.0 |
| classic | grid | Adaptive | 2694 | 59.9 | 16.6 | 16.9 | 17.2 | 35.1 | 13.14 | 352 | 0.0 |
| classic | split | Adaptive | 2545 | 56.5 | 16.7 | 17.3 | 49.3 | 300 | 16.86 | 319 | 0.0 |
| silverstone | split | Adaptive | 2630 | 58.4 | 16.7 | 17 | 33.3 | 66.5 | 15.17 | 10608 | 0.0 |
| silverstone | split | Performance | 2628 | 58.4 | 16.7 | 16.9 | 33.4 | 116.5 | 14.76 | 108 | 0.0 |
| silverstone | split | Cinematic | 1337 | 29.7 | 33.3 | 33.5 | 49.8 | 183.3 | 22.21 | 2859 | 0.0 |

### Moving World measurements

1280 × 720, cockpit, mirrors enabled, automatic quality. The test relocates the car to each station, then drives at least 750 m. Cold is the longest of the first eight frames after relocation. The remaining columns exclude those eight. Times are milliseconds. Abrupt jumps between regions were expensive. The largest cold interval was 1.17 s. The worst subsequent interval was 133.2 ms in the city. No forced recoveries.

| Start m | Frames | FPS | p50 | p95 | p99 | Worst | Cold | Recoveries |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 380 | 900.0 | 59.8 | 16.7 | 16.9 | 17.3 | 49.7 | 149.7 | 0.0 |
| 4180 | 794.0 | 60.0 | 16.7 | 16.9 | 17.3 | 33.2 | 366.3 | 0.0 |
| 7820 | 2138.0 | 57.9 | 16.7 | 17.1 | 33.5 | 133.2 | 516.0 | 0.0 |
| 79000 | 546.0 | 51.3 | 16.7 | 33.4 | 34.9 | 50.4 | 1115.6 | 0.0 |
| 128440 | 1414.0 | 58.7 | 16.7 | 17.3 | 33.3 | 66.4 | 799.1 | 0.0 |
| 179200 | 841.0 | 57.8 | 16.7 | 17.1 | 33.9 | 116.2 | 1165.2 | 0.0 |
| 184260 | 941.0 | 59.8 | 16.6 | 17.4 | 17.9 | 33.5 | 782.6 | 0.0 |

These results include occasional long frames and do not guarantee locked refresh. Short stationary World probes ranged down to 40.6 FPS during first load. Phones, gamepads and other viewport sizes used browser emulation. The tests used a local multiplayer coordinator, simulated account sign-in and a real peer connection on this PC. Physical devices, separate networks and interactive Google sign-in were not exercised. Logs and captures stay outside the repo in the local apex-release-qa-v60 folder.

## Circuit graphics v60 – local qualification

This work covers the 12 existing circuits only. The baseline is a full working copy at `734090f` including the pre-existing, uncommitted changes. The circuit data and art reference register is in [CIRCUIT-REFERENCES.md](CIRCUIT-REFERENCES.md). Local audit logs, before/after images, the file digest manifest and the baseline copy are under `%USERPROFILE%/apex-circuit-qa-734090f`. The capture directory and test databases stay outside the release.

### Driver controls and rendering

- Open **Settings → Graphics**. Adaptive starts at the detected device tier and follows browser refresh when it can. Performance starts at Low. Cinematic targets 30 FPS. The 120 Hz simulation, automatic gears and network cadence are independent.
- **Advanced Graphics** stores circuit choices under `apexCircuitGraphics1`. Load-time texture detail and filtering update on the next load. Rendering scale, dynamic resolution, frame cap, monitor, distance, scenery motion, anti-aliasing, shadows, reflections, ambient contact shading, shafts, bloom, field of view, rain, spray, blur and wet rays are local. Temporary protection has separate state. Individual Off choices take precedence.
- The default 70% shutter blends restrained movement at city speeds into stronger peripheral streaks on fast straights. It uses speed in km/h with a smooth cap at 310, camera travel, viewing direction and elapsed time. The centre, nearby cockpit geometry, board and car masks protect detail. Each driver has independent motion state. Mirrors, lens droplets and HUD are composed separately. Reduced motion and 0% suppress camera blur. Keep the rolling wheels and steering animations. An extra radial wheel pass would make steering less clear.
- The main renderer remains WebGL on Three.js r128 with classic scripts. Mesh detail, instancing, area culling, repeated geometry, crossed foliage, timed animation and painted surfaces carry the scene. Standard materials with per-vertex finish separate glass, brushed alloy and masonry. Asphalt shading uses track-distance coordinates, tyre wear and a precomputed sky visibility field. The pavement remains flat against the original physics surface.
- The offline lighting bake uses triangle rays. The optional live effect intersects up to eight nearby scenery bounds on wet fragments. It is a limited software shader effect. The ordinary wet reflection camera remains independent. Screen-space reflection samples use the upper reflection tiers. Reduced detail and unavailable WebGL 2 fall back to ordinary rendering. No system clock changes, engine migration, frame generation or new motion capture.

### Reference hardware and timing method

Edge 159.0.4402.78, ANGLE Intel UHD Graphics 0x8A56, D3D11, driver 30.0.100.9864, 1366 × 768 at 60 Hz, DPR 1. Headless hardware-backed browser on the PC. These are browser animation intervals, including both views, HUD, shadow, lens, mirror and post passes. They are not physical panel scanout measurements. Timings are milliseconds. CPU p95 covers the render function. GPU p95, where present, is an asynchronous WebGL timer sample every 30 draws. A dash means unavailable or unmeasured. Geometry, texture and program counts are resource indicators, not VRAM usage.

**Read the tables** using Sunny for Classic and Night Rain for Marina Bay. The starting cars were Evija and Nevera R. Solo has one driver, grid has 32 cars and one view, split has 32 cars and two views. L/M/H/E/U denote Low through Ultra, followed by drawing-buffer width and seconds of use including the opening segment. Heights follow the viewport ratio with integer rounding. States shorter than 100 ms are omitted from the detail column. Fallback excludes intentional Cinematic pacing.

### Before and first implementation pass

The original audit used synchronous initialization and automatic graphics. The reported first interval could include shader preparation. Samples used approximately 60 seconds following a nominal four-second opening interval. The implementation audit used the interactive loader, both cockpit mirrors where applicable, Low shadows, a separate opening five seconds and at least 60 seconds of subsequent racing. Both ran on the same PC with fixed race setup and AI input in the player slots. These are separate sessions. Changes in load path, warm caches and active quality prevent attributing any FPS difference to a single effect.


| Scene | Mode | View | Load / first | Start p95 | FPS | p50 | p95 | p99 | Worst | CPU p95 | GPU p95 | Fallback s | Detail and resolution |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| singapore | Original | solo | 693 / 4179 | 4179.1 | 59.2 | 16.7 | 16.9 | 17.3 | 216.5 | 8.9 | — | 0.0 | L1120 17.4s · M1344 4.9s · M1366 12.3s · H1366 12.3s · E1366 14.7s · U1366 3.5s |
| singapore | Original | grid | 2577 / 5557 | 5561.2 | 56.3 | 16.7 | 16.9 | 33.3 | 1248.7 | 10.2 | — | 0.0 | U1366 6.0s · L1120 14.7s · M1344 8.1s · M1366 22.6s · H1366 12.3s · E1366 1.2s |
| singapore | Original | split | 141 / 1046 | 66.5 | 52.4 | 16.7 | 33.3 | 50.1 | 482.8 | 19.3 | — | 0.0 | E1366 1.8s · L1366 0.2s · L918 56.4s · M1102 6.4s |
| classic | Original | solo | 263 / 1702 | 16.8 | 58.6 | 16.7 | 16.9 | 17.3 | 616 | 9.3 | — | 0.0 | M1102 7.4s · M1238 4.9s · M1366 12.3s · H1366 12.3s · E1366 28.3s |
| classic | Original | grid | 38 / 77 | 17 | 53.6 | 16.7 | 33.3 | 50.2 | 199.7 | 21.1 | — | 0.0 | E1366 55.1s · U1366 9.7s |
| classic | Original | split | 52 / 156 | 33.4 | 52.9 | 16.7 | 33.3 | 49.9 | 116.3 | 21.9 | — | 0.0 | E1366 11.1s · H1366 41.4s · M1366 12.3s |
| singapore | Adaptive | split | 12157 / 12242 | 66.6 | 32.3 | 33.2 | 50.3 | 132.8 | 366.2 | 38.2 | — | 34.5 | L918 3.8s · L840 4.9s · L762 4.9s · L684 4.9s · L655 46.6s |
| singapore | Adaptive | grid | 670 / 701 | 66.2 | 31.6 | 33.2 | 50.1 | 166.7 | 745.4 | 31.8 | — | 36.5 | L1120 3.8s · L1024 5.3s · L929 4.9s · L834 4.9s · L739 46.2s |
| singapore | Adaptive | solo | 3849 / 3969 | 17.4 | 59.4 | 16.7 | 16.9 | 17.2 | 83.3 | 8.9 | — | 0.0 | L1120 13.7s · M1366 52.5s |
| singapore | Performance | split | 440 / 470 | 33.4 | 58.2 | 16.7 | 16.9 | 33.3 | 166.6 | 16.6 | — | 0.0 | L918 66.2s |
| singapore | Performance | grid | 368 / 392 | 33.3 | 59.8 | 16.7 | 16.9 | 17.1 | 50 | 9.8 | — | 0.0 | L1120 51.4s · L1024 14.8s |
| singapore | Performance | solo | 328 / 351 | 16.9 | 60.1 | 16.7 | 16.8 | 17 | 17.4 | 8.8 | — | 0.0 | L1120 66.2s |
| singapore | Cinematic | split | 3199 / 3235 | 49.8 | 29.6 | 33.3 | 33.6 | 49.9 | 216.6 | 19.5 | — | 0.0 | M1366 64.7s |
| singapore | Cinematic | grid | 495 / 523 | 33.6 | 29.9 | 33.3 | 33.7 | 49.3 | 132.8 | 10.9 | — | 0.0 | M1366 11.0s · H1366 53.8s |
| singapore | Cinematic | solo | 530 / 553 | 33.5 | 29.9 | 33.3 | 33.7 | 33.9 | 149.8 | 7.6 | — | 0.0 | M1366 11.0s · H1366 53.9s |
| classic | Adaptive | split | 2061 / 2098 | 16.8 | 59.9 | 16.7 | 16.8 | 16.9 | 50 | 10.8 | — | 0.0 | L918 66.3s |
| classic | Adaptive | grid | 412 / 437 | 17 | 60 | 16.6 | 16.9 | 17.1 | 33.5 | 8.2 | — | 0.0 | L1120 11.2s · M1366 54.9s |
| classic | Adaptive | solo | 343 / 364 | 16.9 | 60 | 16.7 | 16.8 | 17.1 | 33.5 | 7.6 | — | 0.0 | L1120 13.7s · M1366 52.5s |
| classic | Performance | split | 315 / 342 | 33.2 | 59.9 | 16.7 | 16.8 | 16.9 | 33.4 | 11.5 | — | 0.0 | L918 66.3s |
| classic | Performance | grid | 391 / 415 | 16.9 | 60.1 | 16.7 | 16.9 | 17.1 | 17.5 | 7.7 | — | 0.0 | L1120 66.2s |
| classic | Performance | solo | 326 / 348 | 17 | 60 | 16.6 | 17.1 | 17.2 | 33.1 | 5.1 | — | 0.0 | L1120 65.5s |
| classic | Cinematic | split | 1977 / 2012 | 33.6 | 29.9 | 33.3 | 33.7 | 33.8 | 216.4 | 16 | — | 0.0 | M1366 64.7s |
| classic | Cinematic | grid | 138 / 169 | 33.7 | 29.8 | 33.3 | 33.7 | 33.9 | 249.7 | 10.5 | — | 0.0 | M1366 11.1s · H1366 54.0s |
| classic | Cinematic | solo | 786 / 964 | 33.7 | 29.9 | 33.3 | 33.7 | 33.9 | 133.2 | 6.6 | — | 0.0 | M1366 13.5s · H1366 51.4s |


### Regression checks

- [x] Keep the original working copy for measurement and compare the six route runtime files, three route QA tools, preview and route tests against their SHA-256 manifest.
- [x] Load, drive and change cameras in 216 combinations with `node tools/circuit-audit.js matrix`. This first sweep used direct initialization and five draws per scene. Cold shader preparation is included. Do not use those short samples for FPS claims.
- [x] Check settings reachability at 640 × 360, 844 × 390, 1024 × 560, 1366 × 768 and 2560 × 1080, including keyboard Off, saved mode, reset and the original route menu. Test 0, 70 and 100% blur with a stationary and moving split driver at 0, 60, 150, 200, 250 and 310 km/h and reverse roles. Check cuts, reset, pause and reduced motion.
- [x] Test the ray switch at eleven stationary Marina Bay locations. Eight produced visible differences, totalling 17,751 pixels with summed RGB change above three. Two identical Off frames produced zero differences. The largest difference was 9,800 pixels near 420 m. Keep this deliberately subtle effect opt-in.
- [x] Run `tools/circuit-laps.js` through Playwright. All 36 accelerated laps ended with every driver completing all 64 sampled sectors. 780 valid finishes, zero resets and no lost contexts. Include both full 32-car views. The Nürburgring run traversed the complete road.
- [x] Run `node tools/scenery-qa.js --laps`. All 28 sampled laps passed across the 12 venues, including repeated visits to Singapore and Shanghai at different detail tiers, with cockpit, chase and rear view.
- [x] Run `node tools/camera-qa.js` and `node tools/tunnel-qa.js`. Camera switches added zero shader programs. The portal checks passed in dry and wet conditions.
- [x] Run `node tools/file-qa.js` and `node tools/cache-qa.js` with the saved v59 source. Direct file entry and restart, upgrade and new v60 installation passed. Each offline run loaded the garage from 56 cached entries.
- [x] First serial suite with hardware acceleration enabled passed 120/122. Both failures were missing globals when the shader loader ran alone. Guarded the optional circuit state in the loader and reran the affected tests, 34/34 passed. The two-peer coordinator exercised real WebRTC, temporary network loss, synchronized racing, updated paint, results and rematch.

### Additional qualification

- [x] Full default `node --test tests/*.test.js` passed 121/122 in 527 s. The multiplayer E2E script timed out after 30 seconds waiting for its local one-lap race to start. With hardware acceleration and `--test-concurrency=1`, all 122 passed in 333 s. The startup timeout matters on this memory-constrained machine. Serial testing avoids concurrent games competing for resources.
- [x] Rechecked the conditions UI, both mirrors, storm behaviour and 72 circuit/weather pairings. The previous menu test assumed the 12 circuits started the list. Updated the test to check the existing route entry followed by the existing circuit order. The rendering audit still selects only circuit IDs.
- [x] Exercised unsupported WebGL features, framebuffer allocation failure, shader link failure and a real WebGL context loss/restore. Early fault injection affected Three's own checks. Narrowed the test to inject at the circuit pass. Repeated the controls, persistence, protection, motion, rays and recovery checks successfully.
- [x] Tested local WebRTC data channels with 2, 4, 6, 8 and 8 simulated participants. In that order, the 240-frame captures averaged 60.1, 56.0, 57.9, 59.5 and 59.5 FPS. The p95/p99 pairs were 16.9/17.2, 33.1/33.3, 17.9/33.4, 17.1/18.9 and 16.8/18.0 ms. The simulation ran at 119.8–120.4 Hz. The harness's Medium label refers to the legacy option. These circuit runs used Adaptive. No physical second device, cross-network test or public release.
- [x] Verified the saved route settings and original behaviour in fresh sessions and after heavy circuit use. In the wet route check the reflection target was 384 × 216 in both cases. Both drivers' blur and the experimental box count were zero. The active circuit flag was false. Route data, mode and UI remain on the original implementation.

### Short frame tests

`node tools/circuit-frames.js` at 1280 × 720 with mirrors and Low shadows. These six-second samples are sensitive to warm-up. The long runs below give more representative pacing. Drawing dimensions are end-of-sample values.

| Venue | Mode | View | End tier | Buffer | FPS | p50 | p95 | p99 | Worst | Warmup worst |
| --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| singapore | Performance | solo | L | 1049 × 590 | 60.1 | 16.7 | 16.8 | 17 | 17 | 83.3 |
| singapore | Performance | split | L | 787 × 442 | 51.2 | 16.7 | 33.2 | 50 | 366.3 | 66.6 |
| singapore | Adaptive | solo | L | 1049 × 590 | 59.2 | 16.7 | 16.9 | 33.2 | 33.4 | 17.1 |
| singapore | Adaptive | split | L | 787 × 442 | 36.5 | 17 | 50.1 | 99.9 | 166.6 | 50.2 |
| singapore | Cinematic | solo | M | 1280 × 720 | 29.5 | 33.3 | 34.5 | 50.1 | 66.4 | 50.1 |
| singapore | Cinematic | split | M | 1171 × 658 | 26.2 | 33.3 | 50 | 232.8 | 316.4 | 83.6 |
| classic | Performance | solo | L | 1049 × 590 | 60.1 | 16.6 | 16.9 | 17 | 17.2 | 66.6 |
| classic | Performance | split | L | 860 × 484 | 52.9 | 16.7 | 16.9 | 49.9 | 416.4 | 83.3 |
| classic | Adaptive | solo | L | 1049 × 590 | 59.2 | 16.7 | 16.8 | 33.3 | 50.5 | 33.5 |
| classic | Adaptive | split | L | 860 × 484 | 59.6 | 16.6 | 16.8 | 17.3 | 33.4 | 33.3 |
| classic | Cinematic | solo | M | 1280 × 720 | 29.4 | 33.3 | 33.6 | 50 | 133.3 | 49.9 |
| classic | Cinematic | split | M | 1280 × 720 | 30 | 33.3 | 33.6 | 33.7 | 33.7 | 33.9 |

### Extended drive and repeated changes

The Adaptive endurance run included 24 starts, 23 changes, a five-second opening segment and 50 seconds of measured racing per start. Two passes used the same setup and circuit order. All used 32 cars with cockpit mirrors and automatic shadows. Singapore, Monaco, Suzuka, Nürburgring, Shanghai and COTA used Night Rain. All other venues used Sunny. The test sampled 65,442 sustained frames. First corner detection uses the first absolute curvature above 0.004 per metre after 100 m and took 6.98–15.80 s. Corner timing was added after the two initial pilot runs.

All 24 stints completed without a crash or context loss. **8/24** met all three checks of at least 58 FPS, p95 ≤ 18.5 ms and p99 ≤ 33.4 ms. **18/24** had at least one sustained interval above 100 ms. Silverstone split was slow on both visits. Several stalls occurred near the same sections of Suzuka and Silverstone. This evidence does not isolate shader, CPU scheduling or GPU stalls. Repeatedly reducing pixel count alone did not restore full speed. The renderer reported 279–751 geometries, 57–120 textures and 80–116 programs across different venues and car pools. Compare fixed setups separately to judge retention.

| Scene | Mode | View | Load / first | Start p95 | FPS | p50 | p95 | p99 | Worst | CPU p95 | GPU p95 | Fallback s | Detail and resolution |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| singapore | Adaptive | split | 10502 / 10707 | 49.9 | 51.8 | 16.7 | 33.4 | 50 | 199.4 | 25.4 | 21.37 | 0.0 | L918 3.7s · L840 29.0s · L762 4.8s · L684 17.4s |
| classic | Adaptive | grid | 2927 / 2970 | 33.4 | 58.9 | 16.7 | 17 | 33.2 | 183.2 | 12.7 | 13.18 | 0.0 | L1120 15.9s · L1024 29.0s · M1366 10.2s |
| monaco | Adaptive | split | 5637 / 5681 | 35.1 | 41.3 | 16.8 | 33.5 | 49.9 | 216.9 | 22.7 | 17.56 | 21.8 | L918 3.8s · L840 4.8s · L762 4.9s · L684 4.8s · L655 36.6s |
| spa | Adaptive | split | 3122 / 3160 | 33.8 | 58.1 | 16.7 | 17.1 | 33.4 | 83.2 | 19.1 | 16.37 | 0.0 | L918 14.0s · L840 41.0s |
| suzuka | Adaptive | grid | 3711 / 3741 | 16.8 | 56.7 | 16.7 | 17.1 | 33.6 | 366.3 | 12.8 | 13.61 | 0.0 | L1120 23.4s · M1366 29.0s · M1249 2.6s |
| silverstone | Adaptive | split | 3793 / 3849 | 83.2 | 39.1 | 17 | 33.9 | 66.6 | 199.7 | 28.6 | 23.51 | 22.0 | L918 3.8s · L840 4.8s · L762 4.8s · L684 4.8s · L655 36.7s |
| nurburgring24h | Adaptive | split | 4184 / 4216 | 33.4 | 58.9 | 16.7 | 16.9 | 33.2 | 81.9 | 15.1 | 13.74 | 0.0 | L918 23.6s · L840 31.4s |
| sepang | Adaptive | grid | 2139 / 2167 | 18.1 | 59.8 | 16.6 | 16.9 | 17.2 | 66.5 | 9.8 | 14.57 | 0.0 | L1120 15.9s · M1366 39.1s |
| shanghai | Adaptive | split | 3425 / 3458 | 17.1 | 57.2 | 16.7 | 17 | 33.4 | 399.4 | 16.6 | 14.57 | 0.0 | L918 38.1s · L840 16.9s |
| bahrain | Adaptive | split | 2157 / 2189 | 17.3 | 59.9 | 16.6 | 16.8 | 17 | 49.9 | 12.6 | 13.61 | 0.0 | L918 55.0s |
| cota | Adaptive | grid | 3073 / 3100 | 17.1 | 53.6 | 16.7 | 33.2 | 66.4 | 349.3 | 17.3 | 13.85 | 0.0 | L1120 11.0s · M1366 21.8s · M1249 4.8s · L929 4.9s · L834 4.8s · L739 7.6s |
| interlagos | Adaptive | split | 2069 / 2099 | 34.1 | 57.6 | 16.7 | 17.2 | 33.6 | 100.2 | 17.4 | 15.19 | 0.0 | L918 28.5s · L840 26.6s |
| singapore | Adaptive | split | 3299 / 3330 | 33.2 | 57.6 | 16.7 | 17 | 33.6 | 117.5 | 16.8 | 15.94 | 0.0 | L918 40.5s · L840 14.5s |
| classic | Adaptive | grid | 1602 / 1629 | 18.3 | 59.1 | 16.7 | 16.9 | 17.5 | 299.7 | 10.4 | 13.79 | 0.0 | L1120 13.5s · M1366 41.5s |
| monaco | Adaptive | split | 4908 / 4948 | 33.4 | 59.1 | 16.7 | 17 | 33.2 | 49.9 | 17.4 | 16.57 | 0.0 | L918 55.0s |
| spa | Adaptive | split | 2871 / 2901 | 17.1 | 49.2 | 16.7 | 33.5 | 66.7 | 416.5 | 24.7 | 21.62 | 0.0 | L918 37.6s · L840 4.8s · L762 4.9s · L684 7.6s |
| suzuka | Adaptive | grid | 5231 / 5281 | 17.7 | 50.9 | 16.7 | 33.3 | 66.7 | 466.5 | 18.7 | 12.98 | 0.0 | L1120 18.3s · L1024 14.6s · L929 14.5s · L834 7.6s |
| silverstone | Adaptive | split | 5893 / 6081 | 66.7 | 38 | 17 | 49.1 | 83.1 | 528.1 | 30.1 | 20.95 | 22.2 | L918 4.1s · L840 4.8s · L762 4.8s · L684 4.8s · L655 36.4s |
| nurburgring24h | Adaptive | split | 3720 / 3755 | 33.3 | 57.4 | 16.7 | 17.1 | 33.4 | 382.1 | 16.3 | 13.14 | 0.0 | L918 52.1s · L840 2.9s |
| sepang | Adaptive | grid | 2191 / 2216 | 33 | 58.6 | 16.6 | 17.1 | 33.3 | 83.3 | 13.8 | 15.27 | 0.0 | L1120 15.9s · M1366 21.7s · M1249 17.4s |
| shanghai | Adaptive | split | 3638 / 3700 | 33.4 | 57.7 | 16.7 | 17.1 | 33.6 | 249.5 | 17.2 | 16.15 | 0.0 | L918 38.1s · L840 16.9s |
| bahrain | Adaptive | split | 1622 / 1650 | 33.6 | 55.8 | 16.7 | 32.6 | 49.8 | 100.2 | 19.2 | 19.16 | 0.0 | L918 54.6s · L840 0.5s |
| cota | Adaptive | grid | 3382 / 3409 | 16.8 | 56.7 | 16.7 | 17.1 | 34.6 | 482.8 | 11.5 | 12.1 | 0.0 | L1120 11.3s · L1024 9.9s · L929 33.8s |
| interlagos | Adaptive | split | 2698 / 2724 | 18.4 | 56 | 16.7 | 18.7 | 49.8 | 116.6 | 18.7 | 17.07 | 0.0 | L918 40.0s · L840 4.8s · L762 10.1s |

### Wet effects and recovery

The first seven rows are one-at-a-time changes during a 14-second Marina Bay split sample after five opening seconds, followed by three 60-second split repeats, two single-view repeats and four 60-second Cinematic checks. Low shadows were requested except in the shadow-off run. This order warms caches, so differences between rows cannot be added together. The mirror and postprocessing experiments indicate where a frame can be saved. The experimental wet ray option remained inactive throughout that particular split run because the headroom test failed. The stationary pixel comparison above forced the stable state to exercise the shader.

The initial measurement harness tried to locate the corner before the course was initialized. Repeated the profiling with that lookup after track selection. The first two wet sessions kept the earlier fallback timer. The updated protection waits at least 21.6 seconds and requires three consecutive windows with spare rendering time before retrying full refresh. Tests verify that a slow scene cannot escape fallback solely through elapsed time. On the integrated GPU, Cinematic now stays on the same colour buffer format during automatic recovery. The large first-frame numbers in a cold browser include loading. Browser measurements do not guarantee a stall-free run.

| Scene | Mode | View | Load / first | Start p95 | FPS | p50 | p95 | p99 | Worst | CPU p95 | GPU p95 | Fallback s | Detail and resolution |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| singapore | Adaptive | split | 17062 / 17195 | 83.3 | 33.6 | 33.1 | 66.1 | 83.3 | 190.7 | 43 | 24.88 | 0.0 | L918 3.8s · L840 4.9s · L762 4.9s · L684 4.8s · L655 0.6s |
| singapore | Adaptive noShadow | split | 698 / 742 | 50.4 | 36.2 | 17 | 50 | 133.2 | 285.4 | 35.8 | 31.94 | 0.0 | L918 3.8s · L840 4.9s · L762 4.8s · L684 4.9s · L655 0.6s |
| singapore | Adaptive noMirror | split | 180 / 208 | 33.7 | 42.7 | 16.7 | 35.1 | 100 | 265.2 | 27.5 | 22.88 | 0.0 | L918 3.8s · L840 4.8s · L762 4.8s · L684 4.8s · L655 0.7s |
| singapore | Adaptive noReflection | split | 194 / 246 | 50.2 | 46 | 16.7 | 33.8 | 50 | 233 | 31 | 19.2 | 0.0 | L918 3.8s · L840 4.8s · L762 9.7s · L684 0.7s |
| singapore | Adaptive noBlur | split | 160 / 188 | 34.7 | 46.8 | 16.7 | 34.3 | 67 | 116.5 | 30.2 | 20.03 | 0.0 | L918 3.8s · L840 4.8s · L762 4.8s · L684 5.5s |
| singapore | Adaptive noPost | split | 122 / 153 | 33.3 | 56.7 | 16.7 | 32.8 | 33.5 | 49.9 | 20.6 | 18.55 | 0.0 | L918 3.8s · L840 15.2s |
| singapore | Adaptive rays | split | 326 / 354 | 49.9 | 52.3 | 16.7 | 33.3 | 48.3 | 251.4 | 24.7 | 25.85 | 0.0 | L918 3.9s · L840 4.8s · L762 10.4s |
| singapore | Adaptive | split | 11199 / 11290 | 49.7 | 42.1 | 16.7 | 33.6 | 50.1 | 581.4 | 23.1 | 19.41 | 21.8 | L918 3.8s · L840 4.9s · L762 4.9s · L684 5.3s · L655 46.0s |
| singapore | Adaptive | split | 345 / 380 | 33.4 | 55.3 | 16.7 | 33.2 | 34.7 | 216.4 | 20.1 | 18.23 | 0.0 | L918 3.8s · L840 7.2s · L762 26.6s · L684 14.5s · L655 12.9s |
| singapore | Adaptive | split | 359 / 390 | 48.8 | 35.4 | 33.2 | 35.9 | 83.3 | 282.9 | 28.2 | 32.82 | 34.6 | L918 3.8s · L840 4.8s · L762 4.9s · L684 4.8s · L655 46.7s |
| singapore | Adaptive | grid | 14841 / 15198 | 66.4 | 43 | 16.7 | 33.6 | 66.6 | 216.4 | 21.4 | 21.04 | 21.7 | L1120 3.8s · L1024 4.9s · L929 4.8s · L834 9.7s · L739 41.9s |
| singapore | Adaptive | solo | 610 / 656 | 18.3 | 59.2 | 16.7 | 16.9 | 18.2 | 167 | 10.1 | 13.43 | 0.0 | L1120 20.7s · M1366 44.3s |
| singapore | Cinematic | grid | 10885 / 11081 | 49.9 | 29.7 | 33.3 | 33.6 | 49.1 | 216.5 | 14.3 | 20.98 | 0.0 | M1366 65.0s |
| singapore | Cinematic | solo | 462 / 485 | 33.6 | 29.9 | 33.3 | 33.6 | 33.9 | 166.1 | 10.3 | 17.98 | 0.0 | M1366 65.0s |
| classic | Cinematic | grid | 2517 / 2546 | 33.6 | 30 | 33.3 | 33.7 | 48.1 | 83.2 | 11.5 | 19.94 | 0.0 | M1366 65.0s |
| classic | Cinematic | solo | 347 / 368 | 33.6 | 29.8 | 33.3 | 33.7 | 33.9 | 249.8 | 9.3 | 16.22 | 0.0 | M1366 65.1s |

### Final changes and targeted measurements

**Low-resolution shadows.** A draw trace on the Sunny Silverstone grid found the full-resolution car bodies and off-screen trees in the depth pass. Over nine seconds, the shadow pass alone averaged 232,062 triangles per frame. Using the existing body and tyre silhouette during the small shadow pass, grouping oaks by area and culling distant stand details brought this to 32,870. The first main view went from 209,845 to 197,420. Mirrors went from 67,182 to 57,979 per frame. These are submission counts. The profiling wrapper adds CPU overhead. The replacement restores every visibility flag and the renderer function even when the depth draw fails. An injected exception exercised that exit path in a split session. The driver sees the normal car models.

**Before the shadow change.** Silverstone used Sunny and 15-second samples. Suppressing one pass at a time showed the greatest gains with mirrors or shadows off. The game keeps both available. The next three rows tested Marina Bay Night Rain solo with rays off, on and off for 16 seconds each. On the middle run the wet shader received ray boxes on 1,173 frames. The GPU p95 increased to 13.28 ms from 12.47 and 11.90 ms in the two controls. The final stationary comparison found differences at 8 of 11 locations, totalling 17,567 changed pixels. The largest change was 9,773 pixels, and the two identical control frames agreed exactly. This measures the limited box intersection shader only. Keep it optional.

| Scene | Mode | View | Load / first | Start p95 | FPS | p50 | p95 | p99 | Worst | CPU p95 | GPU p95 | Fallback s | Detail and resolution |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| silverstone | Adaptive | split | 10364 / 10572 | 66.7 | 34.6 | 17.4 | 65.8 | 83.3 | 282.3 | 41 | 22.84 | 0.0 | L918 3.8s · L840 4.8s · L762 4.8s · L684 4.8s · L655 1.7s |
| silverstone | Adaptive noShadow | split | 257 / 328 | 66.7 | 47.4 | 16.7 | 33.9 | 66.6 | 99.9 | 31.5 | 18.26 | 0.0 | L918 3.8s · L840 4.8s · L762 4.8s · L684 6.6s |
| silverstone | Adaptive noMirror | split | 3700 / 3733 | 49.9 | 51.3 | 16.7 | 33.3 | 50 | 233.4 | 26.7 | 19.69 | 0.0 | L918 3.8s · L840 4.8s · L762 4.8s · L684 6.5s |
| silverstone | Adaptive noPost | split | 165 / 202 | 82.9 | 36.4 | 17 | 50.1 | 99.8 | 266.7 | 41.7 | 34.93 | 0.0 | L918 3.8s · L840 4.9s · L762 4.8s · L684 4.8s · L655 1.7s |
| silverstone | Adaptive | split | 386 / 413 | 133.6 | 42.7 | 16.7 | 50 | 83.3 | 683.1 | 40.5 | 36.63 | 0.0 | L918 4.0s · L840 5.0s · L762 4.8s · L684 4.8s · L655 1.4s |
| singapore | Adaptive | solo | 7113 / 7259 | 16.9 | 60.1 | 16.7 | 16.9 | 17.1 | 18.3 | 8.7 | 12.47 | 0.0 | L1120 13.4s · M1366 7.6s |
| singapore | Adaptive rays | solo | 246 / 266 | 17 | 59.7 | 16.7 | 17 | 17.1 | 83.2 | 7.8 | 13.28 | 0.0 | L1120 11.0s · M1366 10.0s |
| singapore | Adaptive | solo | 289 / 309 | 16.9 | 60.1 | 16.7 | 16.9 | 17 | 17.6 | 8.7 | 11.9 | 0.0 | L1120 11.0s · M1366 10.0s |

**After the shadow and recovery changes.** Same 1366 × 768 hardware setup and interactive loader, automatic shadows, five opening seconds and 60 measured seconds per row. Sunny for Silverstone and Night Rain elsewhere. Both Silverstone repeats improved over the endurance averages of 39.1 and 38.0 FPS. The first still required 25 seconds of fallback. The second missed the 58 FPS target by 1.1 FPS. The Marina Bay split retest reached 57.6 FPS with a 133.1 ms hitch. Suzuka and COTA reached 60.0 and 59.5 FPS. The earlier long stalls at Suzuka did not recur in this sample. These are separate starts. Thermal, cache, operating system and memory differences can affect these results. A steady 60 FPS across every full split grid remains unverified.

| Scene | Mode | View | Load / first | Start p95 | FPS | p50 | p95 | p99 | Worst | CPU p95 | GPU p95 | Fallback s | Detail and resolution |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| silverstone | Adaptive | split | 10364 / 10553 | 34.2 | 43.2 | 16.8 | 33.6 | 50.1 | 183.1 | 23.9 | 18.44 | 25.1 | L918 3.7s · L840 4.8s · L762 16.9s · L684 9.7s · L655 29.9s |
| silverstone | Adaptive | split | 499 / 535 | 66.6 | 56.9 | 16.7 | 18 | 34.9 | 83.2 | 20.8 | 17.33 | 0.0 | L918 3.8s · L840 15.3s · L762 16.9s · L684 29.0s |
| singapore | Adaptive | split | 10955 / 11148 | 33.9 | 57.6 | 16.7 | 17.9 | 33.5 | 133.1 | 17.6 | 16.65 | 0.0 | L918 24.0s · L840 41.1s |
| suzuka | Adaptive | grid | 10578 / 10876 | 17 | 60 | 16.6 | 16.9 | 17.3 | 33.4 | 9.2 | 13.06 | 0.0 | L1120 13.2s · M1366 51.8s |
| cota | Adaptive | grid | 2976 / 3005 | 17 | 59.5 | 16.7 | 17 | 17.8 | 100.1 | 10.8 | 13.55 | 0.0 | L1120 11.0s · M1366 54.0s |

### Final verification record

- [x] **Renderer and controls** — `node tools/circuit-controls.js` passed all eight groups on hardware. In the 12-load alternating split test, the second through sixth Singapore visits held at 219 geometries, 48 textures, 61 programs and one map callback. Each Classic visit used 228 geometries, 39 textures, 53 programs and two callbacks. Both used 32 car models. The wet pass reported 3,686,400 bytes of active colour and depth attachments. No circuit target survived a return home. The route matched fresh state after a heavy race, including resolution, shadow settings, view, step, saved settings and wet reflection size.
- [x] **Circuit geometry** — `node tools/circuit-clearance.js` compares actual road data, AI lines, collision records and selected transformed scenery triangles with the pre-change working copy. The first check found a new broadleaf crown inside the margin at Sepang station index 83. Reduced the crown span using the local barrier and nearby road sections, leaving room for wind. Rechecked 12 venues at Low and High. The check covers static structure and crowd batches and instances. It excludes road ribbons, backgrounds, moving particles and vehicles. An existing intersection count includes signs, shoulders and decorations. The acceptance criterion is no new intersections relative to the baseline.
- [x] **Hardware regression** — After adding the new protection test, one serial run passed 122/123 with the guest receiving 44 updates per second against a minimum of 45. Without concurrent diagnostic work the complete `APEX_GPU=1 node --test --test-concurrency=1 tests/*.test.js` run passed **123/123** in 258.3 s. The host sent/received 71/66 and the guest 65/71 updates per second. No thresholds were changed.
- [x] **Software diagnosis** — The startup timeout from the default suite reproduced in a standalone SwiftShader multiplayer test. A focused Spa run took 42.9 s to reach the countdown. On detected CPU rasterizers, circuit Auto now limits the drawing buffer, avoids automatic shadow maps and prepares the visible grid in the covered frame instead of compiling every hidden model. The same start took 24.7 s at 640 × 360 internal resolution. Both local launch modes finished the subsequent test. Its host transmit sample missed the 45 Hz threshold at 34 Hz. Software rendering is separate from Intel GPU measurements.
- [x] **Visual review** — Saved matching start, braking and high-speed captures in both views for the original 12 circuits, plus review sheets for four game stations per circuit. The latter use 60 m/s, forward velocity aligned to the road, and five consecutive camera updates. The first pass had an incorrect chase heading in the test setup. Corrected it and regenerated the sheets. Inspected all 12 venues. Corrected outward-facing lettering below the Suzuka crossing and faded distant buildings before the rainy far plane in Shanghai and Interlagos. Verified the corrected lettering and skyline in new cockpit and chase captures. The artwork remains procedural. Onboard links and indexed references support art direction. Full playback and close photographic matching of every external source remain unverified.
- **Coverage limits** — The 60 Hz PC is the measured hardware. Smaller and ultrawide sizes are emulated browser viewports. Physical phones, high-refresh panels, discrete GPUs, real gyro hardware, separate networks and production hosting were outside the physical validation. Display pacing follows browser callbacks. No software setting changes a monitor's physical refresh rate.

### Closing checks on the final local build

- [x] **216 of 216 combinations** passed the last hardware-backed matrix. Verified all 12 circuit IDs × six conditions × three modes with four locations and two views per sheet, giving 1,728 driving frames. The local viewer at `%USERPROFILE%/apex-circuit-qa-734090f/circuits.html` opens those sheets and the 72 original/Adaptive development pairs. Verified image decoding and page width at 640 and 1366 pixels.
- [x] **Geometry comparison** passed all 24 builds. A geometry-type comparison flagged a Silverstone tree after batching changed its Three.js class label. Switched the test to compare transformed triangle coordinates. This also exposed the original loader reusing Low terrain at High quality, so the verifier now forces both versions to rebuild and checks their actual tier. Across 2,863,688 triangles in the new scenes, both versions had the same 4,980 distinct triangle and road-section intersections and no new ones. The original road and AI data and collision records agreed.
- [x] **36 of 36 accelerated races** passed again. All 780 drivers finished, with 64 sectors covered, no resets and no context loss. Direct file launch and offline cache installation passed again with 56 entries for both the v59 upgrade and clean v60 installation. All 11 files in the protected route manifest matched their original hashes.
- [x] **Standalone SwiftShader multiplayer** passed the final isolated rerun with the original startup limits. The host sent/received 65/56 updates per second and the guest 58/67. The default parallel suite was not repeated after the fixes. Use the final 123/123 hardware-backed serial suite for the complete regression result.

## Around the World | v58 solo drive

The new drive replaces the v57 mode selector, saved journeys and destination picker described in the historical reports below. Pick **Around the World → New drive** to start at Sunrise Coast. The minimap, distance remaining, time, altitude, speed, dynamic weather and civilian traffic remain. There is no saved driving progress. Old local journey slots are left untouched.

- [x] Restrict World to one player at both model loading and grid creation. Keep circuit settings, multiplayer and split-screen selection independent.
- [x] Remove the route preview, mode, difficulty, weather selector, Continue, sign-in reminder, save and replacement prompts, position, GPS dialog and shortcut, location strip and incident notices. Keep the impact effects and physical recovery.
- [x] Remove both checkered lines and overhead signs, the summit arch and associated collision fixtures. Resume ordinary lane paint through both endpoints. Preserve directional signs at the forks.
- [x] Check fresh launch, restart, old storage, map changes, controls, impacts, small screens, ultrawide, summit and continued driving.

**Local checks** — 115/115 tests passed with no skips in 296.18 s using `APEX_GPU=1 node --test --test-concurrency=1 tests/*.test.js`, including the local coordinator, WebRTC recovery and rematch. The PWA test was repeated after the final asset versions changed.

`node tools/world-qa.js solo` started with AI selected on a circuit and old data in both journey slots. Only one car model was assigned, civilian vehicles remained active, and both New drive and Restart returned to 200.0 km. The G key did not open a dialog. Both old entries stayed unchanged through a reload. Classic returned to 32 cars with position visible. The harness rejects unexpected browser dialogs. Captures are under `%TEMP%\apex-qa\world\solo-v58`.

`controls` checked simulated steering, brakes, rear view, cockpit and disconnect. The player hit a sedan that took damage, and the message area remained empty. `incidents` covered fire, smoke, sound, mute and three physical recoveries. `flow` checked the 25 branches, remaining distance, reset, avalanche, ascent, results, Keep Exploring and return to Classic. `layout` checked garage, picker and HUD from 640×360 to 2560×1080. The two-view rendering probe reported p50/p95/p99 of 16.6/19.5/26.6 ms at 1024×560 and 16.5/27.0/63.7 ms at 1280×720, both at 248 calls and 620,616 triangles. The latter had a 450.4 ms spike. World remains single-player only.

- [x] `node tools/file-qa.js` confirmed direct launch with the circuit selector set to AI. `node tools/cache-qa.js` with the previous v57 source checked an upgrade and fresh v58 install. Both cached 53 files and started the 200 km drive offline.
- [x] `node --max-old-space-size=4096 tools/world-geometry-qa.js` checked 69,002 intervals, 88,813,862 triangles, 294,045 anchors, 1,358 poses and 258,122 seams across all detail levels. Zero holes, floating anchors or obstructions. Endpoint tests also probe the former fixtures on both shoulders.
- [x] `node tools/world-qa.js city-grid` now measures one driver with civilian traffic through Dubai. Edge 159.0.4402.78, Intel UHD Graphics 0x00008A56, D3D11, 1280×720, cockpit with mirrors. After eight warmup draws, 1,203 samples averaged 59.9 fps over 750.47 m. Full-frame p50/p95/p99 were 16.7/16.9/17.2 ms. Peak 358 calls and 515,334 triangles, worst 33.3 ms, no capped draws or recoveries. The scripted relocation took up to 965.7 ms in the cold sample. No console or WebGL errors in the World browser checks. No physical phone or controller test, deployment or database changes.

## Around the World | Master Execution Checklist (v56–v57 history)

The new objective replaces the v55 scenery and opponent contact rules below. Keep the current uncommitted project, circuit physics and IDs, nine-field network format, classic scripts, r128, CommonJS and 120 Hz simulation. Work locally. No publication, account changes, database writes or bundled reference assets.

### Inspection

- [x] Read project rules, status, callers, prior QA, v55 review gallery, eleven requested captures and performance logs. The tests rewarded pass-through props and damage to rivals. The images show coarse road noise, intersecting paint, repetitive glazing, rigid foliage, tiny traffic and hard mountain facets. The clock also reverses after the desert. Epic and Ultra both exceeded 66 ms at p95 on the earlier grid run.

### Phase 1 | Local playtest build

- [x] Reorder the departure into clear golden Sunrise Coast, straight Golden Strait Bridge and flat inland Dubai Downtown. Remove city water, boats and shoreline. Connect right-angle blocks, T and four-way junctions, sidewalks, plazas and a stepped Burj Khalifa. Match both signal directions, stop bars and pedestrian paint to traffic logic.
- [x] Survey widths of two-way roads and divided boulevards. Preserve continuous surfaces, distance, safe merges, altitude, start, summit and return. Check all road and terrain boundaries, objects, clearances and moving geometry.
- [x] Generate filtered, tiled aggregate, wear, repair lines, roughness, bump and light response in memory. Smooth four-metre roadside terrain, ground materials, layered rock and distant haze. Instance shared detail and release owned assets.
- [x] Use the same spatial anchors for solid buildings, trees, rock, cliffs, monuments, pylons and breakable furniture. Test impulses, sparks, breakage, deck and flight clearance, shallow drag, splash and deep recovery. No player damage, pursuit, elimination or incident save loss.
- [x] Protect all race cars from civilian damage, spin, launch and fire. Check passes, queues, civilian mass, crumple, debris, smoke, fire and recovery. Validate grades, jumps, suspension and landing feedback.
- [x] Model real-scale sedans, coupes, pickups, SUVs, vans, lorries and coaches with wheels, lighting, glazing and fleet markings. Increase useful traffic detail and density at landmarks and reduce it on exposed climbs.
- [x] Advance route, simulation and cache versions together. Check save validation, direct file launch, offline cache, controls, HUD, GPS, camera changes, local circuit and multiplayer regressions.
- [x] Capture, inspect, fix and recapture coast, bridge, Dubai grid, lights, fleet, solid impact and civilian crash in at least three complete Playwright passes. Record defects and measurements below.
- [x] Measure full frames with GPU identity, p50/p95/p99, calls and triangles. Check Auto, Low, Medium and higher tiers. Target 45–60 fps on Intel UHD. Separate startup, steady driving, mirrors, shadows and split coverage.
- [x] **Stop for the player's local drive and feedback before Phase 2.**

### Phase 2 | After the playtest

- [x] Survey a 200,000 m route with 20+ connected choices and consistent 200.0 km navigation. Rename all districts. Build sweeping expressways and forks, two orthogonal capitals, technical backroads and a continuous summit spiral from about km 186 to the 8,000 m observatory. Limit barriers to bridges and serious drops.
- [x] Provide Grand Tour racing with 32 rivals and Free Roam with discovery, destination GPS, district jumps and a nonblocking summit with Keep Exploring.
- [x] Add inland Paris, Seine quays, Champs-Élysées, Arc, Eiffel lattice, cafés, Haussmann blocks and traffic. Rebuild Erg Chebbi, Monument Valley, Sequoia, Kyoto, Como, Swiss Alps and Mont Blanc. Replace stacked cones with a wind-driven dust vortex.
- [x] Advance light monotonically through golden hour, Paris twilight, night, aurora and summit dawn. Add slow billowing cloud banks, mist pass and cloud ocean with peak islands. Integrate localized wind, sound, particles, rain lens, avalanche powder, speed camera and radial blur.
- [x] Update icon, versions, length and cache contracts. Repeat three or more complete capture, critique and repair cycles across all biomes and alternate roads.
- [x] Run the entire Node suite, file, offline, geometry, flow, drive, layout, survey, events, controls, perf and moving checks. Document holes, floating objects, obstructions, browser errors, real frame distributions and unresolved limits.

## Around the World | v57 local build

Choose **Single Player → Around the World**. Grand Tour starts 32 rivals. In Free Roam, press **G** or tap the GPS at the top of the screen. Pick any of the 27 destinations for guidance. Visit a district or landmark to unlock travel there. A summit finish offers results, a view of the lookout or Keep Exploring. Free Roam continues after eight seconds if left alone. The race result stays saved when you explore. Revision 5 changes the road coordinates. An incompatible save is replaced only after confirmation. The two modes retain separate slots.

### Survey and visual review

- The main line starts at 0 m and ends at 200,000 m, 8,000 m above the start. Twenty-five alternate roads include five crossovers. Independent summation of every forward edge gives 1,073,741,824 possible forward combinations. All fall within 0.001 m of 200 km. The two 400 m runoffs are excluded. There are 21 districts. The final 14 km turns through 720 degrees with progressively tighter curvature. Both city grids have flat straight approaches, quarter turns and complementary signals. Paris has a recessed river, no sea plane.
- Playwright captures are under `%TEMP%\apex-qa\world\phase2-N`. Each full pass comprises 45 main-road scenes and all 25 alternates. The route views use staged stations, simulation times and selected review cameras, including views across the Seine and over the cloud layer. Driving QA below runs the actual controllers.
- Pass 1 showed a stale 120 km HUD divisor, two review cameras inside rock, a hidden waterfall, angular crowns and trunks, a thin dust column, repetitive façades and disappearing quays. Fixed progress, moved the review cameras, streamed the river in sections, added layered cutouts, a textured cascade with spray and more dust. The first geometry sweep found seven intrusions. An out-of-order heading key at the Paris approach, the end of a gallery at a fork and a pine crown were corrected.
- Pass 2 exposed an invalid r128 fog varying. Fixed the shader and repeated the entire pass successfully. Blue haze still formed a wall beyond the Florida Keys, the water showed regular stripes, the cloud layer looked grainy and the lake was hidden. Lowered the distant terrain, varied the water normals and cloud density, opened a lakeside view, and reduced mid-distance Paris window geometry.
- Pass 3 showed bright flat leaf panels, blank gables and solid-looking café glass. Added shaded leaf sprays, individual fern fronds, timber side walls, mullions and stone courses. Reworked snow to wrap in world coordinates. Pass 4 showed a cliff discontinuity between parallel routes at John Ford Point. The broad elevation field now weights the two sides of each ravine.
- Pass 5 covered all 70 views again after the terrain fix. I checked the road edges at John Ford Point, the two city skylines, road paint, vehicle size, forest canopy, snow and the summit cloud layer. The previous abrupt terrain step was softened. The scene still looks stylized, particularly the repeating city frontages, distant foliage and the silhouettes of the mountain peaks. Open `%TEMP%\apex-qa\world\phase2-review.html` for the last 70 captures and eight gameplay checks. Keep the adjacent image directories with the HTML.
- Reference photographs informed proportions and lighting only. Examples include [the Paris skyline](https://commons.wikimedia.org/wiki/File:Tour_Eiffel_-_vue_depuis_l%27Arc_de_Triomphe.jpg), [Avenue of the Giants](https://commons.wikimedia.org/wiki/File:CA_254_Avenue_of_the_Giants.jpg), [Erg Chebbi](https://commons.wikimedia.org/wiki/File:Erg_Chebbi_sunset.jpg) and [mountain sunrise](https://commons.wikimedia.org/wiki/File:Mount_Emei_-_Sunrise_above_the_clouds.jpg). All new art is original procedural geometry, shaders, in-memory textures and SVG. No reference photos, recordings or new third-party assets are redistributed.

### Local verification

- `APEX_GPU=1 node --test --test-concurrency=1 tests/*.test.js` passed 114/114 with no skips in 331.53 s, then 114/114 again in 231.49 s after the Auto change. Two browser clients used the local room coordinator and PeerJS for multiplayer including recovery, race results and rematch. The numerical World checks included a 5.75 m high flight over 209.35 m in 317 simulation ticks.
- `events` took each of the 25 alternate roads in both directions, tested reversing, overtaking and faulted storage, and reloaded the avalanche. A parked minute now advances the dashboard clock by one minute in the jetty test. The saved sun position prevents the lighting from going backwards when driving in reverse. A deliberate jump in Free Roam sets the light for the selected destination.
- `node --max-old-space-size=4096 tools/world-geometry-qa.js` checked 69,002 paved intervals, 88,817,614 triangles, 294,045 anchors across three LODs, 258,122 terrain seam samples, 1,358 moving poses and 1,497 ground tiles. Zero missing intervals, floating anchors, seam mismatches or road obstructions. Collision shapes use oriented footprints and height ranges. Details like individual twigs, mullions and balcony railings are visual.
- `drive` integrated every tick using the player physics on a clear road with steering and pedal inputs supplied by the AI. All districts were visited. It crossed the summit at 3,127.14 simulated seconds with zero resets or discontinuities. Longest measured jump was 96.72 m. It returned through km 0 at 6,228.01 s with the finish intact. The 200.08 km recorded wheel path includes deviations from the surveyed line.
- `gps` checked destination locks, selection, save reload, landmark discovery, travel to two districts, the small layout and isolation from Grand Tour. `flow` checked all forks, fractional reset before the line, avalanche restoration, results, exploration, separate saves and 33-car restoration with one rival already finished. `controls` covered simulated controller inputs, braking, rear, cockpit, disconnect, order and collision warnings. Discovery notices no longer overwrite impacts.
- `signals` held a sedan at 8,376.52 m through second 29, moved on green at second 30 and crossed by second 33. `incidents` checked 0.123 m lift, 3.59 rad/s spin, fire and four active sounds for the civilian impact, no rival or player damage, persistence, mute and three recoveries. `motion` measured blur strengths of 0 at rest and 31 m/s, 0.0292 at 61 m/s and 0.0610 at 88 m/s. Pause and reduced motion returned it to zero.
- `layout` found no clipped setup controls or HUD overlaps at 640×360 through 2560×1080. At 1024×560 the two-view test measured p50/p95/p99 of 16.5/19.0/27.5 ms. At 1280×720 it measured 16.5/19.3/20.3 ms. Both used 246 calls and 620,616 triangles. This exercises scissored rendering only. The World route remains single-player.
- `node tools/file-qa.js` passed direct file play and autosave. `node tools/cache-qa.js` tested a v56 upgrade and a fresh v57 install. Both loaded the garage and World offline with 53 cache entries. Browser checks used local Three.js r128. These tests do not establish CDN availability, physical phone/controller behavior or separate-network multiplayer. No release, database changes or commits.
- `survey` found zero issues across 518 camera placements and checked the lookout. `particles` inspected five animation poses per site. Counts summed across poses were 2,699 at the dust vortex, 719 at the falls, 455 in Kyoto, 3,840 in the snow, 1,500 in the mist and 1,595 above the cloud layer. After relocation to Dubai the same particle sets were empty. The avalanche body and powder appeared and cleared together. The browser harness treats page exceptions, console errors and WebGL or Three.js warnings as failures. None were recorded in the passing World runs.

### Traffic and racing

- `node tools/world-field-qa.js race` reproduces the long numerical race with 33 computer drivers and live traffic. Before the final lane change, 33/33 finished in 4,746.51–5,142.98 simulated seconds, with two recoveries. Its low pace near Paris exposed rivals aiming too close to the centre of the two outbound lanes. They now aim for separate lanes and hold their passing lane.
- `node tools/world-field-qa.js` tests 88 seconds of the two congested sections with four extra vans. On the approach, median progress relative to the front start went from 1,071 to 1,651 m and the leader from 1,156 to 4,526 m. In Paris the median went from 999 to 1,377 m and the leader from 1,215 to 3,629 m. Samples below 6 m/s fell from 96 to 59 in Paris. Neither pack needed a reset or recovery. The isolated passing case clears a van without contact. The packed fields still rub and collide. Impact callbacks over 3 m/s went from 46 to 44 on approach and from 0 to 12 in Paris. A crash can generate more than one callback. The final lane change was retested in the two packed sectors, a live 33-car Dubai drive and the clear-road round trip.

### Intel UHD frame times

Microsoft Edge 159.0.4402.78, 1280×720, Core i3-1005G1, `ANGLE (Intel, Intel(R) UHD Graphics (0x00008A56) Direct3D11 vs_5_0 ps_5_0, D3D11)`. Playwright ran the game locally with Three.js r128. These are intervals between completed game frames including cockpit, mirrors, terrain streaming, traffic, shadows when enabled, effects and simulation. Times are in ms. Calls and triangles are per-frame maxima. Averages use elapsed frame time. A short sample can round slightly above 60 Hz.

**Grand Tour start** — `WORLD_FRAMES=260 node tools/world-qa.js tiers`. Thirty warmup frames for each setting, then 260 frames with the player stationary as the 32 rivals leave the grid. Shadow maps were enabled. Build is the initial synchronous stream and render call, outside the frame sample.

| Tier | fps | p50/p95/p99 | Worst | Calls | Triangles | Build |
|---|---:|---:|---:|---:|---:|---:|
| Auto | 59.8 | 16.7/16.9/17.2 | 32.9 | 226 | 460806 | 25 |
| Low | 60.1 | 16.6/17.0/17.3 | 18.0 | 226 | 460806 | 19 |
| Medium | 56.8 | 16.7/18.0/49.9 | 50.1 | 280 | 661532 | 52 |
| High | 36.8 | 33.1/35.1/50.2 | 66.8 | 308 | 793672 | 152 |
| Epic | 22.1 | 35.2/66.8/83.4 | 682.5 | 352 | 1392837 | 2039 |
| Ultra | 20.4 | 33.5/99.8/333.5 | 599.1 | 383 | 1266237 | 67 |

**Continuous driving** — `moving` with live traffic, then `city-grid` with 32 rivals and live traffic in Dubai. Each sector covers at least 750 m. Cold is the largest interval in the first eight draws including relocation and setup. The other times exclude those eight draws. Sectors start at the metre marks shown.

| Auto | Frames | fps | p50/p95/p99 | Worst | Calls | Triangles | Cold |
|---|---:|---:|---:|---:|---:|---:|---:|
| 380 | 814 | 58.9 | 16.7/17.2/33.3 | 66.6 | 220 | 478781 | 149.9 |
| 4180 | 789 | 60.0 | 16.7/16.9/17.2 | 33.2 | 193 | 372134 | 499.4 |
| 7820 | 1238 | 58.7 | 16.7/17.2/33.3 | 85.6 | 387 | 533060 | 632.7 |
| 79000 | 541 | 55.4 | 16.7/33.0/50.0 | 83.2 | 215 | 672168 | 899.1 |
| 128440 | 974 | 59.4 | 16.6/17.1/32.0 | 49.9 | 309 | 1024182 | 799.3 |
| 179200 | 628 | 59.1 | 16.7/17.2/33.2 | 49.8 | 250 | 472288 | 1082.3 |
| 184260 | 916 | 59.3 | 16.6/17.0/18.3 | 99.9 | 174 | 660210 | 432.9 |
| 7820, Tour | 1429 | 57.0 | 16.7/17.7/33.7 | 66.6 | 373 | 510856 | 1032.2 |

| Medium | Frames | fps | p50/p95/p99 | Worst | Calls | Triangles | Cold |
|---|---:|---:|---:|---:|---:|---:|---:|
| 7820 | 976 | 55.7 | 16.7/33.3/49.2 | 67.2 | 369 | 527258 | 1082.1 |
| 79000 | 552 | 55.9 | 16.7/33.2/35.3 | 50.0 | 222 | 677562 | 1198.8 |
| 128440 | 831 | 58.0 | 16.6/17.9/33.9 | 50.1 | 284 | 688974 | 1298.8 |
| 195800 | 594 | 59.4 | 16.7/17.0/33.1 | 33.5 | 131 | 366824 | 582.7 |

Medium used `WORLD_QUALITY=Medium` and `WORLD_STATIONS=7820,79000,128440,195800` for Dubai, redwoods, Paris and the final spiral.

**Stationary cockpit** — `perf` with player only and then with the Grand Tour field simulated. Only the player moves between stations. Twenty warmup frames then 100 timed draws per position. The harness uses index floor(0.99 × 100) for p99, the slowest frame of these short runs. The first glacier run with rivals had p50/p95/p99 of 16.7/66.8/183.2 ms. This table shows the complete repeat with mean fps logging added.

| Metres | Solo fps | Solo p50/p95/p99 | Calls | Triangles | Tour fps | Tour p50/p95/p99 | Calls | Triangles |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 0 | 60.1 | 16.7/16.8/16.9 | 165 | 415733 | 59.4 | 16.7/17.1/33.2 | 236 | 488769 |
| 4300 | 60.1 | 16.7/16.8/17.5 | 164 | 354049 | 58.3 | 16.6/17.1/33.4 | 164 | 354049 |
| 8360 | 56.7 | 16.7/33.2/49.7 | 297 | 469602 | 60.0 | 16.6/16.9/17.1 | 306 | 471760 |
| 82000 | 60.1 | 16.6/16.8/17.1 | 152 | 514570 | 57.7 | 16.7/17.1/33.5 | 152 | 514578 |
| 128500 | 60.1 | 16.7/16.8/16.9 | 209 | 425818 | 58.9 | 16.7/17.0/33.3 | 209 | 425818 |
| 180700 | 60.0 | 16.6/17.1/19.4 | 155 | 367404 | 57.8 | 16.7/17.5/33.4 | 155 | 367404 |
| 184700 | 59.5 | 16.7/16.9/32.7 | 118 | 321126 | 53.6 | 16.7/33.3/50.0 | 118 | 326886 |

**What changed and where it can still hitch**

- The packed Dubai run initially averaged 40.8 fps and the instrumented repeat averaged 46.8 fps with 272 capped draws. A long first World load could trigger the 30 Hz cap. Auto now checks the median before applying an immediate cap on a cold World sample. Consistently slow frames still trigger fallback. The final 57.0 fps run had no capped draws or recoveries. Measured p50/p95/p99 were 5.9/10.9/17.0 ms for simulation and 5.0/11.9/16.6 ms for render submission. Submission measures CPU time in the render call. The frame table includes the actual display intervals. The tier and Free Roam driving sweeps preceded that last adjustment. The packed Tour and final stationary sweep followed it.
- The test PC has about 3.75 GiB of usable RAM. A separate repeated relocation stress run dropped as low as 21.1 fps in a 100-frame window with a 449.3 ms worst frame across all stations. These stalls did not recur in the final stationary sweep. Rapid changes of district can still hitch. The large cold intervals include the work of explicitly moving the field or player and loading new geometry. Continuous play also missed some refreshes. Use Auto or Low on this GPU. Medium met the mean frame-rate target in the four sampled drives. High, Epic and Ultra exceeded this GPU's frame budget, and Ultra reduced quality during its sample.

## Around the World | v56 Phase 1 local playtest

Use Single Player → Around the World → Solo → Explore or select AI → Start race. Check the first few seconds, the straight crossing and traffic through the first five signals. The bridge district starts at 3.90 km, the glass towers at 7.68 km and Opera Square at 10.00 km. Try a lamp, then a building, then a civilian and a rival. Watch the speed, damage and steering after each impact. Please give feedback before Phase 2.

**Scope and saves**. The route remains 120.0 km with 16 alternatives. Revision 4 rejects incompatible earlier coordinates. The game asks before a new drive replaces the existing slot. Solo and AI saves are separate. Simulation compatibility is apex25 and the cache is apex-v56. The extra racer belongs only to the World grid. Circuit dimensions, 120 Hz stepping and nine-float network states stay intact. No release or database work.

### Visual review

Playwright on Edge at 1280 × 720, with each full pass in `%TEMP%\apex-qa\world\phase1-N`. Use `node tools/world-qa.js phase1 N` for a new set. The local `phase1-review.html` contains the seventh pass. Traffic and collision positions in the stills are staged so each pass can be compared. Live traffic was tested separately.

| Pass | Finding | Change checked in the following capture |
| --- | --- | --- |
| 1 | The road grain read better, but freight appeared sunk into the deck. Pale towers hid the landmark and the beach looked empty. | Rebased cargo, added coast villas and the timing stripe, differentiated the skyline with rounded and terraced glass towers. |
| 2 | The spire met the GPS panel. The pale pavement and bare plaza made it hard to judge depth. | Shifted the landmark sightline. Added planted borders, entrances, shade canopies and lower-contrast paving. |
| 3 | The tip was cropped, some bridge brackets appeared disconnected and a struck lamp vanished. | Opened the sightline on entry, removed the hanging pieces, added a short tipping animation and improved impact feedback. |
| 4 | The tower blocked the car, the lamp tipped and the second impact came from a separate planter. Palm edges were jagged and ridges were too angular. | Replaced dense leaf geometry with filtered, alpha-tested fronds. Smoothed the indexed ridges and stitched distant tiles to four-metre borders. |
| 5 | The stepped spire was still lost in haze. The repeated villas needed variety. | Kept the landmark visible farther away, revised glass haze, added roof detail, tinted stucco and striped parasols. Separated tinted materials after a Three r128 instancing error in the startup camera check. |
| 6 | At the city entrance the pole crossed the speed text and two signs competed for one anchor. The packed city field averaged 43.5 fps. | Offset the panel and consolidated the name and speed. Batched paired lamps and distant wheels, retained near wheel motion, simplified distant balcony bands. |
| 7 | Reviewed all 13 frames including both traffic directions, city limit, both light phases, freight, impact and breakage. The sign is readable. The spire is left of the GPS on approach. | The staged bridge shot fell from 141 to 113 draws and the red junction from 233 to 205. Repeated glass modules, angular foliage and sparse shoulders remain visible. The player's visual verdict is pending. |

Materials use original runtime-generated data and canvas textures, including packed aggregate, bump and roughness, repair lines, glazing, fronds and signs. No downloaded imagery is shipped. Design references supplied for study include the [coast](https://commons.wikimedia.org/wiki/File:Highway_1_Big_Sur_California.jpg), [suspension bridge](https://commons.wikimedia.org/wiki/File:Akashi_Kaikyo_Bridge_Maiko_Hyogo_Japan_%2819175872663%29.jpg), [skyline](https://commons.wikimedia.org/wiki/File:Dubai_Skyline_mit_Burj_Khalifa_%2818241030269%29.jpg) and [truck](https://commons.wikimedia.org/wiki/File:Semi_Truck.jpg). There are no new third-party assets to redistribute.

### Route, contact and compatibility

- `node tools/world-geometry-qa.js` inspected 634 cells, 854 terrain tiles, 146,457 unique edge samples, 40,126 road intervals, 143,610 instance anchors across three detail levels and 1,148 moving poses. The final scan processed 91,531,380 triangles with zero missing pavement samples, floating anchors or intersections with the road clearance prisms. This covers surveyed geometry and sampled motion. It does not certify every particle, lens or transient effect.
- The path test measured 1,048,576 forward combinations within 0.000005 m of 120,000 m. The city is at 26 m with zero banking, four T junctions and one four-way node. Steering arcs connect perpendicular straights. Clear sunrise precedes the straight 4.04–6.94 km bridge deck. Two-way sections and divided sections have distinct widths, with tapers at transitions and extra room on the summit terrace.
- `drive` advanced every clear-road physics tick, reached all 19 districts, finished in 1,982.83 s with no resets or discontinuities, showed the summit and results, then returned through km 0 at 3,929.34 s with the recorded finish intact. `events` drove all 16 alternatives both ways, idled for ten minutes at the jetty and checked invalid saves, storage failure, avalanche timing and overtake order. `survey` checked 358 camera positions with no findings and checked summit parking.
- `signals` held a civilian at 8,376.52 m on red through second 29. It moved on green at second 30 and crossed 8,400 m by second 33. The racing driver is free to proceed. Eight civilian types include a 16.48 m, 22.4 t box lorry built as one rigid body. On Low up to seven near rigs retain independent wheels out to 80 m. Mid detail extends to 245 m.
- `incidents` and the numerical tests check civilian-only dents, mass, spin, vertical motion, fire and wreck recovery. A sedan reached full damage, 0.123 m lift and 3.59 rad/s of spin. A rival took no damage, lift or fire. A 28 m/s tower hit rebounded to −8.03 m/s in the screenshot scenario. Prop contact uses oriented footprints with height bounds, so ornate façades and tree canopies are approximate. Both posts of a broken gantry clear together. Viaduct rendering and collision share the lower-road clearance rule.
- Terminal speeds on +18%, flat and −18% grades were 75.6, 82.1 and 88.3 m/s respectively. A crest produced airborne flight, suspension landing and feedback. Shallow water dragged and splashed before deep-water recovery. Water, rail and cliff incidents left the race and save usable.
- An earlier v56 numerical field simulation with live traffic and an AI driver in the player's place finished 33/33 in 2,494.99–2,857.26 s. Contacts and recoveries occurred, including near the bridge entrance. The shoulder check now looks ahead for a narrowing or rail. A focused passing test cleared the van without touching it or stopping. The complete field simulation predates the final lane and scenery tuning. Clean passes in every encounter remain unproven.
- `flow` restored Solo, summit, exploration, active avalanche and 33-car saves including a finished rival, plus return to Classic. `controls` checked simulated gamepad steering, braking, rear view, cockpit, disconnection, impact messaging and order. `layout` found no flagged controls at widths 640, 844, 1,024, 1,366 and 2,560. Split measurements below exercise two scissored views. The World menu is single-player only.
- `APEX_GPU=1 node --test --test-concurrency=1 tests/*.test.js` passed 111/111 in 275.64 s with no skipped tests. The local coordinator and separate Edge peers covered room join, badges, realtime resubscription, automatic recovery from a mid-race PeerJS disconnect, results and rematch. The five-second loopback received 594 of 594 packets with zero rejects. No hosted database migration was applied.
- `node tools/file-qa.js` passed direct World and circuit launch, autosave, settings migration and restart. `node tools/cache-qa.js` upgraded a local copy of v55 and independently installed v56 with 53 assets and a working offline garage in both cases. These checks supplied Three.js r128 from the local QA dependencies. They do not measure CDN reachability. Browser QA used disposable profiles. Physical touch, gyro, controller hardware and cross-network play were not tested.

### Full-frame performance

Playwright ran on Microsoft Edge 159.0.4402.78, Intel Core i3-1005G1 at 1.20 GHz, `ANGLE (Intel, Intel(R) UHD Graphics (0x00008A56) Direct3D11 vs_5_0 ps_5_0, D3D11)`. World traces used a 1280 × 720 viewport, the cockpit mirror and active shadows. Intervals include frames with mirror refreshes and shadow draws at their normal cadence. There is no claim of fixed 60 Hz.

**Packed Dubai drive**. `node tools/world-qa.js city-grid` puts a full moving grid near 7.82 km and uses the normal 120 Hz controllers with civilian traffic. The following are two individual runs on the same course. FPS covers warm drawn frames. The cold column is the worst of the first eight intervals after placing the field. Counts are peaks.

| City run | Warm frames | fps | p50 / p95 / p99 / max ms | Cold ms | Calls | Triangles |
| --- | ---: | ---: | --- | ---: | ---: | ---: |
| Before traffic and balcony changes | 1,747 | 43.5 | 16.7 / 33.5 / 49.7 / 133.2 | 1,099.2 | 518 | 620,822 |
| Final v56 | 1,878 | 46.8 | 16.7 / 33.4 / 50.0 / 147.1 | 898.7 | 399 | 583,622 |

The player advanced 750.09 m in both runs. The 33 racers occupied stations 8,226.97 to 9,255.86 m at the end with zero recoveries and no racer damage. Auto met the 45 fps average on the second run. Long frames remain visible. This short test does not establish a 45 fps minimum or sustained performance on all presets.

**AI grid by quality**. `WORLD_FRAMES=240` and `node tools/world-qa.js tiers` measured 240 frames after 30 warm-up frames per preset. These v56 captures preceded the final skyline, culling and fleet changes. The car stayed on the starting grid as rivals drove away. Build covers the explicit first stream and render after applying the preset. It excludes page and garage loading. Draw and triangle pairs are median and peak.

| Preset | fps | p50 / p95 / p99 / max ms | Build ms | Calls | Triangles |
| --- | ---: | --- | ---: | --- | --- |
| Auto | 56.1 | 16.7 / 33.1 / 33.6 / 33.8 | 15 | 158 / 256 | 367,882 / 537,490 |
| Low | 59.1 | 16.6 / 17.1 / 33.2 / 33.4 | 26 | 158 / 250 | 367,882 / 537,468 |
| Medium | 58.6 | 16.7 / 17.4 / 33.2 / 34.8 | 100 | 195 / 317 | 480,542 / 721,456 |
| High | 26.5 | 33.4 / 66.4 / 99.9 / 149.9 | 131 | 254 / 338 | 708,456 / 911,458 |
| Epic | 27.9 | 33.3 / 50.6 / 66.7 / 699.9 | 2,014 | 348 / 385 | 1,150,853 / 1,240,041 |
| Ultra | 28.4 | 33.4 / 51.4 / 66.8 / 133.1 | 120 | 296 / 441 | 1,013,468 / 1,327,239 |

**Auto moving and two-view checks**. Six Solo `moving` windows, each at least 750 m, plus the two-view portion of `layout`. The first eight intervals are separated from moving percentiles. Two-view measurements exclude five warm-up frames. Peak calls and triangles cover both views together. These are v56 development samples before the last traffic batching change.

| Window | Frames | p50 / p95 / p99 / max ms | Cold max ms | Peak calls | Peak triangles |
| --- | ---: | --- | ---: | ---: | ---: |
| Coast 380 m | 788 | 16.7 / 18.1 / 33.6 / 50.0 | 166.6 | 300 | 579,897 |
| Bridge 4,180 m | 994 | 16.7 / 17.0 / 33.3 / 150.5 | 366.2 | 309 | 442,990 |
| Dubai 7,820 m | 2,263 | 16.7 / 32.6 / 33.8 / 83.5 | 815.8 | 620 | 700,688 |
| Grove 53,500 m | 675 | 16.7 / 17.0 / 17.5 / 33.4 | 466.1 | 299 | 1,306,716 |
| Viaduct 99,200 m | 610 | 16.7 / 18.9 / 33.5 / 49.9 | 1,248.7 | 324 | 701,466 |
| Avalanche 110,480 m | 720 | 16.7 / 33.3 / 51.6 / 153.4 | 1,182.1 | 196 | 545,328 |
| Two views, 1,024 wide | 120 | 16.8 / 25.6 / 36.4 / 45.1 | — | 319 | 853,558 |
| Two views, 1,280 wide | 120 | 16.4 / 19.0 / 24.2 / 24.5 | — | 316 | 824,012 |

**Location stress**. `perf` sampled 100 draws after 20 warm-up draws at each station, with the player repositioned and the AI state carried forward. The p99 estimator here selects the maximum of 100. This earlier v56 test caught a 366.5 ms bridge stall and 30 Hz Auto fallback after abrupt map jumps. The packed drive above is a separate continuous measurement.

| Station | Solo p50 / p95 / p99 ms | Solo peak calls / triangles | AI p50 / p95 / p99 ms | AI peak calls / triangles |
| --- | --- | --- | --- | --- |
| 0 | 16.7 / 17.3 / 32.0 | 199 / 488,343 | 16.7 / 33.6 / 50.0 | 278 / 563,851 |
| 4,300 | 16.7 / 33.3 / 66.7 | 264 / 421,090 | 16.7 / 83.3 / 366.5 | 264 / 419,812 |
| 8,360 | 16.7 / 33.3 / 33.7 | 441 / 577,788 | 33.3 / 50.1 / 67.0 | 454 / 579,730 |
| 55,000 | 16.7 / 17.0 / 33.3 | 215 / 635,288 | 33.3 / 33.4 / 47.8 | 215 / 635,740 |
| 100,700 | 16.7 / 33.3 / 50.0 | 166 / 433,040 | 33.3 / 49.6 / 49.9 | 166 / 433,040 |
| 110,920 | 16.6 / 16.8 / 17.7 | 117 / 429,738 | 33.3 / 49.6 / 50.0 | 117 / 438,874 |

**Phase 1 is ready for a local playtest.** Phase 2 remains pending. Earlier v53–v55 records below describe older builds.

## Around the World | v53 local checks

The globe in Single Player opens an original point-to-point route from Palm Beach to Crown Peak. Six side roads leave the 120 km route at 8, 24, 41, 62, 69 and 82 km. They return to their own junction. The timer runs on a side trip. Official course distance follows the three-dimensional centreline. Driven distance follows the vehicle. The route remains outside the twelve circuit IDs, network map list, driver lap records and leaderboards. The code generates its own meshes, markings and sound effects. No reference photos are bundled.

### Road first

- [x] `node --test tests/world.test.js` measured the centreline from the original four-metre segments and again by subdividing them at one-metre intervals. Both agreed with 120,000 m within 1 mm. The grid and stopping area are outside that distance. The highest absolute grade measured 9.422%. The only main-road crossover has about 86 m between decks near km 99.8 and 101.16.
- [x] Dry-road `tools/grid-sim.js` ran the 32-car field at 120 Hz on Redline. All finished between 1,552.07 and 1,576.59 seconds with three contacts and no resets. Separate solo runs with each of the 24 vehicle profiles and the same AI inputs finished in 1,552.07 seconds without resets or impacts. The game shares its core acceleration, grip and braking model across cars.
- [x] All 24 profiles launched on the steepest grade. Downhill braking from 40 m/s to below 1 m/s on that grade took 16.44, 18.88 and 23.30 m respectively at 100%, 86% and 68% braking effectiveness. Recovery tests covered a car approaching from behind, both viaduct levels and a point just short of the summit.
- [x] `node tools/world-geometry-qa.js` sampled five lateral positions at all 30,907 cross sections, including the approach, runoff and branches. The first scan found overhanging trees, end stops and rock intrusions, including at Steam Fields. After corrections, 518 cells and 2,648,187 static triangles yielded zero missing pavement samples and zero intrusions in the 0.12–5.6 m clearance interval. Separate tests check water level and road height. This is a discrete survey. It cannot establish that every visible detail is perfectly aligned from every possible angle.

### Browser runs

Serve the project root with `python -m http.server 8000 --bind 127.0.0.1`. The browser scripts use Playwright Core, Three r128 and the executable specified in APEX_BROWSER. Run `node tools/world-qa.js` with the indicated mode. Captures go to the system temporary folder under `apex-qa/world`.

- [x] `drive` ran a complete 32-car browser race and return trip with a steering controller at 120 Hz and sampled renders at kilometre posts. The repeat run finished 13th in 26:58.200 and recorded 120.068 km of vehicle travel. All 19 districts registered. There were no resets, route jumps or civilian cars in excluded districts during the outbound drive. The return crossed station zero facing downhill without changing the completed result or repeating the slide.
- [x] `flow` checked stored map preferences, split exclusion, Follow Driver, both ends of every branch, the 38 km readout at Mirror Lake Jetty, uphill recovery, reloads during powder and at the result, continued exploration, a 32-car reload after one rival finished, independent saves, and a switch to Classic. Reload comparisons include the vehicle coordinates, RNG states, simulation time, finishing order and civilian positions.
- [x] `layout` examined the picker and race setup at 640×360, 844×390, 1024×560, 1366×768 and 2560×1080. Playwright CLI drove the local picker, start, finish and downhill return. The first screenshot survey exposed visible hillside undersides at bridge landings. The updated geometry wraps the land into abutments.
- [x] `survey` sampled both chase and cockpit camera heights at every kilometre plus boundaries, bridge and tunnel ends and landmarks. All 356 camera samples cleared the road and were within the gallery height. This complements visual review of the rendered frames.

- [x] `events` drove along all six spurs at about 12 m/s and used recovery to face the return leg. It verified a ten-minute stop at the jetty, an AI overtake while parked at the pier, preservation of the prior save on write failure, rejection of damaged JSON or incompatible versions, and reloading on each deck of the crossover. In a muted low-quality 77 m/s approach, the snow changed to powder and cleared in both camera modes. The slide did not retrigger after reset.
- [x] `controls` fed synthetic gamepad inputs to the live world. Acceleration, steering, braking, rear view, cockpit and disconnect passed. Contact at a closing speed of 45 m/s against a city car generated traffic feedback and left the standings unchanged. The powder cloud also reached a stationary car on the bridge.

### Regression coverage

- [x] `node --test tests/*.test.js` passed all 98 tests, including the local two-browser multiplayer case with reconnect and rematch. The last visual refinements at the quay, beach and river were checked separately with the geometry and browser surveys.
- [x] `node tools/file-qa.js` loaded the world from disk, accelerated and saved a solo drive. Classic, restart, Marina Bay and four other venues passed. `node tools/cache-qa.js` checked cache v53 and offline start. The local tests used Three.js r128 via APEX_LOCAL_THREE. Simulation compatibility moved to apex22. No network fields or database schema changed.
- [x] `node tools/vehicle-controls-qa.js`, `node tools/results-qa.js` and `node tools/recovery-qa.js` passed separately. A record history assertion in recovery initially failed under load and passed in isolation. The checks include touch, simulated orientation, split screen, mirrors, spectator fallback and a graphics context loss.
- [ ] Physical mobile devices, real gamepads and cross-network multiplayer were unavailable for verification. This was a local test with a local coordinator. No production accounts, release or database writes were required.

### Frame measurements

Edge 159.0.4402.78 reported ANGLE Intel UHD Graphics 0x00008A56, Direct3D 11. These local 1280×720 cockpit measurements include rendering the mirrors and shadows. Automatic quality settled at level 0. `perf` used 100 warm frame intervals per location. AI measurements away from the grid have the rivals simulated outside camera range. Times are milliseconds.

| Scene | p50 | p95 | p99 | Peak calls |
| --- | ---: | ---: | ---: | ---: |
| Solo beach | 16.7 | 16.7 | 16.8 | 72 |
| AI start | 16.7 | 16.9 | 17.7 | 181 |
| Solo grove | 16.7 | 16.9 | 18.3 | 143 |
| AI grove | 16.7 | 16.9 | 33.4 | 143 |
| Solo viaduct | 16.7 | 16.8 | 16.9 | 145 |
| AI viaduct | 16.7 | 16.8 | 17.1 | 145 |
| Solo avalanche approach | 16.6 | 17.0 | 17.2 | 97 |
| AI avalanche approach | 16.7 | 17.0 | 17.9 | 97 |

The table shows the final run. With this percentile index and 100 samples, p99 is the largest warm interval. An earlier run included a 316.4 ms frame on the AI grid. The repeat measurement did not reproduce that stall. The highest count in the final run was 300,414 triangles at the AI start. Geometry counts ranged from 67 to 139 in Solo and 211 to 278 with rivals. Textures stayed at 13 and 33 respectively. The longer race accumulated additional sign and vehicle textures and reached the beach again with 157 geometries and 58 textures.

The first moving survey saw a 150.1 ms outlier in the grove. The loader now prepares the starting area before countdown. Forest cells use half the ordinary section length, and the renderer preloads one extra distant section per frame. The following `moving` runs each covered 750 m of continuous driving with cockpit mirrors. The first eight frames after forced relocation were measured separately. Individual spikes still exceed both frame targets.

| Stretch | Frames | p50 | p95 | p99 | Max | Cold max | Peak cells | Peak calls |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Grove | 646 | 16.6 | 16.8 | 17.2 | 33.4 | 233.1 | 23 | 152 |
| Viaduct | 666 | 16.7 | 16.8 | 17.5 | 49.8 | 133.2 | 32 | 186 |
| Avalanche | 763 | 16.7 | 16.9 | 33.2 | 149.8 | 149.8 | 11 | 103 |

## Ranked laps, Classic nights and competitive AI | v52 local checks

### Records and race setup

- [x] `node tools/driver-db-qa.js` passed on disposable PostgreSQL. The new [migration](supabase/migrations/20261230060356_ranked_laps_and_driver_names.sql) preserves existing personal bests and tie timestamps. It ranks distinct millisecond times from the same driver on each circuit. Duplicate uploads keep one row. Each account retains its best 50 distinct times per circuit. The public list shows 50 positions plus the signed-in driver's personal best if it falls outside the list.
- [x] Ismail Studio held P1 and P2 at 33.442 and 33.600 seconds in all 12 database fixtures. The local browser test showed both rows for the same account and kept the P1 personal best. Earlier versions discarded slower laps, so the migration has no second lap to recover from a best-only save.
- [x] Duplicate names are checked in PostgreSQL across case, spacing, compatibility forms and invisible separators. The earliest account keeps a conflicting custom name. Other duplicates and old Racer placeholders receive an unused Racer number. New accounts get a random four-digit number on first sync, with longer numbers if the pool fills. A rejected edit restores the saved identity while laps and paints still sync. Rooms read the registered name.
- [x] `node tools/driver-qa.js` used simulated Google sessions with local PostgreSQL. Guest imports, split-screen laps, both leaderboard positions, duplicate-name feedback, offline retry, sign-out, profile, paint and camera checks passed. The driver unit tests also cover an unsynced pre-upgrade guest lap followed by a faster finish.
- [x] `node tools/conditions-qa.js menu` and `node tools/classic-qa.js` covered keyboard, mouse, touch emulation, direct numeric input and lap buttons from 640×360 to 2560×1080, including 1024×560 split. Spa Francorchamps retains the `spa` ID. The longer name fits in the circuit list, garage, profile and leaderboard, including the compact rail. The track banner also uses the full name.
- [x] Classic has 64 lamps in night and night rain. Every asphalt vertex had a positive fixture value with a minimum of 0.577. Switching to sunny removed the light pass. Front lock at rest increased from 0.42 to 0.58 rad, with straight rear wheels. Local and remote vehicles share the visual steering curve. Original driving physics passed the 24-car regression.
- [x] `node tools/file-qa.js` passed local driving, restart and map changes. `node tools/cache-qa.js` verified an upgrade from v51 and a fresh v52 install, each with 46 cached files and a working offline garage.

### AI training and race results

`node tools/train-ai.js` ran an offline coordinate search over 879 candidate setups on the 12 circuits. Each candidate drove a standing lap and a flying lap. The search rejected resets, off-track samples and impacts above 3 m/s. The score combines total time and best lap. The fitted values control corner targets, braking points, line width, steering and look-ahead. The top three levels use the player's power setting and the same 120 Hz driving function, with difficulty expressed through inputs. No player-gap boost is used.

`node tests/grid.test.js` ran 60 seeded one-lap grids with 32 cars each. All 1,920 entries finished without a reset. The winner, tenth-place finisher and median lap improved at each tier on each circuit. Across 36 upgraded fields, winning times fell 7.6–21.3% versus `5a9c0ba` with a mean reduction of 14.4%. Median lap times fell 15.5% on average. The Monaco wet test crossed 64 grip transitions.

Times below are in seconds. The first four time columns include a standing start. The final column is the best solo Overdrive lap in a two-lap run.

| Circuit | Apex | Redline | Overdrive | Previous Overdrive | Flying |
|---|---:|---:|---:|---:|---:|
| Classic | 37.74 | 35.78 | 34.62 | 39.17 | 32.07 |
| Monte Carlo | 60.93 | 58.32 | 57.13 | 66.07 | 54.48 |
| Nürburgring 24h | 401.25 | 383.92 | 370.31 | 444.11 | 367.55 |
| Spa Francorchamps | 107.73 | 103.72 | 101.47 | 110.73 | 98.72 |
| Silverstone | 92.62 | 88.82 | 86.37 | 97.03 | 83.85 |
| Suzuka | 92.82 | 88.93 | 86.32 | 107.51 | 83.61 |
| Interlagos | 70.16 | 67.40 | 65.98 | 77.94 | 63.29 |
| COTA | 91.96 | 88.34 | 86.13 | 103.61 | 83.47 |
| Marina Bay | 86.33 | 83.02 | 80.87 | 94.42 | 78.17 |
| Bahrain | 86.97 | 84.02 | 82.23 | 94.31 | 79.44 |
| Sepang | 91.53 | 88.08 | 86.68 | 93.86 | 83.95 |
| Shanghai | 89.82 | 86.42 | 84.77 | 98.73 | 82.16 |

`node tools/ai-duels.js` started the old full-power reference driver on pole. Each upgraded tier started second and won on every circuit over two laps. Overdrive recorded zero impacts above 3 m/s in the duels. Apex recorded 31 and Redline 16. The benchmark uses simulated drivers. Human win rates are unknown.

In the 32-car grids, longer braking gaps when surrounded reduced pileups. Classic and Sepang keep a shorter gap based on the traffic trials. The combined number of impacts above 3 m/s fell from 3,278 to 1,182 across the three upgraded tiers. Nürburgring impacts fell from 432 to 123. Marina Bay recorded 231 compared with 220 previously. Occasional contact and off-track excursions remain in traffic. Across the 12 fields per tier, 83 Apex, 107 Redline and 135 Overdrive drivers made a defensive move. Solo qualifying runs had zero off-track samples and zero measured impacts.

### Regression and frame times

- [x] `node --test --test-concurrency=1 tests/*.test.js` with `APEX_GPU=1 APEX_EV_TEST=1 APEX_E2E_TRACK=classic` passed 90/90 with no skips in 221.99 s.
- [x] Local coordinator and two Edge clients covered Classic night rain, Spa Francorchamps on both clients, 50 laps, rejected 51, guest lock, roster, ready state, controls, weather, vehicle swaps, disconnect and missing event recovery, results, rematch and kick. Solo and split both started 50-lap races. Loopback delivered 576/576 updates at 115.2 Hz. Concurrent clients sent 111 and 105 updates/s. Both averaged 56 FPS. Host p50/p95/p99 were 16.7/32.9/50.3 ms. Guest p50/p95/p99 were 16.7/18.9/83.3 ms.
- [x] Timed the numerical simulation across all 12 circuits with 32 Overdrive cars, alternating baseline and current code. Three runs per track with 1,800 steps each, discarding the first 360, gave 51,840 timed 120 Hz steps per version. Aggregate p50/p95/p99 were 0.1025/0.2292/0.3974 ms before and 0.1049/0.2361/0.4074 ms after. Some tails were higher, including Classic p99 at 0.71 ms versus 0.56 ms. These are CPU times for the race loop alone.

Full frames in Edge on Intel UHD Graphics (0x00008A56, D3D11) via `APEX_WEATHER=night` and `node tools/circuit-frames.js classic bahrain`. Warm cockpit views at 1280×720, Medium, mirrors and shadows enabled, LaFerrari. Percentiles are p50/p95/p99 in ms.

| Track and view | Before frames | Before FPS | Before ms | After frames | After FPS | After ms |
|---|---:|---:|---|---:|---:|---|
| Classic solo | 355 | 59.2 | 16.7/16.8/17.0 | 360 | 60.1 | 16.6/16.8/17.0 |
| Classic split, 32 cars | 289 | 47.4 | 16.7/33.2/116.2 | 331 | 55.2 | 16.6/16.9/33.3 |
| Bahrain solo | 360 | 60.1 | 16.6/16.8/17.0 | 360 | 60.1 | 16.7/16.8/17.0 |
| Bahrain split, 32 cars | 341 | 56.9 | 16.7/17.9/33.5 | 354 | 59.1 | 16.7/16.9/33.2 |

Average frame rates held or improved in these samples. Split-screen still falls short of sustained 60 FPS. Full GPU comparisons covered these two circuits only. Physical mobile devices, controllers, cross-network play and interactive Google OAuth were untested. No linked database changes or deployment were made.

## Circuit picker and rear lamps | v51 release checks

The circuit grid, host's room selector, Profile and Leaderboard use the same fixed order. Classic stays first. The next positions follow the number of distinct drivers with a saved best at release time. Nine tracks tied, so their order follows the [2021 Global F1 Fan Survey, GP importance chart](https://cdn-1.motorsportnetwork.com/survey/2021/2021-f1-global-fan-survey-motorsportnetwork.pdf#page=24). This is a snapshot. Guest laps kept only on a device are outside that count. Circuit IDs, saved indices and distances remain unchanged.

- [x] `node tools/conditions-qa.js menu` passed for mouse and keyboard at 640×360, 808×587, 1024×560, 1366×768 and 2560×1080, plus touch emulation at 640×360 and 844×390. All 12 outlines and distances fit. The final selection survived a reload. Wheel and touch gestures left the grid in place.
- [x] `node tools/driver-qa.js` exercised 180 paint combinations, split controls and profile links. All 12 leaderboard buttons opened the correct circuit and retained keyboard focus. The driver lists still support scrolling on short screens.
- [x] Playwright CLI `run-code --filename=tools/lamps-qa.js` on an open game tab checked 24 cars, sunny and night conditions, brakes on and off, and 0, 45 and 130 m. All 288 checks passed. No lamp particles appeared, each car had an independent light material at all detail levels, and the Bahrain night capture showed the Evija's rear rings without orbs.
- [x] `node --test --test-concurrency=1 tests/*.test.js` passed 87/87 with no skips in 381.4 s. Edge ran two WebRTC clients against a local coordinator on Singapore at night in rain with the new EVs, route changes, disconnect recovery, results and rematch. Host and guest sent 93 and 92 updates/s. Rendering was slower with both browsers sharing this machine, at 27 and 26 FPS with p95 frame intervals of 66.6 and 83.1 ms.
- [x] `node tools/file-qa.js` passed. `node tools/cache-qa.js` verified a v48 upgrade and a fresh v51 install, each with 46 cached resources and an offline garage.
- [x] `node tools/driver-db-qa.js` passed in disposable PostgreSQL. The linked production push applied only [20261229120000](supabase/migrations/20261229120000_electric_hypercars.sql). Migration history and both validated constraints include the EV update. A second dry run found no pending changes.

### Bahrain night performance

`node tools/circuit-frames.js bahrain` with Evija and Nevera R on Edge, Intel UHD Graphics 0x00008A56, D3D11, Medium, 1280×720. Warm cockpit frames include mirrors and shadows. These short samples exclude loading and shader warmup.

| View | Frames | FPS | p50 ms | p95 ms | p99 ms | Draws | Triangles |
|---|---:|---:|---:|---:|---:|---:|---:|
| Solo | 360 | 60.1 | 16.7 | 16.8 | 17.2 | 82 | 278,880 |
| Split, 32 cars | 322 | 53.6 | 16.7 | 33.3 | 33.5 | 241 | 670,212 |

## Marina Bay and circuit lighting | v50 local checks

This scenery pass keeps the v49 cars, course definitions, collision boundaries, 120 Hz simulation and multiplayer protocol. Classic uses its previous environment. This pass used the `apex-v50` cache. The EV migration shipped with v51.

### What to look for

| Circuit | Changes and inspection points |
|---|---|
| Marina Bay | Look for the lit hospitality galleries, canopy and yellow pit markings at the grid. The parkway crosses the approach to the city on piers. Separate blocks, setbacks and trees frame the back straight. At 2,845 m look for Anderson Bridge and the stepped Fullerton facade. At 3,025 m look across the bay towards the three curved Sands towers and SkyPark. Follow Esplanade Drive past the paired sunshade domes. At 4,340 m look up at the Flyer's twin rims, cables and 28 capsules. |
| Shanghai | From the cockpit at 454 m, compare lit and unlit floors in the skyline. On the main straight, check the cylindrical bridge cores and pit suites. |
| Interlagos | Staggered apartment blocks have foundations down through the terrain, roof setbacks and a mix of occupied and dark rooms. Check the hill near 3,950 m and the pits. |
| Monaco | Check Portier's projecting hotel and the quayside. A tree hanging above the lower road at 2,224 m was removed by checking the terrain across the root area and embedding trunks. |
| Sepang | The projecting pit gallery now connects to garage bays and columns. Check the illuminated tower and suites, plus the lotus stand near the back straight. |
| Spa | Check the pits, timing tower, chalet and supported tree line at Eau Rouge. |
| Silverstone | Check the Wing, timing booth, supporting base and lit bridge over Hamilton Straight. |
| Nürburgring 24h | Trees now follow the bank mesh and stop at the edge between neighbouring roads. The suites, lower gallery and race-control turret have night glazing. |
| Suzuka | Check the two illuminated decks on the straight, lit wheel, bank vegetation and crossover clearance. |
| Bahrain | Look for the stacked suite lights behind the blue rings of the Sakhir tower and around the pit straight. |
| COTA | Check the pit foundations up the hill, observation deck and glazing under the red canopy. |

The waterfront uses shaped land and water meshes, raised quay edges and a camera-dependent approximation of reflections from the shore. The city shares a diffuse atlas and a separate night mask. Floor and bay offsets vary across buildings. Pit windows use a shared vertex-colour batch. No additional per-window lights or reflection passes are needed. The clear-night skyline fades later than the road. Rain retains its usual fog and view limit. Landmark dimensions and positions are visual estimates in the game's coordinate system.

### Reference study

The linked [conversation](https://chatgpt.com/c/6b33c106-a4c0-83ec-b166-c45321924a43) retained ten searches. The original image files were unavailable. One result from each search was inspected, so the precise carousel images may differ. The [2024 circuit park plan](https://storage.singaporegp.sg/web/2024/circuit-park-map/circuit-park-map.pdf?v=3#page=1) guided placement. All new geometry, textures and shading are procedural. No third-party photographs or meshes are distributed.

- The lighting study covered the [circuit from above](https://www.luxuo.com/lifestyle/luxury-itineraries-for-formula-1-singapore-2025.html), the [driver’s view](https://www.formula1.com/en/video/2023-singapore-gp-fp2-onboard-with-carlos-sainz-for-the-fastest-lap-of-friday-practice-at-the-marina-bay-circuit.1777124074927898463) and the [starting grid](https://luxury.saisoncard.co.jp/experience/detail/resio4dflf/).
- Waterfront references included [water reflections](https://www.aircharterservice.com/about-us/news-features/blog/charter-a-private-jet-to-the-singapore-grand-prix), the [Raffles Place skyline](https://4travel.jp/os_shisetsu/10452586) and the [Sands roof and towers](https://www.menslife.com/travel/top-10-samykh-krasivykh-oteley-na-planete.html).
- Architectural details came from the [Flyer rim and supports](https://you.ctrip.com/sight/singapore53/61017.html), [Esplanade roof](https://www.modlar.com/photos/9746/esplanade-theatres-on-the-bay/), [Fullerton on race night](https://www.thepeakmagazine.com.sg/lifestyle/most-luxurious-hotel-packages-f1-singapore-grand-prix-2023) and [bridge railings](https://www.trip.com/moments/detail/singapore-53-15063114/).

### Verification checklist

- [x] Compared all 20,156 stations across 12 circuits with the saved v49 input using the same course data. Track points, lengths, tangents, normals, curvature, AI lines, speed profiles, widths, boundaries, banks and heights were identical.
- [x] `node tools/conditions-qa.js matrix` rendered all 72 circuit and weather combinations at Medium. Checked weather ID, grip, floodlight fixtures, draw activity and WebGL error state. The separate lap checks below exercise the window masks.
- [x] `node tools/scenery-qa.js <directory>` captured 420 matched High views per version across the 11 non-Classic venues, including chase, cockpit and rear cameras at 960 × 540. Night, sunny and night rain all rendered. Repeated the changed venues after the final supports and planting pass. The separate local comparison gallery decoded all 840 images and passed a 360 px layout check.
- [x] `node tools/scenery-qa.js --laps` used AI inputs for the player at 120 Hz. All 27 solo laps covered 64/64 sectors with zero resets, context losses or WebGL errors over 1,139 sampled renders. All 11 venues ran at least once. Singapore and Shanghai ran Low, Medium, High, Epic, Ultra and Auto, switching between night, day and wet night across the presets. Three further swaps to Medium night settled at 154 geometries and 31 textures for Singapore, 140 and 34 for Shanghai. Checks include mask contrast, daytime removal and release of the previous canvas.
- [x] Playwright CLI `run-code --filename=tools/circuit-contact.js` passed on all 12 circuits at Low and High. Across 24 cars and 3,869,952 tyre samples, the maximum gap was 0.719 mm. No hits in the sampled paths for triangle surfaces or instanced boxes. These checks do not exhaust every possible line or object.
- [x] `node --test --test-concurrency=1 tests/*.test.js` passed 87/87, no skips, in 339.2 seconds with `APEX_EV_TEST=1`, `APEX_GPU=1` and `APEX_E2E_TRACK=singapore`. Two local Edge clients covered night rain, track changes, both pairs of new EVs, collision, reconnect, saved laps, results and rematch. Local coordinator and WebRTC probe delivered 600/600 packets with p95 latency 2.1 ms. External networks, physical devices and production authentication were outside this run.
- [x] `node tools/venue-qa.js --electric` completed 36 races and 288 car finishes across the four newer GP tracks. Checked weather, paint, duels, 32-car grids, split racing, no exhaust on EVs, one gear and retained guest records.
- [x] `file-qa.js` passed direct launch. `cache-qa.js` loaded the offline garage after both a v49 upgrade and a clean v50 install, with 46 cached entries each.
- [x] `camera-qa.js`, `results-qa.js`, `vehicle-controls-qa.js`, `garage-fit.js` and `conditions-qa.js menu` passed camera swaps, mirrors, navigation, controls, clipping and split-view coverage. Checked 640 × 360 through 2560 × 1080, 390 × 844 portrait and 1024 × 560 split.

### Night frame timings

Edge on ANGLE Intel UHD Graphics 0x00008A56, Direct3D 11. Medium at 1280 × 720. `APEX_WEATHER=night`, `APEX_CARS=evija,neverar` and `node tools/circuit-frames.js singapore shanghai`. The v49 run used `APEX_SCENERY_SOURCE` with copies of the four previous scenery scripts. The cars and renderer were identical. Includes cockpit mirrors, shadows and both split views. The harness starts on a race frame, warms up for 1.5 seconds and samples roughly six seconds. Draw calls and triangles are from the last frame and can vary with the grid and track position.

| Venue | Version | Cars | Frames | FPS | p50 ms | p95 ms | p99 ms | Draws | Tris |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Singapore | v49 | 1 | 357 | 59.6 | 16.7 | 16.8 | 17.1 | 74 | 226,632 |
| Singapore | v50 | 1 | 359 | 59.9 | 16.6 | 16.8 | 17.0 | 78 | 262,132 |
| Singapore | v49 | 32 split | 226 | 36.3 | 16.7 | 49.6 | 164.5 | 297 | 702,258 |
| Singapore | v50 | 32 split | 232 | 38.7 | 16.8 | 33.6 | 66.6 | 302 | 842,424 |
| Shanghai | v49 | 1 | 306 | 50.3 | 16.7 | 33.4 | 67.9 | 139 | 372,902 |
| Shanghai | v50 | 1 | 333 | 55.6 | 16.7 | 16.8 | 17.1 | 141 | 384,014 |
| Shanghai | v49 | 32 split | 241 | 40.3 | 16.8 | 49.7 | 83.3 | 316 | 870,966 |
| Shanghai | v50 | 32 split | 340 | 57.0 | 16.7 | 17.2 | 33.5 | 224 | 736,732 |

These short samples do not establish sustained 60 FPS. Both split runs exceeded the 33.3 ms fallback at p99. Startup and scene changes can hitch. An earlier 48-frame Singapore solo sample including startup reached 268.9 ms, and the local two-browser multiplayer test recorded a 265.9 ms frame. No browser crash or persistent freeze was observed. Conditions, driver load and camera affect the result.

## Electric hypercars | v49 local checks

The garage now has 24 cars. The four new IDs follow the existing roster. All five EVs use quiet motor audio, one forward gear, no exhaust emitters and the same arcade handling rules as the rest of the field. The network version is `apex20`. The nine snapshot fields and 120 Hz simulation are unchanged.

### Reference and model review

The new meshes are original procedural interpretations of the supplied photos and public references. No photos, manufacturer CAD or third-party meshes are bundled. The Evija, Nevera R and Fulminea use the raised wing pose. Axle offsets, some wheelbases, concept dimensions, mass distribution and gearing are estimates for the game.

- [Lotus Evija specifications](https://www.lotuscars.com/en/press/models/evija?channel=app) informed the proportions and rear tunnels.
- [Rimac Nevera R](https://www.rimac-automobili.com/NeveraR/), [dimensions](https://www.evspecs.org/tech-specs/rimac/nevera/r) and [weight](https://www.rimacofnaples.com/models/nevera-r/) informed the silhouette, side inlets and wing.
- [Aspark Owl](https://asparkcompany.com/owl/) informed the low canopy, wheelbase and arched fenders.
- [Estrema specifications](https://fulminea.com/press-release-may-13-2021/) and [design process](https://fulminea.com/design-process/) informed the Fulminea body, fin and aero panels.
- [Lamborghini Terzo Millennio](https://www.lamborghini.com/en-en/models/concept/terzo-millennio?mod=article_inline) and the supplied wheel close-ups informed the lighting, side passages and copper vanes.

- [x] `node tools/car-review.js final --rig --race` captured eight exterior angles plus cockpit and chase views. Checked axle order and wheelbase, steering, arms, brake lights, paint, exhaust outlets and detail changes in both directions. Included the Bolide and Huayra in the rig checks.
- [x] `node tools/browser-qa.js --views` checked roster, bounds, axle alignment, cameras and previews. The review rig now initializes the player before the cockpit run. The pointer test supplies a consistent pointer ID.

Triangle counts exclude the two background triangles. Draws include the review scene. The original Terzo scene drew 183,556 triangles in 23 calls. The new distant scenes use three calls each.

| Model | Ultra tris | Close tris | Mid tris | Far tris | Ultra draws |
|---|---:|---:|---:|---:|---:|
| Lotus Evija | 439,498 | 109,876 | 14,432 | 1,294 | 21 |
| Rimac Nevera R | 455,770 | 113,944 | 12,776 | 1,326 | 22 |
| Aspark Owl | 421,970 | 105,494 | 12,318 | 1,378 | 26 |
| Estrema Fulminea | 425,026 | 106,264 | 13,568 | 1,414 | 27 |
| Lamborghini Terzo Millennio | 417,522 | 104,382 | 14,086 | 1,258 | 27 |

### Driving and compatibility

- [x] `node --test --test-concurrency=1 tests/*.test.js` passed 87/87 twice with zero skips. Used `APEX_EV_TEST=1`, `APEX_GPU=1` and `APEX_E2E_TRACK` set to cota (237.4 s) and then bahrain (326.8 s) after the final shell refinements. The initial run exposed a stale W16 preview assertion. The test now waits for the selected guest thumbnail and checks the actual pair.
- [x] Two local Edge processes used WebRTC with the local room coordinator. Verified night rain, circuit changes, visible local and remote Evija and Nevera R, driving, collision, reconnect, results, saved laps, rematch with Owl and painted Fulminea, and leader kick. The five-second WebRTC probes delivered 582/582 and 600/600 packets, p95 latency 2.10 and 1.60 ms. In-race send rates were 108/112 and 65/63 Hz with no rejects.
- [x] `node tools/venue-qa.js --electric` finished 36 simulated races with 288 entries. Each new model ran nine cases at 1024×560 Low on its assigned circuit (Shanghai, Bahrain, COTA or Interlagos). Covered six solo presets, independently painted same-car duels and 32-car single and split grids. AI inputs drove player slots at 120 Hz between sampled renders. All 64 sectors passed with zero resets, WebGL errors, EV exhaust or extra forward gears. Guest times survived reload.
- [x] Playwright CLI ran `tools/circuit-contact.js` across 12 tracks, 24 cars and Low and High settings. 3,869,952 contact samples found a maximum separation of 0.719 mm and no scenery intrusions.
- [x] `browser-qa.js --audio` rendered 24 two-second offline mixes. All five EVs swept through their road speed range with peak 0.10–0.11 and RMS 0.030. Combustion peaks were 0.26–0.48 in the stationary throttle and gear test. Split stereo separation and `audio-automation-qa.js` passed.
- [x] `driver-qa.js`, `driver-db-qa.js`, `split-paint-qa.js` and `results-qa.js` checked 180 paint combinations, six locked designs, Original, independent split slots, local profiles, record validation, grants and rankings in disposable PGlite. The [new migration](supabase/migrations/20261229120000_electric_hypercars.sql) was pending until v51.
- [x] `garage-fit.js`, `conditions-qa.js menu`, `vehicle-controls-qa.js` and `camera-qa.js` covered titles, clipping, scrolling, navigation, keyboard, touch, rotation, synthetic gyro, split controls and camera swaps from 640×360 through 2560×1080, including 390×844 portrait and 1024×560 split.
- [x] `file-qa.js`, `cache-qa.js`, `loading-qa.js` and `recovery-qa.js` covered direct launch, restart, v48 upgrade and fresh offline cache (46 entries), loading retry, audio reset and WebGL context loss in the menu and wet split race. Three cold runs took 2.43–4.59 s to boot, 3.13–3.70 s to enter solo and 3.80–4.36 s to enter a full grid.

### Frame measurements

Edge, Three.js r128, ANGLE Intel UHD Graphics 0x00008A56, Direct3D 11. `node tools/circuit-frames.js shanghai` used Medium at 1280×720 with cockpit mirrors and shadows active. `APEX_CARS` selects the pair for each run. Timing includes all views. Draw and triangle counts are from the last sampled frame. The v48 default cars differ from the EVs, so these short runs give context only.

| Cars | Grid | Frames | FPS | p50 ms | p95 ms | p99 ms | Draws | Tris |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| v48 default | 1 | 48 | 55.3 | 16.7 | 17.8 | 66.7 | 90 | 210,746 |
| v48 default split | 32 | 70 | 38.2 | 16.7 | 66.6 | 116.5 | 306 | 593,572 |
| Evija | 1 | 61 | 56.4 | 16.7 | 16.8 | 66.6 | 89 | 299,680 |
| Owl | 1 | 78 | 57.1 | 16.6 | 16.8 | 66.9 | 88 | 291,492 |
| Terzo | 1 | 69 | 56.8 | 16.7 | 16.8 | 66.6 | 141 | 378,450 |
| Evija / Nevera R | 32 | 118 | 53.3 | 16.7 | 33.2 | 33.7 | 239 | 619,620 |
| Owl / Fulminea | 32 | 83 | 53.6 | 16.7 | 33.3 | 83.2 | 233 | 575,590 |
| Terzo / Evija | 32 | 132 | 54.3 | 16.7 | 33.3 | 33.6 | 299 | 708,690 |

- [ ] Frame time exceeded the 16.7 ms target and sometimes the 33.3 ms fallback. Two concurrent browser clients on this GPU were slower. COTA ran at 30/30 FPS with p50/p95/p99 of 33.3/34.3/49.8 and 33.3/34.3/50.6 ms. Bahrain ran at 39/23 FPS with 17.2/50.4/83.4 and 33.6/132.3/148.8 ms.
- [ ] Physical phones and controllers, sustained eight-device play, external networks, TURN, live Google authentication and hosted persistence remain unverified for v49. No release or live database update was made.

## Four-circuit release checks | v48

- [x] Matched all 12 circuit picker buttons to the same distance-only format under the name. Verified visible text, tooltip and accessible name with `node tools/conditions-qa.js menu` at four desktop sizes and two touch sizes. The 26 focused map, route, cache and metadata tests passed.
- [x] Applied [the circuit migration](supabase/migrations/20261229060523_gp_circuits.sql) to the linked Apex Supabase project. Verified the validated constraint and all 14 existing records. A rollback-only check with a temporary driver called the hosted profile sync function as the authenticated role. All four new times saved, reloaded and appeared with ranks in both the signed-in and public leaderboard functions. Confirmed the test account and its rows were absent after rollback. This exercised the database roles without a Google OAuth session.

## Shanghai, Bahrain, Circuit of the Americas and Interlagos | v48 | local

- [x] Added four circuits after the original eight. The new loops have 16, 15, 20 and 15 turns and measure 5,451, 5,412, 5,513 and 4,309 m in plan. Vertical ranges are 7.4, 16.9, 30.9 and 43 m. See [route sources and modelling limits](CIRCUIT-LICENSE.md). Checked the twin Shanghai bridges, Sakhir tower, Austin observation tower, Brazilian flags, kerbs, trackside ApexGP panels, floodlights and grandstands in Edge through Playwright CLI. Moved flagpoles behind the barriers and moved the Bahrain lap board across the straight so it clears the view of the tower.
- [x] Two full runs of `node --test --test-concurrency=1 tests/*.test.js` passed 87/87 with no skips. Used `APEX_GPU=1`, `APEX_E2E_WEATHER=nightRain` and `APEX_E2E_TRACK=cota` then `bahrain`. This covers the original routes, lap counting, surfaces, resets, AI pace and 32-car tests across five difficulties, graphics, cache and multiplayer. Adjusted Bahrain and Interlagos pace after the first calibration missed the target bands.
- [x] `node tools/venue-qa.js` ran 36 one-lap races at 1024×560. The test feeds AI controls to the player slots and advances the normal 120 Hz simulation between selected render checks. Each circuit ran solo in sunlight, sunrise, sunset, rain, night and night rain, a night-rain duel, a sunny 32-car grid and a rainy 32-car split grid. All 288 entries finished, sampled all 64 lap sectors and needed zero resets. Checked chase and cockpit views, Follow minimap, results and WebGL errors. All four guest best laps survived reload and the last profile row opened the Interlagos leaderboard.
- [x] `node tools/conditions-qa.js matrix` passed 72/72 circuit and weather combinations. The four new circuits registered 104, 132, 103 and 82 lamps respectively. Wet grip measured 0.75 and dry grip 1. No WebGL errors. `node tools/conditions-qa.js menu` exercised keys and pointer at 640×360, 1024×560, 1366×768 and 2560×1080 plus emulated touch at 640×360 and 844×390. Checked scrolling, both edges of the final circuit button, selection, dismissal, focus and reload. Hid overlapping tools while the picker is open.
- [x] Playwright CLI ran the four new routes from `tools/circuit-contact.js` on Low and High with all 20 cars. Across 827,360 transformed tyre samples, maximum absolute separation was 0.438 mm. The centre and two lateral paths had zero sampled non-instanced scenery intrusions up to 6 m above the road.
- [x] `node tools/file-qa.js` passed direct file startup, settings, profile and board counts, Classic driving and restart, Marina Bay and all four new solo starts. `node tools/cache-qa.js` passed a clean install and an upgrade using the previous v47 worker. Both cached 46 files and loaded the garage offline.
- [x] `node tools/driver-db-qa.js` and `node tools/driver-qa.js` exercised disposable PGlite, the driver UI and simulated accounts. Checked the circuit allowlist, rankings across all 12 tracks, personal records, grants, validation and paint slots. The local tests used an isolated database. See the release checks above for hosted records.

### Frame times on Intel UHD Graphics

Edge via ANGLE Direct3D 11, Intel UHD Graphics 0x00008A56. Ran `node tools/circuit-frames.js shanghai bahrain cota interlagos` at 1280×720 on Medium with local Three.js r128 via `APEX_LOCAL_THREE=1`. The sample measures intervals between complete draws during acceleration in sunny weather, including cockpit mirrors, shadows and both split views. It excludes the first 1.5 seconds. The samples are short and are not whole-lap averages.

| Circuit | Solo frames | Solo FPS | Solo p50 / p95 / p99 (ms) | 32-car split frames | Split FPS | Split p50 / p95 / p99 (ms) |
| --- | ---: | ---: | --- | ---: | ---: | --- |
| Shanghai | 49 | 55.5 | 16.7 / 33.3 / 50.0 | 143 | 53.3 | 16.7 / 33.3 / 66.4 |
| Bahrain | 198 | 60.1 | 16.7 / 16.8 / 17.1 | 196 | 59.2 | 16.6 / 17.1 / 33.3 |
| COTA | 195 | 59.4 | 16.7 / 16.8 / 17.3 | 195 | 59.4 | 16.7 / 17.0 / 32.9 |
| Interlagos | 197 | 59.8 | 16.6 / 16.8 / 18.8 | 198 | 60.1 | 16.7 / 16.8 / 17.1 |

The detail culling retains crowd geometry near either split-screen player. Shanghai was the slowest local sample. All local p95 intervals were within 33.3 ms but sustained 16.7 ms frames were not achieved.

### Online checks

- [x] Ran the two-browser test on all four circuits, including standalone runs of `node --test tests/multiplayer-e2e.test.js` with `APEX_E2E_TRACK=shanghai` and `interlagos`. Two separate Edge processes used real PeerJS data channels, a local coordinator and simulated accounts. Verified room changes between all four tracks, lap and weather settings, both driver models, inputs, collision feedback, shared lightning, resubscription, automatic reconnect, both results, rematch and lobby removal. The online test moves both cars near the finish to check the timing line. Full laps were driven separately in the local tests.

| Night rain | Host FPS | Host p50 / p95 / p99 (ms) | Guest FPS | Guest p50 / p95 / p99 (ms) | Host / guest send Hz |
| --- | ---: | --- | ---: | --- | --- |
| Shanghai | 55 | 16.7 / 32.6 / 49.8 | 30 | 33.3 / 49.7 / 50.3 | 101 / 99 |
| Bahrain | 28 | 33.3 / 50.1 / 66.9 | 29 | 33.3 / 49.8 / 100.3 | 94 / 109 |
| COTA | 31 | 16.9 / 66.9 / 349.5 | 25 | 33.4 / 65.9 / 166.6 | 62 / 69 |
| Interlagos | 52 | 16.7 / 33.5 / 49.7 | 47 | 16.7 / 33.7 / 66.6 | 88 / 101 |

With two browsers sharing this machine at least one peer exceeded 33.3 ms at p95 on each circuit. No rejected snapshots in these samples. Physical phones, gyro, controllers, remote networks, TURN, eight-device races and authenticated hosted writes remain unverified.

## Online race results and performance monitor | v47 | local

- [x] Reproduced on v46 in Edge. Rejoining a completed eight-driver race with seven times and one DNF left the client spectating with zero results. A finish request that never resolved also left the spectator waiting after a simulated 31 seconds. At 1280×576, 640×360, 1920×1080 and 1024×560, the top edge of the performance monitor was 62, 66, 25 and 42 px above the bottom of the centre mirror.
- [x] `node tools/results-qa.js` against the local HTTP server passed on Intel UHD Graphics 0x00008A56 with D3D11. The test uses one real renderer and a simulated roster. A finished rejoin immediately showed eight drivers. Tested the 30-second fallback by advancing the simulation clock, saved finishes, restored room times, a last remote finish, late rank corrections and DNF. Both buttons and all eight standard rows fit at 640×360, 1280×576 and 2560×1080. Longer lists can still scroll. The monitor cleared the mirror by 8, 13, 8 and 8 px respectively at the four mirror sizes above and disappeared during spectating and results. Checked both cockpit mirrors and all 32 result rows at the split minimum of 1024×560.
- [x] `APEX_GPU=1 APEX_TRIO_TEST=1 APEX_ROOF_TEST=1 APEX_E2E_TRACK=monaco APEX_E2E_WEATHER=nightRain node --test --test-concurrency=1 tests/*.test.js` passed 71/71 with zero skips in 446.23 s. Two Edge processes used real PeerJS links and the local coordinator. Both drove over the line from the last sector. The host opened Live Standings and Settings and missed the guest's finish broadcasts and room change notifications. Both clients reached matching, interactive results and returned to the room. In the rematch the guest kept the final table after the host returned, left via Leave Lobby, rejoined and was removed by the host. The subsequent compact layout and monitor positioning changes passed the browser checks above and 27/27 targeted camera, graphics, split, network, timing and cache tests.
- [x] `node tools/cache-qa.js` passed the v46 upgrade and a clean install with 41 cached files and the offline garage. `node tools/file-qa.js` passed Classic driving, restart, settings migration and Marina Bay solo.
- [ ] Physical phones, separate networks and the hosted service remain unverified. The two local clients shared one GPU. Host and guest sent 63 and 49 updates/s respectively with zero rejected packets. Host frames measured 33.4 / 116.8 / 416.3 ms at p50 / p95 / p99 (21 FPS) and guest frames measured 33.5 / 367.3 / 482.7 ms (15 FPS). The 60 FPS goal remains open.

## Reordered WebRTC snapshots | v46 | local

- [x] A two-client network benchmark with rendering disabled exposed a difference between messages delivered and positions used. With simulated high jitter, the v45 clients received 116.5 snapshots/s per link but could use only 43.5. The receiver discarded 586 reordered packets during the four-second window. The largest displacement under simulated weak Wi-Fi in this run was 2.107 m across 32.1 ms at 67.24 m/s. That displacement was consistent with normal travel. This repeat did not reproduce the earlier 11.61 m jump.
- [x] The receiver can fill a gap between consecutive, validated poses before that interval has been used. Earlier messages cannot advance live lap progress, reset the connection warning, update the last arrival time or overwrite the latest effect flags. Expired packets, duplicate positions, large discontinuities, invalid data and gaps already sampled by physics or display are rejected. The ring capacity and packet format are unchanged.
- [x] `node --test tests/net.test.js tests/timing.test.js tests/meta-pwa.test.js` passed 22/22. This includes ring wrap, reconnect, false link recovery and three reproducible one-minute traces at 120 Hz. The traces sample a 32 m/s car through bends at 60 FPS, skipping the first three seconds. A constant climb encodes simulation time independently of the horizontal path. The brake-light check excludes samples within 0.001 ticks of a state boundary to avoid Float32 rounding ambiguity. The error measures interpolation within the buffered timeline, excluding network transit time.

| Synthetic one-way delay and loss | Reordered packets used | Wrong brake samples, v45 → v46 | Position p95, v45 → v46 (mm) |
|---|---:|---:|---:|
| 65–115 ms, 4% | 3,096 / 3,096 | 45 → 1 | 3.473 → 0.193 |
| 20–100 ms, 1% | 4,051 / 4,057 | 61 → 0 | 6.007 → 0.099 |
| No delay or loss | 0 / 0 | 0 → 0 | 0.077 → 0.077 |

## Online recovery after a packet burst | v45 | local

- [x] Queued snapshots used to shift the estimated sender clock repeatedly during a single delivery. A synthetic 60 m/s car at 120 Hz fell 7.58 m behind the intended buffered position when 32 updates arrived together after a 267 ms gap. The next few samples included a 5.74 m jump in one 8.33 ms tick. Both new timing regressions failed before the fix.
- [x] The receiver now limits clock corrections using sender and arrival intervals. A second late delivery is needed to make a large positive correction. It also recognises a stream starting at 60 or 30 Hz without counting deliberately skipped ticks as losses. After a suspension the first packet could be the oldest in a large batch. During the initial buffering interval the receiver now shifts all queued timestamps together, preserving their spacing. The wire format remains nine Float32 values. No change to the physics or 120 Hz simulation.
- [x] `node --test tests/timing.test.js tests/net.test.js tests/meta-pwa.test.js` passed 21/21. The same fixed-delay replay measured a peak error of 0.085 m and a maximum step of 0.52 m after delivery. Tested 20, 32, 44, 48 and 72 queued ticks at 120, 60 and 30 Hz, with simultaneous and 0.25 ms spaced release. Across 30 cases the peak error fell from 35.00 m to 0.193 m. Also tested a persistent 220 ms shift. These figures isolate timestamp errors after the queue drains.
- [x] The first serial run passed 69/70. Both rendered races passed but a new timing check caught 9 cm between the collision and screen positions after a browser stall. Playback delay now changes by at most 0.5 ms or 3% of elapsed time, whichever is less. Tested adaptive delay at 30, 60 and 120 FPS across all three send rates with 267 and 600 ms of missing updates, with and without a frozen renderer. After delivery, the visible pose and collision sample stayed within 5 cm for a straight 60 m/s drive. A network gap can still cause a visible correction on the first fresh frame. The receiver cannot know the driver's inputs while messages are missing.
- [x] `node tests/multiplayer-bench.js` initially timed out launching Edge. The benchmark now uses the E2E compatibility flag, catches early exit and bounds browser teardown. A repeat with two clients and rendering disabled received 115.8 updates/s per link, with a 9.6 ms p95 latency on loopback. Forced reconnects completed in 709 and 661 ms. A weak Wi-Fi simulation reported a peak displacement of 11.61 m between timer probes. This metric includes browser stalls and regular driving. The benchmark now records elapsed time and displacement at the actual pose update and distinguishes received and usable snapshots.
- [x] The v45 recovery run passed context loss, paint restoration, circuit swap, frame retry, reload, simulation stop and bounded diagnostic history. The weather matrix recorded 48 cases across eight circuits.
- [x] `APEX_GPU=1 APEX_TRIO_TEST=1 APEX_ROOF_TEST=1 APEX_E2E_TRACK=monaco APEX_E2E_WEATHER=nightRain node --test --test-concurrency=1 tests/*.test.js` passed **70/70** with no skips in 191.07 s. This covered the full local coordinator, PeerJS reconnect, resubscription, both profile badges, laps, results, rematch and player removal. Loopback delivered 600/600 packets, p95 latency 3.1 ms. Two rendered Edge clients shared the Intel UHD GPU. Host and guest sent 110 and 98 snapshots/s respectively with no rejections. Frame p50 / p95 / p99 was 33.3 / 50.0 / 116.5 ms at 28 FPS on the host and 16.8 / 34.6 / 49.9 ms at 47 FPS on the guest. The previous run had reached 53 and 54 FPS. The fully rendered comparison remains variable and falls short of the target.

- [x] `node tools/cache-qa.js` tested v42 and v44 upgrading to v45 plus clean installs with 41 offline assets. Direct-file racing, independent split garage paint and illustrated rivals, eight leaderboard rows, driver profile, 140 paint combinations, six fixed liveries, controls, resize and cameras passed.

### Rendered client and synthetic WebRTC opponents

`APEX_TRACK=monaco APEX_WEATHER=nightRain APEX_PLAYERS=2,4,6,8 APEX_QUALITY=Auto APEX_RECOVER=1 APEX_FRAMES=360 node tools/online-stress-qa.js`. One rendered Edge client on Intel UHD Graphics 0x00008A56 D3D11 with independent local WebRTC channels. Counts include the local car. No lost simulation time. Each run verified graphics loss and recovery, resumed traffic and teardown. The first race was slower. These results cannot measure a physical eight-device race, a WAN or a real relay.

| Cars | FPS | Frame p50 / p95 / p99 (ms) | Worst (ms) | Simulation Hz | Round trip p95 (ms) | Pose vs sample p95 (mm) |
|---:|---:|---|---:|---:|---:|---:|
| 2 | 43 | 16.7 / 33.4 / 49.9 | 83.2 | 120.4 | 9.7 | 1.9 |
| 4 | 59.8 | 16.7 / 16.9 / 18 | 33.6 | 120 | 14.4 | 3.9 |
| 6 | 60 | 16.6 / 16.8 / 17 | 17 | 119.9 | 12.3 | 4.2 |
| 8 | 60.1 | 16.6 / 17 / 17.5 | 19 | 120 | 18.4 | 4.7 |

## Split-screen rendering | v44 | local

- [x] At 1024 × 561 on Low, Three.js rounded the height of each viewport down to 188 rows in a 377-row buffer, leaving the top row uncovered. Player one now gets all remaining rows after player two. A single full colour and depth clear covers both views before enabling the scissor test.
- [x] `node tools/vehicle-controls-qa.js` checked actual WebGL viewport and scissor bounds, one full clear and no GL errors at 1024 × 561, 1350 × 630, 1365 × 767 and 2560 × 1080. The first case failed before the fix. The 32 independent cars, camera masks, roof, wing, touch and gyro checks passed in Edge. Touch and rotation used browser emulation.
- [x] `node tools/cache-qa.js` tested v42 (`c955f8b`) and the local v43 worker upgrading to v44. Fresh install and offline start passed with 41 cached files. `node tools/file-qa.js` covered settings migration, direct launch, restart and Marina Bay.
- [x] The full serial Node suite passed 67/67 in 222.81 s with no skips. The five-second loopback received 600/600 packets at 1.8 ms p95. Two real Edge clients on the same computer reached only 39 and 30 FPS in Monaco night rain. Frame p50 / p95 / p99 was 16.7 / 66.7 / 282.8 ms and 33.3 / 34.8 / 50.0 ms respectively. Both showed zero rejected packets. Reconnect, results and rematch passed.

### Cost of a split frame

Edge on Intel UHD Graphics 0x00008A56 D3D11 at 1280 × 720. Both cockpits, mirrors, night rain, 32 cars, fixed Medium with shadows. A local A/B probe switched just the clearing strategy. Across 52 paired images at Classic, Monaco, Marina Bay and Sepang, counts of triangles and draw calls matched. A total of 35 pixels differed by one channel level, none by more. Monaco matched exactly. GPU p50 / p95 for its stopped grid moved from 19.96 / 24.03 to 17.09 / 22.47 ms over 52 draws per variant. The other three tracks changed by less than 0.25 ms at the median.

With steering and sound enabled, separate 360-frame Monaco runs timed canvas clears at 1.294 / 1.361 ms before and 0.002 / 0.003 ms after (GPU p50 / p95, 359 and 358 samples). Complete frame p50 / p95 / p99 was 33.3 / 49.9 / 50.5 ms and 33.2 / 33.7 / 50.0 ms respectively. FPS varied from 29.7 to 35.2. Timing queries affect scheduling and machine load varies, so the FPS difference cannot be attributed solely to clearing.

- [x] Rejected two further experiments on the same four grids. Drawing the driver's exterior earlier changed median GPU time by at most 0.12 ms. An extra index buffer skipped 29,012 triangles behind the two Monaco seats and changed median GPU time from 18.25 to 18.10 ms, but Sepang rose from 17.35 to 17.44 ms. Both prototypes matched all 52 image pairs. Neither is in the game.

### Moving wet split races

`APEX_TRACKS=classic,monaco APEX_WEATHER=rain,nightRain APEX_MODES=split APEX_DRIVE=1 APEX_AUDIO=1 node tools/stress-qa.js` with `APEX_QUALITY=Medium APEX_FRAMES=360` and then `APEX_QUALITY=Auto APEX_FRAMES=600`. Each run used the real countdown, 30 warm-up draws and both player cars following the racing line. Zero discarded simulation time across all eight tests including the countdown. The last two columns are the final render scale and shadow state. Auto can change both during a run.

| Preset | Track | Weather | FPS | Frame p50 / p95 / p99 (ms) | Worst (ms) | Scale | Shadows |
|---|---|---|---:|---|---:|---:|---|
| Medium | Classic | Rain | 50.5 | 16.7 / 33.4 / 34.4 | 50 | 1 | Yes |
| Medium | Classic | Night rain | 54.6 | 16.7 / 33.3 / 33.5 | 33.9 | 1 | Yes |
| Medium | Monaco | Rain | 53.5 | 16.7 / 33.3 / 33.6 | 33.8 | 1 | Yes |
| Medium | Monaco | Night rain | 58 | 16.7 / 17.2 / 33.4 | 33.6 | 1 | Yes |
| Auto | Classic | Rain | 59.1 | 16.7 / 17.1 / 33.2 | 34.5 | 0.8069 | Yes |
| Auto | Classic | Night rain | 56.7 | 16.7 / 33 / 33.3 | 50 | 1 | Yes |
| Auto | Monaco | Rain | 50.3 | 16.7 / 33.4 / 33.7 | 49.7 | 0.6724 | No |
| Auto | Monaco | Night rain | 56.4 | 16.7 / 33 / 33.5 | 49.9 | 0.6724 | No |

- [x] A cold Medium repeat in Monaco night rain with `APEX_TRACE=1 APEX_FRAMES=600` averaged 45.6 FPS. Frame p50 / p95 / p99 was 16.7 / 33.5 / 33.8 ms. The worst draw interval was 50.4 ms. GPU p50 / p95 / p99 over 598 returned samples was 15.45 / 20.83 / 23.91 ms. The 16.7 ms target still fails under load.
- [x] `APEX_PASSES=1` divides the GPU query into non-overlapping segments and totals repeated passes per frame. A separate 360-frame Monaco run measured GPU p50 / p95 of 6.05 / 8.14 ms for player one, 6.49 / 8.25 ms for player two, 2.27 / 3.84 ms on 284 mirror refreshes and 0.74 / 1.31 ms for lens drops. Overall, the instrumented split run averaged 37.2 FPS at 33.2 / 33.7 / 49.7 ms. Solo on the same track averaged 60.1 FPS at 16.6 / 16.9 / 17.2 ms. Use the ordinary frame timer for pacing comparisons.

## Profile badges and online rendering | v43 | local

Base revision `c955f8b` includes the v42 local clock change. The v43 worker updates the garage stylesheet, profile, vehicle and room UI scripts and HTML. Driving physics, the simulation version and snapshot layout are unchanged.

### Profile and lobby checks

- [x] `node tools/driver-qa.js` used a disposable local test store. Each of the eight circuit buttons kept the winning time and omitted the top driver's name. The full table retained names and medals. The signed-in yellow racing-stripes badge matched the profile. Its SVG was centred in the navigation circle at 1366 × 768 and 640 × 360. The same run tested profile editing, save retries, all 140 paint choices, six locked liveries, split controls and cameras.
- [x] Two signed-in Edge sessions using the local coordinator showed the yellow stripes and black robot beside the respective driver names. Verified an in-room colour change on both clients. No horizontal overflow in either row at 1366 × 768, 640 × 360, 844 × 390, 1024 × 560, 2560 × 1080 and 390 × 844. These are desktop browser viewports.
- [x] `node --test tests/roof.test.js` checks badges in the roster handshake and car updates, a fixed-livery car with no paint message, changed peer IDs, malformed icons and colours, stale room and race messages, and teardown. Clients that haven't sent their badge display a neutral helmet. No database changes.
- [x] `node tools/cache-qa.js` upgraded a local copy of v42 and checked a fresh v43 install. Both cached 41 files and opened offline. `node tools/file-qa.js` passed direct launch, the icon, the static loader, settings migration, Classic driving and restart and a Marina Bay solo session.

### Online workload

- [x] Verified the v42 baseline with the live 32-car 316.4 ms gap test and the serial Node suite. The timing check recovered all due work without exceeding twelve steps per callback. The suite passed 60/60 in 329.11 s, zero skips. Loopback delivered 521/521 updates but p95 was 297 ms. Both rendered Monaco night-rain clients averaged 28 FPS. Host frame p50 / p95 / p99 was 33.3 / 50.2 / 99.9 ms and guest was 33.2 / 50.5 / 100.0 ms.
- [x] `APEX_CAP_TEST=1 APEX_PLAYERS=8 APEX_TRACK=singapore APEX_WEATHER=nightRain APEX_QUALITY=Medium APEX_FRAMES=240 node tools/online-stress-qa.js`. One rendered Edge client, Intel UHD Graphics 0x00008A56 D3D11, seven synthetic WebRTC opponents. The harness explicitly sets the 30 FPS fallback. Network timing, collision sampling, wheel movement and spray continue between draws. The new tests check that the visible poses still match after horizontal and vertical motion. The unmodified loop failed both checks for redundant work.

| Work over 240 draws | Callbacks | Road fits | Driver poses | Remote update total (ms) | FPS | Frame p50 / p95 / p99 (ms) | Simulation Hz |
|---|---:|---:|---:|---:|---:|---|---:|
| v42 | 471 | 3297 | 3297 | 263.9 | 29.9 | 33.3 / 35.6 / 49.9 | 119.9 |
| v43 | 479 | 1680 | 1680 | 222.6 | 30.0 | 33.3 / 33.8 / 49.9 | 120.1 |

These sequential runs confirm the reduction in calls. Timing varies with machine load. Neither run discarded simulation time. Follow-up at Suzuka with `APEX_RECOVER=1 APEX_PLAYERS=2,8 APEX_FRAMES=180` recovered from context loss in both cases. The two-car run reached 29.4 FPS at 33.3 / 33.9 / 66.6 ms. The eight-car run averaged 27.7 FPS at 33.3 / 50.0 / 83.0 ms, with a 266.4 ms worst frame and 48.4 ms of discarded online time. This misses the fallback target.

- [x] `APEX_GPU=1 APEX_TRIO_TEST=1 APEX_ROOF_TEST=1 APEX_E2E_TRACK=monaco APEX_E2E_WEATHER=nightRain node --test --test-concurrency=1 tests/*.test.js` passed **61/61** in 247.43 s with zero skips. Two local clients verified both profile badges on join, after changing only the guest's badge colour, and on return for a rematch. Pause resubscription, recovery from a dropped PeerJS link, saved laps, results, rematch and host removal passed. Loopback delivered 600/600 at 1.7 ms p95. The two clients sent 65 and 76 updates/s at 1 and 2 ms RTT with no rejected snapshots. Host averaged 44 FPS, frame p50 / p95 / p99 of 16.8 / 49.7 / 65.7 ms. Guest averaged 50 FPS at 16.7 / 33.4 / 66.3 ms. Stable 60 FPS is still unverified.

### Moving 32-car split grid

Edge, Intel UHD Graphics 0x00008A56 D3D11, 1280 × 720, Auto, both cockpit views, mirrors and sound. `APEX_TRACKS=classic,monaco APEX_WEATHER=rain,nightRain APEX_MODES=split APEX_QUALITY=Auto APEX_DRIVE=1 APEX_AUDIO=1 APEX_FRAMES=600 node tools/stress-qa.js`. All four cases finished with zero discarded simulation time, including the start lights and 30 warm-up draws. Auto reduced resolution and selected Low or Medium. These measurements do not establish full-resolution 60 FPS.

| Circuit | Weather | FPS | Frame p50 / p95 / p99 (ms) | Worst (ms) | Final pixel ratio | Sun shadows |
|---|---|---:|---|---:|---:|---|
| Classic | Rain | 57.8 | 16.7 / 17.4 / 33.4 | 99.7 | 0.5917 | Off |
| Classic | Night rain | 57.9 | 16.7 / 17.2 / 33.5 | 50.1 | 0.8069 | On |
| Monaco | Rain | 44.5 | 16.8 / 33.7 / 49.1 | 99.9 | 0.5917 | Off |
| Monaco | Night rain | 53.5 | 16.7 / 33.3 / 34.2 | 50.5 | 0.6724 | Off |

### Rendering checks on the integrated GPU

Edge, Intel UHD Graphics 0x00008A56 D3D11, 1280 × 720, 32 cars, split cockpit views and mirrors. All results here are local. Frame intervals include browser scheduling. GPU queries exclude CPU simulation and may not return the last few samples before teardown.

- [x] `APEX_TRACE=1 APEX_DRIVE=1 APEX_AUDIO=1 APEX_QUALITY=Auto APEX_TRACKS=monaco APEX_MODES=split APEX_WEATHER=rain APEX_FRAMES=1440 node tools/stress-qa.js` before sharing the body material. Two runs averaged 35.5 and 44.2 FPS. Frame p50 / p95 / p99 was 33.2 / 49.5 / 66.6 ms and 16.7 / 33.4 / 34.4 ms. Worst intervals were 398.8 ms and 66.7 ms. In the first run the GPU peaked at 393.34 ms, the clock discarded 52.03 ms, and no recorded texture upload exceeded 1 ms. Those two peaks could not be attributed to the same frame. The repeat discarded no time. GPU samples now include the draw number for long submissions, with separate logs for new programs, slow draws and texture uploads.
- [x] Two rejected prototypes used the same stopped grid. Finer visibility tests for repeated objects cut Monaco from 451,957 to 410,659 triangles but GPU median rose from 15.60 to 15.92 ms. Filtering the architecture separately for each camera reduced the count to 408,397 and moved GPU median from 15.49 to 15.28 ms, with p95 rising from 18.88 to 19.10 ms. Neither is enabled.
- [x] `APEX_MATERIALS=1 node tools/draw-qa.js` compared a common finish with one copy per baked mesh. Tested 36 timed draws per variant on Low and 30 on Medium at each of eight tracks in night rain. All 64 medium and distant meshes shared the finish. The starting grid needed 39 fewer material switches at Classic and 41 fewer elsewhere. Draw and triangle counts were identical. Low Monaco CPU submission median moved from 18.9 to 18.4 ms and GPU median from 16.63 to 17.03 ms. Medium Monaco moved from 31.4 to 32.0 ms CPU and 27.59 to 27.08 ms GPU. Timing varied across runs, with no consistent FPS gain.
- [x] Each comparison included 12 additional pairs of headings and positions, with both rear views refreshed. Across 208 paired images, only one pixel differed by more than one channel level. It differed by 44 levels in one Medium Classic frame. An independent replay using the v42 builder reproduced that pixel at (856, 544). Both versions reproduced their own frame exactly. The comparison allows three differing pixels per image, including rounding. `tools/driver-qa.js` checked the actual paint buffers for both players and independent brake lights. `tools/vehicle-controls-qa.js` passed 32 independent cars, roof and camera state, simulated touch and gyro and rotation recovery.
- [x] After the material change the serial suite passed 61/61 with no skips in 238.18 s. Loopback delivered 600/600. Two local Monaco night rain clients averaged 26 and 27 FPS, with p50 / p95 / p99 of 33.3 / 68.2 / 100.1 ms and 33.3 / 66.3 / 132.9 ms. Shared lightning, resubscription and rematch passed. Both missed the 30 FPS fallback budget.

### Auto shadow upgrade and starting grid

Use `APEX_PROMOTE=1 APEX_QUALITY=Auto APEX_MODES=split APEX_TRACKS=classic APEX_WEATHER=rain APEX_FRAMES=120 node tools/stress-qa.js` with a fresh Edge process. Repeat with `APEX_TRACKS=monaco APEX_WEATHER=nightRain`. The script simulates headroom after 30 warm-up draws, stopping when Low advances to Medium. The reported intervals and GPU samples are real. This exercises one transition with sustained throttle, without waiting for an actual lap to trigger a quality change.

- [x] The stricter promotion check failed before the loader change. Classic compiled one mesh and one instanced shadow program on the upgrade frame. The draw calls took 19.7 and 23.0 ms and the frame took 87 ms on the CPU. The new loader renders a 4 × 4 shadow map for these two programs once per WebGL context when Auto starts a night or wet race on Low.
- [x] Monaco still compiled a textured plane in the mirror and a textured box in the main view after promotion. Those draws took 90.2 and 68.4 ms. The first attempt to precompile the course used two calls taking 1,277 and 1,072 ms in a moving race test. The loader now checks its time budget between meshes. In the final forced Monaco test the longest individual track compile was 134.3 ms, and the vehicle maximum was 282.9 ms. Individual driver calls can still slow the loading animation.
- [x] Before waiting for the GPU, a Classic run had an 838.71 ms first GPU sample, a 1,015.7 ms warm-up interval and 750.57 ms of lost simulation time. A WebGL 2 fence now lets the local loader yield while the GPU finishes the covered grid, for up to 1.5 seconds. Online starts use the room clock immediately. `node --test tests/loading.test.js` checks normal completion, bounded waiting, WebGL 1, online starts, lost and replaced contexts, shader cache invalidation and failed compilation.

| Cold upgrade after changes | Load (s) | Warm-up max (ms) | FPS | Frame p50 / p95 / p99 (ms) | Worst (ms) | GPU p50 / p95 / p99 (ms) |
|---|---:|---:|---:|---|---:|---|
| Classic rain | 6.65 | 96.9 | 50.8 | 16.7 / 33.3 / 33.8 | 50.4 | 12.17 / 15.54 / 34.87 |
| Monaco night rain | 7.23 | 98.9 | 31.2 | 33.2 / 50.0 / 100.0 | 283.0 | 18.32 / 28.21 / 42.23 |

Both samples had zero new programs, zero discarded time and Medium shadows after the upgrade. The 283 ms gap on draw 108 did not coincide with a GPU sample over 50 ms. The cause is still open. A separate 1,440-frame Auto Monaco rain drive with audio, steering and countdown before splitting the compiler jobs reached 42.1 FPS at 16.8 / 33.5 / 49.4 ms, worst 168.3 ms. No new programs or discarded time were recorded. Auto reduced resolution and used the 30 FPS fallback during this drive.

### Follow-up with the updated loader

- [x] The serial Node suite passed **67/67** in 183.26 s with no skips. Used the same GPU, trio, roof, Monaco and night rain flags as above. Loopback received 600/600 with 1.70 ms p95 latency. The two rendered clients verified driver badges, synchronised weather, pause resubscription, PeerJS reconnect, lap saves, results, rematch and host removal. Host averaged 54 FPS at 16.7 / 33.3 / 33.4 ms. Guest averaged 44 FPS at 16.8 / 33.5 / 50.0 ms. Both had zero rejected packets.
- [x] `node tools/split-paint-qa.js`, `node tools/recovery-qa.js`, `node tools/cache-qa.js` with the v42 base, `node tools/file-qa.js` and `node tools/conditions-qa.js matrix` passed serially. Both cache paths stored 41 files. The matrix covered all 48 circuit and weather pairs with no reported GL errors. It tests rendering correctness over short samples.

**Moving grid.** Reran both cars under AI steering with the real countdown, audio, mirrors, split cockpits, full 32-car grid and no detailed tracing. Same `tools/stress-qa.js` command as above with 600 measured frames for Auto and 360 for Medium. Each quality run used one fresh Edge session. The first case includes cold loading costs. Auto finished at Low, pixel ratio 0.6724, sun shadows off on all four runs. Fixed Medium used the full 1280 × 720 buffer, pixel ratio 1, sun shadows on. These settings are the existing presets. All eight cases recorded zero discarded simulation time from the countdown through the last sample.

| Circuit | Weather | Quality | Load (ms) | FPS | Frame p50 / p95 / p99 (ms) | Worst (ms) |
|---|---|---|---:|---:|---|---:|
| Classic | Rain | Auto | 7557 | 58.9 | 16.6 / 17.1 / 33.3 | 34.8 |
| Classic | Night rain | Auto | 2529 | 57.7 | 16.7 / 17.9 / 33.5 | 34.0 |
| Monaco | Rain | Auto | 2909 | 56.7 | 16.7 / 32.8 / 33.6 | 82.9 |
| Monaco | Night rain | Auto | 2926 | 55.2 | 16.7 / 33.2 / 33.6 | 34.5 |
| Classic | Rain | Medium | 5912 | 45.7 | 16.8 / 33.6 / 34.3 | 35.7 |
| Classic | Night rain | Medium | 1619 | 46.3 | 16.8 / 33.6 / 34.6 | 35.3 |
| Monaco | Rain | Medium | 1674 | 47.5 | 16.8 / 33.5 / 34.5 | 35.1 |
| Monaco | Night rain | Medium | 1327 | 32.1 | 33.3 / 49.9 / 67.1 | 99.8 |

- [x] A cold repeat of the slowest case used `APEX_TRACKS=monaco APEX_WEATHER=nightRain APEX_QUALITY=Medium APEX_MODES=split APEX_DRIVE=1 APEX_AUDIO=1 APEX_TRACE=1 APEX_FRAMES=600 node tools/stress-qa.js`. The test averaged 37.8 FPS with frame p50 / p95 / p99 of 33.0 / 33.7 / 35.1 ms and a 50.8 ms worst interval. GPU p50 / p95 / p99 was 19.36 / 24.44 / 29.93 ms, over the 16.7 ms target. The renderer submitted 409 calls per frame on average. Program count held at 63 and no simulation time was discarded. This repeat still misses 60 FPS at full resolution.
- [x] `node tools/loading-qa.js` passed in three separate Edge pages. Boot time ranged from 1,250 to 4,767 ms, solo from 1,271 to 4,658 ms and subsequent grid loading from 1,898 to 2,696 ms. All three pages reported 6 MB of collected JS heap in the garage. The check verified progress reached 100%, the reduced motion preference and the correct one-car and 32-car grids.

**One rendered online driver.** `APEX_TRACK=monaco APEX_WEATHER=nightRain APEX_QUALITY=Auto APEX_PLAYERS=2,4,6,8 APEX_RECOVER=1 APEX_FRAMES=240 node tools/online-stress-qa.js`. Local synthetic opponents on real WebRTC channels. All four trials passed the held-clock, graphics loss and restoration, resumed traffic and teardown checks with zero discarded time during measurement. These runs do not measure an eight-device mesh, WAN or TURN performance.

| Cars | FPS | Frame p50 / p95 / p99 (ms) | Worst (ms) | Simulation Hz | Send / receive Hz per link | Round trip p95 (ms) |
|---|---:|---|---:|---:|---:|---:|
| 2 | 60.1 | 16.6 / 16.8 / 17.1 | 17.2 | 120.1 | 114.6 / 114.4 | 12.4 |
| 4 | 60.1 | 16.7 / 16.9 / 17.2 | 17.9 | 120.1 | 118.4 / 118.1 | 14.8 |
| 6 | 59.6 | 16.6 / 17.3 / 18.5 | 35.0 | 119.9 | 109.7 / 110.2 | 28.4 |
| 8 | 60.0 | 16.7 / 16.8 / 17.0 | 17.0 | 120.1 | 119.3 / 119.2 | 10.3 |

## Race stability, timing and frame costs | v42 | local

The audit starts from `1074aad` (v41). The original freeze has no trace or repeatable input sequence. The failure modes below were tested separately. The 60 FPS target means a complete frame in 16.7 ms. The 30 FPS fallback has a 33.3 ms budget. Both budgets were missed in some runs.

| Symptom | Local result | Reproduction |
|---|---|---|
| Race stops on impact | Fixed a confirmed Terzo collision audio exception | Enable sound, drive the Terzo into a wall or run `node tools/recovery-qa.js` |
| Black screen after GPU reset | Recovered from temporary loss in the garage and during racing | Run `node tools/recovery-qa.js` in Chrome |
| Cold stutter in wet split-screen | Prepared vehicle shader variants during loading and staged automatic resolution increases | Set `APEX_QUALITY=Auto APEX_MODES=split APEX_WEATHER=rain APEX_PROMOTE=1` for `node tools/stress-qa.js` |
| Online drivers stay paused or disconnected | Fixed lost pause broadcasts and delayed clearing of link status | Run the full suite with the local coordinator |
| Remote car jumps after contact | Fixed a stationary car travelling another 11.56 m during a 120 ms packet gap | Run `node --test tests/timing.test.js` |
| Customise hides the other player | Kept both cars visible and placed each palette below its own model | Run `node tools/split-paint-qa.js` |
| Split rivals picker used plain text | Matched Single Player styling and added illustrated AI and 1v1 choices | Run `node tools/split-paint-qa.js` |
| Online model trails contact position | Removed a second delay on forward and reverse motion | Run `node --test tests/timing.test.js` and `node tools/online-stress-qa.js` |
| Dense wet races miss frame budgets | Still reproducible on Intel UHD | Set `APEX_TRACKS=classic,monaco APEX_WEATHER=nightRain APEX_MODES=split APEX_QUALITY=Auto APEX_DRIVE=1 APEX_AUDIO=1 APEX_FRAMES=600` for `node tools/stress-qa.js` |
| Eight local clients stall | Still reproducible with rendering stubbed | Set `APEX_BENCH_PLAYERS=8 APEX_BENCH_FOCUSED=1 APEX_GPU=1` for `node tests/multiplayer-bench.js` |

The HTTP browser tools use a server at `127.0.0.1:8000`, `APEX_BROWSER` pointing to Chrome, and `playwright-core` and `three@0.128.0` available to Node. The online suite supplies its own local server. The runtime remains build-free. Online clients need the same `apex18` simulation version.

### Recovery and correctness

- [x] **Confirmed gameplay crash.** A sound-enabled 32-car split drive at Monaco in rain stopped with a simulation TypeError at 12.47 s. Separately, a Terzo wall strike at 14 m/s normal and 26 m/s tangential speed reproduced a TypeError in `trk → contactSound → play`. The single gear made the pitch calculation 0/0. Web Audio rejected the non-finite playback rate, aborting the physics step. This can affect the player or nearby traffic. The uninstrumented first incident and the original user report have no stack proving the same cause.
- [x] Replayed the wall strike against the original v41 scripts. Chrome failed at `sound.js:106:30`. Single-speed motors now contribute zero gear shift to the pitch. The same Chrome wall strike completed. `tests/impact.test.js` failed before the fix and passed after. It enforces finite AudioParams across every real gearbox in first and top gear, both impact types, scrapes, second player and traffic.
- [x] `node tools/recovery-qa.js` switched to a wet Monaco grid after the GPU resets, verified the Terzo impact retained the context, then injected a second impact with a failing audio sink. The audio graph closed, the simulation advanced and a trusted keypress after the one-second cooldown restored Web Audio. The event included the `sound.js` line and column without its URL. Countdown and mix errors use the same recovery path.
- [x] `node tools/conditions-qa.js matrix` passed all 48 circuit and weather pairs. The checks include light fixtures, grip, render calls and GL errors with two draws per pair. These checks establish coverage only.
- [x] Reproduced graphics loss in Chromium with `WEBGL_lose_context`. `node tools/recovery-qa.js` tests the garage and two losses during one 32-car split night rain race, both cockpit mirrors, released inputs, frozen local time and automatic resumption. It also injects a transient exception in the second view, then a persistent renderer exception. A repeated failure offers a manual reload. The reload starts at the menu.
- [x] The extended test then switched tracks, verified rebuilt paint reflections, injected a simulation exception and verified it stopped after one attempt. At 640 × 360 the recovery action remained visible and keyboard input did not leak into the race. Seventy synthetic error events left 64 records with no exception message in the exported history.
- [x] `window.APEX_DIAGNOSTICS()` returns the last 64 local events, online and local timing counters and full-frame statistics. Inspect `lastFault` after a reload in the same tab. Reports omit player names, room codes and exception messages. Heap measurements are browser dependent. A process kill can leave no event.
- [x] `tests/timing.test.js` exercises the production ticker with a controlled clock. A 150 ms stall runs all 18 due steps in order in three callbacks. A two-second stall discards the time beyond 250 ms and records it. Suspended tabs start fresh. The simulation remains at 120 Hz and the packet remains nine Float32 fields. Online compatibility moves to `apex18` for the changed timing and collision sampling.
- [x] The local split trace exposed a second timing issue. The previous 100 ms cap lost 154 ms across one 4229 ms window. A local 250 ms hitch now carries the outstanding work forward with at most twelve steps per draw. The deterministic test recovers all 30 owed steps plus four new ticks over three draws. Settings, hidden tabs and context restoration clear the backlog.
- [x] Rejected invalid or oversized snapshots before interpolation. Covered discontinuous positions, stalled senders, reverse velocity, steering, braking, finishers, DNF and spectator ranking. An extreme finite yaw previously reached an unbounded angle-normalisation loop. This is a possible freeze path, with no evidence identifying it as the reported incident.
- [x] `tests/cache-fallback.test.js` simulates unavailable storage, failed reads and exhausted quota for HTML, runtime scripts, icons and Three.js. Successful network responses survive.
- [x] `tools/cache-qa.js` upgraded v41 to v42 and checked a clean install. Both cached 41 files and opened the offline garage. `tools/file-qa.js` verified direct-file startup, settings migration, Classic driving, restart and Marina Bay solo.
- [x] HTTP checks used `python -m http.server 8000` on loopback. Garage, menus and room layout checks span 640 × 360 through 2560 × 1080, portrait and the 1024 × 560 split minimum. `tools/driver-qa.js` covered 140 paint choices, six locked liveries, controls, cameras, resizing and local account fixtures. `tests/audio-playwright.js` exercised countdown, peer recovery and rematch. Nine local circuit changes returned to the same per-map geometry, texture and shader program counts.
- [x] `tools/vehicle-controls-qa.js` passed simultaneous touch and camera checks at 640 × 360, 844 × 390 and 932 × 430, portrait pause, rotation recovery, simulated gyro, 32 unique cars and independent split views. `tools/browser-qa.js --mobile` and `--mobile --weather` passed fullscreen denial, restart, tunnel transitions and audio. Muted rain and night rain measured zero RMS.
- [x] Three cold contexts in `tools/loading-qa.js` measured median boot 3623 ms, solo 3538 ms and subsequent AI grid 1982 ms during development. Cars are prepared in separate loading jobs before online Ready when the roster is known.

### Online load

The local coordinator uses test accounts and simulated room data. PeerJS data channels are real. No hosted database changes were made.

- [x] An initial 46-test run included a full two-browser Singapore night rain race with alternate car and roof checks enabled. The dedicated loopback delivered 600/600 snapshots in five seconds with 2.1 ms p95 latency. In the rendered race, peers sent about 116 and 111 snapshots/s. At a 30 FPS render target the two p95 frame times were 48.8 and 33.8 ms. Network throughput alone cannot show smooth playback.
- [x] `APEX_BENCH_FOCUSED=1 node tests/multiplayer-bench.js` uses isolated contexts in one browser, local rooms and real PeerJS with rendering stubbed. Healthy 2/4/6-player measurements were 113.9/90.2/30.0 sends per second per link and 9.3/37.0/411.7 ms p95 latency. The two-player dropped channel recovered in 1385 ms. The impairment runs exercise delay, jitter, loss, bandwidth limits and a simulated relay. Six co-located clients showed severe stalls and large position jumps.
- [ ] Eight co-located clients opened all 28 links but missed the 30-second race-start deadline. All eight reported racing by the diagnostic snapshot. Free memory fell to roughly 100 MB during multi-client testing. This result fails the deadline and cannot establish eight-device playability.
- [x] `node --test --test-concurrency=1 tests/*.test.js` with `APEX_GPU=1 APEX_TRIO_TEST=1 APEX_ROOF_TEST=1 APEX_E2E_TRACK=monaco` passed 50/50 in 189.0 s, zero skips. The 600-packet loopback reached 1.7 ms p95. Real Edge peers recovered a dropped link, reached results, saved both laps and started a rematch. Both saw 1 ms RTT and zero rejected packets. Under memory pressure the rendered race reached only 20/21 FPS, 166.3/150.9 ms p95 and 250.7/250 ms p99. Host and guest sent 71/77 snapshots per second.
- [x] After the local clock and Auto changes the same suite with `APEX_E2E_TRACK=singapore APEX_E2E_WEATHER=rain` passed 51/51 in 182.5 s with zero skips. The host and guest sent 118/113 snapshots per second with zero rejects. Host frame p50 / p95 / p99 was 33.3 / 49.7 / 49.9 ms at 30 FPS. Guest frame times were 16.6 / 17.4 / 33.3 ms at 59 FPS.
- [x] In a later Monaco rain run, 50/51 passed. One recorder could see the tail of the 9.419 s lightning strike while the other first observed the 35.008 s strike. Both now arm for the first strike after a shared future race time. The check still requires equal strike times, throttle, steering, no penalty and working mirrors. The suite passed 51/51 in 189.2 s. The two clients reached 28/24 FPS, p95 51.4/83.4 ms and p99 116.6/216.3 ms. Later runs captured the second strike on both clients.
- [x] A new failure injection dropped both settings resume broadcasts while WebRTC continued. The peers failed the 10-second check for resumed driving. A stale pause disables remote effects and collisions. Resubscription now exchanges the current state with the roster and filters by race epoch. The same Monaco rain test then passed in 131.6 s, including a separate PeerJS disconnect, both lap saves, results and a rematch. Host and guest sent 102/65 snapshots per second, with zero rejects. They rendered at 30/50 FPS with 49.8/33.3 ms p95 and 50.3/50.2 ms p99. The unit test also rejects unknown drivers and prior races.
- [x] Simulating a blocked data channel with the production sender in `tests/timing.test.js` queued 114 snapshots before the original 4096-byte check stopped further sends. At 120 Hz that is 950 ms of history. Queue limits are now 8/4/2 packets for 120/60/30 Hz, or about 67 ms of input history at those cadences. An independent peer received all 180 updates during the adaptive test. The slow peer dropped to 30 Hz and recovered to 120 Hz. The limit controls unsent payload and cannot bound actual transit latency.
- [x] With the queue changes, `APEX_E2E_TRACK=monaco APEX_E2E_WEATHER=nightRain` passed 53/53 in 216.7 s. The five-second loopback delivered 596/596 snapshots at 1.7 ms p95. The two rendered clients sent 93/70 snapshots per second at 1 ms RTT with zero rejects. Host and guest averaged 26/40 FPS, p50 33.3/16.8 ms, p95 50.3/50.2 ms and p99 299.5/100.2 ms. Both recovered pause and channel state and reached the rematch.
- [x] `APEX_BENCH_FOCUSED=1 APEX_BENCH_PLAYERS=2 node tests/multiplayer-bench.js` now charges queued packets against subsequent capacity, tracks payload separately from wire cost and requires new channels and fresh positions on both peers after disconnect. Recovery took 1,615 ms. Healthy send rate was 118.3 Hz at 7 ms one-way p95. A simulated 4 KB/s uplink peaked at 288 queued bytes, settling on a 30 Hz target with 29.4 sends/s and 124 ms p95 over four seconds. High latency and simulated relay cases still recorded jumps of 7.34 and 7.16 m. These are maximum changes between 16 ms probes, including scheduler delays. Rendering was stubbed.
- [x] The debug overlay previously counted callbacks that skipped drawing at 30 Hz. A controlled test now verifies 120 callbacks over two seconds, 120 simulation service calls, 60 completed draws and 30 displayed FPS. The race measurements here use drawn-frame intervals from the graphics sampler.
- [x] `node --test --test-concurrency=1 tests/*.test.js` passed 54/54 in 251.5 s with zero skips using `APEX_GPU=1 APEX_TRIO_TEST=1 APEX_ROOF_TEST=1 APEX_E2E_TRACK=singapore APEX_E2E_WEATHER=nightRain`. The loopback delivered 561/561 at 2.1 ms p95. During the rendered 120 Hz send-rate probe, each Edge process reported 1 ms RTT with no rejected snapshots. Host and guest sent 84/80 snapshots per second. Their graphics windows measured 51/49 FPS, p50 16.7/16.7 ms, p95 33.5/34.0 ms and p99 50.4/50.6 ms.

`tools/online-stress-qa.js` measures one rendered client with synthetic drivers responding to real unreliable loopback WebRTC channels. The simulation, vehicle rigs, wet effects, cockpit, mirror, transport send path and snapshot receiver run in the game. This isolates a client's rendering cost from a full mesh. The table uses Singapore night rain, Medium, 360 measured frames per race. Round trips include local event loop delays and the synthetic driver's response.

| Cars | FPS | Frame p50 / p95 / p99 (ms) | Simulation Hz | Per-link send / receive Hz | Round trip p95 (ms) | Discarded time (ms) |
|---|---:|---|---:|---|---:|---:|
| 2 | 54.7 | 16.7 / 17.1 / 34.5 | 117.6 | 96.8 / 96.9 | 32.1 | 171.5 |
| 4 | 60.1 | 16.6 / 16.8 / 17.1 | 120.0 | 114.2 / 114.2 | 13.7 | 0 |
| 6 | 53.7 | 16.7 / 33.3 / 50.0 | 120.2 | 82.7 / 82.8 | 61.1 | 0 |
| 8 | 57.6 | 16.7 / 18.7 / 33.6 | 120.1 | 92.7 / 93.1 | 41.3 | 0 |
| 8 | 46.5 | 16.7 / 34.8 / 51.5 | 119.7 | 68.8 / 68.7 | 74.6 | 16.87 |
| 8 | 55.2 | 16.7 / 17.5 / 50.0 | 120.0 | 95.2 / 95.2 | 39.3 | 0 |

The last two eight-car exits each retained 370 geometries, 47 textures and 50 programs including the vehicle pool. With `APEX_RECOVER=1 APEX_PLAYERS=8,8 APEX_FRAMES=60` the first fault test reproduced invalid deletes on exit after a context reset. After releasing the old GPU resources at context loss and rebuilding the paint environment, both consecutive races passed the pause, restore, resumed traffic and exit checks without those WebGL errors.

After adjusting the send queue, a separate Singapore daytime rain run measured 240 frames per Medium race with the same client fixture.

| Cars | FPS | Frame p50 / p95 / p99 (ms) | Simulation Hz | Per-link send / receive Hz | Round trip p95 (ms) | Discarded time (ms) |
|---|---:|---|---:|---|---:|---:|
| 2 | 58.4 | 16.6 / 17.0 / 33.3 | 120.2 | 108.1 / 107.8 | 23.3 | 0 |
| 4 | 57.7 | 16.6 / 16.9 / 17.5 | 119.7 | 102.1 / 101.7 | 29.6 | 0 |
| 6 | 47.3 | 16.7 / 33.4 / 83.2 | 120.8 | 72.9 / 73.1 | 74.8 | 18.37 |
| 8 | 51.7 | 16.7 / 33.3 / 66.6 | 120.1 | 75.5 / 75.8 | 54.5 | 0 |

- [x] The post-impact-fix suite passed 55/55 with zero skips in 220.3 seconds. Used `node --test --test-concurrency=1 tests/*.test.js` with `APEX_GPU=1 APEX_TRIO_TEST=1 APEX_ROOF_TEST=1 APEX_E2E_TRACK=monaco APEX_E2E_WEATHER=nightRain`. The five-second loopback delivered 592/592 at 1.7 ms p95. Host and guest sent 95/105 snapshots per second, RTT 3/1 ms, no rejects. Their graphics windows reached 55/58 FPS with p50 16.7/16.6, p95 33.3/17.6 and p99 34.0/33.3 ms. Both saw the same lightning time, recovered missed resume broadcasts and PeerJS loss, recorded laps, reached results and started another race.
- [x] Repeated Singapore night rain with seven synthetic peers and forced context loss, 90 frames per trial. The two runs measured 45.6/60.6 FPS with p50 16.7/16.6, p95 33.4/17.4 and p99 133.2/18.9 ms. Simulation reached 119.6/120.5 Hz. Both restored seven visible cars, with zero discarded time.

#### Eight local clients and audio

- [x] With `APEX_BENCH_FOCUSED=1 APEX_BENCH_PLAYERS=8 APEX_GPU=1 node tests/multiplayer-bench.js`, the isolated retry started all clients within the unchanged deadline. Each browser context used its own physics, PeerJS identity and Web Audio. Rendering was stubbed. The 28 links averaged 29.9 sends/s, with 281.9 ms p95 delivery. A second run with local 16 ms timer probes saw 617 ms p95 delivery. One timer stalled 1,854 ms. A 120.9 m jump came after 1,445 ms without visible motion. Both browser scheduling and channel delivery contribute to these numbers.
- [x] An `APEX_BENCH_NO_AUDIO=1` control kept all clients and links but skipped audio creation in the test. Send rate reached 55.6 Hz with 161.5 ms p95 delivery. Seven clients stayed near 120 Hz physics, one reached 106.8 Hz. This isolates a source of contention on one PC. Load varies between runs.
- [x] The mixer now avoids rescheduling an unchanged target with an identical time constant. It invalidates saved targets for exhaust bursts and honours direct mute commands. `node tools/audio-automation-qa.js` compares 200 updates and 156,672 stereo sample frames per variant at 48 kHz with fixed noise, shifts, tyre slip, a departing opponent, engine bursts and tunnel transitions. Dry single-driver automation calls went from 7,808 to 3,645 and wet split from 9,568 to 4,687. Maximum absolute sample difference stayed below 0.000002. This also held in a separate comparison with the previous mixer source.
- [x] Two eight-client runs after that change failed the active-peer check. Extra logging on the second run showed one driver still flagged as disconnected despite an accepted packet 2 ms earlier. The receiver now clears the warning on a valid packet without waiting for the next frame. The added `tests/net.test.js` assertion failed before the fix and passed after. Invalid, old and duplicate packets leave the warning intact.
- [ ] After that receiver fix, the eight-client test completed with all eight mixers running. Per-link delivery p50 / p95 was 96.2 / 411.6 ms with 21.4 sends/s. Simulation rates ranged from 80.3 to 108.2 Hz. Individual clients discarded 540–1,359 ms. A 31.5 m jump followed 835 ms without movement. The 16 ms timers measured 231–500 ms p95. This fails the smoothness target. The controller's inferred loss ratio includes missing sequence numbers during catch-up. It cannot be interpreted as measured network packet loss.
- [x] Final suite with the updated mixer and receiver, `APEX_E2E_TRACK=singapore APEX_E2E_WEATHER=nightRain` and the same GPU, trio and roof settings, passed 55/55 in 185.7 seconds with zero skips. Five-second loopback delivered 600/600 packets at 1.7 ms p95. The rendered peers sent 103/110 snapshots per second with 1 ms RTT and no rejected packets. The host averaged 28 FPS, p50 / p95 / p99 of 33.3 / 51.0 / 116.6 ms. The guest averaged 25 FPS with 33.4 / 82.8 / 166.9 ms. The race passed the functional checks and missed the performance target.

### Graphics measurements

Headless Chrome on Windows, ANGLE Intel UHD Graphics (0x00008A56), Direct3D 11, 1280 × 720. `tools/stress-qa.js` uses local Three.js r128 and samples drawn-frame intervals after 30 warm-up draws. Reported calls include both views, mirrors, shadows, reflections and lens work when active. Pass CPU timings are nested and include driver waits. They are not GPU timer queries. Set `APEX_FRAMES`, `APEX_TRACKS`, `APEX_MODES`, `APEX_WEATHER` and `APEX_QUALITY` to select cases. Grid and split use 32 cars. Duel uses two. The cockpit pair is the Bolide and Huayra R Evo.

- [x] Classic night rain, Medium, 240 frames during development. Solo, grid, duel and split averaged 60.1, 55.2, 60.1 and 48.9 FPS. The corresponding p95 intervals were 16.8, 33.3, 16.9 and 33.4 ms. Split submitted 388 calls and 412,391 triangles per frame.
- [x] The first eight-circuit split night rain sweep (90 frames each) ranged from 31.1 FPS at Sepang to 53.5 at Classic. After further batching, a 120-frame sweep under memory pressure (~170 MB free) dropped to 21.8–35.3 FPS. Monaco recorded a 699.1 ms frame. Sepang averaged 467 calls compared with 557 in the earlier sweep. The runs have different load and duration.
- [x] Classic split, Medium, 120 frames per condition. Sunny, dawn, sunset, night, rain and night rain averaged 52.2, 57.2, 57.7, 57.2, 29.8 and 47.4 FPS. Rain had a 50 ms p95 and 233.1 ms p99. Night rain had a 33.4 ms p95 and 33.7 ms p99.
- [x] A short Classic solo night rain sweep at Low, Medium, High, Epic, Ultra and Auto completed all six settings. Ultra averaged 42.9 FPS at 49.1 ms p95. Auto selected Low on this adapter. These 60-frame smoke tests do not establish sustained performance.
- [x] After the timing adjustment a 720-frame Classic split Auto trace averaged 56.4 FPS in rain, with frame p50 / p95 / p99 of 16.7 / 16.9 / 33.3 ms. The worst frame was 432.9 ms, and the bounded local clock discarded 239.9 ms across the race including warm-up. Night rain averaged 59.6 FPS, 16.6 / 16.9 / 17.4 ms and a 50.2 ms maximum with no discarded time. The tests share a browser, so the second race can reuse shaders and car data.

#### Paired workload

`tools/upgrade-qa.js before bench nightRain` and `after bench nightRain`, then `rain`, with `APEX_CAR=18 APEX_FRAMES=240 APEX_QUALITY=Medium APEX_LOCAL_THREE=1`. The original runtime files were in `OUT/base`. Both builds used Classic, the same seeded grid, cockpit views, mirrors, shadows and injected wheel slip and impacts. These measurements followed the graphics recovery fix and preceded the final local timing adjustment.

| Weather and cars | Build | FPS | Frame p50 / p95 / p99 (ms) | Calls | Triangles |
|---|---|---:|---|---:|---:|
| Night rain, 32 grid | v41 | 59.6 | 16.7 / 16.8 / 18.1 | 290 | 280,105 |
| Night rain, 32 grid | v42 | 60.1 | 16.6 / 17.0 / 17.2 | 216 | 280,753 |
| Night rain, 32 split | v41 | 53.2 | 16.7 / 33.3 / 33.8 | 535 | 410,460 |
| Night rain, 32 split | v42 | 58.4 | 16.7 / 17.0 / 33.3 | 388 | 408,945 |
| Rain, 32 grid | v41 | 54.6 | 16.7 / 33.3 / 33.8 | 292 | 280,751 |
| Rain, 32 grid | v42 | 59.3 | 16.6 / 16.9 / 33.2 | 216 | 280,467 |
| Rain, 32 split | v41 | 36.6 | 17.0 / 50.0 / 66.5 | 530 | 424,027 |
| Rain, 32 split | v42 | 35.8 | 32.6 / 49.9 / 65.7 | 395 | 427,575 |

Batching reduced split submissions by 25–27% with similar triangle counts. Daytime rain did not improve consistently. Repeated runs varied widely, including 36.2–53.2 FPS for the original night rain split case. A single pair cannot establish a sustained FPS gain. A separate 1,200-frame Auto night rain split run averaged 43.0 FPS with 16.7 / 33.5 / 50.0 ms p50 / p95 / p99. Auto used its existing Low tier, dynamic resolution and 30 Hz fallback. The later adjustment allows an earlier 60 Hz probe after two stable windows with at least 90% of CPU submissions below 14 ms.

#### Shader and geometry investigations

`APEX_TRACE=1` in `tools/stress-qa.js` records 120-frame windows, long CPU passes, new shader programs and disjoint-checked GPU timer samples where available. Detailed tracing adds CPU overhead. The GPU query covers the rendered views including mirrors and weather. The drawn-frame intervals also include browser scheduling.

- [x] A cold Auto Classic split rain trace recorded a 235 ms first draw of the Corvette physical material, on top of first-use delays for Mercedes and BMW materials. With a controlled preview compilation, preparing seven programs took 613 ms and used about 5 MB of additional JS heap. Worst frame time fell from 233 to 50 ms in this experiment. The peak GPU timer fell from 274.44 to 26.26 ms. Timing varies by load.
- [x] Production loading now compiles each distinct grid vehicle in a separate job before the start or lobby Ready signal. No new vehicle programs were recorded during the following 720-frame Classic and 480-frame Sepang and Monaco traces. A separate 233.3 ms frame still occurred at Classic, with a 36.47 ms peak GPU sample. Three subsequent cold loads had median boot, solo and AI times of 1956, 2377 and 1741 ms. The garage held 6 MB of JS heap after collection.
- [x] Auto checks the 75th percentile before reducing resolution. A regression test inserts a single 480 ms stall among 60 Hz draws. The stall stays in the stats without triggering another buffer resize. A second test checks sustained 33.34 ms intervals still trigger fallback.
- [x] `tools/draw-qa.js` compared the same two stopped cockpit views at 1280 × 720 with Medium shadows, one updated rear view, the wet lens and reflections. Interleaved 40 frames per variant. Combining the AI contact planes saved 39 draws. Separate terrain bounds let each camera reject hidden regions without changing the height field or normals. Counts below compare original planes plus one terrain mesh against both optimisations together.

| Circuit | Calls before / after | Triangles before / after | GPU p50 before / after (ms) | Pixels differing by over 3 RGB levels |
|---|---:|---:|---:|---:|
| Sepang | 503 / 484 | 526,436 / 508,420 | 21.95 / 21.70 | 0 |
| Monaco | 590 / 575 | 606,411 / 549,051 | 23.35 / 22.34 | 0 |
| Spa | 487 / 462 | 451,046 / 387,518 | 21.31 / 20.18 | 3 |
| Silverstone | 414 / 395 | 499,104 / 468,772 | 18.84 / 18.56 | 0 |

GPU p95 increased from 34.95 to 39.81 ms at Sepang, despite the lower median. The corresponding moving grid tests also varied. Sepang went from 42.8 to 36.7 FPS and Monaco from 32.6 to 35.7 FPS. This does not establish a speedup on every track.

- [x] At Monaco, batching 40 opaque landmark meshes into six spatial groups reduced calls from 575 to 519 in a further 36 frames per variant. Triangles went from 549,051 to 549,323. GPU median went from 22.84 to 21.30 ms and p95 from 24.66 to 25.53 ms. The starting view changed by at most three RGB levels. In a second run, `tools/draw-qa.js` compared 12 more positions with the two drivers facing opposite ways. Six pixels in total differed by more than three levels, at most two pixels in one split frame. All four terrain and contact geometry checks passed.
- [x] A separate experiment filtered terrain and architecture indices for each camera. A shared buffer increased Monaco CPU and GPU medians despite culling about 81,000 triangles. Per-camera buffers reduced GPU median by 0.63 ms in a stopped view but required additional per-camera memory and index uploads in motion. Neither prototype is enabled.

#### Moving split-screen grid

`APEX_DRIVE=1 APEX_QUALITY=Auto APEX_MODES=split` in `tools/stress-qa.js` runs the real countdown and supplies steering, throttle and brakes from the existing AI to both local drivers. It keeps the player physics, 30 opponents, cockpits and mirrors. The earlier stress cases use sustained throttle without steering.

- [x] A 2,880-frame Classic night rain drive reached 92% of the lap on both screens, averaging 55.8 FPS with p50 / p95 / p99 of 16.7 / 17.7 / 33.4 ms. A 749.2 ms frame warranted further tracing. In a separate 600-frame daytime rain drive, the Auto Low to Medium switch triggered ten new programs on frame 588. That frame took 882.5 ms, including 853.03 ms of GPU time. Two views spent 462 and 389 ms in the render calls. Sepang and Monaco also missed the 60 FPS target.
- [x] The loader now prepares the alternative shadow programs for Auto. In the next 1,080-frame night rain trace the upgrade at frame 865 created two depth programs and no new vehicle programs. The worst interval in that 120-frame window was 67 ms. A later interval still took 333.1 ms, and the race averaged 54.6 FPS. Peak measured GPU time was 48.72 ms. Daytime rain averaged 44.3 FPS and did not promote in that run. Auto changes depend on load, so these runs cannot be treated as a controlled pair.
- [x] The strengthened terrain checks compared every cell's triangle indices, vertex bounds, normal and UV references on all four circuits. The subsequent recovery and vehicle controls checks passed.
- [x] `APEX_PROMOTE=1` forces the Auto upgrade with synthetic headroom after 30 warm-up draws. Both cold runs in rain switched on shadows and only compiled two depth programs during the measured 120 draws. Changing the first resolution increase from 0.6724 → 1 to 0.6724 → 0.807 reduced the largest frame in these two samples from 116.5 to 83.2 ms. Different system load prevents attribution. The graphics unit test checks that steady headroom restores full Medium resolution, a demotion avoids double reduction and manual settings bypass staging.
- [x] A subsequent 3,600-frame Classic split night rain Auto drive reached 27% of lap two for both players. Over 65.42 race seconds, the test averaged 55.5 FPS and 285 calls with p50 / p95 / p99 of 16.7 / 33.2 / 33.6 ms. The worst interval was 149.4 ms. No local simulation time was discarded. Two further Singapore night rain online tests with seven virtual opponents survived context loss. They varied from 59.2 FPS at 17.1 ms p95 to 32.8 FPS at 100 ms p95. Fresh and upgraded caches both served the offline garage with the versioned transport, and direct-file startup passed again.
- [x] `APEX_AUDIO=1` enables the live Web Audio mix in the driving benchmark. The previous split performance runs left the mixer inactive. In four 360-frame Auto runs the audio clock advanced throughout and no simulation time was discarded. Classic rain and night rain averaged 57.3/55.7 FPS with p95 17.7/33.2 ms and p99 33.3/33.9 ms. Monaco averaged 31.0/30.3 FPS with p95 49.6/49.6 ms and p99 66.4/66.0 ms. `tools/conditions-qa.js storms` verified 1,577 steps with steering and throttle per single/split wet preset. `mirrors` checked moving pixels in each rear view, including all six at 1024 × 560.
- [x] Windows Playwright Firefox 162 and WebKit 27.2 (`APEX_ENGINE=firefox` or `webkit`) both started and ran Classic night rain at Medium with active mirrors. In 60-frame smoke checks Firefox reported ANGLE Intel HD D3D11 or similar, 43.0/44.5 FPS solo/split, p95 41.1/33.3 ms. WebKit returned the generic string “Apple GPU” on this Windows system, 40.5/28.3 FPS, p95 31/48 ms. These results do not establish native Safari, macOS or phone performance.

- [x] After the Terzo fix, all four 600-frame Auto split drives completed with a 32-car grid and audio active. Monaco rain reached 18.8 race seconds, beyond the earlier 12.47-second stop.

| Circuit and weather | FPS | Frame p50 / p95 / p99 (ms) | Worst (ms) | Discarded time (ms) |
|---|---:|---|---:|---:|
| Monaco rain | 34.9 | 33.2 / 33.9 / 50.8 | 265.2 | 58.6 |
| Monaco night rain | 31.8 | 33.3 / 33.8 / 50.0 | 198.4 | 0 |
| Sepang rain | 31.3 | 33.3 / 33.7 / 50.4 | 183.1 | 0 |
| Sepang night rain | 50.6 | 16.7 / 33.4 / 34.4 | 49.7 | 0 |

#### Final local checks

- [x] After both audio changes and immediate stale-warning recovery, `tools/recovery-qa.js`, `tools/cache-qa.js`, `tools/file-qa.js` and `tests/audio-playwright.js` passed again. Upgrade and fresh install each cached 41 files and opened the garage offline. The online audio run covered countdown, peer recovery, resuming, rematch and saved-room rejoin. Syntax and Git whitespace checks passed.
- [x] Two more 600-frame drives with Auto, audio, both cockpit views and 30 AI opponents in night rain on Intel UHD at 1280 × 720. Classic averaged 59.1 FPS, 16.7 / 17.1 / 33.2 ms p50 / p95 / p99, 49.9 ms max. Monaco averaged 55.2 FPS, 16.7 / 33.3 / 33.6 ms, 50 ms max. Neither discarded simulation time. Auto ended on Low with no sun shadows and pixel ratios 0.6724 and 0.5917. The samples covered 10.66 and 11.51 seconds of race time in the same browser. Monaco could reuse assets from Classic.

- [x] Cold Monaco night rain, 4,200 measured frames with the same grid and sound. Both players reached lap two (7% and 6%). Across 90.41 race seconds the game averaged 46.9 FPS at 376 calls per frame, p50 / p95 / p99 of 16.7 / 33.4 / 49.8 ms and 266 ms max. The simulation discarded 3.07 ms. The audio clock advanced 90.39 s. Auto ended at Low with a 0.5648 pixel ratio and sun shadows off. There were no recorded race faults. The difference from the short run shows why a brief near-60 result is insufficient.

#### Split garage and race follow-up

- [x] The previous full-screen shop hid the other model, arrows and Customise button. Each split player can now paint, rotate and restore the original finish independently. Both palettes can stay open. They use the existing per-player, per-car save keys and the two existing viewports. The original full-screen shop remains available for single player and online.
- [x] Edge, `tools/split-paint-qa.js`, reduced motion. With both players in the same LaFerrari, the opposite half of the showroom produced a byte-identical PNG after painting and after dragging, in both directions. Tested changing the other car, both trays at once, keyboard wrap, Escape, Done, original paint, a locked livery, leaving split at 1023 px, and returning to solo. All twelve buttons per side passed hit and overflow checks at 1024 × 560, 1025 × 768, 1366 × 768, 1920 × 1080 and 2560 × 1080.
- [x] The first `tools/driver-qa.js` run exposed a disconnected Back button in the full-screen shop. After restoring the handler, Edge passed all 140 paint combinations, six locked liveries, separate race colours, stored laps and paints with local Postgres fixtures, account screens, controls, resize and cameras.
- [x] Added a 1024 × 1366 desktop window to `tools/split-paint-qa.js`. Initially the two-row race settings obscured the swatches and the player input selectors overlapped navigation. Reserving space for the extra rows fixed both. All six viewport checks passed together, including a click on the single-player Back button.
- [x] `tests/timing.test.js` fed the real contact solver's 1.12 m separation into the 120 Hz snapshot buffer at zero speed. The 120 ms prediction moved the stopped car to −12.6784 m. With the speed bound it holds −1.12 m. The second regression covers a diagonal correction, steady lateral movement, reverse, halfway interpolation, damping and holding through a longer outage. Both failed before the fix. All 13 checks in the timing and network test files then passed. The packet layout is unchanged.
- [x] Chrome, Intel UHD Graphics 0x00008A56, D3D11. `tools/draw-qa.js` now places a rival far from P1 but four metres ahead of P2, then changes steering, roll and yaw. Skipping hidden vehicle transforms and refreshing newly visible details in the second view preserved the exact wheel matrices and RGB values on all four tracks. The median primary update for 32 vehicle roots fell from 0.910 to 0.110 ms at Monaco, 0.785 to 0.090 ms at Sepang, 0.755 to 0.100 ms at Spa and 0.965 to 0.100 ms at Silverstone. Each timing used 12 interleaved groups of 20 updates. These timings only measure the transform work.
- [x] Chrome profiling, 700 moving Monaco night rain split frames at 1280 × 720 with Auto and sound. 51.1 FPS, p50 / p95 / p99 of 16.7 / 33.5 / 35.0 ms, max 38.2 ms and 321.2 ms discarded including warm-up. The CPU profiler attributed 78.5% of samples to rendering and 11.0% to simulation, including nested calls. Profiling adds overhead.
- [x] On the same Intel GPU in Edge, `tools/vehicle-controls-qa.js` passed emulated touch and gyro, portrait recovery, camera anchors, roof ownership and 32 independent cars. Two Singapore night rain Medium runs of `tools/online-stress-qa.js` with 160 frames and seven synthetic peers recovered all seven cars after graphics loss. FPS was 57.9 and 58.8, p50 / p95 / p99 was 16.7 / 17.4 / 33.4 ms and 16.7 / 17.4 / 32.9 ms. Simulation measured 119.8 and 120.2 Hz with zero time discarded.

#### Edge follow-up with Intel UHD Graphics 0x00008A56, D3D11

- [x] After the garage and contact prediction fixes, the serial suite passed 57/57 in 216.35 s with no skips. GPU, three-player and removable roof checks were enabled, using Monaco night rain. The loopback delivered 597/597 snapshots at 1.7 ms p95. Both players recovered a missed resume message and a broken PeerJS link, reached results, saved laps and started a rematch. Both saw the lightning strike at 35.008 race seconds. The two Edge processes reported 1 ms RTT, 81 and 90 sends/s and zero rejects. The rendered host reached 48 FPS with p50 / p95 / p99 of 16.8 / 49.8 / 50.5 ms. The guest reached 29 FPS at 33.3 / 49.8 / 99.8 ms.
- [x] `tools/recovery-qa.js` passed the context resets, paint, circuit change, retry and diagnostic history checks. `tools/cache-qa.js` loaded the offline garage after upgrade and fresh installation with 41 files including the v42 stylesheet. `tools/file-qa.js` passed direct launch, settings migration, Classic drive, restart and Marina Bay solo.
- [x] Moving split screen, 900 measured frames per circuit at 1280 × 720 in night rain with both cockpits, mirrors, sound and 30 AI cars. Auto ended at Low, pixel ratio 0.6724, sun shadows off. Classic reached 54.9 FPS at p50 / p95 / p99 of 16.7 / 33.3 / 34.3 ms and 66.5 ms max, averaging 284 draws and 286,623 triangles. Monaco reached 56.8 FPS at 16.7 / 33.2 / 33.6 ms and 34.7 ms max, averaging 390 draws and 411,257 triangles. Neither discarded simulation time. Monaco ran second in the same browser.
- [x] Two-player network benchmark with rendering disabled. Healthy adaptive rate reached 119.2 Hz per link at 5.5 ms p95 one-way latency. With a simulated 4 KB/s cap, sends averaged 31.9 Hz, peaking at 288 queued bytes. Under high latency, the maximum position change between probes was 6.96 m. A disconnect following simulated relay conditions took 8.5 s to recover. Repeating with `APEX_BENCH_FOCUSED=1 APEX_BENCH_PLAYERS=2 APEX_BENCH_RECONNECTS=4` yielded 1347, 1316, 8423 and 1300 ms. In the slow trial the dialler stayed in ICE checking, waited 6 s to time out, then held another 1.2 s before retrying.

- [x] `tests/net.test.js` reproduced a channel opening before the roster arrived. Its pending connection missed the snapshot reset and pause broadcast. Binding an already-open channel now runs those steps once. Tests also cover a duplicate bind, late events from a superseded link and fallback after two failed retries. The first replacement of an established in-race link dials after 100 ms and has 2.5 s to open. Further retries back off from 600 ms and retain the six-second negotiation window.
- [x] With only the retry and binding changes, six alternating disconnects took 3865, 695, 3910, 3944, 747 and 11134 ms. The slowest trial hit two consecutive timeouts. An isolated comparison using just the final simulated relay profile and logging candidate delivery completed six reconnects in 632–1040 ms with on-demand ICE gathering. With a pool of two, five took 784–1698 ms and one timed out before recovering at 5550 ms. This comparison is specific to these Edge sessions.
- [x] Switched to on-demand gathering. A fresh `APEX_BENCH_RECONNECTS=6` run after all seven simulated network conditions recovered in 881, 810, 829, 830, 816 and 671 ms. Each required replacement channels carrying fresh state on both peers. Healthy adaptive sends averaged 119.4 Hz at 4.8 ms one-way p95. The constrained 4 KB/s case averaged 32 sends/s at 129.5 ms p95, peaking at 288 queued bytes. The high-latency case still saw a maximum change of 6.19 m between probes. Rendering was disabled for these measurements. The relay test simulates latency, loss and relay statistics.
- [x] Extended `tools/split-paint-qa.js` to start a 32-car race via Start race while both palettes are open. It verified the correct paint on each live model, both editors closed, and both Customise buttons visible on return. JavaScript syntax and Git whitespace checks passed.

- [x] Final serial run after the reconnect changes. `APEX_GPU=1 APEX_TRIO_TEST=1 APEX_E2E_TRACK=monaco APEX_E2E_WEATHER=nightRain APEX_ROOF_TEST=1 node --test --test-concurrency=1 tests/*.test.js` passed 57/57 in 204.80 s, zero skips. Loopback delivered all 600 packets at 1.6 ms p95. The rendered peers each sent 106 updates/s, received 104 and 109 updates/s with zero rejects and measured 1 and 2 ms RTT. Both recovered the missed resume and mid-race disconnect, saved laps, reached results and started a rematch. Host and guest averaged **27 and 28 FPS**. Frame p50 / p95 / p99 was **33.3 / 50.3 / 99.6 ms** and **33.3 / 50.4 / 116.9 ms**. The network-only results do not establish smooth rendered multiplayer on this machine.

#### Cockpit changes and track buffers

- [x] Edge on ANGLE Intel UHD Graphics 0x00008A56, D3D11. The indexed cockpit batches retained every original position, normal and UV in triangle order on all 20 models. Summing the affected buffers across the models, 464,484 vertices became 122,018, and 13,738,176 bytes became 4,379,200, including indices. In a 32-car Classic split race at Medium in night rain, a local comparison of both cockpits at centre and at each steering lock found zero changed RGBA channels.
- [x] `node tools/camera-qa.js` starts both drivers in chase at 1280 × 720, Monaco night rain, 32 cars. Before preloading, Auto spent 166.5 ms drawing the first simultaneous switch to cockpit, built both interiors and created two programs. The next switch to cockpit took 21.6 ms. After submitting a covered frame, two cold Auto runs took 28.3 and 24.8 ms on the first switch, with zero new programs. Load times were 8.11 s before and 9.29 and 7.73 s after. Medium measured 34.3 ms on first switch, with a 50.1 ms worst interval over the following 18 draws. The test also checks saved camera choice and mirrors with only one cockpit active.
- [x] `node tools/vehicle-controls-qa.js` verified a compact touch cockpit was replaced by a full-width split layout for the same model. The old dashboard texture was disposed, the shared arm geometry remained and only one rig was attached. The 57-test serial suite after the cockpit work passed in 220.00 s. The loopback delivered 600/600 at 1.5 ms p95. Both rendered peers recovered the link and saved their laps. They sent 96 and 105 updates/s with zero rejects. Host and guest averaged 24 and 29 FPS, p50 / p95 / p99 of 33.3 / 98.8 / 116.2 and 33.3 / 49.8 / 66.8 ms.
- [x] All eight tracks, local before/after comparison. The wall and fence meshes used 235,664 vertices in place of 353,496 across the tracks. The expanded positions, normals, UVs, colours, winding and visible index sequences matched. Over 80 positions per circuit with two headings, alternating single and separated split views, the track strips marked 53,557,068 index bytes for upload, down from 117,708,240. This measures requested updates, not actual bus throughput. `tests/graphics.test.js` checks both kinds of strip, empty and restored ranges, reversed winding and a camera change that requires no new upload.
- [x] Moving split drives after the track changes, 900 frames each, same Intel adapter at 1280 × 720, night rain, 30 opponents, sound, both cockpits and mirrors. Classic averaged 54.0 FPS, p50 / p95 / p99 of 16.7 / 33.3 / 49.9 ms, 100.1 ms max. Monaco averaged 51.8 FPS, 16.7 / 33.3 / 33.9 ms, 50 ms max. Auto ended on Low, pixel ratio 0.6724, sun shadows off. No simulation time was discarded. These runs still miss the target.
- [x] `tools/split-paint-qa.js` checked release of the garage-only 1920 × 1080 background texture and its canvas during the race and a byte-identical background on return. Split editing, the recovery tests, upgraded and fresh offline installs, direct-file launch and all 48 circuit and weather combinations passed after the garage change.

#### Rivals menu and remote motion

- [x] Split Screen now shares the Single Player Rivals styling and AI robot. The second choice, 1v1, has two driver silhouettes. The internal values remain `ai` and `duel`. Edge verified keyboard and pointer selection, switching between modes with a different choice in each, both icons, two side-by-side options, the difficulty field and starting both races. With AI enabled the start grid contained 32 cars. With 1v1 selected at 1024 × 560 it contained two local players. Both colour trays and Rivals remained usable through 2560 × 1080 and at 1024 × 1366.
- [x] A replay using the real 120 Hz buffer, collision sampling and model update found a 1.194 m difference between the drawn and buffered positions at 80 m/s, 60 Hz rendering and perfect packet delivery. Rendering now advances along the sampled velocity up to the buffered position, smoothing remaining corrections. Collision physics, packet format and buffer delay are unchanged. `tests/timing.test.js` checks under 1 mm error at steady speed in both directions for every combination of 30, 60 and 120 Hz draws and sends. It also checks lateral corrections, packet gaps, stationary separation, a deck change and rejoining.
- [x] Edge, ANGLE Intel UHD Graphics 0x00008A56, D3D11. `APEX_PLAYERS=2,8 APEX_FRAMES=240 APEX_TRACK=singapore APEX_WEATHER=nightRain APEX_QUALITY=Medium node tools/online-stress-qa.js`. One rendered 1280 × 720 client, local WebRTC and synthetic opponents at 18 m/s. The position error is measured against the buffered sample on each draw, excluding transit and the jitter buffer. No simulation time was discarded.

| Cars | Visual smoothing | Error p50 / p95 / p99 (mm) | FPS | Frame p50 / p95 / p99 (ms) | Round trip p95 (ms) |
|---|---|---|---:|---|---:|
| 2 | Before | 268.4 / 308.0 / 376.7 | 49.7 | 16.7 / 33.3 / 116.6 | 39.4 |
| 2 | After | 0.0 / 3.3 / 10.1 | 54.8 | 16.7 / 33.0 / 49.6 | 47.8 |
| 8 | Before | 266.4 / 315.2 / 337.8 | 56.5 | 16.7 / 32.0 / 35.1 | 44.9 |
| 8 | After | 0.0 / 3.7 / 10.4 | 42.8 | 16.9 / 34.7 / 66.6 | 74.2 |

The eight-car follow-up had worse frame times and round trips despite improved model alignment. These sequential samples do not isolate a frame-rate or transport improvement.

- [x] On the Rivals and remote motion build, the serial Node suite passed 59/59 in 218.21 seconds, zero skips, with GPU, trio and roof checks and Monaco night rain. Loopback received 600/600 snapshots at p95 2.3 ms. The two Edge clients sent 89 and 95 updates/s with zero rejects, measured 2 and 3 ms RTT, recovered pause and disconnect, saved both laps and started a rematch. The host averaged 29 FPS with p50 / p95 / p99 of 33.3 / 50.0 / 82.8 ms. The guest averaged 28 FPS at 33.4 / 49.9 / 99.8 ms.
- [x] `tools/split-paint-qa.js` exposed a WebKit keyboard defect after clicking Player 2’s Original paint. Focus left the palette and Left Arrow did not wrap to the last colour. Each swatch now takes focus when selected. The full garage test then passed in Edge and Playwright WebKit and Firefox on Windows, using `APEX_ENGINE=chromium`, `webkit` and `firefox`. Edge and WebKit used illustrated option cards. Firefox used native options with symbols in both modes. Verified both race starts and return, unchanged opposite previews, focus, six viewport sizes, independent colour choices, the locked livery and the single-player shop.
- [x] After the focus fix, `tools/cache-qa.js` checked 1v1 offline on both an upgrade from v41 and a fresh installation. Each cached 41 files. `tools/file-qa.js` passed startup, icon, navigation, settings migration, Classic driving and restart and Marina Bay solo. JavaScript syntax and Git whitespace checks passed.

#### Wet grid after the garage and rivals changes

Edge, Intel UHD Graphics 0x00008A56, D3D11, 1280 × 720, Auto, two cockpit views with mirrors and sound, 30 AI opponents. `APEX_TRACKS=classic,monaco APEX_WEATHER=rain,nightRain APEX_FRAMES=600 APEX_MODES=split APEX_QUALITY=Auto APEX_AUDIO=1 APEX_DRIVE=1 node tools/stress-qa.js`. These four cases ran in sequence in one browser. All finished on Low with sun shadows off. The discarded-time counter includes the start lights and 30 warm-up draws, outside the frame percentiles.

| Circuit | Condition | FPS | Frame p50 / p95 / p99 (ms) | Worst (ms) | Final pixel ratio | Discarded (ms) |
|---|---|---:|---|---:|---:|---:|
| Classic | Rain | 37.3 | 33.2 / 33.5 / 49.8 | 83.5 | 0.5917 | 237.2 |
| Classic | Night rain | 57.7 | 16.7 / 17.4 / 33.4 | 34.1 | 0.6724 | 0 |
| Monaco | Rain | 51.0 | 16.7 / 33.4 / 34.0 | 50.1 | 0.6724 | 0 |
| Monaco | Night rain | 32.6 | 33.3 / 33.6 / 49.9 | 199.8 | 0.5110 | 0 |

- [x] Added separate countdown, warm-up and measured intervals to `tools/stress-qa.js`. In two new cold Classic rain runs, worst countdown frames were 100 and 116.7 ms. Warm-up peaked at 33.4 and 49.7 ms. The 360 measured draws averaged 53.9 and 57.2 FPS, p50 / p95 / p99 of 16.7 / 33.3 / 33.7 and 16.7 / 17.3 / 33.4 ms. The worst driving frames were 49.9 and 50 ms. Neither run discarded time in any phase. The earlier loss cannot reliably be assigned to a specific phase retrospectively.

#### Visible scenery in split views

- [x] `APEX_SCENERY=1 APEX_FRAMES=24 node tools/draw-qa.js` at Medium and Low. Edge on Intel UHD Graphics 0x00008A56, D3D11, 1280 × 720, 32 cars, night rain. Compared individual cells with a cache of visible instances for each camera. Both paths draw the same objects, with the same layers, tints, materials and shadow coverage.
- [x] All 208 comparisons had identical RGB values and triangle counts. Each run checked the starting grid, then 12 locations with both mirrors refreshed, opposite headings and alternating nearby and half-lap separation. No GL errors. In all 16 grid tests, injecting a draw failure restored visibility. Repeating the same view did not mark unchanged transforms or tints for upload.

GPU timer queries for the stationary grid, interleaving 24 submissions per path with both cockpits and one mirror refresh. Values show ordinary cells → cached cells. These GPU samples exclude simulation and presentation. Draw calls fell on every grid. Timing varied, especially the higher Classic Medium p95. The moving tests below measure full frame intervals.

| Circuit | Low draws | Low GPU p50 / p95 (ms) | Medium draws | Medium GPU p50 / p95 (ms) |
|---|---:|---|---:|---|
| classic | 336 → 275 | 9.89 / 12.39 → 9.68 / 11.99 | 393 → 351 | 16.93 / 18.98 → 16.54 / 31.43 |
| sepang | 441 → 420 | 16.37 / 23.64 → 16.27 / 22.9 | 484 → 463 | 20.8 / 23.44 → 19.46 / 20.72 |
| monaco | 481 → 429 | 15.78 / 17.27 → 14.84 / 17.01 | 519 → 461 | 20.6 / 22.42 → 20.24 / 23.02 |
| spa | 427 → 346 | 14.28 / 16.34 → 13.61 / 15.01 | 462 → 379 | 19.15 / 24.96 → 17.86 / 24.92 |
| silverstone | 360 → 336 | 11.64 / 13.86 → 12.16 / 13.77 | 395 → 371 | 17.41 / 19.72 → 17.62 / 20.43 |
| nurburgring24h | 366 → 303 | 13.5 / 22.78 → 12.78 / 17.28 | 400 → 340 | 17.18 / 19.2 → 16.92 / 18.76 |
| suzuka | 338 → 297 | 9.41 / 11.27 → 9.37 / 11.9 | 369 → 329 | 14.95 / 17.62 → 14.97 / 17.67 |
| singapore | 337 → 286 | 12.31 / 14.2 → 11.07 / 14.07 | 372 → 319 | 16.52 / 18 → 15.79 / 17.31 |

Repeated the 600-frame moving split-screen test above after the scenery change. All four runs included sound and mirrors. No simulation time was discarded during the countdown, warm-up or measured race. Auto chose different quality levels across runs, so these measurements cannot isolate the cache's contribution to FPS.

| Circuit | Condition | FPS | Frame p50 / p95 / p99 (ms) | Worst (ms) | Final pixel ratio | Sun shadows |
|---|---|---:|---|---:|---:|---|
| Classic | Rain | 59.2 | 16.7 / 17.0 / 18.5 | 66.5 | 0.8069 | On |
| Classic | Night rain | 55.6 | 16.7 / 33.2 / 33.8 | 34.9 | 1 | On |
| Monaco | Rain | 59.7 | 16.7 / 16.9 / 17.3 | 66.6 | 0.6724 | Off |
| Monaco | Night rain | 59.3 | 16.6 / 17.0 / 33.2 | 33.7 | 0.8069 | On |

- [x] Split garage checks passed at six viewport sizes, including both rivals choices and the two customisation trays. Forced three WebGL resets, a wet Monaco wall hit and an audio failure, swapped circuits, retried a failed draw and stopped a broken simulation safely. The v41 upgrade and fresh offline install each cached 41 files. Direct-file startup, restart and driving passed. `node tools/conditions-qa.js matrix` passed 48/48 circuit and weather combinations.

#### Independent mirror buffers

- [x] The two rear views reuse a camera. A new stationary test at Monaco Low found **4–10 redundant instance buffer updates** per four-view redraw. Each mirror now retains its own transforms and tints. Repeating all four views gave zero updates in every sampled position on all eight tracks at Low and Medium.
- [x] During development one Medium view at Suzuka and one at Sepang differed by one RGB level out of 255. At Sepang the same pixel repeated as 67 and 68. The cause remains unconfirmed. Added a fixed rain seed and animation time, plus per-view diagnostics that run on any difference. The strict zero-difference assertion remains in place. Two complete runs at Medium with the fixed conditions matched exactly, including all 12 positions and starting grids. The longer run measured 519 → 461 draw calls and 24.01 → 22.77 ms median GPU time at Monaco, with p95 29.32 → 29.53 ms.
- [x] The separate `APEX_FRAMES=8 node tools/draw-qa.js` check passed on Sepang, Monaco, Spa and Silverstone. It checks terrain indices and bounds, contact shadows, landmarks, second-player wheel alignment and GL errors.
- [x] Serial suite after the mirror fix, `APEX_GPU=1 APEX_TRIO_TEST=1 APEX_E2E_TRACK=monaco APEX_E2E_WEATHER=nightRain APEX_ROOF_TEST=1 node --test --test-concurrency=1 tests/*.test.js`, passed **59/59** in 219.43 s with zero skips. Five-second loopback delivered 600/600 at 1.9 ms p95. Two rendered peers sent 106 and 102 updates/s with 1 ms RTT and zero rejects. Both observed the same 35.008 s lightning strike, recovered missed resume events and reached the rematch. Host and guest averaged 30 and 29 FPS, p50 / p95 / p99 of 33.3 / 35.1 / 49.8 and 33.3 / 49.8 / 66.2 ms.
- [x] `APEX_RECOVER=1 APEX_PLAYERS=8 APEX_TRACK=singapore APEX_WEATHER=nightRain APEX_QUALITY=Medium APEX_FRAMES=180 node tools/online-stress-qa.js` recovered from forced context loss with all seven synthetic opponents visible. The rendered client reached 55.5 FPS with frames at 16.7 / 33.0 / 34.7 ms p50 / p95 / p99 and 35.1 ms worst. Simulation ran at 119.7 Hz with zero discarded time. Per-link sends and receives measured 79.0 and 79.3 Hz. Response p95 was 50.2 ms and rendered position error against the buffered pose was 11.9 mm p95.

- [x] The fixed rain run on Low also matched all 104 views. A synthetic 67-cell scene verified the two sign bits, a final group of three, sparse and empty views, exact positions and instance colours, and preserved shadow casters for both automatic and explicit shadow updates.

#### Wet split timing under load

Repeated the four 600-frame Auto drives with separate mirror buffers. Same Intel UHD hardware, 1280 × 720, Edge, audio, cockpit mirrors and 32 cars. The night-rain runs lost simulation time during driving. None of these runs lost time during the countdown or warm-up.

| Circuit | Condition | FPS | Frame p50 / p95 / p99 (ms) | Worst (ms) | Final pixel ratio | Discarded (ms) |
|---|---|---:|---|---:|---:|---:|
| Classic | Rain | 58.3 | 16.7 / 16.9 / 33.3 | 99.9 | 0.8069 | 0 |
| Classic | Night rain | 33.2 | 32.9 / 66.4 / 116.4 | 233.1 | 0.5110 | 87.47 |
| Monaco | Rain | 33.2 | 33.3 / 49.5 / 51.3 | 199.7 | 0.5110 | 0 |
| Monaco | Night rain | 37.0 | 17.1 / 49.9 / 100.0 | 316.4 | 0.5110 | 62.97 |

- [x] Isolated Classic night rain with `APEX_TRACE=1 APEX_FRAMES=900`. Average 36.2 FPS, p50 / p95 / p99 of 33.1 / 49.5 / 66.6 ms, worst 133 ms. No simulation time was discarded. Average main-thread frame work was 20.07 ms. GPU p50 / p95 / maximum was 10.68 / 23.83 / 113.57 ms across 899 samples. CPU and GPU work overlap. All sampled windows held 73 shader programs. This trace does not establish the cause of the two larger stalls.
- [x] A controlled 316.4 ms gap starting with an empty accumulator lost 66.4 ms before the fix. The local clock now runs up to twelve fixed 120 Hz steps, then caps outstanding work at 250 ms. The same gap and a synthetic 204 + 233.1 ms pair recovered every due tick. A simulated two-second interruption still discards 1.65 s. This increases the maximum recoverable local interval from 250 to 350 ms and can spread catch-up over additional draws. It does not shorten the initial frame stall. The online ticker is unchanged.

### Remaining verification

- [ ] Capture a trace of the original manual freeze. Browser crashes, operating-system process termination and permanently lost graphics contexts cannot be recovered in place by JavaScript.
- [ ] Repeat extended races on physical low-end phones, laptops and discrete GPUs, including thermal load, physical touch, gyro and gamepads.
- [ ] Verify 2–8 separate devices, authenticated cross-network play, genuine TURN, cellular handovers, and prolonged packet loss. Confirm p95 and p99 on each device. Single-machine synthetic traffic cannot certify these cases.

## Loading, split garage, online rooms and driver pages | v41 | 27 December 2026

### Local checks

- [x] With `APEX_GPU=1`, `APEX_TRIO_TEST=1` and `APEX_E2E_TRACK=singapore`, `node --test --test-concurrency=1 tests/*.test.js` passed **42/42** with zero skips in 242.2 s. The preceding Monaco night rain run also passed 42/42. The 120 Hz simulation and nine Float32 snapshot fields remain unchanged.
- [x] Playwright CLI and browser checks covered the HTTP garage, navigation, independent car and paint selection, controls, cameras, settings, weather, leader and guest layouts, and eight-driver room list. Checked 640 × 360 through 2560 × 1080, portrait and the 1024 × 560 split minimum, including scrolling and click targets. Repeated checks with `tools/browser-qa.js`, `--lobby`, `--weather` and `tools/garage-fit.js`. Touch and tilt inputs were simulated.
- [x] `node tools/driver-qa.js` covered the signed-in profile pencil, cancel and save, fullscreen on both driver pages, keyboard binding changes, account saves, 140 paint choices, six fixed liveries and both player slots. Local account fixtures use a simulated session. `node tools/driver-db-qa.js` exercised grants, isolation, validation, both paint slots, minimum times and public ranking fields on disposable PostgreSQL.
- [x] `node tools/file-qa.js` verified local file launch, driving, restart and Marina Bay. `node tools/cache-qa.js` checked upgrades from the v39 and v40 workers as well as clean installation. All 41 entries cached and the offline garage opened.
- [x] Applied [hypercar_roster](supabase/migrations/20261227144241_hypercar_roster.sql) for release after local testing. Confirmed the hosted migration version and both validated checks for 14 paintable models in either slot and 20 record IDs. No production test accounts, room rows or timing records were inserted.

### Loading

`node tools/loading-qa.js` used three fresh Chrome contexts per revision at 1280 × 720, locally served r128, network services isolated, and the same machine. The comparison used the pre-redesign v40 working tree with all 20 cars. Percentages count actual completed tasks through first render. There is no synthetic clock. The script checks monotonic progress through 100%, absence of loader animations, and 1- and 32-car grids.

| Median | v40 | v41 |
|---|---:|---:|
| Navigation to garage | 5,449 ms | 3,205 ms |
| Main thread task time to garage | 4,759 ms | 2,990 ms |
| JS heap after garbage collection | 14 MB | 6 MB |
| Backing storage after collection | 41 MB | 5 MB |
| Scene groups on opening | 41 | 2 |
| Uploaded geometries / textures on opening | 24 / 6 | 24 / 6 |
| First Classic solo load | 3,978 ms | 2,842 ms |
| First 32-car grid on the same circuit after solo | 816 ms | 2,017 ms |

The garage no longer builds an unused track and car fleet. The first AI grid now pays for those additional cars. Timing varied across these small samples. Memory columns cover JavaScript and backing buffers only. GPU allocation counts do not measure GPU time or total VRAM.

### Full frames and networking

Chrome with ANGLE D3D11 on Intel UHD Graphics (0x00008A56). `APEX_CAR=18`, `APEX_FRAMES=120`, `APEX_QUALITY=Medium`, `node tools/upgrade-qa.js after bench sunny`. Classic at 1280 × 720, 120 warm frames with cockpit mirrors, shadows and both views in split.

| Bolide | FPS | p50 ms | p95 ms | p99 ms | Calls | Triangles |
|---|---:|---:|---:|---:|---:|---:|
| Solo | 60.1 | 16.7 | 16.8 | 16.8 | 207 | 166,681 |
| 32 cars | 57.7 | 16.6 | 16.9 | 33.3 | 275 | 272,500 |
| Split, 32 cars | 44.5 | 16.8 | 33.5 | 33.8 | 548 | 401,204 |

- [x] Real PeerJS signalling and WebRTC data channels between separate Chrome processes with a local Supabase coordinator. The Singapore night rain and Monaco rain runs each delivered 600/600 loopback packets at 120 Hz with no rejects, p95 latency 2.0 and 1.6 ms respectively. In-race host/guest sends were 108/109 Hz and 104/103 Hz respectively, RTT 1–3 ms, zero rejects. This is local network timing.
- [x] Changed circuit, weather, lap count, rapidly cycled cars, changed paint, readied and drove. Verified collision feedback, lightning, simulated channel failure and PeerJS recovery, results, return to lobby, rematch with remote paint, open Jesko roof and leader removal. Cars were placed near the finish to test results. The adaptive buffer tests include a full history wrap and bursty timing.
- [ ] The 16.7 ms and 33.3 ms frame budgets are not guaranteed. Split p95 missed the fallback by 0.2 ms. Two concurrent browsers on this GPU recorded host/guest p95 of 50.7/49.4 ms in Singapore and 50.1/49.8 ms in Monaco rain. Physical mobile and controller testing, cross-network signed-in racing, NAT traversal via TURN and sustained eight-device play remain unverified.

## Terzo Millennio, Bolide and Huayra R Evo • v40 • 27 December 2026

### Models and source material

All 14 supplied images and the manufacturer references below were used for visual and technical study. The geometry, details and engine sounds are procedural. No photographs, external model files or recordings are redistributed. Dimensions and telemetry for the concepts include estimates. The game retains the same 120 Hz arcade handling for all 20 cars.

- [x] [Lamborghini Terzo Millennio](https://www.lamborghini.com/en-en/models/concept/terzo-millennio) — images 1–5. Graphite wedge with Y lamps, deep channels, carbon surfaces, copper wheel details and a single electric drive ratio. The motor sound follows wheel speed. There are no tailpipes, exhaust flames or vapour.
- [x] [Bugatti Bolide](https://newsroom.bugatti.com/press-releases/bugatti-photo-release-the-bugatti-bolide-is-real) — images 6–11. The blue and carbon concept guided the body, covered wheels, X lights and W16.4 fin. The rear reference guided the wing and diffuser. Four outlets sit between the rear lamps.
- [x] [Pagani Huayra R Evo Roadster](https://www.pagani.com/huayra-r-evo-roadster/) — images 12–14. White and gold No. 1, open roof panels around the central intake, exposed carbon, stalk mirrors, long tail, wing, diffuser and central quad exhaust. Six speeds and a [9,200 rpm limit](https://www.pagani.com/app/uploads/2024/02/Press-Release-Pagani-Huayra-R-Evo-ENG.pdf#page=5) drive the naturally aspirated V12 sound.

### Checks

- [x] With `APEX_GPU=1` and `APEX_TRIO_TEST=1`, `node --test --test-concurrency=1 tests/*.test.js` passed **42/42** in 224.6 s with zero skips. Original handling matched for 1,520 ticks per car. A previous concurrent software-rendered run timed out during guest loading.
- [x] The local multiplayer coordinator and two Chrome processes used real WebRTC. Loopback delivered 600/600 snapshots at 120 Hz, p95 latency 1.6 ms. In race one the host and guest sent 71 and 63 Hz with zero rejects and frame p95 of 49.8 ms on both. Reconnect, results and return to lobby passed. After selecting the Terzo in the lobby, a Bolide raced a purple Huayra in the rematch. Both clients verified the remote model and paint. The fixture positions cars near the finish for results. The compatibility tag is `apex17`. The original roster indices and nine-float packets are unchanged.
- [x] Playwright CLI in Chrome cycled all three models, applied purple, red and blue respectively, then restored Original with no console errors or warnings. A separate keyboard run drove each custom finish on Classic, Marina Bay in night rain and Spa respectively. It checked acceleration, cockpit, rear view, reset, audio and exhaust activity. After reload each retained its paint and ran against a differently painted copy at 1024 × 560 with independent rain effects.
- [x] `node tools/driver-qa.js` covered 140 paint combinations, 14 factory finishes, six locked cars, both player slots and saved times. `node tools/driver-db-qa.js` checked both paint slots and records for all three new IDs on disposable PostgreSQL. The [constraint migration](supabase/migrations/20261227144241_hypercar_roster.sql) was tested locally at this stage. See v41 for its release.
- [x] `node tools/file-qa.js` passed direct file startup, local driving, restart and Marina Bay. With `APEX_SOURCE` pointing to the previous worker, `node tools/cache-qa.js` checked v39 to v40 and a fresh v40 install. Both cached 41 files and loaded all 20 cars offline.
- [x] `node tools/browser-qa.js --weather` found both headlight lenses on all 20 models. Combined night and rain, tunnel transitions, thunder, ambient sound, mute and navigation fit passed.
- [x] `node tools/garage-fit.js http://127.0.0.1:8000/` checked garage sizing and hit targets at 640 × 360 through 2560 × 1080, portrait and minimum split. `node tools/vehicle-controls-qa.js` covered touch combinations, camera anchors, simulated gyro, portrait recovery and a 32-car field. Physical phone controls, sustained thermal performance and authenticated cross-network play remain unverified.
- [x] With `ONLY=terzo,bolide,huayra`, `node tools/car-review.js v3 --rig --race` checked dimensions against game profiles, wheelbase, steering pivots, hands, lamps, exhaust positions, finite geometry, paint materials and both levels of vertex colours. Inspected showroom, track and cockpit views.
- [x] Five-second Web Audio renders at 32 kHz with a shared acceleration and lift trace produced absolute peaks of 0.086, 0.385 and 0.392 in roster order. At a fixed 6,000 rpm the Bolide's firing peak was 800 Hz. The Pagani's peaks at 600, 1,200 and 1,800 Hz reflect its six firings per revolution and tuned upper harmonics. The stationary Terzo's base tone was 53 Hz.

### Rendering measurements

Chrome on Intel UHD Graphics (0x00008A56), ANGLE Direct3D 11, 1280 × 720, Medium, sunny Classic. Each run sampled 120 warmed cockpit frames including shadows, mirrors and both views in split-screen. Set `APEX_CAR` to 17, 18 or 19, `APEX_FRAMES=120` and `APEX_QUALITY=Medium` for `node tools/upgrade-qa.js trio bench sunny`. Calls and triangles are frame averages.

| Car | Field | FPS | p50 ms | p95 ms | p99 ms | Calls | Triangles |
|---|---|---:|---:|---:|---:|---:|---:|
| Terzo | Solo | 60.1 | 16.7 | 16.8 | 17.0 | 203 | 152,478 |
| Terzo | 32 | 60.1 | 16.7 | 16.8 | 16.9 | 270 | 257,204 |
| Terzo | 32 split | 59.6 | 16.7 | 16.8 | 16.9 | 522 | 374,035 |
| Bolide | Solo | 58.6 | 16.7 | 16.8 | 33.4 | 204 | 165,398 |
| Bolide | 32 | 59.6 | 16.7 | 16.9 | 17.0 | 275 | 272,063 |
| Bolide | 32 split | 56.3 | 16.6 | 16.9 | 33.4 | 528 | 390,739 |
| Huayra | Solo | 60.1 | 16.6 | 16.8 | 16.8 | 206 | 168,886 |
| Huayra | 32 | 60.1 | 16.7 | 17.0 | 17.5 | 275 | 276,583 |
| Huayra | 32 split | 48.7 | 16.7 | 33.4 | 33.9 | 542 | 400,956 |

Median frame times met 16.7 ms. The Huayra split-screen p95 exceeded the 33.3 ms fallback target by 0.1 ms in this short sample. The isolated close models drew 45,892 / 54,446 / 57,932 triangles in 23 / 25 / 26 calls respectively. Medium distance used six calls per car. Distant cars used three calls and 1,284–1,340 triangles each.

## Driver pages and garage update • v39 • 27 December 2026

### Driver pages and racing

- [x] The garage, full-page Profile and Leaderboard reuse the circuit picker's inline flags. Classic uses the chequered flag. Each of the eight personal-best rows opens the matching circuit. Google sign-in uses the existing web session. A direct file launch stores progress locally.
- [x] Eleven cars have ten colour swatches plus Original. Locked cars keep a disabled Customise button. The Corvette artwork now uses a transparent decal layer over metallic gold or the selected paint. It shares the existing texture across colours. The supplied photograph and screenshots guided the colour and layout. No photographs or new third-party assets are bundled. Icons are inline vector paths.
- [x] Local progress is separated by account and by split-screen slot for paint. Either player can improve the account's best time. A reset invalidates that player's current timed lap. The next lap is eligible. The game records improvements at the timing line even if the driver quits before the results screen.
- [x] The Supabase migration is in `supabase/migrations/20261227072242_driver_records.sql`. Boards show the first 50 drivers per circuit and the signed-in driver's place. Earlier achievements break ties, then the account ID breaks any remaining tie. IDs, email addresses and paint preferences stay out of the public result. Times come from the client. This version does not provide server-verified anti-cheat.
- [x] `node tools/driver-db-qa.js` ran the migration against disposable PostgreSQL with simulated auth roles. Checked anonymous reads, write denial, account boundaries, invalid data, both paint slots, restoring one original finish, replacing slower times, sorting and public fields. No tests applied changes to a hosted database.
- [x] `node tools/driver-qa.js` used the real web UI and isolated PostgreSQL with a simulated Google callback. Verified 110 paint combinations, 11 factory resets, 6 locked liveries, Corvette decal materials, keyboard cycling, independent red/blue same-model starts and P2 factory restoration. Controlled timing-line events verified start exclusion, a reset, a clean P1 lap and a faster P2 lap. Reload, guest import, editing 20 icons and 10 colours, save failure and recovery, switching pages, logout, eight boards and all crown colours passed. The split button changed visibility at the 1024 × 560 boundary.
- [x] Garage layout and hit tests ran at 640 × 360 through 2560 × 1080, including portrait and minimum split. `node tools/browser-qa.js --weather` checked long labels, six conditions, headlight lenses on 17 models, tunnel transitions, ambient rain, thunder and mute. `node tools/vehicle-controls-qa.js` checked simultaneous touch inputs at 640 × 360, 844 × 390 and 932 × 430, camera anchors, portrait recovery, simulated gyro and 32 distinct race models.
- [x] Playwright CLI ran `tools/vehicle-controls.js` against Chrome. Garage arrows, choosing a finish, solo driving, centre-seat cockpit, rear view, sound, handbrake, pause and duplicate-model split at 1024 × 560 passed.
- [x] The local review demo passed all 20 screenshot loads, section and arrow navigation, test sign-in, temporary account saves, all 11 paint targets in landscape and portrait, reloading Original and sign-out. It is separate from the shipped game. No production login or real driver data was used.
- [x] `node tools/browser-qa.js --mobile` passed first-tap fullscreen, repeated toggles, denial recovery, HUD, windowed camera and restart.

### Regression suite and offline checks

- [x] With `APEX_GPU=1`, `node --test --test-concurrency=1 tests/*.test.js` passed **42/42** in 245.7 s with zero skipped. The 120 Hz loopback delivered 600/600 snapshots without drops or rejects. Two browser processes with the local coordinator and actual PeerJS WebRTC drove in Monaco Night Rain, saw the same flash, tested contact and mirrors, reconnected, saved both laps, reached results, returned to the lobby, rematched with a purple remote Ferrari 499P, and tested removal from the room. The fixture moves the cars near the timing line for the finish.
- [x] During the final two-client sample the host sent/received 68/49 Hz, the guest 48/68 Hz, and both had zero rejects. Host/guest frame p95 was 51.8/50.0 ms. Both cleared the 45 Hz test floor and fell short of sustained 120 Hz. A previous overlapping run missed that floor at 40 Hz. The regression test now waits separately for cold map preparation and for the first completed mirror render. The simulation can report a lightning flash before the next render. The original ready-commit and throughput checks remain.
- [x] `node tools/file-qa.js` passed direct launch, animated startup, local Profile and Leaderboard, unavailable Online explanation, saved settings migration, Classic driving, restart and solo Marina Bay. `node tools/cache-qa.js` passed both an upgrade from v38 and a fresh v39 install with 41 cached files each. Both offline sessions reached the garage, Online fallback and eight local circuit entries. One earlier fresh install exceeded 30 seconds. Both cases passed within the revised 60-second startup timeout, with page errors checked.

### Rendering measurements

Chrome at 1280 × 720 on ANGLE Intel UHD Graphics 0x00008A56, Direct3D 11. `node tools/upgrade-qa.js end bench sunny` used Classic, Auto resolving to Low, 120 measured full frames per run after warm-up, cockpit, shadows and mirrors enabled. The 32-car runs injected contact and slip. Solo p95 exceeded the 33.3 ms fallback target. Frame rates on a phone or another GPU can differ.

| Scenario | FPS | p50 ms | p95 ms | p99 ms | Draws | Triangles |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Solo | 34.0 | 33.3 | 33.6 | 49.9 | 218 | 134212 |
| 32 cars | 60.1 | 16.6 | 16.8 | 16.9 | 268 | 210953 |
| Split, 32 cars | 58.1 | 16.7 | 17.1 | 33.4 | 518 | 337037 |

### Reproducing the checks

Serve the root with `python -m http.server 8000 --bind 127.0.0.1`. The browser scripts use `playwright-core` and `three@0.128.0`. The two database scripts also use `@electric-sql/pglite`. They can be installed outside the checkout on `NODE_PATH`. Set `APEX_BROWSER` to Chrome and `APEX_LOCAL_THREE=1` to use the local Three.js fixture. Set `REVIEW` outside the repository for screenshots. Run the browser-intensive scripts separately from the two-process multiplayer test.

### Production checks

- [x] Applied the driver records migration to the Apex Supabase project after approval. All three tables have RLS with no direct client policies. A transaction with a temporary test identity verified account-only saves, faster-time replacement, original paint, cross-account rejection, public rankings and rollback. Zero test profiles or laps remained. Supabase reported the three intentionally inaccessible tables at informational level. Existing advisor warnings for multiplayer functions and password protection remain separate.
- [ ] Verify the Google sign-in round trip, live pages and cross-device sync.
- [ ] Test physical phones, tilt sensors, a hardware controller and authenticated multiplayer across separate networks.

## Local vehicle review • v38

### Scope and source material

17 cars occupy the original 12 slots and five new ones. The `jesko` and `gt3rs` slots now resolve to the Jesko Attack and 911 GT3 R rennsport. The two roof settings give 18 configurations. The BMW has one asymmetric No. 1 livery. The first four uploads guide the paint, and the fifth guides the three-quarter stance. The network compatibility version changed for the new dimensions. The simulation still runs at 120 Hz and each driving packet still uses nine Float32 values.

The 32 supplied images and the following manufacturer and team pages were used for visual study. The meshes, lettering, signs and texture artwork are generated in code. No external photos, models, logo files or CAD data were bundled. No new third-party asset licence is included or implied. Brand names and marks remain their owners’ property.

- [BMW M Motorsport](https://www.press.bmwgroup.com/usa/article/attachment/T0442653EN_US/616900#page=2) and images 1–5
- [Red Bull RB17](https://www.redbullracing.com/int-en/red-bull-rb17) and images 6–9, prioritising the blue track car
- [McLaren Solus GT](https://www.mclaren.com/cars/us_en/ultimate-models/mclaren-solus-gt) and images 10–14
- [Ferrari F80](https://www.ferrari.com/content/dam/ferrari-fcom/old/pdf/CS_F80_gbr_v2.pdf#page=8) and images 15–19
- [Porsche 911 GT3 R rennsport](https://newsroom.porsche.com/en/2023/motorsports/porsche-911-gt3-r-rennsport-rr7-collectors-edition-33928.html) and images 20–22
- [TF Sport No. 33](https://www.tfsport.co.uk/news-details.php?id=319) and images 23–27
- [Koenigsegg Jesko Attack](https://www.koenigsegg.com/technical-specifications-jesko-attack) and images 28–32

The models are approximations. Unknown surfaces, dimensions, paint values and instrument placement were estimated. Cabin displays share gameplay instrumentation. Camera monitors use side crops of a wide rear render. The F80 wing follows speed and braking visually. Small sponsor marks, ducts, lights and wing mechanisms are simplified, especially in the distance meshes. Full lock was exercised on the rigs. Clearances and livery alignment were checked visually, without a CAD intersection analysis.

### Geometry and visual review

Run `node tools/car-review.js final --rig --race` with `REVIEW` outside the checkout and the server on port 8000. The studio records the front, rear, both sides, overhead and three-quarter angles in fixed lighting. Chase and cockpit shots use Medium on Classic. Counts below are studio triangles submitted with the garage driver hidden. The v37 column includes the driver and shows the prior occupants of the two replaced slots. All 17 stepped through four decreasing levels and restored their initial counts. The seven new models were recaptured after refining distant paint and the medium BMW lamp strips.

| Car | v37 closest | Ultra closest | Close | Middle | Far | Ultra draws |
|---|---:|---:|---:|---:|---:|---:|
| BMW M4 GT3 EVO | — | 191,956 | 47,992 | 18,002 | 1,380 | 36 |
| Red Bull RB17 | — | 193,852 | 48,466 | 7,010 | 1,372 | 24 |
| McLaren Solus GT | — | 187,324 | 46,834 | 5,990 | 1,340 | 22 |
| Ferrari F80 | — | 181,620 | 45,426 | 6,054 | 1,280 | 25 |
| Porsche 911 GT3 R rennsport | 47,934 | 191,484 | 47,874 | 17,022 | 1,328 | 32 |
| Corvette Z06 GT3.R | — | 177,548 | 44,390 | 17,914 | 1,384 | 32 |
| Koenigsegg Jesko Attack | 42,722 | 189,636 | 47,412 | 8,942 | 1,324 | 30 |
| Aston Martin AMR22 #18 | 25,712 | 100,188 | 25,068 | 9,280 | 496 | 30 |
| Red Bull Racing RB20 | 25,368 | 99,340 | 24,856 | 8,412 | 496 | 30 |
| Mercedes-AMG F1 W16 | 25,096 | 100,620 | 25,176 | 9,308 | 496 | 30 |
| Ferrari F1-75 | 24,872 | 96,212 | 24,092 | 8,096 | 472 | 30 |
| Ferrari 499P #50 | 27,876 | 94,958 | 23,786 | 5,118 | 428 | 31 |
| LaFerrari Aperta | 45,118 | 186,268 | 46,570 | 8,338 | 620 | 24 |
| Bugatti W16 Mistral | 45,290 | 192,956 | 48,242 | 8,710 | 644 | 25 |
| Lamborghini Aventador SVJ | 45,666 | 189,964 | 47,494 | 7,206 | 656 | 25 |
| Aston Martin Valkyrie | 40,578 | 165,420 | 41,358 | 5,842 | 656 | 25 |
| McLaren Speedtail | 43,922 | 184,716 | 46,182 | 5,878 | 656 | 23 |

### Browser and simulation checks

Local HTTP and direct file runs used Chromium with Three.js r128. Browser fixtures used local libraries and a local multiplayer coordinator. No live database writes or deployment were performed.

- Across the separate runs, 36 Node checks passed and the two-browser rate check failed. A final Playwright pass decoded 352 images in the local review gallery, including the previous build comparisons, and checked the layout at 1280 and 390 pixels wide.
- `node --test tests/*.test.js` initially reported 34 passes and two failures. Updated the obsolete fixed-Ultra assertion to check overload, recovery and restart. The 34 checks outside the grid and two-browser suites passed on rerun. The full 32-car grid suite passed on the initial run. These runs include camera, controller, tilt, contacts, collisions, maps, timing, split screen, engine telemetry and packet tests.
- `node tools/file-qa.js` passed twice, including the last geometry revision. Checked direct file startup, settings migration, Marina Bay, Classic, driving and restart.
- `node tools/cache-qa.js` passed with `APEX_SOURCE` set to a v37 backup directory. Fresh and upgraded v38 origins each cached 39 entries and loaded 17 cars offline. The harness serves r128 locally for the library request.
- `tools/garage-fit.js` and `tools/browser-qa.js` passed the garage and lobby layouts from 640 × 360 to 2560 × 1080, including 1024 × 560 split setup. The first lobby check found clipped buttons at 640 × 360. A six-column car picker fixed it. The mobile run covered fullscreen transitions, a denied request, recovery, performance HUD and restart.
- Browser views passed the model extent and wheelbase tolerances for all 17 cars. Both headlamp sides, rain, night rain, tunnel coverage, thunder and engine renders passed. Over nine track loads the final repeated route returned to 171 geometries, 39 textures and 48 programs, matching its previous visit.
- `tools/vehicle-controls-qa.js` used Chromium touch emulation at 640 × 360, 844 × 390 and 932 × 430. A third touch changed the camera while steering and gas stayed engaged. Button rectangles stayed identical. Checked sliding, cancellation, saved roof, opposite roof choices at 1024 × 560, 32 independent race models, split-view restoration and the F80 wing. Portrait rotation cleared the held pedal and paused the local race. Denial and recovery used simulated permission responses. A synthetic orientation event retained its steering value through CAM. The final mobile capture includes a five-degree wider forward view to keep the bottom of the instrument display visible.
- The new `tests/roof.test.js` passed. It drops an initial message and checks resend, changed peer ID, both roof choices, stale epoch and phase, non-Jesko senders, switching cars and room cleanup.
- **The two-browser suite failed the rate check.** The five-second loopback delivered all 600 packets at 120 Hz. With two Chromium processes, the final Monaco host sent 23 Hz and received 72 Hz. The guest sent 69 Hz and received 22 Hz. The required minimum is 45 Hz in both directions. The software test already skips rasterisation for this timing window. Results stayed below threshold on Classic and when experimenting with a longer settle period. The original timing check and threshold are intact. An Edge retry timed out waiting for the host’s ready state. The cause of the slowdown has not been isolated.
- The Chromium sessions established a real PeerJS data channel, exercised collision feedback and weather, recovered a dropped connection, reached results and started a rematch. With `APEX_ROOF_TEST=1`, the guest saw the host’s Jesko with its roof removed and both clients retained the setting in the second race.

### Full-frame benchmark

`tools/upgrade-qa.js after bench <condition>` used seed 419, `APEX_STRESS=1`, `APEX_CAR=8`, `APEX_FRAMES=12`, 1280 × 720, Sepang, 32 cars, sustained slip and injected contacts. GPU identification was **ANGLE Vulkan 1.3.0, SwiftShader Device (Subzero), 0x0000C0DE**, a software renderer. Recorded elapsed render-to-render times include enabled shadows, wet reflections, cockpit mirrors and both views in split. Auto settled at Low. Ultra reached the first pressure level in these short samples. Auto used shadows in daylight and dropped them in wet conditions. Chase does not use mirrors.

| Quality | Weather | View | p50 ms | p95 ms | p99 ms | Mean draws | Mean triangles |
|---|---|---|---:|---:|---:|---:|---:|
| Ultra | Rain | Chase | 1416.7 | 1616.7 | 1616.7 | 392 | 720,696 |
| Ultra | Rain | Cockpit | 2233.3 | 2383.1 | 2383.1 | 520 | 781,008 |
| Ultra | Rain | Split | 2316.6 | 2566.5 | 2566.5 | 623 | 937,724 |
| Auto | Rain | Chase | 416.7 | 566.6 | 566.6 | 204 | 158,139 |
| Auto | Rain | Cockpit | 633.3 | 766.6 | 766.6 | 341 | 259,988 |
| Auto | Rain | Split | 516.7 | 1300.0 | 1300.0 | 508 | 394,886 |
| Auto | Day | Chase | 483.3 | 583.3 | 583.3 | 240 | 233,355 |
| Auto | Day | Cockpit | 799.9 | 999.9 | 999.9 | 389 | 337,801 |
| Auto | Day | Split | 600.1 | 683.3 | 683.3 | 562 | 449,686 |
| Auto | Night rain | Chase | 399.9 | 516.6 | 516.6 | 206 | 158,203 |
| Auto | Night rain | Cockpit | 600.0 | 1183.2 | 1183.2 | 345 | 260,116 |
| Auto | Night rain | Split | 516.6 | 583.4 | 583.4 | 511 | 395,042 |

**Both frame budgets were missed** on this host. The targets were 16.7 ms and 33.3 ms. With 12 measured frames per case, p95 and p99 both pick the worst stall. These diagnostic samples predate the last distant-livery and amber lamp pass. The earlier v37 rainy Ultra chase run measured 1650.0 / 2983.2 / 3266.5 ms over 150 frames, 449 draws and 705,947 triangles on average. Workload duration and other host activity differed, so these measurements cannot establish a speedup. The sustained Ultra response and recovery were tested separately with simulated frame streams.

Physical phone controls, sensor permissions, sustained hardware GPU frame rates and authenticated cross-network races remain unverified.

## Local vehicle review • v37

The 2022 Aston Martin AMR22 #18 occupies slot nine. The internal ID `w11` stays in saved games and online packets. The 2025 Mercedes-AMG W16 remains in the lineup. Vehicle dynamics, collision dimensions, the 120 Hz simulation and packet layout are unchanged.

### Visual review and provenance

All meshes, badge drawings, paint combinations and driver parts in this update are procedural. The links below are study references. No external photographs, manufacturer CAD, logo files or downloaded car models ship with this change. Brand names and marks belong to their respective owners. Colours, lettering, proportions and small details are visual approximations. A numeric match to factory paint or hidden geometry has not been established. The drivers are original helmeted figures.

The gallery uses a fixed 1280 × 720 studio and the same perspective for both builds. The counts below are studio submissions at full detail. Each car also has a middle representation and a distant silhouette. Review the deliberate openings, arch clearances, controller motion and light placement from more than one angle.

| Study reference | Areas reviewed | Triangles | Draws |
| --- | --- | ---: | ---: |
| [Aston Martin AMR22 · 2022 launch · #18](https://www.astonmartinf1.com/en-GB/news/gallery/gallery-the-best-shots-from-the-amr22-launch) | Launch body, high vent banks, intake lips, #18 and lime trim | 25712 | 38 |
| [Ferrari F1-75 · 2022](https://www.formula1.com/en/latest/article/analysis-ferrari-sidepods-hint-at-unique-direction-for-f1-75.7CoDEDU1HKSZHZmv6Ri3eM) | Scalloped pods, vents, wing and shields | 24872 | 38 |
| [Red Bull RB20 · 2024](https://www.formula1.com/en/latest/article/gallery-check-out-every-angle-of-red-bulls-new-f1-car-the-rb20.5DopaBmqEY9SvzsrEbWrJt) | Inlet slot, engine channels, wing and nose | 25368 | 38 |
| [Mercedes-AMG W16 · 2025](https://www.formula1.com/en/latest/article/gallery-all-the-angles-as-mercedes-launch-their-w16-challenger.W8qUe7aaZM4LdnXwu0VOE) | Silver shoulders, intake rim, star treatment and trim | 25096 | 38 |
| [Ferrari 499P · #50](https://www.fiawec.com/en/news/la-ferrari-499p/7470) | Fin rails, rear light, shield and wing endplates | 27876 | 39 |
| [Ferrari LaFerrari Aperta](https://www.red-dot.org/project/laferrari-aperta-1-11520) | Buttresses, roll hoops, open seat and rear horse | 45118 | 32 |
| [Bugatti W16 Mistral](https://newsroom.bugatti.com/en/press-releases/bugatti-w16-mistral-the-ultimate-roadster) | Grille, badge, two tapered scoops and X lights | 45290 | 33 |
| [Koenigsegg Jesko Absolut](https://www.koenigsegg.com/model/jesko-absolut) | Twin fin edges, fin roots and exhaust | 42722 | 33 |
| [Porsche 911 GT3 RS](https://newsroom.porsche.com/en/2022/products/porsche-911-gt3-rs-world-premiere-29177.html) | Headlamps, arch louvres and wing supports | 47934 | 32 |
| [Lamborghini Aventador SVJ](https://www.lamborghini.com/en-en/history/aventador-svj) | Deck intake, side crease and tailpipes | 45666 | 33 |
| [Aston Martin Valkyrie](https://www.astonmartin.com/en-gb/models/valkyrie) | Floor tunnels, winglets and low canopy | 40578 | 33 |
| [McLaren Speedtail](https://www.mclaren.com/cars/gl_en/ultimate-models/mclaren-speedtail) | Centre seat, camera stalks and stationary front covers | 43922 | 31 |

Other references include the [AMR22 launch and Barcelona comparison](https://www.motorsport.com/f1/news/f1-aston-martin-update-package/10307734/), [Koenigsegg’s graphite Jesko](https://news.cision.com/koenigsegg/r/its-alive--the-first-jesko-absolut%2Cc3553146), the [SVJ launch](https://www.lamborghini.com/fr-en/nouvelles/aventador-svj-unveiled-monterey-car-week) and [Speedtail design options](https://www.slashgear.com/mclaren-shows-off-speedtail-design-inspirations-31559581/).

### Checks

- [x] `node --test --test-concurrency=1 tests/*.test.js` passed 36/36 during development. The local coordinator exercised two browser processes, PeerJS reconnect, results and rematch. Retested the service worker manifest after the final CSS cache change.
- [x] `node tools/car-review.js after --race --rig` rendered all 12 cars. The rig checks cover elbow continuity and hand position at left lock, centre and right lock in both views, independent duplicate transforms, race colours and manual Ultra at 900 m. Recaptured affected cars after refining the intakes, wheel covers and wing height.
- [x] `node tools/browser-qa.js --views` passed dimensions, wheel contact, detail switching and garage labels. Adjusted the GT3 RS rear wing after its maximum height exceeded the existing tolerance. The revised ratio is 1.048.
- [x] `node tools/browser-qa.js` passed the menu and lobby checks from 640 × 360 through 2560 × 1080. Fixed the toolbar intercepting Sign out at 1024 × 768. The controls passed hit testing and the lobby fit without scrolling.
- [x] Playwright CLI ran `tools/vehicle-controls.js` over HTTP. Verified steering, speed, handbrake, reset, camera, rear view, mute, settings and an independent duplicate Speedtail at 1024 × 560 in split screen.
- [x] `node tools/file-qa.js` passed local launch, loading, settings, restart and driving. `node tools/browser-qa.js --switch` passed nine track selections with stable geometry and texture counts on return. `--weather` passed wet night lighting, tunnel transitions and thunder.
- [ ] Physical phone, motion sensor and controller testing, authenticated cross-network racing and prolonged Ultra testing on a discrete GPU remain unverified.

- [x] Verified the AMR22 at both steering limits with gear 3 and 97 km/h on the side panel while an arm crossed the centre display. Camera and PWA tests passed after the display adjustment.
- [x] Switching Ultra → Auto → Medium during a 32-car split race kept 32, 2 and 2 full models respectively at the sampled grid positions. Three garage cycles over all cars held steady at 539 uploaded geometries and 57 textures.
- [x] The local review gallery loaded 168 before and after views and its comparison divider. At 390 px wide the gallery fit without horizontal scrolling.

### Frame measurements

Chromium 159.0.8154.6 via ANGLE D3D11 on Intel UHD Graphics 8A56. Sepang, rain, 32 cars, 1280 × 720, seed 419, 30 warm-up frames and 150 measured frames per view. Times include all passes, with mirrors in both cockpit modes. Rain shadows were enabled on Medium and Ultra. Auto selected a reduced tier without rain shadows. The benchmark injects slip and contacts. The two runs can follow different trajectories.

Use `APEX_STRESS=1`, `APEX_LOCAL_THREE=1`, `APEX_CAR=8`, `APEX_QUALITY=Medium` and `OUT` pointing to the review folder. Run `node tools/upgrade-qa.js before bench rain` with the saved starting files under `OUT/base`, then `node tools/upgrade-qa.js after bench rain`. Slot 0 uses the Ferrari. The baseline was the existing working tree including local changes.

| Preset and model | View | Mean FPS | p50 / p95 / p99 (ms) | Mean draws | Mean triangles |
| --- | --- | ---: | --- | ---: | ---: |
| Medium · W11 baseline | Chase | 46.9 | 16.7 / 34 / 68.8 | 332 | 249004 |
| Medium · W11 baseline | Cockpit | 52.7 | 16.7 / 33.3 / 50.9 | 346 | 270199 |
| Medium · W11 baseline | Split cockpit | 19.7 | 33.4 / 116.7 / 498.8 | 553 | 411297 |
| Medium · AMR22 | Chase | 48.4 | 16.7 / 33.5 / 50 | 288 | 255533 |
| Medium · AMR22 | Cockpit | 56.7 | 16.7 / 33.2 / 33.5 | 314 | 274719 |
| Medium · AMR22 | Split cockpit | 34.1 | 33.2 / 33.7 / 49.9 | 547 | 412709 |
| Auto · AMR22 | Chase | 60.1 | 16.6 / 16.8 / 17.1 | 204 | 132855 |
| Auto · AMR22 | Cockpit | 60.1 | 16.6 / 16.8 / 17.1 | 233 | 152243 |
| Auto · AMR22 | Split cockpit | 56 | 16.7 / 33.3 / 33.5 | 448 | 298803 |
| Ultra · AMR22 | Chase | 27.6 | 33.4 / 49.9 / 50.1 | 667 | 862273 |
| Ultra · AMR22 | Cockpit | 19.1 | 50 / 82.6 / 116.6 | 1361 | 1704553 |
| Ultra · AMR22 | Split cockpit | 18 | 50.1 / 83 / 83.6 | 1922 | 2401774 |
| Medium · F1-75 baseline | Chase | 55.3 | 16.7 / 33.1 / 33.8 | 311 | 244326 |
| Medium · F1-75 baseline | Cockpit | 59.3 | 16.6 / 17 / 33.3 | 335 | 267309 |
| Medium · F1-75 baseline | Split cockpit | 39.5 | 32.8 / 33.6 / 34.2 | 540 | 387337 |
| Medium · F1-75 interim | Chase | 53.9 | 16.7 / 33.3 / 33.4 | 318 | 291286 |
| Medium · F1-75 interim | Cockpit | 57.8 | 16.6 / 17.9 / 33.4 | 341 | 310858 |
| Medium · F1-75 interim | Split cockpit | 31.6 | 33.3 / 34.2 / 50.3 | 560 | 426157 |

Auto came closest to the 16.7 ms target on this GPU. Medium missed 33.3 ms at p95 in chase and split. Manual Ultra draws the full field even in mirrors and was below 30 FPS throughout. The baseline split sample contained large stalls, so the comparison cannot establish a sustained speedup. The F1-75 comparison preceded the last Medium distance adjustment and intake refinements. The final dash change reuses the existing texture to repeat gear and speed on the left display in tight turns. Frame measurements preceded this change.

## Local driving review • v36

### Exhaust, cockpits and storms

- [x] Steady throttle now feeds a continuous flame in each forward gear. RPM, gear and accelerator position change its shape. A shift adds a small swell while a lift can trigger a final crackle before the jet cools. Local drivers receive particle slots first. A 120 Hz sweep in `tests/exhaust.test.js` checks every automatic shift on all 12 engine profiles, progressive lift, boost, idle and cooling.
- [x] Chromium sampled the LaFerrari’s four pipes under held throttle across six shifts. All 590 sampled frames contained flame particles above 0.2 opacity (68–88 points). This checks submitted particles. A separate chase screenshot at 227 km/h in Night Rain confirmed visible sustained flames. The audio analyser measured RMS 0.056 on engine load, 0.165 during thunder and zero after mute. Those levels establish signal activity, not subjective sound quality.
- [x] Inspected all 12 driver views and exercised both mixed camera combinations at 1024×560. Each driver’s floating map, timing and dial hide independently. The instruments use one texture per cockpit. The 640×360 touch preview kept the gear and speed clear. Small text and the outer corners of the auxiliary panels remain the tightest fit. The two cameras use the same quality-dependent draw range. Dry camera limits at the five settings were 1,200 / 1,800 / 2,700 / 3,700 / 4,800 m. Wet fog still limits actual visibility.
- [x] Playwright CLI confirmed the tab title and eight flags. Classic uses a chequered flag. Pointer and keyboard menu checks passed at 640×360, 1024×560, 1366×768 and 2560×1080. Touch emulation passed at 640×360 and 844×390. Tested flag selection, focus return and menu scrolling. All new graphics and sounds are procedural.
- [x] `tools/conditions-qa.js` passed all 48 track and weather combinations, mirror checks, and both storms with steering and throttle held in single and split views. `tools/tunnel-qa.js` passed portal and droplet drainage checks. A forced time reversal during a visual probe exposed an overbright flash. The storm now rebuilds from its seed when the clock moves behind the last strike. A regression test checks this and the reduced-motion pulse.
- [x] Direct file launch, restart, settings and local driving passed. The localhost service worker cached 39 resources. The local coordinator test verified WebRTC, the shared storm, reconnect, results and rematch. Physical phones, hardware gyro and authenticated separate-network play were not tested.

### AI consistency

The old test averaged the recovery margin over all tracks. A single corner multiplier had a different effect on the short, technical Classic circuit and the longer straights at Spa. The old following rule also collapsed several levels to a 6.3 m floor. Each circuit now has fixed corner calibration. Race position changes passing and defence. The braking calculation accounts for upcoming dry and wet segments.

- [x] All 32 cars finished on each of eight circuits at all five levels. Winners, tenth place and median lap pace improved at each difficulty step on every circuit. The table shows the range of winner time above the same solo reference lap on each circuit. The grid start contributes proportionally more on short courses.
- [x] The P13 pilot sweep covered 40 combinations before the last following-distance adjustment. In the final Overdrive setup the faster scripted driver started 13th at Suzuka and finished second over three laps (318.30 s vs 317.17 s). It won over five laps (517.42 s vs 527.24 s). This demonstrates a possible win using ordinary driving inputs. Human win rates and equal difficulty for every race length remain unverified.
- [x] The wet Monaco grip test registered 64 tunnel transitions. The initial counter incorrectly excluded the exit when the dry test surface was null. It now checks whether the previous inside/outside state exists. This test isolates grip changes. Browser tests cover water, crosswind and drainage.
- [x] The serial Node suite passed 34 of 36 on the first run. The exhaust cooling and Monaco counter failures were fixed. Both affected files passed on focused reruns, as did the updated storm and cache checks. No database writes or release.

| Level | Winner gap before | Winner gap after | Contact events before → after |
|---|---|---|---|
| Ignition | 28.27–36.13% | 32.58–33.65% | 480 → 135 |
| Slipstream | 13.38–18.37% | 16.09–17.02% | 590 → 500 |
| Apex | 9.58–13.62% | 11.55–11.99% | 604 → 532 |
| Redline | 4.39–6.61% | 4.98–5.69% | 658 → 681 |
| Overdrive | 0.56–3.16% | 1.58–3.21% | 699 → 771 |

Contacts include repeated impacts over 3 m/s with barriers and cars. Harder competition produced more of these events on the top two levels. Tenth-place gaps still vary more than the winner gaps, for example 18.23–23.85% on Apex.

### Full frame measurements

Chromium on Intel UHD Graphics 8A56 via ANGLE D3D11. `APEX_STRESS=1` with `tools/upgrade-qa.js before bench rain` and `after bench rain` compared the initial working files with the upgrade. Sepang, 1280×720 Medium, 32 cars, seed 419, shadows, mirrors in cockpit views, forced slip and contacts. One run per case, 30 warm-up frames and 150 measured frames. Timing includes all render passes. The measurement preceded the last AI clearance and boost response adjustments.

| View | FPS before → after | Before p50 / p95 / p99 (ms) | After p50 / p95 / p99 (ms) | Mean calls before → after | Geometries / textures after |
|---|---|---|---|---|---|
| Chase | 56.0 → 56.7 | 16.7 / 33.3 / 35.4 | 16.6 / 17.7 / 33.5 | 315 → 311 | 253 / 47 |
| Cockpit | 59.3 → 60.1 | 16.7 / 17.0 / 32.8 | 16.7 / 17.1 / 17.5 | 330 → 334 | 303 / 53 |
| Split cockpit | 31.9 → 40.9 | 33.2 / 50.2 / 166.4 | 16.9 / 33.6 / 49.6 | 549 → 528 | 331 / 56 |

The 95th percentile still exceeds the 16.7 ms target. Rainy split-screen also exceeds the slower 33.3 ms target by 0.3 ms. The same frame count spans different amounts of race time, so contact counts differ. Treat the comparison as a local sample.

## Local driving review • v35

The v35 exhaust replaces the blue jet shown in the archived v34 review. The other car and gameplay upgrades remain in place.

| Check | Result |
|---|---|
| Silverstone, Wellington Straight | In the LaFerrari chase view at 22% lap progress, Sunny, Ultra, 1365×590, the road and skyline are clear. Two hangar placements failed the new whole-circuit clearance check. The remaining hangars use local terrain height. |
| Overhead clearance | At 2 m intervals from 1150 to 1650 m, 753 upward rays at the centre and both edges found 58 hits before the fix and zero after it. The previous hits spanned 1338–1388 m. Low and High checks passed on all eight layouts with 1,438,560 wheel samples and zero overhead failures. Silverstone buildings now have a 6 m clearance check. |
| Exhaust fire and smoke | Compared against [GitHub main at b1eb04d](https://github.com/ismailabs/apex/blob/b1eb04d791b6fb3e193d8fa8850453db12b9e01b/effects.js) using matched pipe layouts, outlet counts and random seeds. All 7,200 sampled frames across 12 engine profiles matched for particle counts, positions, colours, sizes, rotation, type and opacity. Visually checked the LaFerrari's four outlets in chase view at 202 km/h. |
| Grass drift | All 152 sampled tyre particles during the Silverstone slide changed from green RGB (74, 138, 60) to brown (162, 112, 68). Checked dirt colours on all six grass circuits. Gravel dust, asphalt smoke and rain spray keep their previous colours. |
| Local loading | Direct file launch and local driving passed. Chromium cached 39 resources under apex-v35 on localhost, including maps, trackside and effects. Contact audio and mirrors passed. |
| Regression suite | The serial suite passed 35 of 36 tests. The software-rendered multiplayer run timed out waiting 5 s for host readiness. The unchanged test passed separately with GPU acceleration in Chromium, including WebRTC reconnect, race results, rematch, single-player and split-screen. Both clients used the local coordinator. |

**Full frames** in milliseconds, measured with Chromium 159.0.8154.6 on Intel UHD Graphics 8A56 via ANGLE D3D11. One browser ran three alternating pairs. Each case used 45 warm-up frames and 180 measured frames, 1280×720 Medium, 32 cars, cockpit, mirrors, shadows and seed 419. Each reported percentile is the median of three runs.

| Case | p50 | p95 | p99 | Individual p95 values |
|---|---|---|---|---|
| Marina Bay Night | 16.7 | 16.8 | 18.3 | 33.4, 16.8, 16.8 |
| Sepang Rain split | 33.3 | 50.1 | 66.5 | 50.0, 52.1, 50.1 |

Wet split-screen still exceeds the 33.3 ms fallback at p95 on this GPU. These checks cover the local build only.

## Archived local driving review • v34 against b1eb04d

Medium at 1280×720, Chromium 159.0.8154.6, Intel UHD 8A56 via ANGLE D3D11, fixed seed 419, all mirrors and preset shadows. Three launches per case with 45 warm-up and 180 measured full frames each. Compare median run p95. A repeatable increase above 10% blocks release. Target 16.7 ms, fallback 33.3 ms. All car rows include neutral front, profile and rear studio, chase and cockpit at −144 m on sunny Sepang. Stations in metres from timing, negative on approach.

| Scope | Visual or functional check | Capture |
|---|---|---|
| Jesko Absolut | Twin fins, long tail, central oval, dished wheels | Rear, night and wet |
| 911 GT3 RS | Oval eyes, swan necks, ducktail, louvers | Side and chase |
| Valkyrie | Teardrop cell, daylight under raised arches | Low rear, wet and night |
| Speedtail | Orange uninterrupted taper, slim glass, front discs | Profile and rear |
| Aventador SVJ | Wedge, split wing, high twin pipes | Rear quarter |
| LaFerrari Aperta | Open buttresses and circular lights | Rear |
| W16 Mistral | Paired scoops, X lamps, horseshoe | Front and rear |
| 499P #50 | Race diffuser, fin and elevated light blade | Rear, night and wet |
| Mercedes W11 | Green upper nose, narrow waist and high wing | Front and night |
| Mercedes W16 | Gray nose, swept pods and rear shoulders | Front and night |
| RB20 | Deep inlet, overhead channels and pinched cover | Front quarter |
| Ferrari F1-75 | Scalloped sidepods and broad shoulders | High rear |
| Monaco | Portier, tunnel adaptation, harbour and stepped town | 1508, 1750, 2080, 2330 day and night |
| Sepang | Shell roof, pit galleries, palms, pool lighting | −210, 85 day and night, 4550 return |
| Singapore | Anderson trusses and Esplanade Bridge, bay lighting | 2844, 2888, 3140 and 3340 |
| Spa | Eau Rouge, Raidillon and wooded crest | 700, 867, 1130 |
| Silverstone | Wing, open airfield and fast runoff | −52, 3650, 3860 and 4530 |
| Nürburgring 24h | GP tribune, forest bank and Karussell slabs | −120, 16258, 16307 |
| Suzuka | Pit wheel, spectator slopes, both decks | −102, 1040, 2490, 4880 and 5200 |
| Slip and audio | Straight, bend, drift, recovery, water and distance | Two players and traffic |
| Exhaust | Original ignition, smooth light → full → light, shift, lift and cool | All profiles and anchors |
| Contacts | Tap, rub, glance, heavy hit, rear and pileup | Repeat speed and angle, local and peer |
| Signs and crowds | Country flags, ad replacement, animation | Pits and fast sectors |
| Follow Driver | Context and legibility, laps and crossing | Hairpin, straight, split and phone |
| Garage | Order, focus, Close, outside, scrolling, persistence | Keyboard, pointer and touch |
| Modes | Solo, AI, split, peer, resets and swaps | All eight tracks, six presets |
| Performance | 32 cars, cockpit, accelerated from grid with W and ArrowUp held | Marina Bay Night, Sepang Rain split |

**Local candidate v34** — The v34 full run (node --test --test-concurrency=1 tests/*.test.js) passed 35/36. Host transmission was 44 Hz against a 45 Hz minimum. The unchanged multiplayer test passed on its own with host send/receive at 50/50 Hz and guest at 51/52 Hz. An earlier v33 run timed out at host ready. Throughput varies under load. Two local clients using PeerJS and a test coordinator each recorded one collision response and passed reconnect, results and rematch. Direct file launch, service worker v34 and the separate audio check passed. Playwright CLI passed controls, 1,438,560 wheel contact samples across all eight maps (worst offset 0.719 mm) and six accelerated laps. All solo, grid and split runs at Sepang and Suzuka covered 64 sectors with no resets. All 32 cars finished each grid and split race.

The registry has seven road cars, the 499P prototype and four Formula cars. The internal IDs mp44, chiron and m720s select the F1-75, Mistral and Speedtail. Only display order changed. Seven of eight circuits received scenery changes. Classic stayed in the regression checks. The six conditions are Sunny, Sunrise, Sunset, Rain, Night and Night + Rain.

**Sources and limits** — This run's uploads 1–4 informed drift density, 5–6 the original jet study, 7–9 collision streaks, 10–11 the green W11 and 12–14 the gray W16. The driver's later decision supersedes the orange exhaust reference. The final target is a compact blue-white jet with continuous flow. Earlier supplied F1-75, Aperta, Mistral, Jesko, Speedtail, SVJ, 911 GT3 RS, RB20 and W16 photos informed the studio comparisons. [Koenigsegg](https://www.koenigsegg.com/technical-specifications-jesko-absolut), [Porsche](https://newsroom.porsche.com/dam/jcr%3A46a23375-e7ee-4507-a577-d9761b784d33/992%20911%20GT3%20RS%20Press%20Kit%201.pdf#page=4), [Aston Martin](https://media.astonmartin.com/aston-martin-valkyrie-secrets-of-exterior-and-interior-design-revealed/?lang=eng) and [McLaren](https://cars.mclaren.com/jp-ja/ultimate-series/mclaren-speedtail) informed fins, wing, tunnels and canopy respectively. The 499P retains the existing #50 theme. Geometry, paint, smoke and jet textures are procedural. No third-party photographs, fonts or badge files were added. Existing lettering remains. Unavailable emblems use plain detailing. Pipe alignment was checked against the game models. Exact real pipe dimensions remain estimates.

Landmark checks used the [Sepang roof](https://www.sepangcircuit.com/architecture), [Singapore GP bridge sequence](https://singaporegp.sg/en/news/2015/enhancements-to-marina-bay-street-circuit/), [Monaco layout](https://www.formula1.com/en/latest/article/need-to-know-monaco.6Hml5OgTnicaeuU0iqkSwc), [Spa venues](https://www.spa-francorchamps.be/en/evenement-locationdesalles), [Silverstone grandstands](https://www.silverstone.co.uk/news/silverstone-grandstands-faqs), [Karussell banking](https://nring.info/nurburgring-nordschleife-corners/caracciola-karussell/) and indexed [Suzuka guide](https://wwwf1.suzukacircuit.jp/course_s/pdf/suzuka_courseguide.pdf). Full Suzuka PDF, some FIA, Spa and Toyota images and [onboard playback](https://www.formula1.com/en/video/onboard-lewis-hamiltons-monaco-pirelli-pole-position-lap.6060939339001) could not be verified. Compare approximate landmarks and sightlines. These are stylized environments with simplified facades, spectators, tree masses and lighting. The existing circuit notices still apply.

**Checks** — The initial comparison used Monaco day and night, the Jesko, slides in both conditions and wall contact. The final review contains 18 matched chase pairs across seven circuits, including four each at Monaco and Sepang. The harness placed the car on approach, ran 36 physics steps with steering and 25% throttle, then checked position, camera, speed and lap state for equality across builds. Speeds ranged from 90 to 168 km/h. Static studies and accelerated lap checks are separate.

* Both local player slots showed 0 dry smoke on the straight, braking and ordinary turns. Rear contact-patch slip peaked at 0.93 and returned below 0.004 after recovery. Both rears emitted. Rain produced low spray. Hard cornering alone caused no impact. Six alternating night and rain starts cleared the previous effects. After warm-up the repeated geometry/texture counts were 253/40 in Singapore and 269/48 at Sepang.
* At Monaco, three repetitions of each wall contact used the same steering and recovery inputs. Speed in m/s before contact → immediately after → at 2.5 s was 2 at 31° → 1.71 → 25.06, 27 at 1° → 26.87 → 37.53, 36 at 14° → 33.54 → 32.41, and 57 at 47° → 25.60 → 30.43. All were still on the edge at 1 s and back on track by 2.5 s. Only the last case lit contact fire. Rear contact at 23 and 19 gave 20.928 and 21.072 with one event. Five cars settled at 16.4 with a 3 mm contact tolerance.
* All 21 outlets across 12 models aligned within 0.004 mm of the model anchors in the 56 m/s test. Checked idle, steady, load changes, upshift, lift and cool from chase and a second offset angle. A direct comparison with b1eb04d gave the same heat, shift, lift, boost and gas state for 43,200 ticks. No active jet competes with smoke for particle capacity.
* Follow Driver and Full Circuit were compared at the Monaco hairpin, Sepang straight and Suzuka decks. The percentage rolled from 99 to 100 to 0. Menu pointer/keyboard checks covered 640×360 through 2560×1080, touch emulation 640×360 and 844×390, split from 1024×560. The circuit and difficulty dialogs retained focus return, inside scrolling, selection persistence and outside dismissal. The conditions matrix covered all 48 map and weather combinations. Phone hardware, physical gyro and authenticated separate-network multiplayer remain unverified.
* Exhaust review recorded a seven-second continuous Jesko sweep at Sepang. The trigger went from 18% to 100%, held, returned to 18% and released. Jet length went from 0.235 to 1.328 and back to 0.236 m. All 390 active frames of the encoded clip had visible blue pixels at the pipe, including shifts from third to sixth. One final shutoff, zero restarts. The capture ran two 120 Hz ticks per frame with the game mixer in OfflineAudioContext and an added throttle readout. Video cadence is independent of live performance.

**Frame times** — Full frames in milliseconds, median of each percentile, same settings as above. The first three baseline runs at b1eb04d had p95 values 33.2, 17.2, 17.2 and 50.4, 66.7, 66.4. A later v33 run had 33.7, 100, 116.5 and 150.1, 149.5, 99.9. With memory pressure on this 4 GB machine, the final comparison used sixteen fresh browser launches in order A B B A B A A B followed by B A A B A B B A. A is the same b1eb04d archive and B is v34. Three r128 was local and lobby networking was idle in both. Traffic responds to contacts, so later trajectories vary.

| Case | A p50 / p95 / p99 | B p50 / p95 / p99 | p95 change | Calls | Triangles |
|---|---|---|---|---|---|
| Marina Bay Night | 16.7 / 33.35 / 67.4 | 16.7 / 33.8 / 108.25 | 1.3% | 223 → 225 | 266308 → 274464 |
| Sepang Rain split | 33.35 / 58.45 / 75.15 | 33.5 / 50.65 / 75 | -13.3% | 579 → 581 | 461857 → 522294 |

Night p95 runs were 33.2, 33.6, 66.5, 33.3, 33.3, 33.2, 33.7, 33.4 → 33.4, 33.4, 49.5, 49.9, 33.5, 33.4, 34.1, 50. Rain split was 50, 50.4, 83.1, 66.6, 50, 50, 66.6, 66.5 → 50, 66.4, 66.5, 50.6, 50.1, 50.4, 50.7, 66.7. The first four comparisons put night p95 at 33.45 → 41.45 ms. Reversing the order gave 33.35 → 33.80 ms. The combined median was 1.3% higher at night and 13.3% lower in wet split. A slowdown above 10% did not repeat across the two sets. Night p99 rose from 67.4 to 108.25 ms and longer pauses remain a concern. Both p95 values miss 16.7 ms and exceed the 33.3 ms fallback on this device, particularly in wet split. No preset defaults were lowered.

Open the local review to see per-run data and a route. In Single Player, choose Jesko, Solo, Sepang and Sunny. Build to third gear or higher, then use the right trigger for light → full → light. W applies full throttle. Repeat a handbrake slide in Rain and visit Portier at Night. No push, database change or deployment.

## Production migration · v26

- [x] Applied only `20261218230000_race_condition.sql` to the linked Supabase project. Verified the sunny default, five-value constraint, authenticated execute grant and anonymous denial. A rollback-only database test with synthetic data exercised all five lobby changes, invalid input, guest rejection and rejection after the race started. The advisor flags the authenticated security-definer RPC. It uses an empty search path and checks the caller against the lobby leader. This supersedes the migration status in the local test notes below.

## Race toolbar · local v26

- [x] Lap time and best lap are flush with the top-right HUD inset. Settings sits 6 px to their left on desktop and 4 px on touch layouts. Checked the cockpit with two-digit minute values at 640×360 through 2560×1080, including 1024×560 split. The timer clears the centre mirror, Settings opens and closes, and timing hides on return to the menu. Camera and PWA tests passed.

## Playtest updates · local v25

- [x] The minimap and outlined lap percentage share the bottom left. The dial sits at the bottom right and Settings at the top right. On touch screens the instruments clear the steering and pedal controls. Measured the map, dial, buttons, timing and touch areas at 640×360, 844×390, 1024×560 split, 1280×720 and 2560×1080. No overlaps or clipping among those controls. Both split driving banners were removed. The setup, controls and results still identify each player.
- [x] Follow Driver shows 1.75 times the previous distance at every speed. The prior per-circuit multipliers were 1.50 for Classic and Monaco, 1.55 for Singapore, 1.60 for Suzuka and Sepang, 1.65 for Silverstone and 1.70 for Spa and Nürburgring. Both map modes are transparent. The previous fill, blue stroke and progress bar are gone.
- [x] Playwright checked all 40 circuit and condition combinations at 1024×560 Low in split-screen with Chase and Cockpit, different driver positions and Follow Driver. No page, console or WebGL errors in this pass. Inspected Classic screenshots of all five presets. Sky detail includes moving cloud layers with illuminated edges, low-angle rays at dawn and dusk, an aurora with a second violet band, stars and a textured moon. Low retains 512 px daylight shadows. The mobile HUD and the split lightning warning were checked separately. Opened Settings from the top right and resumed with Escape. Both map modes showed 35% with transparent backgrounds in the same driving pose.
- [x] Rain uses a 96 m repeating water depth field for rendering and tyre grip. From 40 m/s to ≤1 m/s, a constant deep-water test took 20.61 m, wet 19.84 m and dry 16.23 m. After 0.2 s, lateral velocity remaining from 8 m/s measured 2.48, 2.24 and 1.46 m/s respectively. Wind, loss of grip and drag vary with speed and water. Both leading tyres emit a sheet of water and a faster crest on contact. In a moving probe starting at 44 m/s on Classic, the spray reached 3.58 m left and 4.18 m right of centre in 0.2 s.
- [x] A single framebuffer copy feeds the animated droplets for both cameras before the HUD and mirrors. A paired WebGL readback at 1280×720 showed over 4,000 pixels per half changing by more than eight red-channel levels when applying the lens effect. Wet asphalt uses animated impact rings, sky sheen, inverted vehicles and nearby trackside silhouettes. Reflection detail is approximate. The target is 384×216 for up to four or eight cars, or 256×80 for up to three in split through High. Mirrors skip this pass. Rain stops submitting geometry 40 m beyond opaque fog.
- [x] Replaced random strikes with one per uninterrupted lead over five seconds. Losing first resets the timer. Finishers and DNFs are excluded. A solo driver counts as first. Probed an interruption 5.008 s after the start and another on the second split driver after passing at 4 s, starting at 9.008 s. Both disabled driving for 240 physics ticks (2.000 s), displayed the lightning warning and restored throttle. A leading bot was struck in a separate run.
- [x] The host uses the race standings and sends the strike slot and race time through the existing room control channel. Only a matching leader and race epoch are accepted. Local two-browser testing agreed on slot zero and race deadline 9.553 s, recovered from peer disconnect, showed results and rematched at Night. The nine-float snapshot is unchanged. A delayed event can reach a guest after the shared two-second interval begins.
- [x] All 12 engine profiles passed throttle, shift, lift, boost and cooldown probes. First and second gear emit light and denser smoke under normal power. Third begins the flame range and intensity increases through seventh. At Night, braking and drifting brighten the running lights and halos, with distance fade ending at 420 m. Setup and online room options use inline SVG with time labels on supporting browsers and native symbols elsewhere.
- [x] The serial Node run passed 32 of 33 cases. Both clients accelerated but one later slowed to 2.53 m/s before the multiplayer test sampled it. Moved the speed assertion to the acceleration phase before the strike. The isolated multiplayer rerun passed with 24.8 and 27.7 m/s measured. Direct-file Classic driving, restart and Marina Bay solo passed. No production database changes, release, physical device test or authenticated cross-network test. Live rooms still require the prepared race condition migration.

### Matched frame timings

Headless Chromium with ANGLE Intel UHD Graphics 0x8A56 D3D11, Classic, 1280×720, Medium. Ran `tools/upgrade-qa.js` sequentially with 30 warm-up frames and 150 measured full frames each, cockpit, mirrors and shadows enabled. Grid and split each had 32 cars with repeatable contact and slip loads. Cells show FPS and p50 / p95 / p99 frame intervals in ms. Means weight the three modes equally.

| Build | Solo | Grid | Split | Mean FPS |
|---|---|---|---|---|
| 99e2d42 | 60.1 · 16.6 / 16.8 / 16.9 | 56.0 · 16.7 / 17.3 / 50.1 | 36.9 · 33.0 / 49.9 / 50.4 | 51.0 |
| Sunny | 60.1 · 16.7 / 16.8 / 17.0 | 59.7 · 16.7 / 16.9 / 17.3 | 41.7 · 16.8 / 33.9 / 50.1 | 53.8 |
| Rain | 60.1 · 16.7 / 16.9 / 17.1 | 59.7 · 16.6 / 17.0 / 18.0 | 43.5 · 16.7 / 33.6 / 66.6 | 54.4 |
| Night | 60.1 · 16.6 / 16.8 / 16.9 | 58.9 · 16.6 / 16.9 / 33.2 | 47.9 · 16.7 / 33.5 / 33.9 | 55.6 |

All three measured means were within the 10% regression target. Split timing varied between runs. Earlier baseline and pre-culling Rain split samples were 47.4 and 33.6 FPS. These short runs do not establish a speedup. Sunrise and Sunset received visual and functional checks only.

## Race conditions, exhaust and lap display (v23) · local validation against 99e2d42

- [x] Inspected the 120 Hz physics and timing paths, rendering passes, car builders, particle pool and room synchronization. The previous jet disappeared when its timer expired or a driving threshold changed. Size, length and sample offsets also changed randomly every draw. The new heat and flow envelopes animate continuously, including transient shifts, lift and boost. No new external assets.
- [x] In Playwright, 58 emitted roots across 32 posed cars covering all 12 models agreed with the transformed tailpipe anchors to within 1 mm. Tested sustained load, idle, shift, lift, boost and cooldown on every engine profile. This measures alignment with model geometry, not a comparison with real vehicles.
- [x] Rendered all eight circuits × five conditions × five configurations at 1024×560 in Playwright. Solo, 32-car AI, split with and without AI, and the two-entry online race initializer produced 200 smoke checks without captured console or page errors. These were short render and handling checks. The online initializer used synthetic roster data. Checked representative 1280×720 High chase screenshots on Classic for each preset.
- [x] Sunny is the initial selection. Sunrise and Sunset have opposite horizontal light vectors. Night uses glowing lamps and up to two road projections for the active cameras. The beams follow the road and do not light every surrounding object. Rain uses camera-relative streaks, a grazing-angle asphalt sheen and pooled rear tyre spray.
- [x] Flat-road 120 Hz probes gave initial acceleration of 21.99 dry vs 18.69 wet m/s² and initial braking deceleration of 50.45 vs 41.66 m/s². From 40 m/s to ≤1 m/s, braking took 16.23 vs 19.84 m. After 0.2 s an 8 m/s lateral skid retained 1.46 vs 2.24 m/s. The 75% grip, 80% brake and 85% traction settings are gameplay tuning. Dry handling matched the pinned 1,520-tick trace for every car.
- [x] Checked the centreline samples and 0/25/50/75/100% readings across all circuits, reversing through the line, lap reset and finished state. Checked follow mode after a Suzuka bridge reset and a reset just behind the line. Grid progress stays at zero. A validated completed lap displays 100% for 0.2 s, or continuously at the finish.
- [x] Serial Node suite passed 31/31 with APEX_GPU=1. The two-browser PeerJS test used the local coordinator, rejected a guest weather change, ran both clients in Rain, recovered from peer disconnect, showed results and switched both to Night with dry handling for the rematch. All 1,024 effect flag combinations survived the nine-Float32 codec. Direct-file Classic driving, restart and Marina Bay Solo passed.
- [x] Measured race setup controls at 640×360, 844×390, 1024×560 split, 1280×720, 2560×1080 and 390×844. Adjusted selector and start-button widths. No measured overflow above 2 px in the final run. Physical phones and authenticated play across networks were not tested.
- [ ] Live rooms need `supabase/migrations/20261218230000_race_condition.sql` before the new selector can write settings. No database changes or release were made. The local coordinator emulates the RPC. SQL execution against Supabase is unverified.

### Full-frame benchmark

Headless Chromium, ANGLE Intel UHD Graphics 0x8A56 D3D11, Classic, Medium, 1280×720, cockpit, mirrors and shadows on. Used `node tools/upgrade-qa.js before bench` with the original runtime under OUT/base, then `node tools/upgrade-qa.js after bench sunny`, `rain` and `night`. Sequential runs after other browser checks, 30 frames of warm-up and 150 measured frames per case. The two 32-car cases include injected slip and contacts. FPS is measured from complete frame intervals. Percentiles below are milliseconds.

| Build / preset | Solo FPS · p50 / p95 / p99 | Grid FPS · p50 / p95 / p99 | Split FPS · p50 / p95 / p99 | Mean FPS | Change |
|---|---|---|---|---:|---:|
| 99e2d42 | 60.1 · 16.6 / 16.8 / 16.8 | 60.1 · 16.7 / 16.8 / 17.5 | 53.6 · 16.7 / 33.5 / 33.6 | 57.93 | — |
| Sunny | 60.1 · 16.7 / 16.8 / 16.9 | 60.1 · 16.6 / 16.8 / 17.3 | 47.2 · 16.7 / 33.7 / 34.1 | 55.80 | −3.7% |
| Rain | 60.1 · 16.7 / 16.8 / 16.9 | 57.4 · 16.6 / 18.4 / 33.3 | 51.5 · 16.7 / 33.6 / 33.9 | 56.33 | −2.8% |
| Night | 60.1 · 16.7 / 16.8 / 16.9 | 60.1 · 16.7 / 16.8 / 17.1 | 51.7 · 16.7 / 33.5 / 33.8 | 57.30 | −1.1% |

Each measured preset met the 10% target averaged equally across modes. Split alone fell 11.9% in Sunny, 3.9% in Rain and 3.5% in Night. After the suite, batching distant Night running lights reduced split draws from 552 to 510. Retested Night solo, grid and split and the exhaust test. Night split rose from 45.0 to 51.7 FPS. Early concurrent runs had large stalls and were excluded from this isolated comparison. Sunrise and Sunset share the Sunny rendering path and were visually checked only. No claim of comparable performance on other circuits or hardware.

## Race upgrade · local validation against b9ffdbb

- [x] Reviewed the 12 driver views against the supplied references. Per-car eye position, field of view, pitch, selective body hiding and the steering display keep the road visible. No reference photographs or third-party artwork ship with the game.
- [x] Checked lamps and outlet geometry across 32 separate instances covering all 12 models. Exercised brake, reverse, handbrake, lateral slip, release, gear-dependent bursts from third through seventh where fitted, smoke, skid marks and impact debris. Effects use procedural noise and one pooled point draw per view. They approximate volume with overlapping sprites.
- [x] Checked speed, gear and RPM against simulation state, separate split maps, Follow driver across reload and Full circuit as the default. Timing and maps remain on. Checked menu controls from 640×360 to 2560×1080 and split from 1024×560. Chromium touch emulation passed fullscreen toggles, denial recovery, HUD and restart.
- [x] Verified 32 grid slots and result rows, split with matching cars, one-car Solo and all eight circuits across the five quality levels. Tested local WebRTC with the mock coordinator, including reconnect and rematch. The nine-field packet now includes visual flags. Clients must use matching versions.
- [x] All 30 Node tests passed in the serial run. Reran the grid test after final AI tuning. Direct-file smoke checks passed. No new uncaught errors observed. Physical devices and authenticated play across networks were outside this local run.

### Visibility

The new main, second-player and mirror far planes are 1200 / 1800 / 2700 / 3700 / 4800 m from Low through Ultra. Previous main planes were 450 / 720 / 1100 / 1750 / 2600 m, with 320 m on reduced Low. The prior mirror used 900 m at Sepang. The old fog could cap effective visibility below the projection limit.

On Sepang's straight, the W11 Low run projected centreline samples until fog reached 50% opacity. Chase improved from 309 to 625 m, cockpit from 307 to 627 m, both rear views from 308 to 624 m and centre mirror from 310 to 624 m. The upgraded views reached the end of the sampled straight on every preset. These are projection and fog measurements. Hills, corners, other cars and buildings still obstruct sightlines.

### AI calibration

One seeded one-lap race per level per circuit with 32 automated entrants, including a proxy in the player slot. The harness uses the game steering, 120 Hz physics, timing gates, barriers and car contacts. It omits optional obstacles. All 1,280 entrants finished. The median timed lap and winning race time improved at each step on every circuit.

For each track, subtract a fixed solo attack lap at player power from the field median, then divide by the Slipstream median. Average this recovery margin equally across the eight tracks. Difficulty is the Slipstream margin divided by each level's margin. Smaller margins give less time to recover from a mistake. The two target ratios have a ±4 percentage point tolerance.

| Level | Difficulty | Median vs baseline | Field spread | Deliberate errors | Contacts | Sum of winning times (s) |
|---|---:|---:|---:|---:|---:|---:|
| Ignition | 0.522× | 116.62% | 3.36% | 815 | 515 | 1378.22 |
| Slipstream | 1.000× | 100.00% | 2.48% | 337 | 460 | 1203.79 |
| Apex | 1.330× | 95.50% | 2.13% | 104 | 476 | 1154.65 |
| Redline | 2.637× | 88.75% | 1.63% | 12 | 511 | 1084.81 |
| Overdrive | 5.566× | 85.13% | 1.32% | 0 | 523 | 1046.89 |

Apex measured 50.4% of Redline and Redline 47.4% of Overdrive. Spread is the average within-field coefficient of variation of timed laps, a consistency proxy. Errors count deliberate AI lapses. Contacts include repeated impacts with cars or barriers above 3 m/s. Zero injected errors does not imply contact-free racing.

In Playwright CLI, an automated player started P13 at Suzuka on Overdrive, won the three-lap race in 5:16.458 and used zero resets. The results listed 32 drivers. The pilot only supplied steering, throttle, brake and handbrake inputs. This demonstrates a possible win under normal player physics. Human win rates remain unknown.

### Full-frame performance

Headless Chromium, Intel UHD Graphics 0x8A56 via ANGLE D3D11. Classic, 1280×720 Medium cockpit with shadows and mirrors. 30 warm-up frames followed by 150 full draw intervals including all views. Both stress cases held two opponents in tyre slip and staged collisions every 250 ms of simulation. The original grid supported 16, so the benchmark added independent clones to match the new 32-car workload.

| Mode | FPS before → after | Before p50 / p95 / p99 (ms) | After p50 / p95 / p99 (ms) | Mean draw calls before → after |
|---|---:|---:|---:|---:|
| Solo | 59.7 → 57.8 | 16.6 / 16.8 / 17.1 | 16.6 / 17.4 / 33.4 | 197 → 186 |
| Grid | 59.7 → 52.1 | 16.7 / 16.8 / 17.2 | 16.7 / 33.4 / 50.3 | 339 → 331 |
| Split | 41.9 → 38.3 | 16.8 / 33.5 / 34.4 | 33 / 33.6 / 49.9 | 641 → 526 |

Solo and grid medians met 16.7 ms. Split met 33.3 ms at the median. Both stress cases exceeded 33.3 ms at p95, with some frames near 50 ms. Average FPS declined despite fewer draw calls. These short warmed runs exclude first use. Shader compilation and loading produced stalls in cold runs. Results vary with device and background load.

### Reproduction

Use `python -m http.server 8000`, Chromium at `APEX_BROWSER`, `APEX_GPU=1` and playwright-core on the Node path. Run `node --test --test-concurrency=1 tests/*.test.js`, `node tools/file-qa.js` and `node tools/browser-qa.js --mobile` (also needs Three r128). Set `OUT` to an external capture directory. Put the baseline runtime at `OUT/base` from `git archive b9ffdbb`. Run `node tools/upgrade-qa.js before shots` and repeat with `sight` and `bench`, then use `after` for the workspace. `node tools/race-review.js` checks instruments, geometry, staged effects, grid, results and viewport bounds. The local review gallery includes all comparison images, the individual race times in `race-data.json` and the Playwright CLI driver in `play.js`.

## Vehicle review · 12 cars

### Scope and reference material

The model code, procedural paint environment, woven material, instrument graphics, tyre sidewalls and decals are authored in this project. No photo, game asset, externally sourced mesh, font file or trailer frame is bundled with this update. Brand names and marks identify the depicted cars and remain the property of their respective owners. No third-party asset licence or endorsement is implied. The comparison renders are local QA captures, outside the repository.

The photos supplied for this review guide the exterior modelling. Images 1–6 show the F1-75, 7–14 the Aperta, 15–19 the Mistral, 20–24 the Jesko, 25–29 the Speedtail, 30–34 the SVJ, 35–38 the GT3 RS, 39–44 the RB20 and 45–49 the W16. The supplied Astra frame informed the contrast and rear lighting review. Additional visual references were the [2020 Mercedes race livery](https://www.mercedesamgf1.com/news/silver-arrows-return-to-racing-with-renewed-purpose), [Aston Martin Valkyrie](https://www.astonmartin.com/en/models/valkyrie) and [Le Mans 2024 photo review](https://www.24h-lemans.com/en/news/2024-review-the-finest-photographs-from-the-24-hours-of-le-mans-59238).

| Stable ID | Current car | What to inspect |
|---|---|---|
| mp44 | Ferrari F1-75 #16 | Red body, scalloped sidepods, slotted cooling panels and black wings |
| laferrari | LaFerrari Aperta | Open cockpit, twin rear buttresses, round tail lamps |
| chiron | Bugatti W16 Mistral | Blue roadster, four lamp blades, horseshoe grille and crossed tail lights |
| jesko | Koenigsegg Jesko Absolut | Pearl long tail, twin fins, rear aero covers and central exhaust |
| gt3rs | Porsche 911 GT3 RS | White haunches, four-point lamps, hood vents, swan-neck wing |
| svj | Lamborghini Aventador SVJ | Yellow wedge, Y-shaped lights, raised exhausts, engine louvers |
| valkyrie | Aston Martin Valkyrie | Narrow glasshouse, roof air intake and deep undercuts |
| m720s | McLaren Speedtail | Orange taper, centre seat with two offset passengers and front wheel covers |
| w11 | Mercedes-AMG W11 #44 | Black Arrow, burgundy airbox, bargeboards, high-profile tyres and exposed rims |
| rb20 | Red Bull RB20 #1 | Navy, yellow nose, red graphic, shaped inlet lip and exhaust |
| w16 | Mercedes-AMG W16 #12 | Silver nose, turquoise shoulder and AMG rear strip, larger covered rims |
| 499p | Ferrari 499P #50 | Revised roof duct, fender vents, diffuser channels, fin and illuminated bridge |

The ID mapping preserves saved selections and network packets. The older collision sizes, engine telemetry and gearing stay in place, including for the longer F1-75 and Speedtail. The displayed make and engine descriptions changed. Visual wheel positions and tyre radii follow the bodies. The physical simulation still advances at 120 Hz. An older client can display a different body for the same selection.

### Checks and limits

- [x] Reviewed before and after captures at fixed studio angles for each ID. Serve the root on port 8000, point `REVIEW` to an external directory and run `node tools/car-review.js after --race` to capture all 12 cars. To recreate the original views, point `APEX_SOURCE` to the baf352f working copy and use `before --race`. The gallery includes front, side, rear, overhead, both three-quarter views, chase and cockpit. Driving views are real game screenshots. Separate night views show both Mercedes at Marina Bay.
- [x] The visual pass corrected overbright garage lights, bumper surfaces, curved wing lettering, the GT3 RS wing height, fenders and projector positions, the SVJ nose and light housings, middle-distance wheels, the Speedtail seat position and the LaFerrari name. The cockpit now uses the physical halo. Looking back moves the camera beyond the tail to clear the headrest.
- [x] Playwright CLI over HTTP and `tools/circuit-contact.js` checked 1,438,560 tyre contact points across 12 cars, both quality settings and all eight tracks. Maximum sampled absolute gap was 0.719 mm. No obstruction was found in the three sampled non-instanced scenery paths. These discrete samples do not test every possible steering and kerb combination.
- [x] `tools/browser-qa.js` covered garage navigation, a solo finish, an AI grid, settings, both pickers, thumbnail selection, dragging and fallback when the inspected driver leaves. Buttons and scrolling checked at 640 × 360, 844 × 390, 1024 × 560, 1366 × 768, 1920 × 1080 and 2560 × 1080. The eight-slot layout is a fixture. Split-screen starts at 1024 × 560.
- [x] `--views` checks visual dimensions, axle spacing, four wheel heights, selection across all three levels of detail in both directions, textured middle-distance models and all 12 garage names. `--switch` cycles Spa, Silverstone, Sepang and Monaco. Repeated visits gave the same geometry, texture and shader-program counts for each track.
- [x] `node tools/file-qa.js` passed local-file launch, loader, settings migration, Classic driving, restart and Marina Bay solo. `node tools/browser-qa.js --mobile` passed touch fullscreen, denial recovery, race HUD and windowed restart in mobile emulation.
- [x] `node tests/audio-playwright.js` measured master, player and opponent audio on both clients and checked race start, peer recovery, resume, rematch and saved-room audio.
- [x] `playwright-cli run-code --filename=tools/vehicle-controls.js` drove the orange Speedtail over HTTP, checked the wheel pivots, handbrake, reset, camera, rear view, mute and settings, then confirmed independent wheels and brake-light materials for a matching-car split.
- [x] The v20 service worker precached the updated vehicle and lobby scripts and garage styles. With the browser offline, reloading localhost exposed all 12 cars and the F1-75 accelerated in solo.
- [x] `node --test --test-concurrency=1 tests/*.test.js` passed all 30 tests in the final serial run with `APEX_GPU=1` and Edge. A previous run timed out while waiting for the host's ready button. The standalone multiplayer test also passed twice.
- [x] Two local Edge clients raced with PeerJS and the test coordinator. While the host was ready in the W11, inspecting the guest's W16 left the host's entry and ready state intact. The test also covered input, collision messages, peer reconnect during the race, both results screens, a rematch with the RB20 and 499P, removal of a driver and returning to local modes.
- [x] Verified all 219 unique gallery images in a browser. The comparison slider and keyboard navigation work at desktop width, and the gallery also fits the mobile viewport.
- [ ] Physical phone, physical gyro, Firefox, Safari and authenticated cross-network play were not tested. The multiplayer fixture uses real PeerJS/WebRTC with a simulated local Supabase coordinator.
- [ ] The player makes the final visual decision. These are original procedural meshes with approximated lettering and material response. The intended benchmark is cinematic, and the game retains its existing track lighting and renderer.

### Performance changes

- Merged meshes by material, retained indices and shared vertex buffers with duplicate entries. The cockpit display updates when speed, gear or rev lights change. Remote models own their moving transforms and lamp materials.
- Reused one WebGL context for the garage, online showroom and races. A driver thumbnail is rendered once per car, then copied from a local cache. A roster refresh does not allocate a scene per driver.
- Reduced the tessellation of middle-distance surfaces, kept the livery and lighting, and used simpler models in small mirrors on Low and Medium. The primary cameras restore their original detail after a mirror render. The initial split-screen mean was 36.4 FPS before those optimisations.
- Giving all eight circuits equal weight, the back-to-back comparison averaged 53.5 to 57.9 FPS solo and 38.7 to 46.8 FPS split. The most consistent regression was split-screen at Suzuka, which fell from 51.6 to 41.6 FPS in this comparison. Its 95th percentile rose from 33.3 to 49.5 ms. Silverstone split also fell from 50.1 to 47 FPS. The large run-to-run variation below limits any claim of improved performance.

### Full-frame comparison

`node tools/circuit-frames.js` ran with Edge on Intel UHD Graphics 0x8A56 through ANGLE D3D11. Medium, 1280 × 720, cockpit, solo with one car and split with 16 cars. Mirrors and shadows were active in all 16 samples. The script discards 1.5 seconds of warm-up and measures at least 48 rendered frames per run. The original checkout was baf352f. For this repeat, both runs used the same APEX_SOURCE substitution in the benchmark harness. First it pointed to the original six files, then to this working tree. Each pair shows the original followed by this revision. The final column gives current GPU resource counts. Draw and triangle counts are sampled frames, so mirror cadence, visibility and track position affect them. These are short local samples on one 4 GB machine.

| Circuit | Mode | p50 ms | p95 ms | Average FPS | Draws | Triangles | Geometries / textures |
|---|---|---:|---:|---:|---:|---:|---:|
| classic | Solo | 16.9 / 16.7 | 66.6 / 50 | 31.3 / 46.7 | 190 / 170 | 82004 / 118200 | 220 / 19 |
| classic | Split | 33.3 / 32.9 | 66.7 / 34 | 29 / 37.1 | 883 / 626 | 437953 / 455726 | 313 / 33 |
| sepang | Solo | 16.7 / 16.6 | 32.9 / 16.8 | 53.1 / 59.7 | 116 / 111 | 91380 / 129622 | 247 / 48 |
| sepang | Split | 33.5 / 17.4 | 66.6 / 33.7 | 23.5 / 39.1 | 739 / 543 | 440901 / 492758 | 252 / 48 |
| monaco | Solo | 16.7 / 16.7 | 33.1 / 16.8 | 56 / 58.7 | 145 / 135 | 119995 / 157143 | 289 / 62 |
| monaco | Split | 33.3 / 16.7 | 50 / 33.4 | 29.9 / 48.2 | 603 / 611 | 331316 / 468191 | 349 / 69 |
| spa | Solo | 16.7 / 16.7 | 16.8 / 16.8 | 57.6 / 59.5 | 264 / 91 | 194004 / 115800 | 286 / 45 |
| spa | Split | 33.1 / 16.7 | 33.6 / 34 | 36.2 / 46.1 | 715 / 376 | 443151 / 390204 | 312 / 45 |
| silverstone | Solo | 16.7 / 16.7 | 16.9 / 16.8 | 59.8 / 60.1 | 123 / 222 | 120808 / 233646 | 265 / 47 |
| silverstone | Split | 16.7 / 16.7 | 33.4 / 33.7 | 50.1 / 47 | 514 / 359 | 349803 / 362798 | 290 / 47 |
| nurburgring24h | Solo | 16.7 / 16.7 | 16.8 / 16.8 | 60.1 / 58.2 | 91 / 84 | 77284 / 112964 | 211 / 34 |
| nurburgring24h | Split | 16.7 / 16.7 | 33.3 / 32.8 | 52.1 / 57 | 445 / 388 | 351142 / 402220 | 243 / 34 |
| suzuka | Solo | 16.6 / 16.6 | 16.9 / 16.8 | 54.9 / 60.1 | 169 / 162 | 114344 / 157526 | 227 / 33 |
| suzuka | Split | 16.7 / 16.9 | 33.3 / 49.5 | 51.6 / 41.6 | 307 / 293 | 187595 / 277476 | 231 / 34 |
| singapore | Solo | 16.7 / 16.6 | 33 / 16.8 | 55.2 / 60.1 | 104 / 98 | 59328 / 104732 | 221 / 38 |
| singapore | Split | 16.9 / 16.7 | 50 / 17.1 | 37.5 / 58.2 | 472 / 355 | 288192 / 321878 | 270 / 38 |

13 of 16 medians met 16.7 ms. 16 of 16 met the slower 33.3 ms budget. The 95th percentile exceeded 33.3 ms in 7 runs (classic solo, classic split, sepang split, monaco split, spa split, silverstone split, suzuka split). The fixed-step simulation and network tick rate have not changed. The timings measure complete rendered frames, not physics throughput. Short runs can vary with graphics compilation, OS load and memory pressure.

### Vehicle draw budgets

Studio renders include background and contact shadow. A distance of zero selects the detailed car. Medium quality selects the middle representation at 37 m and the distant one at 310 m. Each test returns to the detailed mesh to check reversibility. The review gallery enlarges the two lower levels for inspection.

| ID | Close draws / triangles | Middle draws / triangles | Far draws / triangles |
|---|---:|---:|---:|
| mp44 | 30 / 15578 | 6 / 4966 | 3 / 344 |
| laferrari | 29 / 35518 | 5 / 4884 | 3 / 492 |
| chiron | 29 / 35090 | 5 / 6212 | 3 / 516 |
| jesko | 27 / 31706 | 5 / 4772 | 3 / 528 |
| gt3rs | 29 / 38038 | 6 / 5568 | 3 / 576 |
| svj | 29 / 36578 | 6 / 6276 | 3 / 528 |
| valkyrie | 28 / 31926 | 5 / 4632 | 3 / 528 |
| m720s | 27 / 33078 | 5 / 4944 | 3 / 516 |
| w11 | 35 / 17050 | 6 / 4658 | 3 / 368 |
| rb20 | 31 / 15674 | 6 / 5034 | 3 / 368 |
| w16 | 31 / 15762 | 6 / 5122 | 3 / 368 |
| 499p | 33 / 19272 | 6 / 4318 | 3 / 300 |

### Run-to-run variation

A prior paired measurement averaged 54.7 FPS solo and 40.8 FPS split before the update, then 54.8 and 39.8 after the first optimisation pass. Split fell from 54.6 to 43.1 at Suzuka and from 58.5 to 46.6 at Marina Bay in that pass.

After the final GT3 RS, SVJ and mirror adjustments, an additional run averaged 47.9 FPS solo and 30.2 split. Around 310 MiB of physical memory was free shortly afterward. That observation alone does not establish the cause of the slowdown. The last three columns below refer to this slower run. The comparison above repeats both builds back to back on the same machine.

| Circuit | Mode | Original FPS | First optimised FPS | Slower run FPS | p50 ms | p95 ms |
|---|---|---:|---:|---:|---:|---:|
| classic | Solo | 37.9 | 41.2 | 53 | 16.7 | 33.3 |
| classic | Split | 24.5 | 30.9 | 31.9 | 33.2 | 50.3 |
| sepang | Solo | 52.4 | 51.6 | 57.5 | 16.6 | 16.8 |
| sepang | Split | 35.4 | 36.5 | 27.4 | 33.4 | 65.3 |
| monaco | Solo | 49.3 | 58.5 | 51.2 | 16.7 | 34.1 |
| monaco | Split | 34.9 | 35.8 | 29.7 | 33.2 | 66.4 |
| spa | Solo | 58.8 | 58 | 41.8 | 16.7 | 99.8 |
| spa | Split | 36.2 | 40.4 | 21.3 | 33.8 | 85.5 |
| silverstone | Solo | 60.1 | 59.4 | 39.5 | 16.7 | 66.8 |
| silverstone | Split | 38.8 | 41.3 | 18.9 | 33.3 | 133.1 |
| nurburgring24h | Solo | 58.6 | 57.7 | 47.3 | 16.7 | 33.3 |
| nurburgring24h | Split | 43.4 | 43.6 | 34.6 | 17 | 66.5 |
| suzuka | Solo | 60.1 | 53.6 | 51.3 | 16.7 | 33.3 |
| suzuka | Split | 54.6 | 43.1 | 38.8 | 16.8 | 49.8 |
| singapore | Solo | 60.1 | 58.1 | 41.5 | 16.7 | 33.9 |
| singapore | Split | 58.5 | 46.6 | 38.8 | 16.8 | 66.5 |

## Marina Bay and eight-circuit regression · 18 December 2026

The 2024 layout has 19 named turns and 1,235 segments. Summing every horizontal segment including the closing one gives **4,940.000 m**. The 3D sum is **4,940.178 m**. See [sources and calibration](CIRCUIT-LICENSE.md) for the estimated sections. Existing circuit lengths are unchanged. The Suzuka deck test measured 6.209 m separation.

- [x] `node --test --test-concurrency=1 tests/*.test.js` passed all 30 tests with Chromium and `APEX_E2E_TRACK=singapore`. The first concurrent run timed out waiting for host load. The separate multiplayer run and full serial rerun passed. AI completed 16-car grids at all five difficulties on all eight circuits.
- [x] Playwright `tools/circuit-laps.js` ran 24 one-lap races through the game loop. AI supplied the player inputs. The script accelerated fixed simulation steps. Solo, 16-car grid and 16-car split finished with every entrant visiting all 64 sections and no respawns. Singapore grid player time was 105.492 s.
- [x] `tools/circuit-contact.js` checked all eight vehicle models along each route at Low and High. Maximum absolute vertical error was 0.713 mm for the transformed bottom point of a tyre against the computed road, sampled one metre either side of centre. The separate triangle scan found zero non-instanced intrusions 0.08–2.5 m above the road at the centre and one metre inside each edge. These are samples, not continuous coverage.
- [x] Singapore multiplayer verified real local PeerJS transport with a simulated Supabase coordinator, host/guest models, stale contact exclusion, mid-race disconnect, fresh snapshots on reconnect, spectator camera proximity, results and a rematch with different cars. This fixture places drivers on the final approach. Full laps were local. No cross-network OAuth or physical phone test.
- [x] Direct file launch, Classic controls and restart, Singapore solo acceleration, offline reload and driving with the v18 PWA cache. The v17 production reload exposed a missing sign-in icon offline. After precaching it, the local offline Playwright run recorded zero failed page requests. Desktop menus and a full lobby passed at 640×360, 844×390, 1024×560, 1366×768, 1920×1080 and 2560×1080 after correcting the extra circuit row. Mobile browser emulation passed the fullscreen and HUD checks.

### Full frame measurements

`node tools/circuit-frames.js` ran in headless Chromium at 1280×720, Medium, on ANGLE Intel UHD Graphics 0x00008A56 D3D11. Both cockpit views used mirrors and shadows. Solo has one car and split has 16. The script measures frame intervals for about 3.3 seconds after warming up for 1.5 seconds at the start of each race, then switches to chase. The lap times come from the separate accelerated runs. Frame sampling preceded the final terrain clearance and lobby spacing corrections.

| Circuit | Mode | Player lap (s) | Frames | FPS | p50 ms | p95 ms | p99 ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Classic | solo | 41.292 | 114 | 46 | 16.7 | 49.9 | 116.2 |
| Classic | split | 42.150 / 42.950 | 109 | 33.2 | 33.2 | 34.2 | 66.6 |
| Sepang | solo | 99.692 | 198 | 60.1 | 16.7 | 16.8 | 17.1 |
| Sepang | split | 103.100 / 104.775 | 78 | 23.7 | 33.4 | 83.5 | 116.5 |
| Monaco | solo | 70.033 | 96 | 56.5 | 16.6 | 17.2 | 83.3 |
| Monaco | split | 74.333 / 75.058 | 104 | 31.5 | 33.3 | 49.9 | 50 |
| Spa | solo | 116.783 | 160 | 52.8 | 16.7 | 18.5 | 100.2 |
| Spa | split | 119.800 / 121.958 | 125 | 37.7 | 33.2 | 33.6 | 49.9 |
| Silverstone | solo | 102.950 | 197 | 59.8 | 16.7 | 16.9 | 18.9 |
| Silverstone | split | 104.758 / 105.517 | 119 | 36.1 | 32.9 | 49.9 | 66.5 |
| Nürburgring 24h | solo | 484.358 | 78 | 55.8 | 16.7 | 17.1 | 99.8 |
| Nürburgring 24h | split | 494.525 / 495.008 | 148 | 44.9 | 16.8 | 33.5 | 50 |
| Suzuka | solo | 117.358 | 198 | 60.1 | 16.6 | 16.8 | 16.8 |
| Suzuka | split | 121.167 / 123.025 | 146 | 44.3 | 16.8 | 33.7 | 50.1 |
| Marina Bay | solo | 102.242 | 190 | 57.6 | 16.6 | 16.8 | 17.1 |
| Marina Bay | split | 107.333 / 105.550 | 169 | 51 | 16.7 | 33.5 | 34.7 |

Singapore stayed near 60 FPS solo and averaged 51 FPS split. The 16.7 ms target was missed on some frames. Sepang split averaged 23.7 FPS, below the 30 FPS fallback target. These short samples do not predict sustained performance on other hardware.

## Road contact and multiplayer · 18 December 2026

- [x] Reproduced in Playwright at 1d8ee3c. A one metre backward probe at Spa's steepest sample returned zero height change and changing heading by 180° left the grade at +0.14616. After the fix the probe measured 0.14597 m and the two grades were +0.14616 and −0.14616. Hold at rest now gives zero speed on all seven tracks. The manual reverse trace still passes.
- [x] A forward probe 0.25 m before the timing plane credited the crossing on Classic, Sepang, Monaco, Spa and Silverstone. It now waits for the line. Reverse and repeat crossings do not earn a second lap. No new gates, penalties or automatic resets.
- [x] Sampled scenery bounds at car height between the rails. Moved braking boards, runoff stands and encroaching Eifel foliage outside. Repeat scan found no further hits for those objects. Broad bounds on terrain and decals alone do not prove obstruction.
- [x] A second scan of individual triangles found terrain through the road at Sepang, Nürburgring and Suzuka. Bound the Sepang grid by the lower nearby surface and stop long banks where another strand approaches. The repeated scan found no hits on the three sampled paths. Use `tools/circuit-contact.js` for the scan.
- [x] Playwright driving via AI inputs and accelerated 120 Hz steps on seven circuits in solo, grid and split. All 21 runs reached results with every entrant finishing, all 64 sections visited and no respawns.
- [x] Chromium with local Supabase coordinator and real PeerJS on Monaco. Checked stale overlap, recovery after link closure, spectator camera proximity, results and rematch. Edge launch timed out in the CDP harness. No production accounts or database changes.
- [x] Contact regressions sample road stations, both barrier sides, signed grades, stopped braking, skid vertices and line crossings. The original 1,520-tick handling trace passed for all eight cars.

## Nürburgring 24h and Suzuka · 17 December 2026

### Geometry

The two adapted route datasets and their licences are documented in [CIRCUIT-LICENSE.md](CIRCUIT-LICENSE.md). The 25 supplied images informed the visual work only.

| Circuit | Official | Horizontal | Difference | 3D | Allowed |
| --- | ---: | ---: | ---: | ---: | ---: |
| Nürburgring 24h | 25,378 m | 25,343.92 m | −0.134% | 25,385.93 m | ±0.25% |
| Suzuka | 5,807 m | 5,809.64 m | +0.046% | 5,812.20 m | ±0.25% |

- [x] Independently summed sampled road edges including closure. Selector and minimap use the runtime geometry. No scaling to match published distances.
- [x] GP timing at the tower, Yokohama-S, southern GP loop, motorcycle chicane, outbound link near 4,261 m and GP return near 24,997 m. Excluded the Arena and sprint routes. Tested ordered sectors, reversal, a reset at the line and jumping between the two connectors.
- [x] One Suzuka crossing. Interpolated separation is 6.209 m. In a separate simultaneous-car fixture both drivers retained their deck indices at reset, had zero collision displacement and advanced from 638 to 640 and 1233 to 1235 without changing laps or gates. The remote-car filter excluded the other deck too.
- [x] No additional racing width applied. Retained varying widths with tapered transitions. Unspecified GP and connector widths are estimates. Rail offsets and run-off are separate from the racing surface. Banking is estimated from terrain in Germany and modelled from curvature in Japan. Deck heights use approach grades.

### Lap evidence

Playwright CLI 0.1.22 in Chromium-based Edge. Scripted drivers supplied steering, throttle and braking via the AI policy through normal player physics. The simulation ran extra fixed 1/120 s steps between frames. No direct writes to positions, progress or finish state in the lap runs. Each local grid finished 16/16 with zero resets and all 64 sectors visited per car. Local times below are timed laps in simulation seconds.

| Build | Single player with AI | Split P1 / P2 | Two online clients, control ticks | Received packets |
| --- | ---: | ---: | ---: | ---: |
| Nürburgring road | 493.650 | 492.933 / 495.167 | 58,272 / 58,499 | 3,681 / 4,545 |
| Nürburgring scenery | 497.092 | 493.833 / 499.750 | 58,250 / 58,501 | 3,271 / 4,468 |
| Suzuka road | 119.750 | 120.300 / 120.992 | 14,210 / 14,428 | 1,055 / 1,255 |
| Suzuka scenery | 119.750 | 120.533 / 121.667 | 14,214 / 14,379 | 895 / 1,025 |

Both WebRTC clients completed all sectors without resets, agreed on classification and returned to the lobby. The scenery results showed 54.932 / 55.394 s and 15.395 / 15.413 s respectively. These are accelerated wall-clock finish times, unsuitable for lap pace comparisons. The local coordinator supplied test accounts and room events with real PeerJS transport. No production authentication or cross-network device test. The first Nürburgring road run logged storage access errors in the harness on non-HTTP pages. Scoping setup to HTTP eliminated them. No Supabase change was needed or applied.

The repeatable local test is `playwright-cli run-code --filename=tools/circuit-laps.js` with the game on port 8000. It covers one-car Solo, the AI grid and split-screen on each circuit. One-car Solo also finished in 484.367 s and 117.367 s.

### Hardware measurements

Intel UHD Graphics 0x8A56 via ANGLE D3D11, 1366×768, Medium, cockpit, mirrors and shadows enabled. Five loads per mode alternating with Sepang. Timed from selection and initialization through two animation frames on the grid. At least 30 s of full rendered frame intervals during a 16-car race in each case. Measured again after a complete Nürburgring lap in the same race. Samples include the mirrors and both split views. All load and frame percentiles below are in ms.


| Circuit | Mode | Loads | Median | FPS | p50 | p95 | p99 | Geometries / textures |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Spa | Single | 4172, 2351, 1926, 6290, 1452 | 2351 | 41.17 | 16.9 | 35.4 | 66.7 | 286 / 28 |
| Spa | Split | 2568, 4195, 2106, 16114, 26984 | 4195 | 22.06 | 49.5 | 66.5 | 99.0 | 414 / 30 |
| Nürburgring 24h | Single | 4433, 2302, 1857, 6883, 3760 | 3760 | 50.85 | 16.7 | 33.4 | 50.0 | 214 / 17 |
| Nürburgring 24h | After lap | — | — | 52.77 | 16.7 | 33.3 | 34.2 | 214 / 17 |
| Nürburgring 24h | Split | 2649, 3277, 2107, 1587, 1730 | 2107 | 30.85 | 33.2 | 49.9 | 66.5 | 353 / 19 |
| Suzuka | Single | 3222, 1382, 1233, 2064, 1372 | 1382 | 49.00 | 16.7 | 33.5 | 50.0 | 223 / 16 |
| Suzuka | Split | 3896, 854, 2788, 1128, 1489 | 1489 | 29.22 | 33.3 | 50.0 | 66.8 | 346 / 19 |

The Spa baseline sets limits of 4,702 ms solo and 8,000 ms split for median loads, 21.125 / 44.25 ms for solo p50 / p95 and 33.3 / 66.7 ms for split p50 / p95. The target for post-lap degradation is at most 15%. These limits combine the absolute and relative criteria. A slow baseline does not waive an absolute limit.

Earlier development runs showed large load variation. The five Spa split loads were 2,568 / 4,195 / 2,106 / 16,114 / 26,984 ms. Before reducing spectator geometry and ground overdraw, one Nürburgring solo swap took 79,260 ms under heavy memory pressure. That run measured 16.9 / 49.8 ms solo p50 / p95, 16.8 / 34.6 ms after a 489.383 s lap and 33.4 / 66.4 ms split. Suzuka measured 17.0 / 49.9 ms solo and 48.8 / 66.8 ms split. No retained geometry or texture count growth across each set of five swaps. The counters do not measure all browser or driver memory.

### Regression checks

- [x] `node --test --test-concurrency=1 tests/*.test.js` passed 19/19, including 16 AI finishers per track at all five difficulties and the existing PeerJS reconnect and rematch regression. The first run had a PeerJS timeout and the isolated grid fixture lacked the new deck helper. Updated the fixture and allowed the Nürburgring the same minimum average speed as Spa. The existing multiplayer test's staged finishes are excluded from the lap evidence above.
- [x] `node tools/file-qa.js` passed direct-file launch, loader, driving and restart. `node tools/browser-qa.js --mobile` passed mobile emulation. No physical mobile device was tested.
- [x] Playwright checked seven picker entries and their bounds at 640×360, 844×390, 1024×560, 1366×768, 1920×1080 and 2560×1080. Updated the desktop fixture's stale Monte Carlo label to the existing 3.337 km measurement and added both measured labels.

- [x] Desktop QA passed at all six sizes including split-screen from 1024×560 and an eight-player lobby. The first small-screen lobby test overflowed by 40 px. Inline labels and tighter spacing restored the room actions without scrolling.
- [x] Captured minimaps and track views of the GP link, Eifel forest, Karussell, Döttinger Höhe, Esses, Degner underpass, Spoon, west straight bridge, 130R and final chicane. The comparison plots superimpose the final sampled centreline on the underlying OSM ways. They also include local details and relative height profiles.
- [x] The final hardware runs passed both absolute and Spa-relative limits. The split p50 margins were 0.1 ms at Nürburgring and 0.0 ms at Suzuka. After a 488.908 s Nürburgring lap p50 held at 16.7 ms, p95 went from 33.4 to 33.3 ms and p99 from 50.0 to 34.2 ms. Retained geometry and texture counters were stable across all five loads per mode.
- [x] Results were sensitive to system load. Before the final Eifel hillside adjustment the Nürburgring split median was 33.4 ms and post-lap p99 increased from 34.5 to 66.2 ms. The table above records the final revision. The archive also contains earlier results.

### Final cross-check

On localhost, a fresh service worker cached both datasets and both previews in apex-v13. Reloading under its control, selecting each new circuit, starting Solo and driving with W showed seven entries, a working minimap and a speed over 12 m/s on each road. No page errors.

After the standings fix and scenery optimizations all 16 cars again visited all 64 sectors and finished with zero resets. Nürburgring single and split driver times were 496.692 s and 495.425 / 492.683 s. Suzuka returned 120.567 s and 120.033 / 121.233 s. Two cars at the maximum width of 2.15 m each fit across even the narrowest paved sections, which were 7 m in Germany and 11 m in Japan.
On each circuit a separate two-client run closed the guest's active PeerJS connection during the race and waited for a new open connection. Both clients finished after reconnection, with 64 sectors and no resets. The Nürburgring clients recorded 58,230 / 58,572 control ticks and received 3,905 / 4,417 packets. Suzuka recorded 14,200 / 14,360 ticks and received 1,201 / 1,374 packets. Both pairs agreed on results and returned to the lobby. The original Nürburgring rerun targeted a stopped coordinator. The successful test used port 8105.

The local evidence archive is `Apex-GP-circuit-QA.zip` under the system temporary directory in `apex24qa`. It includes the two plotted comparisons, screenshots, raw results and CLI scripts. The original Nürburgring online script used an earlier coordinator on port 8099. Use the reconnect scripts for the 8105 fixture. The performance scripts are `spa.js`, `benchN2.js` and `benchS.js`. Their final reports are `spa.json`, `ridgeN.json` and `lastS.json`. The online fixture uses `node path/to/scripts/serve.cjs` from the project root on loopback port 8105 with the test coordinator from the multiplayer regression suite.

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

## 2026-12-17 Online audio

- [x] Reproduced on 03dc684. Both clients reached GO without an AudioContext or mixer. Initializing audio also exposed an invalid countdown frequency because remote snapshots omit throttle.
- [x] Run node tests/audio-playwright.js with playwright-core and APEX_BROWSER pointing to Edge. Two isolated Chromium contexts used the local coordinator, real PeerJS, gesture-required playback and desktop mouse / emulated mobile touch. Master, driver and opponent peak samples measured 0.066 / 0.068 / 0.022 on host and 0.155 / 0.154 / 0.022 on guest.
- [x] Verified 520 Hz countdown, 1040 Hz GO and finish oscillator starts on both clients. Exercised collision and boost tones directly and triggered a gear change in the mixer. Replaced a closed peer link, simulated visibility changes, resumed by touch, reused contexts on rematch and retained mute on guest reload into the active race. Unmuted guest master peak measured 0.073 after rejoin.
- [x] All 13 Node test files passed across runs. Updated the cache version assertion. Software rendering timed out on host Ready. The unchanged timing checks passed with APEX_GPU=1 on Intel UHD Graphics, with race p95 frame intervals of 50.4 / 50.5 ms. Direct-file QA and separate solo and split master signal checks passed.
- [ ] Firefox and WebKit Playwright binaries were unavailable. Physical mobile playback and live authenticated cross-network play remain unverified.

## 2026-12-19 · Night + Rain, tunnel cover, lights and race UI

### Definition of done and evidence

- [x] **Weather.** Keep all five presets and add Night + Rain to the shared selectors. Both players see the same weather and wet grip. With APEX_GPU=1 the local coordinator passed two Edge clients, lightning timing, mid-race reconnect, results and a rematch in dry Night. Peer compatibility is apex13. The nine snapshot fields and 120 Hz simulation cadence are unchanged.
- [x] **Tunnel.** The road, tires and each viewport use the tunnel stations defined by the circuit. Monte Carlo is the current tunnel circuit. At 1,530 and 2,130 m the grip multiplier was 0.75. At 1,600, 1,800 and 2,070 m it was 1 with zero puddle depth and wind. Playwright CLI on HTTP and the browser fixture showed dry asphalt and clear glass above a wet second view. Tested in split at 1280×720 and 1024×560 and with emulated touch at 640×360.
- [x] **Thunder.** One audible attack for one strike even if the control message arrives twice. Offline Web Audio at 44.1 kHz measured early RMS 0.0066 ambient, 0.0987 with the strike and 0 muted, with the low rumble isolated. The master limiter and volume controls remain in the signal path.
- [x] **Headlights.** Verify left and right emissive geometry on all 12 models and capture their front, chase and cockpit views at night. The road shader combines beams with reflections. It budgets two beam pairs for the two local drivers or the driver and nearest rival within 55 m. More distant cars use simplified geometry.
- [x] **Race HUD.** Check larger maps, completion labels and dials in both split panes and above touch controls. Mobile emulation passed first tap, fullscreen toggles, denial recovery, race start and restart.
- [x] **Navigation and text.** Corrected corrupted punctuation in the garage, account bar, Classic banner and other labels. Fixed Formula brand wrapping that moved the car selector 11 px at 1024×560. All 12 model names passed garage-fit at six sizes including 390×844 and 2560×1080. Fixed 19 px of lobby overflow at 640×360. Eight-player lobby buttons passed bounds, scrolling and hit tests at 640×360, 844×390, 1024×560, 1024×768, 768×1024, 1366×768, 1920×1080 and 2560×1080.
- [x] **Regression.** All 33 Node checks passed across runs. The serial run passed 32. Software-rendered multiplayer timed out twice on host Ready. The isolated GPU run passed with the same assertions. Direct file launch passed Marina Bay, Classic driving, settings and restart. Service worker cache is apex-v28.
- [ ] **Live verification.** Migration 20261219081500_night_rain.sql extends the room constraint to six presets. Live authenticated play across networks, physical phones, and speaker loudness remain unverified.

### Full-frame measurements

Headless Edge, ANGLE Intel UHD Graphics 0x00008A56 D3D11, Monaco, 1366×768, AI grid. Each interval spans all rendered passes. Low chase uses Auto and disables wet shadows. The forced Medium cockpit run asserted active mirrors and shadow maps. Draw calls, geometries and textures are samples at the end of each run. Percentiles are milliseconds.

| Condition | View | FPS | p50 | p95 | p99 | Draws | Geometries | Textures |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Rain before | Solo Low | 40.0 | 16.7 | 50.0 | 200.0 | 169 | 159 | 47 |
| Rain before | Split Low | 29.9 | 33.3 | 33.4 | 49.6 | 476 | 268 | 62 |
| Rain after | Solo Low | 32.8 | 16.7 | 101.3 | 331.5 | 171 | 167 | 47 |
| Rain after | Split Low | 26.1 | 33.3 | 66.6 | 216.6 | 483 | 279 | 62 |
| Rain repeat | Solo Low | 50.7 | 16.7 | 33.2 | 85.7 | 164 | 175 | 50 |
| Rain repeat | Split Low | 24.6 | 33.3 | 50.0 | 299.7 | 487 | 285 | 64 |
| Night + Rain | Solo Low | 52.8 | 16.7 | 17.5 | 66.6 | 171 | 163 | 47 |
| Night + Rain | Split Low | 30.0 | 33.3 | 33.5 | 33.6 | 477 | 268 | 62 |
| Night + Rain | Solo Medium cockpit | 37.4 | 16.8 | 33.7 | 233.1 | 245 | 258 | 58 |
| Night + Rain | Split Medium cockpit | 20.4 | 49.9 | 66.7 | 116.2 | 649 | 382 | 77 |

- [ ] The 16.7 ms target and 33.3 ms fallback were not sustained across configurations. Both rainy split repeats were slower than baseline. Run-to-run variation was high. These measurements apply only to this machine.
- Reproduce with playwright-core and three@0.128.0 on NODE_PATH and APEX_BROWSER pointing to Edge. Run node tools/browser-qa.js with --weather, --weather --mobile, --mobile, no arguments, and --views with APEX_WEATHER=night. Set APEX_MAP=2 and APEX_WEATHER=rain or nightRain for --bench. Add --cockpit to measure Medium with mirrors and shadows. Use node tools/garage-fit.js against the HTTP root and node tools/file-qa.js for direct launch. Run node --test --test-concurrency=1 tests/*.test.js with APEX_GPU=1 for hardware rendering.

### Tunnel transitions and release regression

Run `node tools/tunnel-qa.js http://127.0.0.1:8000/` with the game served over HTTP. The same check accepts a production URL and uses the served assets without intercepting requests. It exercises local races only. The browser fixture also accepts APEX_URL for testing the deployed UI.

- [x] Look back through the entrance from 1,580 m and forward through the exit from 2,080 m. Both Rain and Night + Rain rendered precipitation beyond the opening while the camera was under cover. Screenshots at 2,105 and 2,150 m checked the exit and open road.
- [x] Check the road on both sides of each portal. The vertex weights go from 1 through 0.50 to 0 over 16 m outdoors. The fragment shader varies the edge with puddle depth. Tire water and spray taper with exposure. Grip remains dry inside.
- [x] Screen beads move and expire under cover without replacement. With 170 initial instances at rest, 168–169 remained eligible after 17 ms, 87–88 after another 0.8 s and zero after another 3.1 s. New beads returned gradually outdoors. Each split pane tracks its own dry interval.
- [x] Bump changed runtime asset URLs and the service worker cache together to prevent mixed versions after an update.

## Local race setup, weather and scenery review · 20 December 2026

The reference build was 9acf2dd. The scenery build used service worker cache `apex-v30`. The release below uses `apex-v31`. Online compatibility is `apex14` so a peer running the former storm penalty cannot enter the same race. No database, layout, collision, vehicle roster, normal driving physics, AI pace or grid changes. The simulation remains at 120 Hz.

### Driving views and source notes

The local comparison page pairs High, 1280 × 720, LaFerrari Aperta chase views at 40 m/s at matching stations. The images are posed driving views, separate from the continuous lap checks. Negative stations precede the line. All scenery, signage and lighting added here are procedural. Photographs informed the shapes and placement only. No third-party reference imagery is packaged in the game.

- [x] **Sepang** at Pit straight, -215 m, Night. On the left, scalloped fabric bays now meet a line of steel trusses. Across the track, diagonal braces support the pit gallery above new glazing fins. Paired fixtures cast overlapping pools beyond the headlights. [Circuit architecture](https://www.sepangcircuit.com/architecture/) · [Night track photography](https://www.speedlinecn.com/news/SPEEDLINE%20and%20Malaysian%20car%20owners%20staged%20a%20fast%20and%20furious%20show%20at%20the%20Sepang%20Circuit)
- [x] **Monaco** at Portier, 1521 m, Sunny. The round stone entrance has become a rectangular portal beneath stacked hotel balconies. Louvred piers frame a flat soffit and a row of recessed lights that follow the bend. [Portier walk-through](https://ge.globo.com/motor/formula-1/livio-oricchio/noticia/2016/05/acompanhe-uma-volta-pe-pelo-fabuloso-circuito-de-monaco-parte-2.html) · [Inside the tunnel](https://www.pinterest.com/pin/tunnel-section-of-monaco-gp-under-fairmont-hotel--526217537714460132/)
- [x] **Spa-Francorchamps** at Eau Rouge, 807 m, Sunny. Look left for a half-timbered gable, deep eaves and a track-facing veranda. A denser line of conifers climbs the opposite bank behind stepped retaining blocks. [Valley and chalet](https://au.motorsport.com/f1/news/drivers-warned-corner-cutting-raidillon/4523581/) · [Raidillon climb](https://autosport.nl/klasse/nieuws/37827/sportscars-voorbeschouwing-totalenergies-6-hours-of-spa-het-echte-feest-is-dit-weekeinde-in-de-ardennen)
- [x] **Silverstone** at Hamilton Straight, -89 m, Sunny. The Wing now has a peaked, folded aluminium roof and deep fascia. Diagonal struts divide the long glazed upper floor into bays, with a footbridge further down the straight. [Wing profile](https://www.autosport.com/f1/news/silverstone-renames-pit-straight-to-honour-f1-champion-lewis-hamilton-4976378/4976378/) · [Pit façade](https://www.autosport.com/f1/news/circuits-to-have-hosted-the-f1-british-grand-prix-since-its-debut/10631829/)
- [x] **Nürburgring 24h** at GP straight, -145 m, Sunny. Cable fans run from tall masts to the leading edge of the grandstand. A round, glazed control turret rises beyond the rebuilt pit frontage. The forest sections remain unlit. [Tribune and suspension structure](https://www.gruppec-verlag.de/products/24-stunden-nurburgring-nordschleife-2017) · [Race control from the asphalt](https://commons.wikimedia.org/wiki/File:Start-ziel_boden.JPG)
- [x] **Suzuka** at Main grandstand, -115 m, Sunny. The upper deck now projects above the spectators on diagonal braces. The pit side has a full-length sign band, divided glazing and a rooftop display. The figure-eight crossing is unchanged. [Grandstand and pit building](https://commons.wikimedia.org/wiki/File:Suzuka_Circuit_Grandstands_Start-Finish_Straight.jpg)
- [x] **Marina Bay** at Pit straight, -71 m, Sunny. Lattice service rails link the overhead lamp banks. On the left, two levels of hospitality balconies project from the pit building. New stair aisles break up the opposite stand. The fixtures and their road lighting are off in this view. [Daytime pit straight](https://uk.hotels.com/go/singapore/singapore-grand-prix) · [Pit grandstand sight lines](https://oversteer48.com/singapore-f1-pit-grandstand/)
- [x] Extra matched pairs show Sepang by day and Marina Bay at night. The geometry check sampled the new architectural vertices near road height (−4 to +5.25 m) against the nearest rail to flag misplaced supports. The check only measures placement. Existing physical barriers, widths, timing and the Suzuka crossover are unchanged.
- Several study links were inaccessible or failed to preview, including an NST Sepang photo, a Hungarian Monaco photo, Spa Wikimedia and BESIX images, Ash & Lacy’s Wing page and PDF, and two Singapore previews. The Suzuka image search was throttled. The linked alternatives above include a direct Commons view. This is a driving-scale interpretation with estimated dimensions.

### Fixtures and weather

`node tools/conditions-qa.js matrix` built and rendered all 48 combinations, checked grip, the light group, fixture count and road illumination, and tested for WebGL errors. The count represents modeled lamp positions. Values in parentheses are the highest sampled road shader weights, in relative units. Headlights and ambient sky light are independent.

| Circuit | Sunny | Dawn | Sunset | Rain | Night | Night Rain |
| --- | --- | --- | --- | --- | --- | --- |
| Sepang · 133 | Off | Off | Off | Off | On (1.67) | On (1.67) |
| Monaco tunnel · 132 | Off | Off | Off | Off | On (1.05) | On (1.05) |
| Marina Bay · 412 | Off | Off | Off | Off | On (1.48) | On (1.48) |
| Spa, Silverstone, Nürburgring 24h, Suzuka | None | None | None | None | None | None |
| Classic | Original | Original | Original | Original | Original | Original |

- [x] Daylight and sky changes include cool mist and low peach light at dawn, strong amber light from the opposite direction at sunset, a clearer sunny sky, moonlit cirrus, cloud cover, wet sheen and spray. The wet multipliers remain 0.75 grip, 0.80 braking and 0.85 traction. No new forest floodlights. Classic keeps its scenery and lighting and receives the global updates.
- [x] `node tools/tunnel-qa.js` exercised both wet presets at the Monaco portals with rain outside and fading beads under cover. The first run of droplets went from 170 to 168 to 94 to zero, then 4 and 33 on leaving.
- [x] `node tools/conditions-qa.js storms` tested Rain and Night Rain solo and split. A seeded leader held first for 1,577 steps (13.14 s), past the old five-second threshold. All four cases kept full throttle with positive steering for 26 strong-flash samples, one delayed clap and zero penalties. The storm now takes a seed and time only. It has no access to participants, rank, velocity or controls.
- [x] `node tools/browser-qa.js --weather` checked headlamps across the roster and Web Audio. Ambient, thunder and muted RMS were 0.01223, 0.09465 and 0 in Rain and 0.01179, 0.09338 and 0 in Night Rain.
- [x] An extra split-screen pass at 1280 × 720 showed six mirrors and no WebGL errors. Road light peaked at 1.67 for Sepang Night and 1.05 for Monaco Night Rain. It was zero in Marina Bay Sunny and Rain, with the circuit lights off.

### Race setup, cockpit and driving

- [x] `node tools/conditions-qa.js menu` checked the robot and lone wolf selector, five labeled difficulty icons and selection persistence. Pointer and keyboard ran at 640 × 360, 1024 × 560, 1366 × 768 and 2560 × 1080. Touch emulation ran at 640 × 360 and 844 × 390. Escape returns focus, outside input closes the picker, and selection leaves it open. No clipped or overflowing controls were found in the measured group.
- [x] `node tools/browser-qa.js --mobile` passed first-tap fullscreen, repeated toggles, recovery after denial, start, live HUD and windowed restart in emulation.
- [x] The release defaults to A (open sightline) at the original seat position. The alternative at `/?cockpit=B` retains the upper frame and moves the closed-car eye 14 mm forward and 21 mm down (16 mm for the 499P). Open-wheel eyes stay fixed. Matched 911 GT3 RS stills and 64 synchronized canvas frames per version use the same original Sepang scenery, Sunny, Medium, 1280 × 720, −210 m, 40 m/s and 62% throttle. Eight 120 Hz physics steps separate frames at 15 fps. The final frame is 4.20 s.
- [x] `node tools/conditions-qa.js mirrors` sampled pixels inside the live center and side views of the moving 499P in Sepang Night. The 1280 × 720 → 640 × 360 → 1280 × 720 sequence gave 3 → 1 → 3 on one page. Split showed six at 1280 × 720 and 1024 × 560. Camera switches hid and restored the right set. Over 480 ms the first desktop view changed 3,526 center, 2,750 left and 1,387 right pixel channels in 60 × 24 crops, using a change threshold of four levels. One rear render per driver feeds different projection angles. The driver’s car is hidden in that render. Smaller scenery is loaded sooner ahead of each car within existing distance caps.
- [x] Playwright CLI ran a focused version of the existing circuit lap tool with automated controls on the player car. Solo times were 112.817 s at Sepang in Night Rain, 118.233 s at Suzuka in Sunny and 70.958 s at Monaco in Sunny. Each finished all 64 sectors without resets. These were accelerated simulation laps.
- [x] `node tools/file-qa.js` passed the direct-file loader, icon, settings migration, Classic driving and restart, and Marina Bay solo. Online play requires HTTP or HTTPS.

### Regression and local multiplayer

- [x] `node --test --test-concurrency=1 tests/*.test.js` passed **33/33**, zero skipped, in 220.7 s on the initial scenery build. The suite covers the 32-car grids, handling, surfaces, timing, Suzuka overpass, controls, PWA and multiplayer.
- [x] In separate Edge processes with a local room coordinator, simulated authentication and actual PeerJS/WebRTC, both clients retained Monaco Night Rain through a disconnect, recovery, results and rematch. They reported the same flash time (35.008 s) with throttle, steering and rendered mirrors. Both had circuit lights and wet grip. The five-second loopback sent and received 600 updates.
- [x] A second room used Marina Bay Rain (`APEX_E2E_TRACK=singapore`, `APEX_E2E_WEATHER=rain`, `node tests/multiplayer-e2e.test.js`). The same flash time (9.419 s) appeared on both clients. Input, reconnect, results and rematch passed with Rain on both. The separate 48-case render check covered the unlit rainy fixtures.
- [x] Local HTML checks loaded all 30 gallery images, tested each full-width toggle and reset, and verified both 64-frame cockpit sequences including play, pause and scrubbing to 4.20 s.

### Full rendered frame intervals

Headless Edge 159.0.4402.72, ANGLE Intel UHD Graphics 0x00008A56, D3D11, 1366 × 768. Same device and Medium preset, Monaco grid under acceleration, cockpit mirrors enabled and shadow pass checked. The original had a center rear view per driver on this preset. The new version shows three. Split samples include both main cameras. The test records changes in the rendered frame timestamp after 2.9 s of warm-up until at least 6.5 s and 30 samples. Draw and triangle counts describe the last frame. These short runs are sensitive to occasional stalls.

| Weather | View | Run | FPS | p50 ms | p95 ms | p99 ms | Draws | Triangles |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Night | Solo | Before | 40.0 | 16.7 | 33.9 | 183.2 | 348 | 361168 |
| Night | Solo | After | 36.6 | 16.7 | 50.1 | 333.0 | 207 | 229139 |
| Night | Solo | Repeat | 46.4 | 16.7 | 33.6 | 99.9 | 213 | 233947 |
| Night | Split | Before | 22.7 | 33.4 | 66.6 | 399.7 | 670 | 532679 |
| Night | Split | After | 26.8 | 33.3 | 50.0 | 299.7 | 683 | 550179 |
| Night | Split | Repeat | 23.5 | 33.4 | 50.0 | 449.6 | 695 | 570711 |
| Night Rain | Solo | Before | 47.7 | 16.7 | 33.4 | 99.9 | 209 | 222083 |
| Night Rain | Solo | After | 46.0 | 16.7 | 33.5 | 116.3 | 333 | 309820 |
| Night Rain | Split | Before | 28.5 | 33.3 | 50.0 | 50.3 | 643 | 507741 |
| Night Rain | Split | After | 31.7 | 33.3 | 49.7 | 50.2 | 659 | 525029 |

- [x] Split p95 improved 24.9% at Night and 0.6% in Night Rain. Neither crossed the 10% slowdown limit. The first Night solo p95 rose 47.8%, so both Night cases ran again unchanged. Solo returned to 33.6 ms with a similar final draw count. The p95 regression did not repeat. Night split p99 reached 449.6 ms on the repeat, so long frames remain a risk.
- [ ] Neither a constant 16.7 ms nor the 33.3 ms fallback was sustained across these conditions. Physical phones, gyro hardware, speakers, other browsers and authenticated play across separate networks remain unverified.
- Reproduce on Windows with `playwright-core` and `three@0.128.0` on `NODE_PATH`, `APEX_BROWSER` pointing at Edge, `APEX_GPU=1`, `APEX_MAP=2`, `APEX_NOSNAP=1`, and `APEX_WEATHER=night` or `nightRain`. Run `node tools/browser-qa.js --bench --cockpit`. For the gameplay checks serve the root with `python -m http.server 8000 --bind 127.0.0.1` and use `node tools/conditions-qa.js`. Set `REVIEW` to a directory outside the working tree for screenshots.

### Release candidate with Cockpit A and collision audio

- [x] Cockpit A is the default at the unqualified game URL. In a moving 911 GT3 RS at Sepang, the first-person camera hid all five marked interior obstructions and restored all five after the camera pass. All three desktop mirrors and the night fixtures were active. Cockpit B remains available at `/?cockpit=B`. The starting chase camera and existing user camera preferences remain intact.
- [x] The release cache is `apex-v31`. The HTML and service worker request both `sound.js?v=31` and `vehicles.js?v=31`. A fresh localhost first load cached 39 resources. The game registers the service worker on localhost and HTTPS. The numerical loopback URL runs without registration.
- [x] `node tools/impact-qa.js` drove the local solo car from the menu, then exercised controlled physics contacts. A shallow rail hit measured 2.19 m/s into the wall and 25.98 m/s along it. Repeated solver contact renewed one scrape. A 13 m/s local car hit, a 37 m/s simulated remote hit and a 9 m/s shared split contact each scheduled one impact. Stale remote and muted contacts scheduled none.
- [x] New collision sounds use synthesized, damped body resonances, filtered noise, secondary strikes and stereo direction. The contact normal determines strength, with continuous gain and light, medium and heavy responses. Sliding speed, steering and gear affect the scrape. Speed and gear vary pitch. No external audio assets. The sound path reads existing contact data without changing impulses, camera shake, controller feedback or the network format.
- [x] Offline Web Audio rendered each response with seeded noise. Measured RMS over the first 100 ms, before the master limiter, on the louder channel is shown below. The other channel was quieter in all six directional checks. In a separate scrape test the sustained section measured 0.0263 RMS and the released tail measured zero.

| Normal closing speed | Wall on right | Car on left |
| --- | ---: | ---: |
| 2 m/s | 0.03709 | 0.03594 |
| 13 m/s | 0.10873 | 0.11572 |
| 37 m/s | 0.25918 | 0.21329 |

- [x] `node tests/audio-playwright.js` passed with two local browser clients, a simulated room coordinator and real WebRTC. Both scheduled wall audio during their race. Countdown, audible engine and opponent channels, reconnect, tab suspension, gesture recovery, rematch, persistent mute and saved-room rejoin passed. These were software audio measurements. Physical speakers and authenticated play on separate networks remain unverified.
- [x] `node tools/file-qa.js` passed again on the release candidate, including Marina Bay solo, direct-file launch, settings migration, Classic driving and restart.
- [x] `node --test --test-concurrency=1 tests/*.test.js` passed all 35 tests in 224.3 s with zero skipped. The final Night Rain pair saw the same flash at 35.008 s while holding steering and throttle. WebRTC reconnect and the weather-preserving rematch passed.

#### Cockpit A release measurements

Same device, browser, Medium, Monaco, 1366 × 768, shadows and live mirrors as above. The bench records whole rendered frames with both drivers in split. It runs the physics loop directly and does not measure audio latency.

| Weather | View | Run | FPS | p50 ms | p95 ms | p99 ms | Draws | Triangles |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Night | Solo | Release | 41.7 | 16.7 | 50.0 | 266.3 | 210 | 228483 |
| Night | Split | Release | 23.8 | 33.3 | 66.5 | 449.4 | 702 | 563243 |
| Night Rain | Solo | Release | 47.3 | 16.7 | 33.4 | 116.3 | 215 | 224429 |
| Night Rain | Split | Release | 31.7 | 33.3 | 50.0 | 66.3 | 659 | 523497 |
| Night | Solo | Repeat | 50.0 | 16.7 | 33.3 | 116.0 | 210 | 236467 |
| Night | Split | Repeat | 32.8 | 33.2 | 49.9 | 50.2 | 680 | 539363 |

- [x] Relative to 9acf2dd, Night split p95 changed from 66.6 to 66.5 ms and Night Rain split remained at 50.0 ms. Neither exceeded the 10% slowdown threshold. The first Night solo p95 was 50.0 ms against a 33.9 ms baseline, prompting the repeat at identical settings. Solo p95 returned to 33.3 ms. The long Night frames varied between runs and remain a performance limitation.

## Around the World · 8,000 m edition · execution checklist

The latest steering supersedes the earlier pursuit and survival design. Prior measurements describe other builds. A check below requires evidence on this edition. Reference photography is for study only. Generate the assets and audio locally.

### Contracts and state

- [x] Preserve local Solo and 32-car AI modes, classic scripts, direct launch, CommonJS numerical tests, Three.js r128, SI, XZ, Y up, radians and fixed 120 Hz simulation independent of rendering and network cadence.
- [x] Keep circuit physics and automatic gears, IDs, packet layout of nine Float32 fields, existing circuit split and online modes. Advance WorldRoad revision, compatibility and service-worker cache. Match script versions and cache assertions.
- [x] Remove World patrol vehicles, infractions, pursuit logic, roadblocks, hostile maneuvers, sirens, capture UI, elimination, retirement and loss screens from runtime, saves and fixtures. Keep unrelated engine telemetry.
- [x] No incident deletes progress. Preserve independent local saves, safe restore, incompatible data handling, storage denial, restart, pause, backgrounding, quitting and post-finish exploration.
- [x] Ignore static props physically. Player takes no dents, fire, smoke, damage, vehicle recoil or collision slowdown. Keep tactile collision and camera feedback.
- [x] Apply 3D mass and closing-speed impulses, rotation, launches, progressive local crumpling, debris, sparks, hood smoke and fire to traffic and AI targets only. Check deck separation, mesh isolation, secondary impacts and recovery.
- [x] Recover water, abyss and out-of-bounds falls safely for all vehicles. Check clear placement, heading, elevation, fade, no repeated trap, no finish credit and no run interruption.

### Roads, movement and navigation

- [x] Independently survey 120,000 m main route excluding grid and runway. Check Palm Beach 0 m and Crown Peak 8,000 m. Enumerate all legal forward choices across 15+ interconnected alternate roads. Report actual length range, including cross-links. Verify 120.0 km starting readout and consistent remaining distance on every approach.
- [x] Distinct coastal loops, village streets, canyon floor and mesa ridge, forest drives, mountain and glacial passes. Sharp bends, linked S-curves, drifts, hairpins and decreasing-radius corners off highways. No perpendicular highway exits. Validate ramp tangents, widths, bank, grades and safe smooth Y merges. Preserve urban T streets.
- [x] Straight red Vermilion Gate span at 11.4–14.3 km with suspension cables, towers, structural supports and ocean.
- [x] Guardrails exclusively on drops, bridges and viaducts. Check sparks, smooth deflection, airborne clearance and no player damage. Leave plains, sand, grass, dirt, gravel and snow open with material grip, rumble and plumes.
- [x] GPS minimap, destination and upcoming junction arrows, rerouting, signed alternatives on each approach, readable overhead and roadside signs, correct progress on loops, finish crossing and return to beach.
- [x] Grade-aware uphill acceleration and speed by power and mass, downhill gravity and braking, dramatic valleys and final climb. Verify all profiles on extreme grades.
- [x] Real ballistic crest jumps, vertical velocity, pitch and roll momentum, hang time, suspension landing, impact audio, dust and sparks. Preserve longest jump through save and finish.
- [x] Dense brisk traffic in Palm Beach, city, divided highways, Blossom Town and valleys. Two-way, divided and one-way lane discipline, sparse high-pass traffic, wheel rotation, brake lights, hazards and turn cues.
- [x] Working urban T intersections, synchronized red, amber and green, stop lines, crosswalks, stopping and restarting civilians, no player restrictions.
- [x] Rivals brake on approach, check oncoming vehicles, adjacent lanes and shoulders and pass slower traffic decisively. Exercise full field, overtakes, damaged targets, branching, hazards and summit progress.

### Districts, sky and effects

- [x] Clear warm sunrise on Palm Beach in every weather seed, dunes, shore foam, boardwalk, piers, swaying palms, boats and light breeze. No beach rain.
- [x] Sunny Harbour City, lit towers, lamps, trams, ships and city signage. Sunny bridge, Seven Isles and Cape Breakers with exposed coastal cliffs and brisk crosswinds.
- [x] Sunset over Skeleton Shore dunes and Cathedral Mesa red rock. Strata, arches, canyon routes, dune detail, moving grains and wind-driven dust devils.
- [x] Sunny Green Cut, Cathedral Grove and Blossom Town with waterfalls, timber crossing, dense redwoods, dappled shadows, green leaves, cherry petals, lanterns and markets. Ember Pass and Copper Valley landmarks, storm and traffic transitions.
- [x] Reflective Mirror Lake, Bell Pass, Hanging Road and Staircase. Clear starfield and animated aurora over high passes, Blue Glacier ice, Avalanche Gallery snow sheds, localized storms and physical avalanche slabs, rolling boulders, powder and rumble.
- [x] Slow continuous route lighting. Mountain cloud layers hugging ridges, approximately 30 seconds of translucent cloud crossing at driving pace, clear guardrail visibility, emergence above illuminated valleys, island peaks and golden summit sunrise over cloud ocean.
- [x] Spatially coherent gentle, sheltered, gusty and exposed winds. Speed-dependent fair steering forces, layered wind audio, moving foliage, petals, sand, ice crystals, snow and angled rain. Verify mute, pause, attenuation and cleanup.
- [x] Integrate circuit rain geometry, storm clouds, lightning, reflective wet roads and createLens droplets outside clear districts. No frozen artifacts.
- [x] Sculpted continuous high-detail terrain and landmarks, glowing summit arch, observatory or monument, lookout. Shared THREE.LOD and InstancedMesh, tier scaling, stitched tiles, bounded streaming and disposal on unload.
- [x] Speed and camera-based directional blur above 120 km/h, stronger descent and jump cues, before mirrors, lens and HUD. Disable at low speed, stop, pause, menu and reduced motion.

### Player flow and acceptance evidence

- [x] Garage preview communicates 0 m Palm Beach to 8,000 m Crown Peak, 120 km network and sky sequence. Clear launch onto sunrise grid.
- [x] Nonblocking summit celebration with altitude, routes visited, top speed and longest jump. Optional overlook sweep and immediate Keep Exploring with parking and descent on alternate roads.
- [x] Extend numerical, geometry and browser checks. Run node --test tests/*.test.js, node tools/file-qa.js, node tools/cache-qa.js and node tools/world-geometry-qa.js after final edits. Cover deterministic ticks, saves, damage, rails, recovery, grade, flight, climate, junctions, lights, traffic and AI.
- [x] Survey every road, junction, support and LOD for openings, seams, floating anchors, moving-object envelopes, road clipping and overhead clearance. Require zero findings. Check negative fixtures.
- [x] Serve via python -m http.server 8000, use isolated Playwright CLI and run every tools/world-qa.js mode. Capture console, page and WebGL warnings. Verify navigation, all connections, full ascent and descent, settings, camera changes, mirrors, rear view, controller, keyboard, touch and gyro.
- [x] Inspect screenshots of Garage, all 19 districts, junctions and signs, bridge alignment, traffic lights, animated foliage, sand, aurora, rain, snow, cloud entry and exit, summit, blur, target deformation and flames. Verify readability and clipping from 640×360 through ultrawide, plus two QA cameras at split dimensions.
- [x] Exercise map swaps, actual split circuits, local-coordinator multiplayer join, countdown, reconnect, results and rematch. No database writes or release.
- [x] Measure Graphics.stats whole-frame intervals, p50, p95, p99, max, calls, triangles, GPU and browser, effective quality, scale, misses, memory, cells, pools and audio lifetime. Separate cold transitions from warm and moving workloads, include mirrors, shadows and split. Tune Auto and Low through Ultra for 16.7 ms and 33.3 ms fallback. Document repeat runs and limitations in QA.md. Keep generated output in TEMP.

### World v55 verification record

The tests used the local Windows checkout, a disposable browser profile and an HTTP server on port 8000. Node v26.13.0 loaded the CommonJS test entry points. The Playwright runs used Microsoft Edge 159.0.4402.78 with ANGLE on Intel UHD Graphics (0x00008A56, Direct3D11 vs_5_0 ps_5_0). The browser harness serves Three.js r128 locally and isolates third-party services. Measurements below belong to this machine.

#### Route and simulation

- The World route revision is 3. The service worker uses `apex-v55` and the simulation compatibility tag is `apex24`. Car IDs, circuit IDs and the nine Float32 fields are unchanged. No new redistributable assets are required.
- The survey starts at 0 m and ends at 8,000 m. The main line, 16 alternatives and three intermediate links give 524,288 directed forward combinations. Summing the actual 3D segments gives 119,999.999995 to 120,000.000005 m after excluding 400 m at each end. Reversing, exploring and repeated loops can add distance to the odometer. The Palm Beach screen showed **120.0 km** and **0 m**. Vermilion Gate remains level at 42 m on a straight centreline between km 11.4 and 14.3.
- The non-street joins passed the tangent dot product threshold of 0.99. The two perpendicular ends of Dock Street are on the urban street section. Ferry Pier is one-way. No covered road moved vertically onto another deck during the recovery tests.
- The steepest sampled grade was 31.74% on the network. The 40 m/s downhill braking check measured 17.25, 19.93 and 24.90 m at the three tested grip settings. The dedicated handling test matched the original circuit physics over 1,520 ticks for each car.
- An isolated 32-driver run of `tools/grid-sim.js` with living traffic, difficulty 3 and a 3,300 s ceiling finished 32/32. Every driver passed all 59 gates. Finish times ranged from 2,605.11 to 2,972.19 s. The run logged 75 automatic recoveries. The separate six-second passing test required the rival to signal, stay above 6 m/s, clear a moving van by over 10 m and finish without damage or recovery.
- A sedan approaching the Harbour City signal at 14 m/s settled at 5,376.73 m before the 5,380 m crossing. It stayed stopped through red, restarted at second 30 and crossed 5,400 m by second 33. A ten-minute parking test on the lake route held position while the clock advanced seven game minutes.
- The impact test covered both operand orders, a sedan, a bus, an AI racer and a separated deck. The browser captured both the collision and the launched, burning target. The player retained 64.52 m/s from 65 m/s with no dent, fire or damage. Ambient and target audio had three active voices, then zero on mute and after exit. Water, drop and bridge recoveries all retained the running state and local save. The recovery timer regression test advances burnt civilians and rivals through exactly one return to the road.
- The speed pass measured 0 at rest and below threshold, 0.0292 at 61 m/s and 0.0610 at 88 m/s, with 0 on pause and with reduced motion. These numbers are shader strengths.

#### Visual review

The capture set covers the garage, all 19 districts, all 16 alternate roads, Palm Beach grid, signs, intersections, signals, crosswalk, tram, straight bridge, foliage, dunes, canyon, storm cockpit, snow, avalanche, aurora, mist crossing, cloud sea, arch, observatory, overlook, impact and blur. The test captures and raw timing logs are in `%TEMP%\apex-qa\world`. Keep that evidence outside the repository.

Playwright CLI used a separate profile for keyboard acceleration, camera, rear view and settings. Synthetic TouchEvents switched throttle from 1 to 0 on release. Opposite simulated orientation samples produced steering of +0.96 and −1. Physical phones, gyros and gamepads were unavailable. Real World gameplay remains local Solo or AI. The two-camera World rendering test is separate from the playable split-screen circuit regression.

#### Route traversal, recovery and resource lifetime

- `node tools/world-geometry-qa.js` passed. It visited 630 cells, 862 terrain tiles, 39,850 pavement intervals, 73,394 seam vertices, 135,627 anchored instances, 1,274 moving poses and 92,814,593 triangles across LODs 0, 1 and 2. It found **0 holes, 0 floating anchors and 0 obstructions**. These counts cover the survey, not a single rendered frame. The intersection fixture detected a pole penetrating the road and excluded the raised version. The support fixture rejected a suspended tram. Scene disposal left no children.
- The camera survey checked 356 samples with zero findings. The browser drove 31 permitted alternate directions, including the one-way pier, and restored separate Solo and 32-car AI runs. Reload checks covered damaged targets, a live avalanche, results and exploration. Switching back to Classic restored its lap HUD.
- The fixed-step browser drive reached the summit in 1,894.99 s of simulation time with zero automatic resets. Its trip counter read 120,191.91 m, the top speed was 81.09 m/s and the longest jump was 226.50 m. All 19 districts registered. After Keep Exploring, the car drove back through the start in the opposite direction at 3,748.02 s. A separate test parked at the summit and checked the panorama.
- In a second Playwright CLI session, five consecutive loops visited the beach, city, bridge, grove, town, storm, glacier, summit and beach again. On returns 2 through 5 the renderer consistently reported 135 geometries, 15 textures, 5 live road cells, 32 terrain tiles and 21 fleet slots. The final three loops each peaked at 146 geometries, 15 textures, 12 cells, 32 tiles and 24 fleet slots. On exit, 45 geometries and 13 textures remained for the application and no Journey voices were active. The console reported 0 errors and 0 warnings.
- `node tools/file-qa.js` passed for local World driving and autosave, circuit starts, settings migration and restart. `node tools/cache-qa.js` passed both the v52 upgrade and fresh v55 installation, with 53 cached files each. Both offline checks opened the garage and started World.

#### Responsive layout and streaming

The garage and map picker passed the overflow checks at widths of 640, 844, 1024, 1366 and 2560 pixels. The in-car HUD and GPS passed bounds and overlap checks at 640 × 360, 844 × 390, 1024 × 560, 1280 × 720, 1920 × 1080 and 2560 × 1080. Both scissored views rendered together for 120 samples after five warmups. The single HUD in those captures belongs to the diagnostic driver.

| Two-view diagnostic | p50 ms | p95 ms | p99 ms | Max ms | Calls | Triangles |
|---|---|---|---|---|---|---|
| 1024 × 560 | 16.5 | 19.5 | 24.3 | 30.6 | 213 | 408,485 |
| 1280 × 720 | 16.6 | 22.9 | 32.2 | 42.8 | 213 | 408,485 |

Each moving run drove at least 750 m in cockpit view with mirrors. The cold column is the maximum of the first eight intervals after a direct relocation. The remaining samples include normal tile loads during travel. Draw counts, triangle counts and cells are peaks. Memory gives the final geometry and texture counts.

| Start | Frames | Cold ms | p50 ms | p95 ms | p99 ms | Max ms | Calls | Triangles | Cells | Memory |
|---|---|---|---|---|---|---|---|---|---|---|
| Grove km 53.5 | 585 | 399.5 | 16.7 | 16.9 | 17.2 | 50.0 | 217 | 523,208 | 12 | 148 / 15 |
| Staircase km 99.2 | 713 | 333.0 | 16.7 | 16.9 | 17.6 | 33.4 | 270 | 395,126 | 26 | 198 / 13 |
| Gallery km 110.48 | 877 | 216.5 | 16.7 | 16.9 | 17.1 | 17.3 | 163 | 326,402 | 11 | 171 / 13 |

#### Short cockpit comparisons

`perf` uses 100 intervals after 20 settling frames per site, with mirrors, shadows and a 60 Hz rendering target. Auto selected Low. Both `perf` and `moving` use the zero-based floor of sample count times quantile. With 100 intervals the reported p99 is the maximum. Calls and triangles include the settling frames. The short AI run had a 250.6 ms stall at the gallery.

| Mode and station | p50 ms | p95 ms | p99 / max ms | Peak calls | Peak triangles |
|---|---|---|---|---|---|
| Solo grid | 16.7 | 16.8 | 16.9 | 152 | 301,712 |
| Solo km 55 | 16.7 | 16.8 | 17.0 | 184 | 482,898 |
| Solo km 100.7 | 16.7 | 16.8 | 17.1 | 157 | 287,558 |
| Solo km 110.92 | 16.7 | 16.8 | 16.8 | 124 | 277,518 |
| AI grid | 16.7 | 16.9 | 83.2 | 220 | 378,090 |
| AI km 55 | 16.7 | 17.2 | 83.2 | 183 | 472,934 |
| AI km 100.7 | 16.7 | 16.8 | 33.2 | 157 | 287,558 |
| AI km 110.92 | 16.7 | 33.3 | 250.6 | 124 | 279,302 |

#### Whole-frame performance at 1280 × 720

The long profiles used cockpit view and mirrors, including shadow passes when active. Each Auto scene ran three times with 30 settling frames and 600 measured frames per run. Each fixed preset used one 600-frame run on the AI grid after 30 settling frames. The Auto grid and the preset grid include a full 32-car field. Other Auto rows use Solo with civilian traffic. The forest run moves through streaming boundaries. The fire scene starts with a burning SUV.

Frame times are milliseconds between drawn frames from Graphics.stats. Percentiles use nearest rank on the pooled warm samples. Miss counts are strict comparisons to 16.7 and 33.3 ms, including frame pacing jitter. Calls and triangles are median / peak totals across passes.

| Scene or preset | p50 | p95 | p99 | Max | Misses >16.7 / >33.3 | Calls | Triangles |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Auto · Grid | 16.6 | 17 | 33.3 | 50.1 | 699 / 18 | 131 / 228 | 264,539 / 412,999 |
| Auto · City | 16.6 | 16.9 | 17.1 | 17.7 | 734 / 0 | 156 / 247 | 402,584 / 503,097 |
| Auto · Forest | 16.7 | 16.9 | 17.5 | 316.4 | 708 / 7 | 132 / 216 | 316,732 / 523,200 |
| Auto · Viaduct | 16.6 | 17 | 17.1 | 17.4 | 720 / 0 | 98 / 181 | 156,228 / 302,828 |
| Auto · Storm | 16.7 | 17 | 17.2 | 67 | 723 / 1 | 76 / 143 | 114,818 / 216,138 |
| Auto · Avalanche | 16.6 | 17 | 17.2 | 17.5 | 769 / 0 | 70 / 120 | 149,650 / 288,080 |
| Auto · Fire | 16.7 | 17 | 17.1 | 17.5 | 725 / 0 | 133 / 230 | 254,774 / 366,918 |
| Auto · Aurora | 16.6 | 17 | 17.1 | 49.9 | 726 / 1 | 90 / 158 | 139,868 / 261,748 |
| Low | 16.7 | 17.5 | 33.5 | 116.5 | 279 / 13 | 131 / 228 | 265,099 / 413,003 |
| Medium | 16.7 | 17.8 | 33.4 | 99.8 | 274 / 16 | 165 / 290 | 463,583 / 666,879 |
| High | 16.8 | 34 | 50 | 149.7 | 372 / 102 | 206 / 335 | 606,239 / 1,145,567 |
| Epic | 33.1 | 66.7 | 133.2 | 682.5 | 461 / 243 | 315 / 381 | 1,093,656 / 1,501,910 |
| Ultra | 33 | 66.5 | 116.2 | 283.1 | 453 / 211 | 211 / 418 | 913,957 / 1,530,420 |

The next table separates the initial synchronous stream and render time from the first 30 intervals. Scene setup can reuse existing cells. Scale is the multiplier on the preset pixel ratio. Shadows use 0 for off and 1 for on. The six peak counts are geometries / textures / road cells / terrain tiles / fleet slots / Journey voices.

| Scene or preset | Setup ms | Settling max ms | Level | World detail | Scale | Target Hz | Shadows | Peak counts |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Auto · Grid | 9.9–13 | 83.2 | Low | Low | 1 | 60 | 1 | 234 / 33 / 5 / 36 / 0 / 2 |
| Auto · City | 5.7–362.9 | 382.9 | Low | Low | 1 | 60 | 1 | 162 / 15 / 10 / 30 / 20 / 2 |
| Auto · Forest | 25.3–299.5 | 316.4 | Low | Low | 1 | 60 | 1 | 151 / 15 / 12 / 39 / 5 / 2 |
| Auto · Viaduct | 4.1–386.6 | 382.8 | Low | Low | 1 | 60 | 0–1 | 128 / 12 / 20 / 30 / 3 / 2 |
| Auto · Storm | 4.5–407.5 | 415.9 | Low | Low | 1 | 60 | 0 | 126 / 16 / 11 / 32 / 7 / 2 |
| Auto · Avalanche | 3.6–272.2 | 266.4 | Low | Low | 1 | 60 | 0–1 | 115 / 12 / 7 / 33 / 1 / 2 |
| Auto · Fire | 4.6–250.5 | 283 | Low | Low | 1 | 60 | 1 | 140 / 12 / 7 / 32 / 11 / 3 |
| Auto · Aurora | 4–265.8 | 266.4 | Low | Low | 1 | 60 | 0–1 | 115 / 13 / 6 / 31 / 2 / 2 |
| Low | 13.1 | 66.6 | Low | Low | 1 | 60 | 1 | 234 / 33 / 5 / 36 / 0 / 2 |
| Medium | 57.6 | 99.9 | Medium | Medium | 1 | 60 | 1 | 391 / 43 / 5 / 40 / 1 / 2 |
| High | 44.2 | 265.2 | High | High | 1 | 60 | 1 | 545 / 53 / 5 / 46 / 1 / 2 |
| Epic | 1654.1 | 1664.8 | Epic | Epic | 1 | 60 | 1 | 733 / 61 / 6 / 60 / 3 / 2 |
| Ultra | 334.9 | 399.8 | Ultra | Medium–Ultra | 0.8–1 | 60 | 1 | 728 / 61 / 6 / 79 / 3 / 2 |

Each Auto repeat below gives p50 / p95 / p99 in ms.

| Scene | Run 1 | Run 2 | Run 3 |
| --- | --- | --- | --- |
| Grid | 16.6 / 17 / 17.3 | 16.6 / 17 / 33.4 | 16.6 / 17 / 33.3 |
| City | 16.6 / 16.9 / 17 | 16.6 / 16.9 / 17.1 | 16.6 / 16.9 / 17.1 |
| Forest | 16.7 / 17 / 33.4 | 16.7 / 16.9 / 17.1 | 16.6 / 16.9 / 17.1 |
| Viaduct | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 17.1 | 16.6 / 17.1 / 17.2 |
| Storm | 16.6 / 16.9 / 17.1 | 16.7 / 16.9 / 17.3 | 16.7 / 17.1 / 17.2 |
| Avalanche | 16.7 / 17 / 17.1 | 16.6 / 17.1 / 17.2 | 16.6 / 17.1 / 17.2 |
| Fire | 16.7 / 16.9 / 17.1 | 16.6 / 17 / 17.1 | 16.7 / 17 / 17.1 |
| Aurora | 16.7 / 16.9 / 17.1 | 16.7 / 16.9 / 17.1 | 16.6 / 17.1 / 17.2 |

#### Performance interpretation and coverage

Across all 14,400 measured Auto frames, p50 was **16.6 ms**, p95 **17.0 ms** and p99 **17.2 ms**. Of these, 5,804 intervals exceeded 16.7 ms and 27 exceeded 33.3 ms. Auto selected Low on this Intel UHD device. The first forest pass included a 316.4 ms interval as the tile count went from 33 to 34. The two forest repeats peaked at 17.7 and 17.3 ms. The storm peaked at 67.0 ms. The 32-car grid had 18 intervals over 33.3 ms. The 60 Hz goal was close in typical driving, with visible stalls still possible. Manual High, Epic and Ultra exceeded 33.3 ms at p95 on this machine. Ultra reduced its detail and pixel scale under load. Use Auto here.

The render path shares instanced prototypes, batches vehicle trim, limits dense shadow casters, reuses nearby vehicles and defers distant tile work. Direct jumps to far locations still construct nearby cells immediately. The measured frames include HUD work, mirror draws and visible weather. The time values describe presented draw intervals in a headless hardware-backed browser, without GPU timer queries. They do not establish performance on a discrete GPU or phone.

All 14 `node tools/world-qa.js` modes exited successfully. The first group covered `visual`, `controls`, `motion`, `signals`, `incidents`, `drive`, `events`, `survey` and `flow`. The isolated performance group covered `layout`, `moving`, `perf`, `tiers` and `stress`. No page error, console error, Three.js warning, WebGL warning or blocked RaceHealth state was reported. The local gallery `world-review.html` links 62 screenshots in the evidence directory. Raw `stress.json` and `tiers.json` include setup and settling frames.

The existing road order places Skeleton Shore and Cathedral Mesa before Cathedral Grove and Blossom Town. The local sky follows the district, so the desert has sunset light and the grove returns to daylight. The timed journey uses the independent simulation clock. Summit sunrise follows the night climb and cloud crossing. Route lengths refer to forward choices between junctions. Backtracking and free exploration remain unrestricted.

#### Full regression suite

- `node --test --test-concurrency=1 tests/*.test.js` passed **106/106** with no skips in 227.88 s, including all 16 World tests. Two prior concurrent runs of `node --test tests/*.test.js` timed out in multiplayer, first at leader removal and then while waiting for the W11 roster update. The serial run passed both checks with the original timeouts.
- The local-coordinator Edge test used two browser processes and real PeerJS WebRTC. The five-second loopback delivered 600 of 600 packets, with no drops or rejections and p95 latency of 1.70 ms. The two-client test covered roster and paint changes, synchronized launch, local and remote models, driving, collision feedback, missed coordinator updates, reconnection, lap results, rematch and removal. Single-player and actual circuit split tests passed. Live cross-network and authenticated production play were outside this local run.
- No database, production deployment or external asset changes were made.
- The final default command `node --test tests/*.test.js` also passed **106/106** in 215.99 s with 0 failures, 0 skipped tests and the multiplayer checks enabled. The earlier timing failures remain a reason to use serial runs when diagnosing intermittent browser failures.

## 2027-01-01 — One leaderboard position per driver per circuit

- [x] Run `node tools/leaderboard-qa.js` with `@electric-sql/pglite` on NODE_PATH. The isolated fixture uses the new migration with stubbed auth and profiles. Eight prior Classic times produced one position. Another 1,000 slower attempts left the best unchanged and all 1,008 distinct times remained. Faster and equal laps, a rejected zero time, profile rename, Spa, tie ordering, anonymous top 50 and signed-in rank 52 passed.
- [x] Driver and PWA tests passed. A 1,000-time offline import synchronized in two batches of 500. Identical millisecond times on the same circuit for one driver remain idempotent. Previously discarded laps cannot be restored.
- [x] Edge HTTP cache check passed with 53 files in apex-v59 and offline garage launch. Direct file QA passed at 1366×768, including restart, circuit swaps and Around the World.
- [ ] Hosted rollout remains separate. The leaderboard RPC changes when migration `20270101082205_leaderboard_personal_bests.sql` is applied. No hosted database changes during QA.
- [x] Serial regression suite with APEX_GPU=1 passed 116/116 in 1,352.3 seconds with zero skips, including local coordinator multiplayer E2E and split-screen.
