# The seven lessons

One lesson per message. Each has its two sentences, a Mermaid picture in English and in Vietnamese, and one question. Copy the block in the user's language as it is. For another language, translate the labels of the English one; keep the shapes, the numbers and the Hydra words (Init, Open, Close, Fanout, snapshot, head, node).

Facts are for hydra-node 2.x, checked against 2.4.2 on 2026-12-23.

Same colour, same thing: blue is the ledger, green the head and its nodes, yellow money, pink a player.

## 1. Why a head

Cardano is a public ledger that everyone shares: a new block about every 20 seconds, and a fee for every transaction. A Hydra Head is a fast lane beside it.

English:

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
  style L fill:none,stroke:#3142b8
  style H fill:none,stroke:#0a6754
  classDef ledger fill:#e4e7fc,stroke:#3142b8,color:#141a2e
  classDef hydra fill:#d8f1e9,stroke:#0a6754,color:#141a2e
  classDef money fill:#fff0cc,stroke:#7a5100,color:#141a2e
  class B ledger
  class D hydra
  class A,C money
```

Tiếng Việt:

```mermaid
flowchart TB
  subgraph L["Sổ cái (Cardano, L1): lần nào cũng mất phí"]
    direction LR
    A(["Bạn trả tiền"]) -- "chờ block kế tiếp, khoảng 20 giây" --> B["Đã vào block"]
  end
  subgraph H["Hydra Head: không mất phí L1"]
    direction LR
    C(["Bạn trả tiền"]) -- "các node ký" --> D["Xong ngay"]
  end
  L ~~~ H
  style L fill:none,stroke:#3142b8
  style H fill:none,stroke:#0a6754
  classDef ledger fill:#e4e7fc,stroke:#3142b8,color:#141a2e
  classDef hydra fill:#d8f1e9,stroke:#0a6754,color:#141a2e
  classDef money fill:#fff0cc,stroke:#7a5100,color:#141a2e
  class B ledger
  class D hydra
  class A,C money
```

Question: on the ledger, what do you wait for after you pay? (The next block.)

## 2. What a head is

A private table beside the ledger, run by its parties, one node each. Money goes in, moves at once, and goes back; HydraOne's local head has one node, so players trust whoever runs it.

English:

```mermaid
flowchart TB
  L["Ledger (Cardano, L1)"]
  subgraph H["Head: a private table"]
    direction LR
    P1(("Player")) <-- "2. money moves at once" --> N["One node"] <--> P2(("Player"))
  end
  L -- "1. money goes in (deposit)" --> H
  H -- "3. money goes back" --> L
  style H fill:none,stroke:#0a6754
  classDef ledger fill:#e4e7fc,stroke:#3142b8,color:#141a2e
  classDef hydra fill:#d8f1e9,stroke:#0a6754,color:#141a2e
  classDef player fill:#fce1ec,stroke:#a81e58,color:#141a2e
  class L ledger
  class N hydra
  class P1,P2 player
```

Tiếng Việt:

```mermaid
flowchart TB
  L["Sổ cái (Cardano, L1)"]
  subgraph H["Head: một bàn riêng"]
    direction LR
    P1(("Người chơi")) <-- "2. tiền chuyển ngay" --> N["Một node"] <--> P2(("Người chơi"))
  end
  L -- "1. tiền vào head (nạp)" --> H
  H -- "3. tiền quay về sổ cái" --> L
  style H fill:none,stroke:#0a6754
  classDef ledger fill:#e4e7fc,stroke:#3142b8,color:#141a2e
  classDef hydra fill:#d8f1e9,stroke:#0a6754,color:#141a2e
  classDef player fill:#fce1ec,stroke:#a81e58,color:#141a2e
  class L ledger
  class N hydra
  class P1,P2 player
```

Question: with one node, who do the players have to trust? (Whoever runs the node.)

## 3. Money comes in pieces (UTxO)

The ledger keeps no balance, only pieces of money (UTxO), like banknotes. Paying uses up a whole piece and gives you change.

English:

```mermaid
flowchart LR
  A(("10 ADA<br/>your piece")) -- "pay 2, the piece is used up" --> T["payment"]
  T --> B(("2 ADA<br/>to the studio"))
  T --> C(("8 ADA<br/>back to you"))
  classDef money fill:#fff0cc,stroke:#7a5100,color:#141a2e
  class A,B,C money
```

Tiếng Việt:

```mermaid
flowchart LR
  A(("10 ADA<br/>mảnh của bạn")) -- "trả 2, cả mảnh được tiêu" --> T["thanh toán"]
  T --> B(("2 ADA<br/>cho studio"))
  T --> C(("8 ADA<br/>thối về cho bạn"))
  classDef money fill:#fff0cc,stroke:#7a5100,color:#141a2e
  class A,B,C money
```

Question: you have one piece of 10 ADA and pay 3. What comes back to you? (A new piece of 7 ADA, inside a head with no fee.)

## 4. The life of a head

A head opens, takes payments, closes, and pays everyone out on the ledger. In 2.x it is open as soon as Init is confirmed: nobody puts money in first.

English:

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

Tiếng Việt:

```mermaid
flowchart TB
  I["Init (tạo head)<br/>một giao dịch trên sổ cái"] -- "được xác nhận" --> O["Open (đang mở)<br/>thanh toán, nạp, rút"]
  O -- "Close (đóng)" --> C["Đã đóng<br/>snapshot đã ký mới nhất nằm trên sổ cái"]
  C --> W["Thời gian phản đối<br/>vẫn gửi được snapshot mới hơn"]
  W -- "hết thời gian" --> F["Fanout (chia tiền)<br/>mọi người nhận tiền trên sổ cái"]
  classDef ledger fill:#e4e7fc,stroke:#3142b8,color:#141a2e
  classDef hydra fill:#d8f1e9,stroke:#0a6754,color:#141a2e
  class I,C,W,F ledger
  class O hydra
