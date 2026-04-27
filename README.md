# ChatGPT Bulk Delete

Chrome extension for selective bulk deletion inside the live ChatGPT sidebar.

## Current scope

- Keep sidebar checkbox injection disabled by default until the user enables it from the popup.
- Keep the selected set in the current page session only.
- Render an in-page floating action bar with selected count, `Clear Selection`, `Cancel Run`, and `Delete Selected`.
- Confirm large delete batches with a typed `DELETE` gate.
- Delete selected chats sequentially through ChatGPT's existing menu and confirmation flow.
- Show selection and run status in the popup.

## Load in Chrome

1. Open `chrome://extensions`.
2. Enable Developer mode.
3. Choose **Load unpacked**.
4. Select the `chatgpt-bulk-delete-extension` directory.

## How it works

- `content.js`: injects sidebar checkboxes, maintains selection state, renders the floating action bar, and drives UI deletion.
- `background.js`: relays popup actions to the active ChatGPT tab and stores selection/run snapshots.
- `popup.html` / `popup.js`: minimal status, failure log, refresh, and cancel controls.

## Test flow

1. Open `https://chatgpt.com/` and make sure the sidebar is visible.
2. Click `Enable checkboxes` in the extension popup.
3. Refresh sidebar controls from the popup if the checkboxes do not appear after ChatGPT rerenders.
4. Select one disposable chat with its injected checkbox.
5. Click `Delete Selected` in the floating in-page bar.
6. Confirm the delete in the extension modal and verify the chat disappears.
7. Repeat with several disposable chats and test cancellation mid-run.

## Known limitations

- ChatGPT DOM selectors are heuristic and will need maintenance when the sidebar layout changes.
- The checkbox injection adds padding and an overlay control to native chat rows, so minor layout tuning is likely still needed against the live UI.
- Selection is not restored after reload or navigation.
- Archived chats, project scoping, and resumable runs after reload are not implemented.

## Privacy

- The extension runs locally in the browser and does not send chat data to external servers.
- Selection state and run status are stored only in Chrome extension storage on the local device.

## Publishing files

- Store listing copy: `docs/CHROME_WEB_STORE_LISTING.md`
- Privacy policy draft: `docs/PRIVACY_POLICY.md`
- Support draft: `docs/SUPPORT.md`
- Publish checklist: `docs/PUBLISH_CHECKLIST.md`
- Playwright publishing workflow: `docs/PUBLISH_AUTOMATION.md`
- Store image inventory: `store-assets/README.md`
