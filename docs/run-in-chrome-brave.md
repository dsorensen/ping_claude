# Run Ping Claude Pro in Chrome or Brave

## 1. Open the extensions page

- **Chrome:** `chrome://extensions`
- **Brave:** `brave://extensions` (or `chrome://extensions`)

## 2. Enable Developer mode

- Toggle **Developer mode** ON (top-right of the extensions page).

## 3. Load the extension (unpacked)

- Click **"Load unpacked"**.
- In the file picker, select your project folder:
  - **Path:** `ping_claude_pro` (the project root, e.g. `/Users/dan/Projects/ping_claude_pro`)
- Click **Select** (or **Open**).
- The extension should appear in the list as **"Ping Claude Pro"**.

## 4. Keep it enabled

- Ensure the extension’s toggle is **ON** (blue/enabled).
- If needed, pin it from the puzzle-piece (Chrome) or extensions icon (Brave) in the toolbar so you can open the popup easily.

## 5. Use it

- Open **https://claude.ai** in a tab (can be in the background).
- Click the extension icon to open the popup.
- Turn the extension **On** in the popup.
- It will ping Claude Haiku on a random interval (e.g. 45–75 min). For quick testing you can temporarily change the interval in `background.js` to something like 1 minute.

## 6. Optional: quick test interval

To see a ping sooner while testing, in `background.js` change the interval from 45–75 minutes to e.g. 1–2 minutes, reload the extension (refresh icon on the extension card on `chrome://extensions`), then turn it on and wait for the next ping.

---

**If something fails**

- On the extension card, click **"Errors"** or **"Service worker"** to open the background script console.
- Reload the extension after code changes: open `chrome://extensions` (or `brave://extensions`) and click the **reload** icon on the Ping Claude Pro card.
- The content script runs only on **https://claude.ai**; make sure that tab is open (and you’ve turned the extension on in the popup).
