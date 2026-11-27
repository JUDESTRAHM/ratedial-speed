# Rate Dial: Media Speed Control

Firefox add-on to change the playback speed of any HTML5 video or audio. Works in iframes, open shadow DOM and local `file://` media. MIT licensed, original code.

Status: lint clean and unit tested (speed clamp/step, site matching). Not yet tested in a real Firefox browser.

## Features
- Overlay with -, +, reset on hover over a video, plus keyboard shortcuts: S slower, D faster, R reset, Z rewind, X advance (all configurable in settings).
- Remembers your last speed as the default for new videos (can be turned off).
- Per-site disable list (toolbar button or settings page). Use `file://` to disable for local files.
- Light on CPU: no polling. A debounced MutationObserver only inspects newly added nodes; media events are caught in the capture phase.
- If a page keeps forcing the rate back, Rate Dial re-applies a few times and then backs off instead of fighting.

## Permissions
- `storage`: save your settings locally.
- `activeTab`: let the toolbar popup read the current tab address so it can add or remove it from the disabled list.
- Content script on all pages (`<all_urls>`, all frames): unavoidable. A speed control must find `<video>`/`<audio>` elements on whatever page or embedded player hosts them, including iframes and local files. The script reads no page content other than media elements and sends nothing anywhere.

## Privacy
No network requests, no analytics, no tracking, no accounts. Settings stay in your browser's local extension storage. Declared data collection: none.

## Pro
There is no paid tier in this version and no payment code or links.

## Develop
```
npm test
npx web-ext lint
npx web-ext build
```
