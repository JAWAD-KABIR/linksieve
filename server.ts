import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import type { MediaInterface, Platform, SortOrder, VideoItem } from './src/types/extractor';
import {
  normalizeCount,
  parseRelativeDateToIso,
  parseViewCount,
  selectAndSortVideos,
  validateAndNormalizeSourceUrl,
} from './src/utils/extractorLogic';
import { qualifyTikTokItem, qualifyYouTubeItem } from './src/utils/profileFilters';
import {
  DEFAULT_EXTENSION_CONFIG,
  generateExtensionFiles,
} from './src/utils/extensionGenerator';
import { buildZip } from './src/utils/zipBuilder';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const MAX_HTML_BYTES = 5 * 1024 * 1024; // 5MB response cap
const FETCH_TIMEOUT_MS = 8500;

const ALLOWED_REDIRECT_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'tiktok.com',
  'www.tiktok.com',
  'm.tiktok.com',
]);

async function safeFetchPublicHtml(targetUrl: string): Promise<{ ok: true; html: string; finalUrl: string } | { ok: false; error: string }> {
  let currentUrl = targetUrl;

  for (let hops = 0; hops < 4; hops++) {
    let parsed: URL;
    try {
      parsed = new URL(currentUrl);
    } catch {
      return { ok: false, error: 'Invalid target URL.' };
    }

    if (parsed.protocol !== 'https:' || !ALLOWED_REDIRECT_HOSTS.has(parsed.hostname.toLowerCase())) {
      return { ok: false, error: 'Redirect target left allowed YouTube/TikTok hosts.' };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const response = await fetch(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          'Accept-Language': 'en-US,en;q=0.9',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          Cookie: 'CONSENT=YES+cb.20230531-07-p0.en+FX+410',
        },
      });
      clearTimeout(timer);

      if (response.status >= 300 && response.status < 400) {
        const loc = response.headers.get('location');
        if (!loc) {
          return { ok: false, error: 'Upstream returned redirect without location.' };
        }
        currentUrl = new URL(loc, currentUrl).toString();
        continue;
      }

      if (!response.ok) {
        return { ok: false, error: `Upstream returned HTTP ${response.status}.` };
      }

      const reader = response.body?.getReader();
      if (!reader) {
        return { ok: false, error: 'Empty response body from upstream.' };
      }

      const chunks: Uint8Array[] = [];
      let totalBytes = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          totalBytes += value.byteLength;
          if (totalBytes > MAX_HTML_BYTES) {
            await reader.cancel();
            break;
          }
          chunks.push(value);
        }
      }

      const combined = new Uint8Array(totalBytes);
      let pos = 0;
      for (const c of chunks) {
        combined.set(c, pos);
        pos += c.byteLength;
      }

      const html = new TextDecoder('utf-8', { fatal: false }).decode(combined);
      return { ok: true, html, finalUrl: currentUrl };
    } catch (err) {
      clearTimeout(timer);
      const msg = err instanceof Error && err.name === 'AbortError'
        ? 'Request timed out while contacting the platform.'
        : 'Unable to reach the public page from this server.';
      return { ok: false, error: msg };
    }
  }

  return { ok: false, error: 'Too many redirects while loading the channel page.' };
}

function extractBalancedJson(html: string, marker: string): unknown | null {
  const idx = html.indexOf(marker);
  if (idx === -1) return null;

  const start = html.indexOf('{', idx + marker.length);
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escapeNext = false;

  for (let i = start; i < html.length; i++) {
    const ch = html[i];
    if (inString) {
      if (escapeNext) {
        escapeNext = false;
      } else if (ch === '\\') {
        escapeNext = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        const rawJson = html.slice(start, i + 1);
        try {
          return JSON.parse(rawJson);
        } catch {
          return null;
        }
      }
    }
  }

  return null;
}

function parseDurationString(raw: string | undefined): number {
  if (!raw) return 0;
  const parts = raw
    .trim()
    .split(':')
    .map((p) => Number.parseInt(p, 10))
    .filter((n) => Number.isFinite(n));
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 1) return parts[0];
  return 0;
}

