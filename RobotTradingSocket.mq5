//+------------------------------------------------------------------+
//|                                        RobotTradingSocket.mq5    |
//|                        Robot de Trading cu Socket Connection     |
//|                          Conectat la Dashboard Web în real-time  |
//+------------------------------------------------------------------+
#property copyright "Copyright 2024, Robot de Trading MT5 cu Socket"
#property link      ""
#property version   "2.0"
#property strict

// Include socket library
#include <socket.mqh>

// Include modulele existente
#include "BibliotecaTrading.mqh"
#include "ManagerRisc.mqh"

//--- Parametri de intrare pentru socket
input group "=== CONEXIUNE SOCKET ==="
input string   WebSocketServer = "localhost";       // Server WebSocket
input int      WebSocketPort = 8080;                // Port WebSocket
input int      ReconnectInterval = 5000;            // Interval reconectare (ms)
input bool     EnableSocket = true;                 // Activare conexiune socket

//--- Parametri existenți de trading
input group "=== SETĂRI GENERALE ==="
input bool     ActivareRobot = true;                // Activare Robot
input double   LotMinim = 0.01;                     // Lot minim
input double   LotMaxim = 1.0;                      // Lot maxim
input double   RiscPerTrade = 2.0;                  // Risc per trade (%)

input group "=== MACHINE LEARNING ==="
input bool     UseMachineLearning = true;           // Folosește ML pentru predicții
input double   MLConfidenceThreshold = 0.65;       // Threshold minim confidence ML
input int      MLFeaturesCount = 25;               // Numărul de features pentru ML

input group "=== INDICATORI TEHNICI ==="
input int      PerioadaMA_Rapida = 10;             // Perioada MA Rapidă
input int      PerioadaMA_Lenta = 20;              // Perioada MA Lentă
input int      PerioadaRSI = 14;                   // Perioada RSI
input double   RSI_Supraculmparat = 70.0;          // RSI Supraculmparat
input double   RSI_Supravalndut = 30.0;            // RSI Supravandut

input group "=== MANAGEMENT RISC ==="
input double   StopLoss_Puncte = 100.0;            // Stop Loss (puncte)
input double   TakeProfit_Puncte = 200.0;          // Take Profit (puncte)
input bool     ActivareTrailingStop = true;        // Activare Trailing Stop
input double   TrailingStop_Puncte = 50.0;         // Trailing Stop (puncte)
input double   PierdereMazimaZi = 5.0;             // Pierdere maximă pe zi (%)

//--- Variabile socket
int socket = INVALID_HANDLE;
datetime lastSocketConnect = 0;
datetime lastDataSent = 0;
bool socketConnected = false;
string lastError = "";
int reconnectAttempts = 0;

//--- Variabile existente
int handle_MA_Rapida, handle_MA_Lenta, handle_RSI, handle_ATR, handle_MACD;
double ma_rapida[], ma_lenta[], rsi[], atr[], macd_main[], macd_signal[];
datetime ultimulTick = 0;
double profitulZilei = 0.0;
datetime dataUltimuluiReset = 0;

//--- Variabile ML
double mlFeatures[25];
string mlPrediction = "";
double mlConfidence = 0.0;
datetime lastMLUpdate = 0;

//+------------------------------------------------------------------+
//| Funcția de inițializare Expert Advisor                          |
//+------------------------------------------------------------------+
int OnInit()
{
    Print("=== PORNIRE ROBOT DE TRADING CU SOCKET ===");
    Print("Versiunea: 2.0 - Trend Following + ML + WebSocket");
    
    // Verificare setări
    if(!ActivareRobot) {
        Print("Robot dezactivat prin parametri");
        return INIT_SUCCEEDED;
    }
    
    // Inițializare indicatori existenți
    if(!InitializeIndicators()) {
        Print("Eroare la inițializarea indicatorilor");
        return INIT_FAILED;
    }
    
    // Inițializare arrays
    InitializeArrays();
    
    // Inițializare manager risc
    IniManagementRisc(PierdereMazimaZi, LotMinim, LotMaxim);
    
    // Inițializare socket connection
    if(EnableSocket) {
        InitializeSocket();
    }
    
    Print("Robot inițializat cu succes!");
    Print("Socket activat: ", (EnableSocket ? "DA" : "NU"));
    Print("Machine Learning activat: ", (UseMachineLearning ? "DA" : "NU"));
    
    // Trimite mesaj inițial către dashboard
    if(EnableSocket && socketConnected) {
        SendInitMessage();
    }
    
    return INIT_SUCCEEDED;
}

//+------------------------------------------------------------------+
//| Inițializare indicatori                                         |
//+------------------------------------------------------------------+
bool InitializeIndicators()
{
    handle_MA_Rapida = iMA(_Symbol, PERIOD_CURRENT, PerioadaMA_Rapida, 0, MODE_SMA, PRICE_CLOSE);
    handle_MA_Lenta = iMA(_Symbol, PERIOD_CURRENT, PerioadaMA_Lenta, 0, MODE_SMA, PRICE_CLOSE);
    handle_RSI = iRSI(_Symbol, PERIOD_CURRENT, PerioadaRSI, PRICE_CLOSE);
    handle_ATR = iATR(_Symbol, PERIOD_CURRENT, 14);
    handle_MACD = iMACD(_Symbol, PERIOD_CURRENT, 12, 26, 9, PRICE_CLOSE);
    
    if(handle_MA_Rapida == INVALID_HANDLE || 
       handle_MA_Lenta == INVALID_HANDLE || 
       handle_RSI == INVALID_HANDLE ||
       handle_ATR == INVALID_HANDLE ||
       handle_MACD == INVALID_HANDLE) {
        return false;
    }
    
    return true;
}

