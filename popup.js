const ids = {
  cancelButton: "cancelButton",
  deletedCount: "deletedCount",
  discoveredCount: "discoveredCount",
  failedCount: "failedCount",
  failureBlock: "failureBlock",
  failureList: "failureList",
  refreshButton: "refreshButton",
  sampleHint: "sampleHint",
  sampleList: "sampleList",
  selectedCount: "selectedCount",
  statusText: "statusText",
  toggleCheckboxesButton: "toggleCheckboxesButton",
};

const elements = Object.fromEntries(
  Object.entries(ids).map(([key, id]) => [key, document.getElementById(id)])
);

function setStatus(message) {
  elements.statusText.textContent = message;
}

async function sendMessage(message) {
  const response = await chrome.runtime.sendMessage(message);
  if (!response?.ok) {
    throw new Error(response?.error || "The extension request failed.");
  }
  return response.result;
}

function renderSample(selectionState) {
  elements.sampleList.replaceChildren();

  const sample = selectionState?.sample || [];
  if (!sample.length) {
    const item = document.createElement("li");
    item.textContent = "No selected chats.";
    elements.sampleList.appendChild(item);
    elements.sampleHint.textContent = "No selection yet";
    return;
  }

  for (const chat of sample) {
    const item = document.createElement("li");
    item.textContent = chat.title;
    elements.sampleList.appendChild(item);
  }

  elements.sampleHint.textContent = `${selectionState.selectedCount} selected`;
}

function renderFailures(runState) {
  elements.failureList.replaceChildren();

  const failures = runState?.failures || [];
  if (!failures.length) {
    elements.failureBlock.classList.add("hidden");
    return;
  }

  for (const failure of failures) {
    const item = document.createElement("li");
    item.textContent = `${failure.title}: ${failure.error}`;
    elements.failureList.appendChild(item);
  }

  elements.failureBlock.classList.remove("hidden");
}

function renderSnapshots({ selectionState, runState, settingsState }) {
  elements.discoveredCount.textContent = String(selectionState?.totalDiscovered || 0);
  elements.selectedCount.textContent = String(selectionState?.selectedCount || 0);
  elements.deletedCount.textContent = String(runState?.deleted || 0);
  elements.failedCount.textContent = String(runState?.failed || 0);
  elements.toggleCheckboxesButton.textContent = settingsState?.checkboxesEnabled
    ? "Disable checkboxes"
    : "Enable checkboxes";

  if (runState?.status === "running") {
    setStatus(`Deleting: ${runState.currentTitle || "working..."}`);
  } else if (runState?.status === "cancelled") {
    setStatus("Delete run cancelled.");
  } else if (runState?.status === "completed_with_failures") {
    setStatus("Delete run finished with failures.");
  } else if (runState?.status === "completed") {
    setStatus("Delete run completed.");
  } else if (!settingsState?.checkboxesEnabled) {
    setStatus("Checkbox mode is off. Enable it before selecting chats in the sidebar.");
  } else if (selectionState?.selectedCount) {
    setStatus(`${selectionState.selectedCount} chat${selectionState.selectedCount === 1 ? "" : "s"} selected in the sidebar.`);
  } else if (selectionState?.totalDiscovered) {
    setStatus("Checkbox mode is on. Select chats directly in ChatGPT.");
  } else {
    setStatus("Open ChatGPT in the active tab to load sidebar controls.");
  }

  elements.cancelButton.disabled = runState?.status !== "running";
  renderSample(selectionState);
  renderFailures(runState);
}

async function refreshFromStorage() {
  const snapshot = await sendMessage({ type: "getSnapshot" });
  renderSnapshots(snapshot);
}

async function refreshFromActiveTab() {
  await sendMessage({
    type: "activeTabAction",
    payload: { action: "refreshSelectionUi" },
  });
  await refreshFromStorage();
}

async function handleCancel() {
  setStatus("Sending cancel request...");
  await sendMessage({
    type: "activeTabAction",
    payload: { action: "cancelRun" },
  });
  await refreshFromStorage();
}

async function handleToggleCheckboxes() {
  const snapshot = await sendMessage({ type: "getSnapshot" });
  const enabled = Boolean(snapshot?.settingsState?.checkboxesEnabled);

  setStatus(enabled ? "Disabling sidebar checkboxes..." : "Enabling sidebar checkboxes...");
  await sendMessage({
    type: "activeTabAction",
    payload: { action: "setCheckboxesEnabled", enabled: !enabled },
  });
  await refreshFromStorage();
}

elements.refreshButton.addEventListener("click", () => {
  refreshFromActiveTab().catch((error) => setStatus(error.message));
});

elements.toggleCheckboxesButton.addEventListener("click", () => {
  handleToggleCheckboxes().catch((error) => setStatus(error.message));
});

elements.cancelButton.addEventListener("click", () => {
  handleCancel().catch((error) => setStatus(error.message));
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "local") {
    return;
  }

  if (changes.selectionState?.newValue || changes.runState?.newValue || changes.settingsState?.newValue) {
    chrome.storage.local
      .get(["selectionState", "runState", "settingsState"])
      .then(renderSnapshots)
      .catch(() => {});
  }
});

refreshFromActiveTab()
  .catch(() => refreshFromStorage())
  .catch((error) => setStatus(error.message));
