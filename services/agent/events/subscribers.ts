import { EventBus } from "./event-bus";
import { WorkflowEngine } from "@/services/agent/workflow/workflow-engine";
/**
 * Initializes and wires up Event Bus subscribers.
 */
export function initializeSubscribers(): void {
  const eventBus = EventBus.getInstance();
  const workflowEngine = WorkflowEngine.getInstance();

  // 1. Subscribe to meeting.completed
  eventBus.subscribe("meeting.completed", async (event) => {
    console.log(`[Subscribers] Observed meeting.completed event. Routing to WorkflowEngine.`);
    await workflowEngine.handleEvent(event);
  });

  // 2. Subscribe to task.overdue
  eventBus.subscribe("task.overdue", async (event) => {
    console.log(`[Subscribers] Observed task.overdue event. Routing to WorkflowEngine.`);
    await workflowEngine.handleEvent(event);
  });

  // 3. Subscribe to user.request
  eventBus.subscribe("user.request", async (event) => {
    console.log(`[Subscribers] Observed user.request event. Routing to WorkflowEngine.`);
    await workflowEngine.handleEvent(event);
  });

  console.log("[Subscribers] Finished registering platform workflow event listeners.");
}
