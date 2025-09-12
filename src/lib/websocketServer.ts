// WebSocket Server pentru comunicarea cu MT5
// Rulează în backend și facilitează comunicarea bidirectională

import { WebSocketServer } from 'ws';
import http from 'http';
import { MLFeatures, MLPrediction, mlPredictor } from './mlPredictor';
import { TradingData } from '@/types/trading';

interface MT5WebSocketMessage {
  type: string;
  timestamp: string;
  data: any;
  messageId?: string;
}

interface ConnectedClient {
  id: string;
  ws: any;
  lastHeartbeat: Date;
  isAlive: boolean;
  userAgent: string;
  clientType: 'MT5' | 'DASHBOARD' | 'UNKNOWN';
  accountInfo?: any;
}

export class MT5WebSocketServer {
  private server: http.Server | null = null;
  private wss: WebSocketServer | null = null;
  private clients: Map<string, ConnectedClient> = new Map();
  private port: number = 8080;
  private isRunning: boolean = false;
  
  // Cache pentru date
  private latestTradingData: TradingData | null = null;
  private mlPredictions: Map<string, MLPrediction> = new Map();
  
  // Statistici
  private stats = {
    messagesReceived: 0,
    messagesSent: 0,
    connectionsTotal: 0,
    mlRequestsProcessed: 0,
    commandsExecuted: 0
  };

  constructor(port: number = 8080) {
    this.port = port;
  }

