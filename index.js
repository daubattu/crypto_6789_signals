const axios = require('axios');
const { ChartJSNodeCanvas } = require('chartjs-node-canvas');

require('dotenv').config();

const telegram = require('./telegram');
const BinanceFuturesWebSocket = require('./websocket');

// Hàm lấy dữ liệu chart BTC futures từ Binance
async function getBTCFuturesData(interval = '1h', limit = 100) {
  try {
    const symbol = 'BTCUSDT'; // BTC/USDT Futures
    const baseUrl = 'https://fapi.binance.com';
    const endpoint = '/fapi/v1/klines';
    
    const url = `${baseUrl}${endpoint}`;
    const params = {
      symbol: symbol,
      interval: interval, // 1h = 1 giờ
      limit: limit // Số lượng nến (tối đa 1500)
    };

    console.log(`Đang lấy dữ liệu ${symbol} Futures - Khung ${interval}...`);
    
    const response = await axios.get(url, { params });
    const data = response.data;

    // Format dữ liệu
    const formattedData = data.map(candle => ({
      openTime: new Date(candle[0]).toISOString(),
      open: parseFloat(candle[1]),
      high: parseFloat(candle[2]),
      low: parseFloat(candle[3]),
      close: parseFloat(candle[4]),
      volume: parseFloat(candle[5]),
      closeTime: new Date(candle[6]).toISOString(),
      quoteAssetVolume: parseFloat(candle[7]),
      numberOfTrades: candle[8],
      takerBuyBaseAssetVolume: parseFloat(candle[9]),
      takerBuyQuoteAssetVolume: parseFloat(candle[10])
    }));

    console.log(`\n✅ Lấy thành công ${formattedData.length} nến`);
    console.log('\n📊 Dữ liệu mới nhất:');
    console.log('----------------------------------------');
    const latest = formattedData[formattedData.length - 1];
    console.log(`Thời gian: ${latest.openTime}`);
    console.log(`Open:      ${latest.open}`);
    console.log(`High:      ${latest.high}`);
    console.log(`Low:       ${latest.low}`);
    console.log(`Close:     ${latest.close}`);
    console.log(`Volume:    ${latest.volume}`);
    console.log('----------------------------------------\n');

    return formattedData;
  } catch (error) {
    console.error('❌ Lỗi khi lấy dữ liệu:', error.message);
    if (error.response) {
      console.error('Response data:', error.response.data);
    }
    throw error;
  }
}

// Hàm lấy dữ liệu trong khoảng thời gian cụ thể
async function getBTCFuturesDataByDateRange(interval = '1h', startTime, endTime, limit = 1000) {
  try {
    const symbol = 'BTCUSDT';
    const baseUrl = 'https://fapi.binance.com';
    const endpoint = '/fapi/v1/klines';
    
    const params = {
      symbol: symbol,
      interval: interval,
      limit: limit
    };

    if (startTime) {
      params.startTime = new Date(startTime).getTime();
    }
    if (endTime) {
      params.endTime = new Date(endTime).getTime();
    }

    console.log(`Đang lấy dữ liệu ${symbol} Futures từ ${startTime || 'bắt đầu'} đến ${endTime || 'hiện tại'}...`);
    
    const response = await axios.get(`${baseUrl}${endpoint}`, { params });
    const data = response.data;

    const formattedData = data.map(candle => ({
      openTime: new Date(candle[0]).toISOString(),
      open: parseFloat(candle[1]),
      high: parseFloat(candle[2]),
      low: parseFloat(candle[3]),
      close: parseFloat(candle[4]),
      volume: parseFloat(candle[5]),
      closeTime: new Date(candle[6]).toISOString()
    }));

    console.log(`✅ Lấy thành công ${formattedData.length} nến`);
    return formattedData;
  } catch (error) {
    console.error('❌ Lỗi khi lấy dữ liệu:', error.message);
    throw error;
  }
}

// Hàm tính EMA (Exponential Moving Average)
function calculateEMA(data, period) {
  const k = 2 / (period + 1);
  let ema = data[0].close; // Bắt đầu với giá close đầu tiên
  const emaValues = [ema];

  for (let i = 1; i < data.length; i++) {
    ema = data[i].close * k + ema * (1 - k);
    emaValues.push(ema);
  }
  return emaValues;
}

// Hàm tính SMA (Simple Moving Average)
function calculateSMA(data, period) {
  const smaValues = [];
  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) {
      smaValues.push(null);
    } else {
      const sum = data.slice(i - period + 1, i + 1).reduce((acc, candle) => acc + candle.close, 0);
      smaValues.push(sum / period);
    }
  }
  return smaValues;
}

// Hàm tính RSI (Relative Strength Index)
function calculateRSI(data, period = 14) {
  const changes = [];
  for (let i = 1; i < data.length; i++) {
    changes.push(data[i].close - data[i - 1].close);
  }

  const rsiValues = [null];
  let avgGain = 0;
  let avgLoss = 0;

  // Tính trung bình ban đầu
  for (let i = 0; i < period; i++) {
    if (changes[i] > 0) {
      avgGain += changes[i];
    } else {
      avgLoss += Math.abs(changes[i]);
    }
  }
  avgGain /= period;
  avgLoss /= period;

  for (let i = period; i < changes.length; i++) {
    const rs = avgGain / avgLoss;
    const rsi = 100 - (100 / (1 + rs));
    rsiValues.push(rsi);

    // Cập nhật avgGain và avgLoss
    const change = changes[i];
    avgGain = (avgGain * (period - 1) + (change > 0 ? change : 0)) / period;
    avgLoss = (avgLoss * (period - 1) + (change < 0 ? Math.abs(change) : 0)) / period;
  }

  return rsiValues;
}

// Hàm tính ATR (Average True Range) để xác định SL động
function calculateATR(data, period = 14) {
  const atrValues = [];
  
  for (let i = 1; i < data.length; i++) {
    const high = data[i].high;
    const low = data[i].low;
    const prevClose = data[i - 1].close;
    
    const tr = Math.max(
      high - low,
      Math.abs(high - prevClose),
      Math.abs(low - prevClose)
    );
    
    if (i < period) {
      atrValues.push(null);
    } else if (i === period) {
      const sum = data.slice(1, period + 1).reduce((acc, candle, idx) => {
        const h = candle.high;
        const l = candle.low;
        const pc = data[idx].close;
        return acc + Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc));
      }, 0);
      atrValues.push(sum / period);
    } else {
      const prevATR = atrValues[atrValues.length - 1];
      const newATR = (prevATR * (period - 1) + tr) / period;
      atrValues.push(newATR);
    }
  }
  
  return atrValues;
}

// Hàm tìm Support/Resistance dựa trên swing points
function findSupportResistanceLevels(data, lookback = 50, threshold = 0.02) {
  const recentData = data.slice(-lookback);
  const levels = [];
  
  // Tìm swing highs và swing lows
  for (let i = 2; i < recentData.length - 2; i++) {
    const current = recentData[i];
    const prev2 = recentData[i - 2];
    const prev1 = recentData[i - 1];
    const next1 = recentData[i + 1];
    const next2 = recentData[i + 2];
    
    // Swing High (Resistance)
    if (current.high > prev2.high && current.high > prev1.high && 
        current.high > next1.high && current.high > next2.high) {
      levels.push({
        price: current.high,
        type: 'resistance',
        strength: current.volume, // Volume tại điểm này
        index: i,
        touches: 1
      });
    }
    
    // Swing Low (Support)
    if (current.low < prev2.low && current.low < prev1.low && 
        current.low < next1.low && current.low < next2.low) {
      levels.push({
        price: current.low,
        type: 'support',
        strength: current.volume,
        index: i,
        touches: 1
      });
    }
  }
  
  // Gộp các level gần nhau (trong threshold %)
  const mergedLevels = [];
  levels.forEach(level => {
    const existing = mergedLevels.find(l => 
      l.type === level.type && 
      Math.abs(l.price - level.price) / l.price < threshold
    );
    
    if (existing) {
      // Cập nhật level với giá trị trung bình và tăng độ mạnh
      existing.price = (existing.price * existing.touches + level.price) / (existing.touches + 1);
      existing.strength += level.strength;
      existing.touches++;
    } else {
      mergedLevels.push({...level});
    }
  });
  
  // Sắp xếp theo độ mạnh (touches * volume)
  mergedLevels.forEach(l => {
    l.score = l.touches * Math.log(l.strength + 1);
  });
  
  const supports = mergedLevels
    .filter(l => l.type === 'support')
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
    
  const resistances = mergedLevels
    .filter(l => l.type === 'resistance')
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
  
  return { supports, resistances, allLevels: mergedLevels };
}

// Hàm kết hợp Fibonacci levels với S/R levels
function combineFibonacciWithSR(fibo, srLevels, currentPrice) {
  const combinedSupports = [...srLevels.supports];
  const combinedResistances = [...srLevels.resistances];
  
  // Thêm Fibonacci levels vào S/R
  Object.entries(fibo.levels).forEach(([level, price]) => {
    if (price < currentPrice) {
      // Support
      combinedSupports.push({
        price,
        type: 'support',
        touches: 5, // Fibonacci level = mức quan trọng
        score: 100,
        source: `Fibo ${level}`
      });
    } else if (price > currentPrice) {
      // Resistance
      combinedResistances.push({
        price,
        type: 'resistance',
        touches: 5,
        score: 100,
        source: `Fibo ${level}`
      });
    }
  });
  
  // Thêm Fibonacci Extensions (dưới giá = support targets)
  Object.entries(fibo.extensions).forEach(([level, price]) => {
    if (price < currentPrice) {
      combinedSupports.push({
        price,
        type: 'support',
        touches: 3,
        score: 80,
        source: `Fibo Ext ${level}`
      });
    }
  });
  
  // Gộp các level gần nhau và sắp xếp
  const uniqueSupports = [];
  combinedSupports.forEach(s => {
    const existing = uniqueSupports.find(u => Math.abs(u.price - s.price) / s.price < 0.005); // 0.5% threshold
    if (existing) {
      existing.touches += s.touches;
      existing.score += s.score;
      if (s.source) existing.source = (existing.source || '') + ' + ' + s.source;
    } else {
      uniqueSupports.push({...s});
    }
  });
  
  const uniqueResistances = [];
  combinedResistances.forEach(r => {
    const existing = uniqueResistances.find(u => Math.abs(u.price - r.price) / r.price < 0.005);
    if (existing) {
      existing.touches += r.touches;
      existing.score += r.score;
      if (r.source) existing.source = (existing.source || '') + ' + ' + r.source;
    } else {
      uniqueResistances.push({...r});
    }
  });
  
  return {
    supports: uniqueSupports.sort((a, b) => b.price - a.price), // Sort cao xuống thấp - gần giá nhất trước
    resistances: uniqueResistances.sort((a, b) => a.price - b.price), // Sort thấp lên cao - gần giá nhất trước
    allLevels: [...uniqueSupports, ...uniqueResistances]
  };
}

