import { ToolRegistry } from "./tool-registry";
import { SummaryTool } from "../tools/summary";
import { DecisionTool } from "../tools/decision";
import { TaskTool } from "../tools/task";
import { TranscriptTool } from "../tools/transcript";
import { VisionTool } from "../tools/vision";
import { MemoryTool } from "../tools/memory";
import { SearchTool } from "../tools/search";
import { SlackTool } from "../tools/slack";

export function initializeRegistry(): ToolRegistry {
  const registry = ToolRegistry.getInstance();
  
  // Clear registry to avoid duplicate loading errors in hot reload development
  registry.clear();

  // Register all standardized tools
  registry.registerTool(new SummaryTool());
  registry.registerTool(new DecisionTool());
  registry.registerTool(new TaskTool());
  registry.registerTool(new TranscriptTool());
  registry.registerTool(new VisionTool());
  registry.registerTool(new MemoryTool());
  registry.registerTool(new SearchTool());
  registry.registerTool(new SlackTool());

  return registry;
}
