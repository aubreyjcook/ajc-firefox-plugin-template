import * as esbuild from "esbuild";
import { watch as watchFilesystem } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const watch = process.argv.includes("--watch");

const entryPoints = {
  background: "src/background/index.ts",
  content: "src/content/index.ts",
  "popup/popup": "src/popup/index.ts",
  "options/options": "src/options/index.ts",
};

const staticFiles = [
  ["src/popup/index.html", "popup/index.html"],
  ["src/popup/popup.css", "popup/popup.css"],
  ["src/options/index.html", "options/index.html"],
  ["src/options/options.css", "options/options.css"],
  ["src/content/content.css", "content.css"],
  ["src/icons/icon.svg", "icons/icon.svg"],
];

async function copyStatic() {
  const packageJson = JSON.parse(
    await readFile(path.join(root, "package.json"), "utf8"),
  );
  const manifest = JSON.parse(
    await readFile(path.join(root, "src/manifest.json"), "utf8"),
  );
  manifest.version = packageJson.version;

  await mkdir(dist, { recursive: true });
  await writeFile(
    path.join(dist, "manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
  );

  await Promise.all(
    staticFiles.map(async ([from, to]) => {
      const destination = path.join(dist, to);
      await mkdir(path.dirname(destination), { recursive: true });
      await writeFile(destination, await readFile(path.join(root, from)));
    }),
  );
}

function watchStaticFiles() {
  let timer;
  watchFilesystem(path.join(root, "src"), { recursive: true }, (_event, filename) => {
    if (filename === null || filename.endsWith(".ts")) {
      return;
    }
    clearTimeout(timer);
    timer = setTimeout(() => {
      copyStatic().catch((error) => {
        console.error(error);
      });
    }, 100);
  });
}

const copyStaticPlugin = {
  name: "copy-static",
  setup(build) {
    build.onEnd(async (result) => {
      if (result.errors.length > 0) {
        return;
      }
      await copyStatic();
    });
  },
};

if (!watch) {
  await rm(dist, { recursive: true, force: true });
}

const buildOptions = {
  absWorkingDir: root,
  entryPoints,
  bundle: true,
  format: "iife",
  target: "firefox115",
  platform: "browser",
  outdir: "dist",
  sourcemap: watch ? "inline" : false,
  logLevel: "info",
  plugins: [copyStaticPlugin],
};

if (watch) {
  const context = await esbuild.context(buildOptions);
  await context.watch();
  watchStaticFiles();
  console.log("Watching src/ for changes.");
} else {
  await esbuild.build(buildOptions);
}
