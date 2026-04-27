import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { chromium } from "playwright";
import { loadConfig, resolveConfiguredPath } from "./lib/config.mjs";
import { repoRoot } from "./lib/paths.mjs";

const SYSTEM_CANDIDATES = [
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable"
];

function resolveExecutable(config) {
  const configured = process.env.CHROMIUM_PATH || config.browser.binaryPath;
  if (configured) {
    const resolved = resolveConfiguredPath(configured);
    if (fs.existsSync(resolved)) {
      return resolved;
    }
    throw new Error(`Configured Chromium binary not found: ${resolved}`);
  }

  const playwrightPath = chromium.executablePath();
  if (playwrightPath && fs.existsSync(playwrightPath)) {
    return playwrightPath;
  }

  for (const candidate of SYSTEM_CANDIDATES) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error("No Chromium binary found. Install Playwright browsers or provide CHROMIUM_PATH.");
}

const { config } = loadConfig();
const executablePath = resolveExecutable(config);
const port = Number(process.env.CDP_PORT || config.browser.remoteDebuggingPort || 9222);
const userDataDir = resolveConfiguredPath(config.browser.userDataDir || ".chrome-webstore-profile");
const headless = Boolean(process.env.CHROMIUM_HEADLESS === "1" || config.browser.headless);

if (!headless && !process.env.DISPLAY) {
  throw new Error(
    "No DISPLAY is set for a headed Chromium session. Use SSH X forwarding, set CHROMIUM_HEADLESS=1, or provide a desktop session."
  );
}

fs.mkdirSync(userDataDir, {
  recursive: true
});

const args = [
  `--user-data-dir=${userDataDir}`,
  `--remote-debugging-port=${port}`,
  "--remote-debugging-address=127.0.0.1",
  "--no-first-run",
  "--no-default-browser-check",
  "--disable-component-update",
  "--disable-background-networking",
  "--disable-breakpad",
  "--disable-renderer-backgrounding",
  "--disable-features=Translate,OptimizationHints",
  "--window-size=1440,1200",
  "https://chrome.google.com/webstore/devconsole"
];

if (headless) {
  args.unshift("--headless=new");
}

console.log(`Chromium executable: ${executablePath}`);
console.log(`Profile dir: ${path.relative(repoRoot, userDataDir) || userDataDir}`);
console.log(`DevTools endpoint: http://127.0.0.1:${port}`);
console.log("If you are connecting from another machine, forward the port with:");
console.log(`ssh -L ${port}:127.0.0.1:${port} <host>`);

const child = spawn(executablePath, args, {
  stdio: "inherit"
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
