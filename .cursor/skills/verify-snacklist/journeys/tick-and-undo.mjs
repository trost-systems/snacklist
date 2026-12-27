// Feature tick-and-undo, entry point: a tap on a list row, then a tap on it under „Zuletzt
// verwendet“ (sub-features tu-tick, tu-tick-undo, tu-tick-a11y, tu-used-section, tu-put-back). Proves
// the row is a checkbox, strikes and leaves, is stored as bought, that the snackbar „Abgehakt: <name>“
// takes it back with „Rückgängig“ (job 471), that the
// snackbar goes by itself, and that the item comes back from „Zuletzt verwendet“. With
// recently-used-open (full since 2026-11-22) „Zuletzt verwendet“ starts open: it proves that, folds
// the section with a tap and opens it again before the put-back.
//
//   node journeys/tick-and-undo.mjs <evidence dir> [--lang de|en] [--item Butter]
import process from 'node:process';
import { apiAs, capture, flagOn, instance, itemRow, logger, member, openApp, reveal, signIn } from '../helpers/lib.mjs';

const [dir, ...rest] = process.argv.slice(2);
const opt = (name, def) => (rest.includes(`--${name}`) ? rest[rest.indexOf(`--${name}`) + 1] : def);
const lang = opt('lang', 'de');
const name = opt('item', 'Butter');
if (!dir) throw new Error('usage: tick-and-undo.mjs <evidence dir> [--lang de|en] [--item name]');

const log = logger(dir);
const inst = instance();
const user = member(inst);
const api = await apiAs(inst, user);
const statusOf = async (item) => (await api.from('items').select('status').eq('household_id', user.householdId).eq('name', item)).data?.map((r) => r.status);
const status = () => statusOf(name);
const { browser, page, L, errors } = await openApp(inst, { lang, videoDir: dir });
let failed = null;
try {
  await signIn(page, L, user);
  log(`signed in as ${user.handle} (${lang}); "${name}" in the database: ${JSON.stringify(await status())}`);
  const row = itemRow(page, name).first();
  await reveal(page, row);
  if (await row.isChecked()) throw new Error(`"${name}" starts checked`);
  await capture(page, dir, '01-before');

  const tickAway = async (item) => {
    const r = itemRow(page, item).first();
    await reveal(page, r);
    await r.click();
    await itemRow(page, item).waitFor({ state: 'detached', timeout: 10_000 });
  };
  const waitStatus = async (item, want) => {
    for (let i = 0; i < 20 && (await statusOf(item))?.[0] !== want; i++) await page.waitForTimeout(250);
    return (await statusOf(item))?.[0] === want;
  };

  await row.click();
  await page.waitForTimeout(60);
  await page.screenshot({ path: `${dir}/02-striking.png`, animations: 'allow' });
  log(`tapped "${name}": mid-tick screenshot 02-striking.png`);
  await itemRow(page, name).waitFor({ state: 'detached', timeout: 10_000 });
  // A snackbar with an action keeps its text in a group's aria-label (e2e/tests/helpers.ts actionSnackBar).
  const snack = page.getByRole('group', { name: L('itemTickedUndo', { name }), exact: true });
  await snack.waitFor({ timeout: 5_000 });
  if (!(await waitStatus(name, 'bought'))) throw new Error('the tick did not reach the server');
  await capture(page, dir, '02c-undo-snackbar');
  await snack.getByRole('button', { name: L('undo'), exact: true }).click();
  await itemRow(page, name).first().waitFor({ timeout: 10_000 });
  const undone = await waitStatus(name, 'active');
  log(`„${L('itemTickedUndo', { name })}“ with „${L('undo')}“ came; „${L('undo')}“ put it back; database: ${JSON.stringify(await status())}`);
  if (!undone) throw new Error(`„${L('undo')}“ did not put "${name}" back on the server`);
  await tickAway(name);
  await snack.waitFor({ timeout: 5_000 });
  await snack.waitFor({ state: 'detached', timeout: 15_000 });
  log(`ticked "${name}" again; its snackbar went away by itself`);
  const bought = await waitStatus(name, 'bought');
  log(`row gone; database: ${JSON.stringify(await status())}`);
  if (!bought) throw new Error('the tick did not reach the server');
  await capture(page, dir, '03-after-tick');

  const section = page.getByRole('button', { name: L('recentlyUsed') });
  await reveal(page, section);
  const used = page.getByRole('button', { name: new RegExp(`^${name}( .*)? ${L('readd')}$`) });
  if (flagOn('recently-used-open')) {
    if (!(await used.count())) throw new Error(`„${L('recentlyUsed')}“ did not start open`);
    await section.click();
    await used.waitFor({ state: 'detached', timeout: 5_000 });
    log(`„${L('recentlyUsed')}“ started open (recently-used-open); a tap on it folds it`);
    await capture(page, dir, '03b-used-folded');
  }
  await section.click();
  await reveal(page, used);
  await capture(page, dir, '04-recently-used');
  await used.click();
  await itemRow(page, name).first().waitFor({ timeout: 10_000 });
  const active = await waitStatus(name, 'active');
  log(`put back from „${L('recentlyUsed')}“; database: ${JSON.stringify(await status())}`);
  if (!active) throw new Error('putting it back did not reach the server');
  await capture(page, dir, '05-put-back');

  if (errors.length) throw new Error(`page errors: ${errors.join('; ')}`);
} catch (error) {
  failed = error;
  await capture(page, dir, '99-failure').catch(() => {});
} finally {
  await page.context().close();
  await browser.close();
}
if (failed) {
  log(`FAIL: ${failed.message}`);
  process.exit(1);
}
log(`PASS tick-and-undo (evidence: ${dir})`);
