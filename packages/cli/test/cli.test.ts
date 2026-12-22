import { describe, expect, it, vi } from 'vitest';

import packageJson from '../package.json' with { type: 'json' };
import { run } from '../src/cli.js';

function capture() {
  return { log: vi.fn(), error: vi.fn() };
}

describe('hydraone', () => {
  it('handles --version and --help', async () => {
    const output = capture();

    expect(await run(['--version'], output)).toBe(0);
    expect(output.log).toHaveBeenLastCalledWith(packageJson.version);

    expect(await run(['--help'], output)).toBe(0);
    expect(output.log).toHaveBeenLastCalledWith(expect.stringContaining('Usage: hydraone'));
    expect(output.error).not.toHaveBeenCalled();
  });

  it('loads a command file and passes it the remaining arguments', async () => {
    const output = capture();

    expect(await run(['--json', 'head', '--help'], output)).toBe(0);
    expect(output.log).toHaveBeenLastCalledWith(expect.stringContaining('hydraone head'));
  });

  it.each([
    [['publish'], 'not supported yet'],
    [['dev', '--chain', 'demeter'], 'Demeter mode is not supported yet'],
    [['head', 'up', '--chain=demeter'], 'Demeter mode is not supported yet'],
    [['nope'], 'Unknown command'],
    [['toString'], 'Unknown command'],
    [['head', 'sideways'], 'Unknown head command'],
  ])('fails for %j and says what to do next', async (args, message) => {
    const output = capture();

    expect(await run(args, output)).toBe(1);
    expect(output.error).toHaveBeenLastCalledWith(expect.stringContaining(message));
    expect(output.error).toHaveBeenLastCalledWith(expect.stringMatching(/\n.+/));
  });

  it('reports errors as JSON with --json', async () => {
    const output = capture();

    expect(await run(['publish', '--json'], output)).toBe(1);
    const { error } = JSON.parse(output.error.mock.lastCall![0] as string) as {
      error: { message: string; next: string };
    };
    expect(error.message).toContain('not supported yet');
    expect(error.next).toBeTruthy();
  });
});
