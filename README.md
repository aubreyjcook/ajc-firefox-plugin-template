# Firefox plugin template

TypeScript starter for a Firefox add-on (Manifest V3). The sample add-on, Page Marker, saves a label and color, marks the current page with a banner, and counts marks on the toolbar badge. Replace that sample with your own add-on; the layout, build, and docs stay the same.

The add-on targets Firefox only. The background page is an event page (`background.scripts`), which is the Manifest V3 model Firefox runs. There is no Chrome polyfill.

## Prerequisites

- [Node.js](https://nodejs.org/) 22 or newer (`node -v`). This repo includes an `.nvmrc` set to `22`.
- [npm](https://docs.npmjs.com/) (ships with Node).
- [Firefox](https://www.mozilla.org/firefox/) 115 or newer. `web-ext` looks for Firefox on the usual install path.

## Five-minute start

```bash
npm install
npm run dev
```

`npm run dev` builds `dist/`, starts Firefox with the add-on installed, and opens `https://example.com`. Edit a file under `src/` and Firefox reloads the add-on.

Then:

1. Click the Page Marker toolbar button. The popup shows the tab title and the current label.
2. Click **Mark this page**. A banner appears at the top of the page and the toolbar badge becomes `1`.
3. Open **Options** from the popup, change the label or color, save, and mark the page again.

Browser pages (`about:debugging`, the new-tab page, and similar) do not run content scripts. Mark a normal `http` or `https` page.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Build, then rebuild on save and reload Firefox via `web-ext`. |
| `npm run build` | Production bundle in `dist/`. The manifest version comes from `package.json`. |
| `npm run typecheck` | `tsc --noEmit`. TypeScript does not emit JavaScript. |
| `npm run lint` | ESLint. |
| `npm test` | Vitest. Tests cover logic that does not need the `browser` API. |
| `npm run package` | Build, then zip the add-on into `web-ext-artifacts/`. |

Lint the built add-on with `npx web-ext lint` after `npm run build`.

## Source map

```
src/
  manifest.json          Manifest V3 source. The build rewrites version.
  background/index.ts    Event page. Counts marks for this session.
  content/index.ts       Draws the banner on the page.
  content/content.css
  popup/                 Toolbar popup.
  options/               Options page (opens in a tab).
  shared/messages.ts     Message union and type guard.
  shared/storage.ts      Settings type, defaults, and storage helpers.
  icons/icon.svg
scripts/build.mjs        esbuild plus static-file copy.
web-ext-config.mjs       Firefox runner, linter, and packager settings.
```

`dist/` and `web-ext-artifacts/` are generated. Do not edit them.

## Documentation

- [Setup](docs/setup.md) — initialize a new add-on from this template and run it.
- [Configuration](docs/configuration.md) — manifest, permissions, TypeScript, and the build.
- [Architecture](docs/architecture.md) — execution contexts, messages, and storage.
- [Development](docs/development.md) — replace the sample and add your own behavior.
- [Publishing](docs/publishing.md) — lint, package, and submit to addons.mozilla.org.

## License

[GPL-3.0-only](LICENSE).
