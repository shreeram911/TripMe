# TripMe 2.0 calculation audit

One pure function, plan in src/engine.ts, produces timeline events, IST timestamps, driving minutes, elapsed time, fuel and the budget ledger. The workspace, route comparison, calendar, upgrade tests and budget optimiser call it through plan or totals. Existing saved plans keep their input assumptions. Results are recomputed on display.

## Reproducing the reported figures

The screenshot description did not identify every input. This reconstruction matches all three reported totals. Select Bagalkot to Goa (Panaji), 16 December 2026, 07:00 IST, return 31 December at 07:00, four adults, car at 60 km/h, 15 km/L, ₹100/L, full 40 L tank, 120 minute break interval, nine driving hours a day and night avoidance. Set ₹70,000 available for the group, ₹400 meals per person per calendar day, ₹1,800 per night for the whole group, 10% reserve, zero other allowances. Select History and include Belgaum Fort then Jamboti for 45 minutes each. Return directly. The available budget is a ceiling, not an expense.

| Calculation | Result |
| --- | ---: |
| Outbound road via both stops | 255.4977 km |
| Direct road home | 255.2124 km |
| Round trip | 510.7101 km |
| Additional road vs direct | 0.3357 km |
| Leg driving times, rounded up separately | 143 + 26 + 89 + 256 = 514 min |
| Visits | 90 min |
| Driving breaks | 60 min |
| Destination arrival | 16 Dec 13:08 |
| Home arrival | 31 Dec 11:56 |
| Elapsed including stay | 15 days 4 h 56 min |
| Fuel, 34.04734 L × ₹100 rounded up | ₹3,405 |
| Meals, 16 days × 4 × ₹400 | ₹25,600 |
| Shared rooms, 15 nights × ₹1,800 | ₹27,000 |
| Subtotal | ₹56,005 |
| Reserve with whole-rupee rounding | ₹5,601 |
| Estimated group total | ₹61,606 |
| Each across four people | ₹15,401.50 |

The old comparison added breaks and visits to driving but excluded the multi-day stay. Its headline and itinerary were answering different questions. The updated labels separate these durations. A stop can shorten a scheduled rest interval, and a fixed return can absorb outbound changes. The old room formula counted calendar rollovers, even when driving through midnight. The revised ledger counts destination stay nights and explicit overnight rests. No fees, tolls or room availability have been verified for this example. A zero allowance is not evidence of free entry.

## Routing and eligibility

Inputs use latitude,longitude for typed coordinates, and longitude,latitude internally. Saved geometry is keyed by exact coordinate tuples. OSRM or ORS is required for other combinations. A local projection measures distance from road segments only for candidate filtering. The engine compares actual road legs through the waypoint against direct road legs. The reverse leg uses a separate road request. Screening applies interests, exclusions, limits, basic opening hours and estimates. The search is sampled, with bounded routing requests. Real access, suitability, closures and traffic still require checking.

Location and vehicle defaults are editable. Driving uses the slower of provider time or preferred average speed. A visit of at least 20 minutes resets the continuous-drive timer. Safety breaks and charge events are assumptions, not confirmed service locations. Public modes rely on the traveller's own fare and durations and display an endpoint diagram without road kilometres. The map day overlay approximates distance fractions on the provider polyline. It is for planning, not turn-by-turn guidance.

Cheapest, fastest, scenic, balanced and exploration strategies are compared within the measured options. Matching stop sequences are grouped. Multi-stop checking is greedy, not exhaustive. The budget range varies fuel, food and rooms by ±10%. The spending optimiser proposes reductions to room and meal allowances and can remove detours. It never changes a booking. Confirm targets against actual prices.

Saved routing database via [OSRM](https://project-osrm.org/) using © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Data stored in public/roads.json includes provider timestamps. See tests/enrich.mjs for supplementary pairs and tests/upgrade.test.ts for reproducible assertions.
