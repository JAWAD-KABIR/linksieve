# LinkSieve — YouTube & TikTok Link Fetcher Extension

[![CI](https://github.com/JAWAD-KABIR/linksieve/actions/workflows/ci.yml/badge.svg)](https://github.com/JAWAD-KABIR/linksieve/actions/workflows/ci.yml)
[![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-0f172a?logo=googlechrome&logoColor=white)](#path-a-clone--load-the-extension-no-coding-required)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-3178c6?logo=typescript&logoColor=white)](#path-b-run-the-web-workbench--custom-builder)
[![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)](#path-b-run-the-web-workbench--custom-builder)
[![License: MIT](https://img.shields.io/badge/License-MIT-15803d.svg)](./LICENSE)

**LinkSieve** is a lightweight **Chrome extension (Manifest V3)** and **web workbench** for fetching clean, ordered lists of **YouTube (Long Videos & Shorts)** and **TikTok** profile video links.

Choose **Latest**, **Popular** (most popular → least popular), or **Oldest**, pick an exact **count limit** (for example, top `10` popular videos from `#1` down to `#10`), and copy the verified links in one click — with **strict profile/channel scoping** that keeps pinned videos while excluding ads, private/locked posts, reposts, photo carousels, and off-profile suggestions.

![LinkSieve Extension Popup Preview](./docs/screenshots/extension-popup.png)

---

## Features

| Feature | Details |
| :--- | :--- |
| **Multi-Platform Support** | Works on **YouTube channels** (`/videos` Long Videos & `/shorts` Shorts) and **TikTok profiles** (`/@username`) |
| **Exact Sort Order** | Switches to **Latest**, **Popular** (highest views → lowest), or **Oldest** before collecting |
| **Top-N Count Slicing** | Enter any limit (`1–500`) or presets (`5`, `10`, `25`, `50`) — or toggle **All** loaded links |
| **Strict Profile Scoping** | Verifies the active profile's exact `@handle` and primary video grid container on both TikTok and YouTube |
| **Pinned Videos Kept** | Always retains public pinned videos in their grid order |
| **Clean Exclusions** | Automatically skips ads/sponsored/promoted cards, private/friends/subscriber-only posts, photo carousels (`/photo/`), reposts/other creators' links, YouTube members-only videos, and sidebar suggestions |
| **Multiple Copy Formats** | Export as **Plain URLs**, **Numbered list**, **Markdown links**, or **CSV** (plus **JSON** in the web workbench) |
| **Zero-Setup Clone** | Ready-to-load `extension/` folder lives directly at the repository root — no build step required |
| **Custom Extension Builder** | Web workbench lets you test channels, tweak defaults (name, sort, count, scroll delay), and download a custom `.zip` |
| **Single Source of Truth** | Automated sync script and CI check keep `extension/` identical to the generator and `.zip` download |

---

## Strict Profile & Channel Filtering

Early DOM scrapers often accidentally grab unrelated links from sidebars, promoted slots, reposts, or locked posts. LinkSieve strictly filters every candidate card **before** slicing your top-N count, so asking for `10` links returns `10` verified public profile videos.

![Strict Profile Filtering Before and After Diagram](./docs/screenshots/strict-filtering.jpg)

| Platform | Always Kept | Always Excluded |
| :--- | :--- | :--- |
| **TikTok (`/@username`)** | Public `/video/` links owned by the exact active `@handle`, **including pinned videos** | Ads / sponsored / promoted cards, private / friends-only / subscriber-only / locked posts, photo carousels (`/photo/`), reposts & other creators' links, sidebar / modal / recommendation links |
| **YouTube (Channel pages)** | Public `/watch?v=` (Long Videos) or `/shorts/` links inside the active channel's primary grid | Ad slots / promoted videos, members-only videos, miniplayer / watch-next / sidebar / dialog recommendations |

---

## Quick Start

![Chrome Extension 4-Step Installation Banner](./docs/screenshots/install-steps.jpg)

### Path A: Clone & Load the Extension (No Coding Required)

1. **Clone or download** this repository:
   ```bash
   git clone https://github.com/JAWAD-KABIR/linksieve.git
   ```
   *(Or click **Code → Download ZIP** on GitHub and unzip it.)*
2. Open Chrome, Brave, or Edge and go to:
   ```text
   chrome://extensions
   ```
3. Turn **ON** **Developer mode** (top-right corner).
4. Click **Load unpacked** and select the **`extension/`** folder inside the cloned repository.
5. Pin **LinkSieve** to your browser toolbar.

### Using the Extension

1. Visit any **YouTube channel** page (`/@handle/videos` or `/@handle/shorts`) or **TikTok profile** (`https://www.tiktok.com/@username`).
2. Click the **LinkSieve** icon in your toolbar.
3. Pick **Interface** (`Long Videos` or `Shorts`), **Sort Order** (`Latest`, `Popular`, or `Oldest`), and **Links count** (for example: `Popular` + `10` gives `#1` most popular down to `#10`).
4. Click **Fetch Links**. LinkSieve ensures the right tab and sort filter are active, filters out restricted/off-profile items, auto-scrolls until `N` qualified links are collected, and slices `#1` → `#N`.
5. Click **Copy List** to copy the formatted output straight to your clipboard.

> **Tip:** The popup status line reports how many unwanted items were skipped (for example: `Fetched 10 Popular links · Skipped 5 ad/private/other.`).

---

### Path B: Run the Web Workbench & Custom Builder

Want to preview extraction logic, test URLs, customize default extension settings, or contribute code?

![LinkSieve Web Workbench Dashboard Preview](./docs/screenshots/workbench-dashboard.png)

#### Prerequisites

- Node.js **20+** (Node 22 recommended)
- npm

#### Commands

```bash
# Install dependencies
npm install

# Start the local web workbench + Express API on http://localhost:3000
npm run dev

# Run TypeScript typechecking
npm run lint

# Run unit tests (sorting, slicing, strict filtering, ZIP & JS syntax checks)
npm test

# Build the production frontend bundle
npm run build

# Regenerate extension/ after editing src/utils/extensionGenerator.ts
npm run sync:extension

# Verify extension/ matches src/utils/extensionGenerator.ts
npm run check:extension
```

When running the web app locally, you can also download a fresh extension archive directly from:

- Top-right button: **Download Extension (.zip)**
- API endpoint: `GET http://localhost:3000/api/extension.zip`

---

## Project Layout

- `extension/` — Ready-to-load Chrome Manifest V3 extension (`manifest.json`, `popup.html`, `popup.css`, `popup.js`, `content.js`, `README.txt`)
- `src/` — React + TypeScript web workbench (Live Extractor, Extension Builder, Install Guide)
- `src/utils/extensionGenerator.ts` — Single source of truth that produces the Chrome extension files
- `src/utils/profileFilters.ts` — Strict TikTok & YouTube item qualification helpers
- `src/utils/extractorLogic.ts` — URL validation, view/date parsing, deterministic sorting, top-N slicing, and export formatters
- `src/utils/zipBuilder.ts` — Zero-dependency client/server PKZIP builder
- `scripts/sync-extension.ts` — Regenerates or drift-checks the root `extension/` folder
- `server.ts` — Express server providing SSRF-protected `POST /api/extract` and `GET /api/extension.zip`
- `docs/screenshots/` — README screenshots and diagrams
- `.github/` — Issue templates, pull request template, and CI workflow

---

## Permissions & Privacy

The Chrome extension requests only the minimal Manifest V3 permissions needed to read the active channel/profile tab and copy your list:

- `activeTab` & `scripting` — Run `content.js` on the currently active YouTube or TikTok tab when you click **Fetch Links**
- `clipboardWrite` — Copy your extracted list to the clipboard on demand
- `storage` — Reserved for future local preference persistence
- Host permissions restricted strictly to `youtube.com`, `m.youtube.com`, and `tiktok.com`

LinkSieve runs locally in your browser — no tracking, no analytics, no account required, and no third-party data collection.

---

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](./CONTRIBUTING.md) before opening a pull request, and use the [Bug Report](./.github/ISSUE_TEMPLATE/bug_report.yml) or [Feature Request](./.github/ISSUE_TEMPLATE/feature_request.yml) templates for issues.

If you change `src/utils/extensionGenerator.ts`, remember to run `npm run sync:extension` and commit the updated `extension/` folder so clones stay up to date.

---

## License

Released under the [MIT License](./LICENSE) — Copyright © 2026 Jawad Kabir.
