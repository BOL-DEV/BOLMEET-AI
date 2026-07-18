export interface AgentContext {
  organizationId: string;
  meetingId?: string | null;
  userId?: string | null;
  [key: string]: any;
}

export interface MeetingContext {
  id: string;
  title: string;
  transcript: string;
  [key: string]: any;
}

export interface OrganizationContext {
  id: string;
  name: string;
  [key: string]: any;
}

export interface ExecutionStep {
  id: string;
  toolName: string;
  status: "PENDING" | "RUNNING" | "COMPLETED" | "FAILED";
  input: Record<string, any>;
  output?: any;
  error?: string;
  dependsOn?: string[];
}

export interface ExecutionPlan {
  steps: ExecutionStep[];
}

export interface ToolRequest {
  toolName: string;
  input: Record<string, any>;
}

export interface ToolResult {
  toolName: string;
  success: boolean;
  output?: any;
  error?: string;
  status?: "SUCCESS" | "ERROR";
  errorCode?: string;
  retryable?: boolean;
  durationMs?: number;
}

export interface ReasoningTrace {
  thought: string;
  plan: ExecutionPlan;
  executionLogs: ToolResult[];
  validationNotes?: string;
}

export interface AgentResponse {
  success: boolean;
  response: string;
  timeline: string; // Exposes live execution timeline progress without exposing raw inner chain of thought
  trace: ReasoningTrace;
}

export interface ToolMetadata {
  id: string;
  name: string;
  description: string;
  category: "analysis" | "extraction" | "vision" | "storage" | "communication" | "search";
  version: string;
  requiredInputs: string[];
  estimatedCost: number;
  executionType: "sync" | "async";
  supportedEvents: string[];
}

export interface Tool {
  metadata(): ToolMetadata;
  validate(inputs: Record<string, any>): Promise<{ success: boolean; errors?: string[] }>;
  execute(inputs: Record<string, any>, context: AgentContext): Promise<ToolResult>;
  serialize(): Record<string, any>;
}
