# Nova OS

A static browser-based desktop prototype made with HTML, CSS and JavaScript.

## Run locally
1. Keep `index.html`, `style.css`, `script.js`, and `version.json` in the same folder.
2. Open `index.html` in Chrome or another modern browser.

## Publish on GitHub Pages
1. Create a GitHub repository.
2. Upload all three files to the repository root.
3. Open Settings → Pages.
4. Choose deployment from the `main` branch and `/ (root)`.
5. Save and wait for GitHub Pages to publish.

## Notes
- Nova OS runs inside the browser; it does not replace ChromeOS or Windows.
- Preferences and supported app data are saved in browser local storage.
- Use Settings → Storage & backup to export a JSON backup.
- Device files are only selected through the browser's file picker.
- Some websites block embedding in Nova Browser; use its New tab option.
- Mail uses your configured email application through a `mailto:` link.
- Weather links to a weather website rather than using an API.
- The update checker reads `version.json` every 45 seconds. When publishing a new build, update the version in both `script.js` (BUILD_VERSION) and `version.json`. Test updates on a copy before using them on a school-managed device.
