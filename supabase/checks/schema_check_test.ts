import { assertEquals, assertMatch } from '@std/assert';
import {
  checkHistory,
  checkIgnores,
  checkMembershipReads,
  checkTables,
  compat,
  gainedSince,
  qualifiedName,
  statements,
} from './schema_check.ts';

const root = new URL('../', import.meta.url);

async function readDir(dir: string, suffix: string): Promise<Map<string, string>> {
  const files = new Map<string, string>();
  for await (const e of Deno.readDir(new URL(dir, root))) {
    if (e.name.endsWith(suffix)) {
      files.set(e.name, await Deno.readTextFile(new URL(`${dir}/${e.name}`, root)));
    }
  }
  return files;
}

const repoMigrations = await readDir('migrations', '.sql');
const repoTests = await readDir('tests', '.test.sql');

const messages = (findings: { file: string; message: string }[]) =>
  findings.map((f) => `${f.file}: ${f.message}`);

/** Message `i` of `found`; a test fails here, naming what was found, when there is none. */
function nth(found: readonly string[], i: number): string {
  const message = found[i];
  if (message === undefined) throw new Error(`no message ${i} in ${JSON.stringify(found)}`);
  return message;
}

Deno.test('history: an unchanged tree and a newer migration pass', () => {
  const base = new Map([['20261022150000_foundation.sql', 'create table a ();']]);
  const tree = new Map([...base, ['20261024190000_next.sql', 'select 1;']]);
  assertEquals(checkHistory(base, tree), []);
});

Deno.test('history: a migration on main that is edited or deleted fails', () => {
  const base = new Map([
    ['20261022150000_foundation.sql', 'create table a ();'],
    ['20261022190000_more.sql', 'select 1;'],
  ]);
  const tree = new Map([['20261022150000_foundation.sql', 'create table a ();\n-- edit']]);
  const found = messages(checkHistory(base, tree));
  assertEquals(found.length, 2);
  assertMatch(nth(found, 0), /^20261022150000_foundation\.sql: is on main and was modified/);
  assertMatch(nth(found, 1), /^20261022190000_more\.sql: is on main and was deleted/);
});

Deno.test('history: a migration main gained after the branch left it is not a deletion', () => {
  const base = new Map([
    ['20261022150000_foundation.sql', 'create table a ();'],
    ['20261022190000_gained.sql', 'select 1;'],
    ['20261022200000_dropped.sql', 'select 2;'],
  ]);
  const gained = new Set(['20261022190000_gained.sql']);
  const tree = new Map([['20261022150000_foundation.sql', 'create table a ();']]);
  const found = messages(checkHistory(base, tree, gained));
  assertEquals(found.length, 1);
  assertMatch(nth(found, 0), /^20261022200000_dropped\.sql: is on main and was deleted/);
  // The branch's own migration still has to sort after the one it has not got yet.
  const older = new Map([...tree, ['20261022180000_mine.sql', 'select 3;']]);
  const sorts = messages(
    checkHistory(base, older, new Set([...gained, '20261022200000_dropped.sql'])),
  );
  assertEquals(sorts.length, 1);
  assertMatch(nth(sorts, 0), /^20261022180000_mine\.sql: sorts before 20261022200000_dropped\.sql/);
});

Deno.test('history: a gained migration the branch has with other content is modified', () => {
  const base = new Map([['20261022190000_gained.sql', 'select 1;']]);
  const tree = new Map([['20261022190000_gained.sql', 'select 2;']]);
  const found = messages(checkHistory(base, tree, new Set(['20261022190000_gained.sql'])));
  assertEquals(found.length, 1);
  assertMatch(nth(found, 0), /^20261022190000_gained\.sql: is on main and was modified/);
});

