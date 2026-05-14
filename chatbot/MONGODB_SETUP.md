# Hướng dẫn cài đặt MongoDB cho ShopBot AI

Dự án dùng MongoDB để lưu: `users`, `conversations`, `products`, `search_logs`.
Nếu không có MongoDB, hệ thống sẽ **tự động dùng in-memory fallback** (mất dữ liệu khi tắt server) — phù hợp cho dev nhanh, **không phù hợp cho production**.

---

## 1. Cài MongoDB

### Cách A — MongoDB Atlas (cloud, miễn phí, KHUYÊN DÙNG)

Phù hợp khi bạn không muốn cài đặt local, muốn deploy được lên server.

1. Truy cập https://www.mongodb.com/cloud/atlas/register → đăng ký tài khoản miễn phí.
2. Tạo cluster **M0 Free** (512MB, đủ cho dự án học tập).
3. Vào tab **Database Access** → tạo user mới (username + password).
4. Vào tab **Network Access** → bấm **Add IP Address** → chọn **Allow Access from Anywhere** (0.0.0.0/0) cho dev. *Production nên giới hạn IP cụ thể.*
5. Vào tab **Database** → bấm **Connect** trên cluster → chọn **Drivers** → **Python** → copy connection string. Dạng:
   ```
   mongodb+srv://<username>:<password>@cluster0.xxxx.mongodb.net/?retryWrites=true&w=majority
   ```
6. Thêm tên database vào URI (sau dấu `/`):
   ```
   mongodb+srv://<username>:<password>@cluster0.xxxx.mongodb.net/ecommerce_chatbot?retryWrites=true&w=majority
   ```

### Cách B — MongoDB local trên Windows

1. Tải MongoDB Community Server: https://www.mongodb.com/try/download/community
2. Cài như phần mềm bình thường, **chọn "Install MongoDB as a Service"**.
3. Sau khi cài, MongoDB tự chạy ở `localhost:27017`.
4. (Tuỳ chọn) Cài **MongoDB Compass** (GUI để xem/sửa dữ liệu).

URI dùng:
```
mongodb://localhost:27017/ecommerce_chatbot
```

### Cách C — MongoDB local trên Linux (Ubuntu/Debian)

```bash
# Import key
curl -fsSL https://www.mongodb.org/static/pgp/server-7.0.asc | \
   sudo gpg -o /usr/share/keyrings/mongodb-server-7.0.gpg --dearmor

# Add repo
echo "deb [signed-by=/usr/share/keyrings/mongodb-server-7.0.gpg] https://repo.mongodb.org/apt/ubuntu jammy/mongodb-org/7.0 multiverse" | \
   sudo tee /etc/apt/sources.list.d/mongodb-org-7.0.list

sudo apt update
sudo apt install -y mongodb-org
sudo systemctl start mongod
sudo systemctl enable mongod   # tự chạy khi boot

# Kiểm tra
mongosh --eval "db.adminCommand('ping')"
```

### Cách D — Docker (nhanh, sạch sẽ nhất)

```bash
docker run -d --name shopbot-mongo \
  -p 27017:27017 \
  -v shopbot-mongo-data:/data/db \
  mongo:7

# Khi muốn dừng: docker stop shopbot-mongo
# Khi muốn xoá hẳn dữ liệu: docker rm -v shopbot-mongo
```

URI: `mongodb://localhost:27017/ecommerce_chatbot`

---

## 2. Cấu hình `.env`

Tạo file `.env` ở thư mục gốc dự án:

```env
# Atlas
MONGO_URI=mongodb+srv://username:password@cluster0.xxxx.mongodb.net/ecommerce_chatbot?retryWrites=true&w=majority

# Hoặc local
# MONGO_URI=mongodb://localhost:27017/ecommerce_chatbot

SECRET_KEY=doi-thanh-chuoi-ngau-nhien-bat-ky
JWT_SECRET=doi-thanh-chuoi-ngau-nhien-khac

# Llama (xem file LLAMA_SETUP.md)
LLAMA_BACKEND=ollama
LLAMA_MODEL=llama3.1:8b-instruct
```

Để Flask đọc `.env` tự động, file `app.py` đã được cập nhật để nạp `python-dotenv`.

---

## 3. Cấu trúc collection

Sau khi chạy lần đầu, MongoDB sẽ có 4 collection:

### `users`
```json
{
  "user_id": "u_5359276861e8",
  "username": "alice",
  "display_name": "Alice",
  "password_hash": "$2b$12$...",
  "created_at": "2026-05-07T14:37:20"
}
```

### `conversations`
```json
{
  "session_id": "fa4abe46-2970-...",
  "user_id": "u_5359276861e8",
  "title": "Laptop sinh viên dưới 15 triệu",
  "messages": [
    {"role": "user", "content": "...", "timestamp": "..."},
    {"role": "assistant", "content": "...", "timestamp": "..."}
  ],
  "preferences": {},
  "created_at": "...",
  "last_active": "..."
}
```

### `products` (seed sẵn 19 sản phẩm)
```json
{
  "id": "SP001",
  "platform": "shopee",
  "name": "Samsung Galaxy A54 5G 128GB",
  "category": "dien-thoai",
  "price": 7990000,
  "specs": {...},
  "seller": {...}
}
```

### `search_logs`
```json
{
  "session_id": "...",
  "query": "Điện thoại Samsung 8 triệu",
  "categories": ["dien-thoai"],
  "price_max": 8000000,
  "result_count": 3,
  "timestamp": "..."
}
```

---

## 4. Index quan trọng

`mongo_client.py` đã tự tạo các index sau:

| Collection      | Index                                 | Mục đích                                       |
|-----------------|---------------------------------------|-----------------------------------------------|
| `products`      | `text(name, description, category)`   | Search full-text                              |
| `products`      | `platform`, `category`, `price`       | Lọc theo nền tảng / loại / giá                |
| `conversations` | `session_id` (unique)                 | Tra cứu phiên                                 |
| `conversations` | `user_id`                             | List recents của 1 user                       |
| `users`         | `username` (unique)                   | Đăng nhập + chống trùng                       |
| `search_logs`   | `timestamp`                           | Analytics theo thời gian                      |

---

## 5. Kiểm tra kết nối nhanh

```bash
cd backend
python -c "from database.mongo_client import init_db, is_connected; \
import flask; app=flask.Flask(__name__); \
app.config['MONGO_URI']='mongodb://localhost:27017/ecommerce_chatbot'; \
init_db(app); print('Connected:', is_connected())"
```

Nếu in `Connected: True` → OK.
Nếu `False` → kiểm tra MongoDB đã chạy chưa, URI đúng chưa.

---

## 6. Backup nhanh

```bash
# Local
mongodump --uri="mongodb://localhost:27017/ecommerce_chatbot" --out=./backup

# Restore
mongorestore --uri="mongodb://localhost:27017/" ./backup
```
