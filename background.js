const STORAGE_KEYS = {
  selection: "selectionState",
  runState: "runState",
  settings: "settingsState",
};

function buildEmptySelectionState() {
  return {
    updatedAt: new Date().toISOString(),
    totalDiscovered: 0,
    selectedCount: 0,
    selectedChats: [],
    sample: [],
    isDeleting: false,
  };
}

function buildIdleRunState() {
  return {
    updatedAt: new Date().toISOString(),
    total: 0,
    deleted: 0,
    failed: 0,
    remaining: 0,
    status: "idle",
    currentTitle: "",
    failures: [],
  };
}

function buildDefaultSettingsState() {
  return {
    updatedAt: new Date().toISOString(),
    checkboxesEnabled: false,
  };
}

async function getSnapshot() {
  const stored = await chrome.storage.local.get([
    STORAGE_KEYS.selection,
    STORAGE_KEYS.runState,
    STORAGE_KEYS.settings,
  ]);

  return {
    [STORAGE_KEYS.selection]: stored[STORAGE_KEYS.selection] || buildEmptySelectionState(),
    [STORAGE_KEYS.runState]: stored[STORAGE_KEYS.runState] || buildIdleRunState(),
    [STORAGE_KEYS.settings]: stored[STORAGE_KEYS.settings] || buildDefaultSettingsState(),
  };
}

async function getActiveChatTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const [tab] = tabs;

  if (!tab?.id) {
    throw new Error("Open ChatGPT in the active tab first.");
  }

  const url = tab.url || "";
  if (!url.startsWith("https://chatgpt.com/") && !url.startsWith("https://chat.openai.com/")) {
    throw new Error("The active tab is not a ChatGPT page.");
  }

  return tab;
}

async function relayToActiveTab(payload) {
  const tab = await getActiveChatTab();

  try {
    const response = await chrome.tabs.sendMessage(tab.id, payload);
    if (response?.error) {
      throw new Error(response.error);
    }
    return response;
  } catch (error) {
    throw new Error(`Could not reach the ChatGPT page: ${error.message}`);
  }
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set({
    [STORAGE_KEYS.selection]: buildEmptySelectionState(),
    [STORAGE_KEYS.runState]: buildIdleRunState(),
    [STORAGE_KEYS.settings]: buildDefaultSettingsState(),
  });
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    switch (message?.type) {
      case "activeTabAction":
        return relayToActiveTab(message.payload);

      case "selectionUpdate":
        await chrome.storage.local.set({ [STORAGE_KEYS.selection]: message.payload });
        return { ok: true };

      case "stateUpdate":
        await chrome.storage.local.set({ [STORAGE_KEYS.runState]: message.payload });
        return { ok: true };

      case "settingsUpdate":
        await chrome.storage.local.set({ [STORAGE_KEYS.settings]: message.payload });
        return { ok: true };

      case "getSnapshot":
        return getSnapshot();

      case "resetSnapshots":
        await chrome.storage.local.set({
          [STORAGE_KEYS.selection]: buildEmptySelectionState(),
          [STORAGE_KEYS.runState]: buildIdleRunState(),
          [STORAGE_KEYS.settings]: buildDefaultSettingsState(),
        });
        return { ok: true };

      default:
        throw new Error(`Unsupported message type: ${message?.type || "unknown"}`);
    }
  })()
    .then((result) => sendResponse({ ok: true, result }))
    .catch((error) => sendResponse({ ok: false, error: error.message }));

  return true;
});
