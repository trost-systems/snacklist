// The skill's behaviour over HTTP with a fake database: intents, read-back, the one re-prompt,
// unlinked and revoked accounts, two households, errors and analytics (AC2-AC10). The verification
// itself is verify_test.ts; here the first test runs the real verifier to show that a refused
// request reaches nothing.
import { assert, assertEquals, assertFalse, assertMatch, assertStringIncludes } from '@std/assert';
import { AuthError } from '../_shared/auth.ts';
import type { ListCatalog } from '../_shared/list.ts';
import { telemetryFor } from '../_shared/telemetry.ts';
import type { Added } from '../voice/handler.ts';
import type { ParsedItem } from '../voice/parse.ts';
import { countAdds } from './analytics.ts';
import {
  createHandler,
  type Deps,
  type Linked,
  type ReplyKind,
  replyKinds,
  requestLine,
  safeErrorMessage,
} from './handler.ts';
import { confirmation, readLimit, speech } from './speech.ts';
import { alexaUserHash, type AnalyticsSubject } from './store.ts';
import { makeTestCa, testCertUrl, testSkillId } from './test_ca.ts';
import { type Envelope, VerificationError, verifyRequest } from './verify.ts';

const HH_A = '0a0a0a0a-0000-4000-8000-00000000000a';
const HH_B = '0b0b0b0b-0000-4000-8000-00000000000b';

/** Categories as the classifier gives them, for the fake add path. */
const categoryOf: Record<string, string> = {
  milch: 'Kühlregal',
  eier: 'Kühlregal',
  äpfel: 'Obst & Gemüse',
  weißwurst: 'Fleisch/Wurst/Fisch',
  brot: 'Brot & Backwaren',
};

interface Row {
  household: string;
  name: string;
  quantity: string | null;
  addedBy: string;
  brand?: string;
}

/** A small stand-in for the database: tokens, households, items, links. */
class World {
  rows: Row[] = [];
  addOptions: { addVariants?: boolean; list: string }[] = [];
  /** Each household's lists (job 207); one seeded list unless a test sets others. */
  catalogs = new Map<string, ListCatalog>();
  /** access token -> user and session; a deleted entry is a revoked grant. */
  tokens = new Map<string, { userId: string; sessionId: string }>();
  householdOf = new Map<string, string | null>();
  links = new Map<string, Set<string>>();
  revokedSessions: string[] = [];
  reports: unknown[] = [];
  /** The request lines the handler logged, without the job 170 details (`full` has them). */
  lines: string[] = [];
  full: string[] = [];
  taken = new Map<string, number>();
  failAdds = false;
  failList = false;
  counted: Added[][] = [];

  link(token: string, userId: string, household: string | null, sessionId = `s-${token}`) {
    this.tokens.set(token, { userId, sessionId });
    this.householdOf.set(userId, household);
  }

  open(household: string) {
    return this.rows.filter((r) => r.household === household);
  }

  deps(over: Partial<Deps> = {}): Deps {
    return {
      verify: (_headers, body) =>
        Promise.resolve(JSON.parse(new TextDecoder().decode(body)) as Envelope),
      authenticate: (token) => {
        const owner = this.tokens.get(token);
        if (!owner) {
          return Promise.reject(new AuthError('invalid_token', 'revoked', 'session_ended'));
        }
        const householdId = this.householdOf.get(owner.userId);
        if (!householdId) return Promise.reject(new AuthError('no_household', 'none'));
        return Promise.resolve({ ...owner, householdId, clientId: 'alexa' });
      },
      takeAdds: (linked, count) => {
        const used = (this.taken.get(linked.userId) ?? 0) + count;
        if (used > 30) return Promise.resolve(false);
        this.taken.set(linked.userId, used);
        return Promise.resolve(true);
      },
      lists: (linked) =>
        Promise.resolve(
          this.catalogs.get(linked.householdId) ?? {
            lists: [{ id: `${linked.householdId}-main`, name: 'Einkaufsliste', seedKey: 'main' }],
            defaultList: {
              id: `${linked.householdId}-main`,
              name: 'Einkaufsliste',
              seedKey: 'main',
            },
          },
        ),
      addItems: (linked: Linked, items: ParsedItem[], options) => {
        if (this.failAdds) return Promise.reject(new Error('connection reset'));
        this.addOptions.push(options);
        const added: Added[] = [];
        for (const item of items) {
          const named = this.open(linked.householdId).filter((r) =>
            r.name.toLowerCase() === item.name.toLowerCase()
          );
          const existing = named.find((r) => !r.brand);
          const variant = named.find((r) => r.brand);
          if (!existing && variant && !options.addVariants) {
            added.push({
              name: variant.name,
              quantity: variant.quantity,
              brand: variant.brand!,
              properties: null,
              category: 'Kühlregal',
              alreadyOnList: true,
              similarOnList: [],
              held: item,
            });
            continue;
          }
          if (!existing) {
            this.rows.push({
              household: linked.householdId,
              name: item.name,
              quantity: item.quantity,
              addedBy: linked.userId,
            });
          }
          added.push({
            ...item,
            brand: null,
            properties: null,
            category: categoryOf[item.name.toLowerCase()] ?? 'Sonstiges',
            alreadyOnList: existing !== undefined,
            similarOnList: [],
          });
        }
        return Promise.resolve(added);
      },
      listItems: (linked) =>
        this.failList ? Promise.reject(new Error('timeout')) : Promise.resolve(
          this.open(linked.householdId).map((r) => ({
            name: r.name,
            quantity: r.quantity,
            brand: null,
            properties: null,
          })),
        ),
      remember: (alexaUser, linked, relinked) => {
        const held = this.links.get(alexaUser) ?? new Set();
        if (relinked) {
          for (const s of held) {
            if (s !== linked.sessionId) this.revokeSession(s);
          }
          held.clear();
        }
        held.add(linked.sessionId);
        this.links.set(alexaUser, held);
        return Promise.resolve();
      },
      revoke: (alexaUser) => {
        for (const s of this.links.get(alexaUser) ?? []) this.revokeSession(s);
        this.links.delete(alexaUser);
        return Promise.resolve();
      },
      counted: (_linked, added) => {
        this.counted.push(added);
        return Promise.resolve();
      },
      report: (e) => this.reports.push(e),
      log: (line) => {
        this.full.push(line);
        this.lines.push(line.replace(/ rid=.*$/, ''));
      },
      ...over,
    };
  }

  revokeSession(sessionId: string) {
    this.revokedSessions.push(sessionId);
    for (const [token, owner] of this.tokens) {
      if (owner.sessionId === sessionId) this.tokens.delete(token);
    }
  }
}

interface Ask {
  token?: string;
  user?: string;
  attributes?: Record<string, unknown>;
}

function envelope(request: Record<string, unknown>, ask: Ask = {}) {
  const user = { userId: ask.user ?? 'amzn1.ask.account.PETER', accessToken: ask.token };
  return {
    version: '1.0',
    session: {
      new: !ask.attributes,
      sessionId: 'amzn1.echo-api.session.1',
      application: { applicationId: testSkillId },
      attributes: ask.attributes,
      user,
    },
    context: { System: { application: { applicationId: testSkillId }, user } },
    request: {
      requestId: 'amzn1.echo-api.request.1',
      timestamp: new Date().toISOString(),
      locale: 'de-DE',
      ...request,
    },
  };
}

const intent = (name: string, items?: string) => ({
  type: 'IntentRequest',
  intent: {
    name,
    confirmationStatus: 'NONE',
    slots: name === 'AddItemIntent' ? { items: { name: 'items', value: items } } : undefined,
  },
});

