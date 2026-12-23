# The seven pictures in plain text

Only for a terminal, and only when the user does not want the page. Put the drawing in a `text` block. When you translate it, keep every line under 80 columns. The sentences and questions are in [diagrams.md](diagrams.md).

## 1. Why a head

```text
LEDGER (fee every time)
  pay o------------- wait, about 20 s -------------> [block] done

HEAD (no L1 fee)
  pay o> done   pay o> done   pay o> done   pay o> done   ...
```

## 2. What a head is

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

## 3. Money comes in pieces (UTxO)

```text
  (10 ADA) --- pay 2 --->  (2 ADA)  to the game studio
   yours                   (8 ADA)  back to you
  The 10 is gone. In this head there is no fee: 10 = 2 + 8.
```

## 4. The life of a head

```text
 Init ----> OPEN ----> Close ----> wait ----------> Fanout ----> over
            |  ^       latest      (contestation    everyone is
            |  |       signed      period): a       paid on the
            +--+       snapshot    newer snapshot   ledger
        payments,      goes to     can still be
        deposit,       the ledger  shown
        withdraw
```

## 5. One purchase in a game

```text
  PLAYER                 GAME SERVER                NODE (head)
    |<-- 2 ADA payment -----|                           |
    |--- signed ----------->|                           |
    |                       |--- send ----------------->|
    |                       |                           | nodes sign
    |                       |<-- snapshot confirmed ----| a snapshot
    |<-- +5 turns ----------|                           |
```

## 6. Offline head or preprod head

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

## 7. Who does what in the devkit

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
