export interface TelemetryEvent {
  requestId: string;
  meetingId?: string | null;
  selectedTools: string[];
  modelLatencyMs: number;
  executionDurationMs: number;
  totalTokens?: number;
  success: boolean;
  timestamp: string;
}

export class TelemetryService {
  private static instance: TelemetryService;
  private logs: TelemetryEvent[] = [];

  private constructor() {}

  public static getInstance(): TelemetryService {
    if (!TelemetryService.instance) {
      TelemetryService.instance = new TelemetryService();
    }
    return TelemetryService.instance;
  }

  public logEvent(event: Omit<TelemetryEvent, "timestamp">): void {
    const fullEvent: TelemetryEvent = {
      ...event,
      timestamp: new Date().toISOString(),
    };
    this.logs.push(fullEvent);
    console.log(`[Telemetry Log] [${fullEvent.timestamp}] Request: ${fullEvent.requestId} | Success: ${fullEvent.success} | Latency: ${fullEvent.modelLatencyMs}ms | Exec: ${fullEvent.executionDurationMs}ms`);
  }

  public getLogs(): TelemetryEvent[] {
    return this.logs;
  }

  public clear(): void {
    this.logs = [];
  }
}