// Hàm tính TP/SL cho một zone cụ thể
function calculateTPSLForZone(zone, currentPrice, data, fibo, srLevels, atr) {
  const result = {
    stopLoss: null,
    takeProfit1: null,
    takeProfit2: null,
    takeProfit3: null,
    slReason: [],
    tp1Reason: [],
    tp2Reason: [],
    tp3Reason: [],
    riskReward: null
  };
  
  if (zone.type === 'support') {
    // LONG setup
    const entry = zone.price;
    
    // STOP LOSS
    // Tìm support thấp hơn entry
    const lowerSupports = srLevels.supports.filter(s => s.price < entry).sort((a, b) => b.price - a.price);
    const nextSupport = lowerSupports[0];
    
    // SL bằng cách nào tốt nhất:
    const slOptions = [];
    
    // Option 1: Dưới support tiếp theo
    if (nextSupport) {
      const slBySupport = nextSupport.price * 0.995; // 0.5% dưới support
      slOptions.push({
        price: slBySupport,
        reason: `Dưới support $${nextSupport.price.toFixed(2)} (${nextSupport.touches} touches)`,
        distance: entry - slBySupport
      });
    }
    
    // Option 2: Dựa vào ATR
    const slByATR = entry - (atr * 1.5);
    slOptions.push({
      price: slByATR,
      reason: `1.5x ATR ($${atr.toFixed(2)})`,
      distance: entry - slByATR
    });
    
    // Option 3: Dựa vào Fibonacci level thấp hơn
    const lowerFiboLevels = Object.entries(fibo.levels)
      .filter(([_, price]) => price < entry)
      .sort((a, b) => b[1] - a[1]);
    
    if (lowerFiboLevels.length > 0) {
      const [level, price] = lowerFiboLevels[0];
      const slByFibo = price * 0.995;
      slOptions.push({
        price: slByFibo,
        reason: `Dưới Fibo ${level} ($${price.toFixed(2)})`,
        distance: entry - slByFibo
      });
    }
    
    // Chọn SL tốt nhất: không quá gần (>0.5%) và không quá xa (< 5%)
    const validSLs = slOptions.filter(sl => {
      const distPercent = (sl.distance / entry) * 100;
      return distPercent >= 0.5 && distPercent <= 5;
    });
    
    if (validSLs.length > 0) {
      // Ưu tiên SL dựa vào support/fibo hơn ATR
      const bestSL = validSLs.find(sl => !sl.reason.includes('ATR')) || validSLs[0];
      result.stopLoss = bestSL.price;
      result.slReason.push(bestSL.reason);
      result.slReason.push(`Rủi ro: ${((bestSL.distance / entry) * 100).toFixed(2)}%`);
    } else {
      // Fallback: dùng ATR
      result.stopLoss = slByATR;
      result.slReason.push(`1.5x ATR - An toàn`);
      result.slReason.push(`Rủi ro: ${(((entry - slByATR) / entry) * 100).toFixed(2)}%`);
    }
    
    // TAKE PROFIT
    const riskAmount = entry - result.stopLoss;
    
    // TP1: R:R 1:1.5
    result.takeProfit1 = entry + (riskAmount * 1.5);
    result.tp1Reason.push('R:R 1:1.5 (Chốt 30% vị thế)');
    
    // TP2: R:R 1:2
    result.takeProfit2 = entry + (riskAmount * 2);
    result.tp2Reason.push('R:R 1:2 (Chốt 40% vị thế)');
    
    // TP3: R:R 1:3
    result.takeProfit3 = entry + (riskAmount * 3);
    result.tp3Reason.push('R:R 1:3 (Chốt 30% vị thế)');
    
    // Điều chỉnh TP theo Fibonacci resistance
    const upperFiboLevels = Object.entries(fibo.levels)
      .filter(([_, price]) => price > entry)
      .sort((a, b) => a[1] - b[1]);
    
    upperFiboLevels.forEach(([level, price]) => {
      if (Math.abs(result.takeProfit1 - price) / price < 0.02) {
        result.takeProfit1 = price * 0.998; // Đặt trước Fibo một chút
        result.tp1Reason.push(`Điều chỉnh theo Fibo ${level}`);
      }
      if (Math.abs(result.takeProfit2 - price) / price < 0.02) {
        result.takeProfit2 = price * 0.998;
        result.tp2Reason.push(`Điều chỉnh theo Fibo ${level}`);
      }
      if (Math.abs(result.takeProfit3 - price) / price < 0.02) {
        result.takeProfit3 = price * 0.998;
        result.tp3Reason.push(`Điều chỉnh theo Fibo ${level}`);
      }
    });
    
    // Kiểm tra resistance levels
    const upperResistances = srLevels.resistances.filter(r => r.price > entry).sort((a, b) => a.price - b.price);
    upperResistances.slice(0, 3).forEach((r, i) => {
      if (Math.abs(result.takeProfit1 - r.price) / r.price < 0.015) {
        result.tp1Reason.push(`Gần resistance $${r.price.toFixed(2)} (${r.touches} touches)`);
      }
      if (Math.abs(result.takeProfit2 - r.price) / r.price < 0.015) {
        result.tp2Reason.push(`Gần resistance $${r.price.toFixed(2)} (${r.touches} touches)`);
      }
      if (Math.abs(result.takeProfit3 - r.price) / r.price < 0.015) {
        result.tp3Reason.push(`Gần resistance $${r.price.toFixed(2)} (${r.touches} touches)`);
      }
    });
    
  } else {
    // SHORT setup
    const entry = zone.price;
    
    // STOP LOSS
    const upperResistances = srLevels.resistances.filter(r => r.price > entry).sort((a, b) => a.price - b.price);
    const nextResistance = upperResistances[0];
    
    const slOptions = [];
    
    // Option 1: Trên resistance tiếp theo
    if (nextResistance) {
      const slByResistance = nextResistance.price * 1.005;
      slOptions.push({
        price: slByResistance,
        reason: `Trên resistance $${nextResistance.price.toFixed(2)} (${nextResistance.touches} touches)`,
        distance: slByResistance - entry
      });
    }
    
    // Option 2: Dựa vào ATR
    const slByATR = entry + (atr * 1.5);
    slOptions.push({
      price: slByATR,
      reason: `1.5x ATR ($${atr.toFixed(2)})`,
      distance: slByATR - entry
    });
    
    // Option 3: Dựa vào Fibonacci level cao hơn
    const upperFiboLevels = Object.entries(fibo.levels)
      .filter(([_, price]) => price > entry)
      .sort((a, b) => a[1] - b[1]);
    
    if (upperFiboLevels.length > 0) {
      const [level, price] = upperFiboLevels[0];
      const slByFibo = price * 1.005;
      slOptions.push({
        price: slByFibo,
        reason: `Trên Fibo ${level} ($${price.toFixed(2)})`,
        distance: slByFibo - entry
      });
    }
    
    // Chọn SL tốt nhất
    const validSLs = slOptions.filter(sl => {
      const distPercent = (sl.distance / entry) * 100;
      return distPercent >= 0.5 && distPercent <= 5;
    });
    
    if (validSLs.length > 0) {
      const bestSL = validSLs.find(sl => !sl.reason.includes('ATR')) || validSLs[0];
      result.stopLoss = bestSL.price;
      result.slReason.push(bestSL.reason);
      result.slReason.push(`Rủi ro: ${((bestSL.distance / entry) * 100).toFixed(2)}%`);
    } else {
      result.stopLoss = slByATR;
      result.slReason.push(`1.5x ATR - An toàn`);
      result.slReason.push(`Rủi ro: ${(((slByATR - entry) / entry) * 100).toFixed(2)}%`);
    }
    
    // TAKE PROFIT
    const riskAmount = result.stopLoss - entry;
    
    result.takeProfit1 = entry - (riskAmount * 1.5);
    result.tp1Reason.push('R:R 1:1.5 (Chốt 30% vị thế)');
    
    result.takeProfit2 = entry - (riskAmount * 2);
    result.tp2Reason.push('R:R 1:2 (Chốt 40% vị thế)');
    
    result.takeProfit3 = entry - (riskAmount * 3);
    result.tp3Reason.push('R:R 1:3 (Chốt 30% vị thế)');
    
    // Điều chỉnh TP theo Fibonacci support
    const lowerFiboLevels = Object.entries(fibo.levels)
      .filter(([_, price]) => price < entry)
      .sort((a, b) => b[1] - a[1]);
    
    lowerFiboLevels.forEach(([level, price]) => {
      if (Math.abs(result.takeProfit1 - price) / price < 0.02) {
        result.takeProfit1 = price * 1.002;
        result.tp1Reason.push(`Điều chỉnh theo Fibo ${level}`);
      }
      if (Math.abs(result.takeProfit2 - price) / price < 0.02) {
        result.takeProfit2 = price * 1.002;
        result.tp2Reason.push(`Điều chỉnh theo Fibo ${level}`);
      }
      if (Math.abs(result.takeProfit3 - price) / price < 0.02) {
        result.takeProfit3 = price * 1.002;
        result.tp3Reason.push(`Điều chỉnh theo Fibo ${level}`);
      }
    });
    
    // Kiểm tra support levels
    const lowerSupports = srLevels.supports.filter(s => s.price < entry).sort((a, b) => b.price - a.price);
    lowerSupports.slice(0, 3).forEach((s) => {
      if (Math.abs(result.takeProfit1 - s.price) / s.price < 0.015) {
        result.tp1Reason.push(`Gần support $${s.price.toFixed(2)} (${s.touches} touches)`);
      }
      if (Math.abs(result.takeProfit2 - s.price) / s.price < 0.015) {
        result.tp2Reason.push(`Gần support $${s.price.toFixed(2)} (${s.touches} touches)`);
      }
      if (Math.abs(result.takeProfit3 - s.price) / s.price < 0.015) {
        result.tp3Reason.push(`Gần support $${s.price.toFixed(2)} (${s.touches} touches)`);
      }
    });
  }
  
  // Tính Risk/Reward cho TP2 (main target)
  if (result.stopLoss && result.takeProfit2) {
    const risk = Math.abs(zone.price - result.stopLoss);
    const reward = Math.abs(result.takeProfit2 - zone.price);
    result.riskReward = reward / risk;
  }
  
  return result;
}

// Hàm kết hợp Fibonacci + S/R + Volume để tìm điểm vào lệnh tiềm năng
function identifyKeyEntryZones(data, fibo, srLevels, volumePattern, currentTrend) {
  const currentPrice = data[data.length - 1].close;
  const entryZones = [];
  
  // Lấy các mức Fibonacci quan trọng
  const fiboLevels = [
    { name: 'Fibo 38.2%', price: fibo.levels['38.2%'], type: 'fibo' },
    { name: 'Fibo 50%', price: fibo.levels['50%'], type: 'fibo' },
    { name: 'Fibo 61.8%', price: fibo.levels['61.8%'], type: 'fibo' },
    { name: 'Fibo 78.6%', price: fibo.levels['78.6%'], type: 'fibo' }
  ];
  
  // Kết hợp Fibo với S/R
  fiboLevels.forEach(fiboLevel => {
    // Xác định đúng type: support < giá, resistance > giá
    const actualType = fiboLevel.price < currentPrice ? 'support' : 'resistance';
    
    const zone = {
      price: fiboLevel.price,
      name: fiboLevel.name,
      factors: [fiboLevel.name],
      score: 1,
      type: actualType
    };
    
    // Kiểm tra có S/R level gần không (trong 1%)
    srLevels.allLevels.forEach(sr => {
      if (Math.abs(sr.price - fiboLevel.price) / fiboLevel.price < 0.01) {
        zone.factors.push(`${sr.type} (${sr.touches} touches)`);
        zone.score += sr.touches;
      }
    });
    
    // Kiểm tra volume pattern
    if (volumePattern.isDeclining) {
      if (zone.type === 'support' && volumePattern.divergence === 'BULLISH') {
        zone.factors.push('Volume Exhaustion (Bullish)');
        zone.score += 2;
      } else if (zone.type === 'resistance' && volumePattern.divergence === 'BEARISH') {
        zone.factors.push('Volume Exhaustion (Bearish)');
        zone.score += 2;
      }
    }
    
    // Tính khoảng cách đến giá hiện tại
    const distance = Math.abs(currentPrice - zone.price);
    const distancePercent = (distance / currentPrice) * 100;
    zone.distance = distance;
    zone.distancePercent = distancePercent;
    
    // Ưu tiên zones phù hợp với xu hướng
    zone.trendAlignment = 'neutral';
    if (currentTrend === 'BEARISH' && zone.type === 'resistance') {
      zone.trendAlignment = 'strong'; // SHORT trong downtrend = trade theo trend
      zone.score += 1; // Bonus điểm
    } else if (currentTrend === 'BULLISH' && zone.type === 'support') {
      zone.trendAlignment = 'strong'; // LONG trong uptrend = trade theo trend
      zone.score += 1;
    } else if (currentTrend === 'BEARISH' && zone.type === 'support') {
      zone.trendAlignment = 'counter'; // LONG trong downtrend = trade ngược trend (rủi ro)
      zone.score -= 0.5; // Giảm điểm
    } else if (currentTrend === 'BULLISH' && zone.type === 'resistance') {
      zone.trendAlignment = 'counter'; // SHORT trong uptrend = trade ngược trend (rủi ro)
      zone.score -= 0.5;
    }
    
    // Chỉ thêm zone trong phạm vi 10%, score đủ cao, và hợp lý
    const isValidZone = (zone.type === 'support' && zone.price < currentPrice) ||
                        (zone.type === 'resistance' && zone.price > currentPrice);
    
    if (distancePercent <= 10 && zone.score >= 1.5 && isValidZone) {
      entryZones.push(zone);
    }
  });
  
  // Thêm các S/R level mạnh không trùng Fibo
  [...srLevels.supports, ...srLevels.resistances].forEach(sr => {
    const hasOverlap = entryZones.some(z => 
      Math.abs(z.price - sr.price) / sr.price < 0.01
    );
    
    if (!hasOverlap && sr.touches >= 2) {
      const distance = Math.abs(currentPrice - sr.price);
      const distancePercent = (distance / currentPrice) * 100;
      
      // Kiểm tra zone hợp lý
      const isValidZone = (sr.type === 'support' && sr.price < currentPrice) ||
                          (sr.type === 'resistance' && sr.price > currentPrice);
      
      if (distancePercent <= 10 && isValidZone) {
        const zone = {
          price: sr.price,
          name: `${sr.type} Zone`,
          factors: [`Strong ${sr.type} (${sr.touches} touches)`],
          score: sr.touches,
          type: sr.type,
          distance,
          distancePercent,
          trendAlignment: 'neutral'
        };
        
        // Điều chỉnh theo trend
        if (currentTrend === 'BEARISH' && sr.type === 'resistance') {
          zone.trendAlignment = 'strong';
          zone.score += 1;
        } else if (currentTrend === 'BULLISH' && sr.type === 'support') {
          zone.trendAlignment = 'strong';
          zone.score += 1;
        } else if (currentTrend === 'BEARISH' && sr.type === 'support') {
          zone.trendAlignment = 'counter';
          zone.score -= 0.5;
        } else if (currentTrend === 'BULLISH' && sr.type === 'resistance') {
          zone.trendAlignment = 'counter';
          zone.score -= 0.5;
        }
        
        entryZones.push(zone);
      }
    }
  });
  
  // Tính ATR cho TP/SL
  const atr = calculateATR(data, 14);
  const currentATR = atr[atr.length - 1];
  
  // Tính TP/SL cho mỗi zone
  entryZones.forEach(zone => {
    const tpsl = calculateTPSLForZone(zone, currentPrice, data, fibo, srLevels, currentATR);
    zone.stopLoss = tpsl.stopLoss;
    zone.takeProfit1 = tpsl.takeProfit1;
    zone.takeProfit2 = tpsl.takeProfit2;
    zone.takeProfit3 = tpsl.takeProfit3;
    zone.slReason = tpsl.slReason;
    zone.tp1Reason = tpsl.tp1Reason;
    zone.tp2Reason = tpsl.tp2Reason;
    zone.tp3Reason = tpsl.tp3Reason;
    zone.riskReward = tpsl.riskReward;
  });
  
  // Sắp xếp theo score và khoảng cách
  entryZones.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.distance - b.distance;
  });
  
  return entryZones.slice(0, 5); // Top 5 zones
}

// Hàm phân tích xu hướng volume
function analyzeVolumePattern(data, period = 20) {
  const recentData = data.slice(-period);
  const volumes = recentData.map(d => d.volume);
  
  // Tính trung bình volume
  const avgVolume = volumes.reduce((a, b) => a + b, 0) / volumes.length;
  
  // Phân tích 3 nhóm volume: gần nhất (5 nến), trung bình (10 nến), xa (5 nến đầu)
  const recent5 = volumes.slice(-5);
  const middle10 = volumes.slice(-15, -5);
  const oldest5 = volumes.slice(0, 5);
  
  const avgRecent = recent5.reduce((a, b) => a + b, 0) / recent5.length;
  const avgMiddle = middle10.reduce((a, b) => a + b, 0) / middle10.length;
  const avgOldest = oldest5.reduce((a, b) => a + b, 0) / oldest5.length;
  
  // Phát hiện volume giảm dần (declining volume)
  const isDeclining = avgRecent < avgMiddle && avgMiddle < avgOldest;
  const isIncreasing = avgRecent > avgMiddle && avgMiddle > avgOldest;
  
  // Tính % thay đổi volume
  const volumeChange = ((avgRecent - avgOldest) / avgOldest) * 100;
  
  // Phân tích chi tiết
  const currentVolume = volumes[volumes.length - 1];
  const volumeVsAvg = ((currentVolume - avgVolume) / avgVolume) * 100;
  
  // Tính xu hướng giá trong cùng period
  const priceChange = ((recentData[recentData.length - 1].close - recentData[0].close) / recentData[0].close) * 100;
  
  // Volume divergence: Giá tăng nhưng volume giảm (bearish) hoặc ngược lại (bullish)
  let divergence = null;
  if (priceChange > 2 && isDeclining) {
    divergence = 'BEARISH'; // Giá tăng, volume giảm -> sắp đảo chiều xuống
  } else if (priceChange < -2 && isDeclining) {
    divergence = 'BULLISH'; // Giá giảm, volume giảm -> sắp đảo chiều lên (exhaustion)
  }
  
  return {
    isDeclining,
    isIncreasing,
    avgVolume,
    currentVolume,
    volumeVsAvg,
    volumeChange,
    divergence,
    avgRecent,
    avgMiddle,
    avgOldest,
    priceChange
  };
}

