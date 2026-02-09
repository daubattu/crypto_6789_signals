# 🤖 BTC Trading Bot with Telegram Notifications (REALTIME)

Bot phân tích kỹ thuật BTC/USDT Futures và gửi tín hiệu trading lên Telegram ngay khi nến đóng cửa.

## 📋 Tính năng

- ✅ **WebSocket Realtime** - Phân tích ngay khi nến đóng cửa
- ✅ Phân tích xu hướng với EMA, SMA, RSI
- ✅ Tính toán Fibonacci Retracement/Extensions
- ✅ Phát hiện 3 loại strategy: Pullback, Breakout, Reversal
- ✅ Tính toán TP/SL thông minh
- ✅ Gửi thông báo lên Telegram tự động
- ✅ Auto reconnect khi mất kết nối

## 🚀 Cài đặt

### 1. Cài đặt dependencies

```bash
npm install
```

### 2. Tạo Telegram Bot

#### Bước 1: Tạo bot với BotFather

1. Mở Telegram, tìm kiếm **@BotFather**
2. Gửi lệnh: `/newbot`
3. Đặt tên cho bot (ví dụ: `My BTC Trading Bot`)
4. Đặt username cho bot (phải kết thúc bằng "bot", ví dụ: `mybtc_trading_bot`)
5. BotFather sẽ trả về **BOT TOKEN** (dạng: `1234567890:ABCdefGHIjklMNOpqrsTUVwxyz`)
6. Lưu token này lại

#### Bước 2: Setup Telegram Channel

**⭐ CÁCH 1: Dùng Channel Username (ĐƠN GIẢN NHẤT)**

1. Tạo channel trên Telegram:
   - Mở Telegram → Menu → New Channel
   - Đặt tên channel (VD: "BTC Trading Signals")
   - Chọn **Public** và đặt username (VD: `my_btc_signals`)
   - Tạo xong!

2. Thêm bot vào channel:
   - Vào channel → Thông tin channel → Administrators
   - Nhấn "Add Administrator"
   - Tìm và chọn bot của bạn
   - **Bật quyền "Post Messages"** (quan trọng!)
   - Lưu lại

3. Lấy Channel Username:
   - Channel username là `@` + tên bạn đã đặt
   - VD: `@my_btc_signals`
   - Dùng giá trị này làm TELEGRAM_CHAT_ID

**CÁCH 2: Dùng Channel ID (số)**

1. Làm theo bước 1, 2 như Cách 1 (tạo channel + thêm bot)

2. Gửi 1 tin nhắn bất kỳ trong channel

3. Truy cập URL sau (thay `YOUR_BOT_TOKEN`):
   ```
   https://api.telegram.org/botYOUR_BOT_TOKEN/getUpdates
   ```

4. Tìm `"chat":{"id":-1001234567890}` trong kết quả
   - Channel ID luôn bắt đầu bằng **-100**
   - VD: `-1001234567890`

5. Dùng con số này làm TELEGRAM_CHAT_ID

**💡 LƯU Ý:**
- Bot PHẢI có quyền "Post Messages" trong channel
- Channel có thể là Public hoặc Private đều được
- Nếu Private channel, bắt buộc dùng Channel ID (số)

### 3. Cấu hình

Tạo file `.env` từ file mẫu:

```bash
cp .env.example .env
```

Hoặc trên Windows:
```bash
copy .env.example .env
```

Sau đó mở file `.env` và điền thông tin:

```env
TELEGRAM_BOT_TOKEN=1234567890:ABCdefGHIjklMNOpqrsTUVwxyz
TELEGRAM_CHAT_ID=@my_btc_signals
TIMEFRAME=1h
```

**Hoặc dùng Channel ID (số):**
```env
TELEGRAM_BOT_TOKEN=1234567890:ABCdefGHIjklMNOpqrsTUVwxyz
TELEGRAM_CHAT_ID=-1001234567890
TIMEFRAME=1h
```

