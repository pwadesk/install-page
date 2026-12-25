// Runs the install page's own script in a fake browser and checks what it shows, reports and opens.
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSite } from "../src/build.js";

const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8";
const KHTML = "AppleWebKit/537.36 (KHTML, like Gecko)";
const UA = {
  chrome: `${ANDROID}) ${KHTML} Chrome/143.0.0.0 Mobile Safari/537.36`,
  facebook: `${ANDROID} Build/UP1A; wv) ${KHTML} Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/540.0.0.0;]`,
  tiktok: `${ANDROID} Build/UP1A; wv) ${KHTML} Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36 musical_ly_2024 BytedanceWebview/d8a21c6`,
  iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  iphoneChrome: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0.0.0 Mobile/15E148 Safari/604.1",
};

async function openPage({ ua, url = "https://example.com/install/", prompt, standalone = false, eventsUrl, installedApps, leavesPage = false }) {
  const html = buildSite({ name: "Demo", url: "https://example.com/install/", target: "https://shop.example.net/", lang: "en", eventsUrl })
    .find((f) => f.path === "index.html").content;
  const code = /<script>([\s\S]*?)<\/script>/.exec(html)[1];
  const elements = new Map();
  const element = (id) => {
    if (!elements.has(id)) {
      const handlers = [];
      elements.set(id, { textContent: "", innerHTML: "", hidden: true, disabled: false, handlers, addEventListener: (_t, fn) => handlers.push(fn), scrollIntoView() {} });
    }
    return elements.get(id);
  };
  const page = { events: [], beacons: [], opened: [], prompted: 0, element };
  const listeners = {}, timers = [];
  const at = new URL(url);
  const location = {
    get href() { return at.href; }, set href(v) { page.opened.push(v); },
    host: at.host, pathname: at.pathname, search: at.search, origin: at.origin,
    replace: (v) => page.opened.push(v),
  };
  const document = { getElementById: element, documentElement: {}, visibilityState: "visible" };
  const window = {
    addEventListener: (type, fn) => (listeners[type] ??= []).push(fn),
    dispatchEvent: (e) => page.events.push(e.detail),
    matchMedia: () => ({ matches: standalone }),
  };
  const navigator = {
    userAgent: ua, platform: "", maxTouchPoints: 0, language: "en-US",
    sendBeacon: (to, body) => page.beacons.push([to, JSON.parse(body)]),
    ...(installedApps ? { getInstalledRelatedApps: async () => installedApps } : {}),
  };
  class CustomEvent { constructor(type, init) { this.type = type; this.detail = init.detail; } }
  new Function("window", "document", "navigator", "location", "CustomEvent", "setTimeout", code)(
    window, document, navigator, location, CustomEvent, (fn) => timers.push(fn));
  const settle = () => new Promise((r) => setImmediate(r));
  await settle();
  if (prompt) {
    for (const fn of listeners.beforeinstallprompt ?? []) fn({ preventDefault() {}, prompt() { page.prompted++; }, userChoice: Promise.resolve({ outcome: prompt }) });
  }
  page.click = async () => { for (const fn of element("cta").handlers) await fn(); await settle(); };
  page.fire = (type) => { for (const fn of listeners[type] ?? []) fn({}); };
  page.runTimers = () => { if (leavesPage) document.visibilityState = "hidden"; for (const fn of timers.splice(0)) fn(); };
  page.names = () => page.events.map((e) => e.event);
  return page;
}

test("Chrome: the button opens the system install window and the choice is reported", async () => {
  const page = await openPage({ ua: UA.chrome, prompt: "accepted" });
  assert.equal(page.element("cta").textContent, "Install App");
  await page.click();
  assert.equal(page.prompted, 1);
  assert.deepEqual(page.names(), ["page_view", "install_click", "prompt_result"]);
  assert.equal(page.events[2].result, "accepted");
  page.fire("appinstalled");
  assert.equal(page.element("cta").textContent, "Open App");
  assert.equal(page.names().at(-1), "installed");
});

test("Chrome: a visitor who says no can try again from the browser menu", async () => {
  const page = await openPage({ ua: UA.chrome, prompt: "dismissed" });
  await page.click();
  assert.equal(page.events.at(-1).result, "dismissed");
  assert.equal(page.element("cta").disabled, false);
  await page.click();
  assert.equal(page.element("guide").hidden, false);
});

for (const app of ["facebook", "tiktok"]) {
  test(`${app}'s own browser cannot install, so the button jumps to Chrome`, async () => {
    const page = await openPage({ ua: UA[app], url: "https://example.com/install/?utm_source=" + app, leavesPage: true });
    assert.equal(page.element("cta").textContent, "Open in Chrome to install");
    await page.click();
    assert.equal(page.opened.length, 1);
    assert.match(page.opened[0], /^intent:\/\/example\.com\/install\/\?utm_source=\w+#Intent;scheme=https;package=com\.android\.chrome;S\.browser_fallback_url=https%3A%2F%2Fexample\.com%2Finstall%2F/);
    assert.equal(page.events.at(-1).type, "open_in_chrome");
    page.runTimers();
    assert.equal(page.element("guide").hidden, true);
  });
}

test("in-app browser: if Chrome did not open, manual steps appear", async () => {
  const page = await openPage({ ua: UA.facebook });
  await page.click();
  page.runTimers();
  assert.equal(page.element("guide").hidden, false);
  assert.match(page.element("guideSteps").innerHTML, /Open in browser/);
});

test("iPhone: Safari gets the two-step guide, other browsers are sent to Safari", async () => {
  const safari = await openPage({ ua: UA.iphone });
  await safari.click();
  assert.match(safari.element("guideSteps").innerHTML, /Add to Home Screen/);
  assert.doesNotMatch(safari.element("guideSteps").innerHTML, /Open <b>Safari/);
  const chrome = await openPage({ ua: UA.iphoneChrome });
  await chrome.click();
  assert.match(chrome.element("guideSteps").innerHTML, /Open <b>Safari/);
});

test("only the three ad-source fields are reported, never the rest of the link", async () => {
  const page = await openPage({ ua: UA.chrome, url: "https://example.com/install/?utm_source=facebook&utm_campaign=dec&utm_content=video-a&phone=13800000000" });
  assert.equal(page.events[0].source, "facebook / dec / video-a");
  assert.doesNotMatch(JSON.stringify(page.events), /13800000000/);
  const plain = await openPage({ ua: UA.chrome });
  assert.equal("source" in plain.events[0], false);
});

test("events go to your own address only when one is set", async () => {
  const off = await openPage({ ua: UA.chrome });
  assert.equal(off.beacons.length, 0);
  const on = await openPage({ ua: UA.chrome, eventsUrl: "https://stats.example.com/e" });
  assert.equal(on.beacons[0][0], "https://stats.example.com/e");
  assert.equal(on.beacons[0][1].event, "page_view");
});

test("opened as the installed app, the page goes straight to the launcher", async () => {
  const page = await openPage({ ua: UA.chrome, standalone: true });
  assert.deepEqual(page.opened, ["https://example.com/install/app/"]);
});

test("already installed: the button opens the app instead of installing again", async () => {
  const page = await openPage({ ua: UA.chrome, installedApps: [{ platform: "webapp" }] });
  assert.equal(page.element("cta").textContent, "Open App");
  await page.click();
  assert.match(page.opened[0], /^intent:\/\/example\.com\/install\/app\/#Intent;scheme=https/);
});