// Hàm phát hiện tín hiệu BREAKOUT
function detectBreakoutSignals(data, analysis, fibo, srLevels) {
  const currentPrice = data[data.length - 1].close;
  const prevPrice = data[data.length - 2].close;
  const currentHigh = data[data.length - 1].high;
  const currentLow = data[data.length - 1].low;
  const currentVolume = data[data.length - 1].volume;
  
  const volumePattern = analyzeVolumePattern(data, 20);
  const atr = calculateATR(data, 14);
  const currentATR = atr[atr.length - 1];
  const rsi = parseFloat(analysis.rsi);
  
  const breakoutSignals = [];
  
  // Kiểm tra breakout resistance (BULLISH)
  srLevels.resistances.forEach(resistance => {
    // Điều kiện breakout:
    // 1. Giá close trên resistance
    // 2. Volume cao (>150% trung bình)
    // 3. Momentum mạnh (RSI > 50)
    // 4. Khoảng cách phá vỡ đủ lớn (> 0.5%)
    
    const breakDistance = currentPrice - resistance.price;
    const breakPercent = (breakDistance / resistance.price) * 100;
    
    // Giá đang ở trên resistance (vừa phá hoặc đang retest)
    const isPriceAbove = currentPrice > resistance.price;
    const wasBelow = prevPrice <= resistance.price;
    const justBroke = isPriceAbove && wasBelow;
    const isRetesting = isPriceAbove && breakPercent < 2; // Trong vùng 2% sau breakout
    
    if ((justBroke || isRetesting) && resistance.touches >= 2) {
      let score = 0;
      const reasons = [];
      
      // Scoring - Volume quan trọng cho breakout nhưng cần cân bằng với technical
      if (volumePattern.volumeVsAvg > 80) {
        score += 2; // Very high volume confirms breakout
        reasons.push(`Volume rất cao 🔥 (+${volumePattern.volumeVsAvg.toFixed(0)}% vs TB)`);
      } else if (volumePattern.volumeVsAvg > 50) {
        score += 1.5; // Good volume
        reasons.push(`Volume cao (+${volumePattern.volumeVsAvg.toFixed(0)}% vs TB)`);
      } else if (volumePattern.volumeVsAvg > 30) {
        score += 0.5; // Acceptable volume
        reasons.push(`Volume khá (+${volumePattern.volumeVsAvg.toFixed(0)}% vs TB)`);
      }
      
      // Volume increasing trend confirms breakout strength
      if (volumePattern.trend === 'INCREASING') {
        score += 0.5; // Confirmation signal
        reasons.push('Volume đang tăng');
      }
      
      // Volume divergence can signal fake breakout
      if (volumePattern.divergence === 'BEARISH') {
        score -= 1; // Warning: volume declining while price breaking up
        reasons.push('⚠️ Volume divergence bearish - Cảnh báo fake breakout');
      }
      
      if (resistance.touches >= 3) {
        score += 2.5; // Tăng: Strong level rất quan trọng!
        reasons.push(`Resistance mạnh (${resistance.touches} touches)`);
      } else {
        score += 1.5; // Tăng: Level importance
        reasons.push(`Resistance (${resistance.touches} touches)`);
      }
      
      if (rsi > 50 && rsi < 70) {
        score += 1.5;
        reasons.push(`RSI bullish (${rsi.toFixed(0)})`);
      }
      
      if (breakPercent > 0.5) {
        score += 2; // Tăng: Clear break là quan trọng
        reasons.push(`Phá vỡ rõ ràng (+${breakPercent.toFixed(2)}%)`);
      }
      
      if (analysis.trend === 'BULLISH') {
        score += 1.5; // Tăng: Trend alignment
        reasons.push('Theo xu hướng tăng');
      }
      
      // Confirmation: giá close trên resistance
      if (currentPrice > resistance.price * 1.002) {
        score += 1.5;
        reasons.push('Confirmation: Close vững chắc trên resistance');
      }
      
      if (score >= 5) { // Threshold cân bằng cho breakout quality
        // LIMIT ORDER cho BREAKOUT: Entry tại điểm RETEST, không vào ngay khi phá!
        let limitEntry;
        
        if (isRetesting) {
          // Đang retest: entry gần resistance (retest point)
          limitEntry = resistance.price * 1.001; // +0.1% trên resistance để confirm retest thành công
        } else {
          // Vừa phá: chờ retest về resistance (giờ trở thành support)
          limitEntry = resistance.price * 1.002; // +0.2% để đợi giá pullback
        }
        
        const entry = limitEntry;
        const stopLoss = resistance.price * 0.997; // SL dưới resistance vửa phá (invalidation)
        const riskAmount = entry - stopLoss;
        
        // TP dựa vào Fibonacci extensions và resistance tiếp theo
        const upperResistances = srLevels.resistances
          .filter(r => r.price > entry)
          .sort((a, b) => a.price - b.price);
        
        let tp1 = entry + (riskAmount * 1.5);
        let tp2 = entry + (riskAmount * 2.5);
        let tp3 = entry + (riskAmount * 4);
        
        // Điều chỉnh TP theo resistance tiếp theo
        if (upperResistances[0]) {
          tp1 = Math.min(tp1, upperResistances[0].price * 0.998);
        }
        if (upperResistances[1]) {
          tp2 = Math.min(tp2, upperResistances[1].price * 0.998);
        }
        
        breakoutSignals.push({
          type: 'BREAKOUT_LONG',
          entry,
          stopLoss,
          takeProfit1: tp1,
          takeProfit2: tp2,
          takeProfit3: tp3,
          level: resistance.price,
          levelType: 'resistance',
          score,
          confidence: Math.min((score / 10) * 100, 95),
          riskReward: (tp2 - entry) / riskAmount,
          reason: reasons,
          status: justBroke ? '🚀 VỪA PHÁ VỠ - CHỜ RETEST' : '🔄 ĐANG RETEST',
          warning: justBroke ? 'LIMIT ORDER tại retest level - chờ giá về lại' : 'Entry khi retest thành công (giá bật lên từ retest point)',
          orderType: 'LIMIT',
          entryNote: `📍 LIMIT ORDER tại ${entry.toFixed(2)} - Chờ giá retest về resistance cũ (giờ là support)`
        });
      }
    }
  });
  
  // Kiểm tra breakout support (BEARISH)
  srLevels.supports.forEach(support => {
    const breakDistance = support.price - currentPrice;
    const breakPercent = (breakDistance / support.price) * 100;
    
    const isPriceBelow = currentPrice < support.price;
    const wasAbove = prevPrice >= support.price;
    const justBroke = isPriceBelow && wasAbove;
    const isRetesting = isPriceBelow && breakPercent < 2;
    
    if ((justBroke || isRetesting) && support.touches >= 2) {
      let score = 0;
      const reasons = [];
      
      // Scoring - Volume quan trọng cho breakout nhưng cần cân bằng với technical
      if (volumePattern.volumeVsAvg > 80) {
        score += 2; // Very high volume confirms breakout
        reasons.push(`Volume rất cao 🔥 (+${volumePattern.volumeVsAvg.toFixed(0)}% vs TB)`);
      } else if (volumePattern.volumeVsAvg > 50) {
        score += 1.5; // Good volume
        reasons.push(`Volume cao (+${volumePattern.volumeVsAvg.toFixed(0)}% vs TB)`);
      } else if (volumePattern.volumeVsAvg > 30) {
        score += 0.5; // Acceptable volume
        reasons.push(`Volume khá (+${volumePattern.volumeVsAvg.toFixed(0)}% vs TB)`);
      }
      
      // Volume increasing trend confirms breakout strength
      if (volumePattern.trend === 'INCREASING') {
        score += 0.5; // Confirmation signal
        reasons.push('Volume đang tăng');
      }
      
      // Volume divergence can signal fake breakout
      if (volumePattern.divergence === 'BULLISH') {
        score -= 1; // Warning: downmove exhausting, might reverse up
        reasons.push('⚠️ Volume divergence bullish - Cảnh báo fake breakdown');
      }
      
      if (support.touches >= 3) {
        score += 2.5; // Tăng: Strong level rất quan trọng!
        reasons.push(`Support mạnh (${support.touches} touches)`);
      } else {
        score += 1.5; // Tăng: Level importance
        reasons.push(`Support (${support.touches} touches)`);
      }
      
      if (rsi < 50 && rsi > 30) {
        score += 1.5;
        reasons.push(`RSI bearish (${rsi.toFixed(0)})`);
      }
      
      if (breakPercent > 0.5) {
        score += 2; // Tăng: Clear break là quan trọng
        reasons.push(`Phá vỡ rõ ràng (-${breakPercent.toFixed(2)}%)`);
      }
      
      if (analysis.trend === 'BEARISH') {
        score += 1.5; // Tăng: Trend alignment
        reasons.push('Theo xu hướng giảm');
      }
      
      if (currentPrice < support.price * 0.998) {
        score += 1.5;
        reasons.push('Confirmation: Close vững chắc dưới support');
      }
      
      if (score >= 5) { // Threshold cân bằng cho breakout quality
        // LIMIT ORDER cho BREAKOUT: Entry tại điểm RETEST, không vào ngay khi phá!
        let limitEntry;
        
        if (isRetesting) {
          // Đang retest: entry gần support (retest point)
          limitEntry = support.price * 0.999; // -0.1% dưới support để confirm retest thất bại
        } else {
          // Vừa phá: chờ retest về support (giờ trở thành resistance)
          limitEntry = support.price * 0.998; // -0.2% để đợi giá bounce
        }
        
        const entry = limitEntry;
        const stopLoss = support.price * 1.003;
        const riskAmount = stopLoss - entry;
        
        const lowerSupports = srLevels.supports
          .filter(s => s.price < entry)
          .sort((a, b) => b.price - a.price);
        
        let tp1 = entry - (riskAmount * 1.5);
        let tp2 = entry - (riskAmount * 2.5);
        let tp3 = entry - (riskAmount * 4);
        
        if (lowerSupports[0]) {
          tp1 = Math.max(tp1, lowerSupports[0].price * 1.002);
        }
        if (lowerSupports[1]) {
          tp2 = Math.max(tp2, lowerSupports[1].price * 1.002);
        }
        
        breakoutSignals.push({
          type: 'BREAKOUT_SHORT',
          entry,
          stopLoss,
          takeProfit1: tp1,
          takeProfit2: tp2,
          takeProfit3: tp3,
          level: support.price,
          levelType: 'support',
          score,
          confidence: Math.min((score / 10) * 100, 95),
          riskReward: (entry - tp2) / riskAmount,
          reason: reasons,
          status: justBroke ? '🚀 VỪA PHÁ VỠ - CHỜ RETEST' : '🔄 ĐANG RETEST',
          warning: justBroke ? 'LIMIT ORDER tại retest level - chờ giá bounce lại' : 'Entry khi retest thất bại (giá giảm tiếp từ retest point)',
          orderType: 'LIMIT',
          entryNote: `📍 LIMIT ORDER tại ${entry.toFixed(2)} - Chờ giá retest về support cũ (giờ là resistance)`
        });
      }
    }
  });
  
  return breakoutSignals.sort((a, b) => b.score - a.score);
}

