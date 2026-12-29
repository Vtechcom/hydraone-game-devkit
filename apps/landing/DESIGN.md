---
name: HydraOne Game Devkit landing
description: Một vòng cao tốc ban đêm nhìn từ trên xuống, dùng biển báo xanh bên đường để kể các bước.
colors:
  night: "#0a0f24"
  deep: "#060918"
  asphalt: "#1f2745"
  shoulder: "#2a3154"
  rail: "#7d87ad"
  amber: "#ffb12e"
  highway: "#0b6b47"
  highway-edge: "#eafff5"
  sign: "#ffd21f"
  sign-hover: "#ffe371"
  ink: "#10151a"
  paper: "#ffffff"
  cyan: "#22e6ff"
  magenta: "#ff2fd0"
  lime: "#a5e833"
typography:
  display:
    fontFamily: "Saira Variable, system-ui, sans-serif"
    fontSize: "clamp(2.25rem, 7.5vw, 3.75rem)"
    fontWeight: 850
    lineHeight: 1.08
    letterSpacing: "-0.015em"
  headline:
    fontFamily: "Saira Variable, system-ui, sans-serif"
    fontSize: "clamp(2rem, 4.5vw, 3.25rem)"
    fontWeight: 850
    lineHeight: 1.15
  title:
    fontFamily: "Saira Variable, system-ui, sans-serif"
    fontSize: "1.4rem"
    fontWeight: 800
    lineHeight: 1.3
  body:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 500
    lineHeight: 1.5
  code:
    fontFamily: "ui-monospace, SF Mono, Menlo, Consolas, monospace"
    fontSize: "0.95rem"
rounded:
  sm: "0.4rem"
  md: "0.65rem"
  lg: "1rem"
  pill: "999px"
spacing:
  sm: "0.75rem"
  md: "1.25rem"
  lg: "2.5rem"
  section: "3.5rem"
  section-wide: "5.5rem"
components:
  button-primary:
    backgroundColor: "{colors.sign}"
    textColor: "{colors.ink}"
    typography: "{typography.title}"
    rounded: "{rounded.pill}"
    padding: "0.75rem 1.5rem"
  button-primary-hover:
    backgroundColor: "{colors.sign-hover}"
  signboard:
    backgroundColor: "{colors.highway}"
    textColor: "{colors.paper}"
    rounded: "{rounded.md}"
    padding: "1rem"
  requirement-board:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.md}"
    padding: "0.85rem 1rem"
---

# Design System: HydraOne Game Devkit landing

## Overview

**Creative North Star: "Một vòng đua đêm"**

Trang là một đường cao tốc ban đêm nhìn từ trên xuống, theo đúng hình ảnh của game mẫu Neon Racer Arena (Ania chọn ngày 2026-12-23: cả trang chuyển sang ban đêm). Thành phố nhìn từ trên là nền, mặt đường xanh đen có vạch mép màu hổ phách là mạch dẫn chạy liền qua mọi phần, biển báo xanh cao tốc mang nội dung. Hình minh hoạ được vẽ bằng SVG trong code, luôn ghi là hình vẽ.

**Đặc điểm chính:**

- Nền tối phủ toàn trang; màu sáng dành cho hành động, xe, đèn và biển báo.
- Một đường cao tốc chạy liền từ vòng đua ở màn hình đầu xuống cuối trang.
- Xe là nhân vật chính: nó chạy giữa bốn trạm và ăn xu, đi theo chiều người đọc cuộn, quay đầu khi người đọc cuộn ngược, và về đích ở cuối trang.

## Colors

Màu lấy từ game mẫu: thành phố đêm, mặt đường, đèn đường, biển báo và sơn xe.

### Primary

- **Đêm** (`night`, `deep`): nền trang, thanh đầu trang và chân trang.
- **Xanh cao tốc** (`highway`, `highway-edge`): biển chỉ dẫn, thẻ hướng dẫn, câu để dán, mục thanh toán.
- **Vàng biển hiệu** (`sign`): nút hành động, lựa chọn đang chọn, chữ "Về đích!".

### Secondary

- **Mặt đường** (`asphalt`, `shoulder`, `rail`): mặt đường, lề và hộ lan.
- **Hổ phách** (`amber`): vạch mép đường, đèn đường, đường kẻ dưới thanh đầu trang.

### Neutral

- **Trắng** (`paper`): chữ, viền biển và cửa sổ trong hình vẽ.
- **Mực** (`ink`): chữ trên nền sáng và nền của bảng điều kiện.

`cyan` là xe của người đọc; `magenta`, `lime` và cam là xe đối thủ. Các màu này chỉ dùng trong hình và hiệu ứng.