interface AlexaReply {
  version: string;
  sessionAttributes?: Record<string, unknown>;
  response: {
    outputSpeech?: { type: string; text: string };
    reprompt?: { outputSpeech: { text: string } };
    card?: { type: string; title?: string; content?: string };
    directives?: {
      type: string;
      slotToElicit?: string;
      updatedIntent?: {
        name: string;
        confirmationStatus?: string;
        slots?: Record<string, { name: string; value?: string; confirmationStatus?: string }>;
      };
    }[];
    shouldEndSession?: boolean;
  };
}

async function send(
  deps: Deps,
  body: unknown,
  headers: Record<string, string> = {},
): Promise<{ status: number; reply: AlexaReply }> {
  const res = await createHandler(deps)(
    new Request('http://local/alexa', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  );
  return { status: res.status, reply: await res.json() };
}

const said = (r: AlexaReply) => r.response.outputSpeech?.text;

/** Launch, fallback and an unknown intent must not carry a Dialog directive. */
const dialogDirectives = (reply: AlexaReply) =>
  (reply.response.directives ?? []).filter((d) => d.type.startsWith('Dialog.'));

function linkedWorld() {
  const world = new World();
  world.link('tok-peter', 'peter', HH_A);
  world.link('tok-lea', 'lea', HH_A);
  world.link('tok-max', 'max', HH_B);
  return world;
}

Deno.test('a request the verifier refuses gets 400 and reaches nothing', async () => {
  const world = linkedWorld();
  const ca = await makeTestCa();
  const deps = world.deps({
    verify: (headers, body) =>
      verifyRequest(headers, body, {
        anchors: [ca.root],
        fetchChain: () => Promise.resolve(ca.chainPem),
        skillIds: [testSkillId],
        now: () => new Date(),
      }),
  });
  const body = JSON.stringify(
    envelope(intent('AddItemIntent', 'Milch'), { token: 'tok-peter' }),
  );
  const unsigned = await send(deps, body);
  assertEquals(unsigned.status, 400);
  const forged = await send(deps, body, {
    signaturecertchainurl: testCertUrl,
    'signature-256': await ca.sign(body.replace('Milch', 'Bier')),
  });
  assertEquals(forged.status, 400);
  const stale = JSON.stringify({
    ...envelope(intent('AddItemIntent', 'Milch'), { token: 'tok-peter' }),
  }).replace(
    /"timestamp":"[^"]+"/,
    `"timestamp":"${new Date(Date.now() - 200_000).toISOString()}"`,
  );
  const late = await send(deps, stale, {
    signaturecertchainurl: testCertUrl,
    'signature-256': await ca.sign(stale),
  });
  assertEquals(late.status, 400);
  assertEquals(world.rows, [], 'nothing was added');
  assertEquals(world.lines, [
    'alexa: - - - linked=false -> refused missing_signature',
    'alexa: - - - linked=false -> refused bad_signature',
    'alexa: - - - linked=false -> refused stale_timestamp',
  ], 'each refusal logs its reason (job 91)');

  // The same request, signed: it goes through.
  const ok = await send(deps, body, {
    signaturecertchainurl: testCertUrl,
    'signature-256': await ca.sign(body),
  });
  assertEquals(ok.status, 200);
  assertEquals(world.rows.map((r) => r.name), ['Milch']);
});

Deno.test('AC1/AC3: "füg Milch hinzu" adds Milch to the linked household and says so', async () => {
  const world = linkedWorld();
  const { status, reply } = await send(
    world.deps(),
    envelope(intent('AddItemIntent', 'Milch'), { token: 'tok-peter' }),
  );
  assertEquals(status, 200);
  assertEquals(said(reply), 'Ich habe Milch auf die Snacklist gesetzt.');
  assertEquals(reply.response.shouldEndSession, true);
  assertEquals(reply.response.card, {
    type: 'Simple',
    title: 'Snacklist',
    content: 'Ich habe Milch auf die Snacklist gesetzt.',
  });
  assertEquals(world.rows, [{ household: HH_A, name: 'Milch', quantity: null, addedBy: 'peter' }]);
});

Deno.test('AC2/AC3: "Milch und Eier" adds two items and reads both back', async () => {
  const world = linkedWorld();
  const { reply } = await send(
    world.deps(),
    envelope(intent('AddItemIntent', 'Milch und Eier'), { token: 'tok-peter' }),
  );
  assertEquals(said(reply), 'Ich habe Milch und Eier auf die Snacklist gesetzt.');
  assertEquals(world.rows.map((r) => r.name), ['Milch', 'Eier']);
});

Deno.test('German input: quantities, number words, umlauts, ß, commas', async () => {
  const world = linkedWorld();
  const { reply } = await send(
    world.deps(),
    envelope(
      intent('AddItemIntent', 'zwei Liter Milch, ein Kilo Äpfel, drei Weißwurst und Brot'),
      { token: 'tok-peter' },
    ),
  );
  assertEquals(
    said(reply),
    'Ich habe 2 Liter Milch, 1 Kilo Äpfel, 3 Weißwurst und Brot auf die Snacklist gesetzt.',
  );
  assertEquals(
    world.rows.map((r) => [r.name, r.quantity]),
    [['Milch', '2 l'], ['Äpfel', '1 kg'], ['Weißwurst', '3'], ['Brot', null]],
  );
});

Deno.test('an item already open is not added twice; the read-back says so', async () => {
  const world = linkedWorld();
  await send(world.deps(), envelope(intent('AddItemIntent', 'Milch'), { token: 'tok-lea' }));
  const { reply } = await send(
    world.deps(),
    envelope(intent('AddItemIntent', 'Eier und Milch'), { token: 'tok-peter' }),
  );
  assertEquals(
    said(reply),
    'Ich habe Eier auf die Snacklist gesetzt. Schon auf der Snacklist: Milch.',
  );
  assertEquals(world.rows.map((r) => r.name), ['Milch', 'Eier']);
  const again = await send(
    world.deps(),
    envelope(intent('AddItemIntent', 'Milch und Eier'), { token: 'tok-peter' }),
  );
  assertEquals(said(again.reply), 'Schon auf der Snacklist: Milch und Eier.');
});

Deno.test('AC4: nothing understood gets one re-prompt, then "nicht verstanden", nothing added', async () => {
  const world = linkedWorld();
  for (const unclear of ['äh', 'bitte', '', '   ', undefined]) {
    const first = await send(
      world.deps(),
      envelope(intent('AddItemIntent', unclear), { token: 'tok-peter' }),
    );
    assertEquals(said(first.reply), speech.notUnderstoodOnce, String(unclear));
    assertEquals(first.reply.response.shouldEndSession, false);
    assertEquals(first.reply.response.reprompt?.outputSpeech.text, speech.notUnderstoodReprompt);
    assertEquals(first.reply.response.directives?.[0].type, 'Dialog.ElicitSlot');
    assertEquals(first.reply.response.directives?.[0].slotToElicit, 'items');
    assertEquals(first.reply.sessionAttributes, { retry: 1 });

    const second = await send(
      world.deps(),
      envelope(intent('AddItemIntent', 'ähm'), {
        token: 'tok-peter',
        attributes: first.reply.sessionAttributes,
      }),
    );
    assertEquals(said(second.reply), speech.notUnderstood);
    assertEquals(second.reply.response.shouldEndSession, true);
    assertEquals(second.reply.response.directives, undefined);
  }
  assertEquals(world.rows, []);
});

