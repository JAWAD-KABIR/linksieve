import type { ExtensionBuilderConfig, GeneratedExtensionFile } from '../types/extractor';

export const DEFAULT_EXTENSION_CONFIG: ExtensionBuilderConfig = {
  extensionName: 'LinkSieve — YT & TikTok Link Fetcher',
  defaultSortOrder: 'popular',
  defaultCount: 10,
  defaultFormat: 'urls',
  autoScrollDelayMs: 900,
  maxScrollAttempts: 25,
  includeQueryClean: true,
};

function sanitizeExtensionName(name: string): string {
  const cleaned = name.replace(/[\r\n<>"]/g, '').trim();
  return cleaned.length > 0 ? cleaned.slice(0, 75) : DEFAULT_EXTENSION_CONFIG.extensionName;
}

export function generateExtensionFiles(config: ExtensionBuilderConfig): GeneratedExtensionFile[] {
  const safeName = sanitizeExtensionName(config.extensionName);
  const safeCount = Math.min(500, Math.max(1, Math.floor(config.defaultCount || 10)));
  const safeDelay = Math.min(3000, Math.max(300, Math.floor(config.autoScrollDelayMs || 900)));
  const safeScrolls = Math.min(100, Math.max(3, Math.floor(config.maxScrollAttempts || 25)));

  const manifestJson = JSON.stringify(
    {
      manifest_version: 3,
      name: safeName,
      version: '1.0.0',
      description:
        'Fetch ordered YouTube (Long Videos & Shorts) and TikTok video links sorted by Latest, Popular, or Oldest with an exact top-N count limit.',
      permissions: ['activeTab', 'scripting', 'storage', 'clipboardWrite'],
      host_permissions: [
        'https://www.youtube.com/*',
        'https://m.youtube.com/*',
        'https://www.tiktok.com/*',
      ],
      action: {
        default_popup: 'popup.html',
        default_title: safeName,
      },
      content_scripts: [
        {
          matches: [
            'https://www.youtube.com/*',
            'https://m.youtube.com/*',
            'https://www.tiktok.com/*',
          ],
          js: ['content.js'],
          run_at: 'document_idle',
        },
      ],
    },
    null,
    2
  );

  const popupHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${safeName}</title>
    <link rel="stylesheet" href="popup.css" />
  </head>
  <body>
    <main class="shell">
      <header class="topbar">
        <h1 class="brand">${safeName}</h1>
        <span id="platformLabel" class="platform-label">Detecting tab...</span>
      </header>

      <section class="group">
        <label class="label">Interface</label>
        <div class="segmented" role="group" aria-label="Video interface">
          <button type="button" class="seg-btn active" data-interface="long">Long Videos</button>
          <button type="button" class="seg-btn" data-interface="shorts">Shorts</button>
        </div>
      </section>

      <section class="group">
        <label class="label">Sort order (first towards last)</label>
        <div class="segmented segmented-3" role="group" aria-label="Sort order">
          <button type="button" class="seg-btn" data-sort="latest">Latest</button>
          <button type="button" class="seg-btn" data-sort="popular">Popular</button>
          <button type="button" class="seg-btn" data-sort="oldest">Oldest</button>
        </div>
        <p id="sortHint" class="hint"></p>
      </section>

      <section class="group">
        <div class="row-between">
          <label class="label" for="countInput">Links count (from top)</label>
          <label class="checkbox-inline">
            <input type="checkbox" id="allToggle" />
            <span>Fetch all loaded</span>
          </label>
        </div>
        <div class="count-row">
          <input id="countInput" type="number" min="1" max="500" value="${safeCount}" />
          <div class="preset-group">
            <button type="button" class="preset-btn" data-count="5">5</button>
            <button type="button" class="preset-btn" data-count="10">10</button>
            <button type="button" class="preset-btn" data-count="25">25</button>
            <button type="button" class="preset-btn" data-count="50">50</button>
          </div>
        </div>
      </section>

      <section class="group">
        <label class="label" for="formatSelect">Copy list format</label>
        <select id="formatSelect" class="select">
          <option value="urls">Plain URLs (one per line)</option>
          <option value="numbered">Numbered list (1. https://...)</option>
          <option value="markdown">Markdown links</option>
          <option value="csv">CSV (rank, title, url, views)</option>
        </select>
      </section>

      <div class="actions">
        <button type="button" id="fetchBtn" class="btn-primary">Fetch Links</button>
        <button type="button" id="copyBtn" class="btn-secondary" disabled>Copy List</button>
      </div>

      <p id="statusText" class="status" role="status" aria-live="polite"></p>

      <section class="output-wrap">
        <div class="row-between">
          <label class="label" for="outputArea">Extracted list</label>
          <span id="resultSummary" class="summary">0 links</span>
        </div>
        <textarea
          id="outputArea"
          class="output-area"
          rows="8"
          readonly
          placeholder="Open a YouTube channel (/videos or /shorts) or TikTok profile and click Fetch Links."
        ></textarea>
      </section>
    </main>
    <script src="popup.js"></script>
  </body>
</html>
`;

  const popupCss = `* {
  box-sizing: border-box;
}

body {
  margin: 0;
  width: 390px;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  background: #f8fafc;
  color: #0f172a;
}

.shell {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.topbar {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 10px;
  border-bottom: 1px solid #e2e8f0;
}

.brand {
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.platform-label {
  font-size: 12px;
  color: #475569;
  font-weight: 500;
  white-space: nowrap;
}

.group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.label {
  font-size: 12px;
  font-weight: 600;
  color: #334155;
}

.hint {
  margin: 0;
  font-size: 11px;
  color: #64748b;
}

.row-between {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.segmented {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 4px;
  padding: 3px;
  background: #e2e8f0;
  border-radius: 8px;
}

.segmented-3 {
  grid-template-columns: repeat(3, 1fr);
}

.seg-btn {
  border: 0;
  background: transparent;
  color: #475569;
  font-size: 12px;
  font-weight: 600;
  padding: 7px 8px;
  border-radius: 6px;
  cursor: pointer;
}

.seg-btn.active {
  background: #ffffff;
  color: #0f172a;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
}

.count-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

#countInput {
  width: 88px;
  padding: 7px 10px;
  border: 1px solid #cbd5e1;
  border-radius: 7px;
  font-size: 13px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  background: #ffffff;
  color: #0f172a;
}

.preset-group {
  display: flex;
  gap: 4px;
  flex: 1;
}

.preset-btn {
  flex: 1;
  padding: 7px 6px;
  border: 1px solid #cbd5e1;
  border-radius: 7px;
  background: #ffffff;
  color: #334155;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.preset-btn:hover {
  background: #f1f5f9;
}

.checkbox-inline {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: #475569;
  cursor: pointer;
}

.select {
  width: 100%;
  padding: 7px 10px;
  border: 1px solid #cbd5e1;
  border-radius: 7px;
  background: #ffffff;
  color: #0f172a;
  font-size: 12px;
}

.actions {
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: 8px;
}

.btn-primary,
.btn-secondary {
  border-radius: 8px;
  padding: 9px 12px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.btn-primary {
  border: 0;
  background: #0f172a;
  color: #ffffff;
}

.btn-primary:hover {
  background: #1e293b;
}

.btn-primary:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.btn-secondary {
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0f172a;
}

.btn-secondary:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.status {
  margin: 0;
  min-height: 16px;
  font-size: 12px;
  color: #475569;
}

.status.error {
  color: #dc2626;
}

.status.success {
  color: #15803d;
}

.output-wrap {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.summary {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: #64748b;
}

.output-area {
  width: 100%;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 10px;
  background: #ffffff;
  color: #0f172a;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11.5px;
  line-height: 1.5;
  resize: vertical;
}
`;

  const popupJs = `const DEFAULTS = {
  mediaInterface: 'long',
  sortOrder: ${JSON.stringify(config.defaultSortOrder)},
  count: ${safeCount},
  format: ${JSON.stringify(config.defaultFormat === 'json' ? 'urls' : config.defaultFormat)},
  autoScrollDelayMs: ${safeDelay},
  maxScrollAttempts: ${safeScrolls},
  includeQueryClean: ${JSON.stringify(Boolean(config.includeQueryClean))}
};

const SORT_HINTS = {
  popular: 'Orders from most popular video down to less popular, then takes the first N links.',
  latest: 'Orders from newest upload towards older uploads, then takes the first N links.',
  oldest: 'Orders from oldest upload towards newer uploads, then takes the first N links.'
};

let state = {
  mediaInterface: DEFAULTS.mediaInterface,
  sortOrder: DEFAULTS.sortOrder,
  count: DEFAULTS.count,
  fetchAll: false,
  format: DEFAULTS.format,
  items: []
};

const platformLabel = document.getElementById('platformLabel');
const sortHint = document.getElementById('sortHint');
const countInput = document.getElementById('countInput');
const allToggle = document.getElementById('allToggle');
const formatSelect = document.getElementById('formatSelect');
const fetchBtn = document.getElementById('fetchBtn');
const copyBtn = document.getElementById('copyBtn');
const statusText = document.getElementById('statusText');
const resultSummary = document.getElementById('resultSummary');
const outputArea = document.getElementById('outputArea');

function setStatus(message, kind = '') {
  statusText.textContent = message;
  statusText.className = 'status' + (kind ? ' ' + kind : '');
}

function updateActiveButtons() {
  document.querySelectorAll('[data-interface]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.interface === state.mediaInterface);
  });
  document.querySelectorAll('[data-sort]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.sort === state.sortOrder);
  });
  sortHint.textContent = SORT_HINTS[state.sortOrder] || '';
  countInput.disabled = state.fetchAll;
}

function formatOutput(items, format) {
  if (!items.length) return '';
  if (format === 'numbered') {
    return items.map((item, i) => (i + 1) + '. ' + item.url).join('\\n');
  }
  if (format === 'markdown') {
    return items
      .map((item, i) => {
        const cleanTitle = (item.title || 'Video ' + (i + 1)).replace(/[\\[\\]]/g, '');
        return (i + 1) + '. [' + cleanTitle + '](' + item.url + ')';
      })
      .join('\\n');
  }
  if (format === 'csv') {
    const esc = (v) => '"' + String(v || '').replace(/"/g, '""') + '"';
    const rows = items.map((item, i) =>
      [i + 1, esc(item.title), esc(item.url), esc(item.viewsText || '')].join(',')
    );
    return ['rank,title,url,views', ...rows].join('\\n');
  }
  return items.map((item) => item.url).join('\\n');
}

function renderOutput() {
  const formatted = formatOutput(state.items, state.format);
  outputArea.value = formatted;
  resultSummary.textContent = state.items.length + (state.items.length === 1 ? ' link' : ' links');
  copyBtn.disabled = state.items.length === 0;
}

async function detectActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.url) {
    platformLabel.textContent = 'Unsupported tab';
    return null;
  }
  try {
    const parsed = new URL(tab.url);
    const host = parsed.hostname.toLowerCase();
    if (host.includes('youtube.com')) {
      platformLabel.textContent = 'YouTube detected';
      if (parsed.pathname.includes('/shorts')) {
        state.mediaInterface = 'shorts';
      } else if (parsed.pathname.includes('/videos')) {
        state.mediaInterface = 'long';
      }
      updateActiveButtons();
      return tab;
    }
    if (host.includes('tiktok.com')) {
      platformLabel.textContent = 'TikTok detected';
      updateActiveButtons();
      return tab;
    }
  } catch {
    // ignore invalid URL
  }
  platformLabel.textContent = 'Open YouTube or TikTok';
  return null;
}

document.querySelectorAll('[data-interface]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.mediaInterface = btn.dataset.interface;
    updateActiveButtons();
  });
});

document.querySelectorAll('[data-sort]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.sortOrder = btn.dataset.sort;
    updateActiveButtons();
  });
});

