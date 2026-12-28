// Feature quick-add, entry point: the add bar, a typed prefix and a tap on a catalogue suggestion
// (sub-features qa-sheet, qa-rows, qa-tap-row, qa-added, qa-close). Proves the item lands on the
// list and is stored once with the signed-in member as its author. Market always uses
// compact details. Categories remain server-side even when no rollout flags are supplied.
//
//   node journeys/quick-add.mjs <evidence dir> [--lang de|en] [--prefix Joghu]
import process from 'node:process';
import { accessibleName, addField, addSheet, apiAs, capture, instance, itemRow, logger, member, openApp, reveal, signIn, typeInto } from '../helpers/lib.mjs';

const [dir, ...rest] = process.argv.slice(2);
const opt = (name, def) => (rest.includes(`--${name}`) ? rest[rest.indexOf(`--${name}`) + 1] : def);
const lang = opt('lang', 'de');
const prefix = opt('prefix', lang === 'de' ? 'Joghu' : 'Ched');
if (!dir) throw new Error('usage: quick-add.mjs <evidence dir> [--lang de|en] [--prefix text]');

const log = logger(dir);
const inst = instance();
const user = member(inst);
const api = await apiAs(inst, user);
const { browser, page, L, errors } = await openApp(inst, { lang, videoDir: dir });
let failed = null;
try {
  await signIn(page, L, user);
  log(`signed in as ${user.handle} (${lang}) on ${inst.webUrl}`);
  await capture(page, dir, '01-list-before');

  // The web input can hold text before Flutter has attached its editor.
  // Only retry input while the app still paints an empty field. Never retry
  // a missing catalogue result or the tap that writes the item.
  const clear = page.getByRole('button', { name: L('clearInput'), exact: true });
  await typeInto(addField(page, L), prefix);
  if (!(await clear.waitFor({ timeout: 2_000 }).then(() => true, () => false))) {
    await capture(page, dir, '01-empty-editor');
    log('Flutter did not expose Clear input, refocusing the editor once');
    await addField(page, L).press('Tab');
    await typeInto(addField(page, L), prefix);
    await clear.waitFor({ timeout: 5_000 });
  }
  const catalogRow = addSheet(page, L).getByRole('button', { name: new RegExp(`, ${L('suggestionCatalog')}(,|$)`) }).first();
  await catalogRow.waitFor({ timeout: 10_000 });
  const rows = (await addSheet(page, L).ariaSnapshot()).split('\n').filter((l) => l.includes(`, `)).map(accessibleName);
  const label = accessibleName(await catalogRow.ariaSnapshot());
  const name = label.split(', ')[0].replace(/^\S+× |^\d\S* /, '');
  log(`typed "${prefix}": first catalogue row "${label}" (rows: ${rows.join(' | ')})`);
  await capture(page, dir, '02-suggestions');

  await catalogRow.click();
  await addSheet(page, L).getByRole('button', { name: L('quantityPlus'), exact: true }).waitFor({ timeout: 10_000 });
  if (await addSheet(page, L).getByText(new RegExp(`^✓ ${L('addedItem', { name: '' }).trim()}`)).count()) {
    throw new Error('The compact sheet shows an added note');
  }
  if (await addSheet(page, L).getByRole('button', { name: new RegExp(`^${L('chipCategoryShort')}:`) }).count()) {
    throw new Error('Category picker visible in compact details');
  }
  await capture(page, dir, '03-added-chips');
  await addField(page, L).press('Enter');
  await addSheet(page, L).waitFor({ state: 'detached', timeout: 10_000 });
  await reveal(page, itemRow(page, name).first());
  await capture(page, dir, '04-list-after');

  const { data, error } = await api.from('items').select('name, status, added_by, categories(name)')
    .eq('household_id', user.householdId).eq('name', name).eq('status', 'active');
  if (error) throw error;
  log(`database: ${JSON.stringify(data)}`);
  if (data.length !== 1) throw new Error(`expected one active "${name}" in the household, found ${data.length}`);
  if (data[0].added_by !== user.id) throw new Error(`added_by is ${data[0].added_by}, not ${user.handle}`);
  const category = data[0].categories?.name;
  if (!category) throw new Error('The saved item has no category');
  if (await page.getByRole('heading', { name: category, exact: true }).count()) {
    throw new Error(`The list shows a category heading for ${category}`);
  }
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
log(`PASS quick-add (evidence: ${dir})`);
