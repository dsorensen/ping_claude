# Ping Claude Pro — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Chrome extension that auto-pings Claude Haiku on claude.ai at randomized ~hourly intervals to keep Pro rate limit windows cycling.

**Architecture:** Manifest V3 Chrome extension with a background service worker (timer), content script (DOM interaction), and popup (on/off toggle + status).

**Tech Stack:** Vanilla JS, Chrome Extensions Manifest V3, Chrome Alarms API

---

### Task 1: Create manifest.json

**Files:**
- Create: `manifest.json`

**Step 1: Create the manifest**

```json
{
  "manifest_version": 3,
  "name": "Ping Claude Pro",
  "version": "1.0.0",
  "description": "Automatically pings Claude Haiku to keep Pro rate limit windows cycling",
  "permissions": ["alarms", "storage", "activeTab"],
  "host_permissions": ["https://claude.ai/*"],
  "background": {
    "service_worker": "background.js"
  },
  "content_scripts": [
    {
      "matches": ["https://claude.ai/*"],
      "js": ["content.js"],
      "run_at": "document_idle"
    }
  ],
  "action": {
    "default_popup": "popup.html",
    "default_icon": {
      "16": "icons/icon16.png",
      "48": "icons/icon48.png",
      "128": "icons/icon128.png"
    }
  },
  "icons": {
    "16": "icons/icon16.png",
    "48": "icons/icon48.png",
    "128": "icons/icon128.png"
  }
}
```

**Step 2: Commit**
```bash
git add manifest.json
git commit -m "feat: add manifest.json for Chrome extension"
```

---

### Task 2: Create background.js (timer management)

**Files:**
- Create: `background.js`

**Step 1: Implement the service worker**

- Use Chrome Alarms API for reliable timer (survives service worker suspension)
- Random interval between 45-75 minutes
- Store state in chrome.storage.local (enabled, lastPing, nextPing)
- On alarm fire, send message to content script on claude.ai tab
- Handle enable/disable from popup

**Step 2: Commit**
```bash
git add background.js
git commit -m "feat: add background service worker with alarm management"
```

---

### Task 3: Create content.js (DOM interaction)

**Files:**
- Create: `content.js`

**Step 1: Implement the content script**

- Listen for messages from background.js
- On "ping" message:
  1. Check if user is actively typing (input focused) → skip if so
  2. Navigate to claude.ai/new to start fresh conversation
  3. Wait for page load
  4. Select Haiku model via model selector
  5. Type random math question into input
  6. Click send button
  7. Wait for response
  8. Report success back to background.js
- Use resilient selectors (data-testid, aria labels, contenteditable)

**Step 2: Commit**
```bash
git add content.js
git commit -m "feat: add content script for claude.ai DOM interaction"
```

---

### Task 4: Create random prompt generator

**Files:**
- Create: `prompts.js`

**Step 1: Implement prompt generator**

- Generate random arithmetic: addition, subtraction, multiplication, division, square root
- Random operands each time (small numbers to keep response tiny)
- Export a single function: `getRandomPrompt()`

**Step 2: Commit**
```bash
git add prompts.js
git commit -m "feat: add random math prompt generator"
```

---

### Task 5: Create popup UI

**Files:**
- Create: `popup.html`
- Create: `popup.js`
- Create: `popup.css`

**Step 1: Build the popup**

- Simple toggle switch (on/off)
- Status display: "Last ping: X min ago"
- Next ping estimate: "Next ping: ~Y min"
- Minimal styling, clean look

**Step 2: Commit**
```bash
git add popup.html popup.js popup.css
git commit -m "feat: add popup UI with toggle and status"
```

---

### Task 6: Create placeholder icons

**Files:**
- Create: `icons/` directory with simple SVG-based icons

**Step 1: Generate simple icons**

Simple colored circle or letter "P" icons at 16x16, 48x48, 128x128.

**Step 2: Commit**
```bash
git add icons/
git commit -m "feat: add extension icons"
```

---

### Task 7: Manual testing

**Step 1: Load extension in Chrome**
- Go to chrome://extensions
- Enable Developer mode
- Click "Load unpacked" → select project directory
- Open claude.ai in a tab

**Step 2: Test the flow**
- Enable the extension via popup
- Verify alarm fires (can temporarily set to 1 min for testing)
- Verify it navigates to new chat, selects Haiku, sends message
- Verify activity detection (focus input, confirm it skips)
- Verify popup shows correct status
