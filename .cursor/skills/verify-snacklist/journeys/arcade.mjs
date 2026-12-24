// Run against arcade-four. Only a game gesture and the in-game Undo write
// to the list. A second signed-in shopper watches the same row over Realtime.
import assert from 'node:assert/strict';
import process from 'node:process';
import { apiAs, capture, instance, itemRow, logger, member, nextFrames, openApp, signIn } from '../helpers/lib.mjs';

const [dir] = process.argv.slice(2);
if (!dir) throw new Error('usage: arcade.mjs <evidence dir>');
const log = logger(dir);
const inst = instance();
const player = member(inst, 'mia');
const partner = member(inst, 'noah');
const db = await apiAs(inst, partner);
const rows = async () => {
  const { data, error } = await db.from('items').select('id,name,status').eq('household_id', player.householdId).order('id');
  if (error) throw error;
  return data;
};
const before = await rows();
const target = before.find((row) => row.name === 'Bananas' && row.status === 'active');
assert.ok(target, 'Start with arcade-four and Bananas on the list');
const phone = await openApp(inst, { lang: 'en', dark: true });
const tablet = await openApp(inst, { lang: 'en', dark: true, viewport: { width: 1024, height: 768 } });
try {
  const { page, L } = phone;
  const button = (key) => page.getByRole('button', { name: L(key), exact: true });
  const partnerRow = itemRow(tablet.page, target.name);
  await Promise.all([signIn(page, L, player), signIn(tablet.page, tablet.L, partner)]);
  await partnerRow.waitFor();
  await itemRow(page, target.name).waitFor();
  await capture(page, dir, '01-list');
  await button('arcade').click();
  await button('arcadeSlice').waitFor();
  // Browsers need not honor the OS rotation request. Simulate the resulting
  // viewport and check the geometry independently of the platform channel.
  await page.setViewportSize({ width: 844, height: 390 });
  await nextFrames(page);
  for (const game of ['arcadeSling', 'arcadeLoop', 'arcadeMagnets', 'arcadeHook', 'arcadeSlice', 'arcadePour']) {
    const tile = await button(game).boundingBox();
    assert.ok(tile && tile.y >= 0 && tile.y + tile.height <= 391, game);
  }
  await capture(page, dir, '02-chooser');
  await button('arcadeSlice').click();
  const pick = page.getByRole('button', { name: /^Select to play: Bananas\b/ });
  await pick.click();
  await page.getByRole('group').getByText(L('arcadeSliceGuide'), { exact: true }).waitFor();
  await nextFrames(page);
  await capture(page, dir, '03-selected');
  const field = await page.locator('[flt-semantics-identifier="arcade-field"]').boundingBox();
  const choice = await pick.boundingBox();
  assert.ok(field && field.width > 450 && choice && field.x + field.width <= choice.x);
  const y = field.y + field.height * 120 / 270;
  await page.mouse.move(field.x + field.width * .2, y);
  await page.mouse.down();
  await page.mouse.move(field.x + field.width * .8, y, { steps: 12 });
  await page.mouse.up();
  await partnerRow.waitFor({ state: 'detached', timeout: 10_000 });
  await pick.waitFor({ state: 'detached' });
  assert.deepEqual(await rows(), before.map((row) => row.id === target.id ? { ...row, status: 'bought' } : row));
  log('Only Bananas went to bought. The second shopper saw it leave the main list.');
  await capture(tablet.page, dir, '04-partner-after');
  await capture(page, dir, '05-undo');
  await button('undo').click();
  await partnerRow.waitFor({ timeout: 10_000 });
  await pick.waitFor();
  await button('arcadeList').click();
  await page.setViewportSize({ width: 390, height: 844 });
  await itemRow(page, target.name).waitFor();
  assert.deepEqual(await rows(), before);
  await capture(page, dir, '06-restored');
  assert.deepEqual([...phone.errors, ...tablet.errors], []);
  log('PASS: Undo after acknowledgement restored the same row on both clients and the server.');
} finally {
  await Promise.all([phone.browser.close(), tablet.browser.close()]);
}
