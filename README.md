# TripMe · Destination and navigation release

See DESTINATION_REPORT.md for the latest itinerary features, routing setup, data credits and verification. Open #regions for Quick getaway, Karnataka districts and multi-stop circuits.

Don't just travel. Discover along the way.

TripMe builds editable road journeys with real saved OSRM routes and optional network services. This is a development release. Read IMPLEMENTATION_REPORT.md before hosting.

## Run on Windows
Open Start TripMe.cmd in the project directory. It installs missing dependencies, builds missing assets and serves the local site at http://127.0.0.1:4173. Close the terminal to stop. The first install needs npm network access. Rebuild after source or public environment changes.

## Development
Use Node 24 or newer with npm. The local test machine used Node 26. Run these commands from the repository root.

    npm ci
    npm run dev
    npm run lint
    npm test
    npm run build
    npm run e2e

For a production-style local preview run npx vite preview --host 127.0.0.1 --port 4173. Vite serves the same API handler during development and preview. Use Vercel for deployed functions. Local development uses the hash router and does not install a worker.

## First trip
Select Bagalkot → Goa under the search bar, choose Plan My Trip, add a return date and check the vehicle assumptions. Move through the five steps and choose Generate My Trip. Select Discover or a numbered map marker. Preview and confirm the impact. Edit the visit in Itinerary, enter costs in Budget, then export a calendar or print in Export. Open the three-dot menu for Packing, Journal, Nearby, Live and Export. The device library lives in My trips. Clear data from Help on a shared computer.

## Guide
- ARCHITECTURE.md and DATABASE.md describe source layout and cloud setup.
- API_SETUP.md and PROVIDER_LIMITATIONS.md cover credentials, costs and coverage.
- AI_AGENT.md and ROUTE_ENGINE.md explain calculations and orchestration.
- SECURITY.md and PWA_GUIDE.md cover access, privacy and installation.
- TESTING.md and DEPLOYMENT.md describe release checks.
- CHANGELOG.md and IMPLEMENTATION_REPORT.md record scope and gaps.

