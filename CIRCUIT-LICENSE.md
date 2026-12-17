# Circuit data

## Nürburgring 24h and Suzuka

[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
The two separate, machine-readable derived databases [Nürburgring 24h](assets/nurburgring24h.js)
and [Suzuka](assets/suzuka.js) are offered under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
The SVG previews and in-game maps are produced from these data. The MIT notice below applies to the earlier circuits.

The 17 December 2026 extract was obtained via api.openstreetmap.org. Each row of five integers gives delta east, delta south and delta height in centimetres, full asphalt width in centimetres and road crossfall in parts per thousand. Accumulate the first three columns starting at zero. The first row is the control line. The last segment closes back to that line. These are adapted driving surfaces, not geodetic survey products.

* **Germany.** [GP](https://www.openstreetmap.org/relation/38567) and [Nordschleife](https://www.openstreetmap.org/relation/38566) with way 31010602, the faster chicane 820679450, and connectors [26543901](https://www.openstreetmap.org/way/26543901) and [27852583](https://www.openstreetmap.org/way/27852583). Trim the GP last corner and T13 between connector junctions. The timing line is at [node 370477491](https://www.openstreetmap.org/node/370477491) next to the TÜV tower, confirmed against the [ADAC event drawing on p. 45](https://www.24h-rennen.de/wp-content/uploads/2026/04/WEB_Umbruch_24h-Rennen-Fanguide_2026_A6_RZ_interaktiv_Einzelseiten.pdf#page=45). For the official variant see [ADAC supplementary regulations, p. 5](https://www.adac-sport.com/54_ADAC_RAVENOL_24h_Nuerburgring_15407/docs/3_ADAC_RAVENOL_24h_Nrburgring_Ausschreibung_low.pdf#page=5).
* **German elevation.** © GeoBasis-DE / LVermGeoRP (2025), [DGM1 GeoTIFF](https://geobasis-rlp.de/data/dgm1/current/tif/), [Data Licence Germany – Attribution 2.0](https://www.govdata.de/dl-de/by-2-0). Adapted from 1 m grid files dgm1_32_E_N_1_rp_2025 in ETRS89 / UTM zone 32N. Sampled centre and lateral terrain heights, removed underpass dips by joining approach grades, filtered heights and crossfall, and made the grid level across its width. Crossfall estimates are limited to 10.5% outside the Karussell. GP and connector widths missing from the extract were estimated at 12 m, 15 m on the main straight and 9–10 m at the two junctions.
* **Japan.** [Suzuka relation 284570](https://www.openstreetmap.org/relation/284570), following connected raceways from 183391665 and excluding pit lane 120917578. The [west straight bridge](https://www.openstreetmap.org/way/175231434) crosses over way 183391655. Registration uses the [FIA control line and sector distances](https://www.fia.com/system/files/decision-document/2026_japanese_grand_prix_-_competition_notes_-_circuit_map_pit_lane_drawing_emergency_exits_map_battery_containment_area_and_red_zone.pdf#page=2). Compared to the [official course and elevation guide](https://www.suzukacircuit.jp/course_s/pdf/suzuka_courseguide.pdf) and Tomislav Bacinger’s MIT-licensed jp-1962 line.
* **Japanese elevation.** Created by editing [GSI Tiles, Fundamental Geospatial Data Digital Elevation Model](https://maps.gsi.go.jp/development/ichiran.html#dem), Geospatial Information Authority of Japan, [PDL 1.0 and GSI terms](https://www.gsi.go.jp/ENGLISH/page_e30286.html). DEM5A text tiles at zoom 15, x/y 28810/12996, 28811/12996, 28812/12996 and 28812/12997. Smoothed longitudinal profile, bridge decks reconstructed from the approaches. The ground grid does not resolve two surfaces at the same coordinate.

Project to local azimuthal equidistant metres, use distance-weighted cubic Hermite segments with unit tangents, sample at roughly 4 m, and smooth sharp vertices only where needed for inner rail clearance. Blend neighbouring width tags. No length normalization. Photos and official maps were used for study only.

## Existing circuits

Plan coordinates adapted from [Tomislav Bacinger's F1 circuits](https://github.com/bacinger/f1-circuits/tree/fda4a2f74728fa033c81ba8d3b628966a4a095d2), be-1925, gb-1948, my-1999, mc-1929. Converted to a local metric plane, resampled, reoriented and scaled. Elevation and road sections are Apex approximations informed by venue references including [Spa altitude markers](https://www.spa-francorchamps.be/assets/e70cff50-ae5d-4aaa-896b-54c8a953a357/all-plan-acces.pdf). No photographs embedded.

Copyright (c) 2019-2025 Tomislav Bacinger

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
