import { describe, expect, it } from 'vitest';

import { checkNode } from '../src/doctor/checks.js';

describe('the Node.js check of doctor', () => {
  // The limits are not round numbers: see checkNode.
  it.each([
    ['22.13.1', 'fail'],
    ['22.14.0', 'ok'],
    ['23.6.0', 'fail'],
    ['24.0.0', 'ok'],
  ])('rates %s as %s', (version, status) => {
    expect(checkNode(version).status).toBe(status);
  });
});