```

What the user sees, in the node's messages (show the table with the Mermaid or text picture; the SVG already has it):

| Stage | Message |
| --- | --- |
| Init confirmed, head open | `HeadIsOpen` |
| Money deposited while open | `CommitFinalized` |
| Money withdrawn while open | `DecommitFinalized` |
| Close | `HeadIsClosed` |
| Contestation period over | `ReadyToFanout` |
| Fanout | `HeadIsFinalized` |

| Giai đoạn | Thông điệp |
| --- | --- |
| Init được xác nhận, head mở | `HeadIsOpen` |
| Nạp tiền khi head đang mở | `CommitFinalized` |
| Rút tiền khi head đang mở | `DecommitFinalized` |
| Close (đóng) | `HeadIsClosed` |
| Hết thời gian phản đối | `ReadyToFanout` |
| Fanout (chia tiền) | `HeadIsFinalized` |

Init, deposit, withdraw, Close and Fanout are ledger transactions: each takes time and a fee. Init takes about a minute on preprod.

Question: which step pays everyone out on the ledger? (Fanout.)

## 5. One purchase in a game

The player signs, the game server sends, and the nodes sign a snapshot. Only then are the turns added.

English:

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

Tiếng Việt:

```mermaid
sequenceDiagram
  actor P as Người chơi
  participant S as Game server
  participant N as Node (head)
  S->>P: giao dịch 2 ADA cần ký
  P->>S: đã ký
  S->>N: gửi giao dịch đi
  N->>N: mọi node ký snapshot
  N->>S: SnapshotConfirmed
  S->>P: +5 lượt
```

Question: when does the server add the turns? (After the snapshot is confirmed.)

## 6. Offline head or preprod head

Offline is a practice table with test money already on it. Preprod is Cardano's test network, where you wait and pay fees in test ADA.

English:

```mermaid
flowchart TB
  subgraph O["Offline head: no ledger behind it"]
    direction LR
    M(("20,000 test ADA<br/>already inside")) --> N1["Node: pay at once,<br/>no fee"]
  end
  subgraph P["Preprod head (deposits not open yet)"]
    direction LR
    L["Ledger"] -- "deposit: minutes, and a fee" --> N2["Node"]
  end
  O ~~~ P
  style O fill:none,stroke:#0a6754
  style P fill:none,stroke:#3142b8
  classDef ledger fill:#e4e7fc,stroke:#3142b8,color:#141a2e
  classDef hydra fill:#d8f1e9,stroke:#0a6754,color:#141a2e
  classDef money fill:#fff0cc,stroke:#7a5100,color:#141a2e
  class L ledger
  class N1,N2 hydra
  class M money
```

Tiếng Việt:

```mermaid
flowchart TB
  subgraph O["Head offline: phía sau không có sổ cái"]
    direction LR
    M(("20.000 ADA test<br/>có sẵn")) --> N1["Node: trả ngay,<br/>không mất phí"]
  end
  subgraph P["Head preprod (chưa mở nạp)"]
    direction LR
    L["Sổ cái"] -- "nạp: mất vài phút và mất phí" --> N2["Node"]
  end
  O ~~~ P
  style O fill:none,stroke:#0a6754
  style P fill:none,stroke:#3142b8
  classDef ledger fill:#e4e7fc,stroke:#3142b8,color:#141a2e
  classDef hydra fill:#d8f1e9,stroke:#0a6754,color:#141a2e
  classDef money fill:#fff0cc,stroke:#7a5100,color:#141a2e
  class L ledger
  class N1,N2 hydra
  class M money
```

With a deposit service, the player pays its deposit fee (1.5 ADA by default). Deposits are not open on preprod yet, and the devkit cannot use a preprod head; on your computer `hydraone dev` stands in for the service. An offline head has no deposit or withdrawal of its own, and `Close` does nothing on it.

Question: where does the money of an offline head come from? (It is test ADA that is there from the start.)

## 7. Who does what in the devkit

You use two tools, `hydraone` and Hexcore. Your game talks to its server, and the server talks to the head's node.

English:

```mermaid
flowchart TB
  C["hydraone CLI"] -. "copies the template, connects, tests" .-> G["Game<br/>(player's browser)"]
  G <--> S["Game server"]
  S <--> N["Node in the head<br/>(hydra-node)"]
  X["Hexcore"] -. "creates and starts" .-> N
  classDef hydra fill:#d8f1e9,stroke:#0a6754,color:#141a2e
  class N hydra
```

Tiếng Việt:

```mermaid
flowchart TB
  C["hydraone CLI"] -. "sao chép template, kết nối, chạy thử" .-> G["Game<br/>(trình duyệt của người chơi)"]
  G <--> S["Game server"]
  S <--> N["Node chạy head<br/>(hydra-node)"]
  X["Hexcore"] -. "tạo và khởi động" .-> N
  classDef hydra fill:#d8f1e9,stroke:#0a6754,color:#141a2e
  class N hydra
```

Question: which tool creates and starts the node, `hydraone` or Hexcore? (Hexcore. The automatic `hydraone head up` also works through a Hexcore of its own.)
