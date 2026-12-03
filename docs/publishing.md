# Publishing

Shipping means a zip whose manifest Firefox will install, then a signed build from addons.mozilla.org (AMO). A temporary add-on from `npm run dev` or `about:debugging` is not signed and disappears when that Firefox process exits.

## Before you zip

Go through this list on the source, then rebuild.

- `package.json` `version` is higher than any version you have uploaded. The build copies it into the manifest.
- `name`, `description`, and `browser_specific_settings.gecko.id` are yours. The id is permanent. Changing it after the first signed release publishes a different add-on, and existing users do not get the update.
- `strict_min_version` is still honest. If you depend on an API newer than Firefox 115, raise it.
- `content_scripts[].matches` and `permissions` are no broader than the add-on needs. `*://*/*` plus a vague description is the most common review delay.
- The icon is yours, and the popup and options text no longer say Page Marker unless that is the product.
- `npm test`, `npm run typecheck`, and `npm run lint` pass.

## Lint and package

```bash
npm run build
npx web-ext lint
npm run package
```

`npm run package` builds again and runs `web-ext build`. The zip is written to `web-ext-artifacts/`. The filename includes the name and version from the built manifest. `overwriteDest` in `web-ext-config.mjs` replaces a previous zip of the same name.

`web-ext lint` must be clean. Warnings about the extension id, a missing manifest key, or a file the manifest does not list are worth fixing before upload. The linter reads `dist/`, so a lint of a stale build lies. Build first, which `npm run package` does.

Unzip the archive once and confirm `manifest.json` is at the root of the zip, the version matches `package.json`, and `background.js`, `content.js`, `popup/index.html`, and `options/index.html` are present. A zip of the repository, or a zip that contains a `dist/` folder, will not install.

## Load the zip locally

1. Open `about:debugging#/runtime/this-firefox`.
2. **Load Temporary Add-on…** and select the zip, or select `dist/manifest.json` if you want the unpacked build.
3. Click through the popup, options page, and a normal website.

This is still a temporary install. It uses your profile. Storage from the `web-ext` development profile is a different profile, so settings you saved during `npm run dev` will not be there. That is a useful check: the add-on should work with empty storage and fall back to its defaults.

## Sign and submit on AMO

Firefox release only installs add-ons signed by Mozilla. You have two practical routes.

**Submit on the website.** Create an account at [addons.mozilla.org](https://addons.mozilla.org/), then submit the zip from the developer hub. The first upload is a listed add-on (public, or unlisted if you choose that channel). Reviewers look at permissions, the id, and what the code does on pages. Host the source you typed if the zip is minified; this template's esbuild output is bundled but not heavily minified, and reviewers can still ask for the repository link. Put the repository URL in the submission notes.

**Sign from the command line.** Create API credentials in the AMO developer hub (Developer Settings → API Keys). Then, from a clean build:

```bash
npm run build
npx web-ext sign --channel unlisted --api-key "$AMO_JWT_ISSUER" --api-secret "$AMO_JWT_SECRET"
```

On Windows PowerShell, set `$env:AMO_JWT_ISSUER` and `$env:AMO_JWT_SECRET` for the session instead of prefixing the command. Do not commit the key or the secret. Do not put them in `web-ext-config.mjs`. `web-ext sign` uploads the built `sourceDir` (`dist/`) and downloads the signed zip into `web-ext-artifacts/`.

`--channel unlisted` signs an add-on you distribute yourself. It still goes through automated checks, and it can be held for manual review. Omit the channel flag, or follow the AMO docs for the listed channel, when you want the public listing. Listed submissions are usually finished on the website because the listing needs a description, screenshots, and a privacy policy when you handle personal data.

`browser.storage.sync` stores the label and color with Firefox Sync. The sample does not send them to a server you operate, which is why `data_collection_permissions.required` is `["none"]`. If you transmit page contents, URLs, or account data, change that declaration to the real data types and describe the same thing in the listing's privacy section. See [Configuration](configuration.md).

## Updates

An update is a new version with the same gecko id.

1. Bump `package.json` `version`.
2. `npm run package`.
3. Upload the new zip on AMO, or `web-ext sign` again.

Firefox compares the manifest version. A lower or equal version is rejected. Users who installed from AMO receive the update through Firefox's normal add-on update check. Self-distributed signed add-ons also update if you set `browser_specific_settings.gecko.update_url`, which this template does not. For a first release, the AMO listing is the update path, and you do not need `update_url`.

Keep the id. Keep the version increasing. Narrow permissions in a later version if you can; widening them can show the user a new permission prompt, which is expected.

## Source control

Commit `src/`, `scripts/`, `tests/`, `docs/`, and the config files. Do not commit `dist/`, `web-ext-artifacts/`, or `node_modules/`. Those are gitignored. CI on GitHub (`.github/workflows/ci.yml`) runs typecheck, ESLint, Vitest, a production build, and `web-ext lint` on Node 22. It does not sign or upload. Signing stays a step you run on purpose, with credentials that exist only on your machine or in a protected CI secret you add yourself.
