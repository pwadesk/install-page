import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import { buildSite, pngSize } from "../src/build.js";

const opts = { name: "Demo", url: "https://example.com/install", target: "https://shop.example.net/" };
const file = (files, path) => files.find((f) => f.path === path)?.content;

// A valid PNG header with the given size; enough for the size check.
function png(width, height) {
  const b = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b);
  b.writeUInt32BE(13, 8); b.write("IHDR", 12); b.writeUInt32BE(width, 16); b.writeUInt32BE(height, 20);
  return b;
}

test("writes the install page, the launcher and the manifest", () => {
  assert.deepEqual(buildSite(opts).map((f) => f.path).sort(), ["app/index.html", "index.html", "manifest.webmanifest"]);
});

test("manifest makes the folder an installable app that opens the launcher", () => {
  const m = JSON.parse(file(buildSite(opts), "manifest.webmanifest"));
  assert.equal(m.name, "Demo");
  assert.equal(m.short_name, "Demo");
  assert.equal(m.display, "standalone");
  assert.equal(m.start_url, "/install/app/");
  assert.equal(m.id, "/install/app/");
  assert.equal(m.scope, "/install/");
  assert.deepEqual(m.icons.map((i) => i.sizes), ["192x192", "512x512"]);
  assert.deepEqual(m.related_applications, [{ platform: "webapp", url: "https://example.com/install/manifest.webmanifest" }]);
});

test("when the site is on the same domain the app covers it, so it opens without an address bar", () => {
  const m = JSON.parse(file(buildSite({ ...opts, target: "https://example.com/home" }), "manifest.webmanifest"));
  assert.equal(m.scope, "/");
});

test("refuses addresses that are not https, a missing name, and colours or languages it does not know", () => {
  assert.throws(() => buildSite({ ...opts, url: "http://example.com/install/" }), /url must be https/);
  assert.throws(() => buildSite({ ...opts, target: "shop.example.net" }), /target/);
  assert.throws(() => buildSite({ ...opts, name: " " }), /name/);
  assert.throws(() => buildSite({ ...opts, theme: "red;}body{display:none" }), /theme/);
  assert.throws(() => buildSite({ ...opts, lang: "xx" }), /lang/);
});

test("brand name cannot inject markup or break out of the script", () => {
  const files = buildSite({ ...opts, name: '<img onerror=x> "A" </script>' });
  for (const path of ["index.html", "app/index.html"]) {
    const html = file(files, path);
    assert.ok(!html.includes("<img onerror"), path);
    assert.equal(html.split("</script>").length, 2, path);
  }
});

test("the page does not pose as an app store", () => {
  assert.doesNotMatch(file(buildSite(opts), "index.html"), /Google Play|GET IT ON|reviews|ratings|★|Contains ads|downloads/i);
});

test("the launcher sends the visitor to the site", () => {
  assert.match(file(buildSite(opts), "app/index.html"), /"target":"https:\/\/shop\.example\.net\/"/);
});

test("pngSize reads width and height, and rejects other files", () => {
  assert.deepEqual(pngSize(png(192, 192)), { width: 192, height: 192 });
  assert.equal(pngSize(Buffer.from("not a png at all, just some text here")), null);
});

test("command line writes the folder with icons, and rejects an icon of the wrong size", () => {
  const dir = mkdtempSync(join(tmpdir(), "pwadesk-"));
  writeFileSync(join(dir, "a.png"), png(192, 192)); writeFileSync(join(dir, "b.png"), png(512, 512));
  const cli = new URL("../bin/pwadesk-install-page.js", import.meta.url).pathname;
  const base = ["--name", "Demo", "--url", opts.url, "--target", opts.target, "--out", join(dir, "out")];
  execFileSync("node", [cli, ...base, "--icon-192", join(dir, "a.png"), "--icon-512", join(dir, "b.png")]);
  assert.match(readFileSync(join(dir, "out/index.html"), "utf8"), /Demo/);
  assert.deepEqual(pngSize(readFileSync(join(dir, "out/icons/icon-512.png"))), { width: 512, height: 512 });
  assert.throws(() => execFileSync("node", [cli, ...base, "--icon-192", join(dir, "b.png"), "--icon-512", join(dir, "b.png")], { stdio: "pipe" }), /192/);
});
