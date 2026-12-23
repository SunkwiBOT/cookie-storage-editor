<p align="center">
  <img src="src/assets/icon.svg" width="112" height="112" alt="Cookie & Storage Editor logo">
</p>

<h1 align="center">Cookie & Storage Editor</h1>

<p align="center">
  <strong>View, edit, import and export the cookies, local storage and session storage of any site.</strong><br>
  A browser extension for Chrome, Brave, Edge and Firefox.
</p>

<p align="center">
  <a href="#install"><img src="https://img.shields.io/badge/Chrome%20%7C%20Brave%20%7C%20Edge-133%2B-F5A524" alt="Chrome, Brave and Edge 133 or later"></a>
  <a href="#install"><img src="https://img.shields.io/badge/Firefox-140%2B-F5A524" alt="Firefox 140 or later"></a>
  <img src="https://img.shields.io/badge/languages-30-F5A524" alt="30 languages">
  <a href="PRIVACY.md"><img src="https://img.shields.io/badge/tracking-none-F5A524" alt="No tracking"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-F5A524" alt="MIT license"></a>
  <img src="https://komarev.com/ghpvc/?username=SunkwiBOT-cookie-storage-editor&label=views&color=F5A524&style=flat" alt="Views">
</p>

<p align="center">
  <a href="#install"><strong>Install</strong></a> •
  <a href="PRIVACY.md">Privacy policy</a> •
  <a href="https://github.com/SunkwiBOT/cookie-storage-editor/issues/new">Report a bug</a>
</p>

<p align="center">
  <img src="docs/media/presentation.avif" alt="A cookie edited, a token decoded, then a switch to another account of the same site">
</p>

> [!NOTE]
> Everything stays in your browser: no account, no server, no tracking. The extension's own pages are not allowed to connect to any address.
>
> The content of the profiles and the values of the locked cookies are kept on your device, encrypted (AES-256-GCM) with a key that stays on it too: this does not stop someone who can open your session on the computer, or who has the files of your browser profile or a full copy of them. See the [privacy policy](PRIVACY.md).

## Features

<table>
<tr><th>Feature</th><th>In action</th></tr>
<tr>
<td><strong>Cookies</strong><br>Every attribute, partitioned cookies included. Add, edit, rename, delete, search.</td>
<td width="400"><img src="docs/media/edit-cookie.avif" width="400" alt="The value of a cookie changed, then saved"></td>
</tr>
<tr>
<td colspan="2"><strong>Local storage and session storage</strong><br>The list follows the page as it changes.</td>
</tr>
<tr>
<td><strong>Readable values</strong><br>JSON is laid out and stays editable, JWTs are decoded with their expiry date.</td>
<td width="400"><img src="docs/media/readable-values.avif" width="400" alt="A JWT decoded with its expiry date, then JSON laid out"></td>
</tr>
<tr>
<td><strong>Locked cookies</strong><br>A locked cookie takes its value back when the site, or the browser's own clearing, changes or deletes it, at the browser's next start if it was cleared as the browser closed. Restoring a profile leaves it as it is, and says so.</td>
<td width="400"><img src="docs/media/lock-cookie.avif" width="400" alt="The theme cookie locked: the site turns dark, then light again"></td>
</tr>
<tr>
<td><strong>Profiles</strong><br>Keep the cookies, the local storage and the session storage of a site and restore them later, to switch between accounts. Save them as files, which are not encrypted, and find those of every site in the settings.</td>
<td width="400"><img src="docs/media/profiles.avif" width="400" alt="A profile restored: the site shows the other account"></td>
</tr>
<tr>
<td><strong>Import and export</strong><br><code>Cookie</code> header, JSON (Cookie-Editor reads it when it holds cookies only), Netscape <code>cookies.txt</code>, Playwright <code>storageState</code>. Import only: "Copy as cURL", "Copy as fetch (Node.js)", <code>Set-Cookie</code> headers and HAR. A refused cookie comes with its reason, and a file from staging can go to localhost.</td>
<td width="400"><img src="docs/media/import-curl.avif" width="400" alt="A cURL command pasted, its four cookies imported"></td>
</tr>
<tr>
<td><strong>IndexedDB and Cache Storage</strong><br>Browse the entries, delete one, empty a store, delete a database or a cache.</td>
<td width="400"><img src="docs/media/indexeddb.avif" width="400" alt="An entry of an IndexedDB store opened"></td>
</tr>
<tr>
<td><strong>Hidden values</strong><br>One button before you share your screen.</td>
<td width="400"><img src="docs/media/hide-values.avif" width="400" alt="Every value hidden, then shown again"></td>
</tr>
<tr>
<td colspan="2"><strong>Search</strong><br>Export or delete the results only.</td>
</tr>
<tr>
<td colspan="2"><strong>Start over</strong><br>Delete the cookies of a site, its local and session storage, its IndexedDB databases and its Cache Storage at once. The locked cookies stay, and so do its service workers and its private files.</td>
</tr>
<tr>
<td colspan="2"><strong>Other tabs and service workers</strong><br>They can put a former session back after a restore or a full deletion. On a site you allow, the extension says beforehand that there are some, and afterwards which part got a former value back.</td>
</tr>
<tr>
<td colspan="2"><strong>All sites at once</strong><br>Every site that left cookies, with its cookies.</td>
</tr>
<tr>
<td colspan="2"><strong>Your way</strong><br>Popup and side panel. A list, or two panes. Light and dark. 30 languages.</td>
</tr>
</table>

## Permissions

| Permission | Why |
|---|---|
| `activeTab`, `scripting` | Read and change the storage of the page you open the extension on |
| `cookies` | Read and change cookies, only on the sites you allow |
| `storage`, `unlimitedStorage` | Keep your settings, profiles and locked cookies on this device |
| `alarms` | Forget, after five minutes, an import that waits for your permission |
| `sidePanel` | Show the extension in the side panel (Chromium) |
| Access to sites | Asked when needed, for one site or for all; can be removed in the settings |

## Install

Chrome, Brave and Edge 133 or later, Firefox 140 or later. [Build the extension](#build), then load it:

- **Chrome, Brave, Edge**: open `chrome://extensions`, turn on the developer mode, choose "Load unpacked", then the folder `.output/chrome-mv3`.
- **Firefox**: open `about:debugging#/runtime/this-firefox`, choose "Load Temporary Add-on", then `manifest.json` in `.output/firefox-mv3`. Firefox removes it when it closes.

<details>
<summary><a name="build"></a><strong>Build</strong></summary>

Requires Node 24 and [Bun](https://bun.sh) 1.4.5. The published packages are built with them on Linux: with other versions, the files can differ.

```sh
bun install --frozen-lockfile
bun run build          # Chrome, Brave, Edge: .output/chrome-mv3
bun run build:firefox  # Firefox: .output/firefox-mv3
bun run zip            # the packages of both, and the source archive
```

</details>

## License

[MIT](LICENSE). Each package also holds the licenses of the components it contains, in `THIRD-PARTY-LICENSES.txt`.
