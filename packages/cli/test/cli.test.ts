import { describe, expect, it, vi } from 'vitest';

import packageJson from '../package.json' with { type: 'json' };
import { run } from '../src/cli.js';

describe('hydraone', () => {
  it('handles --version and --help', () => {
    const output = { log: vi.fn(), error: vi.fn() };

    expect(run(['--version'], output)).toBe(0);
    expect(output.log).toHaveBeenLastCalledWith(packageJson.version);

    expect(run(['--help'], output)).toBe(0);
    expect(output.log).toHaveBeenLastCalledWith(expect.stringContaining('Usage: hydraone'));
    expect(output.error).not.toHaveBeenCalled();
  });
});
