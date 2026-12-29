# Spec: economy and Hydra

Date: <YYYY-MM-DD>. Status: draft. All amounts are test ADA on Cardano preprod.

## Summary

- Players pay for <turns, called …> and <coins, called …>.
- <Winners get coins | The winner of a versus race gets … test ADA>.
- The studio earns <…>. Template: `payment` | `prizes`.

## 1. What is free, what is paid

| | Free | Paid |
| --- | --- | --- |
| <Playing alone> | <runs a day in the demo> | <1 turn a round> |

## 2. Packs

| Pack | Holds | Price | One costs |
| --- | --- | --- | --- |
| <name> | 5 turns | 2 ADA | 0.4 ADA |
| <name> | 100 coins | 1 ADA | 0.01 ADA |

## 3. Shop

Every item does something that can be seen or felt. An item without an effect is not sold.

| Item | Price in coins | Effect in the game | About how many rounds to earn it |
| --- | --- | --- | --- |
| <name> | <n> | <effect with its number> | <n> |

## 4. Prizes

<Who wins what, for how many drivers. Or: none in ADA.>

| Drivers | Paid in | Prize | Studio |
| --- | --- | --- | --- |
| 2 | 2 ADA | 1.8 ADA | 0.2 ADA |

## 5. What the studio earns

For example, 100 turns and 10 packs of coins sold: <reckoning> = <n> ADA. It depends on how many people play.

## 6. What Hydra does here

| Moment in the game | What happens in the Hydra Head | What the player notices |
| --- | --- | --- |
| Buys a pack | <n> ADA from the player to <the studio | the prize wallet> | Turns are there at once, no fee |
| <Wins a race> | <The prize is paid to the winner> | <The balance goes up> |
| Deposit, withdraw | Between the player's Cardano wallet and the head, by the deposit service | A fee and some minutes for a deposit, no fee for a withdrawal |

## 7. Who is trusted

| Question | Answer |
| --- | --- |
| Who holds the players' money during a round? | <the studio's server | nobody, turns are paid beforehand> |
| Who decides the result? | <the server> |
| Can somebody else check it? | <no | how> |
| Stage of the roadmap | <1 payments | 2 pay out>. Left for later: <…> |

## What a player can lose

<The price of the turns they used. Coins cannot be changed back into ADA.>

## Done when

- `hydraone.json` holds these packs, prices, items and prizes, and `hydraone test` passes.
- <each shop item was bought and its effect seen>
