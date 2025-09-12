"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";

interface APITestResult {
  success: boolean;
  status: number;
  data: any;
  error?: string;
  duration: number;
  timestamp: string;
}

export default function APITester() {
  const [results, setResults] = useState<Map<string, APITestResult>>(new Map());
  const [isLoading, setIsLoading] = useState<string | null>(null);

  // Test ML Prediction API
  const testMLPrediction = async () => {
    setIsLoading('ML_PREDICT');
    const startTime = Date.now();
    
    try {
      const mockFeatures = [
        1.0850, 1.0840, 1, // MA features
        65.5, 0, 0, 0, // RSI features  
        0.0008, 0.0005, 0.0003, 1, // MACD features
        0.12, 0.0025, 1.2, // Price & volatility
        0.5, 0.3, // Time features
        1, 0, 0.05, // Market structure
        0.15, 0.25, 0.10, // Momentum
        0.6, 0, // Bollinger Bands
        0, 0, 0 // Candlestick patterns
      ];

      const response = await fetch('/api/ml/predict', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          features: mockFeatures
        })
      });

      const data = await response.json();
      const duration = Date.now() - startTime;

      setResults(prev => new Map(prev).set('ML_PREDICT', {
        success: response.ok && data.success,
        status: response.status,
        data,
        duration,
        timestamp: new Date().toISOString(),
        error: !response.ok ? `HTTP ${response.status}` : !data.success ? data.error : undefined
      }));

    } catch (error: any) {
      const duration = Date.now() - startTime;
      setResults(prev => new Map(prev).set('ML_PREDICT', {
        success: false,
        status: 0,
        data: null,
        error: error.message,
        duration,
        timestamp: new Date().toISOString()
      }));
    } finally {
      setIsLoading(null);
    }
  };

  // Test ML Info API
  const testMLInfo = async () => {
    setIsLoading('ML_INFO');
    const startTime = Date.now();
    
    try {
      const response = await fetch('/api/ml/predict', {
        method: 'GET'
      });

      const data = await response.json();
      const duration = Date.now() - startTime;

      setResults(prev => new Map(prev).set('ML_INFO', {
        success: response.ok && data.success,
        status: response.status,
        data,
        duration,
        timestamp: new Date().toISOString(),
        error: !response.ok ? `HTTP ${response.status}` : !data.success ? data.error : undefined
      }));

    } catch (error: any) {
      const duration = Date.now() - startTime;
      setResults(prev => new Map(prev).set('ML_INFO', {
        success: false,
        status: 0,
        data: null,
        error: error.message,
        duration,
        timestamp: new Date().toISOString()
      }));
    } finally {
      setIsLoading(null);
    }
  };

  // Test MT5 Connection API
  const testMT5Connection = async () => {
    setIsLoading('MT5_CONNECTION');
    const startTime = Date.now();
    
    try {
      const response = await fetch('/api/mt5/connection', {
        method: 'GET'
      });

      const data = await response.json();
      const duration = Date.now() - startTime;

      setResults(prev => new Map(prev).set('MT5_CONNECTION', {
        success: response.ok && data.success,
        status: response.status,
        data,
        duration,
        timestamp: new Date().toISOString(),
        error: !response.ok ? `HTTP ${response.status}` : !data.success ? data.error : undefined
      }));

    } catch (error: any) {
      const duration = Date.now() - startTime;
      setResults(prev => new Map(prev).set('MT5_CONNECTION', {
        success: false,
        status: 0,
        data: null,
        error: error.message,
        duration,
        timestamp: new Date().toISOString()
      }));
    } finally {
      setIsLoading(null);
    }
  };

  // Test MT5 Commands API
  const testMT5Commands = async () => {
    setIsLoading('MT5_COMMANDS');
    const startTime = Date.now();
    
    try {
      const response = await fetch('/api/mt5/command', {
        method: 'GET'
      });

      const data = await response.json();
      const duration = Date.now() - startTime;

      setResults(prev => new Map(prev).set('MT5_COMMANDS', {
        success: response.ok && data.success,
        status: response.status,
        data,
        duration,
        timestamp: new Date().toISOString(),
        error: !response.ok ? `HTTP ${response.status}` : !data.success ? data.error : undefined
      }));

    } catch (error: any) {
      const duration = Date.now() - startTime;
      setResults(prev => new Map(prev).set('MT5_COMMANDS', {
        success: false,
        status: 0,
        data: null,
        error: error.message,
        duration,
        timestamp: new Date().toISOString()
      }));
    } finally {
      setIsLoading(null);
    }
  };

  // Test toate API-urile
  const testAllAPIs = async () => {
    await testMLInfo();
    await new Promise(resolve => setTimeout(resolve, 500));
    await testMLPrediction();
    await new Promise(resolve => setTimeout(resolve, 500));
    await testMT5Connection();
    await new Promise(resolve => setTimeout(resolve, 500));
    await testMT5Commands();
  };

  // Clear results
  const clearResults = () => {
    setResults(new Map());
  };

  const getStatusBadge = (result: APITestResult) => {
    if (result.success) return 'bg-green-600 text-green-100';
    return 'bg-red-600 text-red-100';
  };

  return (
    <Card className="bg-gray-900/50 border-gray-700">
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          🧪 API Tester
          <Badge variant="outline" className="text-xs">
            {results.size} teste
          </Badge>
        </CardTitle>
        <CardDescription>
          Testare API-uri ML și MT5 pentru validare funcționalitate
        </CardDescription>
      </CardHeader>
      
      <CardContent className="space-y-4">
        
        {/* Butoane de testare */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={testMLPrediction}
            disabled={isLoading === 'ML_PREDICT'}
            className="h-9 text-xs"
          >
            {isLoading === 'ML_PREDICT' ? 'Testează...' : 'ML Predict'}
          </Button>
          
          <Button
            variant="outline"
            size="sm"
            onClick={testMLInfo}
            disabled={isLoading === 'ML_INFO'}
            className="h-9 text-xs"
          >
            {isLoading === 'ML_INFO' ? 'Testează...' : 'ML Info'}
          </Button>
          
          <Button
            variant="outline"
            size="sm"
            onClick={testMT5Connection}
            disabled={isLoading === 'MT5_CONNECTION'}
            className="h-9 text-xs"
          >
            {isLoading === 'MT5_CONNECTION' ? 'Testează...' : 'MT5 Connection'}
          </Button>
          
          <Button
            variant="outline"
            size="sm"
            onClick={testMT5Commands}
            disabled={isLoading === 'MT5_COMMANDS'}
            className="h-9 text-xs"
          >
            {isLoading === 'MT5_COMMANDS' ? 'Testează...' : 'MT5 Commands'}
          </Button>
          
          <Button
            variant="default"
            size="sm"
            onClick={testAllAPIs}
            disabled={isLoading !== null}
            className="h-9 text-xs"
          >
            {isLoading ? 'Testează...' : 'Test All'}
          </Button>
          
          <Button
            variant="destructive"
            size="sm"
            onClick={clearResults}
            disabled={results.size === 0}
            className="h-9 text-xs"
          >
            Clear
          </Button>
        </div>

        {/* Rezultate teste */}
        {results.size > 0 && (
          <div className="space-y-3 border-t border-gray-700 pt-4">
            <div className="text-sm font-medium text-gray-300">Rezultate API:</div>
            
            <div className="space-y-3 max-h-64 overflow-y-auto">
              {Array.from(results.entries()).map((entry) => {
                const [testName, result] = entry;
                return (
                <div key={testName} className="p-3 bg-gray-800/20 rounded-lg">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-gray-300">{testName}</span>
                    <div className="flex items-center gap-2">
                      <Badge className={getStatusBadge(result)}>
                        {result.success ? '✅ SUCCES' : '❌ EROARE'}
                      </Badge>
                      <span className="text-xs text-gray-500">
                        {result.duration}ms
                      </span>
                    </div>
                  </div>
                  
                  {result.error && (
                    <div className="text-xs text-red-400 mb-2">
                      Eroare: {result.error}
                    </div>
                  )}
                  
                  <div className="text-xs text-gray-500">
                    Status: {result.status} | {new Date(result.timestamp).toLocaleTimeString("ro-RO")}
                  </div>
                  
                  {result.data && (
                    <details className="mt-2">
                      <summary className="text-xs text-blue-400 cursor-pointer hover:text-blue-300">
                        Vezi răspuns complet
                      </summary>
                      <Textarea
                        value={JSON.stringify(result.data, null, 2)}
                        readOnly
                        className="mt-2 h-32 text-xs font-mono bg-gray-900 border-gray-600"
                      />
                    </details>
                  )}
                </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Ghid utilizare */}
        <div className="bg-gradient-to-r from-blue-900/20 to-purple-900/20 p-3 rounded-lg border border-blue-800/30">
          <div className="text-xs font-medium text-blue-300 mb-2">
            Ghid Testare API:
          </div>
          <div className="text-xs text-gray-400 leading-relaxed space-y-1">
            <div>• <strong>ML Predict:</strong> Testează predicția AI cu features mock</div>
            <div>• <strong>ML Info:</strong> Obține informații despre modelul ML</div>
            <div>• <strong>MT5 Connection:</strong> Verifică statusul conexiunii WebSocket</div>
            <div>• <strong>MT5 Commands:</strong> Lista comenzilor disponibile pentru robot</div>
            <div>• <strong>Test All:</strong> Rulează toate testele secvențial</div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}