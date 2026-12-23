// The Supabase project the join page asks. These are the production defaults, as in
// app/lib/core/environment.dart; scripts/join-config.sh overwrites this file in a web build made
// for another project (the e2e and verify builds against a local stack, a Vercel build).
export const supabaseUrl = 'https://jdwqrallbpdbshrdhenk.supabase.co';
export const publishableKey = 'sb_publishable_YMFUFoZ-smly3zDIYTIFRw_vRt6UBk5';
// Market look on this page only when the web build turned the five Market flags on.
export const marketPreview = false;
