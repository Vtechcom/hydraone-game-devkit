// Every piece of text that belongs to the game itself. Platform screens use ../text.ts.

export const gameText = {
  title: 'Neon Racer Arena',
  tagline: 'Dodge, grab coins and beat three rivals to the finish.',
  howToPlay: 'Arrow keys, swipe, or tap a side of the screen to change lanes. A crash slows you down.',
  canvasLabel: 'Race track. Use the left and right arrow keys to change lanes.',
  go: 'GO!',
  place: (place: number, cars: number) => `${ordinal(place)} of ${cars}`,
  ordinal: (place: number) => ordinal(place),
  /** The place on the sign over the race: the number is drawn large beside these two. */
  ordinalSuffix: (place: number) => ordinal(place).slice(String(place).length).toUpperCase(),
  ofCars: (cars: number) => `of ${cars}`,
  metres: (distance: number | string) => `${distance} m`,
  finishLine: 'FINISH',
  /** In the race order, for a car that has crossed the line. */
  done: 'Finished',
  soundOn: 'Turn sound on',
  soundOff: 'Mute sound',
  coinsUp: (count: number) => `+${count}`,
  shields: (count: number) => `Shield ${count}`,
  finished: 'Finish!',
  timeUp: 'Time is up',

  // Versus races.
  versusHowToPlay:
    'Same car for everyone. Drive over an item to take it: boost and shield work at once, oil is dropped with the space bar or the button and slows the next car that drives over it.',
  items: { boost: 'Boost', shield: 'Shield', oil: 'Oil' },
  you: 'YOU',
  /** The name tag over a car of a versus race. */
  tag: (place: number, name: string) => `${place} ${name}`,
  dropOil: 'Drop oil',
  noOil: 'No oil',
};

/** Shop items the game gives an effect to, by id. */
export const itemText: Record<string, { name: string; description: string }> = {
  'speed-1': { name: 'Turbo engine', description: 'Top speed up by 8%.' },
  'grip-1': { name: 'Grip tyres', description: 'Faster lane changes and quicker recovery after a crash.' },
  'shield-1': { name: 'Shield', description: 'Absorbs the first two crashes of every race.' },
  'skin-magenta': { name: 'Magenta skin', description: 'A magenta paint job.' },
  default: { name: 'Classic cyan', description: 'The paint every driver starts with.' },
};

function ordinal(n: number): string {
  return `${n}${['st', 'nd', 'rd'][n - 1] ?? 'th'}`;
}