//+------------------------------------------------------------------+
//| Inițializare arrays                                             |
//+------------------------------------------------------------------+
void InitializeArrays()
{
    ArraySetAsSeries(ma_rapida, true);
    ArraySetAsSeries(ma_lenta, true);
    ArraySetAsSeries(rsi, true);
    ArraySetAsSeries(atr, true);
    ArraySetAsSeries(macd_main, true);
    ArraySetAsSeries(macd_signal, true);
}

//+------------------------------------------------------------------+
//| Inițializare conexiune socket                                   |
//+------------------------------------------------------------------+
void InitializeSocket()
{
    ConnectToServer();
}

//+------------------------------------------------------------------+
//| Conectare la server WebSocket                                   |
//+------------------------------------------------------------------+
void ConnectToServer()
{
    if(socket != INVALID_HANDLE) {
        SocketClose(socket);
        socket = INVALID_HANDLE;
    }
    
    socket = SocketCreate();
    if(socket == INVALID_HANDLE) {
        lastError = "Nu s-a putut crea socket-ul";
        Print("❌ ", lastError);
        return;
    }
    
    if(!SocketConnect(socket, WebSocketServer, WebSocketPort, 5000)) {
        lastError = StringFormat("Nu s-a putut conecta la %s:%d - Error: %d", 
                                 WebSocketServer, WebSocketPort, GetLastError());
        Print("❌ ", lastError);
        SocketClose(socket);
        socket = INVALID_HANDLE;
        socketConnected = false;
        reconnectAttempts++;
        return;
    }
    
    socketConnected = true;
    lastSocketConnect = TimeCurrent();
    reconnectAttempts = 0;
    lastError = "";
    
    Print(StringFormat("✅ Conectat cu succes la WebSocket: %s:%d", 
                       WebSocketServer, WebSocketPort));
}

//+------------------------------------------------------------------+
//| Funcția de curățare la închidere                                |
//+------------------------------------------------------------------+
void OnDeinit(const int reason)
{
    Print("=== OPRIRE ROBOT DE TRADING CU SOCKET ===");
    Print("Motiv oprire: ", reason);
    
    // Trimiterea mesajului de deconectare
    if(socketConnected) {
        SendDisconnectMessage();
        Sleep(500); // Așteptăm să se trimită mesajul
    }
    
    // Închidere socket
    if(socket != INVALID_HANDLE) {
        SocketClose(socket);
        socket = INVALID_HANDLE;
    }
    
    // Eliberare handles indicatori
    if(handle_MA_Rapida != INVALID_HANDLE) IndicatorRelease(handle_MA_Rapida);
    if(handle_MA_Lenta != INVALID_HANDLE) IndicatorRelease(handle_MA_Lenta);
    if(handle_RSI != INVALID_HANDLE) IndicatorRelease(handle_RSI);
    if(handle_ATR != INVALID_HANDLE) IndicatorRelease(handle_ATR);
    if(handle_MACD != INVALID_HANDLE) IndicatorRelease(handle_MACD);
    
    Print("Robot oprit cu succes!");
}

//+------------------------------------------------------------------+
//| Funcția principală de execuție                                  |
//+------------------------------------------------------------------+
void OnTick()
{
    // Verificare dacă robotul este activ
    if(!ActivareRobot) return;
    
    // Verificare nouă bară
    if(ultimulTick == iTime(_Symbol, PERIOD_CURRENT, 0)) return;
    ultimulTick = iTime(_Symbol, PERIOD_CURRENT, 0);
    
    // Management socket connection
    ManageSocketConnection();
    
    // Reset profit zilnic
    ResetProfitZilnic();
    
    // Verificare condiții de trading
    if(!VerificareConditiiTrading()) return;
    
    // Obținere date indicatori
    if(!ObtineneDateIndicatori()) return;
    
    // Machine Learning prediction (dacă este activat)
    if(UseMachineLearning) {
        UpdateMLFeatures();
        GetMLPrediction();
    }
    
    // Verificare semnale de trading
    int semnal = AnalizeazaSemnale();
    
    // Executare trading
    if(semnal != 0) {
        ExecutareOrdine(semnal);
    }
    
    // Actualizare trailing stop
    if(ActivareTrailingStop) {
        ActualizeazaTrailingStop();
    }
    
    // Trimitere date către dashboard (la fiecare 30 de secunde)
    if(TimeCurrent() - lastDataSent >= 30) {
        SendTradingData();
        lastDataSent = TimeCurrent();
    }
    
    // Afișare informații
    AfisareInformatii();
}

//+------------------------------------------------------------------+
//| Management conexiune socket                                     |
//+------------------------------------------------------------------+
void ManageSocketConnection()
{
    if(!EnableSocket) return;
    
    // Verifică dacă socket-ul este încă valid
    if(socketConnected && socket != INVALID_HANDLE) {
        // Test ping - trimite heartbeat la fiecare minut
        if(TimeCurrent() - lastSocketConnect >= 60) {
            SendHeartbeat();
            lastSocketConnect = TimeCurrent();
        }
        
        // Verifică mesaje primite
        HandleIncomingMessages();
        
        return;
    }
    
    // Încearcă reconectarea dacă nu e conectat
    if(!socketConnected && TimeCurrent() - lastSocketConnect >= ReconnectInterval/1000) {
        Print("🔄 Încercare reconectare WebSocket...");
        ConnectToServer();
    }
}

