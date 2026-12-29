# Which kind of Hydra does this idea need?

For every new idea, and for the question "do I need a smart contract?". **The user most likely does not know what a smart contract is, and need not.** Never ask them whether they want one. You find out from what they tell you, decide, and explain your advice in plain words.

## Explain it, if it comes up

> Normally the studio's server decides who won and pays them: players trust the studio. A **smart contract** is a small program on the blockchain that holds the money itself and pays only by rules that were fixed beforehand. Nobody can change its mind, the studio included. That is worth the extra work when people would not want to trust the studio with their money.

Use their own idea as the example. No words such as datum, redeemer or validator here.

## Find out

Answer these for yourself first, from the idea. Ask only what you cannot tell, **at most three questions**, in the words of their game:

| To find out | Ask, for example |
| --- | --- |
| Who puts money in? | "Do players only buy something from you, or do they also put in money that another player can win?" |
| Whose money is it until the end? | "While a round runs, would your players be fine with your studio holding the pot?" |
| How much is at stake? | "Is it about small change, or would somebody be upset to lose it?" |
| Who decides the result? | "If a player says the result was wrong, is your word enough, or should they be able to check it?" |
| Does something have to stay true for years? | "Should somebody who does not know you be able to check it later, without your app?" |
| Do people own things and pass them on? | "Should a player be able to sell or give away an item, also outside your game?" |

## Decide

Take the **first** line that fits. The simplest one that does the job is the right one.

| The idea | Stage of the roadmap | Smart contract | Today |
| --- | --- | --- | --- |
| Players buy from the studio: turns, coins, skins, access | 1 Take payments | No | **Works**, template `payment` |
| The studio pays prizes from what players paid, in small amounts, and the server can decide the result | 2 Pay out | No | **Works** for versus races, template `prizes` |
| Prove that a document or a record was not changed: certificates, tickets, a product's history | 6 Data | Not at first; one when several parties write to the same list | Coming, 0.8.0 |
| Data of many people that changes often and that anybody can check: a public leaderboard, points, votes ([data-on-hydra.md](data-on-hydra.md)) | 6 Data | Yes, one | Coming, 0.8.0 |
| Players own items, trade them, take them along | 3 Tokens and NFTs | No, for owning and giving | Coming, 0.9.0 |
| Two players put money against each other and do not want the studio to hold it | 4 First smart contract | Yes, a small one | Coming, 0.7.0 |
| Every move or draw must be checkable, or many players share one pot by fixed rules | 5 On-chain games | Yes, several | Coming, 0.9.0 |

The stages with an example each: <https://game-devkit.hydraone.app/#roadmap>.

**Signs that no contract is needed**, even if the user asks for one because it sounds better: only the studio is paid; the game would be as good without it; the reason is "because it is blockchain". Say so kindly: a contract is more to write, to test and to have checked, and a mistake in it can lock money for good.

**Signs that one is needed:** money of several people is held together; the studio could gain from a wrong result; the amounts matter to people.

## Give the advice

In this order, in at most ten lines:

1. **What I recommend**, with the reason from their idea: "For your fishing game you need no smart contract: players buy bait from you, and nobody else's money is held."
2. **What players have to trust** with it: "They trust your server to count the fish."
3. **What works today**, and with which template.
4. **What comes later**, with the version, if the idea wants more. Say plainly that it cannot be built with this kit yet. Give no date.
5. **A way to start now**, if the best stage is not there yet: the same game one stage lower. "Start with coins as the prize. When the escrow template is there, the two of you can play for test ADA without me holding it."

Then ask one question: "Does this sound right for your game?" Write the answer into the economy spec: who holds the money, who decides the result, the stage, and what was left for later.

An app that is no game (tickets, certificates, following a product): give the same advice. Payments can be taken from the template `payment`, whose shop and sign-in are not tied to the race; the rest of that template is a game, so say how much would have to be built anew.

## They want to go further today

Nothing forbids it: neither this kit nor HydraOne's shared head stops a studio from using tokens or smart contracts. **There is no guide and no template yet**, so say that you are leaving what this kit has tried, and:

- Build it beside the game, not inside `server/` of a template, and on a head of their own, with test ADA.
- Contracts are written in [Aiken](https://aiken-lang.org), transactions with [Hydra SDK](https://hydrasdk.com/concepts/smart-contracts-in-hydra). Look things up there; do not write a validator from memory.
- Test first that nobody can take what is not theirs, and that there is always a way to get the funds back.
- **A token minted inside a head cannot leave it.** On HydraOne's shared head, which by today's policy stays open for good, it lives on in the head only. On a head that will be closed one day, one that was not burned keeps the head from being paid out ([Hydra documentation](https://hydra.family/head-protocol/docs/known-issues)). For something people should own outside the game, mint on layer 1.
- The history inside a head is not kept on layer 1. What has to be proved in years goes to layer 1 itself. For data of many people read [data-on-hydra.md](data-on-hydra.md) first: one output for each user is the mistake that costs most.
- Never call it safe. Only an audit by somebody else says something about that.
