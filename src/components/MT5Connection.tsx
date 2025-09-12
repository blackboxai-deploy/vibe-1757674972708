"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";


interface ConnectionStatus {
  server_running: boolean;
  port: number;
  total_clients: number;
  mt5_clients: number;
  dashboard_clients: number;
}

interface MT5ConnectionStats {
  messages_received: number;
  messages_sent: number;
  connections_total: number;
  ml_requests_processed: number;
  commands_executed: number;
}

interface ConnectedClient {
  id: string;
  type: 'MT5' | 'DASHBOARD' | 'UNKNOWN';
  last_heartbeat: string;
  is_alive: boolean;
  user_agent: string;
}

interface MT5ConnectionData {
  connection: ConnectionStatus;
  statistics: MT5ConnectionStats;
  clients: ConnectedClient[];
  latest_trading_data: any;
  ml_predictions: any[];
}

export default function MT5Connection() {
  const [connectionData, setConnectionData] = useState<MT5ConnectionData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Funcția pentru obținerea statusului conexiunii
  const fetchConnectionStatus = async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      const response = await fetch('/api/mt5/connection');
      
      if (!response.ok) {
        throw new Error('Eroare la obținerea statusului conexiunii');
      }
      
      const data = await response.json();
      
      if (data.success) {
        setConnectionData(data);
        setLastUpdate(new Date());
      } else {
        throw new Error(data.error || 'Eroare necunoscută');
      }
      
    } catch (error: any) {
      console.error('Eroare connection status:', error);
      setError(error.message);
    } finally {
      setIsLoading(false);
    }
  };

  // Funcția pentru controlul serverului
  const controlServer = async (action: string) => {
    setIsLoading(true);
    setError(null);
    
    try {
      const response = await fetch('/api/mt5/connection', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ action })
      });
      
      const data = await response.json();
      
      if (data.success) {
        console.log(`✅ ${action} executat cu succes:`, data.message);
        // Actualizează statusul după comandă
        setTimeout(fetchConnectionStatus, 1000);
      } else {
        throw new Error(data.error || 'Eroare la executarea comenzii');
      }
      
    } catch (error: any) {
      console.error(`Eroare ${action}:`, error);
      setError(error.message);
    } finally {
      setIsLoading(false);
    }
  };

  // Auto-update la fiecare 10 secunde
  useEffect(() => {
    fetchConnectionStatus();
    
    const interval = setInterval(() => {
      fetchConnectionStatus();
    }, 10000);
    
    return () => clearInterval(interval);
  }, []);

  // Obține culoarea pentru status server
  const getServerStatusColor = (running: boolean) => {
    return running ? 'bg-green-600 text-green-100' : 'bg-red-600 text-red-100';
  };

  // Obține culoarea pentru tipul de client
  const getClientTypeColor = (type: string) => {
    switch (type) {
      case 'MT5': return 'bg-blue-600 text-blue-100';
      case 'DASHBOARD': return 'bg-purple-600 text-purple-100';
      default: return 'bg-gray-600 text-gray-100';
    }
  };

  return (
    <Card className="bg-gray-900/50 border-gray-700">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              🔌 Conexiune MT5
              {connectionData?.connection && (
                <Badge className={getServerStatusColor(connectionData.connection.server_running)}>
                  {connectionData.connection.server_running ? 'CONECTAT' : 'DECONECTAT'}
                </Badge>
              )}
            </CardTitle>
            <CardDescription>
              Status WebSocket Server și conexiuni active
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={fetchConnectionStatus}
              disabled={isLoading}
            >
              {isLoading ? 'Se încarcă...' : 'Refresh'}
            </Button>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        
        {/* Eroare */}
        {error && (
          <div className="p-3 bg-red-900/20 border border-red-700/50 rounded-lg">
            <div className="text-red-400 text-sm">⚠️ {error}</div>
          </div>
        )}

        {/* Status Server */}
        {connectionData?.connection && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Server Status */}
            <div className="text-center p-4 bg-gray-800/20 rounded-lg">
              <Badge className={getServerStatusColor(connectionData.connection.server_running) + ' text-lg px-3 py-1'}>
                {connectionData.connection.server_running ? 'ONLINE' : 'OFFLINE'}
              </Badge>
              <div className="text-xs text-gray-500 mt-2">WebSocket Server</div>
              <div className="text-sm font-mono text-blue-400 mt-1">
                Port: {connectionData.connection.port}
              </div>
            </div>
            
            {/* Total Clients */}
            <div className="text-center p-4 bg-gray-800/20 rounded-lg">
              <div className="text-2xl font-bold text-blue-400">
                {connectionData.connection.total_clients}
              </div>
              <div className="text-xs text-gray-500 mt-2">Clienți Conectați</div>
              <div className="text-xs text-gray-400 mt-1">
                MT5: {connectionData.connection.mt5_clients} | Dashboard: {connectionData.connection.dashboard_clients}
              </div>
            </div>
            
            {/* ML Requests */}
            <div className="text-center p-4 bg-gray-800/20 rounded-lg">
              <div className="text-2xl font-bold text-purple-400">
                {connectionData.statistics.ml_requests_processed}
              </div>
              <div className="text-xs text-gray-500 mt-2">Cereri ML Procesate</div>
              <div className="text-xs text-gray-400 mt-1">
                Comenzi: {connectionData.statistics.commands_executed}
              </div>
            </div>
          </div>
        )}

        {/* Controale Server */}
        <div className="space-y-3 border-t border-gray-700 pt-4">
          <div className="text-sm font-medium text-gray-300">Controale Server:</div>
          
          <div className="grid grid-cols-3 gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => controlServer('START_SERVER')}
              disabled={isLoading || (connectionData?.connection.server_running)}
              className="h-9 text-xs"
            >
              Start Server
            </Button>
            
            <Button
              variant="destructive"
              size="sm"
              onClick={() => controlServer('STOP_SERVER')}
              disabled={isLoading || (!connectionData?.connection.server_running)}
              className="h-9 text-xs"
            >
              Stop Server
            </Button>
            
            <Button
              variant="outline"
              size="sm"
              onClick={() => controlServer('RESTART_SERVER')}
              disabled={isLoading}
              className="h-9 text-xs"
            >
              Restart
            </Button>
          </div>
        </div>

        {/* Statistici Detaliate */}
        {connectionData?.statistics && (
          <div className="space-y-3 border-t border-gray-700 pt-4">
            <div className="text-sm font-medium text-gray-300">Statistici Trafic:</div>
            
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-gray-800/20 p-2 rounded">
                <div className="text-gray-500">Mesaje Primite:</div>
                <div className="font-semibold text-green-400">
                  {connectionData.statistics.messages_received.toLocaleString()}
                </div>
              </div>
              
              <div className="bg-gray-800/20 p-2 rounded">
                <div className="text-gray-500">Mesaje Trimise:</div>
                <div className="font-semibold text-blue-400">
                  {connectionData.statistics.messages_sent.toLocaleString()}
                </div>
              </div>
              
              <div className="bg-gray-800/20 p-2 rounded">
                <div className="text-gray-500">Total Conexiuni:</div>
                <div className="font-semibold text-purple-400">
                  {connectionData.statistics.connections_total.toLocaleString()}
                </div>
              </div>
              
              <div className="bg-gray-800/20 p-2 rounded">
                <div className="text-gray-500">Comenzi Executate:</div>
                <div className="font-semibold text-orange-400">
                  {connectionData.statistics.commands_executed.toLocaleString()}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Clienți Conectați */}
        {connectionData?.clients && connectionData.clients.length > 0 && (
          <div className="space-y-3 border-t border-gray-700 pt-4">
            <div className="text-sm font-medium text-gray-300">Clienți Activi:</div>
            
            <div className="space-y-2 max-h-32 overflow-y-auto">
              {connectionData.clients.map((client) => (
                <div key={client.id} className="flex items-center justify-between p-2 bg-gray-800/20 rounded text-xs">
                  <div className="flex items-center gap-2">
                    <Badge className={getClientTypeColor(client.type)}>
                      {client.type}
                    </Badge>
                    <span className="font-mono text-gray-400 truncate">
                      {client.id.substring(0, 12)}...
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${client.is_alive ? 'bg-green-500' : 'bg-red-500'}`}></div>
                    <span className="text-gray-500">
                      {new Date(client.last_heartbeat).toLocaleTimeString("ro-RO", { 
                        hour: "2-digit", 
                        minute: "2-digit" 
                      })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Predicții ML Recente */}
        {connectionData?.ml_predictions && connectionData.ml_predictions.length > 0 && (
          <div className="space-y-3 border-t border-gray-700 pt-4">
            <div className="text-sm font-medium text-gray-300">Predicții ML Recente:</div>
            
            <div className="space-y-2">
              {connectionData.ml_predictions.slice(0, 3).map((prediction, index) => (
                <div key={index} className="flex items-center justify-between p-2 bg-gray-800/20 rounded text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold">{prediction.symbol}</span>
                    <Badge className={
                      prediction.direction === 'BUY' ? 'bg-green-600' :
                      prediction.direction === 'SELL' ? 'bg-red-600' : 'bg-gray-600'
                    }>
                      {prediction.direction}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-gray-400">
                      {(prediction.confidence * 100).toFixed(0)}%
                    </span>
                    <span className="text-blue-400">
                      {prediction.expected_return > 0 ? '+' : ''}{prediction.expected_return.toFixed(1)}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Date Trading Recente */}
        {connectionData?.latest_trading_data && (
          <div className="space-y-3 border-t border-gray-700 pt-4">
            <div className="text-sm font-medium text-gray-300">Ultimele Date MT5:</div>
            
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-gray-800/20 p-2 rounded">
                <div className="text-gray-500">Simbol:</div>
                <div className="font-mono font-semibold text-blue-400">
                  {connectionData.latest_trading_data.symbol}
                </div>
              </div>
              
              <div className="bg-gray-800/20 p-2 rounded">
                <div className="text-gray-500">Robot Status:</div>
                <div className={`font-semibold ${connectionData.latest_trading_data.robot_active ? 'text-green-400' : 'text-red-400'}`}>
                  {connectionData.latest_trading_data.robot_active ? 'ACTIV' : 'INACTIV'}
                </div>
              </div>
              
              <div className="bg-gray-800/20 p-2 rounded">
                <div className="text-gray-500">Poziții:</div>
                <div className="font-semibold text-purple-400">
                  {connectionData.latest_trading_data.positions_count}
                </div>
              </div>
              
              <div className="bg-gray-800/20 p-2 rounded">
                <div className="text-gray-500">P&L Zilnic:</div>
                <div className={`font-semibold ${connectionData.latest_trading_data.daily_pnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {connectionData.latest_trading_data.daily_pnl >= 0 ? '+' : ''}{connectionData.latest_trading_data.daily_pnl.toFixed(2)}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Status și ultima actualizare */}
        <div className="text-xs text-gray-500 border-t border-gray-700 pt-3">
          {lastUpdate && (
            <div>Ultima actualizare: {lastUpdate.toLocaleTimeString("ro-RO")}</div>
          )}
          {isLoading && (
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
              Se verifică conexiunea...
            </div>
          )}
        </div>

        {/* Informații conexiune */}
        <div className="bg-gradient-to-r from-indigo-900/20 to-cyan-900/20 p-3 rounded-lg border border-indigo-800/30">
          <div className="text-xs font-medium text-indigo-300 mb-2">
            Info Conexiune:
          </div>
          <div className="text-xs text-gray-400 leading-relaxed">
            WebSocket Server facilitează comunicarea bidirectională între dashboard și robotul MT5. 
            Permite controlul remote, primirea datelor în timp real și predicții ML.
          </div>
        </div>
      </CardContent>
    </Card>
  );
}