// Hàm phát hiện tín hiệu REVERSAL (đảo chiều)
function detectReversalSignals(data, analysis, fibo, srLevels) {
  const currentPrice = data[data.length - 1].close;
  const currentHigh = data[data.length - 1].high;
  const currentLow = data[data.length - 1].low;
  
  const volumePattern = analyzeVolumePattern(data, 20);
  const atr = calculateATR(data, 14);
  const currentATR = atr[atr.length - 1];
  const rsi = parseFloat(analysis.rsi);
  const rsiValues = calculateRSI(data, 14);
  
  const reversalSignals = [];
  
  // Kiểm tra BULLISH REVERSAL (đảo chiều lên)
  // Điều kiện: Giá tại đáy, RSI oversold, volume exhaustion, divergence
  
  const atFiboExtremeLow = Math.abs(currentPrice - fibo.levels['100%']) / currentPrice < 0.01;
  const atFiboExtension = Math.abs(currentPrice - fibo.extensions['127.2%']) / currentPrice < 0.02;
  const nearStrongSupport = srLevels.supports.some(s => 
    Math.abs(currentPrice - s.price) / currentPrice < 0.015 && s.touches >= 3
  );
  
  if ((atFiboExtremeLow || atFiboExtension || nearStrongSupport) && analysis.trend === 'BEARISH') {
    let score = 0;
    const reasons = [];
    
    // 1. RSI Oversold
    if (rsi < 30) {
      score += 2.5;
      reasons.push(`⭐ RSI Oversold (${rsi.toFixed(0)})`);
    } else if (rsi < 35) {
      score += 1.5;
      reasons.push(`RSI gần oversold (${rsi.toFixed(0)})`);
    }
    
    // 2. Bullish Divergence (quan trọng cho reversal)
    if (volumePattern.divergence === 'BULLISH') {
      score += 2; // Giảm: Divergence quan trọng nhưng không độc tôn
      reasons.push('⭐⭐ BULLISH DIVERGENCE - Giá giảm nhưng volume giảm');
    }
    
    // 3. Volume Exhaustion
    if (volumePattern.isDeclining && volumePattern.priceChange < -2) {
      score += 1.5; // Giảm: Support signal
      reasons.push('Volume exhaustion trong downtrend');
    }
    
    // 4. Panic selling with very high volume (climax)
    if (volumePattern.volumeVsAvg > 100) {
      score += 1.5; // Giảm: Climax signal
      reasons.push(`Panic selling climax 🔥 (Volume +${volumePattern.volumeVsAvg.toFixed(0)}%)`);
    } else if (volumePattern.volumeVsAvg > 80) {
      score += 1; // Giảm: High volume
      reasons.push(`Volume rất cao (${volumePattern.volumeVsAvg.toFixed(0)}%)`);
    }
    
    // 5. Volume increasing can signal early reversal (buying coming in)
    if (volumePattern.trend === 'INCREASING' && rsi < 40) {
      score += 0.5; // Giảm: Early signal
      reasons.push('Volume bắt đầu tăng ở vùng oversold');
    }
    
    // 4. Price at extreme level (CRITICAL for reversal!)
    if (atFiboExtremeLow) {
      score += 2.5; // Tăng: Extreme level rất quan trọng
      reasons.push('⭐ Giá tại Fibo 100% (Low)');
    } else if (atFiboExtension) {
      score += 2; // Tăng: Extension level
      reasons.push('Giá tại Fibo Extension 127.2%');
    }
    
    // 5. Strong support (KEY factor for reversal)
    const strongSupport = srLevels.supports.find(s => 
      Math.abs(currentPrice - s.price) / currentPrice < 0.015 && s.touches >= 3
    );
    if (strongSupport) {
      score += 2.5; // Tăng: Strong support rất quan trọng
      reasons.push(`Tại support mạnh $${strongSupport.price.toFixed(2)} (${strongSupport.touches} touches)`);
    }
    
    // 6. Bullish candlestick pattern (đơn giản: long lower wick)
    const bodySize = Math.abs(data[data.length - 1].close - data[data.length - 1].open);
    const lowerWick = Math.min(data[data.length - 1].close, data[data.length - 1].open) - data[data.length - 1].low;
    if (lowerWick > bodySize * 2) {
      score += 1.5;
      reasons.push('Bullish candle pattern (long lower wick)');
    }
    
    if (score >= 6) {
      // Setup LONG reversal
      const entry = currentPrice;
      
      // SL chặt hơn: dưới low gần nhất
      const recentLows = data.slice(-10).map(d => d.low);
      const recentLow = Math.min(...recentLows);
      const stopLoss = recentLow * 0.997;
      
      const riskAmount = entry - stopLoss;
      
      // TP theo Fibonacci retracement levels
      const tp1 = fibo.levels['78.6%'];
      const tp2 = fibo.levels['61.8%'];
      const tp3 = fibo.levels['50%'];
      
      reversalSignals.push({
        type: 'REVERSAL_LONG',
        entry,
        stopLoss,
        takeProfit1: tp1,
        takeProfit2: tp2,
        takeProfit3: tp3,
        score,
        confidence: Math.min((score / 12) * 100, 90),
        riskReward: (tp2 - entry) / riskAmount,
        reason: reasons,
        warning: '⚠️ RỦI RO CAO - Đảo chiều xu hướng! Chờ confirmation candle',
        confirmationNeeded: 'Chờ nến xanh đóng cửa trên entry để confirm',
        orderType: 'MARKET',
        entryNote: `⚡ MARKET ORDER - Vào lệnh NGAY sau khi có nến xanh confirmation`
      });
    }
  }
  
  // Kiểm tra BEARISH REVERSAL (đảo chiều xuống)
  const atFiboExtremeHigh = Math.abs(currentPrice - fibo.levels['0%']) / currentPrice < 0.01;
  const atFiboExtensionHigh = Math.abs(currentPrice - fibo.levels['23.6%']) / currentPrice < 0.02;
  const nearStrongResistance = srLevels.resistances.some(r => 
    Math.abs(currentPrice - r.price) / currentPrice < 0.015 && r.touches >= 3
  );
  
  if ((atFiboExtremeHigh || atFiboExtensionHigh || nearStrongResistance) && analysis.trend === 'BULLISH') {
    let score = 0;
    const reasons = [];
    
    if (rsi > 70) {
      score += 2.5;
      reasons.push(`⭐ RSI Overbought (${rsi.toFixed(0)})`);
    } else if (rsi > 65) {
      score += 1.5;
      reasons.push(`RSI gần overbought (${rsi.toFixed(0)})`);
    }
    
    if (volumePattern.divergence === 'BEARISH') {
      score += 2; // Giảm: Divergence quan trọng nhưng không độc tôn
      reasons.push('⭐⭐ BEARISH DIVERGENCE - Giá tăng nhưng volume giảm');
    }
    
    if (volumePattern.isDeclining && volumePattern.priceChange > 2) {
      score += 1.5; // Giảm: Support signal
      reasons.push('Volume exhaustion trong uptrend');
    }
    
    // Panic buying with very high volume (climax)
    if (volumePattern.volumeVsAvg > 100) {
      score += 1.5; // Giảm: Climax signal
      reasons.push(`Panic buying climax 🔥 (Volume +${volumePattern.volumeVsAvg.toFixed(0)}%)`);
    } else if (volumePattern.volumeVsAvg > 80) {
      score += 1; // Giảm: High volume
      reasons.push(`Volume rất cao (${volumePattern.volumeVsAvg.toFixed(0)}%)`);
    }
    
    // Volume increasing at overbought = blow-off top risk
    if (volumePattern.trend === 'INCREASING' && rsi > 60) {
      score += 0.5; // Giảm: Early signal
      reasons.push('Volume tăng mạnh ở vùng overbought');
    }
    
    if (atFiboExtremeHigh) {
      score += 2.5; // Tăng: Extreme level rất quan trọng
      reasons.push('⭐ Giá tại Fibo 0% (High)');
    } else if (atFiboExtensionHigh) {
      score += 2; // Tăng: Extension level
      reasons.push('Giá tại Fibo 23.6%');
    }
    
    const strongResistance = srLevels.resistances.find(r => 
      Math.abs(currentPrice - r.price) / currentPrice < 0.015 && r.touches >= 3
    );
    if (strongResistance) {
      score += 2.5; // Tăng: Strong resistance rất quan trọng
      reasons.push(`Tại resistance mạnh $${strongResistance.price.toFixed(2)} (${strongResistance.touches} touches)`);
    }
    
    const bodySize = Math.abs(data[data.length - 1].close - data[data.length - 1].open);
    const upperWick = data[data.length - 1].high - Math.max(data[data.length - 1].close, data[data.length - 1].open);
    if (upperWick > bodySize * 2) {
      score += 1.5;
      reasons.push('Bearish candle pattern (long upper wick)');
    }
    
    if (score >= 6) {
      const entry = currentPrice;
      const recentHighs = data.slice(-10).map(d => d.high);
      const recentHigh = Math.max(...recentHighs);
      const stopLoss = recentHigh * 1.003;
      const riskAmount = stopLoss - entry;
      
      const tp1 = fibo.levels['23.6%'];
      const tp2 = fibo.levels['38.2%'];
      const tp3 = fibo.levels['50%'];
      
      reversalSignals.push({
        type: 'REVERSAL_SHORT',
        entry,
        stopLoss,
        takeProfit1: tp1,
        takeProfit2: tp2,
        takeProfit3: tp3,
        score,
        confidence: Math.min((score / 12) * 100, 90),
        riskReward: (entry - tp2) / riskAmount,
        reason: reasons,
        warning: '⚠️ RỦI RO CAO - Đảo chiều xu hướng! Chờ confirmation candle',
        confirmationNeeded: 'Chờ nến đỏ đóng cửa dưới entry để confirm',
        orderType: 'MARKET',
        entryNote: `⚡ MARKET ORDER - Vào lệnh NGAY sau khi có nến đỏ confirmation`
      });
    }
  }
  
  return reversalSignals.sort((a, b) => b.score - a.score);
}

// Hàm phát hiện tín hiệu giao dịch (PULLBACK - strategy gốc)
function detectTradingSignals(data, analysis, fibo) {
  const currentPrice = data[data.length - 1].close;
  const currentHigh = data[data.length - 1].high;
  const currentLow = data[data.length - 1].low;
  
  // Tính ATR để xác định SL động
  const atr = calculateATR(data, 14);
  const currentATR = atr[atr.length - 1];
  
  // Phân tích volume pattern
  const volumePattern = analyzeVolumePattern(data, 20);
  
  // Tìm support/resistance levels (lookback 200 để match với Fibonacci)
  const basicSRLevels = findSupportResistanceLevels(data, 200);
  
  // Kết hợp Fibonacci với S/R để có đầy đủ levels quan trọng
  const srLevels = combineFibonacciWithSR(fibo, basicSRLevels, currentPrice);
  
  // Xác định các vùng vào lệnh tiềm năng (truyền trend)
  const entryZones = identifyKeyEntryZones(data, fibo, srLevels, volumePattern, analysis.trend);
  
  const rsi = parseFloat(analysis.rsi);
  const ema20 = parseFloat(analysis.ema20);
  const ema50 = parseFloat(analysis.ema50);
  
  // Tìm support/resistance mạnh nhất gần giá hiện tại
  const nearestSupport = srLevels.supports.find(s => s.price < currentPrice);
  const nearestResistance = srLevels.resistances.find(r => r.price > currentPrice);
  
  let signal = null;
  let entry = currentPrice;
  let stopLoss = null;
  let takeProfit1 = null;
  let takeProfit2 = null;
  let takeProfit3 = null;
  let reason = [];
  let confidence = 0;
  
  // Kiểm tra có zone vào lệnh mạnh không
  const strongSupportZone = entryZones.find(z => z.type === 'support' && z.score >= 3);
  const strongResistanceZone = entryZones.find(z => z.type === 'resistance' && z.score >= 3);
  
  // Kiểm tra tín hiệu LONG (Mua)
  const longConditions = {
    rsiOversold: rsi < 35,
    priceNearSupport: nearestSupport && (currentPrice - nearestSupport.price) / currentPrice < 0.015,
    priceNearFibo618: Math.abs(currentPrice - fibo.levels['61.8%']) / currentPrice < 0.02,
    priceAtKeyZone: strongSupportZone && strongSupportZone.distancePercent < 2,
    emaSupport: currentPrice > ema50,
    volumeHigh: volumePattern.volumeVsAvg > 30,
    volumeVeryHigh: volumePattern.volumeVsAvg > 80,
    volumeDecliningBullish: volumePattern.divergence === 'BULLISH',
    volumeExhaustion: volumePattern.isDeclining && volumePattern.priceChange < -2,
    volumeIncreasing: volumePattern.isIncreasing
  };
  
  // Kiểm tra tín hiệu SHORT (Bán)
  const shortConditions = {
    rsiOverbought: rsi > 65,
    priceNearResistance: nearestResistance && (nearestResistance.price - currentPrice) / currentPrice < 0.015,
    priceNearFibo382: Math.abs(currentPrice - fibo.levels['38.2%']) / currentPrice < 0.02,
    priceAtKeyZone: strongResistanceZone && strongResistanceZone.distancePercent < 2,
    emaBelowPrice: currentPrice < ema20,
    volumeHigh: volumePattern.volumeVsAvg > 30,
    volumeVeryHigh: volumePattern.volumeVsAvg > 80,
    volumeDecliningBearish: volumePattern.divergence === 'BEARISH',
    volumeExhaustion: volumePattern.isDeclining && volumePattern.priceChange > 2,
    volumeIncreasing: volumePattern.isIncreasing
  };
  
  // Đếm điều kiện với trọng số CÂN BẰNG
  let longScore = 0;
  if (longConditions.rsiOversold) longScore += 1.5;
  if (longConditions.priceNearSupport) longScore += 2; // Tăng: Price level quan trọng hơn!
  if (longConditions.priceNearFibo618) longScore += 1.5; // Tăng: Fibonacci key level
  if (longConditions.priceAtKeyZone) longScore += 3; // Tăng: Key zone là YẾU TỐ QUYẾT ĐỊNH!
  if (longConditions.emaSupport) longScore += 0.5;
  if (longConditions.volumeHigh) longScore += 0.5; // Giảm: Volume support chứ không dominant
  if (longConditions.volumeVeryHigh) longScore += 0.5; // Bonus nhẹ
  if (longConditions.volumeDecliningBullish) longScore += 1.5; // Giảm: Divergence quan trọng nhưng cân bằng
  if (longConditions.volumeExhaustion) longScore += 1.5; // Giảm: Exhaustion signal
  if (longConditions.volumeIncreasing) longScore += 0.3; // Giảm: Confirmation nhẹ
  
  let shortScore = 0;
  if (shortConditions.rsiOverbought) shortScore += 1.5;
  if (shortConditions.priceNearResistance) shortScore += 2; // Tăng: Price level quan trọng hơn!
  if (shortConditions.priceNearFibo382) shortScore += 1.5; // Tăng: Fibonacci key level
  if (shortConditions.priceAtKeyZone) shortScore += 3; // Tăng: Key zone là YẾU TỐ QUYẾT ĐỊNH!
  if (shortConditions.emaBelowPrice) shortScore += 0.5;
  if (shortConditions.volumeHigh) shortScore += 0.5; // Giảm: Volume support chứ không dominant
  if (shortConditions.volumeVeryHigh) shortScore += 0.5; // Bonus nhẹ
  if (shortConditions.volumeDecliningBearish) shortScore += 1.5; // Giảm: Divergence quan trọng nhưng cân bằng
  if (shortConditions.volumeExhaustion) shortScore += 1.5; // Giảm: Exhaustion signal
  if (shortConditions.volumeIncreasing) shortScore += 0.3; // Giảm: Confirmation nhẹ
  
  // Xác định tín hiệu LONG
  if (longScore >= 4.5) {
    signal = 'LONG';
    confidence = Math.min((longScore / 10) * 100, 100);
    
    // LIMIT ORDER: Entry tại support/Fibonacci level (CHỞ GIÁ VỀ), không phải giá hiện tại!
    // Chọn điểm entry tốt nhất: support mạnh nhất hoặc Fibo 61.8%
    let limitEntry = currentPrice; // Fallback
    let entryReason = '';
    
    if (strongSupportZone && strongSupportZone.price) {
      // Nếu đang ở key zone, entry tại đáy zone
      limitEntry = strongSupportZone.price * 1.001; // +0.1% buffer
      entryReason = `📍 LIMIT ORDER tại Key Zone $${limitEntry.toFixed(2)} (${strongSupportZone.factors.join(' + ')}) - Chờ giá về để entry tốt hơn`;
    } else if (nearestSupport && nearestSupport.price && longConditions.priceNearSupport) {
      // Entry tại support level
      limitEntry = nearestSupport.price * 1.001;
      entryReason = `📍 LIMIT ORDER tại Support mạnh $${limitEntry.toFixed(2)} (${nearestSupport.touches} touches) - Chờ giá về support`;
    } else if (longConditions.priceNearFibo618 && fibo.levels['61.8%']) {
      // Entry tại Fibo 61.8%
      limitEntry = fibo.levels['61.8%'] * 1.001;
      entryReason = `📍 LIMIT ORDER tại Fibo 61.8% $${limitEntry.toFixed(2)} (Golden Ratio) - Chờ giá pullback về`;
    } else {
      entryReason = `⚡ Entry tại giá hiện tại $${limitEntry.toFixed(2)} - Điều kiện tốt ngay`;
    }
    
    entry = limitEntry;
    
    // Stop Loss: Dưới support mạnh nhất hoặc 1.5x ATR
    const slBySupport = nearestSupport ? nearestSupport.price * 0.995 : parseFloat(analysis.support) * 0.995;
    const slByATR = currentPrice - (currentATR * 1.5);
    stopLoss = Math.max(slBySupport, slByATR);
    
    // Take Profit dựa trên Fibonacci và R:R ratio
    const riskAmount = entry - stopLoss;
    takeProfit1 = entry + (riskAmount * 1.5); // R:R 1:1.5
    takeProfit2 = entry + (riskAmount * 2);   // R:R 1:2
    takeProfit3 = entry + (riskAmount * 3);   // R:R 1:3
    
    // Điều chỉnh TP theo Fibonacci resistance
    if (takeProfit1 > fibo.levels['38.2%']) takeProfit1 = fibo.levels['38.2%'] * 0.998;
    if (takeProfit2 > fibo.levels['23.6%']) takeProfit2 = fibo.levels['23.6%'] * 0.998;
    if (takeProfit3 > fibo.levels['0%']) takeProfit3 = fibo.levels['0%'] * 0.998;
    
    // Lý do
    reason.push(entryReason); // Thêm lý do entry đầu tiên
    if (longConditions.rsiOversold) reason.push('RSI oversold (<35)');
    if (longConditions.priceNearSupport) reason.push(`Giá gần support mạnh $${nearestSupport.price.toFixed(2)} (${nearestSupport.touches} touches)`);
    if (longConditions.priceNearFibo618) reason.push('Giá tại Fibo 61.8%');
    if (longConditions.priceAtKeyZone) reason.push(`🎯 TẠI KEY ZONE: ${strongSupportZone.name} - ${strongSupportZone.factors.join(' + ')}`);
    if (longConditions.emaSupport) reason.push('Giá trên EMA50');
    if (longConditions.volumeVeryHigh) reason.push(`🔥 Volume RẤT CAO (+${volumePattern.volumeVsAvg.toFixed(0)}% vs TB)`);
    else if (longConditions.volumeHigh) reason.push(`Volume cao (+${volumePattern.volumeVsAvg.toFixed(0)}% vs TB)`);
    if (longConditions.volumeDecliningBullish) reason.push('⭐ Volume giảm dần trong downtrend (Bullish Divergence)');
    if (longConditions.volumeExhaustion) reason.push('⭐ Volume exhaustion - Sắp đảo chiều lên');
    if (longConditions.volumeIncreasing) reason.push('Volume tăng dần - Xác nhận xu hướng');
  }
  
  // Xác định tín hiệu SHORT
  else if (shortScore >= 4.5) {
    signal = 'SHORT';
    confidence = Math.min((shortScore / 10) * 100, 100);
    
    // LIMIT ORDER: Entry tại resistance/Fibonacci level (CHỞ GIÁ LÊN), không phải giá hiện tại!
    let limitEntry = currentPrice; // Fallback
    let entryReason = '';
    
    if (strongResistanceZone && strongResistanceZone.price) {
      // Nếu đang ở key zone, entry tại đỉnh zone
      limitEntry = strongResistanceZone.price * 0.999; // -0.1% buffer
      entryReason = `📍 LIMIT ORDER tại Key Zone $${limitEntry.toFixed(2)} (${strongResistanceZone.factors.join(' + ')}) - Chờ giá lên để entry tốt hơn`;
    } else if (nearestResistance && nearestResistance.price && shortConditions.priceNearResistance) {
      // Entry tại resistance level
      limitEntry = nearestResistance.price * 0.999;
      entryReason = `📍 LIMIT ORDER tại Resistance mạnh $${limitEntry.toFixed(2)} (${nearestResistance.touches} touches) - Chờ giá lên resistance`;
    } else if (shortConditions.priceNearFibo382 && fibo.levels['38.2%']) {
      // Entry tại Fibo 38.2%
      limitEntry = fibo.levels['38.2%'] * 0.999;
      entryReason = `📍 LIMIT ORDER tại Fibo 38.2% $${limitEntry.toFixed(2)} (Retracement level) - Chờ giá pullback lên`;
    } else {
      entryReason = `⚡ Entry tại giá hiện tại $${limitEntry.toFixed(2)} - Điều kiện tốt ngay`;
    }
    
    entry = limitEntry;
    
    // Stop Loss: Trên resistance mạnh nhất hoặc 1.5x ATR
    const slByResistance = nearestResistance ? nearestResistance.price * 1.005 : parseFloat(analysis.resistance) * 1.005;
    const slByATR = currentPrice + (currentATR * 1.5);
    stopLoss = Math.min(slByResistance, slByATR);
    
    // Take Profit dựa trên Fibonacci và R:R ratio
    const riskAmount = stopLoss - entry;
    takeProfit1 = entry - (riskAmount * 1.5); // R:R 1:1.5
    takeProfit2 = entry - (riskAmount * 2);   // R:R 1:2
    takeProfit3 = entry - (riskAmount * 3);   // R:R 1:3
    
    // Điều chỉnh TP theo Fibonacci support
    if (takeProfit1 < fibo.levels['61.8%']) takeProfit1 = fibo.levels['61.8%'] * 1.002;
    if (takeProfit2 < fibo.levels['78.6%']) takeProfit2 = fibo.levels['78.6%'] * 1.002;
    if (takeProfit3 < fibo.levels['100%']) takeProfit3 = fibo.levels['100%'] * 1.002;
    
    // Lý do
    reason.push(entryReason); // Thêm lý do entry đầu tiên
    if (shortConditions.rsiOverbought) reason.push('RSI overbought (>65)');
    if (shortConditions.priceNearResistance) reason.push(`Giá gần resistance mạnh $${nearestResistance.price.toFixed(2)} (${nearestResistance.touches} touches)`);
    if (shortConditions.priceNearFibo382) reason.push('Giá tại Fibo 38.2%');
    if (shortConditions.priceAtKeyZone) reason.push(`🎯 TẠI KEY ZONE: ${strongResistanceZone.name} - ${strongResistanceZone.factors.join(' + ')}`);
    if (shortConditions.emaBelowPrice) reason.push('Giá dưới EMA20');
    if (shortConditions.volumeVeryHigh) reason.push(`🔥 Volume RẤT CAO (+${volumePattern.volumeVsAvg.toFixed(0)}% vs TB)`);
    else if (shortConditions.volumeHigh) reason.push(`Volume cao (+${volumePattern.volumeVsAvg.toFixed(0)}% vs TB)`);
    if (shortConditions.volumeDecliningBearish) reason.push('⭐ Volume giảm dần trong uptrend (Bearish Divergence)');
    if (shortConditions.volumeExhaustion) reason.push('⭐ Volume exhaustion - Sắp đảo chiều xuống');
    if (shortConditions.volumeIncreasing) reason.push('Volume tăng dần - Xác nhận xu hướng');
  }
  
  // Tính Risk/Reward
  let riskReward = null;
  if (signal && stopLoss && takeProfit2) {
    const risk = Math.abs(entry - stopLoss);
    const reward = Math.abs(takeProfit2 - entry);
    riskReward = reward / risk;
  }
  
  return {
    signal,
    entry,
    stopLoss,
    takeProfit1,
    takeProfit2,
    takeProfit3,
    currentATR,
    confidence,
    riskReward,
    reason,
    volumePattern,
    srLevels,
    entryZones,
    conditions: signal === 'LONG' ? longConditions : signal === 'SHORT' ? shortConditions : null,
    orderType: 'LIMIT', // PULLBACK strategy dùng LIMIT ORDER
    entryNote: signal === 'LONG' 
      ? `📍 LIMIT ORDER tại ${entry.toFixed(2)} - Chờ giá về support/key zone`
      : signal === 'SHORT'
      ? `📍 LIMIT ORDER tại ${entry.toFixed(2)} - Chờ giá lên resistance/key zone`
      : null
  };
}