function extractYouTubeBadgeLabels(renderer: Record<string, unknown>): {
  labels: string[];
  isMembersOnly: boolean;
} {
  const labels: string[] = [];
  let isMembersOnly = false;
  const badges = Array.isArray(renderer.badges) ? renderer.badges : [];
  for (const b of badges) {
    if (!b || typeof b !== 'object') continue;
    const mbr = (b as Record<string, unknown>).metadataBadgeRenderer as
      | Record<string, unknown>
      | undefined;
    if (!mbr) continue;
    const style = typeof mbr.style === 'string' ? mbr.style : '';
    const label = typeof mbr.label === 'string' ? mbr.label : '';
    if (style === 'BADGE_STYLE_TYPE_MEMBERS_ONLY') {
      isMembersOnly = true;
    }
    if (label) {
      labels.push(label);
    }
  }
  return { labels, isMembersOnly };
}

function getSelectedYouTubeChannelTabContent(data: unknown): unknown {
  if (!data || typeof data !== 'object') return data;
  const root = data as Record<string, unknown>;
  const contents = root.contents as Record<string, unknown> | undefined;
  const twoCol = contents?.twoColumnBrowseResultsRenderer as Record<string, unknown> | undefined;
  const tabs = Array.isArray(twoCol?.tabs) ? twoCol.tabs : null;
  if (!tabs) return data;

  for (const tab of tabs) {
    if (!tab || typeof tab !== 'object') continue;
    const tr = (tab as Record<string, unknown>).tabRenderer as Record<string, unknown> | undefined;
    if (tr && tr.selected === true && tr.content) {
      return tr.content;
    }
  }
  return data;
}

