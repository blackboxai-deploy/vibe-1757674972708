"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";

interface MLPrediction {
  direction: 'BUY' | 'SELL' | 'NEUTRAL';
  confidence: number;
  probability_up: number;
  probability_down: number;
  expected_return: number;
  risk_score: number;
  hold_time: number;
  features_importance: Record<string, number>;
}

interface MLPredictorProps {
  isActive?: boolean;
  onToggle?: (active: boolean) => void;
}

export default function MLPredictor({ isActive = true, onToggle }: MLPredictorProps) {
  const [prediction, setPrediction] = useState<MLPrediction | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [autoUpdate, setAutoUpdate] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Funcția pentru obținerea predicției ML
  const fetchMLPrediction = async () => {
    if (!isActive) return;
    
    setIsLoading(true);
    setError(null);
    
    try {
      // Generează features mock pentru demo
      const mockFeatures = generateMockFeatures();
      
      const response = await fetch('/api/ml/predict', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          features: mockFeatures
        })
      });
      
      if (!response.ok) {
        throw new Error('Eroare la obținerea predicției ML');
      }
      
      const data = await response.json();
      
      if (data.success) {
        setPrediction(data.prediction);
        setLastUpdate(new Date());
      } else {
        throw new Error(data.error || 'Eroare necunoscută');
      }
      
    } catch (error: any) {
      console.error('Eroare ML prediction:', error);
      setError(error.message);
    } finally {
      setIsLoading(false);
    }
  };

  // Auto-update la fiecare 30 de secunde
  useEffect(() => {
    if (!autoUpdate || !isActive) return;
    
    fetchMLPrediction();
    
    const interval = setInterval(() => {
      fetchMLPrediction();
    }, 30000);
    
    return () => clearInterval(interval);
  }, [autoUpdate, isActive]);

  // Generare features mock pentru demo
  const generateMockFeatures = (): number[] => {
    const baseFeatures = [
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
    
    // Adaugă variație aleatorie pentru simulare date live
    return baseFeatures.map(feature => 
      feature + (Math.random() - 0.5) * 0.1 * Math.abs(feature)
    );
  };

  // Obține culoarea pentru direcție
  const getDirectionColor = (direction: string) => {
    switch (direction) {
      case 'BUY': return 'bg-green-600 text-green-100';
      case 'SELL': return 'bg-red-600 text-red-100';
      default: return 'bg-gray-600 text-gray-100';
    }
  };

  // Obține culoarea pentru confidence
  const getConfidenceColor = (confidence: number) => {
    if (confidence > 0.8) return 'text-green-400';
    if (confidence > 0.6) return 'text-yellow-400';
    return 'text-red-400';
  };

  // Features importante sortate
  const topFeatures = prediction?.features_importance 
    ? Object.entries(prediction.features_importance)
        .sort(([,a], [,b]) => (b as number) - (a as number))
        .slice(0, 5)
    : [];

  return (
    <Card className="bg-gray-900/50 border-gray-700">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              🧠 Machine Learning Predictor
              <Badge className={isActive ? 'bg-green-600' : 'bg-gray-600'}>
                {isActive ? 'ACTIV' : 'INACTIV'}
              </Badge>
            </CardTitle>
            <CardDescription>
              Predicții AI pentru direcția prețului
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={fetchMLPrediction}
              disabled={isLoading || !isActive}
            >
              {isLoading ? 'Se încarcă...' : 'Actualizează'}
            </Button>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        
        {/* Controale */}
        <div className="flex items-center justify-between p-3 bg-gray-800/20 rounded-lg">
          <div>
            <span className="text-sm font-medium text-gray-300">Machine Learning</span>
            <div className="text-xs text-gray-500">
              Activează/dezactivează predicțiile AI
            </div>
          </div>
          <Switch 
            checked={isActive} 
            onCheckedChange={onToggle}
          />
        </div>

        <div className="flex items-center justify-between p-3 bg-gray-800/20 rounded-lg">
          <div>
            <span className="text-sm font-medium text-gray-300">Auto-Update</span>
            <div className="text-xs text-gray-500">
              Actualizare automată la 30 secunde
            </div>
          </div>
          <Switch 
            checked={autoUpdate} 
            onCheckedChange={setAutoUpdate}
            disabled={!isActive}
          />
        </div>

        {/* Eroare */}
        {error && (
          <div className="p-3 bg-red-900/20 border border-red-700/50 rounded-lg">
            <div className="text-red-400 text-sm">⚠️ {error}</div>
          </div>
        )}

        {/* Predicția principală */}
        {prediction && !error && (
          <>
            <div className="grid grid-cols-3 gap-4">
              {/* Direcție */}
              <div className="text-center p-4 bg-gray-800/20 rounded-lg">
                <Badge className={getDirectionColor(prediction.direction) + ' text-lg px-3 py-1'}>
                  {prediction.direction}
                </Badge>
                <div className="text-xs text-gray-500 mt-2">Direcție Predicție</div>
              </div>
              
              {/* Confidence */}
              <div className="text-center p-4 bg-gray-800/20 rounded-lg">
                <div className={`text-2xl font-bold ${getConfidenceColor(prediction.confidence)}`}>
                  {(prediction.confidence * 100).toFixed(1)}%
                </div>
                <div className="text-xs text-gray-500 mt-2">Încredere</div>
              </div>
              
              {/* Return așteptat */}
              <div className="text-center p-4 bg-gray-800/20 rounded-lg">
                <div className={`text-2xl font-bold ${prediction.expected_return >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {prediction.expected_return >= 0 ? '+' : ''}{prediction.expected_return.toFixed(2)}%
                </div>
                <div className="text-xs text-gray-500 mt-2">Return Așteptat</div>
              </div>
            </div>

            {/* Probabilități */}
            <div className="space-y-3">
              <div className="text-sm font-medium text-gray-300">Probabilități:</div>
              
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-green-400">Probabilitate BUY:</span>
                  <span className="font-mono">{(prediction.probability_up * 100).toFixed(1)}%</span>
                </div>
                <Progress 
                  value={prediction.probability_up * 100} 
                  className="h-2 bg-gray-800"
                />
                
                <div className="flex items-center justify-between text-sm">
                  <span className="text-red-400">Probabilitate SELL:</span>
                  <span className="font-mono">{(prediction.probability_down * 100).toFixed(1)}%</span>
                </div>
                <Progress 
                  value={prediction.probability_down * 100} 
                  className="h-2 bg-gray-800"
                />
              </div>
            </div>

            {/* Detalii suplimentare */}
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="bg-gray-800/20 p-2 rounded">
                <div className="text-gray-500">Scor Risc:</div>
                <div className={`font-semibold ${
                  prediction.risk_score > 0.7 ? 'text-red-400' :
                  prediction.risk_score > 0.4 ? 'text-yellow-400' : 'text-green-400'
                }`}>
                  {(prediction.risk_score * 100).toFixed(0)}%
                </div>
              </div>
              
              <div className="bg-gray-800/20 p-2 rounded">
                <div className="text-gray-500">Timp Optim:</div>
                <div className="font-semibold text-blue-400">
                  {prediction.hold_time.toFixed(0)} min
                </div>
              </div>
            </div>

            {/* Features importante */}
            {topFeatures.length > 0 && (
              <div className="space-y-3 border-t border-gray-700 pt-4">
                <div className="text-sm font-medium text-gray-300">Top Features Importante:</div>
                
                <div className="space-y-2">
                  {topFeatures.map(([feature, importance]) => (
                    <div key={feature} className="flex items-center justify-between text-xs">
                      <span className="text-gray-400 truncate flex-1">{feature.replace(/_/g, ' ').toUpperCase()}</span>
                      <div className="flex items-center gap-2 min-w-0 flex-shrink-0">
                        <div className="w-16 bg-gray-800 rounded-full h-1">
                          <div 
                            className="bg-blue-500 h-1 rounded-full transition-all"
                            style={{ width: `${importance * 100}%` }}
                          />
                        </div>
                        <span className="font-mono text-blue-400 w-10 text-right">
                          {(importance * 100).toFixed(0)}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* Status și ultima actualizare */}
        <div className="text-xs text-gray-500 border-t border-gray-700 pt-3">
          {lastUpdate && (
            <div>Ultima actualizare: {lastUpdate.toLocaleTimeString("ro-RO")}</div>
          )}
          {isLoading && (
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
              Se procesează predicția AI...
            </div>
          )}
        </div>

        {/* Informații model */}
        <div className="bg-gradient-to-r from-purple-900/20 to-blue-900/20 p-3 rounded-lg border border-purple-800/30">
          <div className="text-xs font-medium text-purple-300 mb-2">
            Model AI Info:
          </div>
          <div className="text-xs text-gray-400 leading-relaxed">
            Model de predicție trend-following cu 25 de features tehnice. 
            Folosește indicatori MA, RSI, MACD, pattern-uri candlestick și analiza momentumului 
            pentru predicții de direcție cu confidence scoring.
          </div>
        </div>
      </CardContent>
    </Card>
  );
}