// Hàm tạo biểu đồ trực quan
async function createChart(data, analysis, fiboShort, fiboMid, fiboLong) {
  const width = 1920;
  const height = 1080;
  const chartJSNodeCanvas = new ChartJSNodeCanvas({ 
    width, 
    height,
    backgroundColour: '#0a0e27'
  });

  // Lấy 200 nến gần nhất để vẽ
  const recentData = data.slice(-200);
  
  const candlestickData = recentData.map(candle => ({
    x: new Date(candle.openTime).getTime(),
    o: candle.open,
    h: candle.high,
    l: candle.low,
    c: candle.close
  }));

  const timeLabels = recentData.map(candle => new Date(candle.openTime).toLocaleDateString('vi-VN'));
  
  // Tạo datasets cho Fibonacci levels (dùng line chart)
  const fiboDatasets = [];
  const fiboColors = {
    '23.6%': 'rgba(255, 82, 82, 0.6)',
    '38.2%': 'rgba(255, 159, 64, 0.6)',
    '50%': 'rgba(255, 205, 86, 0.6)',
    '61.8%': 'rgba(75, 192, 192, 0.8)',
    '78.6%': 'rgba(54, 162, 235, 0.6)'
  };

  // Add Fibonacci lines (trung hạn)
  Object.keys(fiboMid.levels).forEach(level => {
    if (level !== '0%' && level !== '100%') {
      const price = fiboMid.levels[level];
      fiboDatasets.push({
        label: `Fibo ${level}`,
        data: recentData.map(() => price),
        borderColor: fiboColors[level] || 'rgba(153, 102, 255, 0.6)',
        borderWidth: level === '61.8%' ? 2 : 1,
        borderDash: [5, 5],
        fill: false,
        pointRadius: 0,
        type: 'line'
      });
    }
  });

  // Add support/resistance lines
  fiboDatasets.push({
    label: 'Support',
    data: recentData.map(() => parseFloat(analysis.support)),
    borderColor: 'rgba(0, 255, 0, 0.8)',
    borderWidth: 2,
    fill: false,
    pointRadius: 0,
    type: 'line'
  });

  fiboDatasets.push({
    label: 'Resistance',
    data: recentData.map(() => parseFloat(analysis.resistance)),
    borderColor: 'rgba(255, 0, 0, 0.8)',
    borderWidth: 2,
    fill: false,
    pointRadius: 0,
    type: 'line'
  });

  // Add moving averages
  const ema20 = calculateEMA(recentData, 20);
  const ema50 = calculateEMA(recentData, 50);

  fiboDatasets.push({
    label: 'EMA 20',
    data: ema20,
    borderColor: 'rgba(255, 206, 86, 1)',
    borderWidth: 2,
    fill: false,
    pointRadius: 0,
    type: 'line'
  });

  fiboDatasets.push({
    label: 'EMA 50',
    data: ema50,
    borderColor: 'rgba(75, 192, 192, 1)',
    borderWidth: 2,
    fill: false,
    pointRadius: 0,
    type: 'line'
  });

  const configuration = {
    type: 'candlestick',
    data: {
      labels: timeLabels,
      datasets: [{
        label: 'BTC/USDT',
        data: candlestickData,
        borderColor: {
          up: '#26a69a',
          down: '#ef5350',
          unchanged: '#999'
        },
        backgroundColor: {
          up: 'rgba(38, 166, 154, 0.3)',
          down: 'rgba(239, 83, 80, 0.3)',
          unchanged: 'rgba(153, 153, 153, 0.3)'
        }
      }, ...fiboDatasets]
    },
    options: {
      responsive: false,
      maintainAspectRatio: false,
      plugins: {
        title: {
          display: true,
          text: `BTC/USDT Futures - Fibonacci Retracement Analysis`,
          color: '#ffffff',
          font: { size: 24, weight: 'bold' }
        },
        legend: {
          display: true,
          position: 'top',
          labels: { color: '#ffffff', font: { size: 12 } }
        },
        subtitle: {
          display: true,
          text: `Trend: ${analysis.trend} | RSI: ${analysis.rsi} | Price: $${analysis.currentPrice.toLocaleString()}`,
          color: '#cccccc',
          font: { size: 16 }
        }
      },
      scales: {
        x: {
          ticks: { 
            color: '#ffffff',
            maxTicksLimit: 20,
            font: { size: 10 }
          },
          grid: { color: 'rgba(255, 255, 255, 0.1)' }
        },
        y: {
          ticks: { 
            color: '#ffffff',
            callback: function(value) {
              return '$' + value.toLocaleString();
            }
          },
          grid: { color: 'rgba(255, 255, 255, 0.1)' }
        }
      }
    },
    plugins: [{
      id: 'customCanvasBackgroundColor',
      beforeDraw: (chart) => {
        const ctx = chart.canvas.getContext('2d');
        ctx.save();
        ctx.globalCompositeOperation = 'destination-over';
        ctx.fillStyle = '#0a0e27';
        ctx.fillRect(0, 0, chart.width, chart.height);
        ctx.restore();
      }
    }]
  };

  try {
    // Register the financial chart
    const { Chart } = require('chart.js');
    const { CandlestickController, CandlestickElement } = require('chartjs-chart-financial');
    Chart.register(CandlestickController, CandlestickElement);
    
    const imageBuffer = await chartJSNodeCanvas.renderToBuffer(configuration);
    return imageBuffer;
  } catch (error) {
    console.error('Error creating chart:', error);
    throw error;
  }
}

// Hàm tính Fibonacci Retracement
function calculateFibonacci(data, lookbackPeriod = 50) {
  const recentData = data.slice(-lookbackPeriod);
  
  // Tìm swing high và swing low
  let swingHigh = Math.max(...recentData.map(d => d.high));
  let swingLow = Math.min(...recentData.map(d => d.low));
  
  // Tìm thời điểm của swing high và low
  const highIndex = recentData.findIndex(d => d.high === swingHigh);
  const lowIndex = recentData.findIndex(d => d.low === swingLow);
  const highTime = recentData[highIndex].openTime;
  const lowTime = recentData[lowIndex].openTime;
  
  // Xác định xu hướng (uptrend hay downtrend)
  const isUptrend = lowIndex < highIndex; // Low trước High = uptrend
  
  const diff = swingHigh - swingLow;
  
  // Các mức Fibonacci
  const levels = {
    '0%': swingHigh,
    '23.6%': swingHigh - (diff * 0.236),
    '38.2%': swingHigh - (diff * 0.382),
    '50%': swingHigh - (diff * 0.5),
    '61.8%': swingHigh - (diff * 0.618),
    '78.6%': swingHigh - (diff * 0.786),
    '100%': swingLow
  };
  
  // Extension levels (cho target)
  const extensions = {
    '127.2%': swingHigh - (diff * 1.272),
    '161.8%': swingHigh - (diff * 1.618),
    '200%': swingHigh - (diff * 2.0),
    '261.8%': swingHigh - (diff * 2.618)
  };
  
  const currentPrice = data[data.length - 1].close;
  
  // Xác định mức Fibo gần nhất
  let nearestLevel = null;
  let minDistance = Infinity;
  
  for (const [level, price] of Object.entries(levels)) {
    const distance = Math.abs(currentPrice - price);
    if (distance < minDistance) {
      minDistance = distance;
      nearestLevel = { level, price, distance };
    }
  }
  
  // Xác định support và resistance từ Fibo
  const fibSupports = [];
  const fibResistances = [];
  
  for (const [level, price] of Object.entries(levels)) {
    if (price < currentPrice) {
      fibSupports.push({ level, price, distance: currentPrice - price });
    } else {
      fibResistances.push({ level, price, distance: price - currentPrice });
    }
  }
  
  // Sắp xếp theo khoảng cách
  fibSupports.sort((a, b) => a.distance - b.distance);
  fibResistances.sort((a, b) => a.distance - b.distance);
  
  return {
    swingHigh,
    swingLow,
    highTime,
    lowTime,
    isUptrend,
    currentPrice,
    levels,
    extensions,
    nearestLevel,
    nextSupport: fibSupports[0] || null,
    nextResistance: fibResistances[0] || null,
    allSupports: fibSupports,
    allResistances: fibResistances
  };
}

