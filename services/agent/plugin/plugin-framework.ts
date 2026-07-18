import { Tool, ToolMetadata, ToolResult, AgentContext } from "../types";

export interface AgentMetadata {
  id: string;
  name: string;
  specialization: string;
  description: string;
}

export interface SpecializedAgent {
  metadata(): AgentMetadata;
  processRequest(query: string, context: AgentContext): Promise<string>;
}

export interface AgentPlugin extends Tool {
  pluginId: string;
  authConfigured: boolean;
  initializePlugin(keys: Record<string, string>): Promise<boolean>;
}

/**
 * Multi-Agent Routing Coordinator.
 * Prepares BOL for multi-agent capabilities by routing queries to the correct specialized sub-agent.
 */
export class MultiAgentCoordinator {
  private static instance: MultiAgentCoordinator;
  private agents: Map<string, SpecializedAgent> = new Map();

  private constructor() {
    this.registerDefaultAgents();
  }

  public static getInstance(): MultiAgentCoordinator {
    if (!MultiAgentCoordinator.instance) {
      MultiAgentCoordinator.instance = new MultiAgentCoordinator();
    }
    return MultiAgentCoordinator.instance;
  }

  private registerDefaultAgents(): void {
    // Register future specialized sub-agents stubs
    this.registerAgent({
      metadata: () => ({
        id: "meeting-analyst",
        name: "Meeting Analyst",
        specialization: "transcripts & visual synthesis",
        description: "Focuses on detailing meeting transcripts, reports, and screen captures.",
      }),
      processRequest: async (q) => `[Meeting Analyst] Processed transcript-specific query: "${q}"`,
    });

    this.registerAgent({
      metadata: () => ({
        id: "project-planner",
        name: "Project Planner",
        specialization: "sprint planning & task dependency indexing",
        description: "Focuses on action items, deadlines, project timelines, and deliverables.",
      }),
      processRequest: async (q) => `[Project Planner] Traced sprints/schedules for query: "${q}"`,
    });

    this.registerAgent({
      metadata: () => ({
        id: "risk-advisor",
        name: "Risk Advisor",
        specialization: "conflict detection & commitment blockers tracking",
        description: "Checks workspace for contradictory decisions, blockers, and overdue tasks.",
      }),
      processRequest: async (q) => `[Risk Advisor] Evaluated conflict factors for: "${q}"`,
    });
  }

  public registerAgent(agent: SpecializedAgent): void {
    this.agents.set(agent.metadata().id, agent);
    console.log(`[MultiAgentCoordinator] Registered agent: ${agent.metadata().name} [ID: ${agent.metadata().id}]`);
  }

  public getAgents(): SpecializedAgent[] {
    return Array.from(this.agents.values());
  }

  /**
   * Route user intent to the most appropriate specialized sub-agent.
   */
  public routeQuery(query: string): SpecializedAgent | null {
    const q = query.toLowerCase();
    
    if (q.includes("transcript") || q.includes("screenshot") || q.includes("summarize")) {
      return this.agents.get("meeting-analyst") || null;
    }
    if (q.includes("task") || q.includes("sprint") || q.includes("project") || q.includes("deadline")) {
      return this.agents.get("project-planner") || null;
    }
    if (q.includes("conflict") || q.includes("blocker") || q.includes("contradiction")) {
      return this.agents.get("risk-advisor") || null;
    }

    return null;
  }
}

/**
 * Standard Plugin Tool Stubs
 */
export class JiraPlugin implements AgentPlugin {
  public pluginId = "jira-integration";
  public authConfigured = false;

  public metadata(): ToolMetadata {
    return {
      id: "jira-plugin",
      name: "Jira Task Synchronizer",
      description: "Creates and updates tickets inside Jira workspaces.",
      category: "communication",
      version: "1.0.0",
      requiredInputs: ["ticketTitle", "description"],
      estimatedCost: 0,
      executionType: "sync",
      supportedEvents: [],
    };
  }

  public async initializePlugin(keys: Record<string, string>): Promise<boolean> {
    if (keys.JIRA_API_KEY) {
      this.authConfigured = true;
      return true;
    }
    return false;
  }

  public async validate(inputs: Record<string, any>): Promise<{ success: boolean; errors?: string[] }> {
    const errors: string[] = [];
    if (!inputs.ticketTitle) errors.push("Missing ticketTitle");
    return { success: errors.length === 0, errors };
  }

  public async execute(inputs: Record<string, any>): Promise<ToolResult> {
    console.log(`[JiraPlugin] Synchronizing ticket: "${inputs.ticketTitle}"`);
    return {
      toolName: "jira-plugin",
      success: true,
      output: { ticketId: "JIRA-951", status: "CREATED" },
    };
  }

  public serialize() {
    return { pluginId: this.pluginId, auth: this.authConfigured };
  }
}

export class GitHubPlugin implements AgentPlugin {
  public pluginId = "github-integration";
  public authConfigured = false;

  public metadata(): ToolMetadata {
    return {
      id: "github-plugin",
      name: "GitHub Issue Creator",
      description: "Publishes backlog updates as repository issues.",
      category: "communication",
      version: "1.0.0",
      requiredInputs: ["title", "repo"],
      estimatedCost: 0,
      executionType: "sync",
      supportedEvents: [],
    };
  }

  public async initializePlugin(keys: Record<string, string>): Promise<boolean> {
    if (keys.GITHUB_PAT) {
      this.authConfigured = true;
      return true;
    }
    return false;
  }

  public async validate(inputs: Record<string, any>): Promise<{ success: boolean; errors?: string[] }> {
    const errors: string[] = [];
    if (!inputs.title) errors.push("Missing issue title");
    return { success: errors.length === 0, errors };
  }

  public async execute(inputs: Record<string, any>): Promise<ToolResult> {
    console.log(`[GitHubPlugin] Creating repository issue: "${inputs.title}" in repo ${inputs.repo || "bolmeet-ai"}`);
    return {
      toolName: "github-plugin",
      success: true,
      output: { issueNumber: 104, state: "OPEN" },
    };
  }

  public serialize() {
    return { pluginId: this.pluginId, auth: this.authConfigured };
  }
}
export default JiraPlugin;
