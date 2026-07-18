import { initializeRegistry } from "../registry/loader";
import { ToolRegistry } from "../registry/tool-registry";
import { SummaryInputSchema } from "../tools/summary/schema";
import { DecisionInputSchema } from "../tools/decision/schema";
import { TaskInputSchema } from "../tools/task/schema";
import { TranscriptInputSchema } from "../tools/transcript/schema";
import { VisionInputSchema } from "../tools/vision/schema";
import { MemoryInputSchema } from "../tools/memory/schema";
import { SearchInputSchema } from "../tools/search/schema";
import { SlackInputSchema } from "../tools/slack/schema";

async function runTests() {
  console.log("=========================================");
  console.log("Running BOLMEET Agent Tools Unit Test Suite");
  console.log("=========================================\n");

  let passes = 0;
  let fails = 0;

  function assert(condition: boolean, testName: string) {
    if (condition) {
      console.log(`✅ PASS: ${testName}`);
      passes++;
    } else {
      console.error(`❌ FAIL: ${testName}`);
      fails++;
    }
  }

  // 1. Tool Registry Test
  try {
    const registry = initializeRegistry();
    assert(registry.getAllTools().length === 8, "Registry loaded exactly 8 standard tools");
    
    const searchTools = registry.getToolsByCategory("search");
    assert(searchTools.length === 2, "Registry discovered exactly 2 tools under 'search' category");
    
    const meta = registry.discoverCapabilities();
    assert(meta["summary-tool"] !== undefined, "Registry exposes dynamic summary capabilities metadata");
  } catch (err) {
    console.error("Registry initialization failed:", err);
    fails++;
  }

  // 2. Input validation schemas test
  const validUUID = "a59e19d7-86c0-4ef1-be07-88ad8f8ff23a";
  const invalidUUID = "not-a-uuid";

  // Summary Tool Schema Validation
  assert(SummaryInputSchema.safeParse({ meetingId: validUUID }).success, "Summary Tool Schema: accepts valid UUID");
  assert(!SummaryInputSchema.safeParse({ meetingId: invalidUUID }).success, "Summary Tool Schema: rejects invalid UUID");

  // Decision Tool Schema Validation
  assert(DecisionInputSchema.safeParse({ meetingId: validUUID }).success, "Decision Tool Schema: accepts valid UUID");
  assert(!DecisionInputSchema.safeParse({ meetingId: invalidUUID }).success, "Decision Tool Schema: rejects invalid UUID");

  // Task Tool Schema Validation
  assert(TaskInputSchema.safeParse({ meetingId: validUUID }).success, "Task Tool Schema: accepts valid UUID");
  assert(!TaskInputSchema.safeParse({ meetingId: invalidUUID }).success, "Task Tool Schema: rejects invalid UUID");

  // Transcript Tool Schema Validation
  const validTranscript = {
    meetingId: validUUID,
    speakerName: "Alice",
    content: "Hello team",
    startTime: 10,
    endTime: 15,
    confidence: 0.95
  };
  assert(TranscriptInputSchema.safeParse(validTranscript).success, "Transcript Tool Schema: accepts valid inputs payload");
  assert(!TranscriptInputSchema.safeParse({ ...validTranscript, content: "" }).success, "Transcript Tool Schema: rejects empty content");

  // Vision Tool Schema Validation
  const validVisionInput = {
    imageBuffer: Buffer.from("mock-image"),
    transcriptContext: "Sample context"
  };
  assert(VisionInputSchema.safeParse(validVisionInput).success, "Vision Tool Schema: accepts valid Buffer");
  assert(!VisionInputSchema.safeParse({ imageBuffer: "not-a-buffer" }).success, "Vision Tool Schema: rejects string instead of Buffer");

  // Memory Tool Schema Validation
  assert(MemoryInputSchema.safeParse({ query: "pricing", limit: 3 }).success, "Memory Tool Schema: accepts valid query and limit");
  assert(!MemoryInputSchema.safeParse({ query: "" }).success, "Memory Tool Schema: rejects empty query");

  // Search Tool Schema Validation
  assert(SearchInputSchema.safeParse({ query: "launch" }).success, "Search Tool Schema: accepts valid query");
  assert(!SearchInputSchema.safeParse({ query: "" }).success, "Search Tool Schema: rejects empty query");

  // Slack Tool Schema Validation
  assert(SlackInputSchema.safeParse({ meetingId: validUUID }).success, "Slack Tool Schema: accepts valid UUID");
  assert(!SlackInputSchema.safeParse({ meetingId: invalidUUID }).success, "Slack Tool Schema: rejects invalid UUID");

  console.log("\n=========================================");
  console.log("Unit Test Suite Execution Completed!");
  console.log(`Passed: ${passes} | Failed: ${fails}`);
  console.log("=========================================");

  if (fails > 0) {
    process.exit(1);
  }
}

runTests();
