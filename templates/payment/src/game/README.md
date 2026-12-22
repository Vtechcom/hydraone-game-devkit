# src/game

The gameplay: a top-down lane racer. You can replace all of it by editing only this folder, as long as `index.ts` keeps its exports.

## Contract

`index.ts`:

- `playRun(container, { upgrades, skin }, signal?)` draws one run inside `container` and resolves with `{ score, coins }`. It reads input itself and rejects with an `AbortError` when `signal` aborts. Both numbers are non-negative integers.
- `itemInfo(id)` returns `{ name, description, color? }` for a shop item id from `hydraone.json`, or for `default` (no skin). An unknown id must still return something.
- `gameText.title` and `gameText.tagline` for the lobby, and `gameText.howToPlay`.

Upgrades are the ids the player owns and `skin` is the equipped one. Prices, turns and coins are decided by the server: a run only reports what happened, and the server caps the coins at `maxCoinsPerRun`.

## Files

| File | Contents |
| --- | --- |
| `sim.ts` | The race rules. Deterministic and free of DOM access, so a server can replay it |
| `render.ts` | Canvas drawing, no images |
| `input.ts` | Arrow keys, swipe and tap |
| `skins.ts` | Car colour per skin id |
| `text.ts` | Every string the game shows |

When you change `sim.ts`, keep it deterministic: take randomness from the seed, count time in ticks, and avoid `Math.random`, `Date` and functions such as `Math.sin` whose precision differs between engines.
