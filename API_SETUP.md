# TripMe 2.0 provider checklist

## Local evaluation
Start TripMe.cmd selects TRIPME_LOCAL_DEMO=1 unless already set. This Vite-only switch enables a public demonstration OSRM endpoint, a five-minute per-process route cache and the Open-Meteo non-commercial evaluation endpoint. Use only for light, non-commercial testing. Set TRIPME_LOCAL_DEMO=0 for your own endpoints or offline route coverage. Do not use community demo infrastructure to serve a commercial product. Review [OSRM usage](https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server), [Open-Meteo terms](https://open-meteo.com/en/terms), [tile usage](https://operations.osmfoundation.org/policies/tiles/) and [Wikimedia API guidance](https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Foundation_API_Usage_Guidelines) before release.

1. Use the footer Data providers link, or open /#connections. This screen shows configuration without keys. It does not certify uptime.
2. The server can query Wikipedia for candidate points, approximate named coordinates in India, article extracts and search without a private key. Check matches manually. Coordinate samples and name queries are sent to these services. Map tiles are external.
3. Supply authorised endpoints for roads, weather and Overpass before wider use. Query destination services through Nearby and the map layer switcher when Overpass is available.
4. Add hosted model or search credentials only if needed. Use a provider spending cap and secure gateway first.
5. For a manual endpoint smoke test run node tests/live.mjs with your evaluation environment. It sends only fixed example points and names to configured services. The script prints HTTP status, not a release certification.
6. For cloud trips follow DATABASE.md. No schema changes are needed to upgrade the existing trip JSON. Test authentication and data policy enforcement on a dedicated staging project.

## Environment
Copy .env.example to .env.local. Keep it outside Git. Restart the development server after changes. Use the hosting environment settings for preview and production. Only the two VITE variables may be embedded in browser code. Leave keys blank until service use is approved.

| Purpose | Setup | Fallback |
| --- | --- | --- |
| [Supabase](https://supabase.com/dashboard) | Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY from project settings. Enable email and optionally Google OAuth. Allow the exact site origin for confirmation, OAuth and password recovery. Rebuild. | Local guest |
| [OSRM](https://project-osrm.org/) | OSRM_URL is a trusted HTTPS base with a driving profile, without trailing slash. Use a self-hosted or contracted endpoint. | Saved routes, then ORS for unsupported routes |
| [openrouteservice](https://openrouteservice.org/) | ORS_KEY needs geocoding and driving directions. Location lookup currently restricts searches to India. | City dictionary and lat,lon |
| [Overpass](https://wiki.openstreetmap.org/wiki/Overpass_API) | OVERPASS_URL is the full permitted interpreter endpoint. Approve corridor volume first. | Built-in place catalogue |
| [Open-Meteo](https://open-meteo.com/) | WEATHER_URL is an authorised forecast endpoint ending /v1/forecast. WEATHER_KEY is optional for plans requiring it. Check commercial permission. | Forecast unavailable |
| [Brave](https://brave.com/search/api/) | BRAVE_KEY with web search access | External map searches |
| [Google Cloud](https://console.cloud.google.com/) | YOUTUBE_KEY restricted to YouTube Data API search | External YouTube link |
| [OpenAI](https://platform.openai.com/) | AI_PROVIDER=openai, OPENAI_API_KEY and optional AI_MODEL for chat completions with JSON support | Local commands |
| [Gemini](https://aistudio.google.com/) | AI_PROVIDER=gemini, GEMINI_KEY and compatible AI_MODEL for structured generation | Local commands |

Request caps are per process. Set DAILY_REQUESTS and enforce hard limits in provider consoles. Budgeted plans should start at zero paid usage. No service-role key is needed. Do not configure paid keys for public traffic before adding authentication and durable quotas. No hotel, ticket, payment or push integrations are active. The sample assumes no private API credentials.

## Destination and navigation addendum
See DESTINATION_REPORT.md for directory attribution and the public-transport workflow. OSRM_URL is used only for driving profiles. ORS_KEY is required for the optional foot-walking and cycling-regular profiles. The application uses the car profile for Taxi, Car and Rental. Other modes retain estimates when no matching road profile exists. Google Maps direction URLs and local progress require no Google API key. TripMe has no transit timetable or live review credentials configured.

## Local OpenAI session
In the 127.0.0.1 preview, open #connections or the trip assistant. Enter a fresh OpenAI project key in the masked field and use Connect & test. This submits the displayed question through the local server to OpenAI and can incur API charges. The server activates gpt-4.1-mini for this session only after a successful reply. Disconnect or stop the preview to remove the in-memory override. It is shared by users of that local process. Only run this on a trusted private device. The separate structured edit tool can send trip context. Keep keys out of chat, logs, Git and VITE_ variables. Revoke disclosed keys in the OpenAI dashboard.
