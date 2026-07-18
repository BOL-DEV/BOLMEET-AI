import fs from "fs";
import path from "path";

/**
 * Loads dynamic markdown/text prompt asset files stored in the prompts directory.
 */
export function loadPromptAsset(filename: string): string {
  try {
    const filePath = path.resolve(process.cwd(), "services/agent/prompts", filename);
    if (fs.existsSync(filePath)) {
      return fs.readFileSync(filePath, "utf-8");
    }
    console.warn(`[Prompt Loader] Asset file not found: ${filePath}`);
  } catch (err) {
    console.error(`[Prompt Loader] Error reading asset: ${filename}`, err);
  }
  return "";
}
