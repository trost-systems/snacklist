-- Both subscriptions use premium_source = 'yearly' for installed builds.
-- As on entitlements, the bare product_id distinguishes monthly from yearly.
-- Existing owner and app-session RLS policies still apply.
grant select (product_id) on public.user_entitlements to authenticated;
