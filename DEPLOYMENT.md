# Release
Git is local by owner request. No repository push was performed. The included workflow is dormant until a future authorised push. Vercel returned 403 on project creation. The existing team needs a member authorised to create a dedicated TripMe project, or an explicitly assigned empty project.

1. Run npm ci, npm run lint, npm test, npm run build and npm run e2e on a clean checkout. Set aside a distinct Supabase project for staging if using cloud features.
2. Use the Vercel Vite preset, Node 24, root directory here, build npm run build, output dist. Include api/travel.ts as a Node function. No SPA rewrite is needed. Never upload .env.local.
3. Configure only approved providers for preview. With a permitted CLI use vercel link and vercel deploy against the TripMe project. Confirm the selected team before linking.
4. Check root, manifest, service worker, all icons, the API, auth redirects and security headers on the preview URL. Run the browser scenario with staging users. Confirm installation and offline reopening on physical devices.
5. Resolve SECURITY.md blockers and verify data rights. Only then deploy production with vercel deploy --prod. Use distinct production keys and redirect rules. Retain the previous deployment for rollback. Database rollback needs a separately tested backup.

No funds or paid subscriptions are required to run local device mode.
