# Database
Use a dedicated empty Supabase project. The connected organisation has no free slots. Do not reuse another product's database.

1. Review supabase/migrations/20261215110150_tripme.sql. In the new project's SQL editor run the migration once in a transaction. It expects standard auth.users, auth.uid(), auth.jwt(), authenticated, anon and supabase_realtime objects.
2. Inspect Data API exposure for public.trips, public.members and public.feedback. Confirm RLS and grants. Check Supabase security advisors. Run two separate test accounts and verify viewer, editor, revocation and deletion before real data.
3. Set public build variables and auth redirects per API_SETUP.md. Use separate instances for preview and production.
4. Manage administrator status only through trusted backend app_metadata.role = admin. Refresh the token after changing permissions. Admin access here is limited to resolving feedback.
5. On Account, give a member's authenticated UUID viewer or editor access after uploading a trip. The member refreshes their list and downloads it. Uploads compare the downloaded version. Export local edits before replacing a stale copy.

The owner and member relationship is enforced by a composite key and column grants. Owners can delete cloud copies. Editors can update payloads but cannot transfer ownership. Auth user deletion cascades. Trip internals use JSONB with size limits and client schema checks. No per-event analytics tables, auth deletion UI or cloud photo storage exist. Database types are handwritten. Generate fresh database types after provisioning. Back up before schema changes and test restores in isolation.
