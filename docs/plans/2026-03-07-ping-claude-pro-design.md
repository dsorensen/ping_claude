# Ping Claude Pro — Design Document

**Goal:** Chrome extension that automatically sends a small Haiku message on claude.ai at randomized ~hourly intervals to keep Pro rate limit windows cycling.

**How it works:**
1. User keeps a claude.ai tab open (can be backgrounded)
2. Background service worker sets a randomized timer (45–75 min)
3. Timer fires → messages content script on the claude.ai tab
4. Content script opens a new conversation, selects Haiku, sends a random math question
5. Waits for response, then timer resets with a new random interval

**Key behaviors:**
- **Activity detection:** If user is typing or input is focused, skip and retry in 10 minutes
- **Random prompts:** Generates random arithmetic questions (addition, subtraction, multiplication, division, square roots) with random numbers each time
- **New conversation each time:** Never interferes with user's active conversations
- **Randomized interval:** 45–75 minutes, jittered to look organic

**Popup UI:** Minimal on/off toggle, last ping time, next ping estimate.

**Fragility:** DOM selectors may break on Anthropic UI updates. Use aria labels and text content selectors where possible.
