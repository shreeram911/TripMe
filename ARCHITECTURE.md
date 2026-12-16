# TripMe 2.0 architecture
React and strict TypeScript run in Vite. Hash navigation keeps links usable from a static shell. React state and browser persistence avoid a separate state service. The small route planner uses native forms and Zod. Leaflet loads on demand for raster maps and line geometry. React Three Fiber and Drei render a procedural Three.js landscape in a lazy chunk. WebGL capability detection, a static fallback, adaptive pixel ratio, offscreen suspension and reduced motion keep the form independent. CSS and locally bundled Manrope and DM Serif Display provide the visual system.

## Modules
- src/main.tsx hosts navigation, garage, saved destinations, input and trip creation.
- src/engine.ts validates, locates, searches corridors, schedules legs and balances expenses.
- src/data.ts holds approximate editorial points. public/roads.json contains dated provider snapshots.
- src/Guide.tsx renders the five stages, homepage discovery example, source settings and saved attractions.
- src/decisions.ts groups alternatives, slices days and proposes cheaper plans. src/Panels.tsx handles stop previews, budget and timeline views.
- src/Dashboard.tsx, Map.tsx, Extras.tsx and model.ts manage trip actions, photos and exports.
- src/World.tsx and public/world.webp provide the interactive and fallback scenery.
- api/travel.ts serves validated tool requests. vite.config.ts mounts the same handler locally.
- src/Account.tsx connects Supabase. supabase/migrations holds PostgreSQL DDL.
- server/cache.mjs writes an asset allowlist and content-versioned worker.
- tests includes PostgreSQL, engine, API, browser and separate snapshot tooling.

Each trip is a versioned aggregate. Manual cloud transfers avoid automatically uploading guest data. Photos are stored separately in IndexedDB. Local storage is capacity-limited. A durable job worker, scalable multi-instance limits and incremental conflict resolution are future work.
