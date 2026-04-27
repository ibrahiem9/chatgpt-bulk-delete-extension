import path from "node:path";
import { fileURLToPath } from "node:url";

const currentDir = path.dirname(fileURLToPath(import.meta.url));

export const repoRoot = path.resolve(currentDir, "../../..");
export const distDir = path.join(repoRoot, "dist");
export const publicSiteDir = path.join(distDir, "public-site");
export const stagingDir = path.join(distDir, ".package-staging");

export function resolveFromRepo(...segments) {
  return path.join(repoRoot, ...segments);
}