### Named Rules

**The Sign Rule.** Vàng biển hiệu dùng cho hành động và điều người đọc không được bỏ sót; không dùng làm nền của cả một mục.

## Typography

**Display Font:** Saira (variable, có trục độ rộng)
**Body Font:** Barlow
**Code Font:** phông monospace của hệ điều hành

Hai phông đều có đủ dấu tiếng Việt và được tự host.

### Hierarchy

- **Display:** chỉ cho tiêu đề chính. Từ 1200 px cỡ chữ tính theo độ rộng khung đua (`4.3cqw`, tiếng Việt `3.85cqw`).
- **Headline:** tiêu đề từng mục.
- **Title:** tiêu đề trong mục, tên biển, nút bấm.
- **Body:** đoạn văn, dòng dài không quá khoảng 40rem.
- **Code:** chỉ cho lệnh người đọc gõ.

## Layout

Từ 1200 px, màn hình đầu là một khung 1440 × 836 đơn vị, mọi thành phần đặt theo `cqw`; khung rộng tối đa 1440 px và canh giữa. Từ 1200 đến 1359 px, các biển được thu hẹp khoảng cách. Dưới 1200 px các phần xếp dọc, từ 900 px thành hai cột, và bốn biển thành lưới hai cột từ 640 px. Dưới màn hình đầu, nội dung rộng tối đa 68rem, chừa bên trái cho vạch đường (14 px khi hẹp, 72 px khi rộng). Khoảng cách dọc giữa các mục là `section` hoặc `section-wide`. Mục về đích cao khoảng 80% chiều cao cửa sổ để vạch đích đi qua được vị trí của xe.

## Elevation & Depth

Không dùng bóng đổ mờ. Độ sâu đến từ nền thành phố bị phủ tối, quầng đèn đường và viền của biển. `box-shadow` chỉ dùng làm vành đặc quanh biển cao tốc và hộ lan. `text-shadow` chỉ dùng để chữ trong màn hình game đọc được trên hình mặt đường.

## Shapes

Biển cao tốc: nền xanh, đường viền trắng nằm trong một vành xanh, bo góc `md`. Màn hình và khung hình bo góc `lg` với viền màu hộ lan 6 px, nút và nhãn bo tròn hết cỡ. Số thứ tự nằm trong hình tròn trắng chữ xanh.

## Components

### Buttons

Biển vàng bo tròn, chữ Saira đậm. Hover dùng `sign-hover`, active `#f0c200`, focus viền 3 px (vàng trên nền đêm, trắng trên biển xanh).

### Signboard (bốn bước)

Biển cao tốc, số trạm, tiêu đề là một nút bấm. Trạm đang xem có thêm vành vàng và `aria-current="step"`.

### Requirement board

Nền mực, viền vàng 3 px, dòng đầu màu vàng. Dành cho điều kiện bắt buộc.

### Trackside screen

Khung viền màu hộ lan, hai chân đỡ, gồm thanh tên game, câu người dùng gõ, hình game và dòng giá bằng ADA test. Hình game hiện dần theo bốn trạm. Ở trạm 4, game tự chạy lặp lại: đường trôi, xe đổi làn, ăn xu, né rào chắn.

### Agent guide

Mục nền đêm. Bốn nút chọn agent bo tròn (nút đang chọn nền vàng), đồng bộ với lựa chọn ở trạm 1. Mỗi agent có ba biển cao tốc đánh số, mỗi biển một hình vẽ cửa sổ ứng dụng: nền xám nhạt, viền mực, chỉ vẽ nút cần bấm, có vòng vàng và nhãn "bấm vào đây". Tên nút trong hình giữ nguyên tiếng Anh như trên ứng dụng.

Sau hai câu dán cho agent là phần bàn ý tưởng, chưa cài gì: một dòng dẫn sang Game Atlas cho người chưa có ý tưởng, ba điều Hydra mang lại, rồi hai biển (cạnh nhau từ 900 px): duyệt spec, có hình thư mục `docs/game-specs/` với năm tệp và dấu đã duyệt, và học Hydra bằng hình (skill `learn-hydra`, câu hỏi có nút sao chép). Tiếp theo mới đến phần mở Hydra Head đầu tiên. Agent chạy lệnh, nên phần này không có terminal. Trước hết là biển hỏi cho agent dùng Chrome, kèm dải vàng nói agent thấy được các cửa sổ đang mở. Sau đó là ba biển đánh số cho cách làm tay (mở Hexcore, tạo head, sao chép địa chỉ); biển thứ ba có hai hình (head đang mở và tab Connect) và chiếm trọn một hàng. Hình Hexcore ghi tên nút theo ngôn ngữ của trang, vì Hexcore có cả tiếng Anh và tiếng Việt. Cuối phần là một biển nói agent làm game theo spec trong chat mới; câu mở chat do agent đưa, trang không ghi.