//+------------------------------------------------------------------+
//| Procesare mesaje primite de la server                           |
//+------------------------------------------------------------------+
void HandleIncomingMessages()
{
    if(socket == INVALID_HANDLE || !socketConnected) return;
    
    string received = "";
    uint len = SocketIsReadable(socket);
    
    if(len > 0) {
        char buffer[];
        ArrayResize(buffer, len);
        
        if(SocketRead(socket, buffer, len) == len) {
            received = CharArrayToString(buffer);
            ProcessReceivedMessage(received);
        }
    }
}

//+------------------------------------------------------------------+
//| Procesare mesaj primit                                          |
//+------------------------------------------------------------------+
void ProcessReceivedMessage(string message)
{
    Print("📨 Mesaj primit: ", message);
    
    // Parsează JSON simplu (implementare de bază)
    if(StringFind(message, "\"action\":\"START_ROBOT\"") >= 0) {
        ActivareRobot = true;
        Print("✅ Robot activat prin comandă WebSocket");
        SendCommandResponse("START_ROBOT", "success");
    }
    else if(StringFind(message, "\"action\":\"STOP_ROBOT\"") >= 0) {
        ActivareRobot = false;
        Print("⏹️ Robot oprit prin comandă WebSocket");
        SendCommandResponse("STOP_ROBOT", "success");
    }
    else if(StringFind(message, "\"action\":\"CLOSE_ALL\"") >= 0) {
        CloseAllPositions();
        SendCommandResponse("CLOSE_ALL", "success");
    }
    else if(StringFind(message, "\"action\":\"EMERGENCY_STOP\"") >= 0) {
        EmergencyStop();
        SendCommandResponse("EMERGENCY_STOP", "success");
    }
    else if(StringFind(message, "\"action\":\"GET_STATUS\"") >= 0) {
        SendTradingData();
    }
}

//+------------------------------------------------------------------+
//| Închidere toate pozițiile                                       |
//+------------------------------------------------------------------+
void CloseAllPositions()
{
    Print("🚨 Închidere toate pozițiile prin comandă WebSocket");
    
    for(int i = PositionsTotal() - 1; i >= 0; i--) {
        if(PositionSelectByIndex(i)) {
            if(PositionGetString(POSITION_SYMBOL) == _Symbol) {
                ulong ticket = PositionGetInteger(POSITION_TICKET);
                ClosePosition(ticket);
            }
        }
    }
}

//+------------------------------------------------------------------+
//| Oprire de urgență                                               |
//+------------------------------------------------------------------+
void EmergencyStop()
{
    Print("🆘 OPRIRE DE URGENȚĂ activată prin WebSocket!");
    
    ActivareRobot = false;
    CloseAllPositions();
    
    // Trimite alertă către dashboard
    SendEmergencyAlert();
}

//+------------------------------------------------------------------+
//| Închidere poziție individuală                                   |
//+------------------------------------------------------------------+
bool ClosePosition(ulong ticket)
{
    if(!PositionSelectByTicket(ticket)) return false;
    
    MqlTradeRequest request = {};
    MqlTradeResult result = {};
    
    request.action = TRADE_ACTION_DEAL;
    request.position = ticket;
    request.symbol = PositionGetString(POSITION_SYMBOL);
    request.volume = PositionGetDouble(POSITION_VOLUME);
    request.type = (PositionGetInteger(POSITION_TYPE) == POSITION_TYPE_BUY) ? 
                   ORDER_TYPE_SELL : ORDER_TYPE_BUY;
    request.price = (request.type == ORDER_TYPE_SELL) ? 
                    SymbolInfoDouble(request.symbol, SYMBOL_BID) :
                    SymbolInfoDouble(request.symbol, SYMBOL_ASK);
    request.comment = "Închidere WebSocket";
    
    if(OrderSend(request, result)) {
        Print("✅ Poziția ", ticket, " închisă cu succes");
        return true;
    } else {
        Print("❌ Eroare la închiderea poziției ", ticket, ": ", result.retcode);
        return false;
    }
}

