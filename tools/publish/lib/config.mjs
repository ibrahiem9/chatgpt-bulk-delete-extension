import fs from "node:fs";
import path from "node:path";
import { repoRoot } from "./paths.mjs";

const DEFAULT_CONFIG_NAME = "publish.config.json";
const EXAMPLE_CONFIG_NAME = "publish.config.example.json";
const PLACEHOLDER_PREFIX = "REPLACE_WITH_";

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function resolveConfigPath() {
  if (process.env.PUBLISH_CONFIG) {
    return path.resolve(process.cwd(), process.env.PUBLISH_CONFIG);
  }

  const localConfig = path.join(repoRoot, DEFAULT_CONFIG_NAME);
  if (fs.existsSync(localConfig)) {
    return localConfig;
  }

  return path.join(repoRoot, EXAMPLE_CONFIG_NAME);
}

export function loadConfig() {
  const configPath = resolveConfigPath();
  const config = readJson(configPath);
  const usingExampleConfig = path.basename(configPath) === EXAMPLE_CONFIG_NAME;

  return {
    config,
    configPath,
    usingExampleConfig
  };
}

function collectStringValues(value, currentPath = [], results = []) {
  if (typeof value === "string") {
    results.push({
      keyPath: currentPath.join("."),
      value
    });
    return results;
  }

  if (Array.isArray(value)) {
    value.forEach((entry, index) => collectStringValues(entry, [...currentPath, String(index)], results));
    return results;
  }

  if (value && typeof value === "object") {
    for (const [key, entry] of Object.entries(value)) {
      collectStringValues(entry, [...currentPath, key], results);
    }
  }

  return results;
}

export function findPlaceholderValues(config) {
  return collectStringValues(config).filter(({ value }) => value.includes(PLACEHOLDER_PREFIX));
}

export function assertConfigReady(config, { allowExample = false } = {}) {
  const placeholders = findPlaceholderValues(config);
  if (!allowExample && placeholders.length > 0) {
    const formatted = placeholders.map(({ keyPath, value }) => `- ${keyPath}: ${value}`).join("\n");
    throw new Error(`Publishing config still contains placeholder values:\n${formatted}`);
  }
}

export function resolveConfiguredPath(value) {
  if (!value) {
    return "";
  }

  if (path.isAbsolute(value)) {
    return value;
  }

  return path.join(repoRoot, value);
}
