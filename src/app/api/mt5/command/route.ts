import { NextRequest, NextResponse } from "next/server";
import { mt5Connection } from "@/lib/mt5Connection";

// POST /api/mt5/command - Trimite comandă către robotul MT5
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    if (!body.action) {
      return NextResponse.json(
        { error: "Action este necesar" },
        { status: 400 }
      );
    }

    // Verifică dacă există conexiune
    if (!mt5Connection.isConnected()) {
      return NextResponse.json(
        { 
          success: false,
          error: "Nu există conexiune activă la MT5",
          connection_status: mt5Connection.getConnectionStatus()
        },
        { status: 503 }
      );
    }

    let result;
    
    try {
      switch (body.action) {
        case "START_ROBOT":
          result = await mt5Connection.startRobot(body.settings || {});
          break;
          
        case "STOP_ROBOT":
          result = await mt5Connection.stopRobot();
          break;
          
        case "CLOSE_POSITION":
          if (!body.ticket) {
            return NextResponse.json(
              { error: "Ticket poziție este necesar" },
              { status: 400 }
            );
          }
          result = await mt5Connection.closePosition(body.ticket);
          break;
          
        case "CLOSE_ALL_POSITIONS":
          result = await mt5Connection.closeAllPositions();
          break;
          
        case "UPDATE_SETTINGS":
          if (!body.settings) {
            return NextResponse.json(
              { error: "Settings sunt necesare" },
              { status: 400 }
            );
          }
          result = await mt5Connection.updateSettings(body.settings);
          break;
          
        case "GET_STATUS":
          result = await mt5Connection.getRobotStatus();
          break;
          
        case "EMERGENCY_STOP":
          result = await mt5Connection.emergencyStop();
          break;
          
        case "RUN_BACKTEST":
          if (!body.parameters) {
            return NextResponse.json(
              { error: "Parametri backtest sunt necesari" },
              { status: 400 }
            );
          }
          result = await mt5Connection.runBacktest(body.parameters);
          break;
          
        default:
          return NextResponse.json(
            { error: `Comandă necunoscută: ${body.action}` },
            { status: 400 }
          );
      }
      
      return NextResponse.json({
        success: true,
        action: body.action,
        result,
        timestamp: new Date().toISOString(),
        connection_status: mt5Connection.getConnectionStatus()
      });
      
    } catch (commandError: any) {
      console.error(`Eroare la executarea comenzii ${body.action}:`, commandError);
      
      return NextResponse.json(
        {
          success: false,
          action: body.action,
          error: commandError.message || "Eroare la executarea comenzii",
          timestamp: new Date().toISOString()
        },
        { status: 500 }
      );
    }

  } catch (error) {
    console.error("Eroare la procesarea comenzii:", error);
    
    return NextResponse.json(
      { 
        success: false,
        error: "Eroare internă la procesarea comenzii",
        timestamp: new Date().toISOString()
      },
      { status: 500 }
    );
  }
}

// GET /api/mt5/command - Lista comenzilor disponibile
export async function GET() {
  try {
    const connectionStatus = mt5Connection.getConnectionStatus();
    
    return NextResponse.json({
      success: true,
      connection_status: connectionStatus,
      available_commands: [
        {
          action: "START_ROBOT",
          description: "Pornește robotul de trading",
          parameters: {
            settings: "Opțional - setări de configurare"
          }
        },
        {
          action: "STOP_ROBOT", 
          description: "Oprește robotul de trading",
          parameters: {}
        },
        {
          action: "CLOSE_POSITION",
          description: "Închide o poziție specifică",
          parameters: {
            ticket: "Necesar - numărul ticket-ului poziției"
          }
        },
        {
          action: "CLOSE_ALL_POSITIONS",
          description: "Închide toate pozițiile active",
          parameters: {}
        },
        {
          action: "UPDATE_SETTINGS",
          description: "Actualizează setările robotului",
          parameters: {
            settings: "Necesar - obiect cu noile setări"
          }
        },
        {
          action: "GET_STATUS",
          description: "Obține statusul curent al robotului",
          parameters: {}
        },
        {
          action: "EMERGENCY_STOP",
          description: "Oprire de urgență - închide toate pozițiile și oprește robotul",
          parameters: {}
        },
        {
          action: "RUN_BACKTEST",
          description: "Rulează un backtest cu parametrii specificați",
          parameters: {
            parameters: "Necesar - parametrii pentru backtest"
          }
        }
      ],
      usage_examples: {
        start_robot: {
          action: "START_ROBOT",
          settings: {
            riskPerTrade: 2.0,
            maxDailyLoss: 5.0,
            useMachineLearning: true
          }
        },
        close_position: {
          action: "CLOSE_POSITION",
          ticket: 123456789
        },
        update_settings: {
          action: "UPDATE_SETTINGS",
          settings: {
            stopLossPips: 150,
            takeProfitPips: 300,
            trailingStopActive: true
          }
        },
        emergency_stop: {
          action: "EMERGENCY_STOP"
        }
      },
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error("Eroare la obținerea comenzilor:", error);
    
    return NextResponse.json(
      { 
        success: false,
        error: "Eroare la obținerea listei de comenzi"
      },
      { status: 500 }
    );
  }
}