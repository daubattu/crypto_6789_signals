const TelegramBot = require('node-telegram-bot-api');
require('dotenv').config();

const token = process.env.TELEGRAM_BOT_TOKEN;
const chatId = process.env.TELEGRAM_CHAT_ID;

let bot = null;

// Khởi tạo bot
function initBot() {
  if (!token || token === 'your_bot_token_here') {
    console.warn('⚠️ CHƯA CẤU HÌNH TELEGRAM_BOT_TOKEN trong file .env');
    return false;
  }
  
  if (!chatId || chatId === 'your_chat_id_here') {
    console.warn('⚠️ CHƯA CẤU HÌNH TELEGRAM_CHAT_ID trong file .env');
    return false;
  }

  try {
    bot = new TelegramBot(token, { polling: false });
    console.log('✅ Telegram bot đã được khởi tạo');
    return true;
  } catch (error) {
    console.error('❌ Lỗi khởi tạo Telegram bot:', error.message);
    return false;
  }
}

// Gửi tin nhắn text
async function sendMessage(message) {
  if (!bot) {
    console.log('⚠️ Bot chưa được khởi tạo. Bỏ qua gửi tin nhắn.');
    return false;
  }

  try {
    await bot.sendMessage(chatId, message, { parse_mode: 'HTML' });
    console.log('✅ Đã gửi tin nhắn lên Telegram');
    return true;
  } catch (error) {
    console.error('❌ Lỗi gửi tin nhắn:', error.message);
    return false;
  }
}

