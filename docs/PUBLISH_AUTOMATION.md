# Playwright Web Store Automation

This repo now includes a small publishing toolchain for preparing the Chrome Web Store submission and driving the dashboard through Playwright over a Chromium DevTools session.

## What it covers

- packages the extension ZIP with `manifest.json` at the archive root
- renders public privacy/support pages from the repo docs
- launches Chromium with a reusable profile and a local DevTools port
- connects Playwright to that live Chromium session over CDP
- attempts the Chrome Web Store draft flow with manual pauses for login, 2FA, and final policy confirmation

## One-time setup

1. Copy `publish.config.example.json` to `publish.config.json`.
2. Replace every placeholder value in `publish.config.json`.
3. Install the Node dependency:

```bash
npm install
```

4. Install a Chromium browser for Playwright:

```bash
npx playwright install chromium
```

If you already have a working Chromium binary elsewhere, set `browser.binaryPath` or export `CHROMIUM_PATH`.

## Prepare the listing payload

1. Validate the config:

```bash
npm run publish:check-config
```

2. Package the extension:

```bash
npm run publish:zip
```

3. Render public privacy/support pages into `dist/public-site/`:

```bash
npm run publish:render-docs
```

Upload the generated HTML files to any static host you control, then make sure the final public URLs match `publish.config.json`.

## Launch Chromium for CDP control

The recommended flow is a headed browser session with SSH port forwarding.

```bash
npm run publish:launch-browser
```

The launcher starts Chromium with:

- a reusable profile in `.chrome-webstore-profile/`
- `--remote-debugging-port` from `publish.config.json`
- a dashboard tab opened to the Chrome Web Store developer console

If you are running on a remote machine, forward the DevTools port to your local machine:

```bash
ssh -L 9222:127.0.0.1:9222 <host>
```

If the remote host has no display, either use an existing remote desktop session or run a temporary headless flow:

```bash
CHROMIUM_HEADLESS=1 npm run publish:launch-browser
```

Headless mode is suitable for automation-only retries, but it is not a good fit for manual Google login checkpoints.

## Drive the Web Store dashboard

With Chromium already running and logged in:

```bash
npm run publish:webstore
```

The script:

- connects to the live browser over CDP
- uploads the packaged ZIP
- fills listing fields using label-based heuristics
- uploads the screenshots and promo image assets
- attempts the Privacy and reviewer-instructions sections
- stops before final submission unless `dashboard.submitForReview` is set to `true`

## Manual checkpoints

You still need to handle:

- Google sign-in
- 2FA or CAPTCHA
- first-time publisher billing or legal setup
- any Chrome Web Store UI that the label heuristics fail to match
- the final submit/review confirmation if you want a human gate

## Notes

- The Playwright script is restart-safe enough for partial reruns because it reuses the same Chromium profile.
- The dashboard DOM changes periodically. If a field stops autofilling, leave the browser session open, fill that section manually, and rerun the script for the remaining sections.
- None of these publishing files are included in the extension ZIP.
