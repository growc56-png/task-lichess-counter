# Lichess Chess Task Counter

A small Manifest V3 extension for Yandex Browser and other Chromium browsers. It adds a floating counter to Lichess training pages and records a puzzle only when Lichess reports a successful solution.

## Features

- Floating counter on Lichess training pages.
- Total solved count and today's count.
- Local persistence through `chrome.storage.local`.
- Counts only the success result, not a puzzle that was merely completed by revealing its solution.
- Reads Lichess' own localized `puzzleSuccess` and `puzzleComplete` strings, so it does not depend on the interface language.
- Deduplicates the same starting position and route, including after reloads.
- Popup with statistics and a reset button.
- No external requests; the extension does not read passwords, cookies, or account credentials.

## Install in Yandex Browser

1. Extract the ZIP to a normal folder, for example `C:\\Users\\<you>\\Desktop\\chess-task-counter`.
2. Open `browser://extensions` in Yandex Browser.
3. Enable **Developer mode** (if this option is available).
4. Click **Load unpacked** / **Загрузить распакованное расширение**.
5. Select the extracted folder containing `manifest.json`.
6. Open or reload `https://lichess.org/training`.

## Update from version 1.1.0

Replace the old extension files with this version, open `browser://extensions`, press the extension's reload button, and reload the Lichess tab. The saved counters remain in browser extension storage when the extension ID stays the same (for example, when updating the same unpacked folder).

## How counting works

Lichess currently renders the final state as `.puzzle__feedback.after` for both a successful solve and a revealed solution. Therefore, checking for a `.win` CSS class is not reliable, and counting every `.after` state would produce false positives. `page-bridge.js` runs in the page's MAIN world, compares the visible result with Lichess' own localized `i18n.puzzle.puzzleSuccess` value, and sends a small same-page message to `content.js`. The isolated content script stores the count and updates the widget.

The extension is a browser extension, not a DLL injector. It provides the on-page counter without injecting code into the browser process.