### Header

Thanh nền đêm dính ở đầu trang, gạch chân màu hổ phách: logo, liên kết tới bốn mục, GitHub, nút "Bắt đầu" và đổi ngôn ngữ. Mục đang xem được tô nền xanh cao tốc. Dưới 1100 px, liên kết cuộn ngang và ẩn nút "Bắt đầu".

### Footer

Hai dòng canh giữa trên nền `deep`, gạch trên màu hổ phách: dòng bản quyền, rồi liên kết GitHub, npm và Giấy phép. Ghi chú về logo, phông chữ và icon nằm ở trang Giấy phép (`/licenses/`, `/vi/licenses/`): một cột chữ trên nền `deep`, hai bên là thành phố đêm, không có chuyển động.

### Glossary

Một `details` đóng sẵn trong biển thanh toán, chứa giải thích thuật ngữ.

### Say box

Biển cao tốc chứa câu người dùng dán cho agent, có nút sao chép màu vàng. Không có JavaScript thì câu vẫn bôi chọn được.

Bên nhãn của câu cài skill có số phiên bản: một liên kết chữ thường tới changelog. Dưới hai câu là dòng gập sẵn để cập nhật skill (`details`, không viền), bên trong là một biển cùng kiểu gồm câu để dán và lệnh cho terminal.

### Lộ trình

Mục "Lộ trình" (`#roadmap`), sau phần đưa game lên mạng: tám chặng từ 0 đến 7 trên một đoạn đường dọc, số chặng là biển tròn đứng trên đường. Chặng đã có: biển xanh cao tốc, đường vạch liền, nhãn vàng ghi "Đã có" kèm tên template. Chặng sắp có: viền đứt, nền tối, đường vạch đứt, nhãn viền đứt ghi "Sắp có" kèm phiên bản, không có lệnh hay tên template. Mỗi chặng là một `details`: bạn học gì, làm gì, một ví dụ; địa chỉ `#roadmap-<id>` mở chặng đó và tô viền vàng. Dưới đường là liên kết milestones, câu hỏi có cần smart contract không và một Say box.

### Lane

Đường cao tốc dọc bên trái có đèn đường và một xe đứng yên giữa khung nhìn khi cuộn (`position: sticky`). Xe quay mũi theo chiều cuộn; khi đổi chiều, nó quay đầu trong khoảng 0,7 giây và để lại vệt lốp. Đuôi đèn hậu dài theo tốc độ cuộn.

### Finish

Mục cuối trang bắt đầu bằng vạch ca rô. Khi vạch đi qua xe, chữ "Về đích!" đập vào, hai lá cờ phất, xe quay một vòng ăn mừng, pháo giấy và pháo hoa theo màu của game chạy khoảng 3,4 giây rồi tự xoá. Hiệu ứng lặp lại khi người đọc cuộn lên rồi cuộn xuống lại.

### Đường lên mạng

Mục "Từ máy tính đến HydraOne": năm biển cao tốc đánh số cùng kiểu với phần hướng dẫn mở agent, nối với nhau bằng một đoạn mặt đường vạch hổ phách (ngang khi các biển nằm cùng hàng, dọc khi xếp một cột). Mỗi biển có tiêu đề, người thực hiện, một câu và một hình; bước người dùng tự làm có nhãn vàng. Biển bước 3 có hình địa chỉ, tô vàng tên game, tô cyan tên tài khoản. Biển bước 5 rộng gấp đôi, liệt kê các việc từ tạo app đến khi HydraOne publish, một dòng cho bản kế tiếp, cạnh hình form release của Developer Portal. Từ 1200 px là ba cột, từ 700 px hai cột, hẹp hơn một cột.

Dưới năm biển là câu để dán cho agent (Say box), rồi chặng thứ hai "Sau đó: cho người chơi trả tiền": một vạch đứt màu hổ phách ngăn hai chặng, một dòng phụ, bốn chip điều kiện (chỉ ADA test trên preprod, chưa kiểm toán, studio phải được duyệt, HydraOne vận hành head), rồi năm biển cùng kiểu đánh số tiếp từ 6 đến 10. Hình vẽ gồm trang `Hydra head` của Developer Portal, thư mục `.secrets/`, `wrangler.jsonc`, phần tóm tắt của `npm run deploy` trong ô chat của agent và bảng số dư trong game đã publish. Mọi địa chỉ trong hình là chữ giữ chỗ, không có token. Sau các biển là câu để dán và ba ghi chú.

