import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd());

import { GeminiProvider } from "../services/ai/providers/gemini/client";

async function main() {
  console.log("=== Gemini Connection Test ===");
  try {
    const provider = new GeminiProvider();
    console.log("Testing text generation with Gemini...");
    const response = await provider.generate("Respond with 'Gemini connection is working!' if you can read this.");
    console.log("\n✅ SUCCESS! Response from Gemini:", response);
  } catch (err: any) {
    console.error("\n❌ GEMINI CONNECTION TEST FAILED!");
    console.error(err.message || err);
  }
}

main();
