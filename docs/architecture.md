# Architecture

A Firefox add-on is several pages that do not share memory. They coordinate through `browser.storage` and `browser.runtime` messages. Page Marker is a small version of that split.

```mermaid
flowchart LR
  popup[Popup]
  options[Options page]
  background[Background event page]
  content[Content script]
  storage[browser.storage.sync]
  options --> storage
  popup --> storage
  content --> storage
  popup -->|"tabs.sendMessage mark-page"| content
  content -->|"runtime.sendMessage page-marked"| background
  background -->|"action.setBadgeText"| badge[Toolbar badge]
```

## The four contexts

**Background** (`src/background/index.ts`) loads when the add-on starts and whenever an event it listens for fires. In Manifest V3 this is an event page: Firefox may unload it after a few seconds of idle time and create a new one later. Listeners registered at the top level are remembered across unloads. Variables are not. The session mark count is a `let` on purpose, with a comment in the file, so the reset is visible while you are learning the lifetime. Anything that must survive belongs in `browser.storage`.

The background page has no DOM for the website the user is looking at. It cannot read `document` of that tab. It can use `browser.*` APIs, including `browser.action` for the badge.

**Content script** (`src/content/index.ts`) runs inside each matching page, in an isolated JavaScript world. It can read and change that page's DOM. It cannot see the page's own JavaScript variables, and the page cannot see the content script's variables. It can call a limited set of `browser.*` APIs, including `storage` and `runtime.sendMessage`.

The sample injects the content script from the manifest at `document_idle`, so the DOM is available. `content.css` is injected with it. The banner node is created from the content script; the color comes from settings and is applied as an inline style.

**Popup** (`src/popup/`) is an extension page. It exists only while the toolbar panel is open, and Firefox destroys it when the panel closes. Do not keep state in popup variables. Read storage when it opens. The popup can use `browser.tabs` because `activeTab` applies: the user just clicked the toolbar button.

**Options** (`src/options/`) is an extension page too. With `open_in_tab`, it stays open like any tab. It reads and writes `browser.storage.sync`. It does not message the content script. The next mark reads the saved settings.

Extension pages (popup, options, background) share the add-on's origin (`moz-extension://<id>/`). Web pages do not. A content script is a guest in the web page's origin with extra APIs.

## Messages

`src/shared/messages.ts` is the protocol. Every context bundles its own copy, so a change to the union is a change to every bundle, and TypeScript checks each sender.

```ts
export type ExtensionMessage =
  | { type: "mark-page" }
  | { type: "page-marked"; title: string };
```

`isExtensionMessage` is the guard used at each listener. Messages that cross a context boundary arrive as structured clones, and the listener parameter is untrusted input. Check it before reading fields.

Two hops happen when you click **Mark this page**:

1. The popup calls `browser.tabs.sendMessage(tabId, { type: "mark-page" })`. That delivers to the content script in that tab only. `browser.runtime.sendMessage` would have delivered to the background page instead, and the content script would not see it.
2. The content script draws the banner, then calls `browser.runtime.sendMessage({ type: "page-marked", title })`. The background listener increments the badge. The popup does not need the title; the background does.

Returning a promise from an `onMessage` listener lets the sender `await` the response. `markPage` in the content script returns `{ ok: true }` after the banner is drawn. The popup's `await browser.tabs.sendMessage(...)` resolves to that object. If no content script is listening (a browser page, a tab that has not finished loading, a URL outside `matches`), the call rejects and the popup catches it.

Listeners ignore messages that are not theirs. The background returns early for `mark-page`. The content script returns early for `page-marked`. `tabs.sendMessage` is delivered to the content script in that tab. `runtime.sendMessage` is delivered to the background page and other extension pages, not to content scripts. Filtering on `type` keeps a listener from answering a message it does not own if you later add a second listener in the same context.

## Storage

`src/shared/storage.ts` is the source of truth for settings.

```ts
export type ExtensionSettings = {
  label: string;
  color: string;
};

export const defaultSettings = { label: "Marked", color: "#ffcc00" };
```

`resolveSettings` takes the raw value from storage and returns a complete `ExtensionSettings`. Missing keys, a blank label, and a color that is not `#rrggbb` fall back to the defaults. The options page and `getSettings` both go through it, so a hand-edited storage value cannot leak an unexpected string into the banner.

`getSettings` and `saveSettings` use `browser.storage.sync` under the key `"settings"`. Sync storage follows the user when Firefox Sync is on, and it is limited to about 100 KB for the whole add-on. That is the right place for a label and a color. Use `browser.storage.local` for larger or device-specific data; the call shape is the same.

The popup, options page, and content script each call `getSettings` when they need the values. They do not cache settings in a module-level variable. The content script reads storage at the moment of the mark, so a save in the options tab is visible on the next click without a reload.

`browser.storage.onChanged` is the push version of the same idea. The sample does not listen, because nothing on screen needs to update until the next mark. If you add a live preview, subscribe to `onChanged` and filter on `areaName === "sync"` and the `"settings"` key.

## Why the badge count resets

`sessionMarkCount` is a variable in the background script. Event pages are discarded. The next message creates a new page, the variable starts at `0`, and the badge jumps back. Top-level `browser.runtime.onMessage.addListener` is registered again on startup, so messages still arrive.

To persist the count, write it from the background with `browser.storage.local.set` and read it before incrementing. Do that in the listener, not in a `setInterval`: timers do not keep an event page alive reliably, and a dead timer is not restarted until the page loads again for some other event.
