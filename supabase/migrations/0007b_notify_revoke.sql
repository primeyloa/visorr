-- S3 fix: close default grants left by 0007. Run in the Supabase SQL editor. Safe to re-run.
-- Supabase grants EXECUTE on new public functions to anon and authenticated by default;
-- "revoke ... from public" in 0007 does not remove those.

-- Only the triggers may call these (they run as the function owner). Nobody can forge a notification.
revoke all on function public.notify_add(uuid, uuid, text, uuid) from public, anon, authenticated;
revoke all on function public.notify_on_follow() from public, anon, authenticated;
revoke all on function public.notify_on_reaction() from public, anon, authenticated;
revoke all on function public.notify_on_comment() from public, anon, authenticated;

-- Signed-in only (they read auth.uid()).
revoke all on function public.notifications_unread_count() from public, anon;
revoke all on function public.notifications_list(int) from public, anon;
revoke all on function public.notifications_mark_read() from public, anon;
grant execute on function public.notifications_unread_count() to authenticated;
grant execute on function public.notifications_list(int) to authenticated;
grant execute on function public.notifications_mark_read() to authenticated;

-- wrapped_stats and match_candidates stay granted to anon + authenticated on purpose (public pages and share links).

-- Check as anon (publishable key): POST /rest/v1/rpc/notify_add must now answer 401/403 or 404, not 204.