// Format tin hiệu trading
function formatTradingSignal(signal, analysis, strategyType, signals) {
  if (!signal || (!signal.signal && !signal.entry)) {
    return `
🤖 <b>BTC/USDT Futures Analysis</b>
⏰ ${new Date().toLocaleString('vi-VN')}

📊 <b>Market Status</b>
💰 Price: $${analysis.currentPrice.toLocaleString()}
📈 Trend: ${analysis.trend} (${analysis.trendStrength})
📊 RSI: ${analysis.rsi}
📉 24h: ${analysis.priceChange24h}%

⏳ <b>NO CLEAR SIGNAL</b>
Waiting for better setup...
    `.trim();
  }

  // Xác định direction từ signal
  let direction, icon;
  if (signal.signal) {
    // Pullback signal
    icon = signal.signal === 'LONG' ? '📈' : '📉';
    direction = signal.signal === 'LONG' ? 'MUA (LONG)' : 'BÁN (SHORT)';
  } else if (signal.type) {
    // Breakout/Reversal signal
    icon = signal.type.includes('LONG') ? '📈' : '📉';
    direction = signal.type.includes('LONG') ? 'MUA (LONG)' : 'BÁN (SHORT)';
  }
  
  const slPercent = ((Math.abs(signal.entry - signal.stopLoss) / signal.entry) * 100).toFixed(2);
  const tp1Percent = ((Math.abs(signal.takeProfit1 - signal.entry) / signal.entry) * 100).toFixed(2);
  const tp2Percent = ((Math.abs(signal.takeProfit2 - signal.entry) / signal.entry) * 100).toFixed(2);
  const tp3Percent = ((Math.abs(signal.takeProfit3 - signal.entry) / signal.entry) * 100).toFixed(2);

  // Strategy emoji
  const strategyIcon = strategyType === 'PULLBACK' ? '🎯' : strategyType === 'BREAKOUT' ? '💥' : '🔄';
  const riskLevel = strategyType === 'PULLBACK' ? '🟢 Low-Med' : strategyType === 'BREAKOUT' ? '🟡 Med-High' : '🔴 High';

  let message = `
🤖 <b>BTC/USDT TRADING SIGNAL</b>
⏰ ${new Date().toLocaleString('vi-VN')}

${strategyIcon} <b>STRATEGY: ${strategyType}</b>
${icon} <b>TÍN HIỆU: ${direction}</b>
💪 Confidence: ${signal.confidence.toFixed(0)}%
📈 Trend: ${analysis.trend}
⚠️ Risk: ${riskLevel}

📊 <b>SETUP:</b>
💵 Entry: $${signal.entry.toLocaleString()}
${signal.orderType === 'LIMIT' ? '📍 <b>LIMIT ORDER</b> (đặt lệnh chờ, không vào market!)' : ''}
${signal.entryNote ? `ℹ️ ${signal.entryNote}` : ''}
🛑 Stop Loss: $${signal.stopLoss.toFixed(2)} (-${slPercent}%)

🎯 <b>Take Profit:</b>
   TP1 (30%): $${signal.takeProfit1.toFixed(2)} (+${tp1Percent}%)
   TP2 (40%): $${signal.takeProfit2.toFixed(2)} (+${tp2Percent}%)
   TP3 (30%): $${signal.takeProfit3.toFixed(2)} (+${tp3Percent}%)

💰 R:R Ratio: 1:${signal.riskReward.toFixed(2)}

💡 <b>REASONS:</b>
  `.trim();

  signal.reason.slice(0, 3).forEach((r, i) => {
    message += `\n   ${i + 1}. ${r}`;
  });

  // Thêm entry zones khác nếu có (chỉ với PULLBACK)
  if (strategyType === 'PULLBACK' && signal.entryZones && signal.entryZones.length > 1) {
    const otherZones = signal.entryZones.slice(1, 3).filter(z => z.trendAlignment === 'strong');
    if (otherZones.length > 0) {
      message += `\n\n🎯 <b>OTHER ENTRY ZONES:</b>`;
      otherZones.forEach((zone, i) => {
        message += `\n   ${i + 2}. $${zone.price.toFixed(2)} (${zone.distancePercent.toFixed(2)}% away)`;
      });
    }
  }

  // Thêm thông tin đặc biệt theo strategy
  if (strategyType === 'BREAKOUT' && signal.status) {
    message += `\n\n💥 <b>BREAKOUT INFO:</b>`;
    message += `\n${signal.status}`;
    if (signal.levelType) {
      message += `\nLevel type: ${signal.levelType}`;
    }
  } else if (strategyType === 'REVERSAL') {
    message += `\n\n🔄 <b>REVERSAL WARNING:</b>`;
    message += `\n⚠️ ĐÂY LÀ TRADE ĐẢO CHIỀU - RỦI RO CAO!`;
    message += `\nChỉ dành cho trader kinh nghiệm`;
    if (signal.confirmationNeeded) {
      message += `\n📖 ${signal.confirmationNeeded}`;
    }
  }

  message += `\n\n⚠️ <b>Risk Management:</b>`;
  if (strategyType === 'REVERSAL') {
    message += `\n   • MARKET ORDER sau confirmation candle`;
    message += `\n   • Chỉ dùng 0.5-1% vốn (RỦI RO RẤT CAO)`;
    message += `\n   • SL chặt - Không được hy vọng`;
    message += `\n   • Chốt lời nhanh tại TP1`;
  } else if (strategyType === 'BREAKOUT') {
    message += `\n   • LIMIT ORDER: Đặt lệnh tại retest level`;
    message += `\n   • Chỉ dùng 1-1.5% vốn`;
    message += `\n   • Nếu giá không về retest → HỦY LỆNH`;
    message += `\n   • Nếu retest fail → cắt lỗ ngay`;
  } else {
    message += `\n   • LIMIT ORDER: Đặt lệnh chờ tại support/resistance`;
    message += `\n   • Chỉ dùng 1-2% vốn`;
    message += `\n   • Giá phải về đúng entry level mới vào`;
    message += `\n   • Di chuyển SL lên Entry khi chạm TP1`;
  }

  return message;
}