function collectYouTubeVideosFromInitialData(
  data: unknown,
  mediaInterface: MediaInterface,
  channelHandle: string
): { items: VideoItem[]; filteredCount: number } {
  const results: VideoItem[] = [];
  const seen = new Set<string>();
  let filteredCount = 0;

  const walkRoot = getSelectedYouTubeChannelTabContent(data);

  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const el of node) walk(el);
      return;
    }

    const rec = node as Record<string, unknown>;

    // Skip ad / promoted containers entirely
    if (
      rec.adSlotRenderer ||
      rec.promotedVideoRenderer ||
      rec.inFeedAdLayoutRenderer ||
      rec.displayAdRenderer ||
      rec.promotedSparklesWebRenderer
    ) {
      filteredCount++;
      return;
    }

    // Standard long-form videoRenderer
    if (rec.videoRenderer && typeof rec.videoRenderer === 'object') {
      const vr = rec.videoRenderer as Record<string, unknown>;
      const videoId = typeof vr.videoId === 'string' ? vr.videoId : '';
      if (videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId) && !seen.has(videoId)) {
        const { labels, isMembersOnly } = extractYouTubeBadgeLabels(vr);
        const qualification = qualifyYouTubeItem({
          url: `https://www.youtube.com/watch?v=${videoId}`,
          mediaInterface: 'long',
          inChannelGrid: true,
          isMembersOnly,
          badgeTexts: labels,
          cleanQuery: true,
        });

        if (!qualification.allowed) {
          filteredCount++;
        } else {
          seen.add(videoId);
          const titleObj = vr.title as { runs?: Array<{ text?: string }>; simpleText?: string } | undefined;
          const title =
            titleObj?.runs?.map((r) => r.text ?? '').join('') ||
            titleObj?.simpleText ||
            `YouTube Video ${videoId}`;

          const viewObj = vr.viewCountText as { simpleText?: string; runs?: Array<{ text?: string }> } | undefined;
          const viewText =
            viewObj?.simpleText ||
            viewObj?.runs?.map((r) => r.text ?? '').join('') ||
            '0 views';

          const pubObj = vr.publishedTimeText as { simpleText?: string } | undefined;
          const pubText = pubObj?.simpleText || '';

          const lenObj = vr.lengthText as { simpleText?: string } | undefined;
          const lenText = lenObj?.simpleText || '';

          results.push({
            id: videoId,
            platform: 'youtube',
            mediaInterface: 'long',
            title: title.trim(),
            url: qualification.canonicalUrl,
            views: parseViewCount(viewText),
            viewsLabel: viewText,
            publishedAt: pubText ? parseRelativeDateToIso(pubText) : new Date().toISOString().slice(0, 10),
            publishedLabel: pubText || 'Recent',
            durationSec: parseDurationString(lenText),
            durationLabel: lenText || undefined,
            channelHandle,
            feedIndex: results.length,
          });
        }
      }
    }

    // Shorts lockup view model (newer YouTube Shorts DOM JSON)
    if (rec.shortsLockupViewModel && typeof rec.shortsLockupViewModel === 'object') {
      const sm = rec.shortsLockupViewModel as Record<string, unknown>;
      const onTap = sm.onTap as { innertubeCommand?: { reelWatchEndpoint?: { videoId?: string } } } | undefined;
      const entityId = typeof sm.entityId === 'string' ? sm.entityId : '';
      const idFromEntity = entityId.replace(/^shorts-shelf-item-/, '');
      const videoId = onTap?.innertubeCommand?.reelWatchEndpoint?.videoId || idFromEntity;

      if (videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId) && !seen.has(videoId)) {
        const accessText = typeof sm.accessibilityText === 'string' ? sm.accessibilityText : '';
        const qualification = qualifyYouTubeItem({
          url: `https://www.youtube.com/shorts/${videoId}`,
          mediaInterface: 'shorts',
          inChannelGrid: true,
          badgeTexts: accessText ? [accessText] : [],
        });

        if (!qualification.allowed) {
          filteredCount++;
        } else {
          seen.add(videoId);
          const overlayMeta = sm.overlayMetadata as {
            primaryText?: { content?: string };
            secondaryText?: { content?: string };
          } | undefined;
          const title =
            overlayMeta?.primaryText?.content ||
            (accessText ? accessText.split(',')[0] : '') ||
            `YouTube Short ${videoId}`;
          const viewText = overlayMeta?.secondaryText?.content || '0 views';

          results.push({
            id: videoId,
            platform: 'youtube',
            mediaInterface: 'shorts',
            title: title.trim(),
            url: qualification.canonicalUrl,
            views: parseViewCount(viewText),
            viewsLabel: viewText,
            publishedAt: new Date(Date.now() - results.length * 86_400_000).toISOString().slice(0, 10),
            publishedLabel: `Feed #${results.length + 1}`,
            durationSec: 45,
            durationLabel: 'Short',
            channelHandle,
            feedIndex: results.length,
          });
        }
      }
    }

    // Legacy reelItemRenderer for Shorts
    if (rec.reelItemRenderer && typeof rec.reelItemRenderer === 'object') {
      const rr = rec.reelItemRenderer as Record<string, unknown>;
      const videoId = typeof rr.videoId === 'string' ? rr.videoId : '';
      if (videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId) && !seen.has(videoId)) {
        const { labels, isMembersOnly } = extractYouTubeBadgeLabels(rr);
        const qualification = qualifyYouTubeItem({
          url: `https://www.youtube.com/shorts/${videoId}`,
          mediaInterface: 'shorts',
          inChannelGrid: true,
          isMembersOnly,
          badgeTexts: labels,
        });

        if (!qualification.allowed) {
          filteredCount++;
        } else {
          seen.add(videoId);
          const headlineObj = rr.headline as { simpleText?: string } | undefined;
          const viewObj = rr.viewCountText as { simpleText?: string } | undefined;
          const viewText = viewObj?.simpleText || '0 views';

          results.push({
            id: videoId,
            platform: 'youtube',
            mediaInterface: 'shorts',
            title: (headlineObj?.simpleText || `YouTube Short ${videoId}`).trim(),
            url: qualification.canonicalUrl,
            views: parseViewCount(viewText),
            viewsLabel: viewText,
            publishedAt: new Date(Date.now() - results.length * 86_400_000).toISOString().slice(0, 10),
            publishedLabel: `Feed #${results.length + 1}`,
            durationSec: 45,
            durationLabel: 'Short',
            channelHandle,
            feedIndex: results.length,
          });
        }
      }
    }

    for (const val of Object.values(rec)) {
      walk(val);
    }
  };

  walk(walkRoot);

  // Filter strictly to requested interface
  return {
    items: results.filter((item) => item.mediaInterface === mediaInterface),
    filteredCount,
  };
}

