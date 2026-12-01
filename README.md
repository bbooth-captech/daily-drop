# Daily Drop

Browser extension that extracts article metadata (title, site name, author,
URL, published/modified dates, summary) from the current page and either
copies it to the clipboard or sends it to a WordPress site to create a
"Daily Drop" draft post via the REST API.

Ships as two separate extensions, one per browser:

- `Chrome/` — Manifest V3, loaded unpacked or published to the Chrome Web Store.
- `Firefox/` — Manifest V3 with `browser_specific_settings.gecko`, signed by
  AMO and self-hosted via `Firefox/updates.json`.

## How it works

- `content.js` reads page metadata and handles creating the WordPress draft
  (via the stored site URL/credentials) when asked by the side panel.
- `sidepanel.js` / `sidepanel.html` is the extension UI: shows the extracted
  metadata, lets you copy it to the clipboard, or send it to WordPress as a
  draft with ACF fields (`daily_drop__article_url`, `daily_drop__site_name`,
  `daily_drop__external_author`, `daily_drop__article_publish_date`,
  `daily_drop__article_modified_date`).
- `background.js` is the MV3 service worker / background script.
- WordPress site URL, username, and application password are stored via
  `chrome.storage.local` (URL/username) and `chrome.storage.session`
  (password), configured from the gear icon in the side panel.

## Firefox releases

Firefox installs update themselves from `Firefox/updates.json`, which points
at signed `.xpi` assets attached to GitHub releases in this repo. Use
`release.ps1` to cut a new Firefox release:

```powershell
./release.ps1 -Version 3.1 -Notes "Fix clipboard copy on Reader View pages"
```

This bumps `Firefox/manifest.json`, builds the AMO upload zip, pauses for you
to upload/sign it on addons.mozilla.org, then creates the GitHub release and
updates `Firefox/updates.json` with the new version.

## Chrome

The Chrome extension (`Chrome/`) has no auto-update mechanism in this repo;
install it unpacked via `chrome://extensions` → "Load unpacked", or publish it
to the Chrome Web Store separately.
