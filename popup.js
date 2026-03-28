const toggle = document.getElementById("enabled-toggle");
const statusLine = document.getElementById("status-line");
const lastPingLine = document.getElementById("last-ping-line");
const nextPingLine = document.getElementById("next-ping-line");
const lastResultLine = document.getElementById("last-result-line");
const pingNowButton = document.getElementById("ping-now-button");

function formatRelative(msSinceEpoch) {
  if (!msSinceEpoch) {
    return "--";
  }

  const diffMs = msSinceEpoch - Date.now();
  const absMinutes = Math.max(0, Math.round(Math.abs(diffMs) / 60000));

  if (diffMs > 0) {
    return `in ~${absMinutes}m`;
  }

  return `${absMinutes}m ago`;
}

function updateUi(status) {
  toggle.checked = Boolean(status.enabled);
  statusLine.textContent = `Status: ${status.enabled ? "Enabled" : "Disabled"}${status.inProgress ? " (running)" : ""}`;
  lastPingLine.textContent = `Last ping: ${formatRelative(status.lastPing)}`;
  nextPingLine.textContent = `Next ping: ${status.enabled ? formatRelative(status.nextPing) : "--"}`;

  if (!status.lastResult) {
    lastResultLine.textContent = "Last result: --";
  } else {
    const reason = status.lastResult.reason || "unknown";
    const state = status.lastResult.ok ? "success" : "failed";
    lastResultLine.textContent = `Last result: ${state} (${reason})`;
  }

  pingNowButton.disabled = !status.enabled || Boolean(status.inProgress);
}

function sendRuntimeMessage(payload) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(payload, (response) => {
      resolve(response);
    });
  });
}

async function refreshStatus() {
  const response = await sendRuntimeMessage({ type: "GET_STATUS" });
  if (!response || !response.ok) {
    statusLine.textContent = "Status: Error loading state";
    return;
  }
  updateUi(response.status);
}

toggle.addEventListener("change", async () => {
  toggle.disabled = true;
  const response = await sendRuntimeMessage({
    type: "SET_ENABLED",
    enabled: toggle.checked
  });
  toggle.disabled = false;

  if (!response || !response.ok) {
    await refreshStatus();
    return;
  }

  updateUi(response.status);
});

pingNowButton.addEventListener("click", async () => {
  pingNowButton.disabled = true;
  const response = await sendRuntimeMessage({ type: "TRIGGER_NOW" });
  if (!response || !response.ok) {
    await refreshStatus();
    return;
  }
  updateUi(response.status);
});

refreshStatus();