//+------------------------------------------------------------------+
//| Actualizare features pentru Machine Learning                    |
//+------------------------------------------------------------------+
void UpdateMLFeatures()
{
    if(TimeCurrent() - lastMLUpdate < 60) return; // Update doar o dată pe minut
    
    // Inițializează array-ul de features
    ArrayInitialize(mlFeatures, 0.0);
    
    if(ArraySize(ma_rapida) < 5 || ArraySize(ma_lenta) < 5 || ArraySize(rsi) < 5) {
        return;
    }
    
    // Features - Moving Averages
    mlFeatures[0] = ma_rapida[0];
    mlFeatures[1] = ma_lenta[0];
    mlFeatures[2] = (ma_rapida[0] > ma_lenta[0]) ? 1.0 : 0.0; // MA Crossover
    
    // Features - RSI
    mlFeatures[3] = rsi[0];
    mlFeatures[4] = (rsi[0] > RSI_Supraculmparat) ? 1.0 : 0.0;
    mlFeatures[5] = (rsi[0] < RSI_Supravalndut) ? 1.0 : 0.0;
    
    // Features - MACD
    if(ArraySize(macd_main) >= 1 && ArraySize(macd_signal) >= 1) {
        mlFeatures[6] = macd_main[0];
        mlFeatures[7] = macd_signal[0];
        mlFeatures[8] = macd_main[0] - macd_signal[0]; // MACD Histogram
        mlFeatures[9] = (macd_main[0] > macd_signal[0]) ? 1.0 : 0.0;
    }
    
    // Features - Price Action
    double currentPrice = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
    double previousPrice = iClose(_Symbol, PERIOD_CURRENT, 1);
    mlFeatures[10] = ((currentPrice - previousPrice) / previousPrice) * 100; // Price change %
    
    // Features - Volatility (ATR)
    if(ArraySize(atr) >= 1) {
        mlFeatures[11] = atr[0] / currentPrice; // ATR normalizat
    }
    
    // Features - Time
    MqlDateTime dt;
    TimeToStruct(TimeCurrent(), dt);
    mlFeatures[12] = dt.hour / 24.0; // Ora normalizată
    mlFeatures[13] = dt.day_of_week / 7.0; // Ziua săptămânii normalizată
    
    // Features - Market Structure
    mlFeatures[14] = CalculateHigherHighs() ? 1.0 : 0.0;
    mlFeatures[15] = CalculateLowerLows() ? 1.0 : 0.0;
    
    // Features - Momentum (simplificat)
    double momentum1 = ((iClose(_Symbol, PERIOD_CURRENT, 0) - iClose(_Symbol, PERIOD_CURRENT, 1)) / 
                        iClose(_Symbol, PERIOD_CURRENT, 1)) * 100;
    double momentum3 = ((iClose(_Symbol, PERIOD_CURRENT, 0) - iClose(_Symbol, PERIOD_CURRENT, 3)) / 
                        iClose(_Symbol, PERIOD_CURRENT, 3)) * 100;
    
    mlFeatures[16] = momentum1;
    mlFeatures[17] = momentum3;
    
    // Features - Volume (simplificat)
    mlFeatures[18] = (double)iVolume(_Symbol, PERIOD_CURRENT, 0) / 1000.0; // Volume normalizat
    
    // Features - Spread
    mlFeatures[19] = SymbolInfoInteger(_Symbol, SYMBOL_SPREAD) * _Point;
    
    // Features - Support/Resistance (simplificat)
    mlFeatures[20] = CalculateDistanceToSupport();
    mlFeatures[21] = CalculateDistanceToResistance();
    
    // Features - Candlestick patterns (simplificat)
    mlFeatures[22] = IsDoji() ? 1.0 : 0.0;
    mlFeatures[23] = IsHammer() ? 1.0 : 0.0;
    mlFeatures[24] = CalculateEngulfingPattern();
    
    lastMLUpdate = TimeCurrent();
}

//+------------------------------------------------------------------+
//| Obținere predicție ML de la server                              |
//+------------------------------------------------------------------+
void GetMLPrediction()
{
    if(!socketConnected || socket == INVALID_HANDLE) return;
    
    // Construirea mesajului JSON pentru ML
    string mlRequest = BuildMLRequest();
    
    // Trimite request-ul către server
    if(SendSocketMessage(mlRequest)) {
        // Predicția va fi primită asyncron în HandleIncomingMessages
    }
}

//+------------------------------------------------------------------+
//| Construire request ML                                           |
//+------------------------------------------------------------------+
string BuildMLRequest()
{
    string json = "{";
    json += "\"type\":\"ML_REQUEST\",";
    json += "\"timestamp\":\"" + TimeToString(TimeCurrent()) + "\",";
    json += "\"data\":{";
    json += "\"symbol\":\"" + _Symbol + "\",";
    json += "\"features\":[";
    
    for(int i = 0; i < ArraySize(mlFeatures); i++) {
        json += DoubleToString(mlFeatures[i], 6);
        if(i < ArraySize(mlFeatures) - 1) json += ",";
    }
    
    json += "]";
    json += "}";
    json += "}";
    
    return json;
}

//+------------------------------------------------------------------+
//| Analiză semnale cu integrare ML                                 |
//+------------------------------------------------------------------+
int AnalizeazaSemnale()
{
    // Analiza clasică (existentă)
    int semnalClasic = AnalizeazaSemnaleClasice();
    
    // Dacă ML nu e activat, folosește doar analiza clasică
    if(!UseMachineLearning) {
        return semnalClasic;
    }
    
    // Integrarea cu ML
    int semnalML = AnalizeazaSemnalML();
    
    // Combină semnalele (ambele trebuie să fie de acord pentru trade)
    if(semnalClasic != 0 && semnalML != 0 && semnalClasic == semnalML) {
        if(mlConfidence >= MLConfidenceThreshold) {
            Print("🤖 ML + Clasic în acord: ", (semnalClasic == 1 ? "BUY" : "SELL"), 
                  " Confidence: ", DoubleToString(mlConfidence * 100, 2), "%");
            return semnalClasic;
        }
    }
    
    return 0; // Fără semnal
}

//+------------------------------------------------------------------+
//| Analiză semnale clasice (funcția existentă)                     |
//+------------------------------------------------------------------+
int AnalizeazeSemnaleClasice()
{
    // Verificare crossover MA
    bool crossover_sus = (ma_rapida[1] > ma_lenta[1] && ma_rapida[2] <= ma_lenta[2]);
    bool crossover_jos = (ma_rapida[1] < ma_lenta[1] && ma_rapida[2] >= ma_lenta[2]);
    
    // Verificare RSI pentru confirmare
    bool rsi_ok = (rsi[0] < RSI_Supraculmparat && rsi[0] > RSI_Supravalndut);
    
    // Semnal de cumpărare
    if(crossover_sus && rsi_ok) {
        return 1; // BUY
    }
    
    // Semnal de vânzare
    if(crossover_jos && rsi_ok) {
        return -1; // SELL
    }
    
    return 0; // Fără semnal
}