// Hàm xác định xu hướng
function analyzeTrend(data) {
  const ema20 = calculateEMA(data, 20);
  const ema50 = calculateEMA(data, 50);
  const sma200 = calculateSMA(data, 200);
  const rsi = calculateRSI(data, 14);

  const currentPrice = data[data.length - 1].close;
  const currentEMA20 = ema20[ema20.length - 1];
  const currentEMA50 = ema50[ema50.length - 1];
  const currentSMA200 = sma200[sma200.length - 1];
  const currentRSI = rsi[rsi.length - 1];

  // Xác định xu hướng
  let trend = 'SIDEWAYS';
  let trendStrength = 0;
  
  // Kiểm tra xu hướng dựa trên EMA
  if (currentPrice > currentEMA20 && currentEMA20 > currentEMA50) {
    trend = 'BULLISH';
    trendStrength++;
  } else if (currentPrice < currentEMA20 && currentEMA20 < currentEMA50) {
    trend = 'BEARISH';
    trendStrength++;
  }

  // Xác nhận bằng SMA200
  if (currentPrice > currentSMA200 && trend === 'BULLISH') {
    trendStrength++;
  } else if (currentPrice < currentSMA200 && trend === 'BEARISH') {
    trendStrength++;
  }

  // Phân tích động lượng (momentum)
  const priceChange24h = ((currentPrice - data[data.length - 24].close) / data[data.length - 24].close) * 100;
  const priceChange7d = ((currentPrice - data[data.length - 168]?.close || data[0].close) / (data[data.length - 168]?.close || data[0].close)) * 100;

  // Tìm mức hỗ trợ và kháng cự gần nhất
  const recentData = data.slice(-50);
  const highs = recentData.map(d => d.high).sort((a, b) => b - a);
  const lows = recentData.map(d => d.low).sort((a, b) => a - b);
  
  const resistance = highs[0];
  const support = lows[0];

  return {
    trend,
    trendStrength: trendStrength > 2 ? 'STRONG' : trendStrength > 1 ? 'MEDIUM' : 'WEAK',
    currentPrice,
    ema20: currentEMA20.toFixed(2),
    ema50: currentEMA50.toFixed(2),
    sma200: currentSMA200?.toFixed(2) || 'N/A',
    rsi: currentRSI?.toFixed(2) || 'N/A',
    priceChange24h: priceChange24h.toFixed(2),
    priceChange7d: priceChange7d.toFixed(2),
    resistance: resistance.toFixed(2),
    support: support.toFixed(2),
    analysis: {
      maAlignment: currentPrice > currentEMA20 && currentEMA20 > currentEMA50 ? '✅ Bullish' : 
                   currentPrice < currentEMA20 && currentEMA20 < currentEMA50 ? '⚠️ Bearish' : '➖ Neutral',
      rsiStatus: currentRSI > 70 ? '🔥 Overbought (>70)' : 
                 currentRSI < 30 ? '❄️ Oversold (<30)' : '✅ Neutral (30-70)',
      volume: data[data.length - 1].volume > data.slice(-20).reduce((acc, d) => acc + d.volume, 0) / 20 ? 
              '📈 Above Average' : '📉 Below Average'
    }
  };
}

// Hàm tạo market summary
function createMarketSummary(analysis, fibo, volumePattern) {
  const lines = [];
  lines.push('\n╔═══════════════════════════════════════════════════════════╗');
  lines.push('║           📊 MARKET ANALYSIS SUMMARY                     ║');
  lines.push('╠═══════════════════════════════════════════════════════════╣');
  
  const trendColor = analysis.trend === 'BULLISH' ? '🟢' : analysis.trend === 'BEARISH' ? '🔴' : '🟡';
  lines.push(`║ Trend:        ${trendColor} ${analysis.trend} (${analysis.trendStrength})`.padEnd(60) + '║');
  lines.push(`║ Price:        💰 $${analysis.currentPrice.toLocaleString()}`.padEnd(60) + '║');
  
  const rsi = parseFloat(analysis.rsi);
  const rsiStatus = rsi > 70 ? '🔥 Overbought' : rsi < 30 ? '❄️  Oversold' : '✅ Neutral';
  lines.push(`║ RSI(14):      ${rsiStatus} (${analysis.rsi})`.padEnd(60) + '║');
  
  const volIcon = volumePattern.volumeVsAvg > 0 ? '📈' : '📉';
  lines.push(`║ Volume:       ${volIcon} ${volumePattern.volumeVsAvg > 0 ? '+' : ''}${volumePattern.volumeVsAvg.toFixed(0)}% vs Average`.padEnd(60) + '║');
  
  lines.push('╠═══════════════════════════════════════════════════════════╣');
  lines.push(`║ Performance:  24h: ${analysis.priceChange24h}% │ 7d: ${analysis.priceChange7d}%`.padEnd(60) + '║');
  lines.push('╚═══════════════════════════════════════════════════════════╝');
  
  return lines.join('\n');
}

// Hàm tạo strategy comparison table
function createStrategyComparison(pullbackCount, breakoutCount, reversalCount) {
  const lines = [];
  lines.push('\n┌─────────────────────────────────────────────────────────────┐');
  lines.push('│          📊 STRATEGY PERFORMANCE COMPARISON                 │');
  lines.push('├──────────────┬──────────┬────────────┬─────────┬─────────────┤');
  lines.push('│ Strategy     │ Signals  │ Win Rate   │ R:R     │ Risk Level  │');
  lines.push('├──────────────┼──────────┼────────────┼─────────┼─────────────┤');
  lines.push(`│ PULLBACK     │    ${pullbackCount}     │   60-70%   │  1:2+   │ 🟢 Low-Med  │`);
  lines.push('├──────────────┼──────────┼────────────┼─────────┼─────────────┤');
  lines.push(`│ BREAKOUT     │    ${breakoutCount}     │   50-60%   │  1:2.5+ │ 🟡 Med-High │`);
  lines.push('├──────────────┼──────────┼────────────┼─────────┼─────────────┤');
  lines.push(`│ REVERSAL     │    ${reversalCount}     │   40-50%   │  1:3+   │ 🔴 Very High│`);
  lines.push('└──────────────┴──────────┴────────────┴─────────┴─────────────┘');
  return lines.join('\n');
}