Deno.test('FallbackIntent and an unknown intent speak the launch sentence, with no Dialog directive', async () => {
  const world = linkedWorld();
  for (const name of ['AMAZON.FallbackIntent', 'SomethingElseIntent']) {
    const first = await send(world.deps(), envelope(intent(name), { token: 'tok-peter' }));
    assertEquals(said(first.reply), speech.launch, name);
    assertEquals(first.reply.response.reprompt?.outputSpeech.text, speech.launchReprompt, name);
    assertEquals(first.reply.response.shouldEndSession, false, name);
    assertEquals(dialogDirectives(first.reply), [], name);
    const again = await send(
      world.deps(),
      envelope(intent(name), { token: 'tok-peter', attributes: { retry: 1 } }),
    );
    assertEquals(said(again.reply), speech.launch, name);
    assertEquals(dialogDirectives(again.reply), [], name);
    assertEquals(again.reply.response.shouldEndSession, false, name);
  }
  assertEquals(world.rows, []);
});

Deno.test('after the re-prompt, a clear answer is added', async () => {
  const world = linkedWorld();
  const { reply } = await send(
    world.deps(),
    envelope(intent('AddItemIntent', 'Eier'), { token: 'tok-peter', attributes: { retry: 1 } }),
  );
  assertEquals(said(reply), 'Ich habe Eier auf die Snacklist gesetzt.');
  assertEquals(world.rows.map((r) => r.name), ['Eier']);
});

Deno.test('AC6: without a linked account Alexa asks to link it, with the card; nothing added', async () => {
  const world = linkedWorld();
  for (
    const request of [
      intent('AddItemIntent', 'Milch'),
      intent('ReadListIntent'),
      { type: 'LaunchRequest' },
      intent('AddItemIntent', 'äh'),
    ]
  ) {
    const { status, reply } = await send(world.deps(), envelope(request));
    assertEquals(status, 200);
    assertEquals(said(reply), speech.linkAccount);
    assertEquals(reply.response.card, { type: 'LinkAccount' });
    assertEquals(reply.response.shouldEndSession, true);
  }
  assertEquals(world.rows, []);
});

Deno.test('AC8: a revoked or expired token counts as unlinked', async () => {
  const world = linkedWorld();
  world.tokens.delete('tok-peter');
  const { reply } = await send(
    world.deps(),
    envelope(intent('AddItemIntent', 'Milch'), { token: 'tok-peter' }),
  );
  assertEquals(said(reply), speech.linkAccount);
  assertEquals(reply.response.card, { type: 'LinkAccount' });
  assertEquals(world.rows, []);
});

Deno.test('AC8: disabling the skill revokes the sessions that Alexa account held', async () => {
  const world = linkedWorld();
  await send(world.deps(), envelope(intent('AddItemIntent', 'Milch'), { token: 'tok-peter' }));
  assertEquals([...world.links.get('amzn1.ask.account.PETER')!], ['s-tok-peter']);
  const disabled = await send(world.deps(), {
    ...envelope({ type: 'AlexaSkillEvent.SkillDisabled', body: {} }),
  });
  assertEquals(disabled.status, 200);
  assertEquals(world.revokedSessions, ['s-tok-peter']);
  const after = await send(
    world.deps(),
    envelope(intent('AddItemIntent', 'Eier'), { token: 'tok-peter' }),
  );
  assertEquals(said(after.reply), speech.linkAccount);
  assertEquals(world.rows.map((r) => r.name), ['Milch']);
  // Lea's own Alexa link is untouched.
  const lea = await send(
    world.deps(),
    envelope(intent('AddItemIntent', 'Brot'), { token: 'tok-lea', user: 'amzn1.ask.account.LEA' }),
  );
  assertEquals(said(lea.reply), 'Ich habe Brot auf die Snacklist gesetzt.');
});

Deno.test('linking again revokes the session the Alexa account held before', async () => {
  const world = linkedWorld();
  world.link('tok-peter-2', 'peter', HH_A, 's-new');
  await send(world.deps(), envelope(intent('ReadListIntent'), { token: 'tok-peter' }));
  const linked = await send(world.deps(), {
    ...envelope({
      type: 'AlexaSkillEvent.SkillAccountLinked',
      body: { accessToken: 'tok-peter-2' },
    }),
  });
  assertEquals(linked.status, 200);
  assertEquals(world.revokedSessions, ['s-tok-peter']);
  assert(world.tokens.has('tok-peter-2'));
});

Deno.test('AC7: each linked user writes to their own current household only', async () => {
  const world = linkedWorld();
  await send(world.deps(), envelope(intent('AddItemIntent', 'Milch'), { token: 'tok-peter' }));
  await send(
    world.deps(),
    envelope(intent('AddItemIntent', 'Bier'), { token: 'tok-max', user: 'amzn1.ask.account.MAX' }),
  );
  assertEquals(world.open(HH_A).map((r) => r.name), ['Milch']);
  assertEquals(world.open(HH_B).map((r) => r.name), ['Bier']);
  // A household id smuggled into the request changes nothing: only the token decides.
  const smuggled = envelope(intent('AddItemIntent', 'Wein'), { token: 'tok-max' });
  (smuggled.request as Record<string, unknown>).householdId = HH_A;
  (smuggled.session as Record<string, unknown>).attributes = { householdId: HH_A };
  await send(world.deps(), smuggled);
  assertEquals(world.open(HH_A).map((r) => r.name), ['Milch']);
  assertEquals(world.open(HH_B).map((r) => r.name), ['Bier', 'Wein']);

  // Max moves to Peter's household: the next add goes there.
  world.householdOf.set('max', HH_A);
  await send(world.deps(), envelope(intent('AddItemIntent', 'Eier'), { token: 'tok-max' }));
  assertEquals(world.open(HH_A).map((r) => [r.name, r.addedBy]), [
    ['Milch', 'peter'],
    ['Eier', 'max'],
  ]);
});

Deno.test('a linked user in no household gets a clear German answer; nothing added', async () => {
  const world = linkedWorld();
  world.link('tok-new', 'newbie', null);
  for (const request of [intent('AddItemIntent', 'Milch'), intent('ReadListIntent')]) {
    const { reply } = await send(world.deps(), envelope(request, { token: 'tok-new' }));
    assertEquals(said(reply), speech.noHousehold);
    assertEquals(reply.response.card, undefined);
  }
  assertEquals(world.rows, []);
});

Deno.test('a database error: a German apology, nothing added, reported', async () => {
  const world = linkedWorld();
  world.failAdds = true;
  const { status, reply } = await send(
    world.deps(),
    envelope(intent('AddItemIntent', 'Milch'), { token: 'tok-peter' }),
  );
  assertEquals(status, 200);
  assertEquals(said(reply), speech.failed);
  assertEquals(world.rows, []);
  assertEquals(world.reports.length, 1);
  world.failList = true;
  const list = await send(world.deps(), envelope(intent('ReadListIntent'), { token: 'tok-peter' }));
  assertEquals(said(list.reply), speech.listFailed);
  assertEquals(world.reports.length, 2);
  // An unexpected failure while checking the token is an apology too, not a link card.
  const broken = await send(
    world.deps({ authenticate: () => Promise.reject(new Error('db down')) }),
    envelope(intent('AddItemIntent', 'Milch'), { token: 'tok-peter' }),
  );
  assertEquals(said(broken.reply), speech.failed);
  assertEquals(world.reports.length, 3);
});

Deno.test('a failed link bookkeeping or analytics write does not cost the add', async () => {
  const world = linkedWorld();
  const { reply } = await send(
    world.deps({
      remember: () => Promise.reject(new Error('x')),
      counted: () => Promise.reject(new Error('y')),
    }),
    envelope(intent('AddItemIntent', 'Milch'), { token: 'tok-peter' }),
  );
  assertEquals(said(reply), 'Ich habe Milch auf die Snacklist gesetzt.');
  assertEquals(world.reports.length, 2);
});

