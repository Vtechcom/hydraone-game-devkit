// What the dev host says about hydraone.json: what the portal would refuse is warned about, and only
// what never ran is an error.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterAll, describe, expect, it } from 'vitest';

import { loadManifest } from '../src/dev-host/manifest.js';

const template = fileURLToPath(new URL('../../../templates/payment/', import.meta.url));
const shipped = () => JSON.parse(readFileSync(join(template, 'hydraone.json'), 'utf8')) as Record<string, unknown>;

const game = mkdtempSync(join(tmpdir(), 'manifest-test-'));
mkdirSync(join(game, 'public'));
writeFileSync(join(game, 'public', 'large.png'), Buffer.alloc(1_000_001));
afterAll(() => rmSync(game, { recursive: true, force: true }));

function load(changes: Record<string, unknown>) {
  const file = join(game, 'hydraone.json');
  writeFileSync(file, JSON.stringify({ ...shipped(), ...changes }));
  return loadManifest(file);
}

describe('hydraone.json', () => {
  it('of the template has nothing the portal would refuse, pictures included', async () => {
    expect((await loadManifest(join(template, 'hydraone.json'))).warnings).toEqual([]);
  });

  it('warns about what ran before and the portal would refuse, saying what is allowed', async () => {
    const { warnings } = await load({
      layout: { aspect: '21:9', minWidth: 200.5, mobile: true },
      listing: {
        name: { en: 'x'.repeat(41) },
        description: { en: 'Fast <3', vi: '' },
        tags: [],
        icon: '/large.png',
        banner: '/banner.gif',
      },
    });
    expect(warnings).toEqual([
      '"layout.aspect" is "21:9": the portal takes 16:9, 4:3, 1:1, 3:4, 9:16, fill',
      '"layout.minWidth" is 200.5: the portal takes a whole number from 280 to 1920',
      '"listing.name.en" has 41 characters: a name has 1 to 40 characters',
      '"listing.description.en" holds "<", which the portal does not take',
      '"listing.description.vi" is empty: a description has 1 to 300 characters',
      '"listing.tags" must be 1 to 3 words, such as ["arcade"]',
      'public/large.png is 1.0 MB: the portal takes a webp, png or jpeg of at most 1 MB (recommended 512x512)',
      '"listing.banner" is "/banner.gif": the portal takes a webp, png or jpeg of at most 1 MB (recommended 1200x630)',
    ]);
  });

  it('still starts a game of an older template, which names no pictures', async () => {
    const { listing } = shipped() as { listing: Record<string, unknown> };
    delete listing.icon;
    delete listing.banner;
    expect((await load({ listing })).warnings).toEqual([]);
  });

  it('refuses a sandbox without scripts, in which no game runs', async () => {
    await expect(load({ sandbox: ['allow-same-origin'] })).rejects.toThrow('"sandbox" must contain "allow-scripts"');
  });
});
