import { assertEquals, assertStringIncludes } from '@std/assert';

const script = new URL('../scripts/publish.sh', import.meta.url).pathname;

async function publish(...args: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  const out = await new Deno.Command('bash', {
    args: [script, ...args],
    clearEnv: true,
  }).output();
  const text = new TextDecoder();
  return { code: out.code, stdout: text.decode(out.stdout), stderr: text.decode(out.stderr) };
}

Deno.test('publish.sh refuses --deploy before building or reading host configuration', async () => {
  const { code, stdout, stderr } = await publish('--deploy');
  assertEquals([code, stdout], [2, '']);
  assertStringIncludes(stderr, 'Direct deployment is disabled. Nexus stays dormant.');
});

Deno.test('publish.sh rejects malformed arguments before it builds', async () => {
  for (const args of [['--deploy', 'extra'], ['--deploy', '--deploy'], ['--bogus'], ['extra', '--deploy']]) {
    const { code, stdout, stderr } = await publish(...args);
    assertEquals([args, code, stdout], [args, 64, '']);
    assertEquals(stderr.trim(), 'usage: publish.sh');
  }
});
