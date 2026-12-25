(() => {
  if (window.__linkSieveLoaded) return;
  window.__linkSieveLoaded = true;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const AD_EXACT_RE = /^(ad|ads|sponsored|promoted|paid partnership|promotional content)$/i;
  const AD_SUB_RE = /\b(sponsored|paid partnership|promotional content)\b/i;
  const PRIVATE_EXACT_RE = /^(private|friends|friends only|only you|subscribers only|sub-only|followers only|locked)$/i;
  const PRIVATE_SUB_RE = /\b(private video|friends only|subscribers only|sub-only|only you)\b/i;
  const MEMBERS_ONLY_RE = /\b(members only|members first)\b/i;

  function isElementVisible(el) {
    if (!el) return false;
    if (el.hasAttribute && el.hasAttribute('hidden')) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    return el.offsetParent !== null || style.position === 'fixed';
  }

  function getActiveTikTokProfileHandle() {
    const match = window.location.pathname.match(/^\/(@[a-zA-Z0-9._-]{2,64})(?:\/|$)/);
    return match ? match[1].toLowerCase() : null;
  }

  function isYouTubeChannelPage() {
    const p = window.location.pathname;
    return /^\/(@[^/]+|channel\/[^/]+|c\/[^/]+|user\/[^/]+)(?:\/|$)/.test(p);
  }

  function normalizeYouTubeUrl(href, mediaInterface, cleanQuery) {
    try {
      const u = new URL(href, window.location.origin);
      if (mediaInterface === 'shorts') {
        const match = u.pathname.match(/^\/shorts\/([a-zA-Z0-9_-]{11})(?:\/|$)/);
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
      if (/^\/@[a-zA-Z0-9._-]+\/photo\//i.test(u.pathname)) {
        return { url: null, reason: 'photo' };
      }
      const match = u.pathname.match(/^\/(@[a-zA-Z0-9._-]+)\/video\/(\d{15,22})(?:\/|$)/);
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