**Giải thích:**
- `TELEGRAM_BOT_TOKEN`: Token bot lấy từ @BotFather
- `TELEGRAM_CHAT_ID`: 
  - Dùng `@channel_username` cho public channel (VD: `@my_btc_signals`)
  - Dùng Channel ID số cho private channel (VD: `-1001234567890`)
- `TIMEFRAME`: Khung thời gian phân tích (1h, 4h, 15m, 1d...)

## ⚡ Chạy Bot

```bash
node index.js
```

Bot sẽ:
1. 🔌 Kết nối WebSocket với Binance Futures realtime
2. 👀 Theo dõi nến BTC/USDT 1h liên tục
3. 🔥 **Tự động phân tích ngay khi nến đóng cửa**
4. 📱 Gửi tín hiệu lên Telegram ngay lập tức
5. 🔄 Auto reconnect nếu mất kết nối

**Để dừng bot:** Nhấn `Ctrl+C`

## 📱 Tin nhắn Telegram

### Khi có tín hiệu trading:
```
🤖 BTC/USDT TRADING SIGNAL
⏰ 09/02/2026, 10:00:00

📈 TÍN HIỆU: MUA (LONG)
💪 Confidence: 75%
📈 Trend: BULLISH

📊 SETUP:
💵 Entry: $95,234
🛑 Stop Loss: $94,123 (-1.2%)

🎯 Take Profit:
   TP1 (30%): $96,500 (+1.3%)
   TP2 (40%): $97,800 (+2.7%)
   TP3 (30%): $99,200 (+4.2%)

💰 R:R Ratio: 1:2.5

💡 REASONS:
   1. Price bouncing at Fibo 61.8%
   2. RSI oversold reversal
   3. Strong support zone

⚠️ Risk Management:
   • Chỉ dùng 1-2% vốn
   • Di chuyển SL lên Entry khi chạm TP1
   • Trailing stop sau TP2
```

### Khi không có tín hiệu:
```
🤖 BTC/USDT Market Summary
⏰ 09/02/2026, 10:00:00

📊 MARKET STATUS:
🟢 Trend: BULLISH (STRONG)
💰 Price: $95,234
📊 RSI(14): 45 ✅ Neutral
📈 Volume: +15% vs avg

⏳ NO SIGNAL - Waiting for setup...
```

## ⚙️ Tùy chỉnh

### Thay đổi timeframe

Sửa trong file `.env`:
```env
TIMEFRAME=1h   # 1 giờ (khuyến nghị - cân bằng)
TIMEFRAME=4h   # 4 giờ (ít signal hơn, chất lượng cao)
TIMEFRAME=15m  # 15 phút (nhiều signal, nhanh)
TIMEFRAME=1d   # 1 ngày (rất ít signal, dài hạn)
```

**Lưu ý:** Timeframe càng ngắn → signal càng nhiều nhưng chất lượng có thể thấp hơn.

## 🐛 Troubleshooting

### Lỗi: "CHƯA CẤU HÌNH TELEGRAM_BOT_TOKEN"
- Kiểm tra file `.env` đã tồn tại
- Kiểm tra đã điền đúng token từ BotFather

### Lỗi: "401 Unauthorized"
- Token bot sai, lấy lại từ @BotFather

### Lỗi: "chat not found" hoặc "Forbidden: bot is not a member of the channel"
- Bot chưa được thêm vào channel
- Bot chưa có quyền "Post Messages" trong channel
- Channel ID/username sai
- Nếu dùng @username: Kiểm tra channel là Public
- Nếu dùng số: Phải có dấu trừ và bắt đầu bằng -100

### Bot không gửi tin
- Kiểm tra kết nối internet
- Kiểm tra bot đã được start chưa (gửi `/start` cho bot)

## 📝 Lưu ý

- ⚠️ **Đây chỉ là công cụ phân tích, KHÔNG phải lời khuyên đầu tư**
- ⚠️ **Luôn quản lý rủi ro và chỉ dùng 1-2% vốn cho mỗi lệnh**
- ⚠️ **Bot chỉ phân tích kỹ thuật, không tính đến tin tức và yếu tố vĩ mô**

## 📄 License

ISC
