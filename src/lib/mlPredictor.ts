// Machine Learning Predictor pentru Trading
// Implementează model de predicție pentru direcția prețului

import { PriceData, TechnicalIndicators } from "@/types/trading";

export interface MLFeatures {
  // Moving Averages
  ma_fast: number;
  ma_slow: number;
  ma_crossover: number; // 1 pentru golden cross, -1 pentru death cross, 0 pentru neutral
  
  // RSI Features
  rsi: number;
  rsi_overbought: number; // 1 dacă RSI > 70
  rsi_oversold: number; // 1 dacă RSI < 30
  rsi_divergence: number; // Divergența RSI cu prețul
  
  // MACD Features
  macd_main: number;
  macd_signal: number;
  macd_histogram: number;
  macd_bullish: number; // 1 dacă MACD > signal
  
  // Price Action Features
  price_change: number; // Schimbarea prețului %
  volatility: number; // ATR normalizat
  volume_ratio: number; // Volumul vs. media
  
  // Time Features
  hour_of_day: number; // Ora normalizată (0-1)
  day_of_week: number; // Ziua săptămânii normalizată (0-1)
  
  // Market Structure
  higher_highs: number; // 1 dacă face higher highs
  lower_lows: number; // 1 dacă face lower lows
  support_resistance: number; // Distanța față de S/R
  
  // Momentum Features
  momentum_1: number; // Momentum 1 perioadă
  momentum_3: number; // Momentum 3 perioade
  momentum_5: number; // Momentum 5 perioade
  
  // Bollinger Bands
  bb_position: number; // Poziția în BB (0-1)
  bb_squeeze: number; // 1 dacă BB se contractă
  
  // Candlestick Patterns
  doji: number; // 1 dacă e doji
  hammer: number; // 1 dacă e hammer
  engulfing: number; // 1 dacă e bullish engulfing, -1 dacă bearish
}

export interface MLPrediction {
  direction: 'BUY' | 'SELL' | 'NEUTRAL';
  confidence: number; // 0-1
  probability_up: number;
  probability_down: number;
  expected_return: number; // Return așteptat în %
  risk_score: number; // Scorul de risc 0-1
  hold_time: number; // Timpul de deținere recomandat în minute
  features_importance: Record<string, number>;
}

export class MLTradingPredictor {
  private model: any = null;
  private isTraining: boolean = false;
  
  constructor() {
    this.initializeModel();
  }

  private initializeModel() {
    // Simulează un model antrenat cu coeficienți realisti
    this.model = {
      weights: {
        ma_crossover: 0.25,
        rsi_overbought: -0.15,
        rsi_oversold: 0.18,
        macd_bullish: 0.22,
        price_change: 0.12,
        volatility: -0.08,
        volume_ratio: 0.10,
        momentum_3: 0.15,
        bb_position: 0.05,
        higher_highs: 0.20,
        support_resistance: 0.08
      },
      bias: 0.02,
      threshold: 0.6
    };
    
    console.log('🤖 ML Model inițializat cu succes');
  }

