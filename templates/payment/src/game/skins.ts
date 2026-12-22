export const DEFAULT_SKIN_COLOR = '#22e6ff';

/** Car colour of each skin id. Add a skin here, in hydraone.json and in text.ts. */
export const SKIN_COLORS: Record<string, string> = {
  'skin-magenta': '#ff2fd0',
};

export const skinColor = (skin: string | null): string =>
  (skin !== null ? SKIN_COLORS[skin] : undefined) ?? DEFAULT_SKIN_COLOR;

/** Paint of the cars that are not yours: bots, and drivers who would look like another car. */
export const RIVAL_COLORS = ['#ffab2e', '#ff4d6d', '#a5e833', '#a98bff'];

/**
 * One colour for each car of a versus race, no two alike. `skins` is indexed by slot and holds
 * the equipped skin of each driver; a slot without a driver is a bot.
 */
export function raceColors(skins: readonly (string | null | undefined)[]): string[] {
  const taken = new Set<string>();
  const spare = () => RIVAL_COLORS.find((color) => !taken.has(color)) ?? DEFAULT_SKIN_COLOR;
  // Drivers choose first, in slot order, so that every screen gives the same car the same paint.
  const colors = skins.map((skin) => {
    if (skin === undefined) return undefined;
    const own = skinColor(skin);
    const color = taken.has(own) ? spare() : own;
    taken.add(color);
    return color;
  });
  return colors.map((color) => {
    if (color !== undefined) return color;
    const next = spare();
    taken.add(next);
    return next;
  });
}
