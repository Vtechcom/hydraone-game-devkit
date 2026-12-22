# HydraOne Game Devkit

[English](README.md)

Nhờ coding agent làm một game rồi chơi thử ngay trên máy của bạn. Trong game, người chơi mua lượt bằng ADA test qua một Cardano Hydra Head. Devkit gồm một skill cho agent, CLI `hydraone` và một template game.

## Trước hết, cần một coding agent chạy trên máy của bạn

Devkit chạy Hydra Head bằng Docker trên máy bạn, nên agent phải chạy được lệnh terminal và ghi được file **trên chính máy đó**, chẳng hạn Claude Code, Codex, OpenCode hoặc Antigravity. Cho tới nay devkit mới được thử với Claude Code. Codex, OpenCode và Antigravity về nguyên tắc cũng dùng được nhưng chưa được thử.

Khung chat như ChatGPT hay claude.ai không làm được việc này, phiên agent chạy trên cloud cũng vậy. Đừng nhờ những công cụ đó viết code game ngay trong cuộc trò chuyện, cũng đừng chỉ dán link repo vào khung chat. Hãy cài một trong các agent kể trên, mở agent trong một thư mục trống dành riêng cho dự án rồi làm theo các bước bên dưới.

**Trạng thái: đang phát triển, chưa phát hành.** CLI chưa có trên npm, nên bạn hoặc agent phải build từ repo này. Devkit chỉ hỗ trợ Cardano preprod với ADA test. Game làm ra hiện mới chạy trên máy của bạn, chưa đưa lên cho người chơi được.

## Làm game cùng agent

