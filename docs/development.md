# Development

This is the path from the Page Marker sample to your own add-on. Read [Architecture](architecture.md) first if the four contexts are still fuzzy. Configuration details for each file are in [Configuration](configuration.md).

Work with `npm run dev` running. Save a TypeScript file, wait for the esbuild rebuild, and let `web-ext` reload the add-on. Reload the web page after a content-script change; a reload of the add-on does not re-inject into a document that is already open.

## Replace the sample

Do this before adding features, so you are not maintaining banner code you do not want.

1. Set `name`, `version`, and `description` as in [Setup](setup.md). Set `browser_specific_settings.gecko.id` and leave it stable.
2. Decide which surfaces you need. Delete the ones you do not, and delete their manifest entries and build inputs together.
   - No toolbar UI: remove `src/popup/`, the `popup/popup` entry in `scripts/build.mjs`, the popup files in the `staticFiles` list, and `action.default_popup`.
   - No options page: remove `src/options/`, the `options/options` entry, its static files, and `options_ui`.
   - No page access: remove `src/content/`, the `content` entry, `content.css` from `staticFiles`, and `content_scripts`.
   - No background work: remove `src/background/` and the `background` manifest key. You can delete the entry only if nothing imports it.
3. Narrow `content_scripts[].matches` to the sites you modify. Drop `activeTab` if you no longer talk to the current tab. Drop `storage` if you no longer persist settings.
4. Replace `src/icons/icon.svg`.
5. Rewrite `src/shared/messages.ts` and `src/shared/storage.ts` for your data, or delete them if you have no messages and no settings. Update `tests/` to match.
6. Run `npm run typecheck`, `npm test`, `npm run build`, and `npx web-ext lint`.

Keep the build script's contract: every manifest path must exist in `dist/` after `npm run build`. If you add a page, add an esbuild entry and a static copy, then point the manifest at the output path.

## Add a message

Messages are a closed union. Adding one touches the shared module and both ends.

Example: the popup asks the background how many marks it has counted.

In `src/shared/messages.ts`, extend the union and the guard:

```ts
export type GetCountMessage = { type: "get-count" };
export type CountMessage = { type: "count"; value: number };

export type ExtensionMessage =
  | MarkPageMessage
  | PageMarkedMessage
  | GetCountMessage
  | CountMessage;

export function isExtensionMessage(value: unknown): value is ExtensionMessage {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  if (record.type === "mark-page" || record.type === "get-count") {
    return true;
  }
  if (record.type === "page-marked") {
    return typeof record.title === "string";
  }
  if (record.type === "count") {
    return typeof record.value === "number";
  }
  return false;
}
```

Handle it in the background listener. Return a promise when the sender will `await` the call:

```ts
browser.runtime.onMessage.addListener((message) => {
  if (!isExtensionMessage(message) || message.type !== "get-count") {
    return undefined;
  }
  return Promise.resolve({ type: "count", value: sessionMarkCount });
});
```

Send it from the popup with `browser.runtime.sendMessage`, not `tabs.sendMessage`. `runtime.sendMessage` goes to the background (and to other extension pages). `tabs.sendMessage` goes to the content script in one tab.

```ts
const response: unknown = await browser.runtime.sendMessage({ type: "get-count" });
if (isExtensionMessage(response) && response.type === "count") {
  setStatus(String(response.value));
}
```

Add a test for each new shape in `tests/messages.test.ts`. The guard is the piece that runs without Firefox.

Choose the direction deliberately:

| You want to reach | API |
| --- | --- |
| Background, from a popup, options page, or content script | `browser.runtime.sendMessage` |
| Content script in one tab | `browser.tabs.sendMessage(tabId, message)` |

A listener that does not handle a type should return `undefined` so another listener can answer. Returning a promise claims the response.

## Add a permission

When an API call rejects with a permissions error:

1. Add the permission string to `permissions` in `src/manifest.json`, or add a host pattern to `host_permissions`.
2. Rebuild. `web-ext` reloads the add-on. A permission change always requires a reload.
3. If you are loaded via `about:debugging`, click **Reload** there too. Firefox does not apply new permissions to a running temporary add-on by itself.

Prefer the smallest permission. `activeTab` instead of `tabs` plus a host permission, when the user just clicked the toolbar button. A specific match pattern instead of `*://*/*`.

