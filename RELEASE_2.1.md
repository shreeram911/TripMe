# TripMe 2.1 · Local release and verification
15 December 2026

Open http://127.0.0.1:4173/ or launch Start TripMe.cmd on Windows. Refresh and select Update TripMe if an older app shell is still open. Git checkpoint checkpoint/pre-tripme-2.1 preserves a696d93. The project remains local. No remote project, paid subscription or booking was created.

## From discovery to a decision
The 2.0 redesign includes an interactive Three.js road journey, guided planner, route comparisons, map workspace, linked itinerary, cost ledger, travel assistant, journal and offline tools. This revision improves the following flows.

- Pause keeps the miniature vehicle at its current position. Hidden tabs suspend rendering. My trips shows each saved route outline and current estimate.
- Stop selection keeps the Leaflet map mounted. Comparison overlays show both directions. Candidate sampling uses kilometres along the route, prioritises required stops and limits Wikipedia requests to nine sampled points with three concurrent requests. Search is partial. Additional routes require a working server provider.
- The same per-leg rounding and preferred-speed rule now drive itinerary minutes and detour warnings. Visit time counts towards the stop limit. Breaks are separate. The chart shows the selected cost category's share.
- Find savings and “reduce” work without a model. With no amount, the target is the lower of the group budget and 90% of the estimate. Compare current dates with an earlier return. The optimiser checks each date against the itinerary, preserving the longest affordable stay at the current daily rates when possible. It excludes early departures and detected opening-hour conflicts. “Reduce trip by ₹2,000” changes spending targets. “Reduce budget by 2000” edits the ceiling. Check each proposal before applying. Recheck bookings, opening hours and forecasts after changing dates.

## Calculation checks
Bagalkot to Goa, 16–31 December, four adults, two 45-minute stops and direct return, reproduced 510.7101 km, 8h 34m driving, 90 minutes visiting and 60 minutes of breaks. The ₹61,606 total includes ₹3,405 fuel, ₹25,600 meals, ₹27,000 rooms and ₹5,601 reserve. The 15-night stay explains most of the elapsed time. ROUTE_ENGINE.md documents the reconstruction and inputs.

A separate browser fixture used Bagalkot to Bengaluru with a 15 December departure, 31 December return, four adults and ₹19,991 group budget. The direct route measures 468.733 km out and 468.4035 km back. The default ₹68,473 estimate became ₹66,467 after the ₹2,000 savings command changed the room allowance from ₹1,800 to ₹1,686. Rounding to whole rupees per night produces ₹2,006 savings. Keeping dates with reduced allowances still costs ₹48,585. Returning on 18 December at 07:00 with the ₹1,686 allowance gives ₹19,477 and estimated home arrival at 15:59 IST. These are example estimates, excluding unentered costs. Only the isolated test profile applied changes.

## Verification
- Production build and formatting checks passed. All 20 automated tests passed, including route, dates, budget, permissions in local PostgreSQL emulation and provider failure cases. The production dependency audit reported zero known vulnerabilities at test time.
- Chrome workflow passed across 360, 390, 430, 768, 1024 and 1440 pixel widths. Checks included the 3D controls, wizard, retained map, both journey directions, visit edits, cost chart, savings preview, cancellation, confirmation, offline reload, expenses, journal, packing, saved trips and calendar download.
- One local Chrome run measured first contentful paint at 708 ms for 1440 px and 400 ms for 390 px with reduced motion. Canvas mounted by 1,333 ms and 583 ms respectively. These measurements do not predict performance on physical phones.
- Local evaluation endpoints returned HTTP 200 for provider status, Wikipedia nearby results, article, geocoding, search, OSRM roads and Open-Meteo weather. The bundled road data includes two additional public city-to-city OSRM routes with timestamps. See API_SETUP.md for configuration, provider terms and attribution.

## Remaining dependencies
Hosted AI, Brave, YouTube API, commercial routing, Overpass services and hosted authentication were not verified. The assistant supports local commands and a configurable model adapter. Hotels, food and videos use external searches where provider data is absent. Rates, tickets, hours, access and vehicle suitability require checking. Road modes use a car profile. Public transit uses traveller inputs. Some destinations use illustrations or icons. No booking, live traffic, continuous location tracking or background cloud sync is included. Supabase had no available free project slot and Vercel project creation was unavailable. No deployment was made. Physical PWA installation, multi-device sync, assistive technology testing and production load testing remain open. See TESTING.md and API_SETUP.md in the source archive.
