import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { chromium } from "playwright";
import { assertConfigReady, loadConfig } from "./lib/config.mjs";
import { distDir, repoRoot } from "./lib/paths.mjs";

const { config } = loadConfig();
assertConfigReady(config);

const cdpPort = Number(process.env.CDP_PORT || config.browser.remoteDebuggingPort || 9222);
const cdpUrl = process.env.CDP_URL || `http://127.0.0.1:${cdpPort}`;
const zipPath = resolveZipPath();
const assetPaths = {
  smallPromo: resolveAsset("store-assets/promo-small-440x280.png"),
  marqueePromo: resolveAsset("store-assets/promo-marquee-1400x560.png"),
  screenshots: [
    resolveAsset("store-assets/screenshot-1-enable-checkboxes-1280x800.png"),
    resolveAsset("store-assets/screenshot-2-select-chats-1280x800.png"),
    resolveAsset("store-assets/screenshot-3-review-delete-flow-1280x800.png")
  ]
};

const rl = readline.createInterface({
  input,
  output
});

function resolveAsset(relativePath) {
  const absolutePath = path.join(repoRoot, relativePath);
  if (!fs.existsSync(absolutePath)) {
    throw new Error(`Missing required asset: ${relativePath}`);
  }
  return absolutePath;
}

function resolveZipPath() {
  const version = JSON.parse(fs.readFileSync(path.join(repoRoot, "manifest.json"), "utf8")).version;
  const zipFile = path.join(distDir, `chatgpt-bulk-delete-extension-v${version}.zip`);
  if (!fs.existsSync(zipFile)) {
    throw new Error(`Missing packaged ZIP: ${zipFile}. Run npm run publish:zip first.`);
  }
  return zipFile;
}

async function pause(message) {
  await rl.question(`${message}\nPress Enter to continue... `);
}

async function connect() {
  console.log(`Connecting to ${cdpUrl}`);
  return chromium.connectOverCDP(cdpUrl);
}

async function getWorkingPage(browser) {
  const context = browser.contexts()[0];
  if (!context) {
    throw new Error("The CDP browser session has no default context. Launch Chromium first, then retry.");
  }
  const page = context.pages()[0] ?? await context.newPage();
  await page.bringToFront();
  return page;
}

async function waitForPageStable(page) {
  await page.waitForLoadState("domcontentloaded");
  await page.waitForTimeout(1200);
}

async function findControl(page, labelCandidates, { includeFile = false } = {}) {
  const handle = await page.evaluateHandle(({ labelCandidates, includeFile }) => {
    const normalize = (value) => value.replace(/\s+/g, " ").trim().toLowerCase();
    const patterns = labelCandidates.map(normalize);

    const textMatches = (value) => {
      const normalized = normalize(value || "");
      return patterns.some((pattern) => normalized.includes(pattern));
    };

    const controlsSelector = includeFile
      ? "input[type='file']"
      : "input:not([type='file']), textarea, select, [contenteditable='true'], [role='textbox'], [role='combobox']";

    const textElements = Array.from(document.querySelectorAll("body *"))
      .filter((element) => {
        const text = element.textContent || "";
        if (!textMatches(text)) {
          return false;
        }
        const style = window.getComputedStyle(element);
        return style.display !== "none" && style.visibility !== "hidden";
      });

    const seen = new Set();

    const rankControl = (control) => {
      if (!control || seen.has(control)) {
        return null;
      }
      seen.add(control);
      if (control instanceof HTMLInputElement && control.type === "hidden") {
        return null;
      }
      return control;
    };

    for (const element of textElements) {
      const labelFor = element.getAttribute("for");
      if (labelFor) {
        const direct = rankControl(document.getElementById(labelFor));
        if (direct) {
          return direct;
        }
      }

      let current = element;
      for (let depth = 0; current && depth < 5; depth += 1) {
        const directControl = current.matches?.(controlsSelector) ? current : null;
        const descendantControl = current.querySelector?.(controlsSelector);
        const candidate = rankControl(directControl || descendantControl);
        if (candidate) {
          return candidate;
        }
        current = current.parentElement;
      }
    }

    return null;
  }, { labelCandidates, includeFile });

  const element = handle.asElement();
  if (!element) {
    return null;
  }

  return element;
}

async function fillTextField(page, labelCandidates, value) {
  const control = await findControl(page, labelCandidates);
  if (!control) {
    console.log(`Skipping missing field: ${labelCandidates[0]}`);
    return false;
  }

  const tagName = await control.evaluate((node) => node.tagName.toLowerCase());
  if (tagName === "select") {
    const didSelect = await selectDropdownValue(page, labelCandidates, value);
    return didSelect;
  }

  await control.click({
    force: true
  });

  const isEditable = await control.evaluate((node) => node instanceof HTMLElement && node.isContentEditable);
  if (isEditable) {
    await control.evaluate((node, nextValue) => {
      node.textContent = "";
      node.dispatchEvent(new InputEvent("input", { bubbles: true }));
      node.textContent = nextValue;
      node.dispatchEvent(new InputEvent("input", { bubbles: true }));
      node.dispatchEvent(new Event("change", { bubbles: true }));
    }, value);
    return true;
  }

  await control.fill(value);
  return true;
}

