(function setupPingContentScript() {
  const MESSAGE_TYPES = {
    CHECK_USER_ACTIVITY: "CHECK_USER_ACTIVITY",
    EXECUTE_PING: "EXECUTE_PING"
  };

  let pingInProgress = false;

  function sleep(ms) {
    return new Promise((resolve) => {
      window.setTimeout(resolve, ms);
    });
  }

  function isEditableElement(element) {
    if (!element) {
      return false;
    }

    if (element.isContentEditable) {
      return true;
    }

    const tagName = element.tagName ? element.tagName.toLowerCase() : "";
    return tagName === "textarea" || (tagName === "input" && element.type === "text");
  }

  function isUserTypingNow() {
    return document.hasFocus() && isEditableElement(document.activeElement);
  }

  function findComposer() {
    const selectors = [
      "div[contenteditable='true']",
      "textarea[placeholder*='Message']",
      "textarea",
      "[data-testid*='composer'] div[contenteditable='true']"
    ];

    for (const selector of selectors) {
      const nodes = Array.from(document.querySelectorAll(selector));
      const visibleNode = nodes.find((node) => {
        const rect = node.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      });
      if (visibleNode) {
        return visibleNode;
      }
    }

    return null;
  }

  function findSendButton() {
    const selectors = [
      "button[aria-label*='Send']",
      "button[data-testid*='send']",
      "button[aria-label*='send']"
    ];

    for (const selector of selectors) {
      const button = document.querySelector(selector);
      if (button && !button.disabled) {
        return button;
      }
    }

    const buttons = Array.from(document.querySelectorAll("button"));
    return buttons.find((button) => {
      const text = (button.textContent || "").trim().toLowerCase();
      return !button.disabled && text === "send";
    }) || null;
  }

  function findModelButton() {
    const selectors = [
      "button[aria-label*='model']",
      "button[aria-haspopup='menu']",
      "[data-testid*='model'] button"
    ];

    for (const selector of selectors) {
      const buttons = Array.from(document.querySelectorAll(selector));
      const button = buttons.find((candidate) => {
        const text = (candidate.textContent || "").toLowerCase();
        return text.includes("haiku") || text.includes("sonnet") || text.includes("opus") || text.includes("model");
      });
      if (button) {
        return button;
      }
    }

    return null;
  }

  function findHaikuOption() {
    const optionSelectors = ["[role='menuitem']", "[role='option']", "button", "div"];
    for (const selector of optionSelectors) {
      const options = Array.from(document.querySelectorAll(selector));
      const option = options.find((item) => {
        const text = (item.textContent || "").toLowerCase();
        return text.includes("haiku");
      });
      if (option) {
        return option;
      }
    }
    return null;
  }

  async function ensureHaikuSelected() {
    const modelButton = findModelButton();
    if (!modelButton) {
      return { ok: false, reason: "model_button_not_found" };
    }

    const modelText = (modelButton.textContent || "").toLowerCase();
    if (modelText.includes("haiku")) {
      return { ok: true, selected: "haiku" };
    }

    modelButton.click();
    await sleep(350);

    const haikuOption = findHaikuOption();
    if (!haikuOption) {
      return { ok: false, reason: "haiku_option_not_found" };
    }

    haikuOption.click();
    await sleep(500);
    return { ok: true, selected: "haiku" };
  }

  async function waitForComposer(timeoutMs) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const composer = findComposer();
      if (composer) {
        return composer;
      }
      await sleep(250);
    }
    return null;
  }

  function setComposerText(composer, text) {
    composer.focus();
    if (composer.tagName.toLowerCase() === "textarea" || composer.tagName.toLowerCase() === "input") {
      composer.value = text;
      composer.dispatchEvent(new Event("input", { bubbles: true }));
      return;
    }

    composer.textContent = text;
    composer.dispatchEvent(new InputEvent("input", { bubbles: true, data: text, inputType: "insertText" }));
  }

  function countAssistantMessages() {
    const selectors = [
      "[data-testid*='assistant']",
      "article",
      "[data-is-streaming='true']"
    ];

    const matches = new Set();
    for (const selector of selectors) {
      const nodes = document.querySelectorAll(selector);
      nodes.forEach((node) => matches.add(node));
    }
    return matches.size;
  }

  function hasStreamingIndicator() {
    const selectors = [
      "button[aria-label*='Stop']",
      "button[aria-label*='stop']",
      "[data-is-streaming='true']"
    ];

    return selectors.some((selector) => Boolean(document.querySelector(selector)));
  }

  async function waitForClaudeResponse(beforeCount, timeoutMs) {
    const start = Date.now();
    let sawStreaming = false;

    while (Date.now() - start < timeoutMs) {
      const currentCount = countAssistantMessages();
      if (currentCount > beforeCount) {
        if (!hasStreamingIndicator()) {
          return { ok: true, reason: "assistant_message_detected" };
        }
        sawStreaming = true;
      }

      if (hasStreamingIndicator()) {
        sawStreaming = true;
      } else if (sawStreaming) {
        return { ok: true, reason: "streaming_completed" };
      }

      await sleep(700);
    }

    return { ok: false, reason: "response_timeout" };
  }

  async function executePing(payload) {
    if (pingInProgress) {
      return { ok: false, reason: "ping_already_in_progress" };
    }

    pingInProgress = true;
    const timeoutMs = Math.max(30000, payload.timeoutMs || 90000);

    try {
      if (isUserTypingNow()) {
        return { ok: false, reason: "user_typing_detected" };
      }

      if (!window.location.pathname.startsWith("/new")) {
        return { ok: false, reason: "not_on_new_page" };
      }

      const composer = await waitForComposer(timeoutMs);
      if (!composer) {
        return { ok: false, reason: "composer_not_found" };
      }

      const modelResult = await ensureHaikuSelected();
      if (!modelResult.ok) {
        return { ok: false, reason: modelResult.reason };
      }

      const prompt = (window.PingPrompts && typeof window.PingPrompts.getRandomPrompt === "function")
        ? window.PingPrompts.getRandomPrompt()
        : "What is 4 + 3? Please answer with only the number.";

      const beforeCount = countAssistantMessages();
      setComposerText(composer, prompt);
      await sleep(200);

      const sendButton = findSendButton();
      if (sendButton) {
        sendButton.click();
      } else {
        composer.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", bubbles: true }));
      }

      const responseResult = await waitForClaudeResponse(beforeCount, timeoutMs);
      if (!responseResult.ok) {
        return { ok: false, reason: responseResult.reason };
      }

      return {
        ok: true,
        reason: "ping_completed",
        prompt
      };
    } catch (error) {
      return {
        ok: false,
        reason: "unexpected_error",
        error: error instanceof Error ? error.message : String(error)
      };
    } finally {
      pingInProgress = false;
    }
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || !message.type) {
      return false;
    }

    if (message.type === MESSAGE_TYPES.CHECK_USER_ACTIVITY) {
      sendResponse({
        ok: true,
        isActive: isUserTypingNow()
      });
      return false;
    }

    if (message.type === MESSAGE_TYPES.EXECUTE_PING) {
      executePing(message.payload || {}).then((result) => {
        sendResponse(result);
      });
      return true;
    }

    return false;
  });
})();