// Format market summary với entry zones và breakout signals
function formatMarketSummary(analysis, fibo, volumePattern, signals) {
  const trendIcon = analysis.trend === 'BULLISH' ? '🟢' : analysis.trend === 'BEARISH' ? '🔴' : '🟡';
  const rsi = parseFloat(analysis.rsi);
  const rsiStatus = rsi > 70 ? '🔥 Overbought' : rsi < 30 ? '❄️ Oversold' : '✅ Neutral';
  
  let message = `
🤖 <b>BTC/USDT Market Analysis</b>
⏰ ${new Date().toLocaleString('vi-VN')}

📊 <b>MARKET STATUS:</b>
${trendIcon} Trend: ${analysis.trend} (${analysis.trendStrength})
💰 Price: $${analysis.currentPrice.toLocaleString()}
📊 RSI(14): ${analysis.rsi} ${rsiStatus}
📈 Volume: ${volumePattern.volumeVsAvg > 0 ? '+' : ''}${volumePattern.volumeVsAvg.toFixed(0)}% vs avg

💹 <b>PERFORMANCE:</b>
   24h: ${analysis.priceChange24h}%
   7d: ${analysis.priceChange7d}%

🎯 <b>KEY LEVELS:</b>
   Resistance: $${parseFloat(analysis.resistance).toLocaleString()}
   Support: $${parseFloat(analysis.support).toLocaleString()}
  `.trim();

  // Thêm tín hiệu pullback nếu có
  if (signals.pullback && signals.pullback.signal) {
    const icon = signals.pullback.signal === 'LONG' ? '📈' : '📉';
    const slPercent = ((Math.abs(signals.pullback.entry - signals.pullback.stopLoss) / signals.pullback.entry) * 100).toFixed(2);
    const tp1Percent = ((Math.abs(signals.pullback.takeProfit1 - signals.pullback.entry) / signals.pullback.entry) * 100).toFixed(2);
    
    message += `\n\n${icon} <b>PULLBACK SIGNAL: ${signals.pullback.signal}</b>`;
    message += `\n💪 Confidence: ${signals.pullback.confidence.toFixed(0)}%`;
    message += `\n💵 Entry: $${signals.pullback.entry.toLocaleString()}`;
    message += `\n🛑 SL: $${signals.pullback.stopLoss.toFixed(2)} (-${slPercent}%)`;
    message += `\n🎯 TP1: $${signals.pullback.takeProfit1.toFixed(2)} (+${tp1Percent}%)`;
  } else {
    message += `\n\n⏳ <b>NO PULLBACK SIGNAL</b>`;
  }

  // Thêm entry zones tiềm năng
  if (signals.pullback && signals.pullback.entryZones && signals.pullback.entryZones.length > 0) {
    const strongZones = signals.pullback.entryZones.filter(z => z.trendAlignment === 'strong').slice(0, 2);
    
    if (strongZones.length > 0) {
      message += `\n\n🎯 <b>POTENTIAL ENTRY ZONES:</b>`;
      strongZones.forEach((zone, i) => {
        const arrow = zone.type === 'support' ? '🟢' : '🔴';
        const direction = zone.type === 'support' ? 'BUY' : 'SELL';
        message += `\n${arrow} ${direction} at $${zone.price.toFixed(2)}`;
        message += `\n   Distance: ${zone.distancePercent.toFixed(2)}% | Score: ${zone.score.toFixed(1)}/5`;
      });
    }
  }

  // Thêm breakout signals
  if (signals.breakout && signals.breakout.length > 0) {
    const topBreakout = signals.breakout[0];
    const icon = topBreakout.type === 'BREAKOUT_LONG' ? '📈' : '📉';
    
    message += `\n\n💥 <b>BREAKOUT SIGNAL:</b>`;
    message += `\n${icon} ${topBreakout.type.replace('_', ' ')}`;
    message += `\n💪 Confidence: ${topBreakout.confidence.toFixed(0)}%`;
    message += `\n💵 Entry: $${topBreakout.entry.toLocaleString()}`;
    message += `\n📊 Status: ${topBreakout.status}`;
  }

  // Thêm reversal signals
  if (signals.reversal && signals.reversal.length > 0) {
    const topReversal = signals.reversal[0];
    const icon = topReversal.type === 'REVERSAL_LONG' ? '📈' : '📉';
    
    message += `\n\n🔄 <b>REVERSAL SIGNAL:</b>`;
    message += `\n${icon} ${topReversal.type.replace('_', ' ')}`;
    message += `\n💪 Confidence: ${topReversal.confidence.toFixed(0)}%`;
    message += `\n⚠️ HIGH RISK - Counter trend`;
  }

  return message;
}

module.exports = {
  initBot,
  sendMessage,
  formatTradingSignal,
  formatMarketSummary
};
