# 🧠 Machine Learning Integration - Ghid Complet

Documentația completă pentru integrarea Machine Learning în robotul de trading MT5.

## 📋 Cuprins

- [Prezentare Generală](#prezentare-generală)
- [Arhitectura ML](#arhitectura-ml)
- [Features Engineering](#features-engineering)
- [Modelul de Predicție](#modelul-de-predicție)
- [Integrare cu MT5](#integrare-cu-mt5)
- [API Endpoints](#api-endpoints)
- [Configurare și Utilizare](#configurare-și-utilizare)

## 🎯 Prezentare Generală

Sistemul ML implementat folosește **25 de features tehnice** pentru a prezice direcția prețului cu un nivel de încredere. Modelul combină analiza tehnică tradițională cu machine learning pentru îmbunătățirea semnalelor de trading.

### Avantaje Principale

- **Predicții în timp real** cu confidence scoring
- **Feature importance** pentru înțelegerea deciziilor
- **Integrare seamless** cu strategia clasică
- **Risk scoring** avansat pentru fiecare predicție
- **Hold time optimization** pentru durata optimă a pozițiilor

## 🏗️ Arhitectura ML

### 1. Componente Principale

```typescript
MLTradingPredictor {
  // Model de predicție cu ponderile antrenate
  model: {
    weights: Record<string, number>,
    bias: number,
    threshold: number
  }
  
  // Metode principale
  extractFeatures() // Extrage features din date
  predict()        // Face predicția
  trainModel()     // Antrenează modelul
  evaluateModel()  // Evaluează performanța
}
```

### 2. Pipeline ML

```
Date Piață → Feature Extraction → Model Prediction → Risk Analysis → Trading Signal
     ↓              ↓                    ↓              ↓               ↓
Price Data    25 Features        Direction      Risk Score    BUY/SELL/NEUTRAL
Indicators    (normalizate)      Confidence     Hold Time     (cu confidence)
```

### 3. Integrare cu MT5

```mql5
// În Expert Advisor
if(UseMachineLearning) {
    UpdateMLFeatures();        // Extrage features
    GetMLPrediction();         // Cere predicție de la server
    
    // Combină cu semnalul clasic
    if(classical_signal == ml_signal && ml_confidence > threshold) {
        ExecuteTrade();
    }
}
```

## 🔧 Features Engineering

### 1. Moving Averages Features (3 features)

```typescript
ma_fast: number;           // Valoarea MA rapidă
ma_slow: number;           // Valoarea MA lentă  
ma_crossover: number;      // 1=golden cross, -1=death cross, 0=none
```

**Importanță:** Fundamentale pentru identificarea trendului

### 2. RSI Features (4 features)

```typescript
rsi: number;               // Valoarea RSI (0-100)
rsi_overbought: number;    // 1 dacă RSI > 70
rsi_oversold: number;      // 1 dacă RSI < 30
rsi_divergence: number;    // Divergența cu prețul (-1, 0, 1)
```

**Importanță:** Detectează condițiile de supraculmparat/supravandut

### 3. MACD Features (4 features)

```typescript
macd_main: number;         // MACD Main Line
macd_signal: number;       // MACD Signal Line
macd_histogram: number;    // MACD Histogram
macd_bullish: number;      // 1 dacă MACD > Signal
```

**Importanță:** Confirmă momentumul și schimbările de trend

### 4. Price Action Features (3 features)

```typescript
price_change: number;      // Schimbarea prețului în %
volatility: number;        // ATR normalizat (0-1)
volume_ratio: number;      // Volumul vs media recentă
```

**Importanță:** Măsoară forța mișcării prețului

### 5. Time Features (2 features)

```typescript
hour_of_day: number;       // Ora normalizată (0-1)
day_of_week: number;       // Ziua săptămânii (0-1)
```

**Importanță:** Captează seasonality și pattern-uri temporale

### 6. Market Structure Features (3 features)

```typescript
higher_highs: number;      // 1 dacă face higher highs
lower_lows: number;        // 1 dacă face lower lows  
support_resistance: number; // Distanța față de S/R
```

**Importanță:** Identifică structura pieței și nivelurile cheie

### 7. Momentum Features (3 features)

```typescript
momentum_1: number;        // Momentum 1 perioadă (%)
momentum_3: number;        // Momentum 3 perioade (%)
momentum_5: number;        // Momentum 5 perioade (%)
```

**Importanță:** Măsoară viteza și accelerația prețului

### 8. Bollinger Bands Features (2 features)

```typescript
bb_position: number;       // Poziția în BB (0-1)
bb_squeeze: number;        // 1 dacă BB se contractă
```

**Importanță:** Detectează volatilitatea și breakout-urile

### 9. Candlestick Pattern Features (3 features)

```typescript
doji: number;              // 1 dacă detectează Doji
hammer: number;            // 1 dacă detectează Hammer
engulfing: number;         // 1=bullish, -1=bearish, 0=none
```

**Importanță:** Pattern-uri de reversare și continuare

## 🎯 Modelul de Predicție

### 1. Arhitectura Modelului

**Tip Model:** Linear Weighted Model cu Sigmoid Activation
**Features:** 25 de input features normalizate
**Output:** Scor de predicție (0-1) convertit în direcție și confidence

```typescript
// Calculul scorului
score = bias + Σ(feature[i] * weight[i])

// Conversie la probabilitate
probability = 1 / (1 + exp(-score))

// Determinarea direcției
if (probability > 0.65) direction = 'BUY'
else if (probability < 0.35) direction = 'SELL'  
else direction = 'NEUTRAL'
```

### 2. Ponderi și Importanță

**Ponderi Principale:**
```typescript
weights: {
  ma_crossover: 0.25,        // Cel mai important
  macd_bullish: 0.22,        
  higher_highs: 0.20,
  rsi_oversold: 0.18,
  momentum_3: 0.15,
  rsi_overbought: -0.15,     // Negativ pentru SELL
  // ... alte ponderi
}
```

### 3. Metrici de Evaluare

**Metrici Calculate:**
- **Accuracy:** Procentul de predicții corecte
- **Precision:** True Positives / (True Positives + False Positives)
- **Recall:** True Positives / (True Positives + False Negatives)
- **F1-Score:** Media harmonică între Precision și Recall

```typescript
// Evaluare model
const evaluation = mlPredictor.evaluateModel(testData);
console.log(`Accuracy: ${evaluation.accuracy}%`);
console.log(`Precision: ${evaluation.precision}%`);
console.log(`Recall: ${evaluation.recall}%`);
```

## 🔄 Antrenarea Modelului

### 1. Pregătirea Datelor

```typescript
// Structura datelor de antrenare
interface TrainingData {
  features: MLFeatures;     // 25 features normalizate
  target: number;           // 1 pentru BUY, 0 pentru SELL
}

// Colectarea datelor istorice
const trainingData = prepareHistoricalData(
  startDate: '2023-01-01',
  endDate: '2024-01-01',
  symbol: 'EURUSD',
  timeframe: 'M15'
);
```

### 2. Procesul de Antrenare

```typescript
// Antrenare cu gradient descent simplu
await mlPredictor.trainModel(trainingData);

// Monitorizare progres
console.log('🎯 Epoch 1/10 completat');
console.log('📊 Date de antrenare: 10000 exemple');
console.log('✅ Modelul a fost antrenat cu succes');
```

### 3. Validare și Testare

```typescript
// Împărțirea datelor 70/30
const [trainData, testData] = splitData(allData, 0.7);

// Antrenare
await mlPredictor.trainModel(trainData);

// Evaluare
const results = mlPredictor.evaluateModel(testData);
```

## 🔗 Integrare cu MT5

### 1. Expert Advisor cu ML

**Fișier:** `RobotTradingSocket.mq5`

```mql5
// Parametri ML
input bool UseMachineLearning = true;
input double MLConfidenceThreshold = 0.65;

// Variabile ML
string mlPrediction = "";
double mlConfidence = 0.0;

// Integrare în OnTick()
void OnTick() {
    if(UseMachineLearning) {
        UpdateMLFeatures();    // Calculează features
        GetMLPrediction();     // Cere predicție
    }
    
    int signal = AnalyzeSignals(); // Combină classic + ML
    if(signal != 0) ExecuteTrade(signal);
}
```

### 2. Features Calculation în MT5

```mql5
// Actualizare features pentru ML
void UpdateMLFeatures() {
    // MA Features
    mlFeatures[0] = ma_rapida[0];
    mlFeatures[1] = ma_lenta[0]; 
    mlFeatures[2] = (ma_rapida[0] > ma_lenta[0]) ? 1.0 : 0.0;
    
    // RSI Features
    mlFeatures[3] = rsi[0];
    mlFeatures[4] = (rsi[0] > 70) ? 1.0 : 0.0;
    mlFeatures[5] = (rsi[0] < 30) ? 1.0 : 0.0;
    
    // Price Action
    double currentPrice = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
    double previousPrice = iClose(_Symbol, PERIOD_CURRENT, 1);
    mlFeatures[10] = ((currentPrice - previousPrice) / previousPrice) * 100;
    
    // ... alte features
}
```

### 3. Combinarea Semnalelor

```mql5
// Analiză semnale cu ML
int AnalyzeSignals() {
    int classicalSignal = AnalyzeClassicalSignals();
    
    if(!UseMachineLearning) return classicalSignal;
    
    int mlSignal = AnalyzeMLSignal();
    
    // Ambele semnale trebuie să fie de acord
    if(classicalSignal != 0 && mlSignal != 0 && classicalSignal == mlSignal) {
        if(mlConfidence >= MLConfidenceThreshold) {
            return classicalSignal; // Confirmare ML
        }
    }
    
    return 0; // Fără semnal
}
```

## 🌐 API Endpoints

### 1. ML Prediction API

**Endpoint:** `POST /api/ml/predict`

```bash
# Request
curl -X POST ${window.location.origin}/api/ml/predict \
  -H "Content-Type: application/json" \
  -d '{
    "features": [1.0850, 1.0840, 1, 65.5, 0, 0, 0, ...]
  }'

# Response
{
  "success": true,
  "prediction": {
    "direction": "BUY",
    "confidence": 0.75,
    "probability_up": 0.75,
    "probability_down": 0.25,
    "expected_return": 0.45,
    "risk_score": 0.3,
    "hold_time": 90,
    "features_importance": {
      "ma_crossover": 0.25,
      "rsi": 0.18,
      ...
    }
  }
}
```

**Model Info:** `GET /api/ml/predict`

```bash
curl -X GET ${window.location.origin}/api/ml/predict

# Returnează informații despre model și features
```

### 2. MT5 Connection API

**Status Conexiune:** `GET /api/mt5/connection`

```bash
curl -X GET ${window.location.origin}/api/mt5/connection

# Response
{
  "success": true,
  "connection": {
    "server_running": true,
    "port": 8080,
    "total_clients": 2,
    "mt5_clients": 1,
    "dashboard_clients": 1
  },
  "statistics": {
    "messages_received": 1250,
    "ml_requests_processed": 45
  }
}
```

**Control Server:** `POST /api/mt5/connection`

```bash
# Start server
curl -X POST ${window.location.origin}/api/mt5/connection \
  -H "Content-Type: application/json" \
  -d '{"action": "START_SERVER"}'

# Stop server  
curl -X POST ${window.location.origin}/api/mt5/connection \
  -H "Content-Type: application/json" \
  -d '{"action": "STOP_SERVER"}'
```

### 3. MT5 Commands API

**Lista Comenzi:** `GET /api/mt5/command`

```bash
curl -X GET ${window.location.origin}/api/mt5/command

# Returnează toate comenzile disponibile
```

**Executare Comandă:** `POST /api/mt5/command`

```bash
# Start robot
curl -X POST ${window.location.origin}/api/mt5/command \
  -H "Content-Type: application/json" \
  -d '{
    "action": "START_ROBOT",
    "settings": {
      "riskPerTrade": 2.0,
      "useMachineLearning": true
    }
  }'

# Emergency stop
curl -X POST ${window.location.origin}/api/mt5/command \
  -H "Content-Type: application/json" \
  -d '{"action": "EMERGENCY_STOP"}'
```

## ⚙️ Configurare și Utilizare

### 1. Configurare Expert Advisor

**Parametri ML în MT5:**

```mql5
input bool UseMachineLearning = true;           // Activare ML
input double MLConfidenceThreshold = 0.65;     // Threshold confidence
input int MLFeaturesCount = 25;                // Numărul features
```

**Configurare WebSocket:**

```mql5
input string WebSocketServer = "localhost";     // Server dashboard
input int WebSocketPort = 8080;                // Port conexiune
input bool EnableSocket = true;                // Activare socket
```

### 2. Configurare Dashboard

**Activare ML în Dashboard:**

```typescript
// În componenta MLPredictor
<MLPredictor 
  isActive={true}                              // Activare ML
  onToggle={(active) => updateMLSettings(active)}
/>
```

**Configurare Auto-Update:**

```typescript
// Auto-update la 30 secunde
useEffect(() => {
  const interval = setInterval(() => {
    fetchMLPrediction();
  }, 30000);
  
  return () => clearInterval(interval);
}, []);
```

### 3. Workflow Complet

**1. Pornire Sistem:**
```bash
# În terminal 1 - Dashboard
pnpm install
pnpm build  
pnpm start

# În terminal 2 - WebSocket Server (automat pornit)
# Serverul WebSocket pornește automat cu dashboard-ul
```

**2. Conectare MT5:**
```
1. Copiază RobotTradingSocket.mq5 în MT5/Experts/
2. Compilează în MetaEditor
3. Adaugă pe grafic cu setările:
   - EnableSocket = true
   - UseMachineLearning = true
   - WebSocketServer = "localhost" (sau IP-ul dashboard-ului)
   - WebSocketPort = 8080
```

**3. Verificare Funcționare:**
```
1. Dashboard afișează "CONECTAT" în panoul MT5 Connection
2. MT5 afișează "✅ Conectat cu succes la WebSocket"
3. ML Predictor arată predicții în timp real
4. API Tester confirmă toate endpoint-urile funcționează
```

## 📊 Monitorizare și Debugging

### 1. Logs MT5

**Logs importante în MT5:**
```
=== PORNIRE ROBOT DE TRADING CU SOCKET ===
✅ Conectat cu succes la WebSocket: localhost:8080
🤖 ML Predicție: BUY (75.5%)
📨 Mesaj primit: {"action":"START_ROBOT"}
✅ Ordine BUY executată cu succes! Ticket: 123456789
```

### 2. Logs Dashboard

**Console Browser:**
```javascript
🤖 ML Model inițializat cu succes
🔌 Conectare la MT5 server: ws://localhost:8080
✅ Conexiune MT5 stabilită
🧠 ML Predicție: BUY (75.5%)
📨 Mesaj de la client_xxx: TRADING_DATA
```

### 3. Debugging Steps

**Problema: ML nu funcționează**
```
1. Verifică MLPredictorComponent în dashboard
2. Test API cu curl: POST /api/ml/predict
3. Verifică console pentru erori JavaScript
4. Verifică features sunt complete (25 elemente)
```

**Problema: MT5 nu se conectează**
```
1. Verifică WebSocket Server rulează (port 8080)
2. Verifică setările socket în MT5 Expert
3. Verifică firewall-ul și porturile
4. Test conexiune cu: curl ws://localhost:8080
```

**Problema: Predicții inexacte**
```
1. Verifică calitatea features (valori realiste)
2. Adjustează threshold-ul de confidence
3. Colectează mai multe date pentru antrenare
4. Evaluează modelul cu metrici validate
```

## 🚀 Optimizare și Îmbunătățiri

### 1. Îmbunătățiri Model ML

**Features Suplimentare:**
- Corelații cu alte perechi valutare
- Sentiment analysis din news feeds
- Order flow și depth of market
- Economic calendar events

**Modele Avansate:**
- Random Forest pentru non-linearitate
- LSTM pentru patterns temporale
- Ensemble methods pentru robustețe
- Reinforcement Learning pentru optimizare dinamică

### 2. Optimizare Performanță

**Caching:**
```typescript
// Cache predicții pentru evitarea recalculărilor
const predictionCache = new Map<string, MLPrediction>();

// Cache features pentru optimizare
const featuresCache = new Map<string, MLFeatures>();
```

**Batch Processing:**
```typescript
// Procesare batch pentru multiple simboluri
async function batchPredict(symbols: string[]): Promise<Map<string, MLPrediction>> {
  const promises = symbols.map(symbol => predictForSymbol(symbol));
  const results = await Promise.all(promises);
  return new Map(symbols.map((symbol, i) => [symbol, results[i]]));
}
```

### 3. Monitoring Avansat

**Metrici Live:**
- Accuracy în timp real
- Drawdown prediction vs actual
- Feature drift detection
- Model performance degradation

**Alerting:**
```typescript
// Alertă când accuratețea scade
if (currentAccuracy < 60) {
  sendAlert('Model accuracy dropped below 60%');
  suggestRetraining();
}
```

---

## 📚 Resurse Suplimentare

### Documentație Tehnică
- [TensorFlow.js pentru modele avansate](https://www.tensorflow.org/js)
- [TA-Lib pentru indicatori tehnici](https://ta-lib.org/)
- [MetaTrader 5 API Documentation](https://www.metatrader5.com/en/terminal/help/startworking/expert)

### Studii și Research
- "Machine Learning for Algorithmic Trading" - Stefan Jansen
- "Advances in Financial Machine Learning" - Marcos López de Prado
- "Evidence-Based Technical Analysis" - David Aronson

### Tools și Libraries
- **Backtesting:** QuantLib, Zipline, Backtrader
- **Data Sources:** Alpha Vantage, IEX Cloud, Quandl
- **ML Libraries:** scikit-learn, XGBoost, LightGBM

---

*Machine Learning integration developed with ❤️ for Romanian trading community*