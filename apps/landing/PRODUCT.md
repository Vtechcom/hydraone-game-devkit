# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Trang tĩnh: Vite, TypeScript và CSS thuần. Không có backend, không theo dõi người dùng, không tải tài nguyên bên ngoài lúc chạy.

## Users

- Đối tượng chính: người muốn làm game bằng coding agent và muốn bán lượt chơi hoặc xu trong game; phần lớn chưa biết blockchain, một số mới chỉ dùng khung chat AI. Người mới có thể chưa biết terminal là gì.
- Đối tượng phụ: lập trình viên Cardano muốn xem devkit hoạt động ra sao.

## Product Purpose

HydraOne Game Devkit gồm một skill cho coding agent, một CLI và hai template game có sẵn phần thanh toán, cùng một skill thứ hai không bắt buộc (`learn-hydra`) dạy Hydra bằng hình. Người dùng mô tả game, agent hướng dẫn họ tự mở một Hydra Head trên máy mình rồi dựng game để chơi thử bằng tiền test. Sau đó game lên mạng thành bản demo miễn phí, rồi có thể bán bằng ADA test qua Hydra Head dùng chung của HydraOne. Trang landing cần giúp người đọc hiểu devkit là gì, biết rằng cần một coding agent trên máy của chính mình, và bắt đầu theo phần hướng dẫn mở agent.

## Positioning

Một câu mô tả game trở thành một game chơi được trên máy của bạn, có sẵn luồng mua lượt và mua xu trên Hydra Head chạy local với tiền test. Game đã deploy kết nối được với head dùng chung của HydraOne, nơi người chơi nạp và rút ADA test.

## Operating Context

- Cần một coding agent chạy trên máy của người dùng: Claude Code, Codex, OpenCode hoặc Antigravity. Khung chat AI trên web (ChatGPT, claude.ai) và phiên chạy trên cloud không dùng được.
- Lúc bắt đầu chỉ cần Node.js 22.20 trở lên. Docker chỉ cần sau khi người dùng duyệt spec.
- Các bước của người dùng: chọn agent, tạo thư mục dự án, cài skill, kể ý tưởng. Agent hỏi từng câu, gợi ý, rồi viết spec vào `docs/game-specs/` (`README.md`, `spec-gameplay-v1.md`, `spec-economy-v1.md`, `spec-screens-v1.md`, `plan-build-v1.md`); người dùng đọc và duyệt, chưa có code và chưa cài gì. Sau đó agent mới chuẩn bị máy, mở Hydra Head, rồi làm game trong một chat mới. Agent chạy lệnh; người dùng đồng ý, đăng nhập, bấm Allow và ký ví.
- Mở head: agent cài Hexcore và chạy nó ở nền, sau khi nói mỗi lệnh làm gì. Agent hỏi một lần có được dùng Chrome không: được thì agent tự mở Hexcore và tạo head; không thì người dùng làm theo hình (hoàn tất thiết lập, New Head, Create head, Start, Connect your app, sao chép URL WebSocket) rồi báo agent nối với game. Secret nằm trong `.secrets/` của game, ngoài git, không dán vào chat.
- Trang hướng dẫn mở agent bằng ứng dụng trên máy tính; người đọc không cần mở terminal (chỉ có lệnh cập nhật skill là tuỳ chọn). Các ứng dụng agent: ứng dụng Claude (nút </>), ứng dụng ChatGPT (Codex), Antigravity và OpenCode Desktop. Người dùng cài skill bằng cách dán một câu cho agent.

## Capabilities and Constraints

