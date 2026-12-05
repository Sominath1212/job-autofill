# Personal Job Application Autofill – Chrome Extension

## Phase 1: Foundation & Profile Management
This phase establishes the core architecture, local storage services, and a complete dashboard for managing your job application profile.

### Installation
1. Open Chrome and navigate to `chrome://extensions/`
2. Enable **Developer mode** (top right corner).
3. Click **Load unpacked** and select the `job-autofill-extension` folder.
4. Create three placeholder PNG images (16x16, 48x48, 128x128) in the `assets/icons/` directory, or the extension will fail to load.

### Usage
1. Click the extension icon in the Chrome toolbar.
2. Click **Open Dashboard** to configure your personal, professional, education, and skills data.
3. Your data is saved automatically to `chrome.storage.local` and never leaves your device.
4. Use the **Settings** tab to Export/Import your profile as a JSON backup.

### Architecture
- **Manifest V3**: Compliant with latest Chrome extension standards.
- **Zero Dependencies**: Pure Vanilla JS, HTML5, CSS3.
- **Modular**: Separation of concerns between UI (`options/`, `popup/`), business logic (`services/`), and styling (`styles/`).
- **Privacy First**: No external APIs, no telemetry, no backend.