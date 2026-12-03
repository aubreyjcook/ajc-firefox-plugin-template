# Configuration

Configuration lives in a few files you edit by hand. The build does not generate the manifest from TypeScript, so the JSON you read is the JSON Firefox loads, plus one change: the version.

## Manifest

`src/manifest.json` is a Manifest V3 file. Firefox loads the copy in `dist/manifest.json`.

```json
{
  "manifest_version": 3,
  "browser_specific_settings": {
    "gecko": {
      "id": "page-marker@ajc-firefox-plugin-template.local",
      "strict_min_version": "115.0",
      "data_collection_permissions": {
        "required": ["none"]
      }
    }
  },
  "background": {
    "scripts": ["background.js"]
  }
}
```

`browser_specific_settings.gecko.id` is required for a stable identity during development. Without it, Firefox assigns a new temporary id on each install and `browser.storage` looks empty. The id must be an email-shaped string. Use a domain you control when you publish.

`strict_min_version` makes Firefox refuse to install the add-on on older browsers. `115.0` matches the esbuild target in `scripts/build.mjs` (`firefox115`). If you call an API added after 115, raise both.

`data_collection_permissions.required` is `["none"]`. That declaration means the add-on does not collect or transmit data outside the extension and the browser. Page Marker keeps the label and color in `browser.storage.sync` and sends the page title from the content script to the background page. Neither of those leaves the browser. `none` must be the only entry in `required`. If you send page content, URLs, or account data to a server you operate, replace `none` with the matching type (`websiteContent`, `browsingActivity`, `personallyIdentifyingInfo`, and the others listed on MDN) before you submit to addons.mozilla.org. New add-ons have had to declare this since November 2025.

`background.scripts` is an event page. Firefox Manifest V3 does not run `background.service_worker`. Do not add a service worker entry; Firefox will not use it, and listing both is a cross-browser pattern this template does not need. Omit `persistent`. In Manifest V3 it defaults to `false`, and `true` is an error.

The other fields:

| Field | Role |
| --- | --- |
| `action.default_popup` | `popup/index.html`, opened by the toolbar button. |
| `action.default_icon` and `icons` | The same SVG at 16, 32, 48, and 128. |
| `options_ui.page` | `options/index.html`. `open_in_tab` is `true` so the form is a normal tab. |
| `content_scripts` | Injects `content.js` and `content.css` at `document_idle`. |
| `permissions` | `storage` and `activeTab`. |

Paths in the manifest are relative to the manifest file, which means relative to `dist/` after the build, not to `src/`.

### Permissions and match patterns

Two different declarations grant access to pages:

- `permissions` lists API permissions. `storage` allows `browser.storage`. `activeTab` grants temporary access to the current tab when the user clicks the toolbar button, which is what lets the popup read the tab title and call `browser.tabs.sendMessage` without a permanent host permission.
- `content_scripts[].matches` decides where the content script is injected. The sample uses `*://*/*`, every `http` and `https` URL.

A content-script match pattern is host access. `*://*/*` means the content script runs on every website, and a reviewer on addons.mozilla.org will ask you to justify that. Narrow it to the sites you actually modify:

```json
"matches": ["*://example.com/*", "*://*.example.org/*"]
```

Match patterns do not cover `about:`, `file:`, or privileged Mozilla pages. `file:` needs a separate pattern and the user must opt in.

Add a permission only when a call fails without it. Common ones you will meet:

| Permission | Unlocks |
| --- | --- |
| `storage` | `browser.storage.sync` and `browser.storage.local`. Already declared. |
| `activeTab` | The tab the user invoked the add-on on. Already declared. |
| `tabs` | Tab titles and URLs without a user gesture. Prefer `activeTab` when you can. |
| `scripting` | `browser.scripting.executeScript` for injection on click instead of a declared content script. |
| `notifications` | `browser.notifications`. |
| Host permissions (`host_permissions`) | Extension-page `fetch` to those origins, and some tab APIs outside `activeTab`. |

`host_permissions` is separate from `permissions` in Manifest V3. A declared content script does not need a matching `host_permissions` entry to be injected. You do need `host_permissions` (or `activeTab`) when extension code outside the content script reads the page, for example `fetch` from the background page or `browser.tabs.sendMessage` without a user gesture.

### Icons

