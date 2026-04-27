# Chrome Web Store Publish Checklist

## Package checks

- Confirm `manifest.json` includes `name`, `version`, `description`, and `icons`.
- Confirm all manifest icon paths exist and point to PNG files.
- Confirm the package does not include local-machine paths, internal notes, or test artifacts.
- Reload the unpacked extension and run a manual smoke test before zipping.

## Runtime smoke test

- Open `https://chatgpt.com/`.
- Open the extension popup and enable checkboxes.
- Verify checkbox injection appears beside visible chats.
- Select several disposable chats.
- Start the delete flow and confirm the in-page action bar stays within bounds.
- Confirm the native ChatGPT delete workflow completes for at least one test chat.

## Listing assets

- Upload `store-assets/promo-small-440x280.png` as the required small promotional image.
- Upload `store-assets/promo-marquee-1400x560.png` if you want the optional marquee asset available.
- Upload the screenshots in this order:
  1. `screenshot-1-enable-checkboxes-1280x800.png`
  2. `screenshot-2-select-chats-1280x800.png`
  3. `screenshot-3-review-delete-flow-1280x800.png`

## Listing fields

- Title and description: use `docs/CHROME_WEB_STORE_LISTING.md`
- Privacy policy URL: host `docs/PRIVACY_POLICY.md` publicly and paste that URL into the dashboard
- Support URL: host `docs/SUPPORT.md` publicly and paste that URL into the dashboard
- Homepage URL: add your final public homepage if available
- Category: `Productivity`

## Privacy practices tab

- Single purpose: selective bulk deletion of ChatGPT sidebar chats
- Declare the extension's minimal permissions and copy the justifications from `docs/CHROME_WEB_STORE_LISTING.md`
- Disclose that the extension accesses visible chat titles and URLs on supported ChatGPT pages to let the user select and delete chats
- Certify that data is not sold or transferred and is used only for the extension's single purpose

## Pre-submit reminders

- Replace all placeholder URLs and support contact fields.
- Make sure screenshots reflect the latest shipped UI.
- Check that listing copy does not imply affiliation with OpenAI.
- Bump the extension version before uploading a changed ZIP.
