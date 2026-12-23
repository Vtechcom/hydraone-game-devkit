# AGENTS.md

Hướng dẫn cho agent làm việc trong repo này.

## Quy tắc

- Đọc `docs/internal/spec.md` trước nếu có trên máy. Phần chưa có trong spec thì dừng và hỏi, không tự thiết kế.
- Trao đổi với Ania bằng tiếng Việt. Code, comment, commit, skill và thông báo CLI bằng tiếng Anh.
- Commit message không có dòng `Co-Authored-By`.
- Mở pull request ở dạng draft, chuyển sang ready khi chuẩn bị merge. CI chỉ chạy với pull request không còn là draft.
- Dùng Vitest. Không viết test cho trường hợp đơn giản. Test thanh toán chạy trên head offline thật, không giả lập hydra-node.
- Không commit khoá, token, `.hydraone/`. Không in chúng ra log.
- Repo public: không đưa URL nội bộ, token hay code của repo private vào.
- Không động vào container, thư mục trạng thái hay tiến trình Hexcore không do devkit tạo ra.

## Lệnh kiểm tra

Cần Node.js 24 (hỗ trợ người dùng từ Node.js 22.14) và pnpm theo trường `packageManager` trong `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:integration # cần Docker
```
