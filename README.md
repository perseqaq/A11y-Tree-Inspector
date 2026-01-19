# A11y Tree Inspector

A Chrome Extension (Manifest V3) for inspecting and capturing the accessibility tree of web pages.

## Features

- **Accessibility Tree Capture**: Get the full accessibility tree structure of any web page
- **Visual Tree Display**: View the tree in a hierarchical, easy-to-read format
- **Statistics**: See node counts, unique roles, and other metrics
- **Export Options**: Copy to clipboard or download as JSON
- **MV3 Compliant**: Built with Chrome Extension Manifest V3

## How It Works

This extension uses the Chrome DevTools Protocol via the `chrome.debugger` API to retrieve the accessibility tree using the `Accessibility.getFullAXTree` command. This provides a comprehensive view of how assistive technologies perceive your web page.

## Installation

### Development Setup

1. **Install dependencies**:
   ```bash
   bun install
   ```

2. **Build the extension**:
   ```bash
   bun run build
   ```

3. **Load in Chrome**:
   - Open Chrome and navigate to `chrome://extensions/`
   - Enable "Developer mode" (toggle in top right)
   - Click "Load unpacked"
   - Select this project directory

### Rebuilding After Changes

```bash
bun run build
```

Then go to `chrome://extensions/` and click the refresh icon on your extension card.

## Project Structure

```
take-snap/
├── manifest.json           # Extension manifest (MV3)
├── assets/                 # Icons and images
│   ├── icon16.png
│   ├── icon48.png
│   ├── icon128.png
│   └── icon.svg
├── src/
│   ├── background/         # Service worker
│   │   └── service-worker.ts
│   ├── content/            # Content scripts
│   │   └── content.ts
│   └── popup/              # Popup UI
│       ├── popup.html
│       ├── popup.css
│       └── popup.ts
├── scripts/                # Utility scripts
│   └── generate-icons.ts
└── package.json
```

## Usage

1. Navigate to any web page
2. Click the A11y Tree Inspector extension icon
3. The extension will automatically capture the accessibility tree
4. View the tree structure, statistics, and use export options

## API Reference

### chrome.debugger Protocol

The extension uses the Chrome DevTools Protocol `Accessibility` domain:

- **`Accessibility.getFullAXTree`**: Returns the full accessibility tree for the page

### Chrome Extension APIs Used

- `chrome.debugger`: For DevTools Protocol access
- `chrome.tabs`: For tab management
- `chrome.runtime`: For message passing
- `chrome.downloads`: For JSON export

## Permissions

The extension requires the following permissions:

- `debugger`: To access Chrome DevTools Protocol
- `activeTab`: To access the current tab
- `scripting`: To inject content scripts
- `<all_urls>`: To work on all websites

## Sources

- [chrome.automation API](https://sunnyzhou-1024.github.io/chrome-extension-docs/extensions/automation.html)
- [Chrome DevTools Protocol from Extensions](https://medium.com/@dzianisv/vibe-engineering-chrome-devtools-protocol-from-extensions-you-dont-need-to-fork-chromium-72a9ffb68b6d)
- [Accessibility Tree Guide](https://chrome.jscn.org/docs/extensions/mv3/a11y)
- [Using Chrome extension to access the accessibility tree](https://groups.google.com/a/chromium.org/g/chromium-extensions/c/m-suwMN71sQ)

## License

MIT
