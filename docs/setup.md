# Setup

This page is the initialization path: turn the template into your add-on and load it in Firefox.

## 1. Create your repository

Use this repository as the starting point. On GitHub, choose **Use this template**. From a local clone, copy the files into a new repository and leave the template's git history behind if you want a clean first commit.

Install dependencies from the repository root:

```bash
npm install
```

Node 22 or newer is required (`package.json` `engines`, and `.nvmrc`).

## 2. Name the add-on

Three places carry the sample identity. Change all of them before you treat the add-on as yours.

| What | Where | Sample value |
| --- | --- | --- |
| npm package name and version | `package.json` `name`, `version` | `ajc-firefox-plugin-template`, `0.1.0` |
| Add-on name and description | `src/manifest.json` `name`, `description` | Page Marker |
| Firefox extension id | `src/manifest.json` `browser_specific_settings.gecko.id` | `page-marker@ajc-firefox-plugin-template.local` |

The extension id must look like an email address (`name@domain`). Firefox uses it as the add-on's permanent identity. Storage, updates, and signing all hang off this id, so pick it once and do not change it after you publish. See [Publishing](publishing.md).

`npm run build` copies `package.json` `version` into the manifest that lands in `dist/`. Bump the version in `package.json`, not in the built manifest. The `"version"` field in `src/manifest.json` is a placeholder (`0.0.0`) and is overwritten on every build.

`strict_min_version` is `115.0`, the oldest Firefox this Manifest V3 layout targets. Raise it if you start using newer APIs.

## 3. Run it in Firefox

```bash
npm run dev
```

That command does three things:

1. `node scripts/build.mjs` writes a complete add-on to `dist/`.
2. esbuild watches `src/**/*.ts` and rebuilds the bundles. HTML, CSS, icons, and `src/manifest.json` are copied again when they change.
3. `web-ext run` starts Firefox with `dist/` loaded as a temporary add-on and opens `https://example.com`. `web-ext` watches `dist/` and reloads the add-on when the build output changes.

`web-ext` finds Firefox on the default install path. If it does not, set the path when you start it:

```bash
npx web-ext run --firefox "C:\Program Files\Mozilla Firefox\firefox.exe"
```

On macOS the binary is usually `/Applications/Firefox.app/Contents/MacOS/firefox`. You can put that path in `web-ext-config.mjs` under `run.firefox` so `npm run dev` picks it up. See [Configuration](configuration.md).

Leave the terminal running while you edit. Stop it with Ctrl+C. `concurrently` is started with `-k`, so stopping one process stops the other.

## 4. What you should see

Firefox opens to `https://example.com` with Page Marker installed.

- The toolbar shows a bookmark icon. Click it. The popup title is the active tab's title, and the status line is `Label “Marked”`.
- **Mark this page** draws a yellow banner across the top of the page: `Marked: Example Domain`. The toolbar badge becomes `1`. Mark again and the badge increments. The count is in memory for this browser session; quitting Firefox or waiting long enough for the event page to unload resets it. That is deliberate. [Architecture](architecture.md) explains why.
- **Options** opens a tab. Change the label and color, save, go back to the page, and mark it again. The banner uses the new values. `browser.storage.sync` is what remembered them.

Marking fails on `about:` pages, the Firefox UI, and some privileged sites such as addons.mozilla.org. The popup reports that content scripts do not run there. Use an ordinary website while you are developing.

## 5. Load the add-on without web-ext

Use this when you want your normal Firefox profile, or when you are inspecting a zip you already built.

1. `npm run build`
2. Open `about:debugging#/runtime/this-firefox`
3. Click **Load Temporary Add-on…**
4. Choose `dist/manifest.json`

Temporary add-ons stay installed until you close Firefox. They reload when you click **Reload** on that page. `npm run dev` is the faster loop because it reloads for you.

A load from `about:debugging` uses whatever profile you are already in. `web-ext run` uses a dedicated development profile so your daily extensions and settings stay out of the way. The development profile lives under your web-ext config directory and persists between runs, which is why the extension id matters: `storage.sync` written yesterday is still there today.

## 6. Confirm the toolchain

These commands do not need Firefox:

```bash
npm run typecheck
npm test
npm run lint
npm run build
npx web-ext lint
```

`web-ext lint` reads `dist/`, so build first. CI runs this same sequence. See `.github/workflows/ci.yml`.

`npm run package` builds and writes a zip to `web-ext-artifacts/`. That zip is what you upload, or what `web-ext sign` signs. See [Publishing](publishing.md).