//+------------------------------------------------------------------+
//| Analiză semnal ML                                               |
//+------------------------------------------------------------------+
int AnalizeazaSemnalML()
{
    // Verifică predicția ML (primită de la server)
    if(mlPrediction == "BUY" && mlConfidence >= MLConfidenceThreshold) {
        return 1;
    } else if(mlPrediction == "SELL" && mlConfidence >= MLConfidenceThreshold) {
        return -1;
    }
    
    return 0;
}

//+------------------------------------------------------------------+
//| Trimitere date de trading către dashboard                       |
//+------------------------------------------------------------------+
void SendTradingData()
{
    if(!socketConnected || socket == INVALID_HANDLE) return;
    
    string json = BuildTradingDataJSON();
    SendSocketMessage(json);
}

//+------------------------------------------------------------------+
//| Construire JSON cu datele de trading                            |
//+------------------------------------------------------------------+
string BuildTradingDataJSON()
{
    string json = "{";
    json += "\"type\":\"TRADING_DATA\",";
    json += "\"timestamp\":\"" + TimeToString(TimeCurrent()) + "\",";
    json += "\"data\":{";
    
    // Account Info
    json += "\"account\":{";
    json += "\"balance\":" + DoubleToString(AccountInfoDouble(ACCOUNT_BALANCE), 2) + ",";
    json += "\"equity\":" + DoubleToString(AccountInfoDouble(ACCOUNT_EQUITY), 2) + ",";
    json += "\"free_margin\":" + DoubleToString(AccountInfoDouble(ACCOUNT_MARGIN_FREE), 2) + ",";
    json += "\"margin_level\":" + DoubleToString(AccountInfoDouble(ACCOUNT_MARGIN_LEVEL), 2) + ",";
    json += "\"currency\":\"" + AccountInfoString(ACCOUNT_CURRENCY) + "\"";
    json += "},";
    
    // Positions
    json += "\"positions\":[";
    int posCount = 0;
    for(int i = 0; i < PositionsTotal(); i++) {
        if(PositionSelectByIndex(i) && PositionGetString(POSITION_SYMBOL) == _Symbol) {
            if(posCount > 0) json += ",";
            json += BuildPositionJSON();
            posCount++;
        }
    }
    json += "],";
    
    // Indicators
    json += "\"indicators\":{";
    json += "\"ma_fast\":" + DoubleToString(ma_rapida[0], 5) + ",";
    json += "\"ma_slow\":" + DoubleToString(ma_lenta[0], 5) + ",";
    json += "\"rsi\":" + DoubleToString(rsi[0], 2) + ",";
    json += "\"atr\":" + DoubleToString(atr[0], 5) + ",";
    json += "\"spread\":" + IntegerToString(SymbolInfoInteger(_Symbol, SYMBOL_SPREAD));
    json += "},";
    
    // Robot Status
    json += "\"robot_status\":{";
    json += "\"active\":" + (ActivareRobot ? "true" : "false") + ",";
    json += "\"ml_enabled\":" + (UseMachineLearning ? "true" : "false") + ",";
    json += "\"ml_prediction\":\"" + mlPrediction + "\",";
    json += "\"ml_confidence\":" + DoubleToString(mlConfidence, 4) + ",";
    json += "\"daily_pnl\":" + DoubleToString(profitulZilei, 2);
    json += "},";
    
    // Market Data
    json += "\"market\":{";
    json += "\"symbol\":\"" + _Symbol + "\",";
    json += "\"bid\":" + DoubleToString(SymbolInfoDouble(_Symbol, SYMBOL_BID), 5) + ",";
    json += "\"ask\":" + DoubleToString(SymbolInfoDouble(_Symbol, SYMBOL_ASK), 5) + ",";
    json += "\"time\":\"" + TimeToString(TimeCurrent()) + "\"";
    json += "}";
    
    json += "}";
    json += "}";
    
    return json;
}

//+------------------------------------------------------------------+
//| Construire JSON pentru poziție                                  |
//+------------------------------------------------------------------+
string BuildPositionJSON()
{
    string json = "{";
    json += "\"ticket\":" + IntegerToString(PositionGetInteger(POSITION_TICKET)) + ",";
    json += "\"symbol\":\"" + PositionGetString(POSITION_SYMBOL) + "\",";
    json += "\"type\":\"" + (PositionGetInteger(POSITION_TYPE) == POSITION_TYPE_BUY ? "BUY" : "SELL") + "\",";
    json += "\"volume\":" + DoubleToString(PositionGetDouble(POSITION_VOLUME), 2) + ",";
    json += "\"open_price\":" + DoubleToString(PositionGetDouble(POSITION_PRICE_OPEN), 5) + ",";
    json += "\"current_price\":" + DoubleToString(PositionGetDouble(POSITION_PRICE_CURRENT), 5) + ",";
    json += "\"sl\":" + DoubleToString(PositionGetDouble(POSITION_SL), 5) + ",";
    json += "\"tp\":" + DoubleToString(PositionGetDouble(POSITION_TP), 5) + ",";
    json += "\"profit\":" + DoubleToString(PositionGetDouble(POSITION_PROFIT), 2) + ",";
    json += "\"swap\":" + DoubleToString(PositionGetDouble(POSITION_SWAP), 2) + ",";
    json += "\"comment\":\"" + PositionGetString(POSITION_COMMENT) + "\"";
    json += "}";
    
    return json;
}

