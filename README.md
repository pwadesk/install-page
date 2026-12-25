# install-page

Generate an install page for your website as a PWA. One command gives you a static folder; upload it and send your traffic there.

[中文说明](README.zh-CN.md)

<p>
  <img src="docs/android.png" width="260" alt="Install page in Chrome on Android">
  <img src="docs/in-app.png" width="260" alt="Install page inside an in-app browser">
</p>

## What it does

- **Android Chrome**: one button opens the system install window.
- **Facebook, Instagram, TikTok, Telegram and other in-app browsers**: they cannot install a PWA, so the button jumps to Chrome on the same page. If Chrome does not open, the page shows the manual steps.
- **iPhone and iPad**: shows the Add to Home Screen steps, and tells visitors in other browsers to switch to Safari.
- **Already installed**: the button opens the app instead.
- **Install rate**: the page reports page views, clicks, the visitor's choice and installs, with the ad source from `utm_source`, `utm_campaign` and `utm_content`.
- English, Chinese and Indonesian, chosen from the browser language.

It is your own page with your own name and icon. It does not imitate an app store, and it has no ratings, reviews or download counts.

No backend, no dependencies, no tracking of its own.

## Use

You need Node.js 18.3 or later, and two square PNG icons: 192×192 and 512×512.

```bash
npx github:pwadesk/install-page \
  --name "Demo Shop" \
  --url https://example.com/install/ \
  --target https://example.com/ \
  --icon-192 icon-192.png --icon-512 icon-512.png \
  --out install
```

Upload the `install` folder so that it is served at the `--url` address, over HTTPS.

| Option | Meaning |
|---|---|
| `--name` | App name, shown on the page and under the icon |
| `--url` | Public HTTPS address of the folder |
| `--target` | HTTPS address the installed app opens |
| `--icon-192`, `--icon-512` | PNG icons of exactly these sizes |
| `--out` | Output folder, `install` by default |
| `--short-name` | Name under the icon, if the full name is too long |
| `--theme`, `--background` | Colours like `#2563eb` |
| `--lang` | `auto` (default), `en`, `zh` or `id` |
| `--events-url` | HTTPS address that receives the events |

## Full screen or address bar

Put the folder on the same domain as your site (`--url https://example.com/install/`, `--target https://example.com/`) and the installed app opens your site full screen.

If the folder is on another domain, the app still works, but the browser shows an address bar at the top once it reaches your site.

## Events

Every event is sent to the page as a `pwadesk` DOM event. With `--events-url` it is also sent to that address as a POST whose body is JSON text (`navigator.sendBeacon`).

```json
{ "event": "install_click", "type": "button", "app": "Demo Shop", "source": "facebook / dec / video-a", "at": "2026-12-25T10:00:00.000Z" }
```

| Event | When |
|---|---|
| `page_view` | The page opened |
| `install_click` | The button was tapped. `type`: `button`, `menu_guide`, `open_in_chrome`, `ios_safari_guide`, `ios_other_guide` |
| `prompt_result` | The visitor answered the install window. `result`: `accepted` or `dismissed` |
| `installed` | The browser reported the install |
| `open_click` | The button was tapped when the app was already installed |
| `app_open` | The installed app was opened (sent to `--events-url` only) |

Install rate is `installed` divided by `page_view`. iPhones never report `installed`, because Safari gives the page no signal.

## Limits

- No push notifications. They need a server; this project is static files only.
- On iPhone the visitor has to add the app by hand. Apple offers no install button.
- Android browsers other than Chrome and Samsung Internet may not offer installation at all.

## Use as a library

```js
import { buildSite } from "@pwadesk/install-page";

const files = buildSite({ name: "Demo Shop", url: "https://example.com/install/", target: "https://example.com/" });
// [{ path: "index.html", content }, { path: "app/index.html", content }, { path: "manifest.webmanifest", content }]
```

Add `icons/icon-192.png` and `icons/icon-512.png` next to them.

## Development

```bash
npm test
```

## License

MIT
