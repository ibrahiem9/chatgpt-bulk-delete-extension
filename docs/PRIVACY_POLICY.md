# Privacy Policy for ChatGPT Bulk Delete

Last updated: `2026-04-26`

## Summary

ChatGPT Bulk Delete is a Chrome extension that helps users selectively bulk-delete their own chats from the ChatGPT sidebar. The extension runs locally in the browser and does not send user data to external servers.

## What the extension accesses

To provide its single purpose, the extension accesses the following information on supported ChatGPT pages:

- Visible conversation titles shown in the sidebar
- Conversation URLs needed to identify the selected chats
- Local extension state such as whether checkbox mode is enabled, which chats are selected, and delete-run status

## How the extension uses data

The extension uses the accessed data only to:

- render checkbox controls beside eligible chats
- track which chats the user selected
- display selection and run status in the extension popup
- drive the native ChatGPT delete workflow for the chats the user selected

## Data storage

The extension stores the following information in Chrome extension storage on the local device:

- checkbox-mode setting
- selected chat state for the current session
- delete-run status and counters

The extension does not upload this data to external servers.

## Data sharing

The extension does not sell, share, or transfer user data to third parties.

## Remote services

The extension does not operate its own backend service and does not transmit conversation titles, URLs, or selection data to remote APIs.

## Permissions

The extension requests only the permissions needed for its single purpose:

- `storage`
- `tabs`
- host access limited to `https://chatgpt.com/*` and `https://chat.openai.com/*`

## User choices

Users can:

- enable or disable checkbox mode from the extension popup
- uninstall the extension at any time from Chrome
- clear extension data using Chrome's extension management tools

## Contact

For privacy questions, replace this placeholder with your public contact method before publishing:

- `REPLACE_WITH_SUPPORT_EMAIL_OR_FORM`