//+------------------------------------------------------------------+
//| Trimitere mesaj prin socket                                     |
//+------------------------------------------------------------------+
bool SendSocketMessage(string message)
{
    if(socket == INVALID_HANDLE || !socketConnected) return false;
    
    char data[];
    StringToCharArray(message, data);
    ArrayResize(data, ArraySize(data) - 1); // Elimină null terminator
    
    uint sent = SocketSend(socket, data, ArraySize(data));
    
    if(sent != ArraySize(data)) {
        Print("❌ Eroare la trimiterea mesajului WebSocket");
        socketConnected = false;
        return false;
    }
    
    return true;
}

//+------------------------------------------------------------------+
//| Trimitere heartbeat                                             |
//+------------------------------------------------------------------+
void SendHeartbeat()
{
    string heartbeat = "{";
    heartbeat += "\"type\":\"HEARTBEAT\",";
    heartbeat += "\"timestamp\":\"" + TimeToString(TimeCurrent()) + "\",";
    heartbeat += "\"data\":{\"ping\":" + IntegerToString(GetTickCount()) + "}";
    heartbeat += "}";
    
    SendSocketMessage(heartbeat);
}

//+------------------------------------------------------------------+
//| Trimitere mesaj inițial                                         |
//+------------------------------------------------------------------+
void SendInitMessage()
{
    string init = "{";
    init += "\"type\":\"ROBOT_INIT\",";
    init += "\"timestamp\":\"" + TimeToString(TimeCurrent()) + "\",";
    init += "\"data\":{";
    init += "\"symbol\":\"" + _Symbol + "\",";
    init += "\"timeframe\":\"" + EnumToString(_Period) + "\",";
    init += "\"version\":\"2.0\",";
    init += "\"ml_enabled\":" + (UseMachineLearning ? "true" : "false");
    init += "}";
    init += "}";
    
    SendSocketMessage(init);
}

//+------------------------------------------------------------------+
//| Trimitere răspuns la comandă                                    |
//+------------------------------------------------------------------+
void SendCommandResponse(string command, string status)
{
    string response = "{";
    response += "\"type\":\"COMMAND_RESPONSE\",";
    response += "\"timestamp\":\"" + TimeToString(TimeCurrent()) + "\",";
    response += "\"data\":{";
    response += "\"command\":\"" + command + "\",";
    response += "\"status\":\"" + status + "\"";
    response += "}";
    response += "}";
    
    SendSocketMessage(response);
}

//+------------------------------------------------------------------+
//| Trimitere alertă de urgență                                     |
//+------------------------------------------------------------------+
void SendEmergencyAlert()
{
    string alert = "{";
    alert += "\"type\":\"EMERGENCY_ALERT\",";
    alert += "\"timestamp\":\"" + TimeToString(TimeCurrent()) + "\",";
    alert += "\"data\":{";
    alert += "\"message\":\"Oprire de urgență activată!\",";
    alert += "\"account_balance\":" + DoubleToString(AccountInfoDouble(ACCOUNT_BALANCE), 2) + ",";
    alert += "\"daily_pnl\":" + DoubleToString(profitulZilei, 2);
    alert += "}";
    alert += "}";
    
    SendSocketMessage(alert);
}

//+------------------------------------------------------------------+
//| Trimitere mesaj deconectare                                     |
//+------------------------------------------------------------------+
void SendDisconnectMessage()
{
    string disconnect = "{";
    disconnect += "\"type\":\"ROBOT_DISCONNECT\",";
    disconnect += "\"timestamp\":\"" + TimeToString(TimeCurrent()) + "\",";
    disconnect += "\"data\":{\"reason\":\"Expert Advisor stopped\"}";
    disconnect += "}";
    
    SendSocketMessage(disconnect);
}

//+------------------------------------------------------------------+
//| Funcții auxiliare pentru ML Features                           |
//+------------------------------------------------------------------+
bool CalculateHigherHighs()
{
    if(Bars(_Symbol, PERIOD_CURRENT) < 5) return false;
    
    for(int i = 1; i <= 3; i++) {
        if(iHigh(_Symbol, PERIOD_CURRENT, i) <= iHigh(_Symbol, PERIOD_CURRENT, i + 1)) {
            return false;
        }
    }
    return true;
}

bool CalculateLowerLows()
{
    if(Bars(_Symbol, PERIOD_CURRENT) < 5) return false;
    
    for(int i = 1; i <= 3; i++) {
        if(iLow(_Symbol, PERIOD_CURRENT, i) >= iLow(_Symbol, PERIOD_CURRENT, i + 1)) {
            return false;
        }
    }
    return true;
}

double CalculateDistanceToSupport()
{
    double currentPrice = SymbolInfoDouble(_Symbol, SYMBOL_BID);
    double support = currentPrice;
    
    // Găsește minimul din ultimele 20 de bare
    for(int i = 1; i <= 20; i++) {
        double low = iLow(_Symbol, PERIOD_CURRENT, i);
        if(low < support) support = low;
    }
    
    return (currentPrice - support) / currentPrice;
}

