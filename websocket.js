const WebSocket = require('ws');
const EventEmitter = require('events');

class BinanceFuturesWebSocket extends EventEmitter {
  constructor(symbol = 'btcusdt', interval = '1h') {
    super();
    this.symbol = symbol.toLowerCase();
    this.interval = interval;
    this.ws = null;
    this.reconnectTimeout = null;
    this.pingInterval = null;
    this.isConnected = false;
    this.reconnectDelay = 5000; // 5 giây
  }

  // Kết nối WebSocket
  connect() {
    const streamName = `${this.symbol}@kline_${this.interval}`;
    const wsUrl = `wss://fstream.binance.com/ws/${streamName}`;

    console.log(`🔌 Đang kết nối WebSocket: ${wsUrl}`);

    this.ws = new WebSocket(wsUrl);

    this.ws.on('open', () => {
      console.log('✅ WebSocket đã kết nối với Binance Futures');
      this.isConnected = true;
      this.emit('connected');
      
      // Gửi ping mỗi 30 giây để giữ kết nối
      this.pingInterval = setInterval(() => {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
          this.ws.ping();
        }
      }, 30000);
    });

    this.ws.on('message', (data) => {
      try {
        const parsed = JSON.parse(data);
        this.handleMessage(parsed);
      } catch (error) {
        console.error('❌ Lỗi parse WebSocket message:', error.message);
      }
    });

    this.ws.on('ping', () => {
      if (this.ws) {
        this.ws.pong();
      }
    });

    this.ws.on('error', (error) => {
      console.error('❌ WebSocket error:', error.message);
      this.emit('error', error);
    });

    this.ws.on('close', (code, reason) => {
      console.log(`⚠️ WebSocket đã đóng. Code: ${code}, Reason: ${reason || 'Unknown'}`);
      this.isConnected = false;
      this.cleanup();
      this.emit('disconnected');
      
      // Tự động reconnect
      this.scheduleReconnect();
    });
  }

  // Xử lý message từ WebSocket
  handleMessage(data) {
    if (data.e === 'kline') {
      const kline = data.k;
      const candleInfo = {
        symbol: kline.s,
        interval: kline.i,
        openTime: new Date(kline.t),
        closeTime: new Date(kline.T),
        open: parseFloat(kline.o),
        high: parseFloat(kline.h),
        low: parseFloat(kline.l),
        close: parseFloat(kline.c),
        volume: parseFloat(kline.v),
        isClosed: kline.x, // true khi nến đóng cửa
        trades: kline.n
      };

      // Emit event khi nến đóng cửa
      if (candleInfo.isClosed) {
        console.log(`\n🕐 Nến ${this.interval} đã đóng cửa!`);
        console.log(`   Close: $${candleInfo.close.toLocaleString()}`);
        console.log(`   Volume: ${candleInfo.volume.toFixed(2)}`);
        this.emit('candleClosed', candleInfo);
      }

      // Emit event cập nhật realtime (mỗi giây)
      this.emit('candleUpdate', candleInfo);
    }
  }

  // Lên lịch reconnect
  scheduleReconnect() {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
    }

    console.log(`⏰ Sẽ thử kết nối lại sau ${this.reconnectDelay / 1000} giây...`);
    
    this.reconnectTimeout = setTimeout(() => {
      console.log('🔄 Đang thử kết nối lại WebSocket...');
      this.connect();
    }, this.reconnectDelay);
  }

  // Dọn dẹp
  cleanup() {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
    
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
  }

  // Ngắt kết nối
  disconnect() {
    console.log('🔌 Đang ngắt kết nối WebSocket...');
    
    this.cleanup();
    
    if (this.ws) {
      this.ws.removeAllListeners();
      this.ws.close();
      this.ws = null;
    }
    
    this.isConnected = false;
    this.emit('disconnected');
  }

  // Kiểm tra trạng thái
  getStatus() {
    return {
      isConnected: this.isConnected,
      symbol: this.symbol,
      interval: this.interval
    };
  }
}

module.exports = BinanceFuturesWebSocket;