  // Extrage features din datele de piață
  extractFeatures(priceData: PriceData[], indicators: TechnicalIndicators): MLFeatures {
    if (priceData.length < 10) {
      throw new Error('Nu sunt suficiente date pentru extragerea features');
    }

    const currentPrice = priceData[0];
    const previousPrice = priceData[1];
    const olderPrices = priceData.slice(0, 10);

    // Moving Average Features
    const ma_fast = currentPrice.maFast || indicators.maFast;
    const ma_slow = currentPrice.maSlow || indicators.maSlow;
    const prev_ma_fast = previousPrice.maFast || ma_fast;
    const prev_ma_slow = previousPrice.maSlow || ma_slow;
    
    const ma_crossover = this.detectMACrossover(ma_fast, ma_slow, prev_ma_fast, prev_ma_slow);

    // RSI Features
    const rsi = indicators.rsi;
    const rsi_overbought = rsi > 70 ? 1 : 0;
    const rsi_oversold = rsi < 30 ? 1 : 0;
    const rsi_divergence = this.calculateRSIDivergence(priceData.slice(0, 5));

    // MACD Features
    const macd_main = indicators.macd.main;
    const macd_signal = indicators.macd.signal;
    const macd_histogram = indicators.macd.histogram;
    const macd_bullish = macd_main > macd_signal ? 1 : 0;

    // Price Action
    const price_change = ((currentPrice.close - previousPrice.close) / previousPrice.close) * 100;
    const volatility = indicators.atr / currentPrice.close; // ATR normalizat
    const volume_ratio = this.calculateVolumeRatio(olderPrices);

    // Time Features
    const now = new Date();
    const hour_of_day = now.getHours() / 24;
    const day_of_week = now.getDay() / 7;

    // Market Structure
    const higher_highs = this.detectHigherHighs(olderPrices) ? 1 : 0;
    const lower_lows = this.detectLowerLows(olderPrices) ? 1 : 0;
    const support_resistance = this.calculateSRDistance(currentPrice.close, olderPrices);

    // Momentum
    const momentum_1 = this.calculateMomentum(priceData, 1);
    const momentum_3 = this.calculateMomentum(priceData, 3);
    const momentum_5 = this.calculateMomentum(priceData, 5);

    // Bollinger Bands
    const bb_position = this.calculateBBPosition(currentPrice.close, indicators.bollinger);
    const bb_squeeze = this.detectBBSqueeze(indicators.bollinger) ? 1 : 0;

    // Candlestick Patterns
    const doji = this.isDoji(currentPrice) ? 1 : 0;
    const hammer = this.isHammer(currentPrice) ? 1 : 0;
    const engulfing = this.detectEngulfing(currentPrice, previousPrice);

    return {
      ma_fast,
      ma_slow,
      ma_crossover,
      rsi,
      rsi_overbought,
      rsi_oversold,
      rsi_divergence,
      macd_main,
      macd_signal,
      macd_histogram,
      macd_bullish,
      price_change,
      volatility,
      volume_ratio,
      hour_of_day,
      day_of_week,
      higher_highs,
      lower_lows,
      support_resistance,
      momentum_1,
      momentum_3,
      momentum_5,
      bb_position,
      bb_squeeze,
      doji,
      hammer,
      engulfing
    };
  }

  // Face predicția principală
  predict(features: MLFeatures): MLPrediction {
    const score = this.calculateScore(features);
    const probability_up = this.sigmoid(score);
    const probability_down = 1 - probability_up;
    
    let direction: 'BUY' | 'SELL' | 'NEUTRAL' = 'NEUTRAL';
    let confidence = 0.5;
    
    if (probability_up > 0.65) {
      direction = 'BUY';
      confidence = probability_up;
    } else if (probability_down > 0.65) {
      direction = 'SELL';
      confidence = probability_down;
    }

    const expected_return = this.calculateExpectedReturn(features, direction);
    const risk_score = this.calculateRiskScore(features);
    const hold_time = this.calculateOptimalHoldTime(features, direction);
    const features_importance = this.calculateFeatureImportance(features);

    return {
      direction,
      confidence,
      probability_up,
      probability_down,
      expected_return,
      risk_score,
      hold_time,
      features_importance
    };
  }

  private calculateScore(features: MLFeatures): number {
    let score = this.model.bias;
    
    // Aplică ponderile pentru fiecare feature
    for (const [feature, weight] of Object.entries(this.model.weights)) {
      const featureValue = (features as any)[feature] || 0;
      score += featureValue * (weight as number);
    }
    
    return score;
  }

  private sigmoid(x: number): number {
    return 1 / (1 + Math.exp(-x));
  }

  private detectMACrossover(ma_fast: number, ma_slow: number, prev_ma_fast: number, prev_ma_slow: number): number {
    const currentCross = ma_fast > ma_slow;
    const previousCross = prev_ma_fast > prev_ma_slow;
    
    if (currentCross && !previousCross) return 1; // Golden cross
    if (!currentCross && previousCross) return -1; // Death cross
    return 0;
  }

  private calculateRSIDivergence(priceData: PriceData[]): number {
    if (priceData.length < 3) return 0;
    
    const priceSlope = (priceData[0].close - priceData[2].close) / 2;
    const rsiSlope = ((priceData[0].rsi || 50) - (priceData[2].rsi || 50)) / 2;
    
    // Divergență bearish: preț crește, RSI scade
    if (priceSlope > 0 && rsiSlope < 0) return -1;
    // Divergență bullish: preț scade, RSI crește
    if (priceSlope < 0 && rsiSlope > 0) return 1;
    
    return 0;
  }

  private calculateVolumeRatio(priceData: PriceData[]): number {
    if (priceData.length < 5) return 1;
    
    const currentVolume = priceData[0].volume;
    const avgVolume = priceData.slice(1, 5).reduce((sum, p) => sum + p.volume, 0) / 4;
    
    return avgVolume > 0 ? currentVolume / avgVolume : 1;
  }