async function selectDropdownValue(page, labelCandidates, value) {
  const control = await findControl(page, labelCandidates);
  if (!control) {
    return false;
  }

  const tagName = await control.evaluate((node) => node.tagName.toLowerCase());
  if (tagName === "select") {
    await control.selectOption({ label: value }).catch(async () => {
      await control.selectOption({ value });
    });
    return true;
  }

  await control.click({
    force: true
  });
  const option = page.getByRole("option", { name: new RegExp(value, "i") }).first();
  if (await option.count()) {
    await option.click();
    return true;
  }

  const fallback = page.locator(`text=/^${escapeRegExp(value)}$/i`).first();
  if (await fallback.count()) {
    await fallback.click();
    return true;
  }

  console.log(`Could not select dropdown value for ${labelCandidates[0]} -> ${value}`);
  return false;
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function uploadFileIntoLabeledInput(page, labelCandidates, filePaths) {
  const control = await findControl(page, labelCandidates, { includeFile: true });
  if (!control) {
    console.log(`Skipping missing upload control: ${labelCandidates[0]}`);
    return false;
  }

  await control.setInputFiles(filePaths);
  return true;
}

async function maybeClick(page, role, namePattern) {
  const locator = page.getByRole(role, { name: namePattern }).first();
  if (await locator.count()) {
    await locator.click();
    return true;
  }
  return false;
}

async function ensureDashboard(page) {
  const destination = config.dashboard.draftUrl || config.dashboard.url;
  await page.goto(destination, {
    waitUntil: "domcontentloaded"
  });
  await waitForPageStable(page);

  const url = page.url();
  if (/accounts\.google\.com|signin/i.test(url)) {
    await pause(
      "Chrome Web Store session is not authenticated yet. Complete Google login and any 2FA in the attached Chromium window."
    );
    await waitForPageStable(page);
  }
}

async function uploadExtensionZip(page) {
  await maybeClick(page, "button", /add new item|new item|upload/i);
  await waitForPageStable(page);

  const uploadWorked = await uploadFileIntoLabeledInput(page, ["upload", "zip", "item"], zipPath);
  if (!uploadWorked) {
    const genericInput = page.locator("input[type='file']").first();
    if (await genericInput.count()) {
      await genericInput.setInputFiles(zipPath);
    } else {
      await pause(`Could not find the ZIP upload control automatically. Upload this file manually: ${zipPath}`);
    }
  }

  await waitForPageStable(page);
}

async function fillStoreListing(page) {
  await fillTextField(page, ["language"], config.language);
  await fillTextField(page, ["category"], config.category);
  await fillTextField(page, ["short description", "summary"], config.shortDescription);
  await fillTextField(page, ["description", "detailed description", "full description"], config.detailedDescription);
  await fillTextField(page, ["privacy policy"], config.privacyPolicyUrl);
  await fillTextField(page, ["support"], config.supportUrl);

  if (config.homepageUrl) {
    await fillTextField(page, ["website", "homepage"], config.homepageUrl);
  }

  await uploadFileIntoLabeledInput(page, ["small promotional", "promotional tile", "440 x 280"], assetPaths.smallPromo);
  await uploadFileIntoLabeledInput(page, ["marquee", "1400 x 560"], assetPaths.marqueePromo);
  await uploadFileIntoLabeledInput(page, ["screenshots", "screenshot"], assetPaths.screenshots);
}

async function fillPrivacySection(page) {
  await maybeClick(page, "tab", /privacy/i);
  await maybeClick(page, "link", /privacy/i);
  await waitForPageStable(page);

  await fillTextField(page, ["single purpose"], config.privacy.singlePurposeDescription);
  await fillTextField(page, ["data disclosure", "data handling", "how you handle data"], config.privacy.dataDisclosureNotes.join("\n"));
  await fillTextField(page, ["storage"], config.privacy.permissionJustifications.storage);
  await fillTextField(page, ["tabs"], config.privacy.permissionJustifications.tabs);
  await fillTextField(page, ["host permissions", "host access"], config.privacy.permissionJustifications.hostPermissions);

  const booleanButtons = [
    /not sold/i,
    /not transferred/i,
    /single purpose/i
  ];

  for (const pattern of booleanButtons) {
    await maybeClick(page, "radio", pattern);
    await maybeClick(page, "checkbox", pattern);
  }
}

async function fillReviewerInstructions(page) {
  await maybeClick(page, "tab", /test instructions|review/i);
  await maybeClick(page, "link", /test instructions|review/i);
  await waitForPageStable(page);

  await fillTextField(page, ["test instructions", "review instructions", "notes to reviewer"], config.reviewerInstructions.join("\n"));
}

async function saveOrContinue(page) {
  const candidates = [
    ["button", /save draft|save/i],
    ["button", /continue|next/i],
    ["button", /done/i]
  ];

  for (const [role, pattern] of candidates) {
    await maybeClick(page, role, pattern);
    await page.waitForTimeout(600);
  }
}

async function maybeSubmit(page) {
  if (!config.dashboard.submitForReview) {
    console.log("Config is set to stop before final submission.");
    return;
  }

  await maybeClick(page, "button", /submit for review|submit/i);
  await pause("Review the final policy attestations in Chromium. Complete any required confirmations manually.");
}

const browser = await connect();

try {
  const page = await getWorkingPage(browser);
  await ensureDashboard(page);
  await uploadExtensionZip(page);
  await fillStoreListing(page);
  await saveOrContinue(page);
  await fillPrivacySection(page);
  await saveOrContinue(page);
  await fillReviewerInstructions(page);
  await saveOrContinue(page);
  await maybeSubmit(page);

  console.log("Web Store automation pass complete.");
  console.log("Review the draft in Chromium, then submit manually or set dashboard.submitForReview=true.");
} finally {
  await rl.close();
  await browser.close();
}
