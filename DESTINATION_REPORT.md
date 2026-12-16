# TripMe · Destination, regional exploration and navigation report
15 December 2026 · Windows local release · checkpoint/pre-holiday-refinement at 859f78e

## Start here
The existing project runs at http://127.0.0.1:4173/. Start TripMe.cmd restarts it. Refresh and select Update TripMe if an old service worker is still active. Use the same browser profile and port to see saved trips. No paid accounts or remote repositories were created. Browser tests use isolated profiles. Opening a legacy transit trip can enrich its saved local record with destination listings. Progress stays in that browser profile.

Choose Bus, Train or Flight to start in the local itinerary. A private vehicle can use either Road trip or Destination holiday. Under Discover, choose a stay and terminal, or add precise coordinates in Itinerary. Select a day, choose local travel and press Measure local routes to request supported geometry. Overview shows the intercity stage. Start My Trip opens the next pending leg. Use Explore → Regional explorer for districts and circuits.

## Holiday planning update

- A failed private road request used to discard the city plan. Retry routing or enter minutes per direction and one total vehicle allowance for the trip. The fallback preserves the selected mode for Maps and offers local planning. The overview is schematic. Roadside stops, distance and automatic energy charges are unavailable in this mode.
- One-way holidays now accept 1–366 destination days in Review and in the itinerary settings. The count starts on arrival. The last local day is planned through 21:00 IST. A booked return sets the end instead. Live journey days count from departure, including overnight journeys.
- Terminal settings now accept a different departure point. The scheduler checks the time needed to return to the stay, collect bags and reach that terminal before adding each activity. Hotel times guide check-in labels and checkout timing. An impossible connection still requires a date or time change.
- Discover → Stay accepts a nightly quote per room and occupancy. The room count rounds up for the whole party. Sort by combined room and local travel estimate to compare locations. A new test used three travellers, two guests per room and ₹950 per room for two nights, totalling ₹3,800. Unknown rates use the group allowance.
- The regional form accepts party size, vehicle and extra expenses. A motorcycle uses an editable trip context with a fixed 40 km/L planning assumption in the regional form and car routing. The planner checks calendar days, return duration, budget and simple opening windows. The query parser understands requests such as “Three hours this evening by motorcycle in Bagalkot within ₹1,000”. Family defaults to four people. Check the editable assumptions before saving.
- Cancelling a local measurement or changing days prevents an older response from overwriting edits. Regional searches cancel earlier requests. A duplicate Durga temple entry had a village suffix but almost identical coordinates. Names before a comma now match within 50 metres. This heuristic can still merge nearby branches or miss variants.
- Live mode lists completed, skipped and pending stops. After skipping a local attraction, choose Replace skipped sights & recalculate to exclude it and regenerate the local plan. Completed sights receive priority. This rebuilds a scheduled plan and cannot reconstruct actual travel. Changes to slot names and order can affect progress matching. Road skips still require explicit route edits for accurate cost and time updates.

## What failed and what changed
The old passenger planner exited immediately after constructing a two-point timetable. That bypassed the corridor search and also bypassed every destination query. The dotted line was an intentional endpoint diagram, not evidence of a decoded road route or a CORS failure. The new research step runs after geocoding and before intercity routing. It reads geographically relevant listings, queries Wikipedia and optionally Overpass, widens sparse searches and merges duplicates. It shows limited coverage when providers are unavailable. The city view uses local stops and fits each day. The intercity overview still marks unsupported fixed services as schematic. It does not measure the line or charge passenger fuel, tolls or parking.

Previously every fare was multiplied by party size and number of directions. The form now separates group versus individual and one-way versus return pricing. Older records default to the previous per-person, one-way interpretation. The budget includes shopping and local travel. Passenger trips arriving home before 05:00 do not add an entire final meal day. The Goa audit still passes.

A day planner uses actual scheduled arrival in IST, visit priorities, distance, interests, children, meal windows, luggage, rest and a departure margin. It assigns nearby venues and accepts destination, duration, priority, travel mode and location edits. Costs use group assumptions. The hotel comparison reruns local transport against an entered quote or the nightly group allowance for each location. Day markers combine repeated visits to one location. Directions, calendar and expenses use the plan. The local assistant recognises several common requests and can open city, stay, food and regional results. Free-form reasoning still requires a configured provider.

## Pune example
The test used two adults leaving Bagalkot at 05:00 on 8 January 2027, a six-hour bus journey each way, ₹2,000 for the whole group round trip, a 21:00 departure on 10 January, ₹20,000 available and a 60-minute terminal buffer. The bus times are test inputs. No ticket was booked. Swargate ST Stand was selected for the measured screenshot. Home arrival was 03:00 on 11 January. With Taxi selected and day two measured, the sample yielded the following ledger.

| Item | Group amount |
| --- | ---: |
| Bus, both directions | ₹2,000 |
| Local transport estimate | ₹2,064 |
| Three meal days at ₹400 per person | ₹2,400 |
| Two nights at ₹1,800 per group | ₹3,600 |
| 10% reserve rounded up | ₹1,007 |
| **Total** | **₹11,071** |

The initial Auto scenario used the city centre before terminal selection and totalled ₹9,908. Unentered tickets, paid activities, shopping and other costs are excluded. The day-two route showed Mahatma Phule Museum, Pataleshwar Caves and Vishrambaug Wada. These are algorithmic suggestions. Complex opening hours, seasonal closures and availability must be confirmed.

