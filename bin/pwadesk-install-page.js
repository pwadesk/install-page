#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { buildSite, pngSize } from "../src/build.js";

const USAGE = `Usage: pwadesk-install-page --name <app name> --url <https address of this folder> --target <https address the app opens>
                            --icon-192 <png> --icon-512 <png> [--out <folder>]
Optional: --short-name <name>  --theme <#rrggbb>  --background <#rrggbb>  --lang auto|en|zh|id  --events-url <https address>`;

function fail(message) {
  console.error(message);
  process.exit(1);
}

let values;
try {
  ({ values } = parseArgs({
    options: Object.fromEntries(
      ["name", "short-name", "url", "target", "icon-192", "icon-512", "out", "theme", "background", "lang", "events-url"].map((k) => [k, { type: "string" }]),
    ),
  }));
} catch (e) {
  fail(e.message + "\n\n" + USAGE);
}
for (const k of ["name", "url", "target", "icon-192", "icon-512"]) if (!values[k]) fail(`--${k} is required\n\n${USAGE}`);

const icons = [192, 512].map((size) => {
  const bytes = readFileSync(values[`icon-${size}`]);
  const got = pngSize(bytes);
  if (!got || got.width !== size || got.height !== size) fail(`--icon-${size} must be a ${size}x${size} PNG`);
  return { path: `icons/icon-${size}.png`, content: bytes };
});

let files;
try {
  files = buildSite({
    name: values.name, shortName: values["short-name"], url: values.url, target: values.target,
    theme: values.theme, background: values.background, lang: values.lang, eventsUrl: values["events-url"],
  });
} catch (e) {
  fail(e.message);
}

const out = values.out ?? "install";
for (const f of [...files, ...icons]) {
  mkdirSync(dirname(join(out, f.path)), { recursive: true });
  writeFileSync(join(out, f.path), f.content);
}
console.log(`Wrote ${files.length + icons.length} files to ${out}/ — upload the folder so it is served at ${values.url}`);