double CalculateDistanceToResistance()
{
    double currentPrice = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
    double resistance = currentPrice;
    
    // Găsește maximul din ultimele 20 de bare
    for(int i = 1; i <= 20; i++) {
        double high = iHigh(_Symbol, PERIOD_CURRENT, i);
        if(high > resistance) resistance = high;
    }
    
    return (resistance - currentPrice) / currentPrice;
}

bool IsDoji()
{
    double open = iOpen(_Symbol, PERIOD_CURRENT, 0);
    double close = iClose(_Symbol, PERIOD_CURRENT, 0);
    double high = iHigh(_Symbol, PERIOD_CURRENT, 0);
    double low = iLow(_Symbol, PERIOD_CURRENT, 0);
    
    double bodySize = MathAbs(close - open);
    double totalSize = high - low;
    
    return (totalSize > 0 && bodySize / totalSize < 0.1);
}

bool IsHammer()
{
    double open = iOpen(_Symbol, PERIOD_CURRENT, 0);
    double close = iClose(_Symbol, PERIOD_CURRENT, 0);
    double high = iHigh(_Symbol, PERIOD_CURRENT, 0);
    double low = iLow(_Symbol, PERIOD_CURRENT, 0);
    
    double bodySize = MathAbs(close - open);
    double lowerShadow = MathMin(open, close) - low;
    double upperShadow = high - MathMax(open, close);
    
    return (lowerShadow > bodySize * 2 && upperShadow < bodySize * 0.5);
}

double CalculateEngulfingPattern()
{
    if(Bars(_Symbol, PERIOD_CURRENT) < 2) return 0.0;
    
    double open0 = iOpen(_Symbol, PERIOD_CURRENT, 0);
    double close0 = iClose(_Symbol, PERIOD_CURRENT, 0);
    double open1 = iOpen(_Symbol, PERIOD_CURRENT, 1);
    double close1 = iClose(_Symbol, PERIOD_CURRENT, 1);
    
    bool current_bull = close0 > open0;
    bool previous_bull = close1 > open1;
    
    // Bullish engulfing
    if(current_bull && !previous_bull && open0 < close1 && close0 > open1) {
        return 1.0;
    }
    
    // Bearish engulfing
    if(!current_bull && previous_bull && open0 > close1 && close0 < open1) {
        return -1.0;
    }
    
    return 0.0;
}

//+------------------------------------------------------------------+
//| Funcții existente (adaptate)                                    |
//+------------------------------------------------------------------+
bool VerificareConditiiTrading()
{
    // Implementarea existentă din RobotTrading.mq5
    MqlDateTime dt;
    TimeToStruct(TimeCurrent(), dt);
    
    if(dt.hour < 8 || dt.hour >= 22) return false;
    
    if(profitulZilei <= -PierdereMazimaZi * AccountInfoDouble(ACCOUNT_BALANCE) / 100) {
        Print("Pierdere maximă zilnică atinsă: ", profitulZilei);
        return false;
    }
    
    double spread = SymbolInfoInteger(_Symbol, SYMBOL_SPREAD) * _Point;
    if(spread > StopLoss_Puncte * _Point * 0.3) return false;
    
    return true;
}

bool ObtineneDateIndicatori()
{
    if(CopyBuffer(handle_MA_Rapida, 0, 0, 3, ma_rapida) < 3) return false;
    if(CopyBuffer(handle_MA_Lenta, 0, 0, 3, ma_lenta) < 3) return false;
    if(CopyBuffer(handle_RSI, 0, 0, 3, rsi) < 3) return false;
    if(CopyBuffer(handle_ATR, 0, 0, 3, atr) < 3) return false;
    if(CopyBuffer(handle_MACD, 0, 0, 3, macd_main) < 3) return false;
    if(CopyBuffer(handle_MACD, 1, 0, 3, macd_signal) < 3) return false;
    
    return true;
}

void ExecutareOrdine(int tipOrdine)
{
    // Implementarea existentă din RobotTrading.mq5 (adaptată)
    if(PositionsTotal() > 0) {
        Print("Există deja poziții deschise");
        return;
    }
    
    double lot = CalculareDimensiuneLot(RiscPerTrade, StopLoss_Puncte);
    lot = NormalizareDouble(lot, 2);
    
    if(lot < LotMinim) lot = LotMinim;
    if(lot > LotMaxim) lot = LotMaxim;
    
    double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
    double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
    double point = _Point;
    
    MqlTradeRequest request = {};
    MqlTradeResult result = {};
    
    if(tipOrdine == 1) // BUY
    {
        request.action = TRADE_ACTION_DEAL;
        request.type = ORDER_TYPE_BUY;
        request.symbol = _Symbol;
        request.volume = lot;
        request.price = ask;
        request.sl = ask - StopLoss_Puncte * point;
        request.tp = ask + TakeProfit_Puncte * point;
        request.comment = UseMachineLearning ? "Robot BUY+ML" : "Robot BUY";
        request.magic = 123456;
        
        if(OrderSend(request, result)) {
            Print("✅ Ordine BUY executată cu succes! Ticket: ", result.order);
            SendTradeNotification("BUY", lot, ask);
        }
    }
    else if(tipOrdine == -1) // SELL
    {
        request.action = TRADE_ACTION_DEAL;
        request.type = ORDER_TYPE_SELL;
        request.symbol = _Symbol;
        request.volume = lot;
        request.price = bid;
        request.sl = bid + StopLoss_Puncte * point;
        request.tp = bid - TakeProfit_Puncte * point;
        request.comment = UseMachineLearning ? "Robot SELL+ML" : "Robot SELL";
        request.magic = 123456;
        
        if(OrderSend(request, result)) {
            Print("✅ Ordine SELL executată cu succes! Ticket: ", result.order);
            SendTradeNotification("SELL", lot, bid);
        }
    }
}

