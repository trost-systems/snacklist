const host = 'https://eu.i.posthog.com';

export function analyticsConfig(env) {
  const { POSTHOG_PROJECT_API_KEY: key, POSTHOG_HOST } = env;
  return POSTHOG_HOST === host && typeof key === 'string' && /^phc_[a-zA-Z0-9]+$/.test(key)
    ? { key, host } : null;
}