  // Pornire server
  async start(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        // Creare server HTTP
        this.server = http.createServer();
        
        // Creare WebSocket server
        this.wss = new WebSocketServer({ 
          server: this.server,
          clientTracking: true
        });

        // Configurare evenimente WebSocket
        this.wss.on('connection', (ws, req) => {
          this.handleConnection(ws, req);
        });

        // Pornire server HTTP
        this.server.listen(this.port, () => {
          this.isRunning = true;
          console.log(`🚀 WebSocket Server pornit pe portul ${this.port}`);
          console.log(`📡 Așteptând conexiuni de la MT5 și Dashboard...`);
          
          // Start monitoring și cleanup
          this.startHeartbeatMonitoring();
          
          resolve();
        });

        this.server.on('error', (error) => {
          console.error('❌ Eroare server WebSocket:', error);
          reject(error);
        });

      } catch (error) {
        console.error('💥 Eroare la pornirea serverului:', error);
        reject(error);
      }
    });
  }

  // Oprire server
  async stop(): Promise<void> {
    return new Promise((resolve) => {
      console.log('⏹️ Oprire WebSocket Server...');
      
      this.isRunning = false;
      
      // Închide toate conexiunile
      for (const [clientId, client] of this.clients) {
        this.sendToClient(clientId, {
          type: 'SERVER_SHUTDOWN',
          timestamp: new Date().toISOString(),
          data: { message: 'Server se închide' }
        });
        
        client.ws.close(1000, 'Server shutdown');
      }
      
      // Închide serverul WebSocket
      if (this.wss) {
        this.wss.close(() => {
          console.log('✅ WebSocket Server închis');
          
          // Închide serverul HTTP
          if (this.server) {
            this.server.close(() => {
              console.log('✅ HTTP Server închis');
              resolve();
            });
          } else {
            resolve();
          }
        });
      } else {
        resolve();
      }
    });
  }

  // Gestionare conexiune nouă
  private handleConnection(ws: any, req: http.IncomingMessage): void {
    const clientId = this.generateClientId();
    const userAgent = req.headers['user-agent'] || 'Unknown';
    const clientType = this.detectClientType(userAgent);
    
    console.log(`🔗 Conexiune nouă: ${clientId} (${clientType})`);
    
    const client: ConnectedClient = {
      id: clientId,
      ws: ws,
      lastHeartbeat: new Date(),
      isAlive: true,
      userAgent,
      clientType
    };
    
    this.clients.set(clientId, client);
    this.stats.connectionsTotal++;
    
    // Evenimente WebSocket pentru client
    ws.on('message', (data: any) => {
      this.handleMessage(clientId, data.toString());
    });
    
    ws.on('close', (code: number, reason: string) => {
      console.log(`❌ Client deconectat: ${clientId} (${code}: ${reason})`);
      this.clients.delete(clientId);
    });
    
    ws.on('error', (error: Error) => {
      console.error(`🔥 Eroare client ${clientId}:`, error);
      this.clients.delete(clientId);
    });
    
    ws.on('pong', () => {
      if (this.clients.has(clientId)) {
        this.clients.get(clientId)!.isAlive = true;
        this.clients.get(clientId)!.lastHeartbeat = new Date();
      }
    });
    
    // Trimite mesaj de bun venit
    this.sendToClient(clientId, {
      type: 'WELCOME',
      timestamp: new Date().toISOString(),
      data: { 
        clientId, 
        serverVersion: '2.0',
        features: ['ML_PREDICTIONS', 'REAL_TIME_DATA', 'COMMAND_EXECUTION']
      }
    });
  }

  // Procesare mesaj primit
  private handleMessage(clientId: string, message: string): void {
    try {
      const msg: MT5WebSocketMessage = JSON.parse(message);
      this.stats.messagesReceived++;
      
      console.log(`📨 Mesaj de la ${clientId}: ${msg.type}`);
      
      // Actualizează heartbeat
      if (this.clients.has(clientId)) {
        this.clients.get(clientId)!.lastHeartbeat = new Date();
      }
      
      // Procesează tipul de mesaj
      switch (msg.type) {
        case 'HEARTBEAT':
          this.handleHeartbeat(clientId, msg);
          break;
          
        case 'ROBOT_INIT':
          this.handleRobotInit(clientId, msg);
          break;
          
        case 'TRADING_DATA':
          this.handleTradingData(clientId, msg);
          break;
          
        case 'ML_REQUEST':
          this.handleMLRequest(clientId, msg);
          break;
          
        case 'COMMAND':
          this.handleCommand(clientId, msg);
          break;
          
        case 'TRADE_EXECUTED':
          this.handleTradeExecuted(clientId, msg);
          break;
          
        case 'EMERGENCY_ALERT':
          this.handleEmergencyAlert(clientId, msg);
          break;
          
        default:
          console.log(`⚠️ Tip de mesaj necunoscut: ${msg.type}`);
      }
      
    } catch (error) {
      console.error(`❌ Eroare la procesarea mesajului de la ${clientId}:`, error);
      
      this.sendToClient(clientId, {
        type: 'ERROR',
        timestamp: new Date().toISOString(),
        data: { error: 'Mesaj invalid sau eroare de procesare' }
      });
    }
  }

  // Heartbeat
  private handleHeartbeat(clientId: string, _msg: MT5WebSocketMessage): void {
    const client = this.clients.get(clientId);
    if (!client) return;
    
    client.isAlive = true;
    client.lastHeartbeat = new Date();
    
    // Răspunde la heartbeat
    this.sendToClient(clientId, {
      type: 'HEARTBEAT',
      timestamp: new Date().toISOString(),
      data: { 
        pong: Date.now(),
        serverTime: new Date().toISOString()
      }
    });
  }

  // Inițializare robot
  private handleRobotInit(clientId: string, msg: MT5WebSocketMessage): void {
    const client = this.clients.get(clientId);
    if (!client) return;
    
    client.clientType = 'MT5';
    client.accountInfo = msg.data;
    
    console.log(`🤖 Robot MT5 inițializat: ${msg.data.symbol} (${msg.data.timeframe})`);
    
    // Notifică dashboard-urile
    this.broadcastToDashboards({
      type: 'ROBOT_CONNECTED',
      timestamp: new Date().toISOString(),
      data: {
        clientId,
        robotInfo: msg.data
      }
    });
  }

  // Date de trading
  private handleTradingData(_clientId: string, msg: MT5WebSocketMessage): void {
    // Salvează datele pentru cache
    this.latestTradingData = this.convertToTradingData(msg.data);
    
    // Broadcast către toate dashboard-urile
    this.broadcastToDashboards({
      type: 'TRADING_DATA_UPDATE',
      timestamp: new Date().toISOString(),
      data: this.latestTradingData
    });
  }

  // Request ML
  private async handleMLRequest(clientId: string, msg: MT5WebSocketMessage): Promise<void> {
    try {
      const features = this.convertToMLFeatures(msg.data.features);
      const prediction = mlPredictor.predict(features);
      
      // Salvează predicția în cache
      this.mlPredictions.set(msg.data.symbol, prediction);
      this.stats.mlRequestsProcessed++;
      
      console.log(`🧠 ML Predicție: ${prediction.direction} (${(prediction.confidence * 100).toFixed(1)}%)`);
      
      // Trimite predicția către MT5
      this.sendToClient(clientId, {
        type: 'ML_PREDICTION',
        timestamp: new Date().toISOString(),
        messageId: msg.messageId,
        data: {
          symbol: msg.data.symbol,
          prediction: prediction.direction,
          confidence: prediction.confidence,
          probability_up: prediction.probability_up,
          probability_down: prediction.probability_down,
          expected_return: prediction.expected_return,
          risk_score: prediction.risk_score,
          hold_time: prediction.hold_time,
          features_importance: prediction.features_importance
        }
      });
      
      // Notifică dashboard-urile de noua predicție
      this.broadcastToDashboards({
        type: 'ML_PREDICTION_UPDATE',
        timestamp: new Date().toISOString(),
        data: {
          symbol: msg.data.symbol,
          prediction
        }
      });
      
    } catch (error) {
      console.error('❌ Eroare la procesarea ML request:', error);
      
      this.sendToClient(clientId, {
        type: 'ERROR',
        timestamp: new Date().toISOString(),
        messageId: msg.messageId,
        data: { error: 'Eroare la procesarea ML request' }
      });
    }
  }

  // Gestionare comandă
  private handleCommand(clientId: string, msg: MT5WebSocketMessage): void {
    console.log(`⚡ Comandă primită de la dashboard: ${msg.data.action}`);
    this.stats.commandsExecuted++;
    
    // Găsește clientul MT5 și trimite comanda
    const mt5Client = this.findMT5Client();
    
    if (mt5Client) {
      this.sendToClient(mt5Client, {
        type: 'COMMAND',
        timestamp: new Date().toISOString(),
        messageId: msg.messageId,
        data: msg.data
      });
    } else {
      // Nu există client MT5 conectat
      this.sendToClient(clientId, {
        type: 'ERROR',
        timestamp: new Date().toISOString(),
        messageId: msg.messageId,
        data: { error: 'Nu există robot MT5 conectat' }
      });
    }
  }

  // Trade executat
  private handleTradeExecuted(_clientId: string, msg: MT5WebSocketMessage): void {
    console.log(`💹 Trade executat: ${msg.data.trade_type} ${msg.data.volume} @ ${msg.data.price}`);
    
    // Notifică dashboard-urile
    this.broadcastToDashboards({
      type: 'TRADE_NOTIFICATION',
      timestamp: new Date().toISOString(),
      data: msg.data
    });
  }

  // Alertă de urgență
  private handleEmergencyAlert(_clientId: string, msg: MT5WebSocketMessage): void {
    console.log(`🆘 ALERTĂ DE URGENȚĂ: ${msg.data.message}`);
    
    // Notifică toate clientele
    this.broadcastToAll({
      type: 'EMERGENCY_ALERT',
      timestamp: new Date().toISOString(),
      data: msg.data
    });
  }

  // Utilitare pentru trimitere mesaje
  private sendToClient(clientId: string, message: MT5WebSocketMessage): boolean {
    const client = this.clients.get(clientId);
    
    if (!client || client.ws.readyState !== 1) { // 1 = OPEN
      return false;
    }
    
    try {
      client.ws.send(JSON.stringify(message));
      this.stats.messagesSent++;
      return true;
    } catch (error) {
      console.error(`❌ Eroare la trimiterea mesajului către ${clientId}:`, error);
      return false;
    }
  }

  private broadcastToDashboards(message: MT5WebSocketMessage): void {
    for (const [clientId, client] of this.clients) {
      if (client.clientType === 'DASHBOARD') {
        this.sendToClient(clientId, message);
      }
    }
  }

  private broadcastToAll(message: MT5WebSocketMessage): void {
    for (const [clientId] of this.clients) {
      this.sendToClient(clientId, message);
    }
  }

  // Găsire client MT5
  private findMT5Client(): string | null {
    for (const [clientId, client] of this.clients) {
      if (client.clientType === 'MT5') {
        return clientId;
      }
    }
    return null;
  }

  // Convertire date
  private convertToMLFeatures(featuresArray: number[]): MLFeatures {
    // Mapează array-ul de features la structura MLFeatures
    if (featuresArray.length < 25) {
      throw new Error('Numărul insuficient de features pentru ML');
    }
    
    return {
      ma_fast: featuresArray[0] || 0,
      ma_slow: featuresArray[1] || 0,
      ma_crossover: featuresArray[2] || 0,
      rsi: featuresArray[3] || 50,
      rsi_overbought: featuresArray[4] || 0,
      rsi_oversold: featuresArray[5] || 0,
      rsi_divergence: featuresArray[6] || 0,
      macd_main: featuresArray[7] || 0,
      macd_signal: featuresArray[8] || 0,
      macd_histogram: featuresArray[9] || 0,
      macd_bullish: featuresArray[10] || 0,
      price_change: featuresArray[11] || 0,
      volatility: featuresArray[12] || 0,
      volume_ratio: featuresArray[13] || 1,
      hour_of_day: featuresArray[14] || 0,
      day_of_week: featuresArray[15] || 0,
      higher_highs: featuresArray[16] || 0,
      lower_lows: featuresArray[17] || 0,
      support_resistance: featuresArray[18] || 0,
      momentum_1: featuresArray[19] || 0,
      momentum_3: featuresArray[20] || 0,
      momentum_5: featuresArray[21] || 0,
      bb_position: featuresArray[22] || 0.5,
      bb_squeeze: featuresArray[23] || 0,
      doji: featuresArray[24] || 0,
      hammer: featuresArray[25] || 0,
      engulfing: featuresArray[26] || 0
    };
  }

  private convertToTradingData(data: any): TradingData {
    // Convertește datele MT5 în format TradingData
    // Această implementare ar trebui să fie completată pe baza structurii exacte a datelor MT5
    return data as TradingData;
  }

  // Monitoring și maintenance
  private startHeartbeatMonitoring(): void {
    const interval = setInterval(() => {
      if (!this.isRunning) {
        clearInterval(interval);
        return;
      }
      
      const now = new Date();
      const timeoutMs = 60000; // 1 minut timeout
      
      for (const [clientId, client] of this.clients) {
        const timeSinceHeartbeat = now.getTime() - client.lastHeartbeat.getTime();
        
        if (timeSinceHeartbeat > timeoutMs) {
          console.log(`⚠️ Client timeout: ${clientId} (${timeSinceHeartbeat}ms)`);
          client.ws.close(1000, 'Timeout');
          this.clients.delete(clientId);
        } else {
          // Ping client pentru a verifica conexiunea
          try {
            client.ws.ping();
          } catch (error) {
            console.error(`❌ Eroare la ping ${clientId}:`, error);
            this.clients.delete(clientId);
          }
        }
      }
      
    }, 30000); // Check la fiecare 30 de secunde
  }

  // Generare ID client
  private generateClientId(): string {
    return `client_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Detectare tip client
  private detectClientType(userAgent: string): 'MT5' | 'DASHBOARD' | 'UNKNOWN' {
    if (userAgent.toLowerCase().includes('metatrader') || userAgent.includes('Terminal')) {
      return 'MT5';
    } else if (userAgent.toLowerCase().includes('mozilla') || userAgent.includes('chrome')) {
      return 'DASHBOARD';
    }
    return 'UNKNOWN';
  }

  // Obținere statistici
  getStats() {
    return {
      ...this.stats,
      connectedClients: this.clients.size,
      mt5Clients: Array.from(this.clients.values()).filter(c => c.clientType === 'MT5').length,
      dashboardClients: Array.from(this.clients.values()).filter(c => c.clientType === 'DASHBOARD').length,
      isRunning: this.isRunning,
      port: this.port
    };
  }

  // Obținere ultimele date
  getLatestTradingData(): TradingData | null {
    return this.latestTradingData;
  }

  // Obținere predicții ML
  getMLPredictions(): Map<string, MLPrediction> {
    return this.mlPredictions;
  }

  // Obținere clienți conectați
  getConnectedClients(): ConnectedClient[] {
    return Array.from(this.clients.values());
  }
}

// Instanță globală pentru server
export const websocketServer = new MT5WebSocketServer(8080);