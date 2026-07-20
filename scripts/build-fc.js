const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

async function run() {
  try {
    const rootDir = path.resolve(__dirname, "..");
    const deployDir = path.join(rootDir, "deploy-fc");

    console.log("=== 1. Starting Next.js Production Build ===");
    execSync("npm run build", { stdio: "inherit", cwd: rootDir });

    console.log("\n=== 2. Cleaning and preparing deploy-fc package ===");
    if (fs.existsSync(deployDir)) {
      fs.rmSync(deployDir, { recursive: true, force: true });
    }
    fs.mkdirSync(deployDir, { recursive: true });

    const standaloneDir = path.join(rootDir, ".next", "standalone");
    if (!fs.existsSync(standaloneDir)) {
      throw new Error("Next.js standalone build output was not found. Verify output: 'standalone' is set in next.config.ts.");
    }

    console.log("=== 3. Copying standalone build files ===");
    fs.cpSync(standaloneDir, deployDir, { recursive: true, dereference: true });

    console.log("=== 4. Copying static and public assets ===");
    const staticSrc = path.join(rootDir, ".next", "static");
    const staticDest = path.join(deployDir, ".next", "static");
    if (fs.existsSync(staticSrc)) {
      fs.cpSync(staticSrc, staticDest, { recursive: true, dereference: true });
    }

    const publicSrc = path.join(rootDir, "public");
    const publicDest = path.join(deployDir, "public");
    if (fs.existsSync(publicSrc)) {
      fs.cpSync(publicSrc, publicDest, { recursive: true, dereference: true });
    }

    console.log("=== 5. Writing custom bootstrap shell script ===");
    const bootstrapPath = path.join(deployDir, "bootstrap");
    const bootstrapContent = `#!/bin/bash
export PORT=9000
export HOSTNAME="0.0.0.0"
node server.js
`;
    fs.writeFileSync(bootstrapPath, bootstrapContent, { encoding: "utf8", mode: 0o755 });

    console.log("\n=== Build Completed Successfully! ===");
    console.log(`Your deployment folder is located at: ${deployDir}`);
    console.log("You can now run 's deploy' in the project root to push to Alibaba Cloud Function Compute.");

  } catch (err) {
    console.error("\n❌ Build failed:", err.message);
    process.exit(1);
  }
}

run();
