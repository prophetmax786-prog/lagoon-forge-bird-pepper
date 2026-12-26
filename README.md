# Container Browser

A mobile browser where every tab is a container. Cookies, site storage, and the proxy belong to that tab only, so two tabs can stay signed into the same site as different people.

## Use it

- The **+** button opens a new container. Long-press a tab, or use the **⋮** menu, for that container only.
- **Accounts Lab** (on the start page) is the isolation check. Continue as Ava in one tab and Ravi in another. Switching tabs keeps both inboxes signed in. The address strip shows which Northwind account the active container holds.
- **VPN / proxy** in the tab menu is per container. Relay uses this app's egress. You can add an HTTP, HTTPS, or SOCKS5 proxy, or load a short list of public relays. Public relays can see traffic. Do not sign in through them.
- **Desktop mode** sends a desktop user agent and lays the page out at 1280px.
- **Containers** lists open and closed sessions, the sites each one visited, and can reopen, clear, or delete a container.
- **Private** containers drop their cookies and storage when closed.
- **Settings** holds tracking protection, third-party cookie blocking, Do Not Track, a global proxy fallback, and Clear all data.

## How isolation works

**Web app (this preview and the deployed site).** Each container has its own cookie jar and `localStorage`, saved in IndexedDB on the device. Pages are fetched by the app server with only that jar attached, then shown in a sandboxed frame that cannot read another container. Tracker hosts are blocked when protection is on, and third-party cookies are dropped by default.

That is real session separation for logins that use cookies. It is not a raw operating-system WebView: heavy client-side apps (Gmail, Instagram) may load partially, because scripts are kept inside the frame and subresources are proxied.

**Android.** `native/container-webview` creates one System WebView per container and calls `WebViewCompat.setProfile` before the page loads. Android profiles do not share cookies, DOM storage, IndexedDB, or HTTP auth. `WebView.setDataDirectorySuffix` is process-wide, so it cannot isolate tabs and is intentionally not used. If a proxy is set, requests are sent with OkHttp through that proxy and cookies are read from the profile's own `CookieManager`. The device needs a WebView build that supports `MULTI_PROFILE` (current Play System WebView).

**iOS 17+.** The same plugin builds a `WKWebView` with `WKWebsiteDataStore(forIdentifier:)`. Private containers use a non-persistent store. Each container's `nativeId` is the data-store UUID.

## Build an Android APK

You need Android Studio (current stable) and a current Android System WebView.

The browsing engine in the web UI calls this app's server. For a packaged app, point Capacitor at the deployed site, then add the native profile plugin when you want OS-level WebViews.

```bash
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
```

`capacitor.config.json` already has the app id `app.containerbrowser.app`. To load your deployment inside the APK shell, set `server.url` to that origin (for example `https://your-app.grok.me`) and run `npx cap sync`.

Register the profile plugin:

```bash
npm install ./native/container-webview
```

In `android/app/capacitor.build.gradle` (Capacitor 6/7 also reads this from the plugin's `package.json` after sync) confirm `capacitor.settings.gradle` includes `:container-webview`. Then:

```bash
npx cap sync android
npx cap open android
```

In Android Studio: **Build > Generate Signed Bundle / APK > APK**. Create a keystore when asked, pick the `release` build type, and sign with the v2 signature. The first launch needs `INTERNET`, which the Capacitor Android template already adds.

If `open` rejects with an outdated-WebView error, isolation is unavailable on that device. Update "Android System WebView" from the Play Store. Do not fall back to a shared WebView: that would leak logins between tabs.

### iOS

```bash
npm install @capacitor/ios
npx cap add ios
npx cap sync ios
npx cap open ios
```

The plugin source lives at `native/container-webview/ios`. Deployment target must be iOS 17 or newer. Xcode signs the archive with your team certificate (**Product > Archive**).

## Icons and splash

Placeholders:

- `capacitor-assets/icon.jpg`
- `capacitor-assets/splash.jpg`
- `public/favicon.svg`

Replace the JPEGs with a 1024×1024 PNG icon and a 2732×2732 splash before store submission. Android Studio's Image Asset tool and `npx @capacitor/assets generate` can produce the density set from those files.

## Optional Cloudflare relay

`cloudflare/` is a separate egress worker (`GET /health`, `GET /fetch?u=`). It is not required. The app already proxies through its own server.

```bash
cd cloudflare
npx wrangler deploy
```

Set `RELAY_TOKEN` in `wrangler.toml` if the worker should not be public.

## Project map

| Path | Role |
| --- | --- |
| `src/components/browser/BrowserApp.tsx` | Tab strip, address bar, containers, settings |
| `src/lib/browser/store.ts` | Container metadata (local persistence) |
| `src/lib/browser/idb.ts` | Per-container cookie jar and storage |
| `src/lib/browser/engine.server.ts` | Fetch, proxy, rewrite, Accounts Lab |
| `src/routes/api/*` | View, asset, xhr, session, ip, proxy list |
| `native/container-webview` | Android profiles and iOS data stores |

## Privacy notes

- Jars never leave the device except as the `Cookie` header on a request the container itself made.
- Local and link-local addresses are blocked so the proxy cannot be aimed at the machine running the server.
- Clear data on one container does not touch the others. Clear all data wipes every jar, history entry, and saved proxy.
