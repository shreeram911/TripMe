# TripMe • 16 December 2026

## Workspace

Git checkpoint 97ee35e on checkpoint/before-unified predates the replacement. Directions previously initialized a sample route without a matching trip. Generation and editing used separate components and edits could allocate a new ID. Both #<id> and #directions/<id> now resolve one saved record. Bare #directions opens blank. Valid route edits to saved trips update them in place. Use Trip tools → Edit as new trip to branch. Active trips use Stops & nearby for additions.

The main view uses the Image 2 map and sheet. Details opens shared plan totals, expandable budget, timing, itinerary and offline preparation. Expenses includes group assumptions and manually confirmed free charges. Unknown allowances do not increase the estimate. Positive prices are estimates. Recorded spending is tracked separately. Accommodation uses the entered group allowance per night. The app cannot verify room occupancy, rates or current availability. Editing stops can require several routing requests. The editor supports up to eight outbound locations. Return stops have separate itinerary controls.

## Evidence

Production build, Prettier and 35 unit tests passed. Vite reported dependency directive warnings. Browser evidence uses isolated Chrome on Windows, without modifying customer records.

| Test | Result |
|---|---|
| A | Generated Bagalkot → Ananthasayana Temple → Hampi, car. Valhalla returned 1,591 geometry points, 163.757 km, 282 planned driving minutes, 10.917 L. ₹1,092 fuel plus ₹800 meals plus ₹190 reserve gives ₹2,082. ₹9,918 of ₹12,000 remains. 07:00 + 282 + 45 + 40 minutes gives 13:07 IST. Two extra driving minutes already included. |
| B | Changed final stop to Bengaluru. Same ID, 4,733 points, 484.534 km, 727 planned driving minutes, 32.302 L, ₹7,295. Chitradurga Fort joined the recommendations. |
| C | Controlled fixture A B D Z → A B C D Z → A B C Z. 45 → 60 → 45 km, 60 → 80 → 60 minutes, ₹1,210 → ₹1,320 → ₹1,210. Removed stop absent from journey. |
| D | Closed tab and reopened saved ID in the same browser profile. Bengaluru persisted. |
| E | Chrome simulated GPS. Real Photon results, OpenFreeMap tiles, Valhalla 208 points and 17 maneuvers. Deviation triggered 18 new maneuvers. Device GPS, voice and outdoor accuracy unverified. |
| F | Fixture museum, real routing, ₹100 planned fee, recorded ₹55 actual expense, confirmed arrival, completed visit, next stop and persistence. Overpass returned no usable live results in the generated trip. Real moving-area coverage unverified. |
| G | Chrome offline reload restored progress. Separate controlled test saved three maneuver legs and displayed the first instruction offline at a simulated matching fix. Offline rerouting and basemap packs unavailable. |
| H | 1190×945 and 390×844 screenshots, expanded sheet and collapsed map. Mobile viewport overflow check passed. |
| I | Injected 503 responses for Photon, routing, AI research and nearby discovery. UI reported errors or saved matches. No substitute route. |

## Operational limits

Use npm run build and Start TripMe.cmd. Reopen cached app tabs or select Update TripMe. Run npm run e2e with the local preview running and Chrome installed. The combined suite makes public requests. Older dashboard-specific scripts are historical and were not all migrated. See NAVIGATION.md for environment variables. Restart preview after server configuration or API changes.

Use HTTPS and provision reliable Photon, Valhalla, map styles and Overpass for deployment. The local preview uses public evaluation endpoints. Sampling is bounded, so discovery can miss stops. Food, fuel and lodging suggestions depend on actual matches and scheduled events. Some cards lack licensed photos. Research and remote AI edits require configured credentials, rate limits and an available provider. No paid AI, production load testing, external deployment or authenticated cloud round trip was performed. Cloud sync remains explicit. Reconnection resumes online requests. Local site storage is quota limited and can be evicted. GPS is foreground only.

## Android feasibility

The Android proof of concept is in native/android/OrganicRoutePlugin.java and src/organic.ts. The browser can launch an Android route link from the live GPS fix to the current leg. A Capacitor host can register the plugin before starting its web view. The plugin targets app.organicmaps explicitly. Only the leg coordinates, destination name and profile cross the boundary. Authentication, saved trips, AI itinerary, expenses and progress stay in the TripMe web view. The user returns to TripMe to confirm arrival. No automatic completion callback or sharing of account credentials. A separate Android web view needs its own sign-in and trip download. Vehicle routing does not specify motorcycle restrictions.

The [Android manifest](https://github.com/organicmaps/organicmaps/blob/master/android/app/src/main/AndroidManifest.xml) registers the om scheme. The [route parser](https://github.com/organicmaps/organicmaps/blob/master/libs/map/mwm_url.cpp) expects ordered source, destination and profile parameters. The [native project](https://github.com/organicmaps/organicmaps) owns regional map storage, rendering, location, routing, search and voice. The link does not expose a JS routing graph or offline POI API. For embedded routing, evaluate a separately maintained native build of the routing and map libraries with version-matched regional data, JNI lifecycle, location permissions and a download/update manager. The practical first deployment is the companion app. Review the [project license](https://github.com/organicmaps/organicmaps/blob/master/LICENSE), component licenses, data distribution terms and [OSM attribution and ODbL](https://www.openstreetmap.org/copyright) before distributing code or regional data. No Organic Maps binaries, maps or third-party tiles are bundled.

No Android SDK, adb, Gradle, Java toolchain or test handset available here. URI ordering, coordinate validation and escaping passed unit tests. The Java bridge is source only. Pending device test: build a Capacitor host, install Organic Maps, download all regions and offline voice, disable connectivity, search nearby, launch the next leg, calculate a new route, deliberately deviate in a controlled test, verify rerouting and voice, return to TripMe and confirm progress after restart. No successful airplane-mode claim.
