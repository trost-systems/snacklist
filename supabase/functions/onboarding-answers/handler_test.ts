import { assertEquals } from '@std/assert';
import { handler } from './handler.ts';

Deno.test('no caller-selected target, extra fields, free text or public sweep', async () => {
  let touched = false;
  const run = handler(() => {
    touched = true;
    throw new Error('unexpected database access');
  }, { get: () => undefined });
  const proof = crypto.randomUUID();
  for (
    const body of [
      { action: 'withdraw', proof, distinct_id: proof },
      { action: 'withdraw', proof: 'ob-r2:account' },
      { action: 'link', proof, link: proof, account: proof },
      { action: 'capture', proof, household: 'family' },
      { action: 'capture', proof, list_entry: 'milk' },
      { action: 'capture', proof, list_entry: 'typed', invite: 'code' },
    ]
  ) {
    const response = await run(
      new Request('https://example.test/', { method: 'POST', body: JSON.stringify(body) }),
    );
    assertEquals(response.status, 400);
  }
  assertEquals(
    (await run(new Request('https://example.test/sweep', { method: 'POST' }))).status,
    403,
  );
  assertEquals(touched, false);
});
