# Contributing to LinkSieve

Thanks for helping improve **LinkSieve**! Whether you are fixing a YouTube/TikTok selector change, improving filtering rules, or polishing documentation, your contributions are welcome.

## Development Setup

1. Fork and clone the repository:
   ```bash
   git clone https://github.com/JAWAD-KABIR/linksieve.git
   cd linksieve
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the local web workbench and live extractor:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

## Important: Keeping `extension/` in Sync

The ready-to-load `extension/` folder at the repository root is generated from `src/utils/extensionGenerator.ts` (the single source of truth used by both the web builder ZIP download and `GET /api/extension.zip`).

Whenever you edit `src/utils/extensionGenerator.ts`:

```bash
npm run sync:extension
```

Commit both the generator change and the updated files inside `extension/`. CI enforces this via `npm run check:extension`.

## Running Checks Before Opening a PR

Run the exact same checks that GitHub Actions runs:

```bash
npm run lint
npm test
npm run build
npm run check:extension
```

## Guidelines

- **Strict profile scoping first**: Any change to extraction logic must keep pinned videos while excluding ads, sponsored/promoted items, private/friends-only/subscriber-only posts, photo carousels (`/photo/`), reposts/other creators' links, YouTube members-only items, and sidebar/modal suggestions.
- **No external network calls in the extension**: The Chrome extension operates strictly on the active tab DOM using Manifest V3 permissions (`activeTab`, `scripting`, `storage`, `clipboardWrite`).
- **Add focused tests**: Add or update unit tests in `src/utils/*.test.ts` when changing parsing, sorting, counting, ZIP packaging, or filtering logic.
- **Clear PR descriptions**: Summarize what changed, why it matters, and how you tested it on Chrome (if touching `extension/`).

## Reporting Selector / Filtering Bugs

YouTube and TikTok occasionally update their DOM attributes. If LinkSieve misses videos or lets an unwanted card through, open a [Bug Report](.github/ISSUE_TEMPLATE/bug_report.yml) with the platform, page type, sort order, count limit, and (if possible) the card's DOM marker or `data-e2e` attribute.
