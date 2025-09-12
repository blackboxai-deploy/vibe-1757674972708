import { NextRequest, NextResponse } from "next/server";
import { mlPredictor, MLFeatures } from "@/lib/mlPredictor";

// POST /api/ml/predict - Face predicție ML pentru trading
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    // Validare input
    if (!body.features || !Array.isArray(body.features)) {
      return NextResponse.json(
        { error: "Features array este necesar" },
        { status: 400 }
      );
    }

    if (body.features.length < 25) {
      return NextResponse.json(
        { error: "Sunt necesare minimum 25 de features" },
        { status: 400 }
      );
    }

    // Convertire array în MLFeatures
    const features: MLFeatures = {
      ma_fast: body.features[0] || 0,
      ma_slow: body.features[1] || 0,
      ma_crossover: body.features[2] || 0,
      rsi: body.features[3] || 50,
      rsi_overbought: body.features[4] || 0,
      rsi_oversold: body.features[5] || 0,
      rsi_divergence: body.features[6] || 0,
      macd_main: body.features[7] || 0,
      macd_signal: body.features[8] || 0,
      macd_histogram: body.features[9] || 0,
      macd_bullish: body.features[10] || 0,
      price_change: body.features[11] || 0,
      volatility: body.features[12] || 0,
      volume_ratio: body.features[13] || 1,
      hour_of_day: body.features[14] || 0,
      day_of_week: body.features[15] || 0,
      higher_highs: body.features[16] || 0,
      lower_lows: body.features[17] || 0,
      support_resistance: body.features[18] || 0,
      momentum_1: body.features[19] || 0,
      momentum_3: body.features[20] || 0,
      momentum_5: body.features[21] || 0,
      bb_position: body.features[22] || 0.5,
      bb_squeeze: body.features[23] || 0,
      doji: body.features[24] || 0,
      hammer: body.features[25] || 0,
      engulfing: body.features[26] || 0
    };

    // Face predicția
    const prediction = mlPredictor.predict(features);

    // Returnează rezultatul
    return NextResponse.json({
      success: true,
      prediction: {
        direction: prediction.direction,
        confidence: prediction.confidence,
        probability_up: prediction.probability_up,
        probability_down: prediction.probability_down,
        expected_return: prediction.expected_return,
        risk_score: prediction.risk_score,
        hold_time: prediction.hold_time,
        features_importance: prediction.features_importance
      },
      timestamp: new Date().toISOString(),
      model_info: {
        version: "1.0",
        features_count: Object.keys(features).length,
        confidence_threshold: 0.6
      }
    });

  } catch (error) {
    console.error("Eroare la predicția ML:", error);
    
    return NextResponse.json(
      { 
        success: false,
        error: "Eroare internă la procesarea predicției ML",
        timestamp: new Date().toISOString()
      },
      { status: 500 }
    );
  }
}

// GET /api/ml/predict - Informații despre modelul ML
export async function GET() {
  try {
    return NextResponse.json({
      success: true,
      model_info: {
        version: "1.0",
        type: "Trend Following + Technical Analysis",
        features_count: 25,
        supported_directions: ["BUY", "SELL", "NEUTRAL"],
        confidence_range: [0, 1],
        last_updated: new Date().toISOString()
      },
      features_description: {
        "ma_fast": "Moving Average rapidă",
        "ma_slow": "Moving Average lentă", 
        "ma_crossover": "Crossover MA (1=golden, -1=death, 0=none)",
        "rsi": "RSI (0-100)",
        "rsi_overbought": "RSI > 70 (0 sau 1)",
        "rsi_oversold": "RSI < 30 (0 sau 1)",
        "rsi_divergence": "Divergență RSI (-1, 0, 1)",
        "macd_main": "MACD Main Line",
        "macd_signal": "MACD Signal Line",
        "macd_histogram": "MACD Histogram",
        "macd_bullish": "MACD > Signal (0 sau 1)",
        "price_change": "Schimbarea prețului (%)",
        "volatility": "Volatilitatea (ATR normalizat)",
        "volume_ratio": "Ratio volum vs medie",
        "hour_of_day": "Ora zilei normalizată (0-1)",
        "day_of_week": "Ziua săptămânii normalizată (0-1)",
        "higher_highs": "Higher highs detectate (0 sau 1)",
        "lower_lows": "Lower lows detectate (0 sau 1)",
        "support_resistance": "Distanța față de S/R",
        "momentum_1": "Momentum 1 perioadă (%)",
        "momentum_3": "Momentum 3 perioade (%)",
        "momentum_5": "Momentum 5 perioade (%)",
        "bb_position": "Poziția în Bollinger Bands (0-1)",
        "bb_squeeze": "BB squeeze detectat (0 sau 1)",
        "doji": "Pattern Doji (0 sau 1)",
        "hammer": "Pattern Hammer (0 sau 1)",
        "engulfing": "Pattern Engulfing (-1, 0, 1)"
      },
      usage: {
        endpoint: "/api/ml/predict",
        method: "POST",
        body: {
          features: "Array de 25+ numere reprezentând features-urile"
        },
        example: {
          features: [1.0850, 1.0840, 1, 65.5, 0, 0, 0, 0.0008, 0.0005, 0.0003, 1, 0.12, 0.0025, 1.2, 0.5, 0.3, 1, 0, 0.05, 0.15, 0.25, 0.10, 0.6, 0, 0, 0, 0]
        }
      }
    });

  } catch (error) {
    console.error("Eroare la obținerea info ML:", error);
    
    return NextResponse.json(
      { 
        success: false,
        error: "Eroare la obținerea informațiilor despre model" 
      },
      { status: 500 }
    );
  }
}