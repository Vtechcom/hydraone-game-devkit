/**
 * What the HydraOne portal asks of a release, checked on the user's computer so that a mistake shows
 * before the portal does. These are warnings: the dev host runs such a game as it always has, and a
 * game made with an older template must not stop starting over something that worked.
 */
import { stat } from 'node:fs/promises';
import { join } from 'node:path';

const ASPECTS = ['16:9', '4:3', '1:1', '3:4', '9:16', 'fill'];
const MIN_WIDTH = 280;
const MAX_WIDTH = 1920;
const MAX_NAME = 40;
const MAX_DESCRIPTION = 300;
const MAX_TAGS = 3;
const MAX_PICTURE_BYTES = 1_000_000;
const PICTURE = /\.(webp|png|jpe?g)$/i;
const PICTURES = { icon: '512x512', banner: '1200x630' };

type Fields = Record<string, unknown>;

const fieldsOf = (value: unknown): Fields | undefined =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Fields) : undefined;

/** One warning for every text of `listing.<field>` that the portal would refuse. */
function textProblems(listing: Fields, field: 'name' | 'description', max: number): string[] {
  const texts = Object.entries(fieldsOf(listing[field]) ?? {});
  if (texts.length === 0) return [`"listing.${field}" is missing: give it as { "en": "..." }`];
  const rule = `${field === 'name' ? 'a name' : 'a description'} has 1 to ${max} characters`;
  return texts.flatMap(([language, value]) => {
    const at = `"listing.${field}.${language}"`;
    // The portal drops spaces at both ends before it counts.
    const length = typeof value === 'string' ? value.trim().length : 0;
    if (typeof value !== 'string' || length === 0) return [`${at} is empty: ${rule}`];
    if (length > max) return [`${at} has ${length} characters: ${rule}`];
    if (field === 'description' && value.includes('<')) return [`${at} holds "<", which the portal does not take`];
    return [];
  });
}

/**
 * The icon or the banner, when hydraone.json names one: an address on the game's own origin, such as
 * "/icon.png" for public/icon.png, or a full https address.
 */
async function pictureProblems(listing: Fields, field: keyof typeof PICTURES, directory: string): Promise<string[]> {
  const value = listing[field];
  if (value === undefined) return [];
  const at = `"listing.${field}"`;
  const rule = `a webp, png or jpeg of at most 1 MB (recommended ${PICTURES[field]})`;
  const local = typeof value === 'string' && value.startsWith('/') && !value.startsWith('//');
  if (typeof value !== 'string' || !(local || value.startsWith('https://'))) {
    return [`${at} must be a path of the game such as "/${field}.png", or an https address`];
  }
  const path = value.split(/[?#]/)[0]!;
  if (!PICTURE.test(path)) return [`${at} is "${value}": the portal takes ${rule}`];
  if (!local) return [];
  const file = join(directory, 'public', path);
  const size = await stat(file).then(
    (entry) => entry.size,
    () => undefined,
  );
  if (size === undefined) return [`${at} is "${value}", but public${path} is not there: put ${rule} in it`];
  if (size > MAX_PICTURE_BYTES) return [`public${path} is ${(size / 1_000_000).toFixed(1)} MB: the portal takes ${rule}`];
  return [];
}

/** `directory` is the game's own, where hydraone.json is. */
export async function portalWarnings(manifest: Fields, directory: string): Promise<string[]> {
  const warnings: string[] = [];
  const layout = fieldsOf(manifest.layout) ?? {};
  if (!ASPECTS.includes(String(layout.aspect))) {
    warnings.push(`"layout.aspect" is "${String(layout.aspect)}": the portal takes ${ASPECTS.join(', ')}`);
  }
  const { minWidth } = layout;
  if (!(Number.isInteger(minWidth) && (minWidth as number) >= MIN_WIDTH && (minWidth as number) <= MAX_WIDTH)) {
    warnings.push(
      `"layout.minWidth" is ${String(minWidth)}: the portal takes a whole number from ${MIN_WIDTH} to ${MAX_WIDTH}`,
    );
  }

  const listing = fieldsOf(manifest.listing);
  if (!listing) {
    warnings.push(`"listing" is missing: the portal asks for a name, a description and 1 to ${MAX_TAGS} tags`);
    return warnings;
  }
  warnings.push(...textProblems(listing, 'name', MAX_NAME));
  warnings.push(...textProblems(listing, 'description', MAX_DESCRIPTION));
  const tags = Array.isArray(listing.tags) ? (listing.tags as unknown[]) : [];
  if (tags.length < 1 || tags.length > MAX_TAGS || !tags.every((tag) => typeof tag === 'string' && tag !== '')) {
    warnings.push(`"listing.tags" must be 1 to ${MAX_TAGS} words, such as ["arcade"]`);
  }
  for (const field of ['icon', 'banner'] as const) {
    warnings.push(...(await pictureProblems(listing, field, directory)));
  }
  return warnings;
}
