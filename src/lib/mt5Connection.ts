// Conexiune WebSocket cu MetaTrader 5
// Gestionează comunicarea bidirectională cu robotul MT5

import { RobotSettings } from "@/types/trading";

export interface MT5Message {
  type: 'HEARTBEAT' | 'ACCOUNT_INFO' | 'POSITIONS' | 'TRADE_RESULT' | 'PRICE_DATA' | 
        'SETTINGS_UPDATE' | 'COMMAND' | 'ERROR' | 'INDICATORS' | 'NEWS';
  timestamp: string;
  data: any;
  messageId?: string;
}

export interface MT5Command {
  action: 'START_ROBOT' | 'STOP_ROBOT' | 'CLOSE_POSITION' | 'CLOSE_ALL' | 
          'UPDATE_SETTINGS' | 'GET_STATUS' | 'EMERGENCY_STOP' | 'BACKTEST';
  parameters?: any;
  commandId: string;
}

export interface ConnectionStatus {
  connected: boolean;
  lastHeartbeat: Date | null;
  serverName: string;
  ping: number;
  reconnectAttempts: number;
  dataReceived: number;
}

export class MT5Connection {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private heartbeatTimer: number | null = null;
  private pingTimer: number | null = null;
  
  private status: ConnectionStatus = {
    connected: false,
    lastHeartbeat: null,
    serverName: '',
    ping: 0,
    reconnectAttempts: 0,
    dataReceived: 0
  };

  private listeners: Map<string, Function[]> = new Map();
  private commandCallbacks: Map<string, { resolve: Function; reject: Function; timeout: number }> = new Map();
  
  private config = {
    serverUrl: 'ws://localhost:8080',
    reconnectInterval: 5000,
    heartbeatInterval: 30000,
    commandTimeout: 10000,
    maxReconnectAttempts: 10
  };

  constructor(serverUrl?: string) {
    if (serverUrl) {
      this.config.serverUrl = serverUrl;
    }
  }

  // Conectare la server MT5
  async connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        console.log('🔌 Conectare la MT5 server:', this.config.serverUrl);
        
        this.ws = new WebSocket(this.config.serverUrl);
        
        this.ws.onopen = () => {
          console.log('✅ Conexiune MT5 stabilită');
          this.status.connected = true;
          this.status.reconnectAttempts = 0;
          this.startHeartbeat();
          this.startPingMonitoring();
          resolve();
        };

        this.ws.onmessage = (event) => {
          this.handleMessage(event.data);
        };

        this.ws.onclose = (event) => {
          console.log('❌ Conexiune MT5 închisă:', event.code, event.reason);
          this.status.connected = false;
          this.stopTimers();
          this.scheduleReconnect();
        };

        this.ws.onerror = (error) => {
          console.error('🔥 Eroare conexiune MT5:', error);
          this.status.connected = false;
          reject(error);
        };

