const DEFAULTS = {
  mediaInterface: 'long',
  sortOrder: "popular",
  count: 10,
  format: "urls",
  autoScrollDelayMs: 900,
  maxScrollAttempts: 25,
  includeQueryClean: true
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
    return items.map((item, i) => (i + 1) + '. ' + item.url).join('\n');
  }
  if (format === 'markdown') {
    return items
      .map((item, i) => {
        const cleanTitle = (item.title || 'Video ' + (i + 1)).replace(/[\[\]]/g, '');
        return (i + 1) + '. [' + cleanTitle + '](' + item.url + ')';
      })
      .join('\n');
  }
  if (format === 'csv') {
    const esc = (v) => '"' + String(v || '').replace(/"/g, '""') + '"';
    const rows = items.map((item, i) =>
      [i + 1, esc(item.title), esc(item.url), esc(item.viewsText || '')].join(',')
    );
    return ['rank,title,url,views', ...rows].join('\n');
  }
  return items.map((item) => item.url).join('\n');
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