document.querySelectorAll('[data-count]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const val = Number(btn.dataset.count);
    state.fetchAll = false;
    allToggle.checked = false;
    state.count = val;
    countInput.value = String(val);
    updateActiveButtons();
  });
});

countInput.addEventListener('input', () => {
  const parsed = Number.parseInt(countInput.value, 10);
  if (Number.isFinite(parsed) && parsed >= 1) {
    state.count = Math.min(500, parsed);
  }
});

allToggle.addEventListener('change', () => {
  state.fetchAll = allToggle.checked;
  updateActiveButtons();
});

formatSelect.addEventListener('change', () => {
  state.format = formatSelect.value;
  renderOutput();
});

fetchBtn.addEventListener('click', async () => {
  const tab = await detectActiveTab();
  if (!tab || !tab.id) {
    setStatus('Open a YouTube channel or TikTok profile tab first.', 'error');
    return;
  }

  fetchBtn.disabled = true;
  setStatus('Applying sort filter and collecting links...');

  const requestedCount = state.fetchAll ? null : Math.max(1, Math.min(500, Number(countInput.value) || DEFAULTS.count));

  try {
    let response;
    try {
      response = await chrome.tabs.sendMessage(tab.id, {
        action: 'LINKSIEVE_FETCH',
        mediaInterface: state.mediaInterface,
        sortOrder: state.sortOrder,
        count: requestedCount,
        autoScrollDelayMs: DEFAULTS.autoScrollDelayMs,
        maxScrollAttempts: DEFAULTS.maxScrollAttempts,
        includeQueryClean: DEFAULTS.includeQueryClean
      });
    } catch {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js']
      });
      response = await chrome.tabs.sendMessage(tab.id, {
        action: 'LINKSIEVE_FETCH',
        mediaInterface: state.mediaInterface,
        sortOrder: state.sortOrder,
        count: requestedCount,
        autoScrollDelayMs: DEFAULTS.autoScrollDelayMs,
        maxScrollAttempts: DEFAULTS.maxScrollAttempts,
        includeQueryClean: DEFAULTS.includeQueryClean
      });
    }

    if (!response || !response.ok) {
      setStatus((response && response.error) || 'Could not extract links from this page.', 'error');
      return;
    }

    state.items = response.items || [];
    renderOutput();

    if (state.items.length === 0) {
      setStatus('No public profile/channel video links found on this tab.', 'error');
    } else {
      const sortTitle = state.sortOrder.charAt(0).toUpperCase() + state.sortOrder.slice(1);
      const filteredSuffix =
        response.filteredCount > 0
          ? ' · Skipped ' + response.filteredCount + ' ad/private/other'
          : '';
      setStatus(
        'Fetched ' + state.items.length + ' ' + sortTitle + ' links' + filteredSuffix + '.',
        'success'
      );
    }
  } catch (err) {
    setStatus('Extraction failed: ' + (err && err.message ? err.message : 'Reload the page and retry.'), 'error');
  } finally {
    fetchBtn.disabled = false;
  }
});

