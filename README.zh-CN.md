# install-page

给你的网站生成一个 PWA 安装页。一条命令得到一个静态文件夹，传到服务器上，把流量引到这个页面即可。

[English](README.md)

## 能做什么

- **安卓 Chrome**：一个按钮弹出系统安装窗口。
- **Facebook、Instagram、TikTok、Telegram 等 App 里自带的浏览器**：它们装不了 PWA，按钮会带着当前页面跳到 Chrome。没跳成功就显示手动步骤。
- **iPhone 和 iPad**：显示“添加到主屏幕”的步骤；不在 Safari 里就提示换到 Safari。
- **已经装过**：按钮变成“打开 App”。
- **装机率**：页面会报告访问、点击、用户的选择和安装，并带上 `utm_source`、`utm_campaign`、`utm_content` 里的广告来源。
- 中文、英文、印尼语，跟随浏览器语言。

页面用的是你自己的名字和图标。它不模仿应用商店，没有评分、评论和下载量。

不需要后台，没有依赖，自身不做任何追踪。

## 用法

需要 Node.js 18.3 或更高版本，以及两张正方形 PNG 图标：192×192 和 512×512。

```bash
npx github:pwadesk/install-page \
  --name "Demo Shop" \
  --url https://example.com/install/ \
  --target https://example.com/ \
  --icon-192 icon-192.png --icon-512 icon-512.png \
  --out install
```

把 `install` 文件夹传上去，让它能通过 `--url` 这个 HTTPS 地址访问。

| 参数 | 含义 |
|---|---|
| `--name` | 应用名，显示在页面上和图标下面 |
| `--url` | 这个文件夹的公开 HTTPS 地址 |
| `--target` | 装好的应用打开的 HTTPS 地址 |
| `--icon-192`、`--icon-512` | 正好这两个尺寸的 PNG 图标 |
| `--out` | 输出文件夹，默认 `install` |
| `--short-name` | 全名太长时，图标下面显示的短名 |
| `--theme`、`--background` | 颜色，写成 `#2563eb` 这样 |
| `--lang` | `auto`（默认）、`en`、`zh` 或 `id` |
| `--events-url` | 接收事件的 HTTPS 地址 |

## 全屏还是带地址栏

文件夹和你的网站放在同一个域名下（`--url https://example.com/install/`、`--target https://example.com/`），装好的应用打开网站时是全屏的。

放在别的域名下也能用，但进入你的网站后，顶部会出现浏览器地址栏。

## 事件

每个事件都会以 `pwadesk` 这个 DOM 事件发给页面。设了 `--events-url` 的话，还会 POST 到那个地址，内容是 JSON 文本（`navigator.sendBeacon`）。

```json
{ "event": "install_click", "type": "button", "app": "Demo Shop", "source": "facebook / dec / video-a", "at": "2026-12-25T10:00:00.000Z" }
```

| 事件 | 什么时候 |
|---|---|
| `page_view` | 页面打开 |
| `install_click` | 点了按钮。`type`：`button`、`menu_guide`、`open_in_chrome`、`ios_safari_guide`、`ios_other_guide` |
| `prompt_result` | 用户回应了安装窗口。`result`：`accepted` 或 `dismissed` |
| `installed` | 浏览器报告已安装 |
| `open_click` | 已安装时点了按钮 |
| `app_open` | 打开了装好的应用（只发到 `--events-url`） |

装机率 = `installed` ÷ `page_view`。iPhone 不会报告 `installed`，因为 Safari 不给页面任何信号。

## 限制

- 没有推送通知。推送需要服务器，这个项目只有静态文件。
- iPhone 上只能由用户手动添加，苹果不提供安装按钮。
- Chrome 和三星浏览器以外的安卓浏览器，可能根本不提供安装。

## 许可证

MIT
