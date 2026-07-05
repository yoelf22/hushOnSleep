// hushOnSleep — pause tab audio when the user goes idle, resume when they return.
//
// Chrome cannot observe OS sleep directly, so we use chrome.idle: it reports
// "idle" after IDLE_SECONDS of no keyboard/mouse input (or "locked" on screen
// lock), and "active" the instant the user touches the keyboard or mouse.

const IDLE_SECONDS = 120; // seconds of inactivity before pausing (minimum 15)
const STORAGE_KEY = "hushPausedTabIds";

// Register the idle threshold on install and whenever the browser starts.
// (Setting it in both places keeps it correct across restarts and reinstalls.)
chrome.runtime.onInstalled.addListener(() => {
  chrome.idle.setDetectionInterval(IDLE_SECONDS);
});
chrome.runtime.onStartup.addListener(() => {
  chrome.idle.setDetectionInterval(IDLE_SECONDS);
});

// Top-level listener so the event can wake a dormant service worker.
chrome.idle.onStateChanged.addListener((state) => {
  if (state === "idle" || state === "locked") {
    pauseAudibleTabs();
  } else if (state === "active") {
    resumePausedTabs();
  }
});

// Pause every tab currently making sound, and remember which tabs those were.
async function pauseAudibleTabs() {
  const tabs = await chrome.tabs.query({ audible: true });
  const tabIds = tabs.map((t) => t.id).filter((id) => id !== undefined);

  // Persist to session storage: the service worker may be killed between now
  // and the "active" event, which would lose any in-memory list.
  await chrome.storage.session.set({ [STORAGE_KEY]: tabIds });

  for (const tabId of tabIds) {
    try {
      await chrome.scripting.executeScript({
        target: { tabId, allFrames: true }, // players are often inside iframes
        func: pauseMediaInPage,
      });
    } catch (e) {
      // Tab closed, or a page we can't inject into (chrome://, web store, etc.).
    }
  }
}

// Resume exactly the media we paused, then clear the saved list.
async function resumePausedTabs() {
  const stored = await chrome.storage.session.get(STORAGE_KEY);
  const tabIds = stored[STORAGE_KEY] || [];

  for (const tabId of tabIds) {
    try {
      await chrome.scripting.executeScript({
        target: { tabId, allFrames: true },
        func: resumeMediaInPage,
      });
    } catch (e) {
      // Tab was closed or navigated away — nothing to resume there.
    }
  }

  await chrome.storage.session.remove(STORAGE_KEY);
}

// --- Injected into pages via executeScript (run in the page's DOM) ---

// Pause media that is actually playing right now, and tag each one so we know
// to resume this exact element later (paused tabs stop being "audible", so we
// can't re-find them by sound).
function pauseMediaInPage() {
  for (const el of document.querySelectorAll("audio, video")) {
    if (!el.paused) {
      el.pause();
      el.dataset.hushPaused = "1";
    }
  }
}

// Resume only the elements we tagged, and clear the tag.
function resumeMediaInPage() {
  for (const el of document.querySelectorAll("[data-hush-paused]")) {
    delete el.dataset.hushPaused;
    const playback = el.play();
    // .play() returns a promise that can reject (e.g. autoplay policy); ignore.
    if (playback && typeof playback.catch === "function") {
      playback.catch(() => {});
    }
  }
}
