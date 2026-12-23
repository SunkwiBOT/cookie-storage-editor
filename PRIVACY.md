# Privacy policy

Last update: December 22, 2026.

Cookie & Storage Editor shows and changes what sites save in your browser. It has no account, no server and no tracking. Its developer receives nothing.

## What the extension reads

- The cookies of the sites you allow.
- The local storage, session storage, IndexedDB and Cache Storage of the page you open it on.
- The address of the tab, to know which site it shows. Before a profile is restored or everything is deleted, the number of other tabs open on that site, and whether it has a service worker.
- The files and texts you import.

This includes sign-in cookies and whatever else a site keeps there. The extension reads it to show it to you and to do what you ask.

## What it keeps, and for how long

| What | Where | Until |
|---|---|---|
| Your settings, the last export format and whether the values are hidden | On this device | You remove the extension |
| The profiles you save: the cookies, local storage and session storage of a site | On this device, **encrypted**. Not encrypted: the name of the profile, the address of its site, how many cookies and keys it holds, when it was saved and last used | You delete the profile, or remove the extension |
| The cookies you lock, with their value | On this device, the value **encrypted**. Not encrypted: the name of the cookie, its site and its other attributes | You unlock the cookie, delete it with the extension, or remove the extension. An expired one is removed at the latest when the browser starts next |
| The key that encrypts them, made on this device | On this device, in the extension's own database | You remove the extension |
| For each locked cookie, the times it was put back in the last seconds | In the browser's memory, never on the disk | The browser is closed |
| During the restoration of a profile: the address of the site and which profile, to finish if the browser closes | On this device; in memory for a private window | The restoration ends, whether it succeeds or not |
| An import that waits for your permission | In the browser's memory, never on the disk | It goes on, you leave it, or five minutes |

Deleting a locked cookie elsewhere, for example by clearing the browser's data, does not unlock it: the extension puts it back, at the browser's next start if it was cleared as the browser closed. Unlock it first.

The encryption is AES-256-GCM, and nothing is asked from you: the key is on the same device as what it encrypts. The extension and the browser never show it, but someone who can open your session on this computer can still use the profiles and the locked cookies, and so can someone who has all the files of your browser profile, or a full backup of them. If the key is lost or a content damaged, the extension says that it can no longer read it. After a deletion, the browser may take some time to erase the content from the disk. In Firefox, and in Chrome, Brave and Edge before version 140, an attacker who took over the browser's process that shows a page could read what is not encrypted, and delete or damage what is kept, but could neither read the encrypted content nor have it written on another site; an ordinary page can do none of this.

In a private window, no profile can be saved and no cookie can be locked: none of its content is written to this device. A site you allow there stays in the list of allowed sites, here and in the browser, until you remove it.

## What it sends

Nothing. The pages of the extension are not allowed to connect to any address. What you change is saved in your browser, and a site receives its own cookies as usual. A list or a profile leaves the extension only when you copy it or save it as a file: these files are not encrypted.

Nothing is sold, shared or used for advertising.

## Access to your sites

The extension asks for the access to a site, or to all of them, when it needs it. You can take it back in its settings.

Until you allow a site, the extension has access to none, except to the storage of the page you open it on.

## Limited Use

The use of information received from Google APIs will adhere to the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/policies), including the Limited Use requirements.

## Contact

Write to [contact@sunkwi.com](mailto:contact@sunkwi.com), or open a public issue on [the project's page](https://github.com/SunkwiBOT/cookie-storage-editor/issues). Report a security problem by e-mail.
