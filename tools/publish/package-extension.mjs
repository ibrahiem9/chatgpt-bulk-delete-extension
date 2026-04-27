import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { distDir, repoRoot, stagingDir } from "./lib/paths.mjs";

const manifestPath = path.join(repoRoot, "manifest.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));

const rootFiles = [
  "manifest.json",
  "background.js",
  "content.js",
  "popup.html",
  "popup.js",
  "popup.css"
];

function removePath(targetPath) {
  fs.rmSync(targetPath, {
    recursive: true,
    force: true
  });
}

function ensureParent(filePath) {
  fs.mkdirSync(path.dirname(filePath), {
    recursive: true
  });
}

function copyFile(relativePath) {
  const source = path.join(repoRoot, relativePath);
  const target = path.join(stagingDir, relativePath);
  if (!fs.existsSync(source)) {
    throw new Error(`Missing runtime file: ${relativePath}`);
  }

  ensureParent(target);
  fs.copyFileSync(source, target);
}

function copyDirectory(relativePath) {
  const source = path.join(repoRoot, relativePath);
  const target = path.join(stagingDir, relativePath);
  if (!fs.existsSync(source)) {
    throw new Error(`Missing runtime directory: ${relativePath}`);
  }

  fs.cpSync(source, target, {
    recursive: true
  });
}

function verifyManifestIcons() {
  const iconPaths = new Set([
    ...Object.values(manifest.icons || {}),
    ...Object.values(manifest.action?.default_icon || {})
  ]);

  for (const iconPath of iconPaths) {
    const absolutePath = path.join(repoRoot, iconPath);
    if (!fs.existsSync(absolutePath)) {
      throw new Error(`Manifest icon is missing: ${iconPath}`);
    }
  }
}

removePath(stagingDir);
fs.mkdirSync(distDir, {
  recursive: true
});
fs.mkdirSync(stagingDir, {
  recursive: true
});

verifyManifestIcons();
for (const filePath of rootFiles) {
  copyFile(filePath);
}
copyDirectory("assets");

const zipFileName = `chatgpt-bulk-delete-extension-v${manifest.version}.zip`;
const zipPath = path.join(distDir, zipFileName);
removePath(zipPath);

const result = spawnSync("zip", ["-qr", zipPath, "."], {
  cwd: stagingDir,
  stdio: "inherit"
});

if (result.status !== 0) {
  process.exit(result.status ?? 1);
}

console.log(`Created ${zipPath}`);
