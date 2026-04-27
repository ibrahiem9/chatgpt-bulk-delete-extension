# Chrome Web Store Listing

## Product summary

- Store name: `ChatGPT Bulk Delete`
- Single purpose: Let users selectively bulk-delete their own chats from the ChatGPT sidebar.
- Category suggestion: `Productivity`
- Language: `English`
- Not affiliated statement: This is an independent utility for `chatgpt.com` and `chat.openai.com`. It is not affiliated with or endorsed by OpenAI.

## Short description

Select multiple chats in the ChatGPT sidebar, then delete the selected chats in one guided run.

## Detailed description

ChatGPT Bulk Delete adds an opt-in selection mode to the ChatGPT sidebar so you can pick multiple chats and remove them in a single guided workflow.

Core workflow:

- Enable sidebar checkboxes from the extension popup.
- Select the chats you want to remove.
- Review the selected count and delete them from the in-page action bar.
- Confirm the batch before the extension drives the native ChatGPT delete flow.

What it does well:

- Keeps checkbox mode off by default until you enable it.
- Shows selected, deleted, and failed counts in the popup.
- Uses the existing ChatGPT menu and confirmation flow instead of bypassing the UI.
- Keeps state on the local device in Chrome extension storage only.

Current limitations:

- The extension depends on ChatGPT's DOM structure and may need updates if the sidebar UI changes.
- Selection does not persist across full reloads or navigation.
- Archived chats and project-specific flows are not supported yet.

## Store assets mapping

- Extension icon: `assets/icons/icon128.png`
- Small promo image: `store-assets/promo-small-440x280.png`
- Marquee promo image: `store-assets/promo-marquee-1400x560.png`
- Screenshot 1: `store-assets/screenshot-1-enable-checkboxes-1280x800.png`
- Screenshot 2: `store-assets/screenshot-2-select-chats-1280x800.png`
- Screenshot 3: `store-assets/screenshot-3-review-delete-flow-1280x800.png`

## Screenshot captions

1. Enable checkbox mode from the popup before selecting chats.
2. Select multiple chats directly in the ChatGPT sidebar.
3. Review the batch and confirm the delete flow.

## Dashboard privacy fields

### Single purpose description

This extension helps users selectively bulk-delete their own chats from the ChatGPT sidebar.

### Permission justifications

- `storage`
  Stores extension settings, selection state, and delete-run status locally on the user's device.
- `tabs`
  Detects the active ChatGPT tab and sends extension actions to that page.
- Host permissions for `https://chatgpt.com/*` and `https://chat.openai.com/*`
  Restrict the extension to ChatGPT pages so it can inject sidebar controls and run the delete workflow only where the feature is needed.

### Data disclosure notes

- The extension reads visible conversation titles and conversation URLs from the ChatGPT sidebar so the user can select and delete chats.
- The extension stores selection state and run status locally in Chrome extension storage.
- The extension does not send chat titles, URLs, or any other user data to remote servers.
- The extension does not sell or transfer user data.

## Placeholder public URLs

- Privacy policy URL: `REPLACE_WITH_PUBLIC_PRIVACY_POLICY_URL`
- Support URL: `REPLACE_WITH_PUBLIC_SUPPORT_URL`
- Homepage URL: `REPLACE_WITH_PUBLIC_HOMEPAGE_URL`
