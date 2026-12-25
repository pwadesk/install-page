// Builds the static files of a PWA install page: the page itself, a launcher and the manifest.
// Nothing here talks to a server; the result can be hosted anywhere that serves HTTPS.

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// JSON placed inside a <script>: "<" is escaped so a value cannot close the tag.
const forScript = (v) => JSON.stringify(v).replace(/</g, "\\u003c");

function httpsUrl(value, field) {
  let u;
  try { u = new URL(value); } catch { throw new Error(`${field} is not a valid address: ${value}`); }
  if (u.protocol !== "https:") throw new Error(`${field} must be https`);
  return u;
}

// Dark text on light accents, light text on dark ones.
function textOn(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return "#ffffff";
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 150 ? "#111111" : "#ffffff";
}

/** Width and height of a PNG, or null when the bytes are not a PNG. */
export function pngSize(bytes) {
  if (bytes.length < 24 || bytes.readUInt32BE(0) !== 0x89504e47 || bytes.toString("latin1", 12, 16) !== "IHDR") return null;
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

const COPY = {
  en: {
    lang: "en", subtitle: "Install the app for faster access and a smoother mobile experience.",
    home: "Home screen", fast: "Fast launch", noStore: "No app store", installHere: "Install on this device",
    ready: "Ready", install: "Install App", open: "Open App", installed: "Installed", installing: "Installing",
    finishingNote: "Finishing installation…", chromeNeeded: "Chrome needed",
    inAppButton: "Open in Chrome to install", inAppNote: "This in-app browser cannot install the app. Continue in Chrome.", inAppTitle: "Chrome did not open?",
    inAppSteps: ["Open the <b>⋮</b> or <b>⋯</b> menu at the top right.", "Choose <b>Open in browser</b>.", "In Chrome, tap <b>Install App</b>."],
    menuStatus: "Install options", menuNote: "If no install window appears, use the browser menu to install the app.", menuTitle: "Install from the browser menu",
    menuSteps: ["Open the browser <b>⋮ menu</b>.", "Choose <b>Install app</b> or <b>Add to Home screen</b>.", "Confirm the installation."],
    samsungStatus: "Add to Home screen", samsungNote: "Samsung Internet has no one-tap install here. Use the menu and choose Add to Home screen.",
    samsungSteps: ["Open the bottom-right <b>☰ menu</b>.", "Tap <b>Add to Home screen</b>.", "Confirm the installation."],
    iosSafariButton: "Install on iPhone", iosOtherButton: "Install via Safari", iosSafariStatus: "2 steps", iosOtherStatus: "Safari required",
    iosSafariNote: "Install from Safari using Add to Home Screen.", iosOtherNote: "iPhone installation needs Safari.", iosTitle: "Install on iPhone or iPad",
    iosSafariSteps: ["Tap the <b>Share</b> button.", "Choose <b>Add to Home Screen</b>."],
    iosOtherSteps: ["Copy this page address.", "Open <b>Safari</b> and paste the address.", "Tap <b>Share</b> → <b>Add to Home Screen</b>."],
    footer: "You can remove the app from your device at any time.", cont: "Continue",
  },
  zh: {
    lang: "zh-CN", subtitle: "安装到主屏幕，启动更快，使用更顺畅。",
    home: "桌面图标", fast: "快速启动", noStore: "无需应用商店", installHere: "安装到这台设备",
    ready: "可安装", install: "立即安装", open: "打开 App", installed: "已安装", installing: "安装中",
    finishingNote: "正在完成安装…", chromeNeeded: "需要 Chrome",
    inAppButton: "用 Chrome 打开并安装", inAppNote: "当前是 App 里自带的浏览器，装不了，需要换到 Chrome。", inAppTitle: "没有自动打开 Chrome？",
    inAppSteps: ["点右上角的 <b>⋮</b> 或 <b>⋯</b> 菜单。", "选择 <b>在浏览器中打开</b>。", "在 Chrome 里点 <b>立即安装</b>。"],
    menuStatus: "安装方式", menuNote: "如果没有弹出系统安装框，请使用浏览器菜单安装。", menuTitle: "从浏览器菜单安装",
    menuSteps: ["打开浏览器 <b>⋮ 菜单</b>。", "选择 <b>安装应用</b> 或 <b>添加到主屏幕</b>。", "按系统提示确认。"],
    samsungStatus: "加到桌面", samsungNote: "三星浏览器这里没有一键安装，请用右下角菜单里的“加到桌面”。",
    samsungSteps: ["点击右下角 <b>☰ 菜单</b>。", "选择 <b>加到桌面</b>。", "按系统提示确认。"],
    iosSafariButton: "安装到 iPhone", iosOtherButton: "使用 Safari 安装", iosSafariStatus: "2 步", iosOtherStatus: "需要 Safari",
    iosSafariNote: "在 Safari 中通过“添加到主屏幕”安装。", iosOtherNote: "iPhone 安装需要使用 Safari。", iosTitle: "安装到 iPhone 或 iPad",
    iosSafariSteps: ["点击 <b>分享</b> 按钮。", "选择 <b>添加到主屏幕</b>。"],
    iosOtherSteps: ["复制当前页面网址。", "打开 <b>Safari</b> 并粘贴网址。", "点击 <b>分享</b> → <b>添加到主屏幕</b>。"],
    footer: "你可以随时从设备中移除 App。", cont: "继续",
  },
  id: {
    lang: "id", subtitle: "Pasang ke layar utama untuk akses lebih cepat dan pengalaman yang lebih mulus.",
    home: "Layar utama", fast: "Buka cepat", noStore: "Tanpa app store", installHere: "Pasang di perangkat ini",
    ready: "Siap", install: "Instal Aplikasi", open: "Buka Aplikasi", installed: "Terpasang", installing: "Memasang",
    finishingNote: "Menyelesaikan instalasi…", chromeNeeded: "Perlu Chrome",
    inAppButton: "Buka di Chrome untuk memasang", inAppNote: "Browser di dalam aplikasi ini tidak bisa memasang aplikasi. Lanjutkan di Chrome.", inAppTitle: "Chrome tidak terbuka?",
    inAppSteps: ["Buka menu <b>⋮</b> atau <b>⋯</b> di kanan atas.", "Pilih <b>Buka di browser</b>.", "Di Chrome, ketuk <b>Instal Aplikasi</b>."],
    menuStatus: "Opsi instalasi", menuNote: "Jika jendela instalasi tidak muncul, gunakan menu browser untuk memasang aplikasi.", menuTitle: "Instal dari menu browser",
    menuSteps: ["Buka <b>menu ⋮</b> browser.", "Pilih <b>Instal aplikasi</b> atau <b>Tambahkan ke layar utama</b>.", "Konfirmasi pemasangan."],
    samsungStatus: "Tambahkan ke layar utama", samsungNote: "Samsung Internet tidak punya instalasi satu ketuk di sini. Gunakan menu lalu pilih Tambahkan ke layar utama.",
    samsungSteps: ["Ketuk <b>menu ☰</b> di kanan bawah.", "Pilih <b>Tambahkan ke layar utama</b>.", "Konfirmasi pemasangan."],
    iosSafariButton: "Instal di iPhone", iosOtherButton: "Instal lewat Safari", iosSafariStatus: "2 langkah", iosOtherStatus: "Perlu Safari",
    iosSafariNote: "Gunakan Tambahkan ke Layar Utama di Safari.", iosOtherNote: "Instalasi iPhone harus dilakukan lewat Safari.", iosTitle: "Instal di iPhone atau iPad",
    iosSafariSteps: ["Ketuk tombol <b>Bagikan</b>.", "Pilih <b>Tambahkan ke Layar Utama</b>."],
    iosOtherSteps: ["Salin alamat halaman ini.", "Buka <b>Safari</b> lalu tempel alamatnya.", "Ketuk <b>Bagikan</b> → <b>Tambahkan ke Layar Utama</b>."],
    footer: "Aplikasi dapat dihapus dari perangkat kapan saja.", cont: "Lanjutkan",
  },
};

// The page's own script. It runs as written, in the visitor's browser; `CFG` and `COPY` are filled in below.
function pageScript() {
  const el = (id) => document.getElementById(id);
  const ua = navigator.userAgent || "";
  const isAndroid = /android/i.test(ua);
  const isIos = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isSafari = isIos && /safari/i.test(ua) && !/(crios|fxios|edgios|opios|duckduckgo|gsa|fban|fbav|instagram)/i.test(ua);
  const isSamsung = /SamsungBrowser/i.test(ua);
  // Browsers built into Android apps cannot install a PWA; the visitor has to continue in Chrome.
  const isInApp = isAndroid && /; wv[)]|FB_IAB|FBAV|Instagram|BytedanceWebview|musical_ly|TikTok|Telegram-Android|MicroMessenger/i.test(ua);

  // The launcher sits next to this page, wherever the folder is served.
  const appUrl = new URL("app/", location.href).href;

  if (window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true) {
    location.replace(appUrl);
    return;
  }

  const here = new URL(location.href);
  // Only these three fields are read; the full address is never reported.
  const source = ["utm_source", "utm_campaign", "utm_content"]
    .map((name) => (here.searchParams.get(name) || "").trim()).filter(Boolean).join(" / ").slice(0, 200);
  const emit = (event, detail) => {
    const data = Object.assign({ event, app: CFG.name, at: new Date().toISOString() }, source ? { source } : {}, detail);
    try { window.dispatchEvent(new CustomEvent("pwadesk", { detail: data })); } catch {}
    if (CFG.eventsUrl) { try { navigator.sendBeacon(CFG.eventsUrl, JSON.stringify(data)); } catch {} }
  };

  const lang = String(navigator.language || "en").toLowerCase();
  const copy = COPY[CFG.lang] || COPY[lang.startsWith("zh") ? "zh" : lang.startsWith("id") ? "id" : "en"];
  document.documentElement.lang = copy.lang;
  for (const [id, key] of [["sub", "subtitle"], ["homeLabel", "home"], ["fastLabel", "fast"], ["noStoreLabel", "noStore"], ["installHereLabel", "installHere"], ["footerLabel", "footer"]]) {
    el(id).textContent = copy[key];
  }

  let deferred = null, installed = false;
  const show = (button, status, note) => {
    el("cta").textContent = button; el("cta").disabled = false;
    el("statusText").textContent = status; el("note").textContent = note;
  };
  const render = () => {
    if (installed) show(copy.open, copy.installed, "");
    else if (isInApp) show(copy.inAppButton, copy.chromeNeeded, copy.inAppNote);
    else if (isIos && isSafari) show(copy.iosSafariButton, copy.iosSafariStatus, copy.iosSafariNote);
    else if (isIos) show(copy.iosOtherButton, copy.iosOtherStatus, copy.iosOtherNote);
    else if (deferred) show(copy.install, copy.ready, "");
    else if (isSamsung) show(copy.install, copy.samsungStatus, copy.samsungNote);
    else show(copy.install, copy.menuStatus, copy.menuNote);
  };
  const showGuide = (title, steps) => {
    el("guideTitle").textContent = title;
    el("guideSteps").innerHTML = steps.map((step) => "<li>" + step + "</li>").join("");
    el("guide").hidden = false;
    el("guide").scrollIntoView({ behavior: "smooth", block: "nearest" });
  };
  const openInChrome = () => {
    location.href = "intent://" + location.host + location.pathname + location.search
      + "#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=" + encodeURIComponent(location.href) + ";end";
    setTimeout(() => { if (document.visibilityState === "visible") showGuide(copy.inAppTitle, copy.inAppSteps); }, 1500);
  };
  const openApp = () => {
    const app = new URL(appUrl);
    location.href = isAndroid
      ? "intent://" + app.host + app.pathname + "#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;S.browser_fallback_url=" + encodeURIComponent(app.href) + ";end"
      : app.href;
  };

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    if (isIos || isInApp) return;
    deferred = event;
    render();
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
    render();
    emit("installed");
  });

  el("cta").addEventListener("click", async () => {
    if (installed) { emit("open_click"); return openApp(); }
    if (isInApp) { emit("install_click", { type: "open_in_chrome" }); return openInChrome(); }
    if (isIos) {
      emit("install_click", { type: isSafari ? "ios_safari_guide" : "ios_other_guide" });
      return showGuide(copy.iosTitle, isSafari ? copy.iosSafariSteps : copy.iosOtherSteps);
    }
    if (!deferred) {
      emit("install_click", { type: "menu_guide" });
      return showGuide(copy.menuTitle, isSamsung ? copy.samsungSteps : copy.menuSteps);
    }
    emit("install_click", { type: "button" });
    const asked = deferred;
    deferred = null;
    el("cta").disabled = true;
    el("statusText").textContent = copy.installing;
    let outcome = "dismissed";
    try {
      asked.prompt();
      outcome = (await asked.userChoice).outcome === "accepted" ? "accepted" : "dismissed";
    } catch {}
    emit("prompt_result", { result: outcome });
    // The window being accepted is not yet an installed app; `appinstalled` reports that.
    if (outcome === "accepted") el("note").textContent = copy.finishingNote;
    else render();
  });

  render();
  emit("page_view");
  if (navigator.getInstalledRelatedApps) {
    navigator.getInstalledRelatedApps().then((apps) => {
      if (Array.isArray(apps) && apps.some((app) => app && app.platform === "webapp")) { installed = true; render(); }
    }).catch(() => {});
  }
}

