// Guard against severe regressions on the hosted Chromium runner. These
// limits are safety stops for a 200-item list, not device performance goals.
type Pass = { frames: number; meanMs: number; p95Ms: number; maxMs: number };
type Sample = { build: string; loadMs: number[]; firstScroll: Pass; secondScroll: Pass };

export function requireListBudget(sample: Sample): void {
  const valid = (value: number): boolean => Number.isFinite(value) && value > 0;
  const loads = [...sample.loadMs].sort((a, b) => a - b);
  const median = loads[1];
  if (loads.length !== 3 || !loads.every(valid) || median === undefined || median > 6000) {
    throw new Error(sample.build + ' requires three signed-in loads with a median of at most 6000 ms');
  }
  for (const [name, pass] of [['first', sample.firstScroll], ['second', sample.secondScroll]] as const) {
    if (!Number.isSafeInteger(pass.frames) || pass.frames < 30 ||
        ![pass.meanMs, pass.p95Ms, pass.maxMs].every(valid) ||
        pass.meanMs > 60 || pass.p95Ms > 120 || pass.maxMs > 1500) {
      throw new Error(sample.build + ' ' + name + ' scroll exceeded the frame budget or lacks samples');
    }
  }
}