Deno.test('history: what main gained is read from the merge base', async () => {
  const dir = await Deno.makeTempDir();
  using _ = { [Symbol.dispose]: () => Deno.removeSync(dir, { recursive: true }) };
  const git = async (...args: string[]) => {
    const identity = ['-c', 'user.name=t', '-c', 'user.email=t@example.com'];
    const { success, stderr } = await new Deno.Command('git', {
      args: [...identity, ...args],
      cwd: dir,
    }).output();
    if (!success) throw new Error(`git ${args.join(' ')}: ${new TextDecoder().decode(stderr)}`);
  };
  const migration = async (name: string, sql = 'select 1;') => {
    await Deno.mkdir(`${dir}/supabase/migrations`, { recursive: true });
    await Deno.writeTextFile(`${dir}/supabase/migrations/${name}`, sql);
    await git('add', '-A');
    await git('commit', '-q', '-m', name);
  };
  // The checkout gained nothing from main, whatever the caller's log.diffMerges says.
  const gainsNothingUnderAnySetting = async () => {
    assertEquals([...await gainedSince('main', dir)], []);
    for (const setting of ['off', 'combined', 'dense-combined']) {
      await git('config', 'log.diffMerges', setting);
      assertEquals([...await gainedSince('main', dir)], [], `log.diffMerges ${setting}`);
    }
    await git('config', '--unset', 'log.diffMerges');
  };
  await git('init', '-q', '-b', 'main');
  await migration('20261022150000_foundation.sql');
  await git('checkout', '-q', '-b', 'work');
  await migration('20261022160000_mine.sql');
  await git('checkout', '-q', 'main');
  await migration('20261022170000_gained.sql');
  // An edit on main is not a gain: only added files are.
  await migration('20261022150000_foundation.sql', 'select 2;');
  await git('checkout', '-q', 'work');
  assertEquals([...await gainedSince('main', dir)], ['20261022170000_gained.sql']);

  // A branch stacked on a PR that landed on main as another commit had that PR's migration:
  // deleting or renaming it there is not "main gained it".
  await git('checkout', '-q', '-b', 'stacked');
  await migration('20261022180000_landed.sql');
  await git('checkout', '-q', 'main');
  await git('cherry-pick', 'stacked');
  await git('checkout', '-q', 'stacked');
  await git('rm', '-q', 'supabase/migrations/20261022180000_landed.sql');
  await git('commit', '-q', '-m', 'deleted');
  assertEquals([...await gainedSince('main', dir)], ['20261022170000_gained.sql']);

  // The same deletion, then a merge of main, then the PR lands: the merge's migrations equal
  // main's, where a plain git log follows main and skips the deletion.
  await git('checkout', '-q', '-b', 'pr', 'main');
  await migration('20261022190000_pr.sql');
  await git('checkout', '-q', '-b', 'onpr');
  await git('rm', '-q', 'supabase/migrations/20261022190000_pr.sql');
  await git('commit', '-q', '-m', 'deleted');
  await git('checkout', '-q', 'main');
  await migration('20261022200000_later.sql');
  await git('checkout', '-q', 'onpr');
  await git('merge', '-q', '--no-edit', 'main');
  await git('checkout', '-q', 'main');
  await git('cherry-pick', 'pr');
  await git('checkout', '-q', 'onpr');
  await gainsNothingUnderAnySetting();

  // A migration the branch got in a merge commit only (its own, renamed while it merged main):
  // a plain git log lists nothing for a merge; --diff-merges=separate lists what the merge itself
  // changed, and as two paths only without rename detection.
  await git('checkout', '-q', '-b', 'renamer', 'main');
  await migration('20261022210000_old.sql');
  await git('checkout', '-q', 'main');
  await migration('20261022220000_other.sql');
  await git('checkout', '-q', 'renamer');
  await git('merge', '-q', '--no-commit', 'main');
  await git(
    'mv',
    'supabase/migrations/20261022210000_old.sql',
    'supabase/migrations/20261022230000_new.sql',
  );
  await git('commit', '-q', '-m', 'merged main, renamed');
  await git('checkout', '-q', 'main');
  await git('merge', '-q', '--squash', 'renamer');
  await git('commit', '-q', '-m', 'landed');
  await git('checkout', '-q', 'renamer');
  await gainsNothingUnderAnySetting();

  await git('checkout', '-q', 'work');
  await git('merge', '-q', '--no-edit', 'main');
  assertEquals([...await gainedSince('main', dir)], []);
  await git('checkout', '-q', '--orphan', 'unrelated');
  await git('commit', '-q', '--allow-empty', '-m', 'no merge base');
  assertEquals([...await gainedSince('main', dir)], []);
});

