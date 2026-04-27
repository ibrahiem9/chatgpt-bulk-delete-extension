import { assertConfigReady, findPlaceholderValues, loadConfig } from "./lib/config.mjs";

const { config, configPath, usingExampleConfig } = loadConfig();
const placeholders = findPlaceholderValues(config);

console.log(`Loaded config: ${configPath}`);

if (usingExampleConfig) {
  console.log("Using the example config. Copy it to publish.config.json before running the live Web Store flow.");
}

if (placeholders.length > 0) {
  console.log("Placeholder values still present:");
  for (const { keyPath, value } of placeholders) {
    console.log(`- ${keyPath}: ${value}`);
  }
  process.exitCode = 1;
} else {
  assertConfigReady(config, { allowExample: true });
  console.log("Publishing config looks ready.");
}