Optional permissions (`optional_permissions` plus `browser.permissions.request`) are the right tool when only some users need an API. Request them from a click handler in the popup or options page. `permissions.request` fails unless a user gesture is active.

## Change where the content script runs

`matches` is the allow list. `exclude_matches` removes URLs from it. `include_globs` and `exclude_globs` filter further.

```json
"content_scripts": [
  {
    "matches": ["*://example.com/*"],
    "exclude_matches": ["*://example.com/account/*"],
    "js": ["content.js"],
    "css": ["content.css"],
    "run_at": "document_idle"
  }
]
```

`run_at` values:

- `document_start` — before the page builds the DOM. Use this for patches that must win a race. `document.body` may be null.
- `document_end` — after the DOM is parsed, before subresources finish.
- `document_idle` — after load settles. The sample uses this.

After you change `matches`, reload the add-on and reload the tab. Check the match on a URL that should run the script and on one that should not.

If you only need the page after a click, delete the manifest `content_scripts` entry and inject from the popup with `browser.scripting.executeScript`. That needs the `scripting` permission and `activeTab` (already granted by the click). Declared content scripts are simpler when the page should be wired up as soon as it loads. The sample uses a declared script so the popup can `tabs.sendMessage` to a listener that is already there.

## Debug

**Background, popup, and options.** Open `about:debugging#/runtime/this-firefox` and click **Inspect** on Page Marker. That toolbox is attached to the add-on. The Console shows the background page, including errors from `src/background/index.ts`. In the toolbox's three-dot menu, enable **Disable Popup Auto-Hide**, then open the toolbar popup. The popup document stays open while you look at it and appears in the same toolbox. The options page is an ordinary tab, so F12 works there too.

During `npm run dev`, bundles include inline source maps, so the Debugger shows the original `.ts` files. A production build does not include source maps.

**Content script.** Open devtools on the web page. In the Console's execution-context dropdown, choose the content script rather than the page if your log is missing. The Debugger lists the content script apart from the page's own scripts. The isolated world means a `document.querySelector` in the page console sees the banner element, but it does not see the content script's functions.

**Reload gotchas.**

- Background variables reset on every add-on reload, and also when the event page is discarded.
- A content script from the previous load stays in the page until you refresh it. If you see duplicate banners, you have two generations of the script. Refresh.
- `storage.sync` survives reloads and survives `web-ext` restarts, because the dev profile and the extension id stay the same. Clear it from the options page, or from the extension toolbox console with `browser.storage.sync.clear()`.

**Lint the built add-on** when a load fails with a manifest error:

```bash
npm run build
npx web-ext lint
```

Manifest mistakes (a path that does not exist, `persistent: true`, a bad id) are reported here and at install time, not by `tsc`.

## Test logic outside Firefox

Vitest runs in Node. `browser` is not there. Test the functions that decide things, and keep the `browser` calls at the edge.

The sample's split:

- `isExtensionMessage` and `resolveSettings` are pure. They have tests.
- `getSettings`, `saveSettings`, the message listeners, and the banner DOM are thin. They are checked by running the add-on.

When you add a rule ("do not mark the page if the label is the default", "parse a price out of the selection"), write it as a function that takes strings and objects, export it from `src/shared/`, and add a case under `tests/`. Run `npm test`.

`npm run typecheck` belongs in the same loop. Unused exports and a wrong message shape fail there before Firefox starts.

## A small feature, end to end

Suppose the mark should include the hostname in the banner.

1. Change `showBanner` in `src/content/index.ts` so the text is `` `${label}: ${title} (${location.hostname})` ``. This stays inside the content script because only that context has `location` of the page. The background does not.
2. If the options page should be able to turn the hostname off, add `showHost: boolean` to `ExtensionSettings` and `defaultSettings`, teach `resolveSettings` to accept only a boolean, and add a checkbox to `src/options/index.html` and `src/options/index.ts`.
3. Read `settings.showHost` in `showBanner`'s caller. Do not message the background for this; the content script already has the settings and the DOM.
4. Extend `tests/storage.test.ts` for the new field.
5. Reload the page and mark it.

That is the usual shape. DOM and tab-specific data stay in the content script. Durable preferences stay in storage. Cross-context requests become a new member of `ExtensionMessage`. The background owns anything that must outlive the page, and even then only if you write it to storage.