Deno.test('history: a new migration older than main newest, a bad name or a twin fails', () => {
  const base = new Map([['20261023000000_b.sql', '']]);
  const tree = new Map([
    ...base,
    ['20261022000000_a.sql', ''],
    ['20261024000000_c.sql', ''],
    ['20261024000000_d.sql', ''],
    ['probe.sql', ''],
  ]);
  const found = messages(checkHistory(base, tree));
  assertEquals(found.length, 3);
  assertMatch(nth(found, 0), /^20261022000000_a\.sql: sorts before 20261023000000_b\.sql/);
  assertMatch(
    nth(found, 1),
    /^20261024000000_d\.sql: has the same version as 20261024000000_c\.sql/,
  );
  assertMatch(nth(found, 2), /^probe\.sql: is not named/);
});

Deno.test("tables: the repository's own migrations and tests pass", () => {
  assertEquals(checkTables(repoMigrations, repoTests), []);
});

const crossHouseholdTest = new Map([[
  'rls.test.sql',
  `select public.create_household('A'); select public.create_household('B');
   select is((select count(*)::int from public.foo), 0, 'foo of another household is invisible');`,
]]);
const withMigration = (sql: string) =>
  new Map([...repoMigrations, ['20261024190000_foo.sql', sql]]);

Deno.test('tables: a household table needs RLS, a member policy and a cross-household test', () => {
  const found = messages(checkTables(
    withMigration('create table public.foo (id uuid primary key, household_id uuid not null);'),
    repoTests,
  ));
  assertEquals(found.length, 3);
  assertMatch(nth(found, 0), /public\.foo does not enable row level security/);
  assertMatch(nth(found, 1), /public\.foo has household_id but no policy using/);
  assertMatch(nth(found, 2), /add a cross-household case for public\.foo/);
});

Deno.test('tables: list-only grants need RLS and a cross-list pgTAP test', () => {
  const sql = 'create table public.foo(id uuid primary key,list_id uuid);';
  const findings = messages(checkTables(withMigration(sql), repoTests));
  assertEquals(findings.length, 2);
  assertMatch(nth(findings, 1), /add a cross-list case for public\.foo/);
  const two = new Map([...repoTests, [
    'lists.test.sql',
    `
    select public.create_independent_list(gen_random_uuid(),'A');
    select public.create_independent_list(gen_random_uuid(),'B');
    select throws_ok($$ select * from public.foo $$,'42501');`,
  ]]);
  assertEquals(
    checkTables(withMigration(sql + 'alter table public.foo enable row level security;'), two),
    [],
  );
});

const complete = `
create table public.foo (id uuid primary key, household_id uuid not null references public.households);
alter table public.foo enable row level security;
create policy foo_member on public.foo for select to authenticated
  using (public.is_household_member(household_id));`;

Deno.test('tables: a complete household table passes', () => {
  assertEquals(
    checkTables(withMigration(complete), new Map([...repoTests, ...crossHouseholdTest])),
    [],
  );
});

Deno.test('tables: a test with only one household does not count as cross-household', () => {
  const oneHousehold = new Map([[
    'foo.test.sql',
    `select public.create_household('A'); select count(*) from public.foo;`,
  ]]);
  const found = messages(
    checkTables(withMigration(complete), new Map([...repoTests, ...oneHousehold])),
  );
  assertEquals(found.length, 1);
  assertMatch(nth(found, 0), /no pgTAP test with two households touches it/);
});

Deno.test('tables: policies in comments, strings or function bodies do not count', () => {
  const found = messages(checkTables(
    withMigration(`
create table public.foo (id uuid, household_id uuid);
alter table public.foo enable row level security;
-- create policy foo_member on public.foo using (public.is_household_member(household_id));
/* create policy foo_member on public.foo using (public.is_household_member(household_id)); */
create function public.later() returns void language plpgsql as $fn$
begin
  execute 'create policy foo_member on public.foo using (public.is_household_member(household_id))';
end $fn$;
create policy foo_any on public.foo for select using (true);`),
    new Map([...repoTests, ...crossHouseholdTest]),
  ));
  assertEquals(found.length, 1);
  assertMatch(nth(found, 0), /no policy using/);
});

Deno.test('tables: later migrations that drop the policy or disable RLS fail', () => {
  const tree = new Map([
    ...withMigration(complete),
    [
      '20261024200000_undo.sql',
      'drop policy foo_member on public.foo; alter table public.foo disable row level security;',
    ],
  ]);
  const found = messages(checkTables(tree, new Map([...repoTests, ...crossHouseholdTest])));
  assertEquals(found.length, 2);
  assertMatch(nth(found, 0), /does not enable row level security/);
  assertMatch(nth(found, 1), /no policy using/);
});

Deno.test('tables: household_id added later, renames and drops are followed', () => {
  const tree = new Map([
    ...repoMigrations,
    [
      '20261024190000_bar.sql',
      'create table public.bar (id uuid); alter table public.bar enable row level security;',
    ],
    ['20261024200000_bar_household.sql', 'alter table public.bar add column household_id uuid;'],
    ['20261024210000_baz.sql', 'create table baz (id uuid); drop table if exists public.baz;'],
    ['20261024220000_rename.sql', 'alter table public.bar rename to foo;'],
    ['20261024230000_private.sql', 'create table private.secret (household_id uuid);'],
  ]);
  const found = messages(checkTables(tree, new Map([...repoTests, ...crossHouseholdTest])));
  assertEquals(found.length, 1);
  assertMatch(
    nth(found, 0),
    /^20261024220000_rename\.sql: public\.foo has household_id but no policy/,
  );
});

Deno.test('tables: a finding names the migration that last changed the table', () => {
  const tree = new Map([
    ...withMigration(complete),
    ['20261024200000_rename.sql', 'alter table public.foo rename to foo2;'],
  ]);
  const found = messages(checkTables(tree, new Map([...repoTests, ...crossHouseholdTest])));
  assertEquals(found, [
    '20261024200000_rename.sql: public.foo2 has household_id but no pgTAP test with two ' +
    'households touches it: add a cross-household case for public.foo2 to supabase/tests/rls.test.sql',
  ]);
});

Deno.test('names: each part is unquoted, an unqualified name is in public', () => {
  const name = (text: string) => {
    const found = qualifiedName(text);
    return found && [found.schema, found.name, found.rest];
  };
  assertEquals(name('public.items (id uuid)'), ['public', 'items', '(id uuid)']);
  assertEquals(name('"public"."items2" (id uuid)'), ['public', 'items2', '(id uuid)']);
  assertEquals(name('public."Items" enable'), ['public', 'Items', 'enable']);
  assertEquals(name('"public" . items enable'), ['public', 'items', 'enable']);
  assertEquals(name('"a""b" rename'), ['public', 'a"b', 'rename']);
  assertEquals(name('private.secret'), ['private', 'secret', '']);
  assertEquals(name('items, "other"'), ['public', 'items', ', "other"']);
});

const quotedTest = new Map([[
  'quoted.test.sql',
  `select public.create_household('A'); select public.create_household('B');
   select throws_ok('insert into "public"."items2" (household_id) values (null)');
   select is((select count(*)::int from public."Mixed"), 0, 'invisible');
   select is((select count(*)::int from public.x), 0, 'invisible');`,
]]);

Deno.test('tables: quoted, unquoted and mixed names are the same table', () => {
  const tree = withMigration(`
create table "public"."items2" (id uuid, "household_id" uuid);
alter table "public"."items2" enable row level security;
create policy "items2 member" on "public".items2
  using (public.is_household_member("household_id"));
create table if not exists "public"."x" (id uuid);
alter table public."x" enable row level security;
alter table "x" add column household_id uuid;
create policy x_member on x using (is_household_member(household_id));
create table public."Mixed" (household_id uuid);
create table "private"."secret" (household_id uuid);
create table "public"."gone" (id uuid);
drop table public.unknown, "public"."gone";`);
  const found = messages(checkTables(tree, new Map([...repoTests, ...quotedTest])));
  assertEquals(found, [
    '20261024190000_foo.sql: public."Mixed" does not enable row level security: add ' +
    '"alter table public."Mixed" enable row level security;" and its policies',
    '20261024190000_foo.sql: public."Mixed" has household_id but no policy using ' +
    'public.is_household_member(household_id): add one, e.g. "create policy "Mixed_member" on ' +
    'public."Mixed" for select to authenticated using (public.is_household_member(household_id));"',
  ]);
});

Deno.test('tables: a quoted table that misses a later step is reported by its own name', () => {
  const tree = withMigration(`
create table if not exists "public"."x" (id uuid);
alter table "public"."x" enable row level security;
alter table "public"."x" add column "household_id" uuid;`);
  const found = messages(checkTables(tree, new Map([...repoTests, ...crossHouseholdTest])));
  assertEquals(found.length, 2);
  assertMatch(nth(found, 0), /^20261024190000_foo\.sql: public\.x has household_id but no policy/);
  assertMatch(nth(found, 1), /add a cross-household case for public\.x /);
});

Deno.test('statements: strings with quotes and semicolons stay inside one statement', () => {
  assertEquals(statements("insert into t values ('a;''b'); -- c;\nselect 1;"), [
    "insert into t values ('')",
    'select 1',
  ]);
});

async function squawk(sql: string) {
  const dir = await Deno.makeTempDir();
  const file = `${dir}/20261024190000_probe.sql`;
  await Deno.writeTextFile(file, sql);
  const { stdout } = await new Deno.Command('squawk', { args: ['--reporter', 'json', file] })
    .output();
  await Deno.remove(dir, { recursive: true });
  return messages(compat(JSON.parse(new TextDecoder().decode(stdout))));
}

Deno.test('squawk: dropping or renaming a column and a NOT NULL column without default fail', async () => {
  const found = await squawk(`
alter table items drop column quantity;
alter table public.items rename column name to title;
alter table public.items add column note text not null;`);
  assertEquals(found.length, 3);
  assertMatch(nth(found, 0), /_probe\.sql:2: ban-drop-column: /);
  assertMatch(nth(found, 1), /_probe\.sql:3: renaming-column: /);
  assertMatch(nth(found, 2), /_probe\.sql:4: adding-required-field: /);
});

Deno.test('squawk: lock, timeout and style rules are off', async () => {
  assertEquals(
    await squawk(`
create table public.foo (id serial primary key, name varchar(10));
create index foo_name on public.foo (name);
alter table public.items add column note text not null default '';
alter table public.items add constraint q check (quantity > 0);`),
    [],
  );
});

Deno.test('squawk: an inline ignore silences its rule', async () => {
  assertEquals(
    await squawk(
      '-- squawk-ignore ban-drop-column -- quantity moved to qty, no build reads it\n' +
        'alter table public.items drop column quantity;\n',
    ),
    [],
  );
});

Deno.test('ignores: a squawk-ignore needs its reason after the rule', () => {
  const found = messages(checkIgnores(
    new Map([[
      '20261024190000_probe.sql',
      '-- squawk-ignore ban-drop-column\nselect 1;\n' +
      '-- squawk-ignore ban-drop-column -- quantity moved to qty, no build reads it\nselect 2;',
    ]]),
  ));
  assertEquals(found.length, 1);
  assertMatch(nth(found, 0), /^20261024190000_probe\.sql:1: a squawk-ignore without its reason/);
  assertEquals(checkIgnores(repoMigrations), []);
});

Deno.test('tables: a copy made with like inherits household_id, but not RLS or policies', () => {
  const found = messages(checkTables(
    withMigration('create table public.items_archive (like public.items including all);'),
    new Map([...repoTests, ...crossHouseholdTest]),
  ));
  assertEquals(found.length, 3);
  assertMatch(nth(found, 0), /public\.items_archive does not enable row level security/);
  assertMatch(nth(found, 1), /public\.items_archive has household_id but no policy using/);
  assertMatch(nth(found, 2), /add a cross-household case for public\.items_archive/);
});

Deno.test('statements: E strings, nested comments and dollar quotes do not hide DDL', () => {
  assertEquals(
    statements(
      "select E'it\\'s;'; /* a /* b; */ c; */ create table t (); select $x$ ; $x$, $$ ; $$;",
    ),
    ["select e''", 'create table t ()', 'select $$, $$'],
  );
  const found = messages(checkTables(
    withMigration("select E'it\\'s'; create table public.t (id int, household_id uuid);"),
    repoTests,
  ));
  assertEquals(found.length, 3);
});

Deno.test('tables: alter policy, column renames and set schema are followed', () => {
  const tests = new Map([...repoTests, ...crossHouseholdTest]);
  const loosened = new Map([
    ...withMigration(complete),
    ['20261024200000_loosen.sql', 'alter policy foo_member on public.foo using (true);'],
  ]);
  assertMatch(
    nth(messages(checkTables(loosened, tests)), 0),
    /^20261024200000_loosen\.sql: .*no policy/,
  );
  const renamedPolicy = new Map([
    ...withMigration(complete),
    ['20261024200000_rename.sql', 'alter policy foo_member on public.foo rename to foo_m;'],
  ]);
  assertEquals(checkTables(renamedPolicy, tests), []);
  const renamedColumn = new Map([
    ...repoMigrations,
    ['20261024190000_bar.sql', 'create table public.bar (hh uuid);'],
    [
      '20261024200000_bar.sql',
      'alter table public.bar enable row level security; ' +
      'alter table public.bar rename column hh to household_id;',
    ],
  ]);
  assertMatch(nth(messages(checkTables(renamedColumn, tests)), 0), /public\.bar has household_id/);
  const moved = new Map([
    ...repoMigrations,
    ['20261024190000_bar.sql', 'create table public.bar (household_id uuid);'],
    ['20261024200000_bar.sql', 'alter table public.bar set schema private;'],
  ]);
  assertEquals(checkTables(moved, tests), []);
});

Deno.test('tables: a commented-out mention in a test does not count', () => {
  const commented = new Map([[
    'rls.test.sql',
    `select public.create_household('A'); select public.create_household('B');
     -- todo: public.foo
     /* select count(*) from public.foo; */`,
  ]]);
  const found = messages(
    checkTables(withMigration(complete), new Map([...repoTests, ...commented])),
  );
  assertEquals(found.length, 1);
  assertMatch(nth(found, 0), /no pgTAP test with two households touches it/);
});

Deno.test("membership reads: feedback's pre-169b single-household read fails as new migrations", () => {
  const old = (name: string) => {
    const sql = repoMigrations.get(name);
    if (sql === undefined) throw new Error(`no migration ${name}`);
    return sql;
  };
  const tree = new Map([
    ['20261030070000_feedback.sql', old('20261030070000_feedback.sql')],
  ]);
  const found = messages(checkMembershipReads(new Map(), tree));
  assertEquals(found.length, 1, JSON.stringify(found));
  assertMatch(nth(found, 0), /^20261030070000_feedback\.sql:74: reads household_members by user/);
});

Deno.test('membership reads: a household, the default or an ignore with a reason pass', () => {
  const tree = new Map([
    [
      '20990101000000_a.sql',
      `
      select m.household_id from public.household_members m where m.user_id = p_user and m.is_default;
      select m.role from public.household_members m where m.user_id = p_user and m.list_id = p_list;
      delete from public.household_members m where m.user_id = p_user and m.household_id = p_h;
      select m.household_id from household_members m where m.user_id = u order by m.joined_at limit 1;
      -- schema-ignore membership-read -- counts every membership of the user on purpose
      select household_id from public.household_members where user_id = p_user;
      select exists (select 1 from public.household_members where user_id = p_user);
      select count(*) from public.household_members where user_id = p_user;`,
    ],
  ]);
  assertEquals(checkMembershipReads(new Map(), tree), []);
  const bare = new Map([[
    '20990101000000_b.sql',
    `
      -- schema-ignore membership-read
      select household_id from public.household_members where user_id = auth.uid();`,
  ]]);
  assertEquals(checkMembershipReads(new Map(), bare).length, 1);
});

Deno.test("membership reads: main's migrations are not checked, this tree's new ones pass", () => {
  assertEquals(checkMembershipReads(repoMigrations, repoMigrations), []);
  const added = [...repoMigrations.keys()].filter((f) => f >= '20261108125048');
  const base = new Map([...repoMigrations].filter(([f]) => !added.includes(f)));
  assertEquals(messages(checkMembershipReads(base, repoMigrations)), []);
});
