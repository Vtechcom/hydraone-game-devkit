import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { connectHead, parseNodeUrl } from '../src/hexcore/connect.js';

const TOKEN = 'hxn_dGVzdC1vbmx5';
const socket = (host: string, query = `?X-Api-Key=${TOKEN}`) => `ws://${host}/api/heads/3/nodes/0/socket${query}`;

describe('the address copied from Hexcore', () => {
  it('is split into the node URL and the token', () => {
    expect(parseNodeUrl(`  '${socket('localhost:4000')}',\n`)).toEqual({
      nodeUrl: 'ws://127.0.0.1:4000/api/heads/3/nodes/0/socket',
      nodeToken: TOKEN,
      headId: 3,
      nodeIndex: 0,
    });
    expect(parseNodeUrl(socket('[::1]:4000')).nodeUrl).toBe('ws://[::1]:4000/api/heads/3/nodes/0/socket');
  });

  it.each(['example.com', '192.168.1.20:4000', '0.0.0.0:4000', '127.0.0.1.example.com', 'localhost.example.com'])(
    'is refused when it points to %s',
    (host) => {
      expect(() => parseNodeUrl(socket(host))).toThrow('another computer');
    },
  );

  it.each([
    ['?X-Api-Key=YOUR_ACCESS_TOKEN', 'no access token yet'],
    ['', 'no access token yet'],
    ['?X-Api-Key=secret%0Avalue', 'not a Hexcore access token'],
  ])('is refused with the query "%s"', (query, message) => {
    expect(() => parseNodeUrl(socket('localhost:4000', query))).toThrow(message);
  });

  it('is not quoted when it is refused', () => {
    for (const text of [socket('example.com'), `http://localhost:4000/?X-Api-Key=${TOKEN}`, `localhost ${TOKEN}`]) {
      let message = '';
      try {
        parseNodeUrl(text);
      } catch (error) {
        message = (error as Error).message;
      }
      expect(message).not.toBe('');
      expect(message).not.toContain(TOKEN);
    }
  });
});

// A head that is not offline needs a Cardano network, so this one node is a stand-in.
describe('a head that is not offline', () => {
  let server: Server | undefined;

  it('is refused before any key is looked for, and nothing is written', async () => {
    const project = await mkdtemp(join(tmpdir(), 'hydraone-online-'));
    server = createServer((_request, response) => {
      response.setHeader('content-type', 'application/json');
      response.end(JSON.stringify({ tag: 'Open', contents: { headId: 'a1'.repeat(28) } }));
    });
    await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
    try {
      const { port } = server.address() as AddressInfo;
      // The key folder does not exist: reaching for a key would fail with another message.
      await expect(connectHead(project, parseNodeUrl(socket(`127.0.0.1:${port}`)), join(project, 'none'))).rejects.toThrow(
        'not an offline head',
      );
      expect(await readdir(project)).toEqual([]);
    } finally {
      server.close();
      await rm(project, { recursive: true, force: true });
    }
  });
});
