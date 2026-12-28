// Fresh demo-familie. Keep Noah's list open while Mia claims and releases Nudeln.
import process from 'node:process';
import { capture, instance, itemName, itemRow, logger, member, openApp, reveal, signIn } from '../helpers/lib.mjs';

const [dir, ...args] = process.argv.slice(2);
if (!dir || args.length) throw new Error('usage: helpers/drive.sh lists-and-claims (demo-familie, German)');
const inst = instance();
if (inst.scenario !== 'demo-familie') throw new Error('launch.sh --scenario demo-familie --fresh');
const log = logger(dir);
const sessions = [];
async function shopper(handle) {
  const session = await openApp(inst, { videoDir: dir });
  sessions.push(session);
  await signIn(session.page, session.L, member(inst, handle));
  await reveal(session.page, itemRow(session.page, 'Nudeln'));
  return session;
}

try {
  const { page, L } = await shopper('mia');
  const { page: other } = await shopper('noah');
  const button = (name) => page.getByRole('button', { name, exact: true });
  const title = 'Familie Brandt';
  await capture(page, dir, '01-list');
  await button(title).click();
  await page.getByRole('heading', { name: L('listsTitle'), exact: true }).waitFor();
  await button(L('listNew')).waitFor();
  await button(L('joinWithCode')).waitFor();
  await page.getByRole('button', { name: /Familie Brandt 3 Personen · Standard für Spracheingaben/ }).waitFor();
  await capture(page, dir, '02-picker');
  await button(L('flatListInfo', { name: title })).click();
  await button(L('switcherInvite')).waitFor();
  await capture(page, dir, '03-manage');
  await button(L('close')).click();
  await button(title).waitFor();
  log('List menu shows the seeded members and voice default');

  const sheet = page.getByRole('group', { name: L('editSheet'), exact: true });
  const mine = sheet.getByRole('checkbox', { name: L('claimMine') });
  const partnerLabel = L('claimBy', { name: 'Mia Brandt' });
  for (const claimed of [true, false]) {
    const edit = itemName(page, L, 'Nudeln');
    await reveal(page, edit);
    await edit.click();
    if (await mine.isChecked() === claimed) throw new Error('Unexpected claim state. Reseed with launch.sh --fresh');
    await mine.click();
    await sheet.getByRole('button', { name: L('done'), exact: true }).click();
    await sheet.waitFor({ state: 'detached' });
    for (const [view, label] of [[page, L('claimYou')], [other, partnerLabel]]) {
      const row = itemRow(view, 'Nudeln');
      await row.and(view.getByRole('checkbox', { name: label })).waitFor({
        state: claimed ? 'visible' : 'detached', timeout: 15_000,
      });
      await row.waitFor();
    }
    await capture(other, dir, claimed ? '04-noah-claimed' : '05-noah-released');
    log(claimed ? 'Noah sees Mia’s claim' : 'Noah sees it withdrawn without reloading');
  }
  for (const { errors } of sessions) if (errors.length) throw new Error(errors.join('\n'));
} catch (error) {
  await Promise.allSettled(sessions.map(({ page }, i) => capture(page, dir, `99-failure-${i}`)));
  log(`FAIL: ${error.message}`);
  throw error;
} finally {
  await Promise.all(sessions.map(async ({ context, browser }) => {
    try { await context.close(); } finally { await browser.close(); }
  }));
}
log('PASS lists-and-claims');
