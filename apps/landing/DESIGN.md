---
name: HydraOne Game Devkit landing
description: Một vòng đường đua nhìn từ trên xuống, dùng biển chỉ dẫn bên đường để kể các bước.
colors:
  grass: "#14603a"
  grass-stripe: "#176a40"
  asphalt: "#262a31"
  kerb: "#d8232f"
  sign: "#ffd21f"
  sign-hover: "#ffe371"
  ink: "#10151a"
  night: "#111635"
  paper: "#ffffff"
  teal: "#37e0c2"
  pink: "#ff5ab3"
  cone: "#ff7a1a"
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
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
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

**Creative North Star: "Một vòng đua"**

Trang là một đường đua nhìn từ trên xuống. Cỏ xanh là nền, mặt đường nhựa là mạch dẫn chạy liền qua mọi phần, biển trắng và biển vàng mang nội dung và hành động. Hình minh hoạ được vẽ bằng SVG trong code, phẳng và có viền rõ, luôn ghi là hình vẽ.

**Đặc điểm chính:**

- Màu phủ cả vùng lớn, không chỉ làm điểm nhấn.
- Một vạch đường chạy liền từ vòng đua ở màn hình đầu xuống cuối trang.
- Một chuyển động chính: bốn trạm lần lượt sáng, xe chạy theo, và chạy trọn một vòng khi từ trạm 4 về trạm 1. Rê chuột vào trạm thì dừng ở đó; có nút tạm dừng; người chọn giảm chuyển động chỉ thấy hình đứng yên.

## Colors

Màu lấy từ đường đua: cỏ, nhựa đường, vạch sơn và biển hiệu.

### Primary

- **Cỏ trong sân** (`grass`, `grass-stripe`): nền màn hình đầu, mục "bạn nhận được gì" và bảng tiến độ; hai tông xen kẽ thành sọc cắt cỏ.
- **Vàng biển hiệu** (`sign`): nút hành động, chữ nhấn trên nền tối hoặc nền xanh, viền của bảng điều kiện.

### Secondary

- **Nhựa đường** (`asphalt`): vạch đường và phần cuối trang.
- **Đỏ lề đường** (`kerb`): lề khúc cua, vạch ngăn pit, biển cấm.
- **Xanh đêm** (`night`): màn hình game và mục game mẫu.

### Neutral

- **Trắng** (`paper`): biển chỉ dẫn và các mục đọc dài.
- **Mực** (`ink`): chữ trên nền trắng và nền của bảng điều kiện.

`teal`, `pink` và `cone` chỉ dùng trong hình minh hoạ.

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

Từ 1200 px, màn hình đầu là một khung 1440 × 836 đơn vị, mọi thành phần đặt theo `cqw`; khung rộng tối đa 1440 px và canh giữa. Từ 1200 đến 1359 px, các biển được thu hẹp khoảng cách. Dưới 1200 px các phần xếp dọc, từ 900 px thành hai cột, và bốn biển thành lưới hai cột từ 640 px. Dưới màn hình đầu, nội dung rộng tối đa 68rem, chừa bên trái cho vạch đường (14 px khi hẹp, 72 px khi rộng). Khoảng cách dọc giữa các mục là `section` hoặc `section-wide`.

## Elevation & Depth

Không dùng bóng đổ. Độ sâu đến từ mảng màu liền kề và viền trắng quanh mặt đường, màn hình và hình minh hoạ. `text-shadow` chỉ dùng để chữ trong màn hình game đọc được trên hình mặt đường.

## Shapes

Biển chỉ dẫn bo góc `md`, màn hình và khung hình bo góc `lg` với viền trắng 6 px, nút và nhãn bo tròn hết cỡ. Số thứ tự nằm trong hình tròn nền mực. Hình vẽ dùng khối phẳng: xe nhìn từ trên, xu tròn, chướng ngại vật bo góc.

## Components

### Buttons

Biển vàng bo tròn, chữ Saira đậm. Hover dùng `sign-hover`, active `#f0c200`, focus viền 3 px màu theo nền (vàng trên nền tối, mực trên nền sáng).