1. Tạo thư mục riêng cho dự án. Nếu muốn đặt game trong một repo git đã có, hãy tạo một worktree của repo đó.
2. Cài [Node.js](https://nodejs.org/en/download) 22.20 trở lên (hoặc 24) và [Docker](https://docs.docker.com/get-started/get-docker/). Agent kiểm tra cả hai và hỏi trước khi cài bất cứ phần mềm nào.
3. Trong thư mục đó, thêm skill:

   ```sh
   npx skills add Vtechcom/hydraone-game-devkit --skill hydraone-game
   ```

4. Mở agent tại thư mục đó rồi nói bạn muốn gì, ví dụ: "Làm game rắn săn mồi, 2 ADA được 5 lượt chơi." Đây là **phiên chính**: agent kiểm tra máy, tạo game từ template ngay trong thư mục đó, chạy thử, ghi file `GAME_BRIEF.md` rồi đưa cho bạn một prompt. Phiên chính không viết gameplay. Nếu thư mục đã có sẵn thứ khác, chẳng hạn một repo, thì game nằm trong một thư mục con.
5. Mở **phiên mới** ngay tại thư mục đó rồi dán prompt vào. Đây là **phiên build**: agent làm game theo từng bước nhỏ, chạy `hydraone test` rồi đưa bạn một trang để chơi thử với ADA test. Tới thay đổi lớn tiếp theo thì mở thêm một phiên mới theo cách này.

Chia việc như vậy để mỗi cuộc trò chuyện không quá dài. Muốn hỏi hay xem tiến độ thì quay lại phiên chính, còn thay đổi nhỏ như đổi giá hay đổi màu thì phiên chính làm luôn. Skill nằm ở [`skills/hydraone-game/`](skills/hydraone-game/SKILL.md).

## Tự chạy, không cần agent

Cần Node.js 22.14 trở lên (hoặc 24), Docker, và pnpm để build CLI. Trong bản clone của repo này:

```sh
pnpm install --frozen-lockfile
cd packages/cli
npm pack                      # tạo hydraone-sdk-cli-0.0.0.tgz
npm install --global ./hydraone-sdk-cli-0.0.0.tgz
```

Sau đó, trong một thư mục nằm ngoài repo:

```sh
hydraone doctor
hydraone create neon-racer    # sao chép template game rồi cài dependency bằng npm
cd neon-racer
hydraone dev                  # in ra URL cần mở
```

Trên trang vừa mở, bấm "Fund test ADA", mua một gói lượt trong game rồi chơi. `hydraone test` tự chạy lại luồng đó và kiểm tra từng số tiền. Muốn gỡ CLI thì chạy `npm uninstall --global @hydraone-sdk/cli`.

Template là Neon Racer Arena, game đua xe nhìn từ trên xuống, bán lượt chơi và xu bằng ADA test, có chế độ đua đối kháng cho 2 đến 4 người. Gameplay nằm trong `src/game/`, giá và cửa hàng nằm trong `hydraone.json`, còn code thanh toán trong `server/payments/` thì không sửa.

## Những gì đã chạy được

| Lệnh | Chức năng |
| --- | --- |
| `hydraone create <thư mục> [--name <slug>]` | Sao chép template vào thư mục mới, hoặc thư mục chỉ có file của git và của coding agent (các file này giữ nguyên), rồi cài đặt. `.gitignore` sẵn có được giữ mọi dòng và bổ sung dòng còn thiếu ở phía trên. `--name` đặt tên game khi tên thư mục khác, ví dụ `hydraone create . --name my-game` |
| `hydraone doctor` | Kiểm tra Node.js, Docker, cổng và bộ nhớ, mỗi lỗi kèm cách sửa |
| `hydraone head up\|status\|reset\|down` | Chạy một Hydra Head offline cho project trong thư mục hiện tại |
| `hydraone wallet new\|address\|balance` | Tạo ví test (hai người chơi và ví nhận doanh thu) và xem số dư |
| `hydraone dev [--auto-approve]` | Khởi động head, game và một trang giả lập HydraOne, rồi in URL của trang |
| `hydraone test` | Chạy luồng mua lượt trên head của project với ví dùng một lần và database tạm còn trống |

Mọi lệnh đều nhận `--json`.

Chưa có: chế độ `demeter` (nạp và rút trên preprod), `wallet faucet`, `secret set`, `revenue`, `check`, `publish`, `status`, API key của portal và shared head.

Devkit dùng một bản Hexcore riêng trong `~/.hydraone`. Khoá và token của mỗi project nằm trong thư mục `.hydraone/` của project đó, thư mục này được git bỏ qua.

### Chạy game bằng `hydraone dev`

Thư mục project cần có `hydraone.json` và `package.json` có script `dev`. Lệnh `dev` chạy `npm run dev` kèm các biến `HYDRA_NODE_URL`, `HYDRA_NODE_TOKEN`, `STUDIO_ADDRESS`, `HOST_ORIGINS`, `SESSION_SECRET`, `PORT` và `HOST`. Script phải phục vụ toàn bộ game trên cổng `PORT` và trả 200 cho `GET /healthz`. Khi chạy `hydraone dev` và `hydraone test`, game chỉ nghe ở `127.0.0.1`. Không đặt `HOST` thì server nghe ở mọi giao diện mạng, như container cần.

`hydraone test` làm tương tự với script `start`, script này chỉ cần chạy server.

Muốn nhúng game vào một trang khác trên cùng máy, ngoài dev host, thì khai origin của trang đó trong `HOST_ORIGINS` khi chạy `hydraone dev`, ví dụ `HOST_ORIGINS=http://localhost:5173 hydraone dev`. Chỉ nhận `http://localhost:<port>` và `http://127.0.0.1:<port>`, nhiều origin cách nhau bằng dấu phẩy.

Mở URL vừa in để chơi bằng ví test, gửi ADA test vào ví và xem các request giữa game với host. `Ctrl+C` dừng game và trang giả lập, còn head vẫn chạy cho tới khi bạn chạy `hydraone head down`.

| Biến | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `PORT` | 3000 | Cổng của game |
| `HYDRAONE_DEV_HOST_PORT` | 4400 | Cổng của trang giả lập HydraOne |
| `HYDRAONE_HEXCORE_PORT` | 4310 | Cổng của Hexcore do devkit chạy |
| `HYDRAONE_PORT_BASE` | 24000 | Cổng đầu tiên của các container hydra-node |
| `HYDRAONE_HOME` | `~/.hydraone` | Nơi devkit đặt Hexcore của mình |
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

## Bảo mật

Cách báo lỗ hổng, những gì devkit bảo vệ và không bảo vệ được ghi trong [SECURITY.md](SECURITY.md) (tiếng Anh).

## Giấy phép

[Apache-2.0](LICENSE)
