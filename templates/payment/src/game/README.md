# src/game

The gameplay: a top-down lane racer. You can replace all of it by editing only this folder, as long as `index.ts` keeps its exports.

## Contract

`index.ts`:

- `playRun(container, { upgrades, skin }, signal?)` draws one run inside `container` and resolves with `{ score, coins, place?, cars? }`. It reads input itself and rejects with an `AbortError` when `signal` aborts. `score` and `coins` are non-negative integers; `place` (from 1) and `cars` are shown on the result screen when given.
- `itemArt(id)` returns a canvas with the picture of a shop item id, of `default` (no skin), or of a pack kind (`turns`, `coins`). An unknown id must still return something.
- `soundButton()` returns the mute button. It has the class `sound` so that the page can place it.
- `lobbyScene(skin)` returns a canvas for the Race tab and the sign-in screen. The page sizes it with CSS and may replace it at any time, so it must stop its own animation once it is no longer connected.
- `itemInfo(id)` returns `{ name, description, color? }` for a shop item id from `hydraone.json`, or for `default` (no skin). An unknown id must still return something.
- `gameText.title` and `gameText.tagline` for the lobby, and `gameText.howToPlay`.

Upgrades are the ids the player owns and `skin` is the equipped one. Prices, turns and coins are decided by the server: a run only reports what happened, and the server caps the coins at `maxCoinsPerRun`.

## Versus

The Versus tab (`../match/`) and the game server (`../../server/match/`) run the same race for up to four cars:

- `versus.ts`: the rules of that race, built on the track of `sim.ts`. Cars are solid and crash into each other. The items boost, shield and oil go to the first car to reach them, open after a short wait, and a car holds one of each kind. Oil works half a second after it is dropped. The speed rises from 30 to 70. The server decides the result with it and the browser predicts it, so it must stay deterministic too, and it cannot import anything with DOM access.
- `render.ts` draws one driver's view of it, `input.ts` adds the space bar for dropping oil.
- Each driver has a name: their own choice, or one the server makes from their address (`../../server/match/names.ts`). The race shows it with the live place over every car and in the race order.

Upgrades do not count there. Change `versus.ts` together with `sim.ts` when you change how a car drives or what lies on the track.

## Files

| File | Contents |
| --- | --- |
| `sim.ts` | The race rules. Deterministic and free of DOM access, so a server can replay it |
| `versus.ts` | The rules of a versus race. Deterministic and free of DOM access |
| `render.ts` | Puts one frame together from the files below |
| `art.ts` | Cars, coins, barriers, items and oil, drawn in code and cached |
| `road.ts` | The night city, the road and what is painted on it; also where things are on the canvas |
| `lobby.ts` | The rolling picture of the car on the Race tab |
| `items.ts` | The pictures of the shop, the garage and the packs |
| `hud.ts` | Signs, route to the finish, race order, name tags and the countdown |
| `effects.ts` | Sparks, pop-ups and the jolt of a crash, read off what changed between frames |
| `sound.ts` | Synthesised sounds and the mute button. Silent until the player touches the page |
| `input.ts` | Arrow keys, swipe and tap; space bar in a versus race |
| `skins.ts` | Car colour per skin id, and how the cars of a versus race stay apart |
| `text.ts` | Every string the game shows |

## Looks

There are no image files: to change how something looks, change its paint function in `art.ts` or `road.ts`. Sizes follow the rules (`CAR_LENGTH`, `OBSTACLE_LENGTH` and `COIN_LENGTH` of `sim.ts`), so a new picture does not move what can be hit. The font is in `../assets/`; list any file you add in `../assets/ASSETS.md`. When the player asked for less motion (`calm()`), nothing shakes or flashes.

When you change `sim.ts`, keep it deterministic: take randomness from the seed, count time in ticks, and avoid `Math.random`, `Date` and functions such as `Math.sin` whose precision differs between engines.
