# ShopBot AI – Hệ thống tích hợp

Gồm 2 backend chạy đồng thời, dùng chung **1 MongoDB** + **1 JWT_SECRET**:

| Service             | Port  | Stack              | Vai trò                           |
|---------------------|-------|--------------------|-----------------------------------|
| Chatbot (Flask)     | 5000  | Python + Flask     | Trang trial, chat, stats user     |
| Admin API (Express) | 5001  | Node.js + Express  | API quản trị                      |
| Admin UI (Vite)     | 5173  | React + Vite       | Giao diện admin                   |
| MongoDB             | 27017 | —                  | Database chung `shopbota`         |

## Kịch bản người dùng

```
┌─────────────────────────────────────────────────────────────────┐
│  Trang chủ /  (chưa login)                                      │
│  └── Chat trial: không lưu, F5 → mất hết, không có Recents      │
│      └── [Đăng nhập] → /login                                   │
└─────────────────────────────────────────────────────────────────┘
                            ↓
        ┌───────────────────┴────────────────────┐
        ↓                                        ↓
  role = user                              role = admin
        ↓                                        ↓
  / (chatbot full)                         /admin-redirect
  - Chat có lưu                           → http://localhost:5173
  - Recents                                 (Admin Dashboard)
  - Stats /stats (SP đã click)
```

## 1. Cài MongoDB

Chọn 1 cách:

**Cách A — Docker (nhanh nhất)**
```bash
docker run -d --name shopbot-mongo -p 27017:27017 -v shopbot-data:/data/db mongo:7
```

**Cách B — Atlas Cloud miễn phí**
- Đăng ký tại https://www.mongodb.com/cloud/atlas/register
- Tạo cluster M0 Free, lấy connection string
- Dùng URI: `mongodb+srv://...mongodb.net/shopbota?retryWrites=true&w=majority`

## 2. Cấu hình `.env` — DÙNG CHUNG GIỮA 2 SERVICE

Tạo 2 file `.env` với **JWT_SECRET giống nhau**:

**`chatbot/.env`**:
```env
MONGO_URI=mongodb://localhost:27017/shopbota
JWT_SECRET=your_super_secret_jwt_key_change_in_production
SECRET_KEY=flask-session-key-bat-ky
BCRYPT_ROUNDS=12
ADMIN_URL=http://localhost:5173

AI_BACKEND=llamacpp
LLAMACPP_MODEL_PATH=models/llama-3.2-3b-instruct-q4_k_m.gguf
```

**`admin/.env`**:
```env
PORT=5001
MONGO_URI=mongodb://localhost:27017/shopbota
JWT_SECRET=your_super_secret_jwt_key_change_in_production
JWT_EXPIRES_IN=7d
BCRYPT_ROUNDS=12
NODE_ENV=development
CLIENT_URL=http://localhost:5173
```

> ⚠️ Hai file `.env` PHẢI có cùng `JWT_SECRET`, `MONGO_URI`, `BCRYPT_ROUNDS`. Khác nhau là token không xài qua lại được.

## 3. Cài đặt & khởi động

### Bước 1 — Chatbot Flask
```bash
cd chatbot
pip install -r requirements.txt
cd backend
python app.py
# → Tự seed admin user (admin@dashboard.com / Admin@12345)
# → Tự seed test user (user@test.com / User@12345)
# → Chạy tại http://localhost:5000
```

### Bước 2 — Admin API (terminal khác)
```bash
cd admin
npm install
node src/utils/seed.js   # tạo admin user (skip nếu Flask đã seed)
PORT=5001 npm run dev    # hoặc: PORT=5001 node src/app.js
# → http://localhost:5001
```

### Bước 3 — Admin UI (terminal khác)
```bash
cd admin/frontend
npm install
# Đảm bảo VITE_API_URL trỏ về admin API
echo "VITE_API_URL=http://localhost:5001/api" > .env.local
npm run dev
# → http://localhost:5173
```

## 4. Tài khoản test

| Loại  | Email                   | Mật khẩu      | Truy cập                |
|-------|-------------------------|---------------|-------------------------|
| User  | user@test.com           | User@12345    | Chat + Stats cá nhân    |
| Admin | admin@dashboard.com     | Admin@12345   | Admin Dashboard         |

## 5. Cấu trúc collection chung

```
shopbota/
├── user              ← admin tạo + chatbot register
├── conversations     ← chatbot ghi, admin xem
├── searchlogs        ← chatbot ghi
├── clicklogs         ← chatbot GHI, admin chỉ ĐỌC
├── products          ← admin CRUD, chatbot search
├── categories
├── reviews
└── notifications
```

### Click logs flow (chatbot → DB → admin)

```
[1] User click sản phẩm trong chat
    ↓
[2] POST /api/user-stats/click (Flask :5000)
    ↓
[3] click_service.log_click() → db.clicklogs.insert_one()
    ↓ (MongoDB chung 'shopbota')
[4] Admin mở trang /clicks (Vite :5173)
    ↓
[5] GET /api/clicklogs (Node :5001) → ClickLog.find()
    ↓
[6] Render bảng + summary + top products/users
```

Chatbot Flask GHI, admin Node ĐỌC — không có ghi đè/xung đột. Schema chung được Mongoose admin reflect bằng `strict: false`.

### Admin endpoints clicklog mới

| Method | Path                       | Mô tả                                    |
|--------|----------------------------|-----------------------------------------|
| GET    | `/api/clicklogs`           | Paginate list, filter platform/user/date |
| GET    | `/api/clicklogs/summary`   | Tổng, top products, top users, breakdown |

Tất cả yêu cầu `Authorization: Bearer <admin-token>`.

## 6. Test JWT chung

Token sinh bởi Flask đăng nhập sẽ decode được bởi Node admin (và ngược lại). Đã test thực tế.

## 7. Lưu ý quan trọng

- **F5 trang trial mất hết**: đúng yêu cầu — session_id sinh ngẫu nhiên, không lưu localStorage.
- **F5 trang user đã login**: session_id lưu localStorage, restore history qua `/api/chat/history/<sid>`.
- **Admin lỡ vào /**: hiện banner đề nghị mở admin dashboard, vẫn dùng được chat nếu muốn.
- **Schema admin Conversation** đã thêm `strict: false` để chấp nhận field `title`, `last_active` Flask thêm.
- **AI bug "lần 2, 3 không chính xác"** đã fix: lỗi do nhồi history (chứa user message hiện tại) + thêm context (cũng chứa user message) → model thấy 2 lần → confuse. Giờ history đã trim message trùng + system prompt rõ "chỉ dùng sản phẩm trong DANH SÁCH NÀY".