void SendTradeNotification(string type, double volume, double price)
{
    if(!socketConnected) return;
    
    string notification = "{";
    notification += "\"type\":\"TRADE_EXECUTED\",";
    notification += "\"timestamp\":\"" + TimeToString(TimeCurrent()) + "\",";
    notification += "\"data\":{";
    notification += "\"trade_type\":\"" + type + "\",";
    notification += "\"volume\":" + DoubleToString(volume, 2) + ",";
    notification += "\"price\":" + DoubleToString(price, 5) + ",";
    notification += "\"ml_used\":" + (UseMachineLearning ? "true" : "false");
    if(UseMachineLearning) {
        notification += ",\"ml_prediction\":\"" + mlPrediction + "\",";
        notification += "\"ml_confidence\":" + DoubleToString(mlConfidence, 4);
    }
    notification += "}";
    notification += "}";
    
    SendSocketMessage(notification);
}

void ActualizeazaTrailingStop()
{
    // Implementarea existentă din RobotTrading.mq5
    for(int i = 0; i < PositionsTotal(); i++) {
        if(PositionSelectByIndex(i)) {
            if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;
            if(PositionGetInteger(POSITION_MAGIC) != 123456) continue;
            
            double puncte_trailing = TrailingStop_Puncte * _Point;
            ulong ticket = PositionGetInteger(POSITION_TICKET);
            double pret_curent = (PositionGetInteger(POSITION_TYPE) == POSITION_TYPE_BUY) ? 
                                SymbolInfoDouble(_Symbol, SYMBOL_BID) : 
                                SymbolInfoDouble(_Symbol, SYMBOL_ASK);
            double sl_curent = PositionGetDouble(POSITION_SL);
            
            if(PositionGetInteger(POSITION_TYPE) == POSITION_TYPE_BUY) {
                double sl_nou = pret_curent - puncte_trailing;
                if(sl_nou > sl_curent) {
                    ModificaPozitie(ticket, sl_nou, PositionGetDouble(POSITION_TP));
                }
            }
            else {
                double sl_nou = pret_curent + puncte_trailing;
                if((sl_curent == 0 || sl_nou < sl_curent)) {
                    ModificaPozitie(ticket, sl_nou, PositionGetDouble(POSITION_TP));
                }
            }
        }
    }
}

bool ModificaPozitie(ulong ticket, double sl, double tp)
{
    MqlTradeRequest request = {};
    MqlTradeResult result = {};
    
    request.action = TRADE_ACTION_SLTP;
    request.position = ticket;
    request.sl = NormalizareDouble(sl, _Digits);
    request.tp = NormalizareDouble(tp, _Digits);
    
    return OrderSend(request, result);
}

void ResetProfitZilnic()
{
    // Implementarea existentă din RobotTrading.mq5
    static datetime lastReset = 0;
    MqlDateTime dt;
    TimeToStruct(TimeCurrent(), dt);
    
    if(lastReset == 0 || TimeDay(TimeCurrent()) != TimeDay(lastReset)) {
        profitulZilei = 0.0;
        lastReset = TimeCurrent();
        
        // Calculare profit zilnic curent
        for(int i = 0; i < PositionsTotal(); i++) {
            if(PositionSelectByIndex(i)) {
                if(PositionGetString(POSITION_SYMBOL) == _Symbol && 
                   PositionGetInteger(POSITION_MAGIC) == 123456) {
                    profitulZilei += PositionGetDouble(POSITION_PROFIT);
                }
            }
        }
    }
}

void AfisareInformatii()
{
    static datetime ultimaAfisare = 0;
    if(TimeCurrent() - ultimaAfisare < 60) return;
    ultimaAfisare = TimeCurrent();
    
    string socketStatus = socketConnected ? "CONECTAT" : "DECONECTAT";
    if(!EnableSocket) socketStatus = "DEZACTIVAT";
    
    Comment(
        "=== ROBOT TRADING MT5 + ML + SOCKET ===\n",
        "Stare Robot: ", (ActivareRobot ? "ACTIV" : "INACTIV"), "\n",
        "Socket: ", socketStatus, "\n",
        "ML Activat: ", (UseMachineLearning ? "DA" : "NU"), "\n",
        "ML Predicție: ", mlPrediction, " (", DoubleToString(mlConfidence * 100, 1), "%)\n",
        "Simbol: ", _Symbol, "\n",
        "Spread: ", SymbolInfoInteger(_Symbol, SYMBOL_SPREAD), "\n",
        "MA Rapidă: ", DoubleToString(ma_rapida[0], _Digits), "\n",
        "MA Lentă: ", DoubleToString(ma_lenta[0], _Digits), "\n",
        "RSI: ", DoubleToString(rsi[0], 2), "\n",
        "Poziții: ", PositionsTotal(), "\n",
        "Profit zilnic: ", DoubleToString(profitulZilei, 2), " ", AccountInfoString(ACCOUNT_CURRENCY), "\n",
        "Reconectări: ", reconnectAttempts, "\n",
        "Server: ", WebSocketServer, ":", WebSocketPort
    );
}