copyBtn.addEventListener('click', async () => {
  if (!outputArea.value) return;
  try {
    await navigator.clipboard.writeText(outputArea.value);
    setStatus('Copied ' + state.items.length + ' links to clipboard.', 'success');
  } catch {
    outputArea.select();
    document.execCommand('copy');
    setStatus('Copied ' + state.items.length + ' links to clipboard.', 'success');
  }
});

formatSelect.value = state.format;
countInput.value = String(state.count);
updateActiveButtons();
detectActiveTab();
`;

  const contentJs = `(() => {
  if (window.__linkSieveLoaded) return;
  window.__linkSieveLoaded = true;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const AD_EXACT_RE = /^(ad|ads|sponsored|promoted|paid partnership|promotional content)$/i;
  const AD_SUB_RE = /\\b(sponsored|paid partnership|promotional content)\\b/i;
  const PRIVATE_EXACT_RE = /^(private|friends|friends only|only you|subscribers only|sub-only|followers only|locked)$/i;
  const PRIVATE_SUB_RE = /\\b(private video|friends only|subscribers only|sub-only|only you)\\b/i;
  const MEMBERS_ONLY_RE = /\\b(members only|members first)\\b/i;

  function isElementVisible(el) {
    if (!el) return false;
    if (el.hasAttribute && el.hasAttribute('hidden')) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    return el.offsetParent !== null || style.position === 'fixed';
  }

  function getActiveTikTokProfileHandle() {
    const match = window.location.pathname.match(/^\\/(@[a-zA-Z0-9._-]{2,64})(?:\\/|$)/);
    return match ? match[1].toLowerCase() : null;
  }

  function isYouTubeChannelPage() {
    const p = window.location.pathname;
    return /^\\/(@[^/]+|channel\\/[^/]+|c\\/[^/]+|user\\/[^/]+)(?:\\/|$)/.test(p);
  }

  function normalizeYouTubeUrl(href, mediaInterface, cleanQuery) {
    try {
      const u = new URL(href, window.location.origin);
      if (mediaInterface === 'shorts') {
        const match = u.pathname.match(/^\\/shorts\\/([a-zA-Z0-9_-]{11})(?:\\/|$)/);
        if (!match) return null;
        return 'https://www.youtube.com/shorts/' + match[1];
      }
      if (u.pathname === '/watch') {
        const id = u.searchParams.get('v');
        if (!id || !/^[a-zA-Z0-9_-]{11}$/.test(id)) return null;
        return cleanQuery ? 'https://www.youtube.com/watch?v=' + id : u.toString();
      }
      return null;
    } catch {
      return null;
    }
  }

  function normalizeTikTokProfileVideoUrl(href, activeHandle) {
    try {
      const u = new URL(href, window.location.origin);
      const host = u.hostname.toLowerCase();
      if (host !== 'tiktok.com' && host !== 'www.tiktok.com' && host !== 'm.tiktok.com') {
        return { url: null, reason: 'invalid' };
      }
      if (/^\\/@[a-zA-Z0-9._-]+\\/photo\\//i.test(u.pathname)) {
        return { url: null, reason: 'photo' };
      }
      const match = u.pathname.match(/^\\/(@[a-zA-Z0-9._-]+)\\/video\\/(\\d{15,22})(?:\\/|$)/);
      if (!match) return { url: null, reason: 'invalid' };
      if (match[1].toLowerCase() !== activeHandle.toLowerCase()) {
        return { url: null, reason: 'other-creator' };
      }
      return { url: 'https://www.tiktok.com/' + match[1] + '/video/' + match[2], reason: null };
    } catch {
      return { url: null, reason: 'invalid' };
    }
  }

  function extractShortBadgeTexts(root) {
    if (!root) return [];
    const texts = [];
    const nodes = root.querySelectorAll('span, p, div, svg, [aria-label]');
    for (const node of nodes) {
      const aria = node.getAttribute && node.getAttribute('aria-label');
      if (aria && aria.length <= 60) texts.push(aria.trim());
      if (node.children && node.children.length === 0) {
        const t = (node.textContent || '').trim();
        if (t && t.length <= 40) texts.push(t);
      }
    }
    return texts;
  }

  function isExcludedTikTokCard(card) {
    if (!card || !isElementVisible(card)) return true;
    if (
      card.closest(
        'aside, [role="dialog"], [data-e2e*="recommend"], [data-e2e*="search"], [data-e2e*="sidebar"], [data-e2e*="ad"]'
      )
    ) {
      return true;
    }

    // Explicit photo carousel indicator
    if (card.querySelector('[data-e2e*="photo"], a[href*="/photo/"]')) {
      return true;
    }

    // Explicit ad / sponsored DOM markers
    if (
      card.querySelector(
        '[data-e2e*="ad"], [data-e2e*="sponsored"], [data-e2e*="promo"], [class*="Sponsored"], [class*="AdBadge"]'
      )
    ) {
      return true;
    }

    // Explicit private / friends-only / subscriber-only / lock DOM markers
    if (
      card.querySelector(
        '[data-e2e*="private"], [data-e2e*="lock"], [data-e2e*="sub-only"], [data-e2e*="subscriber"], svg[class*="Lock"]'
      )
    ) {
      return true;
    }

    // Inspect badge & overlay text while always keeping "Pinned" badges
    const badgeTexts = extractShortBadgeTexts(card).filter((t) => !/^pinned$/i.test(t));
    for (const text of badgeTexts) {
      if (AD_EXACT_RE.test(text) || AD_SUB_RE.test(text)) return true;
      if (PRIVATE_EXACT_RE.test(text) || PRIVATE_SUB_RE.test(text)) return true;
    }

    return false;
  }

  function getActiveYouTubeChannelRoot() {
    const browses = Array.from(document.querySelectorAll('ytd-browse[page-subtype="channels"]'));
    const visible = browses.find((el) => isElementVisible(el));
    if (!visible) return null;
    return (
      visible.querySelector('#primary ytd-rich-grid-renderer') ||
      visible.querySelector('#primary ytd-grid-renderer') ||
      visible.querySelector('ytd-rich-grid-renderer') ||
      visible.querySelector('#primary') ||
      visible
    );
  }

  function isExcludedYouTubeCard(card) {
    if (!card || !isElementVisible(card)) return true;
    if (
      card.closest(
        '#secondary, ytd-miniplayer, [role="dialog"], ytd-watch-next-secondary-results-renderer, ytd-ad-slot-renderer, ytd-in-feed-ad-layout-renderer, ytd-promoted-sparkles-web-renderer, ytd-display-ad-renderer, ytd-promoted-video-renderer'
      )
    ) {
      return true;
    }

    if (
      card.querySelector(
        'ytd-ad-slot-renderer, ytd-in-feed-ad-layout-renderer, ytd-promoted-sparkles-web-renderer, ytd-display-ad-renderer, ytd-promoted-video-renderer, ad-badge-view-model, .badge-style-type-members-only, [aria-label*="Members only" i]'
      )
    ) {
      return true;
    }

    const badgeNodes = card.querySelectorAll(
      'ytd-badge-supported-renderer, badge-shape, .badge-shape-wiz__text, [aria-label]'
    );
    for (const node of badgeNodes) {
      const text = (node.textContent || '').trim();
      const aria = (node.getAttribute && node.getAttribute('aria-label')) || '';
      if (
        AD_EXACT_RE.test(text) ||
        AD_SUB_RE.test(text) ||
        MEMBERS_ONLY_RE.test(text) ||
        MEMBERS_ONLY_RE.test(aria)
      ) {
        return true;
      }
    }

    return false;
  }

  async function ensureYouTubeInterface(mediaInterface) {
    const wantShorts = mediaInterface === 'shorts';
    const path = window.location.pathname;
    if ((wantShorts && path.includes('/shorts')) || (!wantShorts && path.includes('/videos'))) {
      return;
    }

    const browse = Array.from(document.querySelectorAll('ytd-browse[page-subtype="channels"]')).find((el) =>
      isElementVisible(el)
    );
    const scope = browse || document;
    const tabs = Array.from(scope.querySelectorAll('yt-tab-shape, tp-yt-paper-tab, a[role="tab"]'));
    const targetLabel = wantShorts ? 'shorts' : 'videos';
    const match = tabs.find((el) => (el.textContent || '').trim().toLowerCase() === targetLabel);
    if (match) {
      match.click();
      await sleep(1400);
    }
  }

  async function applyYouTubeSortChip(sortOrder) {
    const labelMap = {
      latest: ['latest', 'recently uploaded'],
      popular: ['popular'],
      oldest: ['oldest']
    };
    const targets = labelMap[sortOrder] || ['latest'];

    const root = getActiveYouTubeChannelRoot() || document;
    const chips = Array.from(
      root.querySelectorAll('yt-chip-cloud-chip-renderer, chip-shape button, yt-chip-cloud-chip-renderer button')
    );

    const match = chips.find((chip) => {
      const text = (chip.textContent || '').trim().toLowerCase();
      return targets.includes(text);
    });

    if (match) {
      const alreadySelected =
        match.getAttribute('aria-selected') === 'true' ||
        match.getAttribute('selected') !== null;
      if (!alreadySelected) {
        match.click();
        await sleep(1400);
      }
    }
  }

  function collectYouTubeDomItems(mediaInterface, cleanQuery) {
    const seen = new Set();
    const collected = [];
    let filteredCount = 0;

    const gridRoot = getActiveYouTubeChannelRoot();
    if (!gridRoot) {
      return { items: [], filteredCount: 0 };
    }

    if (mediaInterface === 'shorts') {
      const cards = Array.from(
        gridRoot.querySelectorAll('ytd-rich-item-renderer, ytm-shorts-lockup-view-model, ytd-reel-item-renderer')
      );
      for (const card of cards) {
        const a = card.querySelector('a[href*="/shorts/"]');
        if (!a) continue;
        if (isExcludedYouTubeCard(card)) {
          filteredCount++;
          continue;
        }
        const url = normalizeYouTubeUrl(a.href, 'shorts', cleanQuery);
        if (!url || seen.has(url)) continue;
        seen.add(url);
        const titleEl = card.querySelector('h3, #video-title, .shortsLockupViewModelHostMetadataTitle');
        const viewsEl = card.querySelector('.shortsLockupViewModelHostMetadataSubhead, #metadata-line span');
        collected.push({
          url,
          title: ((titleEl && titleEl.textContent) || a.getAttribute('title') || a.textContent || '').trim(),
          viewsText: ((viewsEl && viewsEl.textContent) || '').trim()
        });
      }
      return { items: collected, filteredCount };
    }

    const cards = Array.from(
      gridRoot.querySelectorAll('ytd-rich-item-renderer, ytd-grid-video-renderer, ytd-rich-grid-media')
    );
    for (const card of cards) {
      const a = card.querySelector('a#video-title-link[href*="/watch"], a#video-title[href*="/watch"]');
      if (!a) continue;
      if (isExcludedYouTubeCard(card)) {
        filteredCount++;
        continue;
      }
      const url = normalizeYouTubeUrl(a.href, 'long', cleanQuery);
      if (!url || seen.has(url)) continue;
      seen.add(url);
      const viewsEl = card.querySelector('#metadata-line span');
      collected.push({
        url,
        title: (a.getAttribute('title') || a.textContent || '').trim(),
        viewsText: ((viewsEl && viewsEl.textContent) || '').trim()
      });
    }
    return { items: collected, filteredCount };
  }

  async function ensureTikTokVideosTab() {
    const videosTab =
      document.querySelector('[data-e2e="videos-tab"]') ||
      Array.from(document.querySelectorAll('main [role="tab"], main p, main button')).find(
        (el) =>
          isElementVisible(el) &&
          !el.closest('aside, [role="dialog"]') &&
          (el.textContent || '').trim().toLowerCase() === 'videos'
      );

    if (videosTab) {
      const selected = videosTab.getAttribute('aria-selected');
      if (selected !== 'true') {
        videosTab.click();
        await sleep(1200);
      }
    }
  }

  async function applyTikTokSort(sortOrder) {
    const target = sortOrder.toLowerCase();
    const scope = document.querySelector('main') || document;
    const buttons = Array.from(scope.querySelectorAll('button, [role="tab"]'));
    const match = buttons.find(
      (el) =>
        isElementVisible(el) &&
        !el.closest('aside, [role="dialog"]') &&
        (el.textContent || '').trim().toLowerCase() === target
    );
    if (match) {
      match.click();
      await sleep(1400);
    }
  }

  function collectTikTokDomItems(activeHandle) {
    const seen = new Set();
    const collected = [];
    let filteredCount = 0;

    // Strictly locate the profile's own video grid container (never page-wide anchors)
    const gridLists = Array.from(document.querySelectorAll('[data-e2e="user-post-item-list"]')).filter(
      (el) => isElementVisible(el) && !el.closest('aside, [role="dialog"]')
    );
    const gridRoot = gridLists[0] || null;

    const cards = gridRoot
      ? Array.from(gridRoot.querySelectorAll('[data-e2e="user-post-item"]'))
      : Array.from(document.querySelectorAll('main [data-e2e="user-post-item"]')).filter(
          (el) => !el.closest('aside, [role="dialog"], [data-e2e*="recommend"], [data-e2e*="search"]')
        );

    for (const card of cards) {
      if (isExcludedTikTokCard(card)) {
        filteredCount++;
        continue;
      }

      const anchor = card.querySelector('a[href*="/video/"], a[href*="/photo/"]');
      if (!anchor) continue;

      const normalized = normalizeTikTokProfileVideoUrl(anchor.href, activeHandle);
      if (!normalized.url) {
        filteredCount++;
        continue;
      }
      if (seen.has(normalized.url)) continue;
      seen.add(normalized.url);

      const viewsEl = card.querySelector('[data-e2e="video-views"]');
      const descEl = card.querySelector('[data-e2e="user-post-item-desc"], img[alt]');
      const title =
        (anchor.getAttribute('title') ||
          anchor.getAttribute('aria-label') ||
          (descEl && (descEl.getAttribute('alt') || descEl.textContent)) ||
          '').trim();

      collected.push({
        url: normalized.url,
        title,
        viewsText: ((viewsEl && viewsEl.textContent) || '').trim()
      });
    }

    return { items: collected, filteredCount };
  }

  async function scrollAndCollect(collectorFn, targetCount, delayMs, maxScrolls) {
    let result = collectorFn();
    let stagnantRounds = 0;

    for (let attempt = 0; attempt < maxScrolls; attempt++) {
      if (targetCount !== null && result.items.length >= targetCount) {
        break;
      }
      const prevLen = result.items.length;
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
      await sleep(delayMs);
      result = collectorFn();
      if (result.items.length <= prevLen) {
        stagnantRounds++;
        if (stagnantRounds >= 2) break;
      } else {
        stagnantRounds = 0;
      }
    }

    // Strict first-towards-last slice AFTER filtering out ads/private/other links
    const sliced = targetCount === null ? result.items : result.items.slice(0, targetCount);
    return { items: sliced, filteredCount: result.filteredCount };
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || message.action !== 'LINKSIEVE_FETCH') return;

    (async () => {
      const host = window.location.hostname.toLowerCase();
      const targetCount = typeof message.count === 'number' ? Math.max(1, message.count) : null;
      const delayMs = Number(message.autoScrollDelayMs) || 900;
      const maxScrolls = Number(message.maxScrollAttempts) || 25;

      if (host.includes('youtube.com')) {
        if (!isYouTubeChannelPage()) {
          sendResponse({
            ok: false,
            error: 'Open a YouTube channel page (/@handle, /channel/ID, or /c/name) before fetching links.'
          });
          return;
        }
        await ensureYouTubeInterface(message.mediaInterface || 'long');
        await applyYouTubeSortChip(message.sortOrder || 'latest');
        const collected = await scrollAndCollect(
          () => collectYouTubeDomItems(message.mediaInterface || 'long', Boolean(message.includeQueryClean)),
          targetCount,
          delayMs,
          maxScrolls
        );
        sendResponse({ ok: true, items: collected.items, filteredCount: collected.filteredCount });
        return;
      }

      if (host.includes('tiktok.com')) {
        const activeHandle = getActiveTikTokProfileHandle();
        if (!activeHandle) {
          sendResponse({
            ok: false,
            error: 'Open a TikTok creator profile page (tiktok.com/@username) before fetching links.'
          });
          return;
        }
        await ensureTikTokVideosTab();
        await applyTikTokSort(message.sortOrder || 'latest');
        const collected = await scrollAndCollect(
          () => collectTikTokDomItems(activeHandle),
          targetCount,
          delayMs,
          maxScrolls
        );
        sendResponse({ ok: true, items: collected.items, filteredCount: collected.filteredCount });
        return;
      }

      sendResponse({ ok: false, error: 'Unsupported site. Open a YouTube channel or TikTok profile first.' });
    })().catch((err) => {
      sendResponse({ ok: false, error: err && err.message ? err.message : 'Unexpected extraction error.' });
    });

    return true; // keep channel open for async response
  });
})();
`;

  const readmeTxt = `${safeName} — Chrome Extension (Manifest V3)