`src/icons/icon.svg` is copied to `dist/icons/icon.svg`. Firefox renders SVG toolbar icons. A store listing or an older tool may ask for PNG. If you switch, export 16, 32, 48, and 128 pixel PNGs, point both `icons` and `action.default_icon` at them, and keep the paths stable in `dist/`.

## Version

`scripts/build.mjs` reads `package.json` `version` and writes it into `dist/manifest.json`. The source manifest keeps `"version": "0.0.0"` so a quick look shows that the field is not the one Firefox ships.

Bump `package.json` for every upload to addons.mozilla.org. The version must be higher than the last signed version. Firefox compares version strings as dotted numbers (`0.1.0` to `0.2.0` to `0.2.1`).

## TypeScript

`tsconfig.json` typechecks `src/` and `tests/`. It does not emit JavaScript (`noEmit`). esbuild bundles the extension.

Relevant compiler options:

- `strict`, `noUnusedLocals`, `noUnusedParameters`
- `target` and `lib` are `ES2022` plus `DOM`
- `types` is only `firefox-webext-browser`, which provides the global `browser` namespace

Call `browser.storage`, `browser.tabs`, `browser.runtime`, and `browser.action` directly. Do not import a polyfill and do not use the `chrome.*` namespace. Firefox implements `browser.*` natively, and those methods return promises.

`npm run typecheck` is `tsc --noEmit`. A green typecheck does not produce `dist/`. Run `npm run build` for that.

Shared modules under `src/shared/` are imported by each entry and bundled into that entry. Firefox never loads the TypeScript source, and it never resolves a bare import at runtime. If two entries import `storage.ts`, each output file contains its own copy.

## Build

`scripts/build.mjs` does two jobs.

**Bundle.** esbuild writes four IIFE scripts:

| Entry | Output |
| --- | --- |
| `src/background/index.ts` | `dist/background.js` |
| `src/content/index.ts` | `dist/content.js` |
| `src/popup/index.ts` | `dist/popup/popup.js` |
| `src/options/index.ts` | `dist/options/options.js` |

IIFE means the HTML pages use a classic `<script src="popup.js">` tag, and the content script has no runtime imports. The target is `firefox115`.

**Copy.** The manifest (with the version replaced), popup and options HTML and CSS, `content.css`, and the icon are copied to the matching paths under `dist/`. A production build deletes `dist/` first so stale files do not linger.

`npm run dev` runs a production build once, then esbuild's watch mode and `web-ext run` together. Watch mode keeps inline source maps. A production build (`npm run build`, and therefore `npm run package`) does not.

HTML and CSS are not bundled. A popup stylesheet is `src/popup/popup.css`, linked from the HTML as `popup.css`. Keep the `<script>` and `<link>` hrefs equal to the filenames the build writes.

## web-ext

`web-ext-config.mjs`:

```js
export default {
  sourceDir: "dist",
  artifactsDir: "web-ext-artifacts",
  run: {
    startUrl: ["https://example.com"],
  },
  build: {
    overwriteDest: true,
  },
};
```

`sourceDir` must stay `dist`. Pointing `web-ext` at `src/` loads TypeScript that Firefox cannot run.

`run.startUrl` is the tab Firefox opens. Add more URLs if you want several pages ready. `run.firefox` (a path string) and `run.firefoxProfile` (a profile directory) are the usual local overrides; add them here rather than inlining flags you will forget.

`build.overwriteDest` lets `npm run package` replace the previous zip.

`web-ext lint` uses the same config, so it lints `dist/`.

## npm scripts

| Script | Command |
| --- | --- |
| `dev` | Build once, then watch and `web-ext run`. |
| `build` | `node scripts/build.mjs` |
| `typecheck` | `tsc --noEmit` |
| `lint` | `eslint .` |
| `test` | `vitest run` |
| `package` | `npm run build` and `web-ext build` |

ESLint covers `src/`, `tests/`, and the Node scripts. `dist/` is ignored. `web-ext lint` is a separate step because it needs a build.

## Tests

`vitest.config.ts` collects `tests/**/*.test.ts`. The sample tests `isExtensionMessage` and `resolveSettings`. Those functions do not touch `browser`, so the tests run in Node.

Keep extension-only calls (`browser.storage`, DOM injection, message listeners) in thin modules, and put decisions you care about in functions that take plain values. [Development](development.md) shows the split.
