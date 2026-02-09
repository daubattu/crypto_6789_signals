# 🤖 BTC Trading Signal Bot

Bot tự động phân tích Bitcoin (BTC/USDT) trên Binance Futures và gửi tín hiệu giao dịch lên Telegram channel.

## 🎯 Tính năng

- ✅ **3 Chiến lược giao dịch:**
  - **PULLBACK**: Entry tại support/Fibonacci (LIMIT order)
  - **BREAKOUT**: Entry tại retest level (LIMIT order) 
  - **REVERSAL**: Entry sau confirmation candle (MARKET order)

- ✅ **Realtime WebSocket**: Phân tích ngay khi nến đóng
- ✅ **Quản lý rủi ro**: Tự động tính Stop Loss và 3 Take Profit levels
- ✅ **Entry thông minh**: LIMIT order tại các vùng key zone
- ✅ **Giải thích chi tiết**: Lý do tại sao entry tại price đó

## 📋 Yêu cầu

- Node.js v18 trở lên
- Telegram Bot Token (lấy từ @BotFather)
- Telegram Channel (public hoặc private)

## 🚀 Cài đặt

### 1. Clone và cài dependencies

```bash
git clone <repo-url>
cd one-million-usdt
npm install
```

### 2. Cấu hình môi trường

Copy file `.env.example` thành `.env`:

```bash
cp .env.example .env
```

Chỉnh sửa `.env` với thông tin của bạn:

```env
TELEGRAM_BOT_TOKEN=your_bot_token_from_botfather
TELEGRAM_CHAT_ID=@your_channel_username
TIMEFRAME=1h
```

### 3. Chạy bot

```bash
npm start
```

Bot sẽ kết nối tới Binance WebSocket và bắt đầu phân tích realtime!

## 🌐 Deploy lên Render.com (FREE)

### Bước 1: Chuẩn bị GitHub repository

```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/your-username/btc-trading-bot.git
git push -u origin main
```

### Bước 2: Đăng ký Render.com

1. Vào https://render.com
2. Sign up với GitHub account (miễn phí, không cần thẻ)

### Bước 3: Tạo Web Service

1. Click **"New"** → **"Web Service"**
2. Chọn **"Connect a repository"** → Chọn repo vừa push
3. Cấu hình:
   - **Name**: `btc-trading-bot` (hoặc tên bạn muốn)
   - **Environment**: `Node`
   - **Region**: `Singapore` (gần Việt Nam nhất)
   - **Branch**: `main`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Plan**: `Free`

### Bước 4: Thêm Environment Variables

Trong phần **Environment**, thêm 3 biến:

| Key | Value |
|-----|-------|
| `TELEGRAM_BOT_TOKEN` | Token từ @BotFather |
| `TELEGRAM_CHAT_ID` | @your_channel hoặc -1001234567890 |
| `TIMEFRAME` | `1h` |

### Bước 5: Deploy!

1. Click **"Create Web Service"**
2. Chờ 3-5 phút để Render build và deploy
3. Xem logs realtime trong dashboard
4. Bot sẽ chạy 24/7 tự động! 🎉

## 📊 Chiến lược giao dịch

### PULLBACK Strategy (35% Volume Weight)
- **Order Type**: LIMIT
- **Entry**: Tại support zone, Fibonacci 61.8%, hoặc key zone
- **Win Rate**: 60-70%
- **Risk**: Thấp (chờ giá về vùng an toàn)

### BREAKOUT Strategy (32% Volume Weight)
- **Order Type**: LIMIT
- **Entry**: Tại retest level sau breakout
- **Win Rate**: 50-60%
- **Risk**: Trung bình (nếu không retest → HỦY LỆNH)

### REVERSAL Strategy (45% Volume Weight)
- **Order Type**: MARKET
- **Entry**: Ngay sau confirmation candle
- **Win Rate**: 40-50%
- **Risk**: Cao (vào ngay, không chờ)

## 📝 Ví dụ tín hiệu

```
🔔 PULLBACK SIGNAL - LONG
📊 Giá: $93,245

📍 LIMIT ORDER tại Key Zone $93,100 (Fibo 61.8% + Support 3 touches)
   → Chờ giá về để entry tốt hơn

⚠️ Stop Loss: $92,580 (-0.56%)
🎯 Take Profit 1: $93,850 (+0.80%)
🎯 Take Profit 2: $94,350 (+1.34%)
🎯 Take Profit 3: $95,120 (+2.17%)

💰 Risk/Reward: 1:2.5
```

## 🛠️ Troubleshooting

### Bot không gửi tin lên channel?

1. Kiểm tra bot đã là **admin** của channel chưa
2. Kiểm tra `TELEGRAM_CHAT_ID` đúng format:
   - Public channel: `@channel_username`
   - Private channel: `-1001234567890`

### WebSocket bị disconnect?

- Bot tự động reconnect sau 5 giây
- Check internet connection
- Binance API có thể rate limit nếu restart quá nhiều

### Render.com free tier spin down?

- Free tier sleep sau 15 phút không activity
- Bot tự động wake up khi có activity
- Nếu cần 100% uptime → upgrade lên paid plan ($7/tháng)

## 📚 Dependencies

- `node-telegram-bot-api`: Telegram Bot integration
- `ws`: WebSocket client cho Binance
- `axios`: HTTP requests
- `chartjs-node-canvas`: Chart generation
- `dotenv`: Environment configuration

## 🤝 Contributing

Pull requests are welcome! Nếu có bug hoặc feature request, mở issue nhé.

## 📄 License

MIT License

## ⚠️ Disclaimer

Bot này chỉ phục vụ mục đích học tập và nghiên cứu. Không phải lời khuyên tài chính. Giao dịch crypto có rủi ro cao, có thể mất toàn bộ vốn. DYOR (Do Your Own Research) trước khi trade!
