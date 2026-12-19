import assert from 'node:assert/strict';
import test from 'node:test';
import { requireListBudget } from './tests/list-performance.ts';

const pass = { frames: 180, meanMs: 21, p95Ms: 35, maxMs: 160 };
const sample = { build: 'wasm', loadMs: [6200, 1000, 900], firstScroll: pass, secondScroll: pass };

test('signed-in loads use the median of three real samples', () => {
  requireListBudget(sample);
  for (const loadMs of [[1000], [1000, 6500, 6001], [800, 900, NaN], [0, 800, 850]]) {
    assert.throws(() => requireListBudget({ ...sample, loadMs }), /signed-in/);
  }
});

test('both scroll passes need measurements and must stay within all three frame budgets', () => {
  for (const key of ['firstScroll', 'secondScroll']) {
    for (const bad of [{ frames: 29 }, { p95Ms: 121 }, { meanMs: 61 }, { maxMs: 1501 }, { p95Ms: NaN }]) {
      assert.throws(() => requireListBudget({ ...sample, [key]: { ...pass, ...bad } }), /scroll/);
    }
  }
});