        // Timeout pentru conexiune
        setTimeout(() => {
          if (!this.status.connected) {
            reject(new Error('Timeout la conectarea MT5'));
          }
        }, 10000);

      } catch (error) {
        console.error('💥 Eroare la inițializarea conexiunii:', error);
        reject(error);
      }
    });
  }

  // Deconectare
  disconnect(): void {
    console.log('🔌 Deconectare de la MT5...');
    
    this.stopTimers();
    
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.close(1000, 'Deconectare inițiată de client');
    }
    
    this.ws = null;
    this.status.connected = false;
    
    // Curăță callback-urile pending
    for (const [, callback] of this.commandCallbacks) {
      window.clearTimeout(callback.timeout);
      callback.reject(new Error('Conexiune închisă'));
    }
    this.commandCallbacks.clear();
  }

  // Trimitere comandă la MT5
  async sendCommand(command: MT5Command): Promise<any> {
    if (!this.isConnected()) {
      throw new Error('Nu există conexiune la MT5');
    }

    return new Promise((resolve, reject) => {
      const commandId = this.generateId();
      const message: MT5Message = {
        type: 'COMMAND',
        timestamp: new Date().toISOString(),
        data: { ...command, commandId },
        messageId: commandId
      };

      // Timeout pentru comanda
      const timeout = window.setTimeout(() => {
        this.commandCallbacks.delete(commandId);
        reject(new Error(`Timeout pentru comanda ${command.action}`));
      }, this.config.commandTimeout);

      // Salvează callback-ul
      this.commandCallbacks.set(commandId, { resolve, reject, timeout });

      // Trimite comanda
      this.sendMessage(message);
    });
  }

  // Trimitere mesaj generic
  private sendMessage(message: MT5Message): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      throw new Error('WebSocket nu este conectat');
    }

    const jsonMessage = JSON.stringify(message);
    this.ws.send(jsonMessage);
  }

  // Gestionare mesaje primite
  private handleMessage(data: string): void {
    try {
      const message: MT5Message = JSON.parse(data);
      this.status.dataReceived++;
      this.status.lastHeartbeat = new Date();

      // Actualizează ping-ul pentru heartbeat
      if (message.type === 'HEARTBEAT') {
        this.updatePing(message);
        return;
      }

      // Gestionează răspunsurile la comenzi
      if (message.messageId && this.commandCallbacks.has(message.messageId)) {
        const callback = this.commandCallbacks.get(message.messageId)!;
        window.clearTimeout(callback.timeout);
        this.commandCallbacks.delete(message.messageId);

        if (message.type === 'ERROR') {
          callback.reject(new Error(message.data.error || 'Eroare necunoscută'));
        } else {
          callback.resolve(message.data);
        }
        return;
      }

      // Distribuie mesajul la listenerii înregistrați
      this.emit(message.type, message.data);

    } catch (error) {
      console.error('❌ Eroare la procesarea mesajului MT5:', error);
    }
  }

  // Înregistrare listener pentru evenimente
  on(eventType: string, callback: Function): void {
    if (!this.listeners.has(eventType)) {
      this.listeners.set(eventType, []);
    }
    this.listeners.get(eventType)!.push(callback);
  }

  // Eliminare listener
  off(eventType: string, callback: Function): void {
    if (this.listeners.has(eventType)) {
      const callbacks = this.listeners.get(eventType)!;
      const index = callbacks.indexOf(callback);
      if (index > -1) {
        callbacks.splice(index, 1);
      }
    }
  }

  // Emitere eveniment către listeneri
  private emit(eventType: string, data: any): void {
    if (this.listeners.has(eventType)) {
      for (const callback of this.listeners.get(eventType)!) {
        try {
          callback(data);
        } catch (error) {
          console.error(`❌ Eroare în listener ${eventType}:`, error);
        }
      }
    }
  }

  // Verificare stare conexiune
  isConnected(): boolean {
    return this.status.connected && 
           this.ws !== null && 
           this.ws.readyState === WebSocket.OPEN;
  }

  // Obținere status conexiune local
  getConnectionStatus(): ConnectionStatus {
    return { ...this.status };
  }

  // Start heartbeat
  private startHeartbeat(): void {
    this.heartbeatTimer = window.setInterval(() => {
      if (this.isConnected()) {
        const heartbeat: MT5Message = {
          type: 'HEARTBEAT',
          timestamp: new Date().toISOString(),
          data: { ping: Date.now() }
        };
        this.sendMessage(heartbeat);
      }
    }, this.config.heartbeatInterval);
  }

  // Start ping monitoring
  private startPingMonitoring(): void {
    this.pingTimer = window.setInterval(() => {
      if (this.status.lastHeartbeat) {
        const timeSinceHeartbeat = Date.now() - this.status.lastHeartbeat.getTime();
        if (timeSinceHeartbeat > this.config.heartbeatInterval * 2) {
          console.log('⚠️ MT5 heartbeat întârziat, posibilă problemă de conexiune');
          this.scheduleReconnect();
        }
      }
    }, this.config.heartbeatInterval);
  }

  // Oprire timere
  private stopTimers(): void {
    if (this.heartbeatTimer) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    
    if (this.pingTimer) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    
    if (this.reconnectTimer) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  // Programare reconectare
  private scheduleReconnect(): void {
    if (this.status.reconnectAttempts >= this.config.maxReconnectAttempts) {
      console.error('💀 Numărul maxim de încercări de reconectare a fost atins');
      this.emit('MAX_RECONNECTS_REACHED', { attempts: this.status.reconnectAttempts });
      return;
    }

    if (this.reconnectTimer) return; // Reconectarea este deja programată

    this.status.reconnectAttempts++;
    console.log(`🔄 Reconectare programată în ${this.config.reconnectInterval}ms (încercarea ${this.status.reconnectAttempts})`);

    this.reconnectTimer = window.setTimeout(async () => {
      this.reconnectTimer = null;
      try {
        await this.connect();
      } catch (error) {
        console.error('❌ Reconectarea a eșuat:', error);
        this.scheduleReconnect();
      }
    }, this.config.reconnectInterval);
  }

  // Actualizare ping
  private updatePing(message: MT5Message): void {
    if (message.data && message.data.ping) {
      this.status.ping = Date.now() - message.data.ping;
    }
  }

  // Generare ID unic
  private generateId(): string {
    return `cmd_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Configurare conexiune
  setConfig(config: Partial<typeof this.config>): void {
    this.config = { ...this.config, ...config };
  }

  // Metode specifice pentru operațiuni trading
  async startRobot(settings?: Partial<RobotSettings>): Promise<any> {
    return this.sendCommand({
      action: 'START_ROBOT',
      parameters: settings,
      commandId: this.generateId()
    });
  }

  async stopRobot(): Promise<any> {
    return this.sendCommand({
      action: 'STOP_ROBOT',
      commandId: this.generateId()
    });
  }

  async closePosition(ticket: number): Promise<any> {
    return this.sendCommand({
      action: 'CLOSE_POSITION',
      parameters: { ticket },
      commandId: this.generateId()
    });
  }

  async closeAllPositions(): Promise<any> {
    return this.sendCommand({
      action: 'CLOSE_ALL',
      commandId: this.generateId()
    });
  }

  async updateSettings(settings: Partial<RobotSettings>): Promise<any> {
    return this.sendCommand({
      action: 'UPDATE_SETTINGS',
      parameters: settings,
      commandId: this.generateId()
    });
  }

  async getRobotStatus(): Promise<any> {
    return this.sendCommand({
      action: 'GET_STATUS',
      commandId: this.generateId()
    });
  }

  async emergencyStop(): Promise<any> {
    return this.sendCommand({
      action: 'EMERGENCY_STOP',
      commandId: this.generateId()
    });
  }

  async runBacktest(parameters: any): Promise<any> {
    return this.sendCommand({
      action: 'BACKTEST',
      parameters,
      commandId: this.generateId()
    });
  }
}

// Clasa pentru management conexiuni multiple
export class MT5ConnectionManager {
  private connections: Map<string, MT5Connection> = new Map();
  private activeConnection: string | null = null;

  // Adăugare conexiune nouă
  addConnection(name: string, serverUrl: string): MT5Connection {
    const connection = new MT5Connection(serverUrl);
    this.connections.set(name, connection);
    
    // Setează prima conexiune ca activă
    if (!this.activeConnection) {
      this.activeConnection = name;
    }
    
    return connection;
  }

  // Obținere conexiune activă
  getActiveConnection(): MT5Connection | null {
    if (this.activeConnection && this.connections.has(this.activeConnection)) {
      return this.connections.get(this.activeConnection)!;
    }
    return null;
  }

  // Setare conexiune activă
  setActiveConnection(name: string): boolean {
    if (this.connections.has(name)) {
      this.activeConnection = name;
      return true;
    }
    return false;
  }

  // Obținere toate conexiunile
  getAllConnections(): Map<string, MT5Connection> {
    return new Map(this.connections);
  }

  // Eliminare conexiune
  removeConnection(name: string): boolean {
    const connection = this.connections.get(name);
    if (connection) {
      connection.disconnect();
      this.connections.delete(name);
      
      if (this.activeConnection === name) {
        // Setează prima conexiune disponibilă ca activă
        const firstConnection = this.connections.keys().next().value;
        this.activeConnection = firstConnection || null;
      }
      
      return true;
    }
    return false;
  }

  // Conectare la toate serverele
  async connectAll(): Promise<void> {
    const promises = Array.from(this.connections.values()).map(conn => 
      conn.connect().catch(error => {
        console.error('Eroare la conectare:', error);
        return error;
      })
    );
    
    await Promise.all(promises.map(p => p.catch(e => e)));
  }

  // Deconectare de la toate serverele
  disconnectAll(): void {
    for (const connection of this.connections.values()) {
      connection.disconnect();
    }
  }
}

// Export instanță globală
export const mt5Connection = new MT5Connection();
export const connectionManager = new MT5ConnectionManager();