### Game Atlas

Trang riêng `/gameplay-atlas/` cùng header, footer và nền đêm: tiêu đề vàng, một câu dẫn, ba biển cao tốc đánh số (xem, chọn tối đa ba, sao chép), rồi bộ lọc và 73 thẻ chia 12 nhóm. Mỗi thẻ có nhãn "Dùng được hôm nay" hoặc "Sắp có" kèm phiên bản, và link tới chặng tương ứng của Lộ trình. Mỗi nhóm có một hình SVG phẳng (`src/render/atlas-art.ts`). Đầu mỗi thẻ là một cảnh 320 x 160 vẽ đúng ví dụ của cơ chế (`src/render/mech-art/`, mỗi nhóm một file, dụng cụ vẽ ở `kit.ts`): không có chữ, không giống game đã phát hành. Thẻ mở tại chỗ bằng `details`; thẻ đã chọn có viền vàng. Thanh các lựa chọn màu xanh cao tốc dính ở chân cửa sổ, gồm nhãn từng cơ chế, câu gửi cho agent và nút sao chép. Không có JavaScript thì bộ lọc, nút chọn và thanh này bị ẩn, mọi thẻ vẫn đọc được.

### Hai template

Cuối mục game: hai biển xanh cao tốc cạnh nhau (xếp dọc khi hẹp hơn 700 px), mỗi biển có tên template, một dòng và lệnh `hydraone create` trên nền mực. Dưới hai biển là một dòng: agent hỏi người thắng có nhận ADA không rồi chọn.

### Doanh thu của studio

Mục riêng ngay sau mục game. Ba biển cao tốc với tỉ lệ thật lớn màu vàng biển hiệu (100%, 100%, 10%): gói xu, lượt chơi đơn, lượt đua đối kháng. Dưới đó là một thanh chia 1/9 cho 100 lượt đua đối kháng (vàng là phần studio), rồi hai ý có icon: tiền tự về ví và studio tự đặt tỉ lệ. Mọi số là phép tính bằng ADA test, không phải số liệu thu nhập.

### Đường đi của tiền

Trong biển "Người chơi thanh toán": ba chặng đọc từ trái sang phải (dọc khi hẹp hơn 900 px): nạp, trong Hydra Head, rút. Mỗi chặng mở đầu bằng thời gian chờ, để người đọc thấy ngay chặng nào chậm, chặng nào tức thì. Chỉ head được đóng khung (viền hổ phách, nền mặt đường), với chữ vàng "Ngay lập tức" và bốn trạm trên đường liền. Hai chặng trên Cardano nằm ngoài khung, đường vẽ bằng vạch đứt. Phí đặt trong nhãn bo góc dưới chặng nạp và chặng rút.

## Iconography

Icon giao diện lấy từ Phosphor (MIT), kiểu `fill` hoặc `bold`; logo agent và công cụ lấy từ SVG Logos (CC0), cả hai qua Iconify và nhúng vào HTML lúc build (`src/render/icons.ts`). Logo agent nằm trong đĩa tròn trắng. Icon đi kèm chữ, không thay chữ.

## Do's and Don'ts

### Do:

- **Do** ghi rõ "hình vẽ, không phải ảnh chụp" cạnh mọi hình mô phỏng sản phẩm.
- **Do** ghi "ADA test" ở mọi chỗ có số tiền.
- **Do** giữ mỗi mục ngắn: tiêu đề, một dòng phụ, một icon hoặc hình. Giải thích dài thì gập lại.
- **Do** kiểm tra lại tài liệu của ứng dụng trước khi sửa hình hướng dẫn; không vẽ nút chưa được xác nhận.
- **Do** nối phần mới vào vạch đường bên trái thay vì ngắt nó.
- **Do** đánh dấu bước chưa làm được bằng viền đứt và chữ; không đặt dấu tích lên bước đó.
- **Do** giữ tương phản chữ đạt WCAG AA trên từng nền.

### Don't:

- **Don't** thêm bóng đổ mờ, gradient trên chữ hay hiệu ứng kính.
- **Don't** đặt một dòng chữ nhỏ phía trên tiêu đề (eyebrow).
- **Don't** thêm chuyển động tự chạy mà nút tạm dừng không dừng được và kéo dài quá năm giây; tắt chuyển động khi người dùng chọn `prefers-reduced-motion`.
- **Don't** dùng logo, số liệu, trích dẫn hay ngày phát hành chưa được xác nhận.
