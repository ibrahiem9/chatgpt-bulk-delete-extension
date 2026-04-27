const runtimeState = {
  cancelRequested: false,
  checkboxesEnabled: false,
  isDeleting: false,
  discoveredChats: new Map(),
  selectedKeys: new Set(),
  observer: null,
  renderScheduled: false,
  lastPublishedSelectionSignature: "",
  lastPublishedRunSignature: "",
  lastPublishedSettingsSignature: "",
};

const DEFAULT_DELETE_DELAY_MS = 900;
const MAX_SCAN_PASSES = 28;
const RENDER_DEBOUNCE_MS = 80;
const TYPED_CONFIRM_THRESHOLD = 10;
const STYLE_ID = "cbd-extension-style";
const ACTION_BAR_ID = "cbd-action-bar";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeWhitespace(value) {
  return (value || "").replace(/\s+/g, " ").trim();
}

function elementText(element) {
  if (!element) {
    return "";
  }

  const clone = element.cloneNode(true);
  clone.querySelectorAll("button, svg, img, input, label").forEach((node) => node.remove());
  return normalizeWhitespace(clone.textContent || element.textContent || "");
}

function conversationHrefToId(href) {
  const match = href.match(/\/c\/([^/?#]+)/i);
  return match?.[1] || null;
}

function looksLikeConversationHref(href) {
  return /\/c\/[^/?#]+/i.test(href || "");
}

function chatKeyFromSummary(chat) {
  return chat?.id || chat?.url || "";
}

function isVisibleElement(element) {
  if (!element || !(element instanceof Element)) {
    return false;
  }

  const style = window.getComputedStyle(element);
  const rect = element.getBoundingClientRect();
  return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
}

function getConversationLinks(root = document) {
  return Array.from(root.querySelectorAll("a[href]")).filter((anchor) => {
    const href = anchor.getAttribute("href") || "";
    return (looksLikeConversationHref(href) || looksLikeConversationHref(anchor.href || "")) && isVisibleElement(anchor);
  });
}

function findScrollableChatContainer() {
  const anchors = getConversationLinks();

  for (const anchor of anchors) {
    let node = anchor.parentElement;
    while (node && node !== document.body) {
      const style = window.getComputedStyle(node);
      if (
        (style.overflowY === "auto" || style.overflowY === "scroll") &&
        node.scrollHeight > node.clientHeight + 80
      ) {
        return node;
      }
      node = node.parentElement;
    }
  }

  return document.scrollingElement || document.documentElement;
}

function findSidebarFrame() {
  const scrollContainer = findScrollableChatContainer();
  if (!scrollContainer) {
    return null;
  }

  return (
    scrollContainer.closest("aside, nav, section") ||
    scrollContainer.parentElement ||
    scrollContainer
  );
}

function getChatItemContainer(anchor) {
  let node = anchor;
  let best = anchor.parentElement || anchor;

  while (node && node !== document.body) {
    const anchorCount = node.querySelectorAll?.("a[href]").length || 0;
    const rect = node.getBoundingClientRect?.() || { height: 0, width: 0 };
    const isSizedLikeRow = rect.height >= 24 && rect.height <= 140 && rect.width >= 180;

    if (anchorCount === 1 && isSizedLikeRow) {
      best = node;
    }

    node = node.parentElement;
  }

  return best;
}

function buildChatSummary(anchor, index) {
  const href = new URL(anchor.getAttribute("href") || anchor.href, location.origin).toString();
  const id = conversationHrefToId(href);
  const key = id || href;

  return {
    id,
    key,
    title: elementText(anchor) || "(Untitled chat)",
    url: href,
    lastSeenPosition: index,
    discoveredAt: new Date().toISOString(),
  };
}

async function publish(type, payload) {
  try {
    await chrome.runtime.sendMessage({ type, payload });
  } catch (_error) {
    // Ignore handoff errors during navigation or extension reload.
  }
}

async function requestBackground(message) {
  const response = await chrome.runtime.sendMessage(message);
  if (!response?.ok) {
    throw new Error(response?.error || "The extension request failed.");
  }
  return response.result;
}

function getSelectedChats() {
  return Array.from(runtimeState.selectedKeys)
    .map((key) => runtimeState.discoveredChats.get(key))
    .filter(Boolean);
}

function buildSelectionState() {
  const selectedChats = getSelectedChats().map((chat) => ({
    id: chat.id,
    key: chat.key,
    title: chat.title,
    url: chat.url,
  }));

  return {
    updatedAt: new Date().toISOString(),
    totalDiscovered: runtimeState.discoveredChats.size,
    selectedCount: selectedChats.length,
    selectedChats,
    sample: selectedChats.slice(0, 8),
    isDeleting: runtimeState.isDeleting,
  };
}

function buildSettingsState() {
  return {
    updatedAt: new Date().toISOString(),
    checkboxesEnabled: runtimeState.checkboxesEnabled,
  };
}

async function publishSelectionState() {
  const selectionState = buildSelectionState();
  const signature = JSON.stringify({
    totalDiscovered: selectionState.totalDiscovered,
    selectedCount: selectionState.selectedCount,
    selectedKeys: Array.from(runtimeState.selectedKeys),
    isDeleting: selectionState.isDeleting,
  });

  if (runtimeState.lastPublishedSelectionSignature === signature) {
    return selectionState;
  }

  runtimeState.lastPublishedSelectionSignature = signature;
  await publish("selectionUpdate", selectionState);
  return selectionState;
}

async function publishRunState(runState) {
  const payload = {
    updatedAt: new Date().toISOString(),
    ...runState,
  };
  const signature = JSON.stringify(runState);

  if (runtimeState.lastPublishedRunSignature === signature) {
    return payload;
  }

  runtimeState.lastPublishedRunSignature = signature;
  await publish("stateUpdate", payload);
  return payload;
}

async function publishSettingsState() {
  const settingsState = buildSettingsState();
  const signature = JSON.stringify({
    checkboxesEnabled: settingsState.checkboxesEnabled,
  });

  if (runtimeState.lastPublishedSettingsSignature === signature) {
    return settingsState;
  }

  runtimeState.lastPublishedSettingsSignature = signature;
  await publish("settingsUpdate", settingsState);
  return settingsState;
}

function installStyles() {
  if (document.getElementById(STYLE_ID)) {
    return;
  }

  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    .cbd-chat-row {
      position: relative !important;
      padding-left: 2.15rem !important;
    }

    .cbd-chat-row.cbd-selected {
      box-shadow: inset 3px 0 0 rgba(199, 66, 39, 0.95);
      background: rgba(199, 66, 39, 0.08) !important;
    }

    .cbd-checkbox-mount {
      position: absolute;
      left: 0.55rem;
      top: 50%;
      transform: translateY(-50%);
      z-index: 3;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 1.15rem;
      height: 1.15rem;
      pointer-events: auto;
    }

    .cbd-checkbox {
      width: 1rem;
      height: 1rem;
      margin: 0;
      accent-color: #c74227;
      cursor: pointer;
    }

    .cbd-checkbox:disabled {
      cursor: not-allowed;
      opacity: 0.6;
    }

    #${ACTION_BAR_ID} {
      position: fixed;
      z-index: 2147483645;
      display: none;
      grid-template-columns: minmax(0, 1fr);
      gap: 0.75rem;
      padding: 0.9rem 1rem;
      border: 1px solid rgba(77, 45, 28, 0.18);
      border-radius: 1rem;
      background: rgba(250, 244, 233, 0.96);
      box-shadow: 0 18px 42px rgba(36, 23, 14, 0.18);
      backdrop-filter: blur(14px);
      color: #1f1711;
      font-family: "IBM Plex Sans", "Avenir Next", "Segoe UI", sans-serif;
    }

    #${ACTION_BAR_ID}[data-visible="true"] {
      display: grid;
    }

    .cbd-action-copy {
      display: grid;
      gap: 0.15rem;
      min-width: 0;
    }

    .cbd-action-label {
      display: block;
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #7a5e4d;
    }

    .cbd-action-title {
      display: block;
      margin-top: 0.15rem;
      font-size: 0.98rem;
      font-weight: 700;
      color: #1f1711;
    }

    .cbd-action-buttons {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(8.5rem, 1fr));
      gap: 0.5rem;
      width: 100%;
      min-width: 0;
    }

    .cbd-action-button {
      appearance: none;
      border: none;
      border-radius: 0.8rem;
      width: 100%;
      min-width: 0;
      min-height: 2.25rem;
      padding: 0.55rem 0.85rem;
      cursor: pointer;
      font: inherit;
      font-size: 0.88rem;
      font-weight: 700;
      line-height: 1.2;
      text-align: center;
      white-space: normal;
      color: #fff8f1;
      background: linear-gradient(180deg, #235e4f 0%, #15433a 100%);
    }

    .cbd-action-button[data-variant="danger"] {
      background: linear-gradient(180deg, #c74227 0%, #8f2615 100%);
    }

    .cbd-action-button[data-variant="muted"] {
      background: linear-gradient(180deg, #7b6551 0%, #5a4738 100%);
    }

    .cbd-action-button:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }

    .cbd-modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 2147483646;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1rem;
      background: rgba(17, 12, 8, 0.52);
      backdrop-filter: blur(6px);
      font-family: "IBM Plex Sans", "Avenir Next", "Segoe UI", sans-serif;
    }

    .cbd-modal {
      width: min(28rem, 100%);
      padding: 1.15rem;
      border-radius: 1rem;
      border: 1px solid rgba(77, 45, 28, 0.16);
      background: #fdf8ef;
      color: #1f1711;
      box-shadow: 0 18px 48px rgba(17, 12, 8, 0.28);
    }

    .cbd-modal h2 {
      margin: 0;
      font-size: 1.2rem;
      line-height: 1.2;
    }

    .cbd-modal p,
    .cbd-modal li {
      color: #5f4f42;
      line-height: 1.45;
    }

    .cbd-modal ul {
      margin: 0.75rem 0;
      padding-left: 1.15rem;
      max-height: 9rem;
      overflow: auto;
    }

    .cbd-modal label {
      display: block;
      margin-top: 0.75rem;
      font-size: 0.9rem;
      font-weight: 600;
    }

    .cbd-modal input {
      width: 100%;
      margin-top: 0.4rem;
      padding: 0.7rem 0.8rem;
      border: 1px solid rgba(77, 45, 28, 0.2);
      border-radius: 0.8rem;
      background: #fffdf8;
      color: #1f1711;
      font: inherit;
    }

    .cbd-modal-actions {
      display: flex;
      justify-content: flex-end;
      gap: 0.55rem;
      margin-top: 1rem;
    }

    .cbd-modal-actions button {
      appearance: none;
      border: none;
      border-radius: 0.8rem;
      min-height: 2.25rem;
      padding: 0.55rem 0.9rem;
      cursor: pointer;
      font: inherit;
      font-weight: 700;
      color: #fff8f1;
      background: linear-gradient(180deg, #7b6551 0%, #5a4738 100%);
    }

    .cbd-modal-actions .cbd-modal-confirm {
      background: linear-gradient(180deg, #c74227 0%, #8f2615 100%);
    }

    .cbd-modal-actions button:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
  `;

  document.head.appendChild(style);
}

function toggleSelection(key, explicitValue) {
  if (!key || runtimeState.isDeleting) {
    return;
  }

  const nextValue = explicitValue ?? !runtimeState.selectedKeys.has(key);
  if (nextValue) {
    runtimeState.selectedKeys.add(key);
  } else {
    runtimeState.selectedKeys.delete(key);
  }

  scheduleRender();
  void publishSelectionState();
}

function clearSelection({ force = false } = {}) {
  if (runtimeState.isDeleting && !force) {
    return;
  }

  runtimeState.selectedKeys.clear();
  scheduleRender();
  void publishSelectionState();
}

function clearInjectedCheckboxes() {
  document.querySelectorAll(".cbd-checkbox-mount").forEach((mount) => mount.remove());
  document.querySelectorAll(".cbd-chat-row").forEach((row) => {
    row.classList.remove("cbd-chat-row", "cbd-selected");
    row.removeAttribute("data-cbd-chat-key");
  });
}

async function setCheckboxesEnabled(enabled) {
  const nextValue = Boolean(enabled);
  if (runtimeState.checkboxesEnabled === nextValue) {
    return buildSettingsState();
  }

  runtimeState.checkboxesEnabled = nextValue;

  if (!runtimeState.checkboxesEnabled) {
    runtimeState.selectedKeys.clear();
    clearInjectedCheckboxes();
    await publishSelectionState();
  }

  scheduleRender();
  await publishSettingsState();
  return buildSettingsState();
}

function createCheckboxMount(chatKey, title) {
  const mount = document.createElement("div");
  mount.className = "cbd-checkbox-mount";
  mount.dataset.cbdChatKey = chatKey;

  const checkbox = document.createElement("input");
  checkbox.className = "cbd-checkbox";
  checkbox.type = "checkbox";
  checkbox.setAttribute("aria-label", `Select chat ${title}`);

  const stopPropagation = (event) => {
    event.stopPropagation();
  };

  mount.addEventListener("click", stopPropagation);
  mount.addEventListener("mousedown", stopPropagation);
  mount.addEventListener("mouseup", stopPropagation);
  mount.addEventListener("pointerdown", stopPropagation);
  mount.addEventListener("pointerup", stopPropagation);
  checkbox.addEventListener("keydown", stopPropagation);
  checkbox.addEventListener("change", (event) => {
    event.stopPropagation();
    toggleSelection(chatKey, checkbox.checked);
  });

  mount.appendChild(checkbox);
  return mount;
}

function enhanceChatRow(row, chat) {
  const chatKey = chatKeyFromSummary(chat);
  if (!chatKey) {
    return;
  }

  document
    .querySelectorAll(`.cbd-checkbox-mount[data-cbd-chat-key="${CSS.escape(chatKey)}"]`)
    .forEach((mount) => {
      if (!row.contains(mount)) {
        mount.remove();
      }
    });

  row.classList.add("cbd-chat-row");
  row.dataset.cbdChatKey = chatKey;

  let mount = row.querySelector(".cbd-checkbox-mount");
  if (!mount) {
    mount = createCheckboxMount(chatKey, chat.title);
    row.appendChild(mount);
  }

  row.querySelectorAll(".cbd-checkbox-mount").forEach((candidate) => {
    if (candidate !== mount) {
      candidate.remove();
    }
  });

  const checkbox = mount.querySelector("input");
  if (checkbox) {
    checkbox.checked = runtimeState.selectedKeys.has(chatKey);
    checkbox.disabled = runtimeState.isDeleting;
    checkbox.setAttribute("aria-label", `Select chat ${chat.title}`);
    checkbox.title = runtimeState.isDeleting ? "Selection is locked while deletion is running." : `Select ${chat.title}`;
  }

  row.classList.toggle("cbd-selected", runtimeState.selectedKeys.has(chatKey));
}

function ensureActionBar() {
  let actionBar = document.getElementById(ACTION_BAR_ID);
  if (actionBar) {
    return actionBar;
  }

  actionBar = document.createElement("div");
  actionBar.id = ACTION_BAR_ID;
  actionBar.innerHTML = `
    <div class="cbd-action-copy">
      <span class="cbd-action-label">ChatGPT Bulk Delete</span>
      <span class="cbd-action-title">0 chats selected</span>
    </div>
    <div class="cbd-action-buttons">
      <button type="button" class="cbd-action-button" data-role="clear" data-variant="muted">Clear Selection</button>
      <button type="button" class="cbd-action-button" data-role="cancel" data-variant="muted">Cancel Run</button>
      <button type="button" class="cbd-action-button" data-role="delete" data-variant="danger">Delete Selected</button>
    </div>
  `;

  actionBar.querySelector("[data-role='clear']").addEventListener("click", () => clearSelection());
  actionBar.querySelector("[data-role='cancel']").addEventListener("click", () => {
    runtimeState.cancelRequested = true;
    scheduleRender();
  });
  actionBar.querySelector("[data-role='delete']").addEventListener("click", () => {
    void startDeleteFlow();
  });

  document.body.appendChild(actionBar);
  return actionBar;
}

function updateActionBarLayout(actionBar) {
  const sidebarFrame = findSidebarFrame();
  if (!sidebarFrame) {
    actionBar.dataset.visible = "false";
    return;
  }

  const rect = sidebarFrame.getBoundingClientRect();
  const visible = runtimeState.isDeleting || (runtimeState.checkboxesEnabled && runtimeState.selectedKeys.size > 0);

  if (!visible || rect.width < 80 || rect.height < 80) {
    actionBar.dataset.visible = "false";
    return;
  }

  const maxViewportWidth = Math.max(180, window.innerWidth - 24);
  const preferredWidth = Math.max(180, rect.width - 20);
  const width = Math.min(420, preferredWidth, maxViewportWidth);
  const left = Math.min(Math.max(12, rect.left + 10), Math.max(12, window.innerWidth - width - 12));

  actionBar.style.left = `${left}px`;
  actionBar.style.bottom = "16px";
  actionBar.style.width = `${width}px`;
  actionBar.dataset.visible = "true";
}

function renderActionBar() {
  const actionBar = ensureActionBar();
  const title = actionBar.querySelector(".cbd-action-title");
  const clearButton = actionBar.querySelector("[data-role='clear']");
  const cancelButton = actionBar.querySelector("[data-role='cancel']");
  const deleteButton = actionBar.querySelector("[data-role='delete']");
  const selectedCount = runtimeState.selectedKeys.size;

  if (runtimeState.isDeleting) {
    title.textContent = "Delete run in progress";
  } else {
    title.textContent = `${selectedCount} chat${selectedCount === 1 ? "" : "s"} selected`;
  }

  clearButton.disabled = runtimeState.isDeleting || selectedCount === 0;
  deleteButton.disabled = runtimeState.isDeleting || selectedCount === 0;
  cancelButton.style.display = runtimeState.isDeleting ? "inline-flex" : "none";

  updateActionBarLayout(actionBar);
}

function removeDeletedChat(chatKey) {
  runtimeState.discoveredChats.delete(chatKey);
  runtimeState.selectedKeys.delete(chatKey);
}

function reconcileVisibleChats() {
  const anchors = getConversationLinks();

  anchors.forEach((anchor, index) => {
    const summary = buildChatSummary(anchor, index);
    const chatKey = chatKeyFromSummary(summary);
    const previous = runtimeState.discoveredChats.get(chatKey);

    runtimeState.discoveredChats.set(chatKey, {
      ...previous,
      ...summary,
    });

    if (runtimeState.checkboxesEnabled) {
      const row = getChatItemContainer(anchor);
      enhanceChatRow(row, runtimeState.discoveredChats.get(chatKey));
    }
  });
}

function scheduleRender() {
  if (runtimeState.renderScheduled) {
    return;
  }

  runtimeState.renderScheduled = true;
  window.setTimeout(() => {
    runtimeState.renderScheduled = false;
    renderSidebarEnhancements();
  }, RENDER_DEBOUNCE_MS);
}

function renderSidebarEnhancements() {
  installStyles();
  reconcileVisibleChats();
  if (!runtimeState.checkboxesEnabled) {
    clearInjectedCheckboxes();
  }
  renderActionBar();
  void publishSelectionState();
}

function isVisibleTextMatch(element, pattern) {
  return isVisibleElement(element) && pattern.test(normalizeWhitespace(element.textContent || ""));
}

function buttonLabel(button) {
  return normalizeWhitespace(
    button.getAttribute("aria-label") ||
      button.getAttribute("title") ||
      button.textContent ||
      ""
  ).toLowerCase();
}

function findChatAnchorBySummary(chat) {
  const anchors = getConversationLinks();
  return (
    anchors.find((anchor) => {
      const href = new URL(anchor.getAttribute("href") || anchor.href, location.origin).toString();
      return href === chat.url || conversationHrefToId(href) === chat.id;
    }) || null
  );
}

async function scrollToChatAnchor(chat) {
  let anchor = findChatAnchorBySummary(chat);
  if (anchor) {
    anchor.scrollIntoView({ block: "center" });
    return anchor;
  }

  const container = findScrollableChatContainer();
  if (!container) {
    return null;
  }

  container.scrollTop = 0;
  await sleep(300);

  let lastScrollTop = -1;
  for (let pass = 0; pass < MAX_SCAN_PASSES; pass += 1) {
    anchor = findChatAnchorBySummary(chat);
    if (anchor) {
      anchor.scrollIntoView({ block: "center" });
      return anchor;
    }

    const nextScrollTop = Math.min(
      container.scrollTop + Math.max(240, container.clientHeight - 120),
      container.scrollHeight
    );

    if (nextScrollTop === lastScrollTop) {
      break;
    }

    lastScrollTop = nextScrollTop;
    container.scrollTop = nextScrollTop;
    container.dispatchEvent(new Event("scroll", { bubbles: true }));
    await sleep(400);
  }

  return null;
}

function findOverflowMenuButton(container) {
  const buttons = Array.from(container.querySelectorAll("button"));

  const exactMatch = buttons.find((button) => {
    const label = buttonLabel(button);
    return /more|options|menu/.test(label);
  });
  if (exactMatch) {
    return exactMatch;
  }

  const popupButton = buttons.find((button) => button.getAttribute("aria-haspopup") === "menu");
  if (popupButton) {
    return popupButton;
  }

  return buttons.find((button) => !/delete|archive|rename|share/.test(buttonLabel(button))) || null;
}

async function waitFor(predicate, timeoutMs = 3000, intervalMs = 100) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const result = predicate();
    if (result) {
      return result;
    }
    await sleep(intervalMs);
  }
  return null;
}

function findOpenMenuRoot() {
  const candidates = Array.from(
    document.querySelectorAll("[role='menu'], [data-radix-popper-content-wrapper], [data-slot='dropdown-menu-content']")
  ).filter(isVisibleElement);

  const scored = candidates
    .map((candidate) => {
      const text = normalizeWhitespace(candidate.textContent || "").toLowerCase();
      let score = 0;

      if (text.includes("delete")) {
        score += 5;
      }
      if (text.includes("archive")) {
        score += 2;
      }
      if (text.includes("rename")) {
        score += 2;
      }
      if (text.includes("share")) {
        score += 2;
      }

      return { candidate, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score);

  return scored[0]?.candidate || null;
}

function findMenuDeleteButton() {
  const menuRoot = findOpenMenuRoot();
  if (!menuRoot) {
    return null;
  }

  const asActionTarget = (candidate) =>
    candidate?.closest?.("[role='menuitem'], button, [role='button']") || candidate || null;

  const exactCandidates = Array.from(
    menuRoot.querySelectorAll("[role='menuitem'], button, [role='button'], div, span")
  ).filter((candidate) => isVisibleTextMatch(candidate, /^delete$/i));

  if (exactCandidates.length) {
    return asActionTarget(exactCandidates[0]);
  }

  return Array.from(menuRoot.querySelectorAll("[role='menuitem'], button, [role='button'], div, span")).find(
    (candidate) => isVisibleTextMatch(candidate, /\bdelete\b/i)
  )?.closest?.("[role='menuitem'], button, [role='button']") || null;
}

function findDialogDeleteButton() {
  const dialogs = Array.from(document.querySelectorAll("[role='dialog'], dialog"));
  for (const dialog of dialogs) {
    const buttons = Array.from(dialog.querySelectorAll("button"));
    const destructive = buttons.find((button) => /^delete$/i.test(normalizeWhitespace(button.textContent || "")));
    if (destructive) {
      return destructive;
    }
  }
  return null;
}

async function deleteSingleChat(chat) {
  const anchor = await scrollToChatAnchor(chat);
  if (!anchor) {
    throw new Error(`Could not find chat in the loaded sidebar: ${chat.title}`);
  }

  const container = getChatItemContainer(anchor);
  container.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true }));
  anchor.scrollIntoView({ block: "center" });
  await sleep(200);

  const menuButton = findOverflowMenuButton(container);
  if (!menuButton) {
    throw new Error(`Could not find the overflow menu for: ${chat.title}`);
  }

  menuButton.click();

  const deleteMenuItem = await waitFor(findMenuDeleteButton, 3000);
  if (!deleteMenuItem) {
    throw new Error(`The delete action did not appear for: ${chat.title}`);
  }

  deleteMenuItem.click();

  const dialogDeleteButton = await waitFor(findDialogDeleteButton, 3000);
  if (!dialogDeleteButton) {
    throw new Error(`The delete confirmation dialog did not appear for: ${chat.title}`);
  }

  dialogDeleteButton.click();

  const removed = await waitFor(() => !findChatAnchorBySummary(chat), 5000, 150);
  if (!removed) {
    throw new Error(`The chat did not disappear after confirming delete: ${chat.title}`);
  }
}

function buildSampleList(chats) {
  return chats
    .slice(0, 6)
    .map((chat) => `<li>${chat.title.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")}</li>`)
    .join("");
}

function openDeleteConfirmation(chats) {
  const needsTypedConfirmation = chats.length >= TYPED_CONFIRM_THRESHOLD;

  return new Promise((resolve) => {
    const backdrop = document.createElement("div");
    backdrop.className = "cbd-modal-backdrop";

    backdrop.innerHTML = `
      <div class="cbd-modal" role="dialog" aria-modal="true" aria-labelledby="cbd-modal-title">
        <h2 id="cbd-modal-title">Delete ${chats.length} selected chat${chats.length === 1 ? "" : "s"}?</h2>
        <p>This permanently deletes the currently selected chats through the same ChatGPT menu flow you would use manually.</p>
        <ul>${buildSampleList(chats)}</ul>
        ${
          chats.length > 6
            ? `<p>${chats.length - 6} additional selected chat${chats.length - 6 === 1 ? "" : "s"} not shown.</p>`
            : ""
        }
        ${
          needsTypedConfirmation
            ? `
              <label>
                Type DELETE to confirm this larger batch
                <input type="text" id="cbd-confirm-input" autocomplete="off" spellcheck="false" placeholder="DELETE" />
              </label>
            `
            : ""
        }
        <div class="cbd-modal-actions">
          <button type="button" class="cbd-modal-cancel">Cancel</button>
          <button type="button" class="cbd-modal-confirm">Delete Selected</button>
        </div>
      </div>
    `;

    const close = (confirmed) => {
      backdrop.remove();
      resolve(confirmed);
    };

    backdrop.addEventListener("click", (event) => {
      if (event.target === backdrop) {
        close(false);
      }
    });

    const cancelButton = backdrop.querySelector(".cbd-modal-cancel");
    const confirmButton = backdrop.querySelector(".cbd-modal-confirm");
    const input = backdrop.querySelector("#cbd-confirm-input");

    cancelButton.addEventListener("click", () => close(false));
    confirmButton.addEventListener("click", () => close(true));

    if (input) {
      const sync = () => {
        confirmButton.disabled = input.value.trim() !== "DELETE";
      };

      input.addEventListener("input", sync);
      sync();
      window.setTimeout(() => input.focus(), 0);
    } else {
      window.setTimeout(() => confirmButton.focus(), 0);
    }

    document.body.appendChild(backdrop);
  });
}

async function deleteSelectedChats() {
  if (runtimeState.isDeleting) {
    throw new Error("A delete run is already active.");
  }

  const chats = getSelectedChats();
  if (!chats.length) {
    throw new Error("Select at least one chat before deleting.");
  }

  runtimeState.cancelRequested = false;
  runtimeState.isDeleting = true;
  scheduleRender();
  await publishSelectionState();

  const runState = {
    total: chats.length,
    deleted: 0,
    failed: 0,
    remaining: chats.length,
    status: "running",
    currentTitle: "",
    failures: [],
  };

  try {
    await publishRunState(runState);

    for (const chat of chats) {
      if (runtimeState.cancelRequested) {
        runState.status = "cancelled";
        runState.currentTitle = "";
        runState.remaining = runState.total - runState.deleted - runState.failed;
        await publishRunState(runState);
        return runState;
      }

      runState.currentTitle = chat.title;
      await publishRunState(runState);

      try {
        await deleteSingleChat(chat);
        runState.deleted += 1;
        removeDeletedChat(chatKeyFromSummary(chat));
        await publishSelectionState();
      } catch (error) {
        runState.failed += 1;
        runState.failures.push({
          title: chat.title,
          url: chat.url,
          error: error.message,
        });
      }

      runState.remaining = runState.total - runState.deleted - runState.failed;
      await publishRunState(runState);
      scheduleRender();
      await sleep(DEFAULT_DELETE_DELAY_MS);
    }

    runState.status = runState.failed ? "completed_with_failures" : "completed";
    runState.currentTitle = "";
    runState.remaining = getSelectedChats().length;
    await publishRunState(runState);
    return runState;
  } finally {
    runtimeState.isDeleting = false;
    scheduleRender();
    await publishSelectionState();
  }
}

async function startDeleteFlow() {
  if (runtimeState.isDeleting) {
    return null;
  }

  const chats = getSelectedChats();
  if (!chats.length) {
    throw new Error("Select at least one chat before deleting.");
  }

  const confirmed = await openDeleteConfirmation(chats);
  if (!confirmed) {
    return null;
  }

  return deleteSelectedChats();
}

function beginObservation() {
  if (runtimeState.observer || !document.body) {
    return;
  }

  runtimeState.observer = new MutationObserver(() => {
    scheduleRender();
  });

  runtimeState.observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: false,
  });

  window.addEventListener("resize", scheduleRender, { passive: true });
  window.addEventListener("scroll", scheduleRender, { passive: true });
}

async function initialize() {
  try {
    const snapshot = await requestBackground({ type: "getSnapshot" });
    runtimeState.checkboxesEnabled = Boolean(snapshot?.settingsState?.checkboxesEnabled);
  } catch (_error) {
    runtimeState.checkboxesEnabled = false;
  }

  installStyles();
  ensureActionBar();
  beginObservation();
  scheduleRender();
  await publishSettingsState();
  void publishRunState({
    total: 0,
    deleted: 0,
    failed: 0,
    remaining: 0,
    status: "idle",
    currentTitle: "",
    failures: [],
  });
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    switch (message?.action) {
      case "ping":
        return { ok: true, location: window.location.href };

      case "getSelectionState":
        renderSidebarEnhancements();
        return buildSelectionState();

      case "refreshSelectionUi":
        renderSidebarEnhancements();
        return buildSelectionState();

      case "setCheckboxesEnabled":
        await setCheckboxesEnabled(message.enabled);
        renderSidebarEnhancements();
        return {
          settingsState: buildSettingsState(),
          selectionState: buildSelectionState(),
        };

      case "deleteSelectedChats":
        return startDeleteFlow();

      case "cancelRun":
        runtimeState.cancelRequested = true;
        return { cancelled: true };

      default:
        throw new Error(`Unsupported content action: ${message?.action || "unknown"}`);
    }
  })()
    .then((result) => sendResponse(result))
    .catch((error) => sendResponse({ error: error.message }));

  return true;
});

void initialize();