  private detectHigherHighs(priceData: PriceData[]): boolean {
    if (priceData.length < 3) return false;
    
    for (let i = 0; i < priceData.length - 2; i++) {
      if (priceData[i].high <= priceData[i + 1].high) return false;
    }
    return true;
  }

  private detectLowerLows(priceData: PriceData[]): boolean {
    if (priceData.length < 3) return false;
    
    for (let i = 0; i < priceData.length - 2; i++) {
      if (priceData[i].low >= priceData[i + 1].low) return false;
    }
    return true;
  }

  private calculateSRDistance(currentPrice: number, priceData: PriceData[]): number {
    const highs = priceData.map(p => p.high);
    const lows = priceData.map(p => p.low);
    
    const resistance = Math.max(...highs);
    const support = Math.min(...lows);
    
    const distanceToResistance = (resistance - currentPrice) / currentPrice;
    const distanceToSupport = (currentPrice - support) / currentPrice;
    
    return Math.min(distanceToResistance, distanceToSupport);
  }

  private calculateMomentum(priceData: PriceData[], periods: number): number {
    if (priceData.length <= periods) return 0;
    
    const currentPrice = priceData[0].close;
    const pastPrice = priceData[periods].close;
    
    return ((currentPrice - pastPrice) / pastPrice) * 100;
  }

  private calculateBBPosition(price: number, bollinger: any): number {
    const { upper, lower } = bollinger;
    
    if (upper <= lower) return 0.5; // Invalid BB
    
    return (price - lower) / (upper - lower);
  }

  private detectBBSqueeze(bollinger: any): boolean {
    const { upper, lower } = bollinger;
    const bbWidth = (upper - lower) / bollinger.middle;
    
    // Consideră squeeze dacă BB width < 2%
    return bbWidth < 0.02;
  }

  private isDoji(candle: PriceData): boolean {
    const bodySize = Math.abs(candle.close - candle.open);
    const totalSize = candle.high - candle.low;
    
    return totalSize > 0 && (bodySize / totalSize) < 0.1;
  }

  private isHammer(candle: PriceData): boolean {
    const bodySize = Math.abs(candle.close - candle.open);
    const lowerShadow = Math.min(candle.open, candle.close) - candle.low;
    const upperShadow = candle.high - Math.max(candle.open, candle.close);
    
    return lowerShadow > bodySize * 2 && upperShadow < bodySize * 0.5;
  }

  private detectEngulfing(current: PriceData, previous: PriceData): number {
    const currentBull = current.close > current.open;
    const previousBull = previous.close > previous.open;
    
    // Bullish engulfing
    if (currentBull && !previousBull && 
        current.open < previous.close && 
        current.close > previous.open) {
      return 1;
    }
    
    // Bearish engulfing
    if (!currentBull && previousBull && 
        current.open > previous.close && 
        current.close < previous.open) {
      return -1;
    }
    
    return 0;
  }

  private calculateExpectedReturn(features: MLFeatures, direction: string): number {
    let baseReturn = Math.abs(features.momentum_3) * 0.1; // Return bazat pe momentum
    
    if (direction === 'NEUTRAL') return 0;
    
    // Ajustări pe baza altor features
    if (Math.abs(features.ma_crossover) > 0) baseReturn *= 1.2;
    if (features.volume_ratio > 1.5) baseReturn *= 1.1;
    if (features.volatility > 0.02) baseReturn *= 0.8; // Reduce pentru volatilitate mare
    
    return direction === 'BUY' ? baseReturn : -baseReturn;
  }

  private calculateRiskScore(features: MLFeatures): number {
    let risk = 0.5; // Risc de bază
    
    // Crește riscul pentru volatilitate mare
    risk += features.volatility * 2;
    
    // Crește riscul pentru condții extreme
    if (features.rsi_overbought || features.rsi_oversold) risk += 0.1;
    
    // Reduce riscul pentru semnale clare
    if (Math.abs(features.ma_crossover) > 0) risk -= 0.1;
    if (features.volume_ratio > 1.2) risk -= 0.05;
    
    return Math.max(0.1, Math.min(0.9, risk));
  }

  private calculateOptimalHoldTime(features: MLFeatures, direction: string): number {
    if (direction === 'NEUTRAL') return 0;
    
    let baseTime = 60; // 1 oră default
    
    // Scurtează pentru volatilitate mare
    baseTime *= (1 - features.volatility * 10);
    
    // Prelungește pentru semnale forte
    if (Math.abs(features.ma_crossover) > 0) baseTime *= 1.5;
    if (features.volume_ratio > 1.5) baseTime *= 1.2;
    
    return Math.max(15, Math.min(240, baseTime)); // Între 15 min și 4 ore
  }

