import { Tool, ToolMetadata } from "../types";

export class ToolRegistry {
  private static instance: ToolRegistry;
  private tools: Map<string, Tool> = new Map();

  private constructor() {}

  public static getInstance(): ToolRegistry {
    if (!ToolRegistry.instance) {
      ToolRegistry.instance = new ToolRegistry();
    }
    return ToolRegistry.instance;
  }

  public registerTool(tool: Tool): void {
    const meta = tool.metadata();
    const id = meta.id.toLowerCase();
    if (this.tools.has(id)) {
      console.warn(`[Tool Registry] Overwriting existing registered tool ID: ${id}`);
    }
    this.tools.set(id, tool);
    console.log(`[Tool Registry] Registered tool: ${meta.name} [ID: ${meta.id}]`);
  }

  public unregisterTool(id: string): void {
    const lowerId = id.toLowerCase();
    if (this.tools.has(lowerId)) {
      this.tools.delete(lowerId);
      console.log(`[Tool Registry] Unregistered tool ID: ${id}`);
    }
  }

  public getTool(id: string): Tool | undefined {
    let tool = this.tools.get(id.toLowerCase());
    if (tool) return tool;

    // Suffix resolution fallback (e.g. SummaryTool, summary-tool, summary resolve to same tool)
    const strippedId = id.toLowerCase().replace(/-tool$/, "").replace(/tool$/, "");
    for (const [key, val] of this.tools.entries()) {
      const cleanKey = key.replace(/-tool$/, "").replace(/tool$/, "");
      if (cleanKey === strippedId) {
        return val;
      }
    }
    return undefined;
  }

  public getAllTools(): Tool[] {
    return Array.from(this.tools.values());
  }

  public getToolsByCategory(category: string): Tool[] {
    return this.getAllTools().filter(t => t.metadata().category === category);
  }

  public discoverCapabilities(): Record<string, string[]> {
    const capabilitiesMap: Record<string, string[]> = {};
    for (const tool of this.getAllTools()) {
      const meta = tool.metadata();
      capabilitiesMap[meta.id] = meta.supportedEvents;
    }
    return capabilitiesMap;
  }

  public clear(): void {
    this.tools.clear();
  }
}
export type { ToolMetadata, Tool };
