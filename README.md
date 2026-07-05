# hushOnSleep

A Chrome extension that pauses internet radio (and any other tab audio) when you
step away from your computer, and resumes it the moment you come back.

- **Steps away** = 120 seconds of no keyboard or mouse activity, or the screen locks.
- **Comes back** = any key press or mouse movement.

It pauses whatever tabs are making sound at the time and resumes exactly those.
It does not care which station or website is playing. Pausing is a real stop
(the stream stops downloading), not muting.

## Install

This extension is distributed as a folder you load directly into Chrome — there is
no Web Store listing and nothing to build or compile.

1. **Unzip** `hushOnSleep.zip` somewhere permanent (for example your Documents
   folder). Keep the folder where it is after installing — Chrome loads it from
   that location every time it starts.
2. Open Chrome and go to `chrome://extensions` (type it in the address bar).
3. Turn on **Developer mode** using the toggle in the top-right corner.
4. Click **Load unpacked** (top-left).
5. Select the **`hushOnSleep` folder** (the one containing `manifest.json`) and
   click **Open** / **Select**.

That's it. "hushOnSleep" now appears in your extensions list and starts working
immediately. You can pin it to the toolbar with the puzzle-piece icon if you like,
but it needs no clicking — it runs on its own.

### If you see a warning

Some versions of Chrome show a reminder like *"Disable developer mode
extensions?"* after restart. This is normal for any extension installed outside
the Web Store. Click **Keep** (or just close the message) — the extension stays
enabled.

## Sending it to someone else

1. Zip the `hushOnSleep` folder (right-click → Compress).
2. Send them the `.zip`.
3. Have them follow the **Install** steps above.

No developer account, signing, or payment is involved.

## Changing the idle delay (optional)

The delay before pausing is 120 seconds. To change it, open `background.js` and
edit this line near the top:

```js
const IDLE_SECONDS = 120; // seconds of inactivity before pausing (minimum 15)
```

Chrome's minimum is 15 seconds. After editing, go to `chrome://extensions` and
click the **reload** icon on the hushOnSleep card.

## Removing it

Go to `chrome://extensions`, find hushOnSleep, and click **Remove**.

## Known limitation

A small number of audio players are built on the Web Audio API with no underlying
`<audio>` or `<video>` element. Those cannot be paused this way and will keep
playing. Nearly all internet radio uses a standard media element and works fine.

## What it can access

The extension requests permission to detect when you are idle, to see which tabs
are making sound, and to pause/resume media on any site. It makes no network
requests of its own, collects no data, and sends nothing anywhere. All logic runs
locally in your browser.
