import { NextRequest, NextResponse } from "next/server";
import { websocketServer } from "@/lib/websocketServer";

// GET /api/mt5/connection - Starea conexiunii MT5
export async function GET() {
  try {
    const stats = websocketServer.getStats();
    const clients = websocketServer.getConnectedClients();
    const latestData = websocketServer.getLatestTradingData();
    const mlPredictions = websocketServer.getMLPredictions();

    return NextResponse.json({
      success: true,
      connection: {
        server_running: stats.isRunning,
        port: stats.port,
        total_clients: stats.connectedClients,
        mt5_clients: stats.mt5Clients,
        dashboard_clients: stats.dashboardClients
      },
      statistics: {
        messages_received: stats.messagesReceived,
        messages_sent: stats.messagesSent,
        connections_total: stats.connectionsTotal,
        ml_requests_processed: stats.mlRequestsProcessed,
        commands_executed: stats.commandsExecuted
      },
      clients: clients.map(client => ({
        id: client.id,
        type: client.clientType,
        last_heartbeat: client.lastHeartbeat,
        is_alive: client.isAlive,
        user_agent: client.userAgent.substring(0, 50) + "..." // Truncate pentru securitate
      })),
      latest_trading_data: latestData ? {
        timestamp: latestData.lastUpdate,
        symbol: latestData.settings.symbol,
        robot_active: latestData.settings.isActive,
        positions_count: latestData.positions.length,
        account_balance: latestData.account.balance,
        daily_pnl: latestData.riskManagement.dailyCurrentPnL
      } : null,
      ml_predictions: Array.from(mlPredictions.entries()).map((entry) => {
        const [symbol, prediction] = entry;
        return {
          symbol,
          direction: prediction.direction,
          confidence: prediction.confidence,
          expected_return: prediction.expected_return
        };
      }),
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error("Eroare la obținerea stării conexiunii:", error);
    
    return NextResponse.json(
      { 
        success: false,
        error: "Eroare la obținerea stării conexiunii MT5",
        timestamp: new Date().toISOString()
      },
      { status: 500 }
    );
  }
}

// POST /api/mt5/connection - Controlul conexiunii
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    if (!body.action) {
      return NextResponse.json(
        { error: "Action este necesar" },
        { status: 400 }
      );
    }

    switch (body.action) {
      case "START_SERVER":
        if (!websocketServer.getStats().isRunning) {
          await websocketServer.start();
          return NextResponse.json({
            success: true,
            message: "WebSocket Server pornit cu succes",
            port: websocketServer.getStats().port,
            timestamp: new Date().toISOString()
          });
        } else {
          return NextResponse.json({
            success: true,
            message: "WebSocket Server este deja pornit",
            port: websocketServer.getStats().port,
            timestamp: new Date().toISOString()
          });
        }

      case "STOP_SERVER":
        if (websocketServer.getStats().isRunning) {
          await websocketServer.stop();
          return NextResponse.json({
            success: true,
            message: "WebSocket Server oprit cu succes",
            timestamp: new Date().toISOString()
          });
        } else {
          return NextResponse.json({
            success: true,
            message: "WebSocket Server este deja oprit",
            timestamp: new Date().toISOString()
          });
        }

      case "RESTART_SERVER":
        if (websocketServer.getStats().isRunning) {
          await websocketServer.stop();
        }
        await websocketServer.start();
        return NextResponse.json({
          success: true,
          message: "WebSocket Server repornit cu succes",
          port: websocketServer.getStats().port,
          timestamp: new Date().toISOString()
        });

      case "GET_STATS":
        const stats = websocketServer.getStats();
        return NextResponse.json({
          success: true,
          stats,
          timestamp: new Date().toISOString()
        });

      default:
        return NextResponse.json(
          { error: `Action necunoscut: ${body.action}` },
          { status: 400 }
        );
    }

  } catch (error) {
    console.error("Eroare la controlul conexiunii:", error);
    
    return NextResponse.json(
      { 
        success: false,
        error: "Eroare la controlul conexiunii WebSocket",
        timestamp: new Date().toISOString()
      },
      { status: 500 }
    );
  }
}