Deno.test('rate limit: 30 items a minute per user, then a German answer and nothing added', async () => {
  const world = linkedWorld();
  const thirty = Array.from({ length: 30 }, (_, i) => `Sache${i}`).join(', ');
  const first = await send(
    world.deps(),
    envelope(intent('AddItemIntent', thirty), { token: 'tok-peter' }),
  );
  assertStringIncludes(said(first.reply)!, 'auf die Snacklist gesetzt.');
  assertEquals(world.rows.length, 30);
  const more = await send(
    world.deps(),
    envelope(intent('AddItemIntent', 'Milch'), { token: 'tok-peter' }),
  );
  assertEquals(said(more.reply), speech.rateLimited);
  assertEquals(world.rows.length, 30);
  // Lea has her own allowance.
  const lea = await send(
    world.deps(),
    envelope(intent('AddItemIntent', 'Milch'), { token: 'tok-lea' }),
  );
  assertEquals(said(lea.reply), 'Ich habe Milch auf die Snacklist gesetzt.');
});

Deno.test('a very long utterance: more than 30 items adds 30 and says so; over 1000 chars adds none', async () => {
  const world = linkedWorld();
  const many = Array.from({ length: 35 }, (_, i) => `Ding${i}`).join(' und ');
  const { reply } = await send(
    world.deps(),
    envelope(intent('AddItemIntent', many), { token: 'tok-peter' }),
  );
  assertEquals(world.rows.length, 30);
  assertStringIncludes(said(reply)!, speech.tooMany);
  const huge = 'Milch '.repeat(200);
  const long = await send(
    world.deps(),
    envelope(intent('AddItemIntent', huge), { token: 'tok-lea' }),
  );
  assertEquals(said(long.reply), speech.tooLong);
  assertEquals(world.rows.length, 30);
});

Deno.test('ReadListIntent: open items of the linked household, at most 10, then a count', async () => {
  const world = linkedWorld();
  const read = async (token: string) =>
    said((await send(world.deps(), envelope(intent('ReadListIntent'), { token }))).reply);
  assertEquals(await read('tok-peter'), 'Die Snacklist ist leer.');
  await send(
    world.deps(),
    envelope(intent('AddItemIntent', 'zwei Liter Milch'), { token: 'tok-peter' }),
  );
  assertEquals(await read('tok-peter'), 'Auf der Snacklist steht eine Sache: 2 Liter Milch.');
  await send(
    world.deps(),
    envelope(intent('AddItemIntent', 'Äpfel und Weißwurst'), { token: 'tok-lea' }),
  );
  assertEquals(
    await read('tok-peter'),
    'Auf der Snacklist stehen 3 Sachen: 2 Liter Milch, Äpfel und Weißwurst.',
  );
  assertEquals(await read('tok-max'), 'Die Snacklist ist leer.', 'Max sees only his household');
  const twelve = Array.from({ length: 9 }, (_, i) => `Teil${i}`).join(', ');
  await send(world.deps(), envelope(intent('AddItemIntent', twelve), { token: 'tok-lea' }));
  const long = await read('tok-peter');
  assertEquals(
    long,
    'Auf der Snacklist stehen 12 Sachen: 2 Liter Milch, Äpfel, Weißwurst, ' +
      'Teil0, Teil1, Teil2, Teil3, Teil4, Teil5, Teil6 und 2 weitere.',
  );
  assertEquals(readLimit, 10);
  await send(world.deps(), envelope(intent('AddItemIntent', 'Teil9'), { token: 'tok-lea' }));
  assertStringIncludes((await read('tok-peter'))!, 'Teil6 und 3 weitere.');
});

Deno.test('Launch asks what to add and keeps the session open for the answer', async () => {
  const world = linkedWorld();
  const { reply } = await send(
    world.deps(),
    envelope({ type: 'LaunchRequest' }, { token: 'tok-peter' }),
  );
  assertEquals(said(reply), 'Was soll auf die Liste? Sag zum Beispiel: füge Milch und Eier hinzu.');
  assertEquals(reply.response.shouldEndSession, false);
  assertEquals(
    reply.response.reprompt?.outputSpeech.text,
    'Sag zum Beispiel: füge Milch und Eier hinzu.',
  );
  assertEquals(reply.response.reprompt?.outputSpeech.text, speech.launchReprompt);
  assertEquals(dialogDirectives(reply), []);
});

Deno.test('Help, Stop, Cancel, NavigateHome, SessionEnded and unknown requests', async () => {
  const world = linkedWorld();
  const help = await send(world.deps(), envelope(intent('AMAZON.HelpIntent')));
  assertStringIncludes(said(help.reply)!, 'Snacklist');
  assertEquals(help.reply.response.shouldEndSession, false);
  for (const name of ['AMAZON.StopIntent', 'AMAZON.CancelIntent', 'AMAZON.NavigateHomeIntent']) {
    const { reply } = await send(world.deps(), envelope(intent(name)));
    assertEquals(said(reply), 'Bis bald.');
    assertEquals(reply.response.shouldEndSession, true);
  }
  for (
    const type of ['SessionEndedRequest', 'System.ExceptionEncountered', 'CanFulfillIntentRequest']
  ) {
    const { status, reply } = await send(
      world.deps(),
      envelope({ type, reason: 'USER_INITIATED' }),
    );
    assertEquals(status, 200);
    assertEquals(reply, { version: '1.0', response: {} });
  }
  const unknown = await send(
    world.deps(),
    envelope(intent('SomethingElseIntent'), { token: 'tok-peter' }),
  );
  assertEquals(said(unknown.reply), speech.launch);
  assertEquals(unknown.reply.response.reprompt?.outputSpeech.text, speech.launchReprompt);
  assertEquals(dialogDirectives(unknown.reply), []);
  const get = await createHandler(world.deps())(new Request('http://local/alexa'));
  assertEquals(get.status, 405);
});

Deno.test('the skill name is Snacklist in full in every reply, no Hummlist left (S4)', async () => {
  const { speechEnglish } = await import('./speech_en.ts');
  for (const text of [...Object.values(speech), ...Object.values(speechEnglish)]) {
    assertFalse(/humm/i.test(text), text);
  }
  assertEquals(speech.cardTitle, 'Snacklist');
});

// AC9/AC10 -----------------------------------------------------------------------------------

const KEY = 'phc_testprojectkey0123456789';
const INSTALL = '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f';

function recorder() {
  const sent: { batch: Record<string, unknown>[] }[] = [];
  const fetchImpl = ((_url: string, init?: RequestInit) => {
    sent.push(JSON.parse(String(init?.body)));
    return Promise.resolve(new Response('{}'));
  }) as typeof fetch;
  const t = telemetryFor(
    'alexa',
    { get: (k) => ({ POSTHOG_PROJECT_API_KEY: KEY, POSTHOG_HOST: 'https://eu.i.posthog.com' })[k] },
    fetchImpl,
  );
  return { sent, t };
}

const added = (name: string, alreadyOnList = false): Added => ({
  name,
  quantity: null,
  brand: null,
  properties: null,
  category: 'Kühlregal',
  alreadyOnList,
  similarOnList: [],
});

Deno.test('AC10: with consent, one item_added (source alexa) per new item, no names', async () => {
  const { sent, t } = recorder();
  const subject: AnalyticsSubject = {
    installId: INSTALL,
    internal: false,
    householdId: HH_A,
    role: 'member',
    householdSize: 2,
  };
  assertEquals(countAdds(t, subject, [added('Milch'), added('Weißwurst'), added('Eier', true)]), 2);
  await t.flush();
  const batch = sent[0].batch;
  assertEquals(batch.map((e) => e.event), ['item_added', 'item_added']);
  const props = batch[0].properties as Record<string, unknown>;
  assertEquals(props.source, 'alexa');
  assertEquals(props.input_method, 'assistant');
  assertEquals(props.distinct_id, INSTALL);
  assertEquals(props.actor_role, 'member');
  assertEquals(props.household_size, 2);
  const text = JSON.stringify(sent);
  for (const name of ['Milch', 'Weißwurst', 'Eier', 'Kühlregal']) {
    assertFalse(text.includes(name), `no "${name}" in the events`);
  }
});

Deno.test('AC10: without consent (or a latest no) nothing is counted', async () => {
  const { sent, t } = recorder();
  assertEquals(countAdds(t, null, [added('Milch')]), 0);
  await t.flush();
  assertEquals(sent, []);
});

Deno.test('AC9: an error is reported scrubbed: no item names, tokens or household', async () => {
  const { sent, t } = recorder();
  const world = linkedWorld();
  const handler = createHandler(
    world.deps({
      addItems: () => Promise.reject(new TypeError('cannot add "Weißwurst" for household ' + HH_A)),
      report: (e) => t.exception(e),
    }),
  );
  const res = await handler(
    new Request('http://local/alexa', {
      method: 'POST',
      body: JSON.stringify(envelope(intent('AddItemIntent', 'Weißwurst'), { token: 'tok-peter' })),
    }),
  );
  assertEquals((await res.json()).response.outputSpeech.text, speech.failed);
  await t.flush();
  const [exception] = sent[0].batch;
  assertEquals(exception.event, '$exception');
  const props = exception.properties as Record<string, unknown>;
  assertEquals(props.function_name, 'alexa');
  const text = JSON.stringify(exception);
  for (const secret of ['Weißwurst', 'tok-peter', HH_A, 'amzn1.ask.account']) {
    assertFalse(text.includes(secret), `no "${secret}" in the report`);
  }
});

Deno.test('the server adding nothing (its parser found no item) is "nicht verstanden"', async () => {
  const world = linkedWorld();
  const { reply } = await send(
    world.deps({ addItems: () => Promise.resolve([]) }),
    envelope(intent('AddItemIntent', 'Milch'), { token: 'tok-peter' }),
  );
  assertEquals(said(reply), speech.notUnderstood);
});

Deno.test('a lowercase utterance (as Alexa may hear it) is stored with German capitals', async () => {
  const world = linkedWorld();
  const { reply } = await send(
    world.deps(),
    envelope(
      intent('AddItemIntent', 'milch, zwei liter hafermilch, äpfel und milch ohne laktose'),
      {
        token: 'tok-peter',
      },
    ),
  );
  assertEquals(
    world.rows.map((r) => [r.name, r.quantity]),
    [['Milch', null], ['Hafermilch', '2 l'], ['Äpfel', null], ['Milch ohne Laktose', null]],
  );
  assertEquals(
    said(reply),
    'Ich habe Milch, 2 Liter Hafermilch, Äpfel und Milch ohne Laktose auf die Snacklist gesetzt.',
  );
  // Heard with capitals: left as heard (the Siri splitter capitalizes the first letter only).
  const asHeard = linkedWorld();
  await send(
    asHeard.deps(),
    envelope(intent('AddItemIntent', 'rote Paprika und Milch von der Weide'), {
      token: 'tok-peter',
    }),
  );
  assertEquals(asHeard.rows.map((r) => r.name), ['Rote Paprika', 'Milch von der Weide']);
});

Deno.test('job 32b: a new item with another spelling open is added, and Alexa names the open one', () => {
  const karotten = { ...added('Karotten'), similarOnList: ['Möhren'] };
  assertEquals(
    confirmation([karotten]),
    'Ich habe Karotten auf die Snacklist gesetzt. Schon auf der Snacklist: Möhren.',
  );
  assertEquals(
    confirmation([
      karotten,
      { ...added('Mohrrüben'), similarOnList: ['Möhren'] },
      added('Milch', true),
    ]),
    'Ich habe Karotten und Mohrrüben auf die Snacklist gesetzt. Schon auf der Snacklist: Milch und Möhren.',
  );
  assertEquals(
    confirmation([{ ...added('Karotten'), similarOnList: ['Möhren', 'Gelbe Rüben'] }]),
    'Ich habe Karotten auf die Snacklist gesetzt. Schon auf der Snacklist: Möhren und Gelbe Rüben.',
  );
});

Deno.test('job 68: an open variant that is also an exact duplicate is named once', () => {
  assertEquals(
    confirmation([added('Möhren', true), { ...added('Karotten'), similarOnList: ['Möhren'] }]),
    'Ich habe Karotten auf die Snacklist gesetzt. Schon auf der Snacklist: Möhren.',
  );
  assertEquals(
    confirmation([added('Milch', true), added('Möhren', true)]),
    'Schon auf der Snacklist: Milch und Möhren.',
  );
});

Deno.test('a carrier word Alexa leaves in the slot ("Milch drauf") is not part of the item', async () => {
  const world = linkedWorld();
  const { reply } = await send(
    world.deps(),
    envelope(intent('AddItemIntent', 'Milch und Eier drauf'), { token: 'tok-peter' }),
  );
  assertFalse(said(reply)!.includes('drauf'), said(reply));
  assertEquals(world.rows.map((r) => r.name), ['Milch', 'Eier']);
});

const english = (request: Record<string, unknown>, ask: Ask = {}) =>
  envelope({ ...request, locale: 'en-GB' }, ask);

Deno.test('job 89: a count said after the item is its Menge, in German and English', async () => {
  const world = linkedWorld();
  await send(
    world.deps(),
    envelope(intent('AddItemIntent', 'Gurken zwei drauf'), { token: 'tok-peter' }),
  );
  await send(
    world.deps(),
    english(intent('AddItemIntent', 'cucumbers three'), { token: 'tok-peter' }),
  );
  assertEquals(world.rows.map((r) => [r.name, r.quantity]), [['Gurken', '2'], ['cucumbers', '3']]);
});

Deno.test('English (en-*): an add is split by the English parser and read back in English', async () => {
  const world = linkedWorld();
  const one = await send(
    world.deps(),
    english(intent('AddItemIntent', 'two liters of milk'), { token: 'tok-peter' }),
  );
  assertEquals(said(one.reply), 'I put 2 liters of milk on Snacklist.');
  assertEquals(one.reply.response.card?.content, 'I put 2 liters of milk on Snacklist.');
  const two = await send(
    world.deps(),
    english(intent('AddItemIntent', 'milk and a dozen eggs'), { token: 'tok-peter' }),
  );
  assertEquals(said(two.reply), 'I put 1 dozen eggs on Snacklist. Already on Snacklist: milk.');
  assertEquals(
    world.rows.map((r) => [r.name, r.quantity]),
    [['milk', '2 l'], ['eggs', '1 dozen']],
    'names as heard, like Siri in English',
  );
});

Deno.test('English: launch, help, stop, read, re-prompt and unlinked answer in English', async () => {
  const world = linkedWorld();
  const reply = async (request: Record<string, unknown>, ask: Ask = { token: 'tok-peter' }) =>
    (await send(world.deps(), english(request, ask))).reply;

  const launch = await reply({ type: 'LaunchRequest' });
  assertEquals(
    said(launch),
    'What should go on the list? Say for example: add milk and eggs.',
  );
  assertEquals(
    launch.response.reprompt?.outputSpeech.text,
    'Say for example: add milk and eggs.',
  );
  assertEquals(launch.response.shouldEndSession, false);
  assertEquals(dialogDirectives(launch), []);

  assertStringIncludes(said(await reply(intent('AMAZON.HelpIntent')))!, 'add milk and eggs');
  assertEquals(said(await reply(intent('AMAZON.StopIntent'))), 'Bye for now.');
  assertEquals(said(await reply(intent('ReadListIntent'))), 'Your Snacklist is empty.');
  await reply(intent('AddItemIntent', 'milk and bread'));
  assertEquals(
    said(await reply(intent('ReadListIntent'))),
    'There are 2 things on your Snacklist: milk and bread.',
  );
  const fallback = await reply(intent('AMAZON.FallbackIntent'));
  assertEquals(said(fallback), said(launch));
  assertEquals(
    fallback.response.reprompt?.outputSpeech.text,
    launch.response.reprompt?.outputSpeech.text,
  );
  assertEquals(dialogDirectives(fallback), []);
  const fallbackAgain = await reply(intent('AMAZON.FallbackIntent'), {
    token: 'tok-peter',
    attributes: { retry: 1 },
  });
  assertEquals(said(fallbackAgain), said(launch));
  assertEquals(dialogDirectives(fallbackAgain), []);
  const unlinked = await reply({ type: 'LaunchRequest' }, {});
  assertEquals(
    said(unlinked),
    'Please link your Snacklist account in the Alexa app first. I sent you a card there.',
  );
  assertEquals(unlinked.response.card?.type, 'LinkAccount');
  assertEquals(dialogDirectives(unlinked), []);
});

Deno.test('ReadListIntent: one item past the limit is read, not counted, in German and English', async () => {
  const world = linkedWorld();
  const eleven = Array.from({ length: readLimit + 1 }, (_, i) => `Teil${i}`);
  await send(
    world.deps(),
    envelope(intent('AddItemIntent', eleven.join(', ')), { token: 'tok-peter' }),
  );
  const read = async (request: Record<string, unknown>) =>
    said((await send(world.deps(), request)).reply);
  assertEquals(
    await read(envelope(intent('ReadListIntent'), { token: 'tok-peter' })),
    `Auf der Snacklist stehen 11 Sachen: ${eleven.slice(0, -1).join(', ')} und Teil10.`,
  );
  assertEquals(
    await read(english(intent('ReadListIntent'), { token: 'tok-peter' })),
    `There are 11 things on your Snacklist: ${eleven.slice(0, -1).join(', ')} and Teil10.`,
  );
  await send(world.deps(), envelope(intent('AddItemIntent', 'Teil11'), { token: 'tok-peter' }));
  assertEquals(
    await read(english(intent('ReadListIntent'), { token: 'tok-peter' })),
    `There are 12 things on your Snacklist: ${eleven.slice(0, -1).join(', ')} and 2 more.`,
  );
});

Deno.test('English replies never mention Premium (Alexa is not Premium)', async () => {
  const { speechEnglish } = await import('./speech_en.ts');
  for (const text of Object.values(speechEnglish)) {
    assertFalse(/premium|unlock|buy|subscri/i.test(text), text);
  }
});

Deno.test('a request without a locale, or in de-DE, is German', async () => {
  const world = linkedWorld();
  const bare = envelope({ type: 'LaunchRequest' }, { token: 'tok-peter' });
  delete (bare.request as { locale?: string }).locale;
  assertEquals(said((await send(world.deps(), bare)).reply), speech.launch);
});

Deno.test('de-DE LaunchRequest: the whole response is a valid Alexa answer that keeps the session', async () => {
  const world = linkedWorld();
  const res = await createHandler(world.deps())(
    new Request('http://local/alexa', {
      method: 'POST',
      body: JSON.stringify(envelope({ type: 'LaunchRequest' }, { token: 'tok-peter' })),
    }),
  );
  assertEquals(res.status, 200);
  assertStringIncludes(res.headers.get('content-type') ?? '', 'application/json');
  const raw = await res.text();
  assert(new TextEncoder().encode(raw).length < 24_000, 'Alexa takes at most 24 kB');
  assertEquals(JSON.parse(raw), {
    version: '1.0',
    sessionAttributes: {},
    response: {
      outputSpeech: {
        type: 'PlainText',
        text: 'Was soll auf die Liste? Sag zum Beispiel: füge Milch und Eier hinzu.',
      },
      reprompt: {
        outputSpeech: {
          type: 'PlainText',
          text: 'Sag zum Beispiel: füge Milch und Eier hinzu.',
        },
      },
      shouldEndSession: false,
    },
  });
});