## Coverage and attribution
- The [Government of India directory](https://igod.gov.in/sg/KA/E042/organizations) supplied the district reference. The state file has 80 geolocated entries across 31 Karnataka districts. The Bagalkote filter returned 29 saved listings including temples, museums, towns, restaurants and stays. Attribution and retrieval dates travel with each listing. District membership is curated and approximate. Search near a district uses a radius around a representative place, not a legal boundary polygon.
- The travel guide import contains 269 listings from multiple articles, including 124 from [Pune and its districts](https://en.wikivoyage.org/wiki/Pune). The test returned 122 local matches after distance filtering and deduplication without live places. Live results vary. The Pune source included 38 stay and 15 food listings before filtering. A name and coordinate check matched 27 short descriptions. [Maharashtra Tourism](https://maharashtratourism.gov.in/districts/pune/) provided local dish names. There is no city-specific itinerary in the engine.
- Guide listings and descriptions are adapted from Wikivoyage and Wikipedia contributors under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) where applicable. Source URLs in directory.json and regions.json identify the relevant articles and their contributor histories. Wikimedia Commons image credits, licences, source pages and resized files are recorded in public/photos.json. Twenty-one new images were included, 29 total. Places without a suitable image remain unillustrated.
- Road and map data are from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). OSRM public demo and Open-Meteo evaluation endpoints are for light local evaluation. No offline tile harvesting is enabled.
- Refresh tools are in tests/directory.mjs, regions.mjs, context.mjs, guidePhotos.mjs and dishes.mjs. Run on a reviewed local checkout, validate updated metadata and rebuild. Imports are batched, with skips for unavailable sources. Some Wikimedia requests initially returned 429. Retried with slower pacing and retained only successful results. No unattended refresh job has been scheduled.

## Tests and evidence
Production build, TypeScript and Prettier checks passed. npm test passed 29 tests. Chrome journeys used desktop, tablet and mobile viewports. The holiday workflow is tests/holiday.mjs. Set TRIPME_LOCAL_DEMO=1 to include the external driving checks. tests/checkRoads.ts requires the local preview on port 4173. The additional browser suite tests/refinement.mjs forced private route loss, saved a three-day one-way itinerary, changed a room quote, sorted hotels, replanned a skipped sight and verified two completed steps after reload. tests/browser.mjs passed the existing road, responsive and offline checks. Run the regional route check with tsx tests/checkCircuit.mjs against the demo preview.

The screenshots archive includes measured3.png for the actual Pune taxi geometry, day3.png for routing loss, live3.png for phone progress, bagalkot3.png for district coverage, regional4.png for the parsed query, outage4.png and oneway4.png for private estimates, quote4.png for room costs and checked3.png for a measured getaway.

| Scenario | Evidence |
| --- | --- |
| A · Pune bus | Fare scope, origin and Swargate terminal, stay and food lists, licensed photos, three days, taxi and return checks. The ₹2,000 group fare appears once. |
| B · Selected stops | Bagalkot → Belgaum Fort → Jamboti → Goa generated three ordered pairs. Removing a stop regenerated legs and recalculated times and energy. |
| C · Bagalkote | Tested district selection and the initial results page. Indexed Badami, Aihole and Pattadakal listings plus other district entries. |
| D · Karnataka | Filtered the state by heritage and suggested a circuit. Live OSRM measured Bagalkot → Pattadakal → Hampi → Bagalkot at 340.36 km across two calendar days, ₹5,357 under solo assumptions. |
| E · Afternoon | From Bagalkot at 14:00, three hours and ₹1,000, a browser test selected Huchchimalli Temple, checked both roads and saved the trip. 85.5 km, 146 minutes including a 60-minute visit, ₹629 fuel plus reserve, back at 16:26. Separate Durga temple check returned 146 minutes and ₹632. No entry, parking or toll fees are included. |
| F · Failure | Forced HTTP 503 for road, nearby and service requests. The saved directory, editable itinerary, food and stays remained usable. Restored OSRM and rendered real day-two driving geometry. |
| G · Journey | Verified the official Maps URL parameters, opened an intercepted browser popup, returned, confirmed arrival, started and completed a visit, and reloaded twice with progress intact. No external navigation was initiated during the test. |

## Providers and limitations
[Google Maps URLs](https://developers.google.com/maps/documentation/urls/get-started) require no API key. Preview includes the previous stop. Navigate omits origin and requests navigation. Google may show a preview depending on device, location and mode. A PWA receives no Google arrival callback. Proximity uses an opt-in foreground watch and manual confirmation. Physical app handoff, actual GPS proximity and background tracking were not tested. Skipping advances progress. Use itinerary edits to change the route and budget.

OSRM driving was tested. ORS_KEY enables optional driving fallback, walking and bicycle profiles, which were not live-tested. Other modes use disclosed estimates and Maps links. Intercity motorcycle and scooter estimates use car roads. No scheduled transit feed, motorcycle-specific internal road provider, live ticket inventory, hotel availability, verified room capacity, review feed or event feed is connected. Local fares use planning assumptions. No ratings or review sentiment are generated. Check Maps and source listings before travel. Hotel and restaurant hours and prices may be stale. Luggage handling and check-in are planning suggestions.

Regional selection supports up to six stops and orders by nearest neighbour. Day limits are maximums. It does not guarantee a globally optimal circuit, fill every available day or plan a complete holiday within every city on a circuit. Saved regional coverage is strongest in Karnataka. Other geographic queries depend on geocoding and provider coverage. Full road measurements require a provider. The estimate fallback accepts one duration for both directions. Complex requests may need manual filters. The local OpenAI status check returned unconfigured and unverified. No exposed chat key was stored in the app. Use a replacement key through the masked Connect & test field in Connections for an optional billable test. Hosted AI, Supabase authentication and cloud sync remain unverified. See API_SETUP.md for optional keys, quotas and release prerequisites.
