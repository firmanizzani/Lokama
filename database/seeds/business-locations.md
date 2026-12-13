# Public business locations

`business-locations.json` holds the reviewed map locations for the competition dataset. Each street is paired with a point on its named OpenStreetMap road in the business's city. These are example business locations, not verified premises of operating stores.

Road names and geometries were retrieved once from [OpenStreetMap](https://www.openstreetmap.org/copyright) through Overpass on 2026-12-13. `osm_way_id` identifies the source road. The app reads saved locations from Supabase and does not geocode on page load.

Run `go run ./backend/cmd/seed-business-locations -use-runtime-url` to inspect coverage. Add `-apply` to atomically synchronize the public street names and coordinates. The command checks every slug and city, preserves private addresses and profile visibility, and avoids version changes when locations already match. Refresh the fixture when adding or moving a business.
