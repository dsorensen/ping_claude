const STORAGE_KEYS = {
  ENABLED: "enabled",
  LAST_PING: "lastPing",
  NEXT_PING: "nextPing",
  DEDICATED_TAB_ID: "dedicatedTabId",
  IN_PROGRESS: "inProgress",
  LAST_RESULT: "lastResult"
};

const ALARM_NAME = "ping-claude-pro-alarm";
const RETRY_DELAY_MINUTES = 10;
const PING_INTERVAL_MINUTES_MIN = 45;
const PING_INTERVAL_MINUTES_MAX = 75;
const PING_TIMEOUT_MS = 90 * 1000;

const MESSAGE_TYPES = {
  CHECK_USER_ACTIVITY: "CHECK_USER_ACTIVITY",
  EXECUTE_PING: "EXECUTE_PING"
};

function randomIntervalMinutes() {
  const span = PING_INTERVAL_MINUTES_MAX - PING_INTERVAL_MINUTES_MIN;
  return PING_INTERVAL_MINUTES_MIN + Math.floor(Math.random() * (span + 1));
}

async function getStorage(keys) {
  return chrome.storage.local.get(keys);
}

async function setStorage(values) {
  await chrome.storage.local.set(values);
}

async function clearStorage(keys) {
  await chrome.storage.local.remove(keys);
}

async function createOrResetAlarm(delayMinutes) {
  const when = Date.now() + delayMinutes * 60 * 1000;
  chrome.alarms.clear(ALARM_NAME, () => {
    chrome.alarms.create(ALARM_NAME, { when });
  });
  await setStorage({ [STORAGE_KEYS.NEXT_PING]: when });
}

async function scheduleNextPing() {
  const minutes = randomIntervalMinutes();
  await createOrResetAlarm(minutes);
}

async function scheduleRetry() {
  await createOrResetAlarm(RETRY_DELAY_MINUTES);
}

function isClaudeUrl(url) {
  return typeof url === "string" && url.startsWith("https://claude.ai/");
}

async function getTabById(tabId) {
  if (!tabId) {
    return null;
  }
  try {
    return await chrome.tabs.get(tabId);
  } catch (_error) {
    return null;
  }
}

async function ensureDedicatedClaudeTab() {
  const storage = await getStorage([STORAGE_KEYS.DEDICATED_TAB_ID]);
  const existingTab = await getTabById(storage[STORAGE_KEYS.DEDICATED_TAB_ID]);

  if (existingTab && isClaudeUrl(existingTab.url)) {
    return existingTab;
  }

  const newTab = await chrome.tabs.create({
    url: "https://claude.ai/new",
    active: false,
    pinned: true
  });

  await setStorage({ [STORAGE_KEYS.DEDICATED_TAB_ID]: newTab.id });
  return newTab;
}

