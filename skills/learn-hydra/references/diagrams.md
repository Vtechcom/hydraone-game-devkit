# The seven pictures

One lesson per message. Each has its two sentences, the picture in two forms (Mermaid, or plain text for a terminal) and one question. Use one form, not both. Translate the words for the user; keep the shapes, the numbers and the Hydra words (Init, Open, Close, Fanout, snapshot, head, node).

Facts are for hydra-node 2.x, checked against 2.4.2 on 2026-12-23.

Same colour, same thing in the Mermaid pictures: blue is the ledger, green the head and its nodes, yellow money, pink a player.

## 1. Why a head

Cardano is a public ledger that everyone shares: a new block about every 20 seconds, and a fee for every transaction. A Hydra Head is a fast lane beside it.

```mermaid
flowchart TB
  subgraph L["Ledger (Cardano, L1): fee every time"]
    direction LR
    A(["You pay"]) -- "wait for the next block, about 20 s" --> B["In a block"]
  end
  subgraph H["Hydra Head: no L1 fee"]
    direction LR
    C(["You pay"]) -- "the nodes sign" --> D["Done, at once"]
  end
  L ~~~ H
  style L fill:#ffffff,stroke:#3142b8,color:#141a2e
  style H fill:#ffffff,stroke:#0a6754,color:#141a2e
  classDef ledger fill:#e4e7fc,stroke:#3142b8,color:#141a2e
  classDef hydra fill:#d8f1e9,stroke:#0a6754,color:#141a2e
  classDef money fill:#fff0cc,stroke:#7a5100,color:#141a2e
  class B ledger
  class D hydra
  class A,C money
```

```text
LEDGER (fee every time)
  pay o------------- wait, about 20 s -------------> [block] done

HEAD (no L1 fee)
  pay o> done   pay o> done   pay o> done   pay o> done   ...
```

Question: on the ledger, what do you wait for after you pay? (The next block.)

## 2. What a head is

A private table beside the ledger, run by its parties, one node each. Money goes in, moves at once, and goes back; HydraOne's local head has one node, so players trust whoever runs it.

```mermaid
flowchart TB
  L["Ledger (Cardano, L1)"]
  subgraph H["Head: a private table"]
    direction LR
    P1(("Player")) <-- "2. money moves at once" --> N["One node"] <--> P2(("Player"))
  end
  L -- "1. money goes in (deposit)" --> H
  H -- "3. money goes back" --> L
  style H fill:#ffffff,stroke:#0a6754,color:#141a2e
  classDef ledger fill:#e4e7fc,stroke:#3142b8,color:#141a2e
  classDef hydra fill:#d8f1e9,stroke:#0a6754,color:#141a2e
  classDef player fill:#fce1ec,stroke:#a81e58,color:#141a2e
  class L ledger
  class N hydra
  class P1,P2 player
```

```text
      LEDGER  [block]-[block]-[block]-[block]
                |                        ^
      1. money  |                        |  3. money
         goes in v                       |     goes back
              +------------- HEAD -------------+
              |  player  <-- 2. at once -->  player
              |              [node]          |
              +------------------------------+
  One node (HydraOne's local head): players trust its operator.
```

Question: with one node, who do the players have to trust? (Whoever runs the node.)

## 3. Money comes in pieces (UTxO)

The ledger keeps no balance, only pieces of money (UTxO), like banknotes. Paying uses up a whole piece and gives you change.

```mermaid
flowchart LR
  A(("10 ADA<br/>your piece")) -- "pay 2, the piece is used up" --> T["payment"]
  T --> B(("2 ADA<br/>to the studio"))
  T --> C(("8 ADA<br/>back to you"))
  classDef money fill:#fff0cc,stroke:#7a5100,color:#141a2e
  class A,B,C money
```

```text
  (10 ADA) --- pay 2 --->  (2 ADA)  to the game studio
   yours                   (8 ADA)  back to you
  The 10 is gone. In this head there is no fee: 10 = 2 + 8.
```

Question: you have one piece of 10 ADA and pay 3. What comes back to you? (A new piece of 7 ADA, inside a head with no fee.)

## 4. The life of a head

A head opens, takes payments, closes, and pays everyone out on the ledger. In 2.x it is open as soon as Init is confirmed: nobody puts money in first.

```mermaid
flowchart TB
  I["Init<br/>a ledger transaction"] -- "confirmed" --> O["Open<br/>payments, deposit, withdraw"]
  O -- "Close" --> C["Closed<br/>the latest signed snapshot is on the ledger"]
  C --> W["Contestation period<br/>a newer snapshot can still be shown"]
  W -- "period over" --> F["Fanout<br/>everyone is paid on the ledger"]
  classDef ledger fill:#e4e7fc,stroke:#3142b8,color:#141a2e
  classDef hydra fill:#d8f1e9,stroke:#0a6754,color:#141a2e
  class I,C,W,F ledger
  class O hydra
```