const bodyOf = (fn) => fn.toString().replace(/^[^{]*\{/, "").replace(/\}\s*$/, "");

function page(o, body) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(o.name)}</title>
<link rel="manifest" href="${o.base}manifest.webmanifest">
<meta name="theme-color" content="${esc(o.theme)}">
<link rel="icon" type="image/png" sizes="192x192" href="${o.base}icons/icon-192.png">
<link rel="apple-touch-icon" href="${o.base}icons/icon-192.png">
<style>
  :root{--accent:${esc(o.theme)};--on-accent:${textOn(o.theme)};--bg:${esc(o.background)};--ink:#f6f6f7;--muted:#a3a3aa;--line:rgba(255,255,255,.12)}
  *,*::before,*::after{box-sizing:border-box}
  html,body{margin:0;min-height:100%;background:var(--bg)}
  body{min-height:100dvh;color:var(--ink);font-family:system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}
  .shell{width:min(100%,520px);min-height:100dvh;margin:0 auto;display:flex;flex-direction:column;gap:22px;
    padding:calc(28px + env(safe-area-inset-top)) 18px calc(22px + env(safe-area-inset-bottom))}
  .hero{padding-top:6vh;text-align:center}
  .app-icon{width:112px;height:112px;border-radius:26px;object-fit:cover;box-shadow:0 14px 30px rgba(0,0,0,.4)}
  h1{margin:20px 0 0;font-size:clamp(1.9rem,8vw,2.6rem);line-height:1.05;letter-spacing:-.03em}
  .sub{margin:10px auto 0;max-width:30rem;color:var(--muted);font-size:.95rem;line-height:1.55}
  .benefits{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:22px}
  .benefits div{padding:12px 6px;border:1px solid var(--line);border-radius:14px;font-size:.74rem;font-weight:600}
  .card{margin-top:auto;padding:17px;border:1px solid var(--line);border-radius:22px;background:rgba(255,255,255,.05)}
  .ready{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:13px;font-size:.86rem;font-weight:650}
  .status{padding:6px 10px;border-radius:999px;background:rgba(255,255,255,.08);font-size:.7rem;white-space:nowrap}
  button{width:100%;min-height:54px;padding:14px 18px;border:0;border-radius:16px;font:inherit;font-size:1rem;font-weight:750;
    background:var(--accent);color:var(--on-accent);cursor:pointer}
  button[disabled]{opacity:.5;cursor:default}
  .note{margin:10px 3px 0;text-align:center;color:var(--muted);font-size:.76rem;line-height:1.4;min-height:1.1em}
  .guide{margin-top:12px;padding:14px;border:1px solid var(--line);border-radius:16px}
  .guide[hidden]{display:none}
  .guide strong{display:block;margin-bottom:8px;font-size:.84rem}
  .guide ol{margin:0;padding-left:20px;color:var(--muted);font-size:.78rem;line-height:1.65}
  .guide b{color:var(--ink)}
  .footer,.continue{text-align:center;color:#6d6d74;font-size:.68rem}
  .continue{display:block;margin-top:18px;font-size:.8rem;color:var(--muted)}
  @media (min-width:700px){.shell{justify-content:center}.hero{padding-top:0}.card{margin-top:0}}
</style>
</head>
<body>
${body}
</body>
</html>
`;
}

function installPage(o) {
  return page(o, `<main class="shell">
  <section class="hero">
    <img class="app-icon" src="icons/icon-512.png" alt="">
    <h1>${esc(o.name)}</h1>
    <p class="sub" id="sub"></p>
    <div class="benefits"><div id="homeLabel"></div><div id="fastLabel"></div><div id="noStoreLabel"></div></div>
  </section>
  <section class="card">
    <div class="ready"><span id="installHereLabel"></span><span class="status" id="statusText"></span></div>
    <button id="cta" disabled>…</button>
    <p class="note" id="note" aria-live="polite"></p>
    <div class="guide" id="guide" hidden><strong id="guideTitle"></strong><ol id="guideSteps"></ol></div>
  </section>
  <div class="footer" id="footerLabel"></div>
</main>
<script>
(() => {
const CFG = ${forScript({ name: o.name, lang: o.lang, eventsUrl: o.eventsUrl })};
const COPY = ${forScript(COPY)};
${bodyOf(pageScript)}
})();
</script>`);
}

// What the installed app opens: it hands the visitor on to the site at once.
function launcherPage(o) {
  const cont = (COPY[o.lang] || COPY.en).cont;
  return page({ ...o, base: "../" }, `<main class="shell">
  <section class="hero">
    <img class="app-icon" src="../icons/icon-512.png" alt="">
    <h1>${esc(o.name)}</h1>
    <a class="continue" href="${esc(o.target)}">${esc(cont)}</a>
  </section>
</main>
<script>
(() => {
const CFG = ${forScript({ name: o.name, target: o.target, eventsUrl: o.eventsUrl })};
if (CFG.eventsUrl) { try { navigator.sendBeacon(CFG.eventsUrl, JSON.stringify({ event: "app_open", app: CFG.name, at: new Date().toISOString() })); } catch {} }
location.replace(CFG.target);
})();
</script>`);
}

/**
 * The files of an install folder, as [{ path, content }]. Icons are not included:
 * put icons/icon-192.png and icons/icon-512.png next to them (the command line does).
 *
 * name        app name shown on the page and under the icon
 * url         public https address the folder will be served at
 * target      https address the installed app opens
 * shortName, theme, background, lang ("auto" | "en" | "zh" | "id"), eventsUrl — optional
 */
export function buildSite({ name, shortName, url, target, theme = "#2563eb", background = "#0b0b0d", lang = "auto", eventsUrl }) {
  if (!name?.trim()) throw new Error("name is required");
  const base = httpsUrl(String(url).replace(/\/?$/, "/"), "url");
  const site = httpsUrl(target, "target");
  if (eventsUrl) httpsUrl(eventsUrl, "eventsUrl");
  for (const [field, value] of [["theme", theme], ["background", background]]) {
    if (!/^#[0-9a-f]{6}$/i.test(value)) throw new Error(`${field} must be a colour like #2563eb`);
  }
  if (!["auto", "en", "zh", "id"].includes(lang)) throw new Error("lang must be auto, en, zh or id");
  const o = { name: name.trim(), lang, theme, background, target: site.href, eventsUrl: eventsUrl || "", base: "" };
  const appPath = new URL("app/", base).pathname;
  const manifest = {
    id: appPath,
    name: o.name,
    short_name: shortName?.trim() || o.name,
    start_url: appPath,
    // On the site's own domain the app covers the whole site, so the site opens without an address bar.
    scope: site.origin === base.origin ? "/" : base.pathname,
    display: "standalone",
    background_color: background,
    theme_color: theme,
    prefer_related_applications: false,
    // Lets the page see that the app is already installed.
    related_applications: [{ platform: "webapp", url: new URL("manifest.webmanifest", base).href }],
    icons: [
      { src: "icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
  return [
    { path: "index.html", content: installPage(o) },
    { path: "app/index.html", content: launcherPage(o) },
    { path: "manifest.webmanifest", content: JSON.stringify(manifest, null, 2) + "\n" },
  ];
}