- Chế độ mặc định: Hydra Head offline trên máy người dùng, tiền test.
- Thanh toán: mua lượt hoặc mua xu bằng ADA test. Trong game đã deploy, người chơi nạp ADA test từ ví Cardano vào head (khoảng 5 phút, có phí), mua trong head (xác nhận ngay) và rút phần chưa tiêu (không mất phí, vài phút). Trên máy người dùng, số dư có sẵn từ đầu. Xu không đổi thành ADA. Có hai template của cùng một game: `payment` (mặc định, không có thưởng ADA) và `prizes` (người thắng ván đua đối kháng nhận ADA test ngay trong head), tạo bằng `hydraone create --template prizes`; game tạo trước đó thêm thưởng theo `prizes.md`. Trang nêu kèm lưu ý rằng luật về tiền thưởng khác nhau theo khu vực.
- Doanh thu của studio với template `prizes`, cần được nêu nổi bật: gói xu 100%, lượt chơi đơn 100%, lượt đua đối kháng 10% khi một lượt giá 1 ADA test và thưởng 0,9 mỗi người; studio đổi tỉ lệ bằng `economy.prizePerDriverLovelace`. Tiền tự về ví studio khi tích đủ 1 ADA test, không mất phí; 1 ADA test nằm lại ví thưởng một lần. Chỉ nêu tỉ lệ và phép tính bằng ADA test, không hứa thu nhập.
- Game mẫu: Neon Racer Arena, đua xe nhìn từ trên xuống. Đua với bot, hoặc 2 đến 4 người trong một phòng. Đua đối kháng có vật phẩm để tranh giành, xe va vào nhau và tốc độ tăng dần.
- Chỉ hỗ trợ preprod.
- Skill `learn-hydra`: người mới hỏi agent "Teach me Hydra with pictures" hoặc "Dạy tôi về Hydra bằng hình"; bài học mất vài phút, không cần Docker hay head. Agent đề nghị cài skill này và mở nó ở một phiên riêng.
- Người chơi bắt buộc dùng ví có sẵn (embedded wallet) của HydraOne, đăng nhập bằng email. Ví extension như Eternl không ký được thanh toán trong head.
- Mã nguồn mở, Apache-2.0: https://github.com/Vtechcom/hydraone-game-devkit
- **Trang mô tả devkit hoàn chỉnh theo thiết kế**, hiện có hai template của game Neon Racer Arena.
- Đưa game lên mạng không cần server riêng: bản demo chạy trên gói miễn phí của Cloudflare và không bán gì. Lên marketplace của HydraOne cần được HydraOne duyệt. Trên preprod, HydraOne vận hành một head dùng chung và dịch vụ nạp cho studio đã được duyệt: studio bật trong Developer Portal (trang "Hydra head"), rồi nối game đã deploy. Người chơi nạp bằng ví HydraOne và trả phí nạp; rút không mất phí. Trên máy người dùng, `hydraone dev` chạy một dịch vụ giả lập để thử. Trang nêu rằng chỉ dùng ADA test trên preprod, chưa được kiểm toán, studio phải được duyệt trước và head dùng chung do HydraOne vận hành.
- Ngôn ngữ trang: tiếng Anh và tiếng Việt, có nút chuyển.
- Địa chỉ trang: https://game-devkit.hydraone.app.

## Brand Commitments

- Tên: HydraOne Game Devkit.
- Dùng logo HydraOne để người đọc nhận ra thương hiệu. Logo là dấu hiệu thương hiệu, không nằm trong giấy phép Apache-2.0.
- Màu sắc và phong cách của trang devkit được thiết kế riêng, không bắt buộc giống web HydraOne.
- Giọng điệu: hào hứng kiểu người làm game, nói thẳng, giải thích thuật ngữ blockchain bằng lời thường. Không dùng giọng quảng cáo crypto, không hứa lợi nhuận.

## Evidence on Hand

- Có: repo public, giấy phép Apache-2.0, logo HydraOne, danh sách coding agent được hỗ trợ, các bước sử dụng.
- Chưa có: ảnh chụp game hoặc dev host, người dùng, số liệu, trích dẫn, logo đối tác, ngày phát hành. Không được tự tạo ra các nội dung này; minh hoạ phải được vẽ hoặc viết bằng code và không được giả làm ảnh chụp sản phẩm.

## Product Principles

1. Người đọc hiểu devkit là gì và cần gì trước khi thấy bất kỳ thuật ngữ blockchain nào.
2. Trang chỉ nói những gì devkit hoàn chỉnh làm được theo thiết kế; không thêm số liệu, người dùng, ngày phát hành hay lời hứa thu nhập.
3. Thuật ngữ blockchain đi kèm lời giải thích bằng ngôn ngữ thường ngày.
4. Tiền trong trang luôn được gọi rõ là tiền test.
5. Người đọc không cần biết trước terminal là gì để làm theo; chỗ nào cần bấm hoặc gõ thì có hình vẽ chỉ đúng vị trí, và hình luôn ghi là hình vẽ.

6. Ít chữ: mỗi ý có tiêu đề ngắn, tối đa một dòng phụ và một icon hoặc hình; phần giải thích dài được gập lại.

## Accessibility & Inclusion

WCAG AA về độ tương phản, dùng được bằng bàn phím, tôn trọng `prefers-reduced-motion`, hiển thị được từ chiều rộng 360 px.
