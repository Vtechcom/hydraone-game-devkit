// How the UI reads the answers of a host that has used up its free allowance of the day.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createApi } from '../../templates/payment/src/platform/api.ts';
import { text } from '../../templates/payment/src/text.ts';

afterEach(() => vi.unstubAllGlobals());

function answering(status: number, body: string): Promise<unknown> {
  vi.stubGlobal('fetch', () => Promise.resolve(new Response(body, { status })));
  return createApi(() => {}).catalog();
}

describe('the daily allowance of the host', () => {
  it('is told apart from a server that does not answer', async () => {
    const usedUp = { code: 'DAILY_LIMIT', message: text.errors.dailyLimit };
    // Cloudflare's error 1027 as JSON, as a page and as a line of text; then the game server's own.
    for (const body of [
      JSON.stringify({ title: 'Error 1027', status: 429, error_code: 1027 }),
      '<h1><span class="cf-error-type">Error</span> <span class="cf-error-code">1027</span></h1>',
      'error code: 1027',
      JSON.stringify({ error: { code: 'DAILY_LIMIT', message: 'Another wording.' } }),
    ]) {
      await expect(answering(429, body), body).rejects.toMatchObject(usedUp);
    }
    for (const body of ['error code: 1042', '<h1>502</h1>', JSON.stringify({ error_code: 1015 })]) {
      await expect(answering(502, body), body).rejects.toMatchObject({ code: 'NETWORK' });
    }
  });
});
