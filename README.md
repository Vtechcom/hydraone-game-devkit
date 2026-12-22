# HydraOne Game Devkit

Tools for building games that run on HydraOne: a CLI, a game template and an agent skill.

**Status: early development, not published yet.** The CLI currently supports only `--help` and `--version`.

## Development

Requires Node.js 22.13 or newer (24 recommended) and pnpm, at the version pinned in `packageManager`.

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm build
node packages/cli/dist/bin.js --help
```

## License

[Apache-2.0](LICENSE)