// Hàm chạy phân tích và gửi tin nhắn
async function runAnalysis() {
  console.clear();
  console.log('╔═══════════════════════════════════════════════════════════╗');
  console.log('║     🤖 AUTOMATED TRADING BOT - BTC FUTURES ANALYSIS      ║');
  console.log('║            Powered by Advanced Technical Analysis         ║');
  console.log('╚═══════════════════════════════════════════════════════════╝');
  console.log(`\n⏰ Analysis Time: ${new Date().toLocaleString('vi-VN')}`);
  console.log('━'.repeat(63) + '\n');

  const timeframe = '1h';
  const limit = timeframe === '1d' ? 500 : 1000;
  
  console.log(`⏱️  Timeframe: ${timeframe.toUpperCase()} | Candles: ${limit}`);
  console.log('━'.repeat(63));
  
  const data = await getBTCFuturesData(timeframe, limit);
  
  // Xác định lookback period dựa trên timeframe
  let lookbackPeriod, fiboLabel;
  if (timeframe === '1d') {
    lookbackPeriod = 60;
    fiboLabel = '60 ngày (2 tháng)';
  } else if (timeframe === '4h') {
    lookbackPeriod = 168;
    fiboLabel = '28 ngày (168 nến 4h)';
  } else {
    lookbackPeriod = 200;
    fiboLabel = '200 nến (~8 ngày)';
  }
  
  // Phân tích các chỉ báo
  const analysis = analyzeTrend(data);
  const fibo = calculateFibonacci(data, lookbackPeriod);
  const volumePattern = analyzeVolumePattern(data, 20);
  
  // Hiển thị market summary
  console.log(createMarketSummary(analysis, fibo, volumePattern));
  
  console.log('\n\n╔═══════════════════════════════════════════════════════════╗');
  console.log('║              📈 DETAILED TECHNICAL ANALYSIS               ║');
  console.log('╚═══════════════════════════════════════════════════════════╝\n');
  
  console.log('┌───────────────────────────────────────────────────────────┐');
  console.log('│  1️⃣  TREND ANALYSIS                                       │');
  console.log('└───────────────────────────────────────────────────────────┘');
  
  console.log(`\n🎯 Xu hướng: ${analysis.trend} (${analysis.trendStrength})`);
  console.log(`💰 Giá hiện tại: $${analysis.currentPrice.toLocaleString()}`);
  console.log(`\n📈 Moving Averages:`);
  console.log(`   EMA20:  $${parseFloat(analysis.ema20).toLocaleString()}`);
  console.log(`   EMA50:  $${parseFloat(analysis.ema50).toLocaleString()}`);
  console.log(`   SMA200: $${analysis.sma200 !== 'N/A' ? parseFloat(analysis.sma200).toLocaleString() : 'N/A'}`);
  console.log(`\n📊 Indicators:`);
  console.log(`   RSI(14): ${analysis.rsi}`);
  console.log(`   MA Alignment: ${analysis.analysis.maAlignment}`);
  console.log(`   RSI Status: ${analysis.analysis.rsiStatus}`);
  console.log(`   Volume: ${analysis.analysis.volume}`);
  console.log(`\n💹 Thay đổi giá:`);
  console.log(`   24h: ${analysis.priceChange24h}%`);
  console.log(`   7d:  ${analysis.priceChange7d}%`);
  console.log(`\n🎯 Support & Resistance:`);
  console.log(`   Resistance: $${parseFloat(analysis.resistance).toLocaleString()}`);
  console.log(`   Support:    $${parseFloat(analysis.support).toLocaleString()}`);
  
  // Đề xuất
  console.log(`\n💡 Đề xuất:`);
  if (analysis.trend === 'BULLISH' && analysis.trendStrength === 'STRONG') {
    console.log(`   ✅ Xu hướng tăng mạnh - Cân nhắc mua hoặc giữ`);
  } else if (analysis.trend === 'BEARISH' && analysis.trendStrength === 'STRONG') {
    console.log(`   ⚠️ Xu hướng giảm mạnh - Cân nhắc bán hoặc chờ`);
  } else {
    console.log(`   ➖ Xu hướng không rõ ràng - Nên quan sát thêm`);
  }
  
  console.log('\n━'.repeat(63));
  
  // Phân tích Fibonacci
  console.log('\n┌───────────────────────────────────────────────────────────┐');
  console.log('│  2️⃣  FIBONACCI RETRACEMENT ANALYSIS                       │');
  console.log('└───────────────────────────────────────────────────────────┘');
  
  console.log(`\n📊 Phân tích Fibonacci (${fiboLabel}):`);
  console.log('─'.repeat(50));
  console.log(`   Swing High: $${fibo.swingHigh.toLocaleString()} (${new Date(fibo.highTime).toLocaleString('vi-VN', {dateStyle: 'short', timeStyle: 'short'})})`);
  console.log(`   Swing Low:  $${fibo.swingLow.toLocaleString()} (${new Date(fibo.lowTime).toLocaleString('vi-VN', {dateStyle: 'short', timeStyle: 'short'})})`);
  console.log(`   Xu hướng:   ${fibo.isUptrend ? '📈 Uptrend' : '📉 Downtrend'}`);
  console.log(`\n   💰 GIÁ HIỆN TẠI: $${fibo.currentPrice.toLocaleString()}`);
  console.log(`\n   📊 Các mức Fibonacci:`);
  console.log(`   • 0%    (High): $${fibo.levels['0%'].toLocaleString()}`);
  console.log(`   • 23.6%:       $${fibo.levels['23.6%'].toLocaleString()}`);
  console.log(`   • 38.2%:       $${fibo.levels['38.2%'].toLocaleString()}`);
  console.log(`   • 50%:         $${fibo.levels['50%'].toLocaleString()}`);
  console.log(`   • 61.8%:       $${fibo.levels['61.8%'].toLocaleString()} (Golden Ratio) ⭐`);
  console.log(`   • 78.6%:       $${fibo.levels['78.6%'].toLocaleString()}`);
  console.log(`   • 100%  (Low):  $${fibo.levels['100%'].toLocaleString()}`);
  
  console.log(`\n   🎯 Fibonacci Extensions (Targets):`);
  console.log(`   • 127.2%:      $${fibo.extensions['127.2%'].toLocaleString()}`);
  console.log(`   • 161.8%:      $${fibo.extensions['161.8%'].toLocaleString()}`);
  console.log(`   • 200%:        $${fibo.extensions['200%'].toLocaleString()}`);
  
  console.log(`\n   📌 Mức Fibo gần nhất: ${fibo.nearestLevel.level} ($${fibo.nearestLevel.price.toLocaleString()}) - Cách ${fibo.nearestLevel.distance.toFixed(2)} USD`);
  
  if (fibo.nextSupport) {
    console.log(`\n   🛡️ Hỗ trợ tiếp theo: ${fibo.nextSupport.level} - $${fibo.nextSupport.price.toLocaleString()} (${((fibo.nextSupport.distance / fibo.currentPrice) * 100).toFixed(2)}%)`);
  }
  
  if (fibo.nextResistance) {
    console.log(`   ⚔️ Kháng cự tiếp theo: ${fibo.nextResistance.level} - $${fibo.nextResistance.price.toLocaleString()} (${((fibo.nextResistance.distance / fibo.currentPrice) * 100).toFixed(2)}%)`);
  }
  
  console.log(`\n   💡 Phân tích:`);
  if (fibo.isUptrend) {
    console.log(`   📈 Thị trường trong uptrend, giá đang thoái lui từ đáy`);
    console.log(`   💡 Các mức 38.2%, 50%, 61.8% là vùng mua tốt nếu có phản ứng`);
  } else {
    console.log(`   📉 Thị trường trong downtrend, giá đang thoái lui từ đỉnh`);
    console.log(`   💡 Các mức 38.2%, 50%, 61.8% là vùng kháng cự để bán`);
  }
  
  console.log('\n' + '='.repeat(50) + '\n');
  
  // BOT TRADING - Phát hiện tín hiệu vào lệnh (3 STRATEGIES)
  console.log('🤖 TRADING BOT - 3 CHIẾN LƯỢC');
  console.log('='.repeat(50));
  
  // Strategy 1: PULLBACK (Trade theo xu hướng)
  const pullbackSignal = detectTradingSignals(data, analysis, fibo);
  
  // Strategy 2: BREAKOUT (Phá vỡ level quan trọng)
  const breakoutSignals = detectBreakoutSignals(data, analysis, fibo, pullbackSignal.srLevels);
  
  // Strategy 3: REVERSAL (Đảo chiều xu hướng)
  const reversalSignals = detectReversalSignals(data, analysis, fibo, pullbackSignal.srLevels);
  
  // Đổi tên biến để tương thích code cũ
  const tradingSignal = pullbackSignal;
  
  if (tradingSignal.signal) {
    console.log(`\n🎯 TÍN HIỆU: ${tradingSignal.signal === 'LONG' ? '📈 MUA (LONG)' : '📉 BÁN (SHORT)'}`);
    console.log(`💪 Độ tin cậy: ${tradingSignal.confidence.toFixed(0)}%`);
    
    // Hiển thị key entry zones
    console.log(`\n🎯 KEY ENTRY ZONES (Top ${tradingSignal.entryZones.length}):`);
    tradingSignal.entryZones.slice(0, 3).forEach((zone, i) => {
      const arrow = zone.type === 'support' ? '🟢' : '🔴';
      const trendIcon = zone.trendAlignment === 'strong' ? '✅ Theo trend' : 
                        zone.trendAlignment === 'counter' ? '⚠️ Ngược trend' : '';
      console.log(`   ${arrow} #${i + 1}: $${zone.price.toFixed(2)} (${zone.distancePercent.toFixed(2)}% away) ${trendIcon}`);
      console.log(`       Score: ${zone.score.toFixed(1)} | ${zone.factors.join(' + ')}`);
    });
    
    // Hiển thị volume pattern
    const vol = tradingSignal.volumePattern;
    console.log(`\n📊 PHÂN TÍCH VOLUME:`);
    console.log(`   Volume hiện tại: ${vol.currentVolume.toFixed(2)} (${vol.volumeVsAvg > 0 ? '+' : ''}${vol.volumeVsAvg.toFixed(1)}% vs trung bình)`);
    console.log(`   Xu hướng volume: ${vol.isDeclining ? '📉 GIẢM DẦN' : vol.isIncreasing ? '📈 TĂNG DẦN' : '➖ Ổn định'}`);
    console.log(`   Volume gần nhất: ${vol.avgRecent.toFixed(0)}`);
    console.log(`   Volume trung bình: ${vol.avgMiddle.toFixed(0)}`);
    console.log(`   Volume xa: ${vol.avgOldest.toFixed(0)}`);
    console.log(`   Thay đổi: ${vol.volumeChange > 0 ? '+' : ''}${vol.volumeChange.toFixed(1)}%`);
    if (vol.divergence) {
      console.log(`   ⭐ DIVERGENCE: ${vol.divergence} (${vol.priceChange > 0 ? 'Giá tăng' : 'Giá giảm'} ${vol.priceChange.toFixed(1)}%, Volume giảm)`);
    }
    
    console.log(`\n📊 THÔNG TIN GIAO DỊCH:`);
    console.log(`   Entry (Vào lệnh):  $${tradingSignal.entry.toLocaleString()}`);
    if (tradingSignal.stopLoss) {
      console.log(`   Stop Loss:         $${tradingSignal.stopLoss.toFixed(2).toLocaleString()} (${((Math.abs(tradingSignal.entry - tradingSignal.stopLoss) / tradingSignal.entry) * 100).toFixed(2)}%)`);
    }
    console.log(`\n   🎯 Take Profit Levels:`);
    if (tradingSignal.takeProfit1) {
      console.log(`   TP1 (30% vị thế): $${tradingSignal.takeProfit1.toFixed(2).toLocaleString()} (${((Math.abs(tradingSignal.takeProfit1 - tradingSignal.entry) / tradingSignal.entry) * 100).toFixed(2)}%)`);
    }
    if (tradingSignal.takeProfit2) {
      console.log(`   TP2 (40% vị thế): $${tradingSignal.takeProfit2.toFixed(2).toLocaleString()} (${((Math.abs(tradingSignal.takeProfit2 - tradingSignal.entry) / tradingSignal.entry) * 100).toFixed(2)}%)`);
    }
    if (tradingSignal.takeProfit3) {
      console.log(`   TP3 (30% vị thế): $${tradingSignal.takeProfit3.toFixed(2).toLocaleString()} (${((Math.abs(tradingSignal.takeProfit3 - tradingSignal.entry) / tradingSignal.entry) * 100).toFixed(2)}%)`);
    }
    if (tradingSignal.riskReward) {
      console.log(`\n   💰 Risk/Reward Ratio: 1:${tradingSignal.riskReward.toFixed(2)}`);
    }
    if (tradingSignal.currentATR) {
      console.log(`   📏 ATR (14): $${tradingSignal.currentATR.toFixed(2)}`);
    }
    
    console.log(`\n💡 LÝ DO:`);
    tradingSignal.reason.forEach((r, i) => {
      console.log(`   ${i + 1}. ${r}`);
    });
    
    console.log(`\n⚠️ QUẢN LÝ VỐN:`);
    console.log(`   • Chỉ dùng 1-2% vốn cho 1 lệnh`);
    console.log(`   • Đóng 30% tại TP1, 40% tại TP2, 30% tại TP3`);
    console.log(`   • Di chuyển SL lên Entry khi chạm TP1`);
    console.log(`   • Trailing stop sau khi qua TP2`);
    
  } else {
    console.log('\n⏳ KHÔNG CÓ TÍN HIỆU RÕ RÀNG');
    console.log('💡 Điều kiện chưa đủ để vào lệnh. Xem chi tiết trong các Strategy bên dưới...');
  }
  
  console.log('\n' + '='.repeat(50));
  
  // ========================================
  // STRATEGY 1: PULLBACK
  // ========================================
  console.log('\n📊 STRATEGY 1: PULLBACK (Trade theo xu hướng)');
  console.log('='.repeat(50));
  console.log('📝 Đặc điểm: Entry tại pullback về Fibo/S/R trong trend');
  console.log('   Risk: Thấp-Trung bình | Win Rate: 60-70% | R:R: 1:2+');
  console.log('   Phù hợp: Trending market, xu hướng rõ ràng\n');
  
  if (tradingSignal.signal) {
    console.log(`🎯 TÍN HIỆU: ${tradingSignal.signal === 'LONG' ? '📈 LONG' : '📉 SHORT'}`);
    console.log(`💪 Độ tin cậy: ${tradingSignal.confidence.toFixed(0)}%\n`);
    
    console.log(`📊 SETUP GIAO DỊCH:`);
    console.log(`   Entry:        $${tradingSignal.entry ? tradingSignal.entry.toLocaleString() : 'N/A'}`);
    if (tradingSignal.stopLoss) {
      console.log(`   Stop Loss:    $${tradingSignal.stopLoss.toFixed(2)} (${((Math.abs(tradingSignal.entry - tradingSignal.stopLoss) / tradingSignal.entry) * 100).toFixed(2)}%)`);
    }
    if (tradingSignal.takeProfit1) {
      console.log(`   TP1 (30%):    $${tradingSignal.takeProfit1.toFixed(2)} (+${((Math.abs(tradingSignal.takeProfit1 - tradingSignal.entry) / tradingSignal.entry) * 100).toFixed(2)}%)`);
    }
    if (tradingSignal.takeProfit2) {
      console.log(`   TP2 (40%):    $${tradingSignal.takeProfit2.toFixed(2)} (+${((Math.abs(tradingSignal.takeProfit2 - tradingSignal.entry) / tradingSignal.entry) * 100).toFixed(2)}%)`);
    }
    if (tradingSignal.takeProfit3) {
      console.log(`   TP3 (30%):    $${tradingSignal.takeProfit3.toFixed(2)} (+${((Math.abs(tradingSignal.takeProfit3 - tradingSignal.entry) / tradingSignal.entry) * 100).toFixed(2)}%)`);
    }
    if (tradingSignal.riskReward) {
      console.log(`   R:R:          1:${tradingSignal.riskReward.toFixed(2)}\n`);
    }
    
    console.log(`💡 LÝ DO:`);
    tradingSignal.reason.forEach((r, i) => {
      console.log(`   ${i + 1}. ${r}`);
    });
  } else {
    console.log('⏳ KHÔNG CÓ TÍN HIỆU MẠNH');
    console.log('💡 Điều kiện chưa đủ để vào lệnh theo pullback strategy\n');
    
    // Hiển thị potential entry zones
    if (tradingSignal.entryZones && tradingSignal.entryZones.length > 0) {
      const strongZones = tradingSignal.entryZones.filter(z => z.trendAlignment === 'strong');
      const counterZones = tradingSignal.entryZones.filter(z => z.trendAlignment === 'counter');
      
      console.log(`🎯 CÁC ĐIỂM VÀO LỆNH TIỀM NĂNG:\n`);
      console.log(`   ✅ THEO XU HƯỚNG (${analysis.trend}):`);
      
      if (strongZones.length > 0) {
        strongZones.slice(0, 3).forEach((zone, i) => {
          const arrow = zone.type === 'support' ? '🟢 BUY' : '🔴 SELL';
          const direction = zone.type === 'support' ? 'dưới' : 'trên';
          console.log(`\n   ${arrow} Zone #${i + 1}: $${zone.price.toFixed(2)} (${direction} ${zone.distancePercent.toFixed(2)}%)`);
          console.log(`       Độ mạnh: ${zone.score.toFixed(1)}/5 ⭐`);
          console.log(`       Lý do: ${zone.factors.join(' + ')}`);
          
          if (zone.stopLoss) {
            console.log(`\n       📊 SETUP:`);
            console.log(`       Entry:  $${zone.price.toFixed(2)}`);
            console.log(`       SL:     $${zone.stopLoss.toFixed(2)} (-${(Math.abs(zone.price - zone.stopLoss) / zone.price * 100).toFixed(2)}%)`);
            console.log(`               → ${zone.slReason.join(', ')}`);
            console.log(`       TP1:    $${zone.takeProfit1.toFixed(2)} (+${(Math.abs(zone.takeProfit1 - zone.price) / zone.price * 100).toFixed(2)}%)`);
            console.log(`               → ${zone.tp1Reason.join(', ')}`);
            console.log(`       TP2:    $${zone.takeProfit2.toFixed(2)} (+${(Math.abs(zone.takeProfit2 - zone.price) / zone.price * 100).toFixed(2)}%)`);
            console.log(`               → ${zone.tp2Reason.join(', ')}`);
            console.log(`       TP3:    $${zone.takeProfit3.toFixed(2)} (+${(Math.abs(zone.takeProfit3 - zone.price) / zone.price * 100).toFixed(2)}%)`);
            console.log(`               → ${zone.tp3Reason.join(', ')}`);
            console.log(`       R:R:    1:${zone.riskReward.toFixed(2)}`);
          }
        });
      } else {
        console.log(`       Không có zone mạnh theo xu hướng hiện tại`);
      }
      
      if (counterZones.length > 0) {
        console.log(`\n   ⚠️ NGƯỢC XU HƯỚNG (RỦI RO CAO):`);
        counterZones.slice(0, 2).forEach((zone, i) => {
          const arrow = zone.type === 'support' ? '🟢 BUY' : '🔴 SELL';
          const direction = zone.type === 'support' ? 'dưới' : 'trên';
          console.log(`\n   ${arrow} Zone #${i + 1}: $${zone.price.toFixed(2)} (${direction} ${zone.distancePercent.toFixed(2)}%)`);
          console.log(`       Độ mạnh: ${zone.score.toFixed(1)}/5 ⭐ - Counter-trend trade`);
          console.log(`       Setup: Entry $${zone.price.toFixed(2)} | SL $${zone.stopLoss.toFixed(2)}`);
        });
      }
    }
  }
  
  console.log('\n' + '='.repeat(50));
  
  // ========================================
  // STRATEGY 2: BREAKOUT
  // ========================================
  console.log('\n💥 STRATEGY 2: BREAKOUT (Phá vỡ S/R)');
  
  if (breakoutSignals.length > 0) {
    const topBreakout = breakoutSignals[0];
    console.log(`🎯 TÍN HIỆU: ${topBreakout.type === 'BREAKOUT_LONG' ? '📈 LONG' : '📉 SHORT'} BREAKOUT`);
    console.log(`${topBreakout.status}`);
    console.log(`💪 Độ tin cậy: ${topBreakout.confidence.toFixed(0)}% | Score: ${topBreakout.score.toFixed(1)}/10\n`);
    
    console.log(`📊 SETUP:`);
    console.log(`   Level phá vỡ: $${topBreakout.level ? topBreakout.level.toLocaleString() : 'N/A'} (${topBreakout.levelType || 'N/A'})`);
    console.log(`   Entry:        $${topBreakout.entry ? topBreakout.entry.toLocaleString() : 'N/A'}`);
    if (topBreakout.stopLoss) {
      console.log(`   Stop Loss:    $${topBreakout.stopLoss.toFixed(2)} (${((Math.abs(topBreakout.entry - topBreakout.stopLoss) / topBreakout.entry) * 100).toFixed(2)}%)`);
    }
    if (topBreakout.takeProfit1) {
      console.log(`   TP1 (30%):    $${topBreakout.takeProfit1.toFixed(2)} (+${((Math.abs(topBreakout.takeProfit1 - topBreakout.entry) / topBreakout.entry) * 100).toFixed(2)}%)`);
    }
    if (topBreakout.takeProfit2) {
      console.log(`   TP2 (40%):    $${topBreakout.takeProfit2.toFixed(2)} (+${((Math.abs(topBreakout.takeProfit2 - topBreakout.entry) / topBreakout.entry) * 100).toFixed(2)}%)`);
    }
    if (topBreakout.takeProfit3) {
      console.log(`   TP3 (30%):    $${topBreakout.takeProfit3.toFixed(2)} (+${((Math.abs(topBreakout.takeProfit3 - topBreakout.entry) / topBreakout.entry) * 100).toFixed(2)}%)`);
    }
    if (topBreakout.riskReward) {
      console.log(`   R:R:          1:${topBreakout.riskReward.toFixed(2)}\n`);
    }
    
    console.log(`💡 LÝ DO:`);
    topBreakout.reason.forEach((r, i) => {
      console.log(`   ${i + 1}. ${r}`);
    });
    
    if (topBreakout.warning) {
      console.log(`\n⚠️  CẢNH BÁO: ${topBreakout.warning}`);
    }
    
    console.log(`\n📋 CHECKLIST:`);
    console.log(`   ✓ Volume breakout > 150% trung bình`);
    console.log(`   ✓ Giá close vững chắc qua level (> 0.5%)`);
    console.log(`   ✓ Không vào ngay - Chờ retest thành công`);
    console.log(`   ✓ False breakout: Nếu retest fail → cắt lỗ`);
    
    // Hiển thị thêm breakout khác nếu có
    if (breakoutSignals.length > 1) {
      console.log(`\n🔍 BREAKOUT KHÁC:`);
      breakoutSignals.slice(1, 3).forEach((signal, i) => {
        const entryStr = signal.entry ? signal.entry.toFixed(2) : 'N/A';
        const confidenceStr = signal.confidence ? signal.confidence.toFixed(0) : 'N/A';
        console.log(`   ${i + 2}. ${signal.type === 'BREAKOUT_LONG' ? '📈' : '📉'} $${entryStr} - ${signal.status || 'N/A'} (${confidenceStr}%)`);
      });
    }
    
  } else {
    console.log('⏳ KHÔNG CÓ TÍN HIỆU BREAKOUT');
    console.log('💡 Chờ giá đến test các level S/R mạnh với volume cao');
    console.log(`\n🔍 CÁC LEVEL QUAN TRỌNG ĐỂ THEO DÕI:`);
    
    // Hiển thị top 3 resistance và support để theo dõi breakout
    if (tradingSignal.srLevels) {
      // Trong downtrend: ưu tiên SHORT khi phá support xuống
      if (analysis.trend === 'BEARISH') {
        // Filter support THẬT SỰ nằm dưới giá hiện tại
        const validSupports = tradingSignal.srLevels.supports.filter(s => s.price < analysis.currentPrice);
        const validResistances = tradingSignal.srLevels.resistances.filter(r => r.price > analysis.currentPrice);
        
        if (validSupports.length > 0) {
          console.log(`\n   📉 SUPPORT (để SHORT nếu phá xuống - Theo xu hướng):`);
          validSupports.slice(0, 3).forEach((s, i) => {
            const distance = ((analysis.currentPrice - s.price) / analysis.currentPrice * 100).toFixed(2);
            console.log(`      ${i + 1}. $${s.price.toFixed(2)} (${s.touches} touches) - ${distance}% phía dưới`);
          });
        } else {
          console.log(`\n   📉 SUPPORT: Không có support rõ ràng dưới giá hiện tại`);
        }
        
        if (validResistances.length > 0) {
          console.log(`\n   📈 RESISTANCE (để LONG nếu phá lên - Ngược xu hướng):`);
          validResistances.slice(0, 3).forEach((r, i) => {
            const distance = ((r.price - analysis.currentPrice) / analysis.currentPrice * 100).toFixed(2);
            console.log(`      ${i + 1}. $${r.price.toFixed(2)} (${r.touches} touches) - ${distance}% phía trên`);
          });
        } else {
          console.log(`\n   📈 RESISTANCE: Không có resistance rõ ràng trên giá hiện tại`);
        }
      } 
      // Trong uptrend: ưu tiên LONG khi phá resistance lên
      else if (analysis.trend === 'BULLISH') {
        const validResistances = tradingSignal.srLevels.resistances.filter(r => r.price > analysis.currentPrice);
        const validSupports = tradingSignal.srLevels.supports.filter(s => s.price < analysis.currentPrice);
        
        if (validResistances.length > 0) {
          console.log(`\n   📈 RESISTANCE (để LONG nếu phá lên - Theo xu hướng):`);
          validResistances.slice(0, 3).forEach((r, i) => {
            const distance = ((r.price - analysis.currentPrice) / analysis.currentPrice * 100).toFixed(2);
            console.log(`      ${i + 1}. $${r.price.toFixed(2)} (${r.touches} touches) - ${distance}% phía trên`);
          });
        } else {
          console.log(`\n   📈 RESISTANCE: Không có resistance rõ ràng trên giá hiện tại`);
        }
        
        if (validSupports.length > 0) {
          console.log(`\n   📉 SUPPORT (để SHORT nếu phá xuống - Ngược xu hướng):`);
          validSupports.slice(0, 3).forEach((s, i) => {
            const distance = ((analysis.currentPrice - s.price) / analysis.currentPrice * 100).toFixed(2);
            console.log(`      ${i + 1}. $${s.price.toFixed(2)} (${s.touches} touches) - ${distance}% phía dưới`);
          });
        } else {
          console.log(`\n   📉 SUPPORT: Không có support rõ ràng dưới giá hiện tại`);
        }
      }
      // Sideways: hiển thị cả hai không ưu tiên
      else {
        const validResistances = tradingSignal.srLevels.resistances.filter(r => r.price > analysis.currentPrice);
        const validSupports = tradingSignal.srLevels.supports.filter(s => s.price < analysis.currentPrice);
        
        if (validResistances.length > 0) {
          console.log(`\n   📈 RESISTANCE (để LONG nếu phá lên):`);
          validResistances.slice(0, 3).forEach((r, i) => {
            const distance = ((r.price - analysis.currentPrice) / analysis.currentPrice * 100).toFixed(2);
            console.log(`      ${i + 1}. $${r.price.toFixed(2)} (${r.touches} touches) - ${distance}% phía trên`);
          });
        }
        
        if (validSupports.length > 0) {
          console.log(`\n   📉 SUPPORT (để SHORT nếu phá xuống):`);
          validSupports.slice(0, 3).forEach((s, i) => {
            const distance = ((analysis.currentPrice - s.price) / analysis.currentPrice * 100).toFixed(2);
            console.log(`      ${i + 1}. $${s.price.toFixed(2)} (${s.touches} touches) - ${distance}% phía dưới`);
          });
        }
      }
    }
  }
  
  console.log('\n' + '='.repeat(50));
  
  // ========================================
  // STRATEGY 3: REVERSAL
  // ========================================
  console.log('\n🔄 STRATEGY 3: REVERSAL (Đảo chiều)');
  console.log('='.repeat(50));
  console.log('📝 Đặc điểm: Bắt đáy/đỉnh khi có tín hiệu đảo chiều');
  console.log('   Risk: RẤT CAO | Win Rate: 40-50% | R:R: 1:3+');
  console.log('   Phù hợp: RSI extreme + Divergence + Price exhaustion\n');
  
  if (reversalSignals.length > 0) {
    const topReversal = reversalSignals[0];
    console.log(`🎯 TÍN HIỆU: ${topReversal.type === 'REVERSAL_LONG' ? '📈 LONG' : '📉 SHORT'} REVERSAL`);
    console.log(`💪 Độ tin cậy: ${topReversal.confidence.toFixed(0)}% | Score: ${topReversal.score.toFixed(1)}/12\n`);
    
    console.log(`📊 SETUP:`);
    console.log(`   Entry:        $${topReversal.entry ? topReversal.entry.toLocaleString() : 'N/A'}`);
    if (topReversal.stopLoss) {
      console.log(`   Stop Loss:    $${topReversal.stopLoss.toFixed(2)} (${((Math.abs(topReversal.entry - topReversal.stopLoss) / topReversal.entry) * 100).toFixed(2)}%) - CHẶT!`);
    }
    if (topReversal.takeProfit1) {
      console.log(`   TP1 (30%):    $${topReversal.takeProfit1.toFixed(2)} (+${((Math.abs(topReversal.takeProfit1 - topReversal.entry) / topReversal.entry) * 100).toFixed(2)}%)`);
    }
    if (topReversal.takeProfit2) {
      console.log(`   TP2 (40%):    $${topReversal.takeProfit2.toFixed(2)} (+${((Math.abs(topReversal.takeProfit2 - topReversal.entry) / topReversal.entry) * 100).toFixed(2)}%)`);
    }
    if (topReversal.takeProfit3) {
      console.log(`   TP3 (30%):    $${topReversal.takeProfit3.toFixed(2)} (+${((Math.abs(topReversal.takeProfit3 - topReversal.entry) / topReversal.entry) * 100).toFixed(2)}%)`);
    }
    if (topReversal.riskReward) {
      console.log(`   R:R:          1:${topReversal.riskReward.toFixed(2)}\n`);
    }
    
    console.log(`💡 LÝ DO:`);
    topReversal.reason.forEach((r, i) => {
      console.log(`   ${i + 1}. ${r}`);
    });
    
    console.log(`\n${topReversal.warning}`);
    console.log(`📝 CONFIRMATION: ${topReversal.confirmationNeeded}`);
    
    console.log(`\n⚠️  RỦI RO CAO - CHỈ DÀNH CHO TRADER KINH NGHIỆM:`);
    console.log(`   • Trade ngược xu hướng - Xác suất thấp hơn`);
    console.log(`   • Phải có confirmation candle rõ ràng`);
    console.log(`   • SL chặt - Không được hy vọng nếu sai`);
    console.log(`   • Size vị thế NHỎ (0.5-1% vốn)`);
    console.log(`   • Ưu tiên scalp - Chốt lời nhanh tại TP1`);
    
  } else {
    console.log('⏳ KHÔNG CÓ TÍN HIỆU REVERSAL');
    console.log('💡 Reversal cần nhiều điều kiện:');
    console.log('   • RSI extreme (< 30 hoặc > 70)');
    console.log('   • Divergence rõ ràng');
    console.log('   • Volume exhaustion');
    console.log('   • Price tại Fibonacci extreme (0% hoặc 100%)');
    console.log('   • Strong S/R level');
    console.log('\n   ⚠️ KHÔNG NÊN TỰ Ý BẮT ĐÁY/ĐỈNH KHI CHƯA ĐỦ ĐIỀU KIỆN!');
  }
  
  console.log('\n' + '='.repeat(50) + '\n');
  
  // Gửi tin nhắn lên Telegram
  try {
    const signals = {
      pullback: tradingSignal,
      breakout: breakoutSignals,
      reversal: reversalSignals
    };

    // Xác định strategy tốt nhất
    let bestSignal = null;
    let strategyType = null;

    // Ưu tiên: Pullback (an toàn) > Breakout > Reversal (rủi ro)
    if (tradingSignal.signal) {
      bestSignal = tradingSignal;
      strategyType = 'PULLBACK';
    } else if (breakoutSignals.length > 0 && breakoutSignals[0].confidence >= 60) {
      bestSignal = breakoutSignals[0];
      strategyType = 'BREAKOUT';
    } else if (reversalSignals.length > 0 && reversalSignals[0].confidence >= 70) {
      bestSignal = reversalSignals[0];
      strategyType = 'REVERSAL';
    }

    // Nếu có tín hiệu trading, gửi chi tiết
    if (bestSignal) {
      const message = telegram.formatTradingSignal(bestSignal, analysis, strategyType, signals);
      await telegram.sendMessage(message);
      console.log(`📱 Đã gửi tín hiệu ${strategyType} lên Telegram`);
    } else {
      // Nếu không có tín hiệu, gửi market summary
      const message = telegram.formatMarketSummary(analysis, fibo, volumePattern, signals);
      await telegram.sendMessage(message);
      console.log('📱 Đã gửi market summary lên Telegram');
    }
  } catch (error) {
    console.error('❌ Lỗi khi gửi tin nhắn Telegram:', error.message);
  }

  console.log('\n' + '='.repeat(63));
  console.log(`⏰ Waiting for next candle close...`);
  console.log('='.repeat(63) + '\n');
}

