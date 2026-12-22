export const DEFAULT_SKIN_COLOR = '#22e6ff';

/** Car colour of each skin id. Add a skin here, in hydraone.json and in text.ts. */
export const SKIN_COLORS: Record<string, string> = {
  'skin-magenta': '#ff2fd0',
};

export const skinColor = (skin: string | null): string =>
  (skin !== null ? SKIN_COLORS[skin] : undefined) ?? DEFAULT_SKIN_COLOR;