Deno.test('job 74: one request line per request, each reply kind, no personal data', async () => {
  const grant = 'tok-SECRET-4711';
  const alexaUser = 'amzn1.ask.account.SECRETALEXAUSER';
  const world = new World();
  world.link(grant, 'user-SECRET-peter', HH_A, 'session-SECRET-1');
  world.link('tok-SECRET-nohouse', 'user-SECRET-nohouse', null);
  world.link('tok-SECRET-limit', 'user-SECRET-limit', HH_B);
  world.taken.set('user-SECRET-limit', 30);
  world.rows.push({ household: HH_A, name: 'Zahnpasta', quantity: null, addedBy: 'x' });
  world.rows.push({
    household: HH_A,
    name: 'Butter',
    quantity: null,
    addedBy: 'x',
    brand: 'Kerrygold',
  });
  const ask = { token: grant, user: alexaUser };
  const cases: [string, ReplyKind, () => Promise<{ status: number }>, string][] = [
    [
      'link',
      'link',
      () => send(world.deps(), envelope({ type: 'LaunchRequest' })),
      'alexa: LaunchRequest - de-DE linked=false -> link',
    ],
    [
      'revoked',
      'link',
      () => send(world.deps(), envelope(intent('ReadListIntent'), { token: 'tok-SECRET-gone' })),
      'alexa: IntentRequest ReadListIntent de-DE linked=true -> link invalid_token:session_ended',
    ],
    [
      'no household',
      'no-household',
      () =>
        send(world.deps(), envelope({ type: 'LaunchRequest' }, { token: 'tok-SECRET-nohouse' })),
      'alexa: LaunchRequest - de-DE linked=true -> no-household',
    ],
    [
      'launch',
      'launch',
      () => send(world.deps(), envelope({ type: 'LaunchRequest', locale: 'en-GB' }, ask)),
      'alexa: LaunchRequest - en-GB linked=true -> launch',
    ],
    [
      'added',
      'added',
      () =>
        send(world.deps(), envelope(intent('AddItemIntent', 'Kaffeebohnen und Hafermilch'), ask)),
      'alexa: IntentRequest AddItemIntent de-DE linked=true -> added',
    ],
    [
      'ask',
      'ask',
      () => send(world.deps(), envelope(intent('AddItemIntent', 'Butter'), ask)),
      'alexa: IntentRequest AddItemIntent de-DE linked=true -> ask',
    ],
    [
      'read',
      'read',
      () => send(world.deps(), envelope(intent('ReadListIntent'), ask)),
      'alexa: IntentRequest ReadListIntent de-DE linked=true -> read',
    ],
    [
      'help',
      'help',
      () => send(world.deps(), envelope(intent('AMAZON.HelpIntent'), ask)),
      'alexa: IntentRequest AMAZON.HelpIntent de-DE linked=true -> help',
    ],
    [
      'goodbye',
      'goodbye',
      () => send(world.deps(), envelope(intent('AMAZON.StopIntent'))),
      'alexa: IntentRequest AMAZON.StopIntent de-DE linked=false -> goodbye',
    ],
    [
      'reprompt',
      'reprompt',
      () => send(world.deps(), envelope(intent('AMAZON.FallbackIntent'), ask)),
      'alexa: IntentRequest AMAZON.FallbackIntent de-DE linked=true -> reprompt',
    ],
    [
      'not understood',
      'not-understood',
      () =>
        send(
          world.deps(),
          envelope(intent('AddItemIntent', 'äh'), { ...ask, attributes: { retry: 1 } }),
        ),
      'alexa: IntentRequest AddItemIntent de-DE linked=true -> not-understood',
    ],
    [
      'too long',
      'too-long',
      () => send(world.deps(), envelope(intent('AddItemIntent', 'Geheimzutat '.repeat(100)), ask)),
      'alexa: IntentRequest AddItemIntent de-DE linked=true -> too-long',
    ],
    [
      'rate limited',
      'rate-limited',
      () =>
        send(
          world.deps(),
          envelope(intent('AddItemIntent', 'Senf'), { token: 'tok-SECRET-limit' }),
        ),
      'alexa: IntentRequest AddItemIntent de-DE linked=true -> rate-limited',
    ],
    [
      'database down',
      'error',
      () =>
        send(
          world.deps({ listItems: () => Promise.reject(new Error('Zahnpasta timeout')) }),
          envelope(intent('ReadListIntent'), ask),
        ),
      'alexa: IntentRequest ReadListIntent de-DE linked=true -> error',
    ],
    [
      'session ended',
      'empty',
      () =>
        send(
          world.deps(),
          envelope({ type: 'SessionEndedRequest', reason: 'USER_INITIATED' }, ask),
        ),
      'alexa: SessionEndedRequest - de-DE linked=true -> empty',
    ],
    [
      'Alexa reports an error',
      'empty',
      () =>
        send(
          world.deps(),
          envelope({
            type: 'System.ExceptionEncountered',
            error: { type: 'INVALID_RESPONSE', message: 'Zahnpasta' },
          }),
        ),
      'alexa: System.ExceptionEncountered - de-DE linked=false -> empty',
    ],
    [
      'account linked',
      'empty',
      () =>
        send(
          world.deps(),
          envelope({
            type: 'AlexaSkillEvent.SkillAccountLinked',
            locale: undefined,
            body: { accessToken: grant },
          }, { user: alexaUser }),
        ),
      'alexa: AlexaSkillEvent.SkillAccountLinked - - linked=true -> empty',
    ],
    [
      'skill disabled',
      'empty',
      () =>
        send(
          world.deps(),
          envelope({ type: 'AlexaSkillEvent.SkillDisabled', locale: undefined, body: {} }, {
            user: alexaUser,
          }),
        ),
      'alexa: AlexaSkillEvent.SkillDisabled - - linked=false -> empty',
    ],
    [
      'skill event fails',
      'error',
      () =>
        send(
          world.deps({ revoke: () => Promise.reject(new Error(`no row for ${alexaUser}`)) }),
          envelope({ type: 'AlexaSkillEvent.SkillDisabled', locale: undefined, body: {} }, {
            user: alexaUser,
          }),
        ),
      'alexa: AlexaSkillEvent.SkillDisabled - - linked=false -> error',
    ],
    [
      'refused',
      'refused',
      () =>
        send(
          world.deps({ verify: () => Promise.reject(new VerificationError('bad_signature')) }),
          envelope(intent('AddItemIntent', 'Zahnpasta'), ask),
        ),
      'alexa: - - - linked=false -> refused bad_signature',
    ],
    [
      'not a POST',
      'refused',
      async () => await createHandler(world.deps())(new Request('http://local/alexa')),
      'alexa: - - - linked=false -> refused',
    ],
  ];
  for (const [name, , run, line] of cases) {
    const before = world.lines.length;
    await run();
    assertEquals(world.lines.slice(before), [line], name);
  }
  assertEquals(
    new Set(cases.map(([, kind]) => kind)),
    new Set(replyKinds),
    'every reply kind is covered',
  );
  const log = world.lines.join('\n');
  for (
    const secret of [
      grant,
      'tok-SECRET',
      alexaUser,
      'SECRET',
      'user-',
      'session-',
      HH_A,
      HH_B,
      'amzn1',
      'Zahnpasta',
      'Kaffeebohnen',
      'Hafermilch',
      'Geheimzutat',
      'Senf',
      'äh',
    ]
  ) {
    assertFalse(log.includes(secret), `the log names ${secret}`);
  }
  assert(world.rows.some((r) => r.name === 'Kaffeebohnen'), 'the add went through');
});

Deno.test('job 170b: a rejected link logs why, never the token', async () => {
  const token = 'tok-SECRET-eyJhbGciOi';
  const rejections: [AuthError, string][] = [
    [new AuthError('invalid_token', 'jwt expired', 'expired'), 'invalid_token:expired'],
    [new AuthError('invalid_token', `issuer ${token}`, 'issuer'), 'invalid_token:issuer'],
    [new AuthError('invalid_token', 'Kein Alexa-Zugang.', 'not_oauth'), 'invalid_token:not_oauth'],
    [new AuthError('invalid_token', 'Sitzung beendet.'), 'invalid_token'],
    [new AuthError('user_deleted', 'gone'), 'user_deleted'],
  ];
  const world = new World();
  for (const [error, reason] of rejections) {
    const deps = world.deps({ authenticate: () => Promise.reject(error) });
    const { reply } = await send(deps, envelope(intent('ReadListIntent'), { token }));
    assertEquals(reply.response.card, { type: 'LinkAccount' }, reason);
    assertEquals(
      world.lines.at(-1),
      `alexa: IntentRequest ReadListIntent de-DE linked=true -> link ${reason}`,
    );
    await send(
      deps,
      envelope({
        type: 'AlexaSkillEvent.SkillAccountLinked',
        locale: undefined,
        body: { accessToken: token },
      }),
    );
    assertEquals(
      world.lines.at(-1),
      `alexa: AlexaSkillEvent.SkillAccountLinked - - linked=true -> empty ${reason}`,
      'the link event itself says why the new token is no link',
    );
  }
  assertFalse(world.full.join('\n').includes('SECRET'), 'the log names the token');
});

Deno.test('job 74: odd request fields cannot put free text or a second line into the log', async () => {
  const line = await requestLine(
    {
      version: '1.0',
      request: {
        type: 'IntentRequest\nalexa: forged',
        timestamp: '',
        locale: 'de DE',
        intent: { name: 'Füg Milch hinzu' },
      },
    },
    'help',
  );
  assertEquals(line.split('\n').length, 1);
  assertEquals(line.split(' ').length, 15);
  assertFalse(line.includes('Milch hinzu'));
  assert(line.includes(' app=- user=-'), line);
});

const confirmed = (status: 'CONFIRMED' | 'DENIED', items: string) => ({
  type: 'IntentRequest',
  dialogState: 'IN_PROGRESS',
  intent: {
    name: 'AddItemIntent',
    confirmationStatus: status,
    slots: { items: { name: 'items', value: items } },
  },
});

function brandedButter() {
  const world = linkedWorld();
  world.rows.push({
    household: HH_A,
    name: 'Butter',
    quantity: null,
    addedBy: 'peter',
    brand: 'Weihenstephan',
  });
  return world;
}

Deno.test('Q79: a plain name with its branded item open asks one yes/no question', async () => {
  const world = brandedButter();
  const { reply } = await send(
    world.deps(),
    envelope(intent('AddItemIntent', 'Milch und Butter'), { token: 'tok-peter' }),
  );
  const question =
    'Ich habe Milch auf die Snacklist gesetzt. Butter Weihenstephan steht schon auf der Snacklist. ' +
    'Soll ich Butter trotzdem dazuschreiben?';
  assertEquals(said(reply), question);
  assertEquals(reply.response.reprompt?.outputSpeech.text, question);
  assertEquals(reply.response.shouldEndSession, false);
  assertEquals(reply.response.directives, [{
    type: 'Dialog.ConfirmIntent',
    updatedIntent: {
      name: 'AddItemIntent',
      confirmationStatus: 'NONE',
      slots: { items: { name: 'items', value: 'Butter', confirmationStatus: 'NONE' } },
    },
  }]);
  assertEquals(world.rows.map((r) => [r.name, r.brand ?? null]), [
    ['Butter', 'Weihenstephan'],
    ['Milch', null],
  ]);
  assertEquals(world.lines.at(-1), 'alexa: IntentRequest AddItemIntent de-DE linked=true -> ask');
});

Deno.test('Q79: yes adds a second Butter, no adds nothing and says it is there', async () => {
  const world = brandedButter();
  const no = await send(
    world.deps(),
    envelope(confirmed('DENIED', 'Butter'), { token: 'tok-peter', attributes: {} }),
  );
  assertEquals(said(no.reply), 'Schon auf der Snacklist: Butter Weihenstephan.');
  assertEquals(no.reply.response.shouldEndSession, true);
  assertEquals(world.rows.length, 1, 'no: nothing added, nothing changed');
  const yes = await send(
    world.deps(),
    envelope(confirmed('CONFIRMED', 'Butter'), { token: 'tok-peter', attributes: {} }),
  );
  assertEquals(said(yes.reply), 'Ich habe Butter auf die Snacklist gesetzt.');
  assertEquals(world.addOptions.map((o) => o.addVariants ?? false), [false, true]);
  assertEquals(world.rows.map((r) => [r.name, r.brand ?? null]), [
    ['Butter', 'Weihenstephan'],
    ['Butter', null],
  ]);
});

Deno.test('Q79: no answer (the session ends) adds nothing', async () => {
  const world = brandedButter();
  await send(world.deps(), envelope(intent('AddItemIntent', 'Butter'), { token: 'tok-peter' }));
  const ended = await send(
    world.deps(),
    envelope({ type: 'SessionEndedRequest', reason: 'EXCEEDED_MAX_REPROMPTS' }, {
      token: 'tok-peter',
    }),
  );
  assertEquals(ended.status, 200);
  assertEquals(world.rows.length, 1);
});

Deno.test('Q79: English asks the same question in English', async () => {
  const world = brandedButter();
  const { reply } = await send(
    world.deps(),
    english(intent('AddItemIntent', 'butter'), { token: 'tok-peter' }),
  );
  assertEquals(
    said(reply),
    'Butter Weihenstephan is already on Snacklist. Should I add butter anyway?',
  );
  const no = await send(
    world.deps(),
    english(confirmed('DENIED', 'butter'), { token: 'tok-peter', attributes: {} }),
  );
  assertEquals(said(no.reply), 'Already on Snacklist: Butter Weihenstephan.');
});

Deno.test('job 170: the line has the request id end, slot word count, dialog state and timing', async () => {
  const world = new World();
  world.link('tok-peter', 'user-peter', HH_A, 'session-1');
  await send(
    world.deps(),
    envelope(
      {
        ...intent('AddItemIntent', 'Milch und zwei Gurken'),
        requestId: 'amzn1.echo-api.request.0f1e2d3c-aaaa-bbbb-cccc-123456789abc',
      },
      { token: 'tok-peter' },
    ),
  );
  assertMatch(
    world.full.at(-1) ?? '',
    /^alexa: IntentRequest AddItemIntent de-DE linked=true -> added rid=123456789abc slot=4 confirm=NONE ended=- error=- ms=\d+ app=e2e0 user=[0-9a-f]{8}$/,
  );
  await send(
    world.deps(),
    envelope({
      type: 'SessionEndedRequest',
      reason: 'ERROR',
      error: { type: 'INVALID_RESPONSE', message: 'Milch was here' },
    }),
  );
  assertMatch(
    world.full.at(-1) ?? '',
    /^alexa: SessionEndedRequest - de-DE linked=false -> empty rid=1 slot=- confirm=- ended=ERROR error=INVALID_RESPONSE ms=\d+ app=e2e0 user=[0-9a-f]{8} errmsg=other$/,
  );
  const addLine = world.full[0] ?? '';
  assertFalse(addLine.includes('Milch'));
  assertFalse(addLine.includes('Gurken'));
  const endedLine = world.full.at(-1) ?? '';
  assertFalse(endedLine.includes('Milch'));
  assertFalse(endedLine.includes('Gurken'));
});

Deno.test('SessionEndedRequest logs an allowlisted Amazon message, and anything else as other', async () => {
  const known = 'The following directives are not supported: Dialog.ElicitSlot';
  assertEquals(safeErrorMessage(known), known);
  assertEquals(safeErrorMessage(`${known}\n`), known);
  assertEquals(safeErrorMessage(`${known} (slot items)`), known);
  assertEquals(safeErrorMessage(`${known} Milch`), known);

  // Built at runtime: a JWT literal in this file is a gitleaks finding (rule jwt).
  const jwt = ['eyJhbGciOiJIUzI1NiJ9', 'eyJzdWIiOiIxMjM0NTY3ODkwIn0', 'signature'].join('.');
  const amazon = 'Atza|IwEBIjabcdEFGH';
  const blob = 'a'.repeat(32);
  const raw = `${known}\nuser ${jwt} peter@example.com ${amazon} amzn1.ask.account.SECRETUSER ` +
    `token ${blob} say "no"`;
  assertEquals(safeErrorMessage(raw), 'other');
  assertEquals(safeErrorMessage('Milch was here'), 'other');
  assertEquals(safeErrorMessage('Wort '.repeat(60)), 'other');
  assertEquals(safeErrorMessage('x'.repeat(40)), 'other');

  const ended = (message: string, type = 'SessionEndedRequest') =>
    requestLine({
      version: '1.0',
      request: {
        type,
        timestamp: '',
        locale: 'de-DE',
        reason: 'ERROR',
        error: { type: 'INVALID_RESPONSE', message },
      },
    }, 'empty');

  const logged = await ended(known);
  assertEquals(logged.split('\n').length, 1);
  assertEquals(/errmsg="([^"]*)"/.exec(logged)?.[1], known);
  assertFalse(logged.includes('Milch'));
  const withName = await ended(`${known} Milch`);
  assertEquals(/errmsg="([^"]*)"/.exec(withName)?.[1], known);
  assertFalse(withName.includes('Milch'));

  const other = await ended(raw);
  assertEquals(other.split('\n').length, 1);
  assert(other.endsWith(' errmsg=other'), other);
  assertFalse(other.includes('"'));
  assertFalse(other.includes(known));
  assertFalse(other.includes(jwt));
  assertFalse(other.includes('eyJ'));
  assertFalse(other.includes('peter@example.com'));
  assertFalse(other.includes(amazon));
  assertFalse(other.includes('amzn1.ask.account'));
  assertFalse(other.includes(blob));
  assertFalse(other.includes('Milch'));

  const secretOnly = await ended(jwt);
  assert(secretOnly.endsWith(' errmsg=other'), secretOnly);
  assertFalse(secretOnly.includes('eyJ'));
  const exception = await ended('Zahnpasta', 'System.ExceptionEncountered');
  assertFalse(exception.includes('errmsg'));
  assertFalse(exception.includes('Zahnpasta'));
});

Deno.test('the request line names the skill and a hashed user, not the ids', async () => {
  const userId = 'amzn1.ask.account.PETER';
  const world = new World();
  await send(world.deps(), envelope({ type: 'LaunchRequest' }, { user: userId }));
  const line = world.full.at(-1) ?? '';
  const hash = (await alexaUserHash(userId)).slice(0, 8);
  assert(line.includes(` app=${testSkillId.slice(-4)} user=${hash}`), line);
  assertFalse(line.includes(userId));
  assertFalse(line.includes(testSkillId));
  assertFalse(line.includes('amzn1'));
});