async function waitForTabComplete(tabId, timeoutMs = 30000) {
  const start = Date.now();

  while (Date.now() - start < timeoutMs) {
    const tab = await getTabById(tabId);
    if (tab && tab.status === "complete") {
      return true;
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }

  return false;
}

async function checkAnyUserTypingOnClaude() {
  const tabs = await chrome.tabs.query({ url: ["https://claude.ai/*"] });
  for (const tab of tabs) {
    if (!tab.id) {
      continue;
    }

    try {
      const response = await chrome.tabs.sendMessage(tab.id, {
        type: MESSAGE_TYPES.CHECK_USER_ACTIVITY
      });

      if (response && response.ok && response.isActive) {
        return true;
      }
    } catch (_error) {
      // Ignore tabs where content script is not ready.
    }
  }
  return false;
}

async function runPingCycle() {
  const state = await getStorage([STORAGE_KEYS.ENABLED, STORAGE_KEYS.IN_PROGRESS]);
  if (!state[STORAGE_KEYS.ENABLED] || state[STORAGE_KEYS.IN_PROGRESS]) {
    return;
  }

  await setStorage({ [STORAGE_KEYS.IN_PROGRESS]: true });

  try {
    const userTyping = await checkAnyUserTypingOnClaude();
    if (userTyping) {
      await setStorage({
        [STORAGE_KEYS.LAST_RESULT]: {
          ok: false,
          reason: "user_typing_detected",
          at: Date.now()
        }
      });
      await scheduleRetry();
      return;
    }

    const dedicatedTab = await ensureDedicatedClaudeTab();
    if (!dedicatedTab.id) {
      await setStorage({
        [STORAGE_KEYS.LAST_RESULT]: {
          ok: false,
          reason: "dedicated_tab_missing_id",
          at: Date.now()
        }
      });
      await scheduleRetry();
      return;
    }

    await chrome.tabs.update(dedicatedTab.id, {
      url: "https://claude.ai/new",
      active: false
    });

    const loaded = await waitForTabComplete(dedicatedTab.id);
    if (!loaded) {
      await setStorage({
        [STORAGE_KEYS.LAST_RESULT]: {
          ok: false,
          reason: "tab_load_timeout",
          at: Date.now()
        }
      });
      await scheduleRetry();
      return;
    }

    let result = null;
    try {
      result = await chrome.tabs.sendMessage(dedicatedTab.id, {
        type: MESSAGE_TYPES.EXECUTE_PING,
        payload: { timeoutMs: PING_TIMEOUT_MS }
      });
    } catch (_error) {
      result = { ok: false, reason: "content_message_failed" };
    }

    const now = Date.now();
    await setStorage({
      [STORAGE_KEYS.LAST_RESULT]: {
        ...(result || { ok: false, reason: "unknown_result" }),
        at: now
      }
    });

    if (result && result.ok) {
      await setStorage({ [STORAGE_KEYS.LAST_PING]: now });
      await scheduleNextPing();
      return;
    }

    await scheduleRetry();
  } finally {
    await setStorage({ [STORAGE_KEYS.IN_PROGRESS]: false });
  }
}

async function setEnabled(enabled) {
  await setStorage({ [STORAGE_KEYS.ENABLED]: Boolean(enabled) });
  if (enabled) {
    await scheduleNextPing();
    return;
  }

  chrome.alarms.clear(ALARM_NAME);
  await clearStorage([STORAGE_KEYS.NEXT_PING, STORAGE_KEYS.IN_PROGRESS]);
}

async function getStatus() {
  const state = await getStorage([
    STORAGE_KEYS.ENABLED,
    STORAGE_KEYS.LAST_PING,
    STORAGE_KEYS.NEXT_PING,
    STORAGE_KEYS.LAST_RESULT,
    STORAGE_KEYS.DEDICATED_TAB_ID,
    STORAGE_KEYS.IN_PROGRESS
  ]);

  return {
    enabled: Boolean(state[STORAGE_KEYS.ENABLED]),
    lastPing: state[STORAGE_KEYS.LAST_PING] || null,
    nextPing: state[STORAGE_KEYS.NEXT_PING] || null,
    dedicatedTabId: state[STORAGE_KEYS.DEDICATED_TAB_ID] || null,
    inProgress: Boolean(state[STORAGE_KEYS.IN_PROGRESS]),
    lastResult: state[STORAGE_KEYS.LAST_RESULT] || null
  };
}

chrome.runtime.onInstalled.addListener(async () => {
  const state = await getStorage([STORAGE_KEYS.ENABLED]);
  if (typeof state[STORAGE_KEYS.ENABLED] === "undefined") {
    await setStorage({ [STORAGE_KEYS.ENABLED]: false });
  }
});

chrome.runtime.onStartup.addListener(async () => {
  const state = await getStorage([STORAGE_KEYS.ENABLED, STORAGE_KEYS.NEXT_PING]);
  if (!state[STORAGE_KEYS.ENABLED]) {
    return;
  }

  if (!state[STORAGE_KEYS.NEXT_PING] || state[STORAGE_KEYS.NEXT_PING] < Date.now()) {
    await scheduleRetry();
    return;
  }

  chrome.alarms.create(ALARM_NAME, { when: state[STORAGE_KEYS.NEXT_PING] });
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (!alarm || alarm.name !== ALARM_NAME) {
    return;
  }
  runPingCycle();
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || !message.type) {
    return false;
  }

  if (message.type === "SET_ENABLED") {
    setEnabled(message.enabled)
      .then(() => getStatus())
      .then((status) => sendResponse({ ok: true, status }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message.type === "GET_STATUS") {
    getStatus()
      .then((status) => sendResponse({ ok: true, status }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message.type === "TRIGGER_NOW") {
    runPingCycle()
      .then(() => getStatus())
      .then((status) => sendResponse({ ok: true, status }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  return false;
});