  private calculateFeatureImportance(features: MLFeatures): Record<string, number> {
    const importance: Record<string, number> = {};
    
    for (const [feature, weight] of Object.entries(this.model.weights)) {
      const featureValue = (features as any)[feature] || 0;
      importance[feature] = Math.abs(featureValue * (weight as number));
    }
    
    // Normalizează importanța
    const total = Object.values(importance).reduce((sum, val) => sum + val, 0);
    if (total > 0) {
      for (const feature in importance) {
        importance[feature] = importance[feature] / total;
      }
    }
    
    return importance;
  }

  // Antrenare model cu date noi
  async trainModel(trainingData: Array<{ features: MLFeatures; target: number }>): Promise<void> {
    if (this.isTraining) {
      throw new Error('Modelul este deja în curs de antrenare');
    }
    
    this.isTraining = true;
    console.log('🎯 Începe antrenarea modelului ML...');
    
    try {
      // Simulare antrenare (în realitate ai folosit TensorFlow.js sau similar)
      await this.simulateTraining(trainingData);
      
      console.log('✅ Modelul a fost antrenat cu succes');
      console.log(`📊 Date de antrenare: ${trainingData.length} exemple`);
      
    } catch (error) {
      console.error('❌ Eroare la antrenarea modelului:', error);
      throw error;
    } finally {
      this.isTraining = false;
    }
  }

  private async simulateTraining(data: Array<{ features: MLFeatures; target: number }>): Promise<void> {
    // Simulare proces de antrenare
    for (let epoch = 0; epoch < 10; epoch++) {
      await new Promise(resolve => setTimeout(resolve, 100));
      
      // Actualizare simplă a ponderilor pe baza datelor
      const learningRate = 0.01;
      
      for (const sample of data) {
        const prediction = this.sigmoid(this.calculateScore(sample.features));
        const error = sample.target - prediction;
        
        // Update gradual al ponderilor
        for (const [feature, weight] of Object.entries(this.model.weights)) {
          const featureValue = (sample.features as any)[feature] || 0;
          this.model.weights[feature] = (weight as number) + learningRate * error * featureValue;
        }
      }
      
      if (epoch % 3 === 0) {
        console.log(`🔄 Epoch ${epoch + 1}/10 completat`);
      }
    }
  }

  // Evaluare model
  evaluateModel(testData: Array<{ features: MLFeatures; target: number }>): any {
    let correct = 0;
    let total = 0;
    let truePositives = 0;
    let falsePositives = 0;
    let trueNegatives = 0;
    let falseNegatives = 0;

    for (const sample of testData) {
      const prediction = this.predict(sample.features);
      const predictedClass = prediction.direction === 'BUY' ? 1 : 0;
      const actualClass = sample.target > 0.5 ? 1 : 0;
      
      total++;
      if (predictedClass === actualClass) correct++;
      
      if (predictedClass === 1 && actualClass === 1) truePositives++;
      if (predictedClass === 1 && actualClass === 0) falsePositives++;
      if (predictedClass === 0 && actualClass === 0) trueNegatives++;
      if (predictedClass === 0 && actualClass === 1) falseNegatives++;
    }

    const accuracy = correct / total;
    const precision = truePositives / (truePositives + falsePositives) || 0;
    const recall = truePositives / (truePositives + falseNegatives) || 0;
    const f1Score = 2 * (precision * recall) / (precision + recall) || 0;

    return {
      accuracy: accuracy * 100,
      precision: precision * 100,
      recall: recall * 100,
      f1Score: f1Score * 100,
      totalSamples: total
    };
  }

  // Salvare model
  saveModel(): string {
    return JSON.stringify({
      weights: this.model.weights,
      bias: this.model.bias,
      threshold: this.model.threshold,
      timestamp: new Date().toISOString()
    });
  }

  // Încărcare model
  loadModel(modelData: string): void {
    try {
      const data = JSON.parse(modelData);
      this.model.weights = data.weights;
      this.model.bias = data.bias;
      this.model.threshold = data.threshold;
      
      console.log('✅ Model încărcat cu succes din:', data.timestamp);
    } catch (error) {
      console.error('❌ Eroare la încărcarea modelului:', error);
      throw new Error('Format invalid pentru modelul salvat');
    }
  }
}

// Export instanță globală
export const mlPredictor = new MLTradingPredictor();