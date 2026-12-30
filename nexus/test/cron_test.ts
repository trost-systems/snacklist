import { assertEquals, assertStringIncludes } from '@std/assert';

const script = new URL('../scripts/cron.sh', import.meta.url).pathname;

Deno.test('cron.sh refuses scheduled and forced deployments before touching the checkout', async () => {
  for (const force of ['', '1']) {
    const { code, stderr } = await new Deno.Command('bash', {
      args: [script],
      clearEnv: true,
      env: { NEXUS_CLOCK_HOUR: '03', NEXUS_FORCE: force, NEXUS_CHECKOUT: '/nonexistent/nexus-publisher' },
    }).output();
    assertEquals(code, 2);
    assertStringIncludes(
      new TextDecoder().decode(stderr),
      'Direct deployment is disabled. Nexus stays dormant.',
    );
  }
});