```text
 Init ----> OPEN ----> Close ----> wait ----------> Fanout ----> over
            |  ^       latest      (contestation    everyone is
            |  |       signed      period): a       paid on the
            +--+       snapshot    newer snapshot   ledger
        payments,      goes to     can still be
        deposit,       the ledger  shown
        withdraw
```

What the user sees, in the node's messages:

| Stage | Message |
| --- | --- |
| Init confirmed, head open | `HeadIsOpen` |
| Money deposited while open | `CommitFinalized` |
| Money withdrawn while open | `DecommitFinalized` |
| Close | `HeadIsClosed` |
| Contestation period over | `ReadyToFanout` |
| Fanout | `HeadIsFinalized` |

Init, deposit, withdraw, Close and Fanout are ledger transactions: each takes time and a fee. Init takes about a minute on preprod.

Question: which step pays everyone out on the ledger? (Fanout.)

## 5. One purchase in a game

The player signs, the game server sends, and the nodes sign a snapshot. Only then are the turns added.

```mermaid
sequenceDiagram
  actor P as Player
  participant S as Game server
  participant N as Node (head)
  S->>P: a payment of 2 ADA to sign
  P->>S: signed
  S->>N: send it
  N->>N: every node signs a snapshot
  N->>S: SnapshotConfirmed
  S->>P: +5 turns
```

```text
  PLAYER                 GAME SERVER                NODE (head)
    |<-- 2 ADA payment -----|                           |
    |--- signed ----------->|                           |
    |                       |--- send ----------------->|
    |                       |                           | nodes sign
    |                       |<-- snapshot confirmed ----| a snapshot
    |<-- +5 turns ----------|                           |
```

Question: when does the server add the turns? (After the snapshot is confirmed.)

## 6. Offline head or preprod head

Offline is a practice table with test money already on it. Preprod is Cardano's test network, where you wait and pay fees in test ADA.

```mermaid
flowchart TB
  subgraph O["Offline head: no ledger behind it"]
    direction LR
    M(("20,000 test ADA<br/>already inside")) --> N1["Node: pay at once,<br/>no fee"]
  end
  subgraph P["Preprod head (not in the devkit yet)"]
    direction LR
    L["Ledger"] -- "deposit: minutes, and a fee" --> N2["Node"]
  end
  O ~~~ P
  style O fill:#ffffff,stroke:#0a6754,color:#141a2e
  style P fill:#ffffff,stroke:#3142b8,color:#141a2e
  classDef ledger fill:#e4e7fc,stroke:#3142b8,color:#141a2e
  classDef hydra fill:#d8f1e9,stroke:#0a6754,color:#141a2e
  classDef money fill:#fff0cc,stroke:#7a5100,color:#141a2e
  class L ledger
  class N1,N2 hydra
  class M money
```

```text
  OFFLINE                          PREPROD (not in the devkit yet)
  no ledger behind it              [ledger]
  +-----------------+                 | deposit: minutes + fee
  | 20,000 test ADA |                 v
  | already inside  |              +-----------------+
  | no fee, no wait |              |      head       |
  +-----------------+              +-----------------+
  no deposit, withdraw, Close      studio pays per player deposit
```

On preprod the studio would pay about 0.78 ADA for each player deposit (measured on 2026-12-22). The devkit cannot use a preprod head or make deposits yet. An offline head has no deposit or withdrawal, and `Close` does nothing on it.

Question: where does the money of an offline head come from? (It is test ADA that is there from the start.)

## 7. Who does what in the devkit

You use two tools, `hydraone` and Hexcore. Your game talks to its server, and the server talks to the head's node.

```mermaid
flowchart TB
  C["hydraone CLI"] -. "copies the template, connects, tests" .-> G["Game<br/>(player's browser)"]
  G <--> S["Game server"]
  S <--> N["Node in the head<br/>(hydra-node)"]
  X["Hexcore"] -. "creates and starts" .-> N
  classDef hydra fill:#d8f1e9,stroke:#0a6754,color:#141a2e
  class N hydra
```

```text
   hydraone (command line)                    Hexcore (in a browser)
   copies the template,                       creates and starts
   connects, tests                            the node
        |                                          |
        v                                          v
      GAME  <------->  GAME SERVER  <------->  NODE (runs the head)
   in the player's     prepares, checks,       checks payments,
   browser             adds turns              signs snapshots
```

Question: which tool creates and starts the node, `hydraone` or Hexcore? (Hexcore. The automatic `hydraone head up` also works through a Hexcore of its own.)
