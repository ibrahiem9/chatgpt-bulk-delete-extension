import fs from "node:fs";
import path from "node:path";
import { assertConfigReady, loadConfig } from "./lib/config.mjs";
import { markdownToHtml, renderHtmlDocument } from "./lib/markdown.mjs";
import { publicSiteDir, repoRoot } from "./lib/paths.mjs";

const { config } = loadConfig();
assertConfigReady(config);

const replacements = new Map([
  ["REPLACE_WITH_SUPPORT_EMAIL_OR_FORM", config.supportEmail],
  ["REPLACE_WITH_PUBLIC_PRIVACY_POLICY_URL", config.privacyPolicyUrl],
  ["REPLACE_WITH_PUBLIC_SUPPORT_URL", config.supportUrl],
  ["REPLACE_WITH_PUBLIC_HOMEPAGE_URL", config.homepageUrl || ""]
]);

function fillPlaceholders(markdown) {
  let output = markdown;
  for (const [needle, value] of replacements.entries()) {
    output = output.replaceAll(needle, value);
  }
  return output;
}

function renderMarkdownPage(sourceFile, outputFileName, title, canonicalUrl = "") {
  const sourcePath = path.join(repoRoot, "docs", sourceFile);
  const markdown = fillPlaceholders(fs.readFileSync(sourcePath, "utf8"));
  const body = [
    `<div class="eyebrow">${config.storeName}</div>`,
    markdownToHtml(markdown),
    `<p class="meta">${config.notAffiliatedStatement}</p>`
  ].join("\n");
  const html = renderHtmlDocument({
    title,
    body,
    canonicalUrl
  });

  fs.writeFileSync(path.join(publicSiteDir, outputFileName), html);
}

function renderHomepage() {
  const reviewerSteps = config.reviewerInstructions
    .map((step) => `<li>${step}</li>`)
    .join("");

  const body = `
    <div class="eyebrow">Chrome Extension</div>
    <h1>${config.storeName}</h1>
    <p>${config.shortDescription}</p>
    <h2>What It Does</h2>
    <p>${config.detailedDescription.split("\n\n")[0]}</p>
    <h2>Reviewer Notes</h2>
    <ul>${reviewerSteps}</ul>
    <p class="meta">${config.notAffiliatedStatement}</p>
  `;

  const html = renderHtmlDocument({
    title: config.storeName,
    body,
    canonicalUrl: config.homepageUrl || ""
  });

  fs.writeFileSync(path.join(publicSiteDir, "index.html"), html);
}

fs.rmSync(publicSiteDir, {
  recursive: true,
  force: true
});
fs.mkdirSync(publicSiteDir, {
  recursive: true
});

renderMarkdownPage("PRIVACY_POLICY.md", "privacy-policy.html", `${config.storeName} Privacy Policy`, config.privacyPolicyUrl);
renderMarkdownPage("SUPPORT.md", "support.html", `${config.storeName} Support`, config.supportUrl);
renderHomepage();

console.log(`Rendered static publish docs to ${publicSiteDir}`);
