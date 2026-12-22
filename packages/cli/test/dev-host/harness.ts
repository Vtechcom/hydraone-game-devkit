import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import type { WalletBridgeClient } from '@hydraone-sdk/core';
import type { Frame, Page } from 'playwright';
import type * as DevHostModule from '../../src/dev-host/index.js';

/** Builds the CLI and loads the dev host from `dist`, the way it ships. */
export async function loadBuiltDevHost(): Promise<typeof DevHostModule> {
  const cwd = fileURLToPath(new URL('../../', import.meta.url));
  execFileSync('pnpm', ['run', 'build'], { cwd, stdio: 'pipe' });
  const built = new URL('../../dist/dev-host/index.js', import.meta.url).href;
  return (await import(built)) as typeof DevHostModule;
}

export interface FixtureGame {
  url: string;
  origin: string;
  /** Origins the game accepts as its host; set once the dev host has started. */
  hostOrigins: string[];
  close(): void;
}

/** A game on its own port, using the real `@hydraone-sdk/core`. */
export async function startFixtureGame(): Promise<FixtureGame> {
  const html = await readFile(new URL('./fixtures/game.html', import.meta.url), 'utf8');
  const core = await readFile(fileURLToPath(import.meta.resolve('@hydraone-sdk/core')));

  const server = createServer((request, response) => {
    if (request.url === '/core.js') {
      response.writeHead(200, { 'content-type': 'text/javascript' }).end(core);
      return;
    }
    response
      .writeHead(200, { 'content-type': 'text/html' })
      .end(html.replace('__HOST_ORIGINS__', JSON.stringify(game.hostOrigins)));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://localhost:${(server.address() as AddressInfo).port}`;

  const game: FixtureGame = {
    url: `${origin}/`,
    origin,
    hostOrigins: [],
    close: () => {
      server.close();
      server.closeAllConnections();
    },
  };
  return game;
}

/** The `window` of the fixture game, as seen by code evaluated inside its frame. */
export interface GameWindow {
  client: WalletBridgeClient;
}

/** The game frame inside the dev host page, after it has completed the SDK handshake. */
export async function connectGame(page: Page, game: FixtureGame): Promise<Frame> {
  const element = await page.waitForSelector('#stage iframe');
  const frame = (await element.contentFrame())!;
  await frame.waitForURL(`${game.origin}/**`);
  await frame.waitForFunction(() => 'client' in globalThis);
  await frame.evaluate(() => (globalThis as unknown as GameWindow).client.init());
  return frame;
}
