import { at, box, burst, C, coin, dot, eyes, ground, line, many, moon, OUTLINE, oval, shape, sky, stars, way } from './kit.ts';

export const movement = {
  /* A delivery scooter between parked vans, in the rain. */
  'lane-dodge': [
    sky('#1b2342'),
    line('M0 54H320M0 107H320', C.white, 3, 'stroke-dasharray="20 16" opacity=".55"'),
    many([[214, 10], [128, 117], [262, 63]] as const, ([x, y]) =>
      box(x, y, 62, 34, '#dfe5f5', 7) + box(x + 6, y + 5, 11, 24, '#0b1330', 3) + box(x + 24, y + 5, 32, 24, '#b9c3e0', 3) + dot(x + 2, y + 6, 2.5, C.sign) + dot(x + 2, y + 28, 2.5, C.sign),
    ),
    way('M112 80C150 80 160 34 196 34', C.cyan),
    coin(176, 81, 8),
    coin(200, 81, 8),
    at(84, 80, box(-34, -9, 22, 18, C.magenta, 3) + box(-14, -5, 34, 10, C.cyan, 5) + line('M15-11V11', C.white, 4) + dot(1, 0, 8, C.cream) + dot(1, 0, 6, C.amber) + dot(23, 0, 3, C.sign)),
    line('M30 14l-6 14M70 30l-6 14M150 8l-6 14M116 60l-6 14M40 118l-6 14M94 132l-6 14M210 120l-6 14M290 116l-6 14M300 34l-6 14M184 58l-6 14', '#9fc4ff', 2, 'opacity=".6"'),
  ].join(''),

  /* A paper lantern between bamboo poles at night. */
  'flap-through-gaps': [
    sky('#141a3c'),
    stars([[24, 24], [70, 50], [130, 18], [200, 40], [286, 26], [160, 74]]),
    moon(284, 34, 14),
    /* Slim stems in pairs, with joints and leaves. */
    many([[106, 0, 48], [122, 0, 40], [106, 108, 52], [122, 100, 60], [208, 0, 72], [224, 0, 62], [208, 134, 26], [224, 126, 34]] as const, ([x, y, h]) =>
      box(x, y, 9, h, '#8a9a3c', 3) + box(x + 2, y, 2, h, '#c9d67a', 1) + many(Array.from({ length: Math.floor(h / 18) }, (_, n) => (y ? y + 9 + n * 18 : h - 9 - n * 18)), (joint) => line(`M${x - 0.5} ${joint}h10`, '#58662a', 2.5)),
    ),
    many([[131, 40, 1], [105, 108, -1], [233, 62, 1], [207, 134, -1], [131, 104, 1]] as const, ([x, y, side]) => shape(`M${x} ${y}q${side * 12}-9 ${side * 24} 2q${side * -13} 5 ${side * -24}-2z`, '#6f9a3a')),
    way('M14 104C36 52 50 60 62 76S100 72 122 76s60 44 84 28', C.sign),
    at(62, 74, dot(0, 0, 26, C.amber, 'opacity=".25"') + line('M0-20v-6', C.cream, 2) + shape('M-13-14Q-20 0-13 14H13Q20 0 13-14Z', '#ff6b3d', OUTLINE) + line('M-6-14Q-9 0-6 14M6-14Q9 0 6 14', '#ffc18a', 2) + box(-9, -19, 18, 6, C.sign, 2) + box(-9, 13, 18, 5, C.sign, 2) + line('M0 18v9', C.red, 3)),
  ].join(''),

  /* A fox over the roofs, past chimneys. */
  'run-and-jump': [
    sky('#3a2a5c'),
    oval(250, 58, 34, 34, '#ff9a5a', 'opacity=".9"'),
    shape('M0 122V96l40-20 40 20h14V70h20v52z', '#231a40'),
    shape('M0 160v-32h92v32z', '#7a3148') + line('M0 128h92', '#c2566f', 6),
    shape('M150 160v-32h78v32z', '#7a3148') + line('M150 128h78', '#c2566f', 6) + box(192, 100, 18, 28, '#4a2434', 2) + box(188, 96, 26, 7, '#c2566f', 2),
    shape('M270 160v-44h50v44z', '#7a3148') + line('M270 116h50', '#c2566f', 6),
    way('M40 116C70 40 140 36 168 112', C.sign),
    at(112, 54, shape('M-22 4Q-44-10-46 10-36 18-20 12Z', C.amber, OUTLINE) + shape('M-46 10q-2-10 7-10 1 8-2 14z', C.white) + oval(-4, 6, 20, 11, C.amber, OUTLINE) + line('M-16 14l-8 8M8 15l12 6', C.amber, 6) + shape('M8-4l2-16 8 7 8-6 3 14 10 7-12 6Q12 10 8-4Z', C.amber, OUTLINE) + dot(24, -2, 2, C.night) + dot(38, 2, 2.4, C.night)),
    coin(196, 74, 8),
    coin(218, 74, 8),
  ].join(''),

  /* A frog up a well, the water rising below. */
  'wall-jump-climb': [
    sky('#0d1b2e'),
    dot(160, -8, 62, '#8fd3ff', 'opacity=".5"'),
    many([0, 1, 2, 3, 4], (r) => box(0, r * 32, 92, 29, r % 2 ? '#3d4a6b' : '#475679', 4) + box(228, r * 32, 92, 29, r % 2 ? '#475679' : '#3d4a6b', 4) + line(`M${r % 2 ? 40 : 58} ${r * 32}v29M${r % 2 ? 284 : 264} ${r * 32}v29`, '#2b3552', 3)),
    shape('M92 40l16 6-16 6zM228 92l-16 6 16 6z', C.red),
    shape('M92 132q17-9 34 0t34 0 34 0 34 0v28H92z', '#1fa3d8') + line('M92 132q17-9 34 0t34 0 34 0 34 0', '#9fe6ff', 3),
    way('M108 116Q160 96 212 70Q170 52 138 44', C.sign),
    at(134, 40, line('M-8 8l-20 10M10 10l-6 16', '#6fc43a', 7) + oval(0, 0, 19, 13, '#7ed63f', `transform="rotate(-24)" ${OUTLINE}`) + oval(3, 5, 11, 6, '#d8f5a8', 'transform="rotate(-24)"') + eyes(6, -13, 14, 5, [0, -1.5])),
  ].join(''),

  /* A train that picks up wagons of fruit. */
  'growing-snake': [
    sky('#173a34'),
    many([0, 1, 2, 3, 4, 5, 6, 7], (c) => many([0, 1, 2, 3], (r) => ((c + r) % 2 ? box(c * 40, r * 40, 40, 40, '#1b443c', 0) : ''))),
    line('M60 20V100H180V60H238', '#0e2622', 20) + line('M60 20V100H180V60H238', '#8a6a4a', 14, 'stroke-dasharray="4 6" stroke-linecap="butt"'),
    many([[60, 34, C.magenta], [60, 68, C.sign], [66, 100, C.lime], [102, 100, C.magenta], [138, 100, C.amber], [178, 94, C.sign]] as const, ([x, y, c]) => box(x - 14, y - 12, 28, 24, '#dfe5f5', 5, OUTLINE) + dot(x - 5, y, 5, c) + dot(x + 5, y - 1, 5, c)),
    at(206, 60, box(-20, -14, 42, 28, C.cyan, 7, OUTLINE) + box(-14, -9, 14, 18, '#0b1330', 3) + dot(12, 0, 6, C.night) + dot(12, 0, 3, C.white) + shape('M22-10l10 10-10 10z', C.red)),
    dot(284, 60, 11, C.red) + line('M284 50q2-8 9-9', C.lime, 4),
    way('M242 60H268', C.white),
  ].join(''),

  /* A lighthouse keeper against a swarm of crabs. */
  'survive-the-swarm': [
    sky(C.sea),
    oval(160, 86, 122, 66, '#e2c48a') + oval(160, 82, 108, 56, '#f0d8a4'),
    dot(160, 80, 50, C.sign, 'opacity=".22"') + line('M160 34a46 46 0 1 1-46 46', C.sign, 3, 'stroke-dasharray="6 8"'),
    many([[54, 34], [40, 96], [92, 134], [168, 146], [248, 128], [284, 78], [246, 26], [116, 22], [186, 16]] as const, ([x, y]) =>
      line(`M${x - 11} ${y + 3}l-6 6M${x + 11} ${y + 3}l6 6M${x - 10} ${y - 4}l-7-7M${x + 10} ${y - 4}l7-7`, '#b51f2d', 3) + oval(x, y, 12, 8, C.red, OUTLINE) + eyes(x, y - 6, 7, 2.6, [0, 0.8]),
    ),
    burst(214, 58, 13) + line('M176 72l24-9', C.sign, 4),
    at(160, 80, box(-10, -4, 20, 24, '#24508f', 6, OUTLINE) + dot(0, -12, 9, C.cream, OUTLINE) + shape('M-11-13a11 9 0 0 1 22 0z', C.sign, OUTLINE) + box(8, -3, 13, 6, C.white, 2)),
  ].join(''),
};
