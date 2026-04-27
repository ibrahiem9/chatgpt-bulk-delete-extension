# Support for ChatGPT Bulk Delete

## Overview

ChatGPT Bulk Delete is a focused utility for selecting and bulk-deleting chats from the ChatGPT sidebar.

## Support contact placeholders

Replace these before publishing:

- Public support URL: `REPLACE_WITH_PUBLIC_SUPPORT_URL`
- Support email or form: `REPLACE_WITH_SUPPORT_EMAIL_OR_FORM`
- Public homepage URL: `REPLACE_WITH_PUBLIC_HOMEPAGE_URL`

## When users should contact support

- The extension popup opens but no sidebar controls appear on ChatGPT.
- The ChatGPT sidebar layout changed and the delete flow no longer completes.
- A delete run reports repeated failures for chats the user can delete manually.
- Users have questions about data handling or privacy.

## Triage prompts

If a user reports a failure, ask for:

- the current Chrome version
- whether the extension was reloaded after update
- whether the issue happened on `chatgpt.com` or `chat.openai.com`
- whether the sidebar was visible
- a screenshot with personal conversation details redacted if needed

## Known limitations to mention in support replies

- The extension depends on the current ChatGPT sidebar DOM and may need updates when ChatGPT changes its UI.
- The extension does not restore selection after a full page reload.
- The extension is limited to ChatGPT pages and does not manage exported history or archived-chat workflows.
