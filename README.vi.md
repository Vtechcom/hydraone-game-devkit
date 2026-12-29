# HydraOne Game Devkit

[English](README.md)

Cùng coding agent định hình ý tưởng game, để agent làm game rồi chơi thử ngay trên máy của bạn. Trong game, người chơi mua lượt bằng ADA test qua một Cardano Hydra Head. Khi đã ưng ý, bạn có thể [đưa game lên Internet](#đưa-game-lên-internet) dưới dạng bản demo miễn phí. Devkit gồm một skill cho agent, CLI `hydraone` và một template game.

## Trước hết, cần một coding agent chạy trên máy của bạn

Devkit dùng một Hydra Head chạy bằng Docker trên máy bạn, nên agent phải chạy được lệnh terminal và ghi được file **trên chính máy đó**, chẳng hạn Claude Code, Codex, OpenCode hoặc Antigravity. Cho tới nay devkit mới được thử với Claude Code. Codex, OpenCode và Antigravity về nguyên tắc cũng dùng được nhưng chưa được thử.

Khung chat như ChatGPT hay claude.ai không làm được việc này, phiên agent chạy trên cloud cũng vậy. Đừng nhờ những công cụ đó viết code game ngay trong cuộc trò chuyện, cũng đừng chỉ dán link repo vào khung chat. Hãy cài một trong các agent kể trên, mở agent trong một thư mục trống dành riêng cho dự án rồi làm theo các bước bên dưới.

**Trạng thái: đang ở giai đoạn đầu phát triển.** Devkit chỉ hỗ trợ Cardano preprod với ADA test, và chưa qua kiểm toán bảo mật (audit). Game làm ra chạy trên máy của bạn, đưa lên Internet thành bản demo, rồi [bán lấy ADA test](#cho-người-chơi-trả-tiền) qua head dùng chung của HydraOne. Muốn đưa game lên marketplace cần được HydraOne duyệt.

## Làm game cùng agent

1. Tạo thư mục riêng cho dự án. Nếu muốn đặt game trong một repo git đã có, hãy tạo một worktree của repo đó.
2. Cài [Node.js](https://nodejs.org/en/download) 22.20 trở lên (hoặc 24). Lúc này bạn chỉ cần vậy: Docker và Hydra để sau khi đã chốt game, và agent sẽ giúp bạn cài.
3. Trong thư mục đó, thêm skill:

   ```sh
   npx skills add Vtechcom/hydraone-game-devkit --skill hydraone-game
   ```

   Chưa biết Hydra là gì? Cài thêm [`learn-hydra`](skills/learn-hydra/SKILL.md), skill giải thích bằng hình trong khoảng năm phút, rồi mở một phiên riêng và hỏi "Hydra Head là gì?". Agent cũng sẽ gợi ý skill này cho bạn. Lệnh này cài cả hai skill:

   ```sh
   npx skills add Vtechcom/hydraone-game-devkit --skill hydraone-game --skill learn-hydra
   ```

4. **Định hình ý tưởng.** Mở agent tại thư mục đó rồi kể về game bạn muốn làm, ví dụ: "Tôi muốn làm game rắn săn mồi để chơi với bạn bè. Giúp tôi định hình game này." Chưa có ý tưởng? Chọn tối đa ba cơ chế trong [Gameplay Atlas](https://game-devkit.hydraone.app/vi/gameplay-atlas/) rồi dán cho agent. Agent hỏi từng câu dễ trả lời, gợi ý thêm ý tưởng và cho bạn thấy Hydra giúp được gì: người chơi trả tiền cho cái gì, người thắng nhận được gì, studio thu được bao nhiêu.
5. **Duyệt spec.** Agent viết spec vào `docs/game-specs/`: gameplay, kinh tế kết hợp với Hydra, màn hình, và kế hoạch làm phần nào trước, kèm `README.md` ghi lại những gì đã chốt. Bạn đọc và sửa theo ý mình. Tới đây chưa phải cài đặt gì thêm và chưa có dòng code nào.
6. **Chuẩn bị máy.** Lúc này agent mới kiểm tra [Docker](https://docs.docker.com/get-started/get-docker/), cùng bạn tạo [Hydra Head của chính bạn](#hydra-head-của-chính-bạn), tạo game từ template ngay trong thư mục đó, kết nối game với head và chạy thử. Agent ghi tiến độ vào `GAME_BRIEF.md` rồi đưa cho bạn một prompt. Nếu thư mục đã có sẵn thứ khác, chẳng hạn một repo, thì game nằm trong một thư mục con.
7. **Làm game và chơi thử.** Mở **phiên mới** ngay tại thư mục đó rồi dán prompt vào. Đây là **phiên build**: agent làm game theo spec qua từng bước nhỏ, chạy `hydraone test` rồi đưa bạn trang chơi thử với ADA test. Tới thay đổi lớn tiếp theo, bạn mở thêm một phiên mới theo cách này.

Bạn không cần biết dùng terminal: agent chạy các lệnh ở chế độ nền và cho biết mỗi lệnh làm gì. Trước khi cài phần mềm, đưa game lên mạng hay gửi game cho HydraOne, agent đều hỏi bạn. Phần của bạn là đăng nhập, bấm Allow và ký bằng ví.

**Agent dùng được Chrome của bạn, nếu bạn cho phép.** Agent hỏi một lần. Nếu bạn đồng ý, agent mở Hexcore, tạo Hydra Head và điền các form trên portal của HydraOne giúp bạn. Khi đó agent xem được mọi cửa sổ đang mở trong Chrome, nên hãy đóng những trang riêng tư trước. Bạn bật và tắt quyền này tại `chrome://inspect/#remote-debugging` (Chrome 144 trở lên). Nếu không đồng ý, bạn tự làm các bước bên dưới trong trình duyệt của mình.

**Token và mật khẩu không đi qua khung chat.** Chúng được lưu trong thư mục `.secrets/` của game, thư mục này không được đưa vào git. Nếu game có trả thưởng, hãy giữ một bản sao ở nơi an toàn: khoá của ví thưởng nằm trong đó.

Chia việc như vậy để mỗi cuộc trò chuyện không quá dài. Muốn hỏi hay xem tiến độ thì quay lại phiên đầu tiên (**phiên chính**), còn thay đổi nhỏ như đổi giá hay đổi màu thì phiên chính làm luôn. Skill nằm ở [`skills/hydraone-game/`](skills/hydraone-game/SKILL.md).

## Cập nhật

Đã có skill? Dán câu này cho agent:

```text
Trong thư mục tôi đã thêm skill game HydraOne, hãy chạy lệnh: npx skills update hydraone-game --project. Sau đó cho tôi biết phiên bản skill đang cài (metadata.version trong file SKILL.md của skill), rồi giúp tôi đưa hydraone CLI về cùng phiên bản.
```

Hoặc tự chạy lệnh trong terminal, tại thư mục đã thêm skill:

```sh
npx skills update hydraone-game --project
```

Sau đó hãy mở chat mới: phiên đã nạp skill vẫn dùng nội dung cũ. Bản skill mới được lấy từ nhánh `main` của repo này. Lệnh trên không cập nhật CLI, agent sẽ đề nghị làm việc đó cho bạn. Muốn xem có bản mới hay không mà chưa cài, chạy `npx skills check hydraone-game`. Game bạn đã tạo vẫn giữ bản template riêng và không bị thay đổi. Nội dung thay đổi của từng phiên bản nằm trong [changelog](packages/cli/CHANGELOG.md) (tiếng Anh).

## Hydra Head của chính bạn

Hydra Head là một sổ cái (ledger) tạm thời, xử lý nhanh, chạy song song với Cardano. Head tạo theo các bước dưới đây chỉ chạy trên máy bạn (chế độ **Offline**), có sẵn 20.000 ADA test và không tốn phí. [Hexcore](https://www.npmjs.com/package/@vtechcom/hexcore) là bảng điều khiển trên trình duyệt để tạo và chạy head. Agent làm cùng bạn toàn bộ phần này. Nếu muốn tự làm, hãy theo các bước dưới đây. Tên nút theo giao diện tiếng Việt, kèm tên tiếng Anh trong ngoặc.

1. Cài rồi khởi động Hexcore. Hexcore chạy nền cho tới khi bạn chạy `hexcore stop`:

   ```sh
   npm install --global @vtechcom/hexcore@2.2.2
   hexcore start --detach --host 127.0.0.1
   ```

   Đang dùng phiên bản cũ hơn? Bản 2.0.0 vẫn dùng được, chỉ cần thao tác thêm vài bước. Muốn nâng cấp thì dừng Hexcore rồi chạy lệnh đầu tiên ở trên: head, khoá và token được giữ nguyên, container đang chạy không bị ảnh hưởng.

2. Mở link thiết lập mà lệnh trên in ra (`http://localhost:4000/setup?token=…`). Ở lần chạy đầu, nếu chỉ mở địa chỉ không kèm token thì trang báo cần link thiết lập. Trên trang, giữ lựa chọn **Offline**, bấm **Hoàn tất thiết lập** (Finish setup) rồi đăng nhập. Nếu để trống ô mật khẩu, Hexcore sinh mật khẩu và chỉ hiện một lần.
3. Bấm **Head mới** (New Head), đặt tên rồi bấm **Tạo head** (Create head). Mục **Chạy thử trên máy này** (Try it on this machine) đã được chọn sẵn. Sau đó bấm **Khởi động** (Start). Lần khởi động đầu tiên, Hexcore tải image hydra-node chính thức.
4. Xem thử: mở head. Trang của head cho biết bước tiếp theo và hiển thị 20.000 ADA test trong snapshot.
5. Trên trang của head, bấm **Kết nối ứng dụng** (Connect your app), bấm **Tạo token** (Create token) rồi sao chép **URL WebSocket** (WebSocket URL) kèm token. Sau đó chạy `hydraone head connect --clipboard` trong thư mục game. Không dán token hay mật khẩu vào khung chat.

Với CI, hoặc khi bạn không muốn thao tác trên giao diện, `hydraone head up` tự tạo và chạy head bằng một bản Hexcore riêng cài trong `~/.hydraone`.

## Hai template, và studio thu được gì

Cả hai đều là Neon Racer Arena, cùng cách chơi và hình ảnh. Chỉ khác một câu hỏi: người thắng ván đua có được nhận ADA không? Agent sẽ hỏi bạn, hoặc bạn tự chọn template.

| Template | Game | Lệnh tạo |
| --- | --- | --- |
| `payment` (mặc định) | Bán lượt và xu. Người thắng ván đua nhận xu | `hydraone create my-game` |
| `prizes` | Người thắng ván đua đối kháng nhận ADA test ngay trong Hydra Head, rồi rút về ví được | `hydraone create my-game --template prizes` |

Với `payment`, toàn bộ tiền bán là của studio. Với `prizes`, studio có doanh thu từ mọi lượt bán ra:

| Người chơi trả cho | Studio nhận | Ví dụ |
| --- | --- | --- |
| Gói xu | **100%** | Gói 1 ADA test: studio nhận 1 ADA test |
| Lượt chơi đơn | **100%** | 10 lượt giá 1 ADA test: studio nhận 10 ADA test |
| Lượt đua đối kháng | **10%**, studio tự đổi được | 100 lượt giá 1 ADA test: studio nhận 10 ADA test, 90 là tiền thưởng |

- **Tiền tự về.** Tiền mua xu vào thẳng ví studio. Tiền mua lượt vào ví thưởng; cứ tích đủ 1 ADA test là server chuyển phần của studio về `STUDIO_ADDRESS`, ngay trong head và không mất phí. Trước đó server giữ lại phần dành trả thưởng cho các lượt chưa chơi, cùng 1 ADA test nằm lại ví thưởng.
- **Studio tự đặt tỉ lệ** bằng `economy.prizePerDriverLovelace` trong `hydraone.json`: người thắng nhận mức này nhân với số người trong ván. Khi một lượt giá 1 ADA test, `"900000"` để lại cho studio 10%, `"800000"` để lại 20%.
- Ván đua đối kháng cần ít nhất hai người thật. Bot không được thưởng.
- Luật về tiền thưởng khác nhau tùy nơi và bạn là người chịu trách nhiệm kiểm tra.

## Lộ trình

Phần lớn game chỉ cần hai chặng đầu. Bạn không cần tự biết game của mình có cần smart contract hay không: hãy kể ý tưởng, agent sẽ tư vấn.

| Chặng | Bạn làm được gì | |
| --- | --- | --- |
| 1. Nhận thanh toán | Bán lượt chơi, xu và vật phẩm | Template `payment` |
| 2. Trả tiền ra | Nạp, rút, trả thưởng cho người thắng | Template `prizes` |
| 3. Token và NFT | Vật phẩm người chơi sở hữu và trao đổi được | Sắp có, [0.9.0](https://github.com/Vtechcom/hydraone-game-devkit/milestone/5) |
| 4. Smart contract đầu tiên | Hai người chơi cùng khoá ADA test, người thắng nhận theo luật định sẵn | Sắp có, [0.7.0](https://github.com/Vtechcom/hydraone-game-devkit/milestone/3) |
| 5. Game có luật chạy on-chain | Luật chơi và kết quả ngẫu nhiên ai cũng kiểm tra được | Sắp có, [0.9.0](https://github.com/Vtechcom/hydraone-game-devkit/milestone/5) |
| 6. Dữ liệu ai cũng kiểm tra được | Chứng nhận, vé, truy xuất nguồn gốc sản phẩm | Sắp có, [0.8.0](https://github.com/Vtechcom/hydraone-game-devkit/milestone/4) |
| 7. Vận hành thật | Vận hành, contract trên head dùng chung, kiểm toán | Sắp có, [0.10.0](https://github.com/Vtechcom/hydraone-game-devkit/milestone/6) |

## Cần biết trước khi lên ý tưởng game

- **Người chơi trả tiền bằng ví nhúng (embedded wallet) của HydraOne**, đăng nhập bằng email. Ví extension trên trình duyệt, chẳng hạn Eternl, từ chối ký giao dịch tiêu số tiền nằm trong head.
- **Người chơi nạp ADA test để trả tiền.** Trên preprod, HydraOne vận hành một head dùng chung và dịch vụ nạp dành cho các studio đã đăng ký. Người chơi trả phí nạp (hiện là 1,5 ADA), được hiển thị tách riêng khỏi số tiền trước khi ký; rút không mất phí. Trên máy của bạn, `hydraone dev` giả lập dịch vụ này, và head chạy trên máy bạn không có phí.
- **Chỉ dùng image hydra-node chính thức** từ `ghcr.io/cardano-scaling/hydra-node`.

## Tự chạy, không cần agent

Cần Node.js 22.14 trở lên (hoặc 24) và Docker. Cài CLI:

```sh
npm install --global @hydraone-sdk/cli
```

Sau đó tạo [Hydra Head của chính bạn](#hydra-head-của-chính-bạn) (bước 1 đến 4), rồi trong thư mục bạn dùng để chứa game:

```sh
hydraone doctor
hydraone create neon-racer    # sao chép template (thêm --template prizes cho template 2) rồi cài bằng npm
cd neon-racer
hydraone head connect --clipboard   # lấy URL vừa sao chép (bước 5)
hydraone dev                  # in ra URL cần mở
```

Trên trang vừa mở, bấm "Fund test ADA", mua một gói lượt trong game rồi chơi; bấm vào số dư trong game còn mở được "Deposit" (nạp) và "Withdraw" (rút), chạy với dịch vụ nạp giả lập. `hydraone test` tự chạy lại luồng mua lượt và kiểm tra từng số tiền. Muốn gỡ CLI thì chạy `npm uninstall --global @hydraone-sdk/cli`.

Template là Neon Racer Arena, game đua xe nhìn từ trên xuống, bán lượt chơi và xu bằng ADA test, có chế độ đua đối kháng cho 2 đến 4 người. Gameplay nằm trong `src/game/`, giá và cửa hàng nằm trong `hydraone.json`, còn code thanh toán trong `server/payments/` thì không sửa.

## Đưa game lên Internet

Khi game chạy ổn trên máy, bạn có thể cho game một địa chỉ web trên gói Free của Cloudflare. Bạn chỉ cần một [tài khoản Cloudflare](https://dash.cloudflare.com/sign-up) miễn phí, không cần máy chủ. Hãy nhờ agent đưa game lên mạng, hoặc chạy lệnh sau trong thư mục game, với Node.js 22.19 trở lên:

```sh
npm run deploy
```

Lệnh này mở trình duyệt để bạn đăng nhập Cloudflare, cho bạn chọn tài khoản, hiển thị địa chỉ trước khi đưa bất cứ thứ gì lên mạng, rồi chờ đến khi game phản hồi. Muốn cập nhật game thì chạy lại lệnh đó, dữ liệu của người chơi vẫn được giữ nguyên.

- **Đây là bản demo.** Không có Hydra Head nào chạy và không bán gì. Người mở địa chỉ chơi thử được một ván một mình ngay trên trình duyệt, kết quả không được lưu. Tài khoản, xu đã lưu, cửa hàng, chế độ đua đối kháng và 10 lượt chơi miễn phí mỗi ngày đều cần trang của HydraOne bọc bên ngoài game. Các phần này chỉ dùng được sau khi HydraOne [duyệt game](#phát-hành-game-trên-hydraone).
- **Bán hàng** là bước tiếp theo, ở ngay bên dưới.
- **Chi phí:** 0 USD mỗi tháng nếu nằm trong [hạn mức của gói Free](skills/hydraone-game/references/deploy.md#what-the-free-plan-carries), chẳng hạn 100.000 request mỗi ngày. Tên miền riêng không bắt buộc, phí tên miền trả theo năm. Gói trả phí của Cloudflare bắt đầu từ 5 USD mỗi tháng.

[Hướng dẫn deploy](skills/hydraone-game/references/deploy.md) (tiếng Anh) trình bày từng bước, cách dùng tên miền riêng, cách gỡ game khỏi mạng, điều khoản của Cloudflare, cùng các dịch vụ khác và giá của chúng. Game tạo bằng CLI 0.1.1 trở xuống không có script `deploy`, hướng dẫn có nêu cách xử lý. Nếu bạn đã có máy chủ riêng, template còn kèm một [Dockerfile](skills/hydraone-game/references/publish.md#a-server-of-your-own).

## Phát hành game trên HydraOne

Người chơi tìm thấy game trên HydraOne sau khi HydraOne duyệt một release của game. Trước lúc đó chưa xem thử game trong HydraOne được. Hãy nhờ agent phát hành game, hoặc tự làm trong [Developer Portal](https://developers-portal-beta.hydraone.app) với studio đã được HydraOne duyệt:

1. Tạo ứng dụng, rồi xác minh địa chỉ của game ở mục **Origin**.
2. Vào **Release**, bấm **Release mới** (New release), điền form rồi bấm **Tạo release** (Create release). Lúc này release là bản nháp.
3. Bấm **Gửi duyệt** (Submit for review). HydraOne duyệt và đưa release đầu tiên lên `https://beta.hydraone.app/games/<game của bạn>`.

Nếu chỉ sửa game, bạn chỉ cần chạy lại `npm run deploy`. Muốn đổi phần giới thiệu, hình ảnh hay quyền thì tăng `version` trong `hydraone.json`, bấm **Release mới từ bản đang live** (New release from the live one), sửa phần cần đổi, gửi duyệt, rồi bấm **Đặt live** (Set live) khi đã được duyệt. Từng trường của form có trong [hướng dẫn](skills/hydraone-game/references/release.md) (tiếng Anh).

## Cho người chơi trả tiền

Sau khi bản demo lên mạng và HydraOne đã duyệt studio của bạn:

1. Trong [Developer Portal](https://developers-portal-beta.hydraone.app), mở trang **Hydra head** của studio rồi nhấn **Use HydraOne's Hydra head**. Trang này hiện `HYDRA_NODE_URL`, `BATCHER_URL` và `HYDRA_NODE_TOKEN` (token chỉ hiện một lần; có thể tạo token thay thế).
2. Bật **Allow deposits and withdrawals** cho game. Game cần có origin đã xác minh và một [release](#phát-hành-game-trên-hydraone). Người chơi nạp được khi release đã live.
3. Trong `wrangler.jsonc` của game, đặt `HYDRA_NODE_URL`, `BATCHER_URL`, `STUDIO_ADDRESS` (địa chỉ preprod của bạn, nơi nhận tiền bán hàng) và `"PAYMENTS": ""`. Sao chép token rồi chạy `hydraone secret save HYDRA_NODE_TOKEN --clipboard`, lệnh deploy sẽ gửi token dưới dạng secret.
4. Chạy `npm run deploy`. Kết quả có dòng `Selling:  ON` và `Deposits: through …`.

Hoặc dán cho agent câu lệnh mà portal hiển thị: skill sẽ hướng dẫn bạn thực hiện ([hướng dẫn](skills/hydraone-game/references/shared-head.md)). Head này dùng chung: studio khác xem được các giao dịch của head, còn HydraOne vận hành head. Chính sách hiện tại là giữ head mở vĩnh viễn. Nếu có lúc HydraOne đóng head, số dư được trả về địa chỉ của chủ sở hữu trên Cardano. Studio cũng có thể tự vận hành head và [dịch vụ nạp riêng](https://github.com/Vtechcom/hydraone-deposit-batcher).

Muốn trả thưởng ADA test cho người thắng, hãy bắt đầu từ [template `prizes`](#hai-template-và-studio-thu-được-gì). Game tạo trước đó cũng thêm thưởng được: hãy yêu cầu agent, skill đã có [hướng dẫn](skills/hydraone-game/references/prizes.md) (tiếng Anh).

## Những gì đã chạy được

| Lệnh | Chức năng |
| --- | --- |
| `hydraone create <thư mục> [--template <tên>] [--name <slug>]` | Sao chép template (`payment` mặc định, hoặc `prizes`) vào thư mục mới, hoặc thư mục chỉ có `docs/`, file của git và của coding agent (các file này giữ nguyên), rồi cài đặt. `.gitignore` sẵn có được giữ mọi dòng và bổ sung dòng còn thiếu ở phía trên. `--name` đặt tên game khi tên thư mục khác, ví dụ `hydraone create . --name my-game` |
| `hydraone doctor` | Kiểm tra Node.js, Docker, cổng và bộ nhớ, mỗi lỗi kèm cách sửa. Khi đặt `BATCHER_URL`, còn kiểm tra dịch vụ nạp có phục vụ đúng head của game không; khi đã đặt địa chỉ và token của head, cảnh báo nếu head thu phí |
| `hydraone head connect [--clipboard]` | Kết nối project trong thư mục hiện tại với head bạn đã mở trong Hexcore |
| `hydraone secret save <TÊN> [--clipboard]` | Lưu token hoặc mật khẩu vào `.secrets/` mà không hiện giá trị. `secret list` liệt kê tên, `secret copy <TÊN>` đưa giá trị vào clipboard |
| `hydraone head status` | Xem head của project |
| `hydraone head up\|reset\|down` | Tự chạy một Hydra Head offline cho project, dùng cho CI |
| `hydraone wallet new\|address\|balance` | Tạo ví test (hai người chơi và ví nhận doanh thu) và xem số dư |
| `hydraone dev [--auto-approve]` | Khởi động game, một trang giả lập HydraOne và một dịch vụ nạp giả lập trên head của project, rồi in URL của trang |
| `hydraone test` | Chạy luồng mua lượt trên head của project với ví dùng một lần và database tạm còn trống |

Mọi lệnh đều nhận `--json`.

Chưa có: chế độ `demeter`, `wallet faucet`, `revenue`, `check`, `publish`, `status` và API key của portal.

`head up` dùng một bản Hexcore riêng của devkit trong `~/.hydraone`. Khoá và token của mỗi project nằm trong thư mục `.hydraone/` của project đó, thư mục này được git bỏ qua.

### Chạy game bằng `hydraone dev`

Thư mục project cần có `hydraone.json` và `package.json` có script `dev`. Lệnh `dev` chạy `npm run dev` kèm các biến `HYDRA_NODE_URL`, `HYDRA_NODE_TOKEN`, `STUDIO_ADDRESS`, `HOST_ORIGINS`, `SESSION_SECRET`, `BATCHER_URL`, `PORT` và `HOST`. Script phải phục vụ toàn bộ game trên cổng `PORT` và trả 200 cho `GET /healthz`. Khi chạy `hydraone dev` và `hydraone test`, game chỉ nghe ở `127.0.0.1`. Không đặt `HOST` thì server nghe ở mọi giao diện mạng, như container cần.

`hydraone test` làm tương tự với script `start`, script này chỉ cần chạy server.

Muốn nhúng game vào một trang khác trên cùng máy, ngoài dev host, thì khai origin của trang đó trong `HOST_ORIGINS` khi chạy `hydraone dev`, ví dụ `HOST_ORIGINS=http://localhost:5173 hydraone dev`. Chỉ nhận `http://localhost:<port>` và `http://127.0.0.1:<port>`, nhiều origin cách nhau bằng dấu phẩy.

Mở URL vừa in để chơi bằng ví test, gửi ADA test vào ví và xem các request giữa game với host. Ví test đóng vai ví nhúng của HydraOne, trang này không kết nối ví extension. `Ctrl+C` dừng game và trang giả lập, còn head vẫn chạy cho tới khi bạn bấm **Dừng** (Stop) trong Hexcore, hoặc chạy `hydraone head down` nếu head được tạo bằng `head up`.

| Biến | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `PORT` | 3000 | Cổng của game |
| `HYDRAONE_DEV_HOST_PORT` | 4400 | Cổng của trang giả lập HydraOne |
| `HYDRAONE_HEXCORE_PORT` | 4310 | Chỉ với `head up`: cổng của Hexcore do devkit chạy |
| `HYDRAONE_PORT_BASE` | 24000 | Chỉ với `head up`: cổng đầu tiên của các container hydra-node |
| `HYDRAONE_HOME` | `~/.hydraone` | Chỉ với `head up`: nơi devkit đặt Hexcore của mình |
| `DOCKER_SOCKET` | `/var/run/docker.sock` | Docker socket, nếu nằm ở chỗ khác (colima, Docker rootless) |

Devkit đã được thử trên macOS, trên Linux mới chạy trong CI, còn trên Windows thì chưa thử.

## Phát triển devkit

Cần Node.js 22.14 trở lên (khuyên dùng 24) và pnpm đúng phiên bản ghi ở trường `packageManager`.

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:integration # cần Docker
node packages/cli/dist/bin.js --help
```

Integration test tự khởi động head offline riêng trong thư mục tạm, một số bài test cài package từ npm registry. Trước lần chạy đầu, cài trình duyệt mà test dùng bằng `pnpm --filter @hydraone-sdk/cli exec playwright install chromium`. Muốn chạy riêng một nhóm test thì thêm tên thư mục, ví dụ `pnpm test:integration tests/payment`. Muốn chạy test thanh toán trên head của bạn thì đặt `HYDRA_NODE_URL`, `HYDRA_NODE_TOKEN` và `NODE_CARDANO_SK` (đường dẫn tới khoá ký của node).

Phát hành: đổi phiên bản trong `packages/cli/package.json` và `skills/hydraone-game/SKILL.md` (cả `metadata.version` lẫn phiên bản CLI ở mục 1), thêm mục vào `packages/cli/CHANGELOG.md`, merge, rồi đẩy tag `v<phiên bản>` để workflow Release publish lên npm.

## Bảo mật

Cách báo lỗ hổng, những gì devkit bảo vệ và không bảo vệ được ghi trong [SECURITY.md](SECURITY.md) (tiếng Anh).

## Giấy phép

[Apache-2.0](LICENSE)