====================================================

How to install in Google Chrome / Brave / Microsoft Edge:

1. Unzip this archive to a permanent folder on your computer.
2. Open Chrome and navigate to: chrome://extensions
3. Turn ON "Developer mode" (top-right toggle).
4. Click "Load unpacked" and select the unzipped folder containing manifest.json.
5. Pin "${safeName}" to your browser toolbar.

Strict Profile & Channel Filtering:

- TikTok: Locked strictly to the open profile's Videos grid and exact @handle.
  * Keeps: Public profile /video/ links (including pinned videos in their grid order).
  * Excludes: Ads/sponsored/promoted cards, private/friends-only/subscriber-only posts,
    reposts or other creators' videos, photo carousels (/photo/), and sidebar/modal links.
- YouTube: Locked strictly to the active channel's Videos or Shorts primary grid.
  * Keeps: Public channel /watch?v= (Long Videos) or /shorts/ (Shorts) links.
  * Excludes: Ads/sponsored slots, members-only videos, and sidebar/recommended links.

How to use:

1. Visit any YouTube channel page (Videos or Shorts tab) or any TikTok creator profile (/@username).
2. Click the extension icon in your toolbar.
3. Choose the Interface (Long Videos or Shorts), Sort Order (Latest, Popular, or Oldest), and the Links Count (for example: Popular + 10 gives the top 10 most popular videos ordered from #1 down to #10).
4. Click "Fetch Links". The extension switches to the profile/channel video grid, applies the selected sort filter, filters out restricted/off-profile items before counting, auto-scrolls until N qualified links are gathered, and slices #1 towards #N.
5. Click "Copy List" to copy all links directly to your clipboard.
`;

  return [
    {
      path: 'manifest.json',
      language: 'json',
      description: 'Chrome Manifest V3 configuration and YouTube/TikTok host permissions.',
      content: manifestJson,
    },
    {
      path: 'popup.html',
      language: 'html',
      description: 'Extension popup UI with Interface, Sort Order, Count stepper, and Copy List.',
      content: popupHtml,
    },
    {
      path: 'popup.css',
      language: 'css',
      description: 'Self-contained styling for the 390px extension popup.',
      content: popupCss,
    },
    {
      path: 'popup.js',
      language: 'javascript',
      description: 'Popup controller that messages the active tab, reports filtered items, and copies to clipboard.',
      content: popupJs,
    },
    {
      path: 'content.js',
      language: 'javascript',
      description: 'Strict YouTube channel & TikTok profile DOM extractor that excludes ads, private/restricted posts, reposts, photo carousels, and off-profile links.',
      content: contentJs,
    },
    {
      path: 'README.txt',
      language: 'text',
      description: 'Step-by-step Load Unpacked installation guide and strict filtering overview.',
      content: readmeTxt,
    },
  ];
}
