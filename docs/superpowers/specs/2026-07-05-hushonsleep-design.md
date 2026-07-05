# hushOnSleep — Design Spec

**Date:** 2026-07-05
**Status:** Approved for planning

## Purpose

A standalone Chrome extension that pauses internet-radio (and any other) audio
playing in Chrome tabs when the user steps away from the machine, and resumes it
when they return. "Away" is detected as inactivity (no keyboard/mouse input);
"return" is any keyboard or mouse activity.

The extension is URL-agnostic — it does not care which station or site is playing.

## Constraints

- **Standalone and portable.** Plain Manifest V3, no build step, no dependencies,
  no external network calls. A folder that installs via `chrome://extensions` →
  "Load unpacked", or that can be zipped and sent to another user.
- **No literal sleep detection.** Chrome extensions cannot observe OS sleep/wake
  directly. We use `chrome.idle`, whose "active" transition fires exactly on the
  user's return (key/mouse), matching the requested behavior and being more
  reliable than any sleep-detection hack.

## Behavior

- After **120 seconds** of no keyboard/mouse input (or on screen lock), pause every
  tab that is currently producing sound.
- On the next keyboard/mouse activity, resume exactly the tabs/elements that were
  paused.
- Pausing means calling `.pause()` on the underlying `<audio>`/`<video>` media
  element — a real stop that halts playback and stops fetching the stream. It is
  **not** muting.

## Architecture

Three parts:

### 1. `manifest.json`
- Manifest V3.
- `permissions`: `idle`, `tabs`, `scripting`, `storage`.
- `host_permissions`: `<all_urls>` (required to inject the pause/resume snippet
  into whatever radio site is playing).
- Registers `background.js` as the service worker.
- Declares name, description, version, and icons (16/48/128).

### 2. `background.js` (service worker)
The entire control logic:

- On install/startup: `chrome.idle.setDetectionInterval(120)`.
- `chrome.idle.onStateChanged` listener (registered at top level so the event can
  wake a dormant service worker):
  - `"idle"` or `"locked"` → **pause flow**.
  - `"active"` → **resume flow**.

**Pause flow:**
1. `chrome.tabs.query({ audible: true })` → list of tabs currently making sound.
2. Persist those tab IDs to `chrome.storage.session` (survives service-worker
   shutdown between pause and resume).
3. For each tab, `chrome.scripting.executeScript` injecting the pause function,
   wrapped in try/catch so a closed/restricted tab cannot break the loop.

**Resume flow:**
1. Read the saved tab IDs from `chrome.storage.session`.
2. For each, `chrome.scripting.executeScript` injecting the resume function
   (try/catch per tab).
3. Clear the saved list.

### 3. Injected pause/resume functions
Tiny DOM snippets passed to `executeScript` (`func`), sharing the page DOM:

```js
// pause
for (const el of document.querySelectorAll('audio, video')) {
  if (!el.paused) {
    el.pause();
    el.dataset.hushPaused = '1';
  }
}
```
```js
// resume
for (const el of document.querySelectorAll('[data-hush-paused]')) {
  delete el.dataset.hushPaused;
  el.play();
}
```

## Key design decisions

- **Store tab IDs in `chrome.storage.session`, not memory.** MV3 service workers
  are killed when idle. The `idle` event wakes the worker, but in-memory state is
  gone — so the "which tabs did I pause" list must persist in storage between the
  pause and the resume.
- **Tag paused elements instead of re-querying audible tabs on resume.** Once
  paused, tabs are no longer audible, so they cannot be re-found by sound. We
  record the exact elements paused (via `data-hush-paused`) and replay only those.
- **Pause media elements, not the site's play button.** Every site's UI differs;
  calling `.pause()` on the underlying media element is URL-agnostic — one snippet
  works on any station.
- **Resume semantics.** For a live stream, `.play()` reconnects to the live edge
  (rejoin "now"), which is the desired radio behavior. For on-demand audio it
  resumes from the paused position.

## Known limitations

- A player built purely on the Web Audio API with **no** `<audio>`/`<video>`
  element has nothing to call `.pause()` on and will not pause. Rare for internet
  radio. No mute fallback (muting would not truly stop playback, per requirement).
- Requires Chrome to be running. The extension pauses tabs; it does not control
  the OS.

## Deliverables

```
hushOnSleep/
  manifest.json
  background.js
  icons/            (icon16.png, icon48.png, icon128.png)
  README.md         (install steps, send-to-user steps, limitations)
```

## Testing

Manual, since `idle` events are not unit-testable:

1. **Fast-idle verification.** Temporarily set the detection interval to 15s
   (Chrome's minimum), start a radio stream, don't touch the machine for 15s,
   confirm it pauses; touch the mouse, confirm it resumes. Restore to 120s.
2. **Multi-tab.** Two audible tabs + one silent tab → both audible pause and
   resume; silent tab untouched.
3. **Closed-tab safety.** Pause, close one paused tab, then resume → no error, the
   remaining tab resumes.
4. **DOM logic in isolation.** Paste the pause/resume snippets into a page console
   on a live station to confirm they stop and restart it.
5. **Lock.** Lock the screen → pauses; unlock → resumes.