function collectTikTokVideosFromHtml(
  html: string,
  channelHandle: string
): { items: VideoItem[]; filteredCount: number } {
  const rehydrationMatch = html.match(
    /<script[^>]*id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/
  );
  if (!rehydrationMatch) return { items: [], filteredCount: 0 };

  try {
    const json = JSON.parse(rehydrationMatch[1]) as Record<string, unknown>;
    const items: VideoItem[] = [];
    const seen = new Set<string>();
    const cleanHandle = channelHandle.replace(/^@/, '');
    let filteredCount = 0;

    const walk = (node: unknown) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) {
        for (const el of node) walk(el);
        return;
      }

      const rec = node as Record<string, unknown>;
      if (
        typeof rec.id === 'string' &&
        /^\d{15,22}$/.test(rec.id) &&
        rec.stats &&
        typeof rec.stats === 'object'
      ) {
        if (!seen.has(rec.id)) {
          const authorObj = rec.author as Record<string, unknown> | undefined;
          const authorUniqueId =
            typeof authorObj?.uniqueId === 'string'
              ? authorObj.uniqueId
              : typeof rec.author === 'string'
                ? rec.author
                : undefined;

          const candidateHandle = authorUniqueId || cleanHandle;
          const qualification = qualifyTikTokItem({
            url: `https://www.tiktok.com/@${candidateHandle}/video/${rec.id}`,
            activeProfileHandle: `@${cleanHandle}`,
            authorHandle: authorUniqueId,
            inProfileGrid: true,
            isAd: Boolean(rec.isAd || rec.adAuthorization),
            isPrivate: Boolean(rec.privateItem || rec.secret),
            isFriendsOnly: Boolean(rec.isFriendsOnly),
            isSubscriberOnly: Boolean(rec.isSubOnly || rec.subOnly),
            isPhotoCarousel: Boolean(rec.imagePost),
            isPinned: Boolean(rec.isPinnedItem),
          });

          if (!qualification.allowed) {
            filteredCount++;
          } else {
            seen.add(rec.id);
            const stats = rec.stats as Record<string, unknown>;
            const playCount = Number(stats.playCount ?? 0);
            const videoMeta = rec.video as Record<string, unknown> | undefined;
            const duration = Number(videoMeta?.duration ?? 30);
            const createTime = Number(rec.createTime ?? 0);
            const desc =
              typeof rec.desc === 'string' && rec.desc.trim()
                ? rec.desc.trim()
                : `TikTok Video ${rec.id}`;

            items.push({
              id: rec.id,
              platform: 'tiktok',
              mediaInterface: duration >= 60 ? 'long' : 'shorts',
              title: desc.slice(0, 140),
              url: qualification.canonicalUrl,
              views: Number.isFinite(playCount) ? playCount : 0,
              publishedAt:
                createTime > 0
                  ? new Date(createTime * 1000).toISOString().slice(0, 10)
                  : new Date().toISOString().slice(0, 10),
              durationSec: Number.isFinite(duration) ? duration : 30,
              channelHandle: `@${cleanHandle}`,
              feedIndex: items.length,
            });
          }
        }
      }

      for (const val of Object.values(rec)) {
        walk(val);
      }
    };

    walk(json);
    return { items, filteredCount };
  } catch {
    return { items: [], filteredCount: 0 };
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/extension.zip', (_req, res) => {
    const files = generateExtensionFiles(DEFAULT_EXTENSION_CONFIG);
    const zipBytes = buildZip(files.map((f) => ({ path: f.path, content: f.content })));
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="linksieve-chrome-extension.zip"'
    );
    res.setHeader('Cache-Control', 'no-store');
    res.send(Buffer.from(zipBytes));
  });

  app.get('/api/project.zip', (_req, res) => {
    const rootDir = path.resolve(process.cwd());
    const excludedDirs = new Set([
      'node_modules',
      'dist',
      'build',
      'coverage',
      '.git',
      '.aistudio',
      '.playwright-cli',
    ]);
    const files: Array<{ path: string; content: Uint8Array }> = [];
    const MAX_TOTAL_BYTES = 25 * 1024 * 1024;
    let totalBytes = 0;

    const walkDir = (dir: string) => {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isSymbolicLink()) continue;
        const name = entry.name;
        const fullPath = path.join(dir, name);
        const relPath = path.relative(rootDir, fullPath).split(path.sep).join('/');

        if (entry.isDirectory()) {
          if (excludedDirs.has(name)) continue;
          if (relPath === 'public/assets/aistudio') continue;
          walkDir(fullPath);
          continue;
        }

        if (!entry.isFile()) continue;
        if (name === '.DS_Store' || name.endsWith('.log')) continue;
        if (name.startsWith('.env') && name !== '.env.example') continue;

        const stat = fs.statSync(fullPath);
        totalBytes += stat.size;
        if (totalBytes > MAX_TOTAL_BYTES) {
          throw new Error('Project archive exceeds maximum allowed size.');
        }

        files.push({
          path: relPath,
          content: new Uint8Array(fs.readFileSync(fullPath)),
        });
      }
    };

    try {
      walkDir(rootDir);
      files.sort((a, b) => a.path.localeCompare(b.path));
      const zipBytes = buildZip(files);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="linksieve-github-ready.zip"'
      );
      res.setHeader('Cache-Control', 'no-store');
      res.send(Buffer.from(zipBytes));
    } catch {
      res.status(500).json({ ok: false, error: 'Could not build project archive.' });
    }
  });

  app.post('/api/extract', async (req, res) => {
    const body = req.body as {
      url?: unknown;
      platform?: unknown;
      mediaInterface?: unknown;
      sortOrder?: unknown;
      count?: unknown;
    };

    const rawUrl = typeof body.url === 'string' ? body.url : '';
    const platform: Platform = body.platform === 'tiktok' ? 'tiktok' : 'youtube';
    const mediaInterface: MediaInterface = body.mediaInterface === 'shorts' ? 'shorts' : 'long';
    const sortOrder: SortOrder =
      body.sortOrder === 'popular' || body.sortOrder === 'oldest' ? body.sortOrder : 'latest';
    const count =
      body.count === null || body.count === undefined || body.count === ''
        ? null
        : normalizeCount(Number(body.count));

    const validated = validateAndNormalizeSourceUrl(rawUrl, platform, mediaInterface);
    if (!validated.ok) {
      res.status(400).json({ ok: false, error: validated.error });
      return;
    }

    // Build exact tab URL matching the requested interface
    let fetchUrl = validated.normalizedUrl;
    if (validated.platform === 'youtube') {
      const tab = mediaInterface === 'shorts' ? 'shorts' : 'videos';
      fetchUrl = validated.normalizedUrl.replace(/\/(videos|shorts)$/, `/${tab}`);
    }

    const fetched = await safeFetchPublicHtml(fetchUrl);
    if (!fetched.ok) {
      res.status(502).json({
        ok: false,
        error: fetched.error,
        suggestion:
          'You can still load any Sample Channel below or download the Chrome Extension to extract directly inside your browser tab.',
      });
      return;
    }

    let extractedVideos: VideoItem[] = [];
    let filteredCount = 0;

    if (validated.platform === 'youtube') {
      const initialData =
        extractBalancedJson(fetched.html, 'var ytInitialData =') ||
        extractBalancedJson(fetched.html, 'window["ytInitialData"] =') ||
        extractBalancedJson(fetched.html, 'ytInitialData =');

      if (!initialData) {
        res.status(422).json({
          ok: false,
          error: 'Could not locate channel video data on that YouTube page. Verify the handle exists and has public uploads.',
        });
        return;
      }

      const collected = collectYouTubeVideosFromInitialData(
        initialData,
        mediaInterface,
        validated.handleOrPath
      );
      extractedVideos = collected.items;
      filteredCount = collected.filteredCount;
    } else {
      const collected = collectTikTokVideosFromHtml(fetched.html, validated.handleOrPath);
      extractedVideos = collected.items;
      filteredCount = collected.filteredCount;
      if (extractedVideos.length === 0) {
        res.status(422).json({
          ok: false,
          liveBlocked: true,
          error:
            'TikTok requires an active browser session to list profile videos (datacenter requests are rate-limited). Install the generated Chrome Extension to fetch live TikTok links directly from your open tab, or test with the Khaby Lame sample profile.',
        });
        return;
      }
    }

    const { items, totalMatchedBeforeLimit } = selectAndSortVideos(extractedVideos, {
      platform: validated.platform,
      mediaInterface,
      sortOrder,
      count,
    });

    res.json({
      ok: true,
      items,
      totalMatchedBeforeLimit,
      filteredCount,
      sourceMode: 'live',
      sourceLabel: validated.handleOrPath,
      resolvedUrl: fetchUrl,
      note:
        extractedVideos.length < (count ?? 0)
          ? `YouTube initial page returned ${extractedVideos.length} public items. Use the Chrome Extension to auto-scroll for larger counts.`
          : undefined,
    });
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LinkSieve server running on http://localhost:${PORT}`);
  });
}

startServer();
