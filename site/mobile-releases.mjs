// Device policy is derived solely from verified public releases. The
// previous store-only history cannot establish a supported floor.
export function mobileReleases(record, paused) {
  const versions = record.releases
    .filter(r => r.channel === 'public' && r.stores.app_store && r.stores.play && r.stores.web)
    .map(r => ({ build: r.build, version: r.version, date: r.date }));
  return { schema: 1, paused, versions };
}
