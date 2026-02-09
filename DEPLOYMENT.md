# 🚀 HƯỚNG DẪN DEPLOY BOT LÊN RENDER.COM

## Bước 1: Push code lên GitHub

### 1.1. Tạo repository mới trên GitHub
- Vào https://github.com/new
- Tên repo: `btc-trading-bot` (hoặc tên bạn thích)
- Chọn **Private** (nếu không muốn public)
- **KHÔNG** tick "Initialize with README" (vì đã có rồi)
- Click **Create repository**

### 1.2. Push code từ máy local

Mở terminal trong folder `one-million-usdt` và chạy:

```bash
# 1. Initialize git (nếu chưa có)
git init

# 2. Add tất cả files
git add .

# 3. Commit
git commit -m "Initial commit: BTC Trading Bot with 3 strategies"

# 4. Đổi branch thành main
git branch -M main

# 5. Thêm remote (THAY your-username và repo-name)
git remote add origin https://github.com/your-username/btc-trading-bot.git

# 6. Push lên GitHub
git push -u origin main
```

**Lưu ý**: Nếu bị hỏi username/password:
- Username: Tên GitHub của bạn
- Password: Dùng **Personal Access Token** (không phải password GitHub)
  - Tạo token tại: https://github.com/settings/tokens
  - Chọn: **Generate new token (classic)**
  - Scopes: Tick **repo**
  - Copy token và paste làm password

---

## Bước 2: Deploy trên Render.com

### 2.1. Đăng ký Render.com
1. Vào https://render.com
2. Click **"Sign Up"**
3. Chọn **"Sign up with GitHub"**
4. Authorize Render để access GitHub repos

### 2.2. Tạo Web Service mới
1. Trong dashboard, click **"New +"** → **"Web Service"**
2. Chọn repository `btc-trading-bot` vừa push
3. Nếu không thấy repo:
   - Click **"Configure account"**
   - Grant access cho repo đó

### 2.3. Cấu hình Service

Fill form như sau:

| Field | Value |
|-------|-------|
| **Name** | `btc-trading-bot` |
| **Region** | `Singapore` (gần VN nhất) |
| **Branch** | `main` |
| **Runtime** | `Node` |
| **Build Command** | `npm install` |
| **Start Command** | `npm start` |
| **Instance Type** | `Free` |

### 2.4. Thêm Environment Variables

Scroll xuống phần **Environment Variables**, click **"Add Environment Variable"**:

**Variable 1:**
- Key: `TELEGRAM_BOT_TOKEN`
- Value: `8263252052:AAEzHCxknNAQSaGvuYQYps6fcbI9PS31epw`

**Variable 2:**
- Key: `TELEGRAM_CHAT_ID`
- Value: `@crypto_6789_signals`

**Variable 3:**
- Key: `TIMEFRAME`
- Value: `1h`

### 2.5. Deploy!

1. Click **"Create Web Service"**
2. Render sẽ:
   - Clone repo từ GitHub
   - Chạy `npm install`
   - Chạy `npm start`
   - Bot bắt đầu hoạt động!

3. Xem logs realtime:
   - Tab **"Logs"** để xem bot đang làm gì
   - Nếu thấy `✅ Connected to Binance WebSocket` → Thành công!

---

## Bước 3: Kiểm tra Bot hoạt động

### 3.1. Xem logs trên Render
- Tab **"Logs"** sẽ hiển thị:
  ```
  ✅ Connected to Binance WebSocket for btcusdt 1h
  📊 Analyzing BTC/USDT...
  Current price: $93,245
  ```

### 3.2. Kiểm tra Telegram Channel
- Vào channel `@crypto_6789_signals`
- Chờ nến 1h đóng (mỗi giờ đúng XX:00)
- Bot sẽ tự động gửi tín hiệu nếu tìm thấy setup

---

## Troubleshooting

### ❌ Build failed: "Module not found"
→ Kiểm tra `package.json` có đầy đủ dependencies chưa
→ Thử build lại: Click **"Manual Deploy"** → **"Deploy latest commit"**

### ❌ Bot không gửi tin lên channel
→ Kiểm tra bot đã là **admin** của channel chưa
→ Kiểm tra `TELEGRAM_CHAT_ID` đúng chưa (phải có @ hoặc bắt đầu bằng -100)

### ❌ WebSocket disconnected liên tục
→ Check internet của Render (có thể Binance block IP)
→ Bot tự reconnect sau 5 giây
→ Nếu vẫn lỗi → Thử deploy lại

### ⚠️ Free tier sleep sau 15 phút không activity
→ Bình thường, bot tự wake up khi có WebSocket event
→ Nếu cần 100% uptime → Upgrade lên paid ($7/tháng)

---

## Cập nhật code sau khi deploy

Khi sửa code trên máy local, push lên GitHub:

```bash
git add .
git commit -m "Update: your changes here"
git push
```

Render sẽ **tự động deploy** lại (auto-deploy enabled trong render.yaml)!

---

## Thông tin Free Tier Render.com

- **750 giờ/tháng**: Đủ cho 1 bot chạy 24/7
- **WebSocket support**: ✅ Hoạt động bình thường
- **Auto-deploy**: ✅ Push code → Tự động update
- **Logs realtime**: ✅ Xem console.log trực tiếp
- **Spin down**: Bot sleep sau 15 phút idle (wake up tự động)

---

## 🎉 DONE!

Bot giờ đã chạy 24/7 trên cloud, không cần để máy tính bật nữa!

Xem logs: https://dashboard.render.com/web/your-service-name

Telegram channel: @crypto_6789_signals