### Signboard (bốn bước)

Biển trắng, số trạm, tiêu đề là một nút bấm. Trạm đang xem có viền vàng 4 px và `aria-current="step"`.

### Requirement board

Nền mực, viền vàng 3 px, dòng đầu màu vàng. Dành cho điều kiện bắt buộc.

### Trackside screen

Khung viền trắng, hai chân đỡ, gồm thanh tên game, câu người dùng gõ, hình game và dòng giá bằng ADA test. Hình game hiện dần theo bốn trạm.

### Agent guide

Mục nền xanh đêm. Bốn nút chọn agent bo tròn (nút đang chọn nền vàng), đồng bộ với lựa chọn ở trạm 1. Mỗi agent có ba biển trắng đánh số, mỗi biển một hình vẽ cửa sổ ứng dụng: nền xám nhạt, viền mực, chỉ vẽ nút cần bấm, có vòng vàng và nhãn "bấm vào đây". Tên nút trong hình giữ nguyên tiếng Anh như trên ứng dụng.

Sau hai câu dán cho agent là phần mở Hydra Head đầu tiên: sáu biển đánh số cùng kiểu (terminal, Hexcore, thiết lập, tạo head, lấy token, nối với game). Dòng lệnh nằm trong khung chữ monospace nền xám nhạt, có nút sao chép. Hình terminal dùng cửa sổ nền tối; hình Hexcore ghi tên nút theo ngôn ngữ của trang, vì Hexcore có cả tiếng Anh và tiếng Việt.

### Header

Thanh trắng dính ở đầu trang: logo, liên kết tới bốn mục, GitHub, nút "Bắt đầu" và đổi ngôn ngữ. Mục đang xem được tô nền mực. Dưới 1100 px, liên kết cuộn ngang và ẩn nút "Bắt đầu".

### Glossary

Một `details` đóng sẵn trong mục thanh toán, chứa giải thích thuật ngữ.

### Say box

Biển trắng chứa câu người dùng dán cho agent, có nút sao chép màu vàng. Không có JavaScript thì câu vẫn bôi chọn được.

### Lane

Vạch đường dọc bên trái có một xe đứng yên giữa khung nhìn khi cuộn (`position: sticky`) và vạch đích ca rô trước mục cuối.

### Timing board

Bảng các bước đưa game lên HydraOne, nền mực, đầu bảng trắng; người thực hiện ghi bằng chữ, bước của người dùng và của HydraOne có thêm nhãn màu.

## Iconography

Icon giao diện lấy từ Phosphor (MIT), kiểu `fill` hoặc `bold`; logo agent và công cụ lấy từ SVG Logos (CC0), cả hai qua Iconify và nhúng vào HTML lúc build (`src/render/icons.ts`). Logo agent nằm trong đĩa tròn trắng. Icon đi kèm chữ, không thay chữ.

## Do's and Don'ts

### Do:

- **Do** ghi rõ "hình vẽ, không phải ảnh chụp" cạnh mọi hình mô phỏng sản phẩm.
- **Do** ghi "ADA test" ở mọi chỗ có số tiền.
- **Do** giữ mỗi mục ngắn: tiêu đề, một dòng phụ, một icon hoặc hình. Giải thích dài thì gập lại.
- **Do** kiểm tra lại tài liệu của ứng dụng trước khi sửa hình hướng dẫn; không vẽ nút chưa được xác nhận.
- **Do** nối phần mới vào vạch đường bên trái thay vì ngắt nó.
- **Do** giữ tương phản chữ đạt WCAG AA trên từng nền.

### Don't:

- **Don't** thêm bóng đổ, gradient trên chữ hay hiệu ứng kính.
- **Don't** đặt một dòng chữ nhỏ phía trên tiêu đề (eyebrow).
- **Don't** thêm chuyển động thứ hai cạnh tranh với chiếc xe; tắt chuyển động khi người dùng chọn `prefers-reduced-motion`.
- **Don't** dùng logo, số liệu, trích dẫn hay ngày phát hành chưa được xác nhận.