// Khởi tạo bot và chạy
const timeframe = process.env.TIMEFRAME || '1h';

console.log('\n🚀 Starting BTC Trading Bot (REALTIME)');
console.log(`⏱️  Timeframe: ${timeframe.toUpperCase()}`);
console.log('');

const botEnabled = telegram.initBot();
if (botEnabled) {
  console.log('✅ Telegram notifications: ENABLED\n');
} else {
  console.log('⚠️  Telegram notifications: DISABLED');
  console.log('💡 To enable: Copy .env.example to .env and fill in your bot credentials\n');
}

console.log('🔌 Khởi động WebSocket...\n');

const ws = new BinanceFuturesWebSocket('btcusdt', timeframe);

ws.on('connected', () => {
  console.log(`✅ Đã kết nối WebSocket - Đang theo dõi nến ${timeframe.toUpperCase()}`);
  console.log('💡 Bot sẽ tự động phân tích khi nến đóng cửa\n');
});

ws.on('candleClosed', async (candleInfo) => {
  console.log('\n' + '='.repeat(63));
  console.log('🔥 NẾN MỚI ĐÓNG CỬA - BẮT ĐẦU PHÂN TÍCH');
  console.log('='.repeat(63));
  
  try {
    await runAnalysis();
    console.log('✅ Phân tích hoàn tất - Chờ nến tiếp theo...\n');
  } catch (error) {
    console.error('❌ Lỗi phân tích:', error.message);
  }
});

ws.on('error', (error) => {
  console.error('❌ WebSocket error:', error.message);
});

ws.on('disconnected', () => {
  console.log('⚠️  WebSocket đã ngắt kết nối');
});

// Kết nối
ws.connect();

// Chạy phân tích ngay lần đầu
console.log('🔍 Chạy phân tích ban đầu...\n');
runAnalysis()
  .then(() => {
    console.log('✅ Phân tích ban đầu hoàn tất\n');
  })
  .catch(error => {
    console.error('❌ Lỗi phân tích ban đầu:', error);
  });

// Cleanup khi thoát
process.on('SIGINT', () => {
  console.log('\n\n⏹️  Đang dừng bot...');
  ws.disconnect();
  process.exit(0);
});

console.log('🤖 Bot đang chạy REALTIME... Press Ctrl+C to stop\n');

module.exports = {
  getBTCFuturesData,
  getBTCFuturesDataByDateRange,
  analyzeTrend,
  calculateEMA,
  calculateSMA,
  calculateRSI,
  calculateFibonacci,
  createChart,
  calculateATR,
  analyzeVolumePattern,
  findSupportResistanceLevels,
  identifyKeyEntryZones,
  detectTradingSignals,
  calculateTPSLForZone,
  detectBreakoutSignals,
  detectReversalSignals
};
