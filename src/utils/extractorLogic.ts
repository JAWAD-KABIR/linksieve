import type {
  ExportFormat,
  ExtractionQuery,
  MediaInterface,
  Platform,
  RankedVideoItem,
  SortOrder,
  VideoItem,
} from '../types/extractor';

const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
]);

const ALLOWED_TIKTOK_HOSTS = new Set([
  'tiktok.com',
  'www.tiktok.com',
  'm.tiktok.com',
]);

export interface NormalizedSourceResult {
  ok: true;
  platform: Platform;
  mediaInterface: MediaInterface;
  normalizedUrl: string;
  handleOrPath: string;
}

export interface NormalizedSourceError {
  ok: false;
  error: string;
}

/**
 * Validates and normalizes user-supplied channel URLs or @handles against a strict
 * YouTube/TikTok allowlist. Blocks non-HTTPS URLs, private/loopback/IP hosts,
 * embedded credentials, and non-allowlisted domains.
 */
export function validateAndNormalizeSourceUrl(
  rawInput: string,
  preferredPlatform: Platform,
  preferredInterface: MediaInterface
): NormalizedSourceResult | NormalizedSourceError {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: 'Enter a YouTube channel URL, TikTok profile URL, or @handle.',
    };
  }

  // Block dangerous schemes immediately
  if (/^(javascript|data|file|ftp|vbscript):/i.test(trimmed)) {
    return {
      ok: false,
      error: 'Only public YouTube and TikTok HTTPS links or @handles are supported.',
    };
  }

  // Support shorthand @handle inputs (e.g. "@veritasium" or "@khaby.lame")
  if (trimmed.startsWith('@')) {
    const cleanHandle = trimmed.slice(1).replace(/\/+$/, '');
    if (!/^[a-zA-Z0-9._-]{2,64}$/.test(cleanHandle)) {
      return {
        ok: false,
        error: 'Handle may only contain letters, numbers, dots, hyphens, and underscores.',
      };
    }

    if (preferredPlatform === 'youtube') {
      const tab = preferredInterface === 'shorts' ? 'shorts' : 'videos';
      return {
        ok: true,
        platform: 'youtube',
        mediaInterface: preferredInterface,
        normalizedUrl: `https://www.youtube.com/@${cleanHandle}/${tab}`,
        handleOrPath: `@${cleanHandle}`,
      };
    }

    return {
      ok: true,
      platform: 'tiktok',
      mediaInterface: preferredInterface,
      normalizedUrl: `https://www.tiktok.com/@${cleanHandle}`,
      handleOrPath: `@${cleanHandle}`,
    };
  }

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(withProtocol);
  } catch {
    return {
      ok: false,
      error: 'Invalid URL format. Example: https://www.youtube.com/@mkbhd/videos',
    };
  }

  if (parsed.protocol !== 'https:') {
    return {
      ok: false,
      error: 'Only secure https:// URLs are allowed.',
    };
  }

  if (parsed.username || parsed.password) {
    return {
      ok: false,
      error: 'URLs with embedded credentials are not allowed.',
    };
  }

  if (parsed.port && parsed.port !== '443') {
    return {
      ok: false,
      error: 'Non-standard ports are not allowed.',
    };
  }

  const host = parsed.hostname.toLowerCase();

  // Reject IP literals and localhost explicitly
  if (
    host === 'localhost' ||
    host.endsWith('.local') ||
    /^\d{1,3}(\.\d{1,3}){3}$/.test(host) ||
    host.includes(':')
  ) {
    return {
      ok: false,
      error: 'Only public youtube.com and tiktok.com domains are allowed.',
    };
  }

  if (ALLOWED_YOUTUBE_HOSTS.has(host)) {
    const pathParts = parsed.pathname.split('/').filter(Boolean);
    if (pathParts.length === 0) {
      return {
        ok: false,
        error: 'Include a YouTube channel handle or path (for example /@veritasium/videos).',
      };
    }

    // Detect if URL explicitly targets /shorts or /videos
    const lastSeg = pathParts[pathParts.length - 1]?.toLowerCase();
    let detectedInterface: MediaInterface = preferredInterface;
    let baseParts = [...pathParts];

    if (lastSeg === 'shorts') {
      detectedInterface = 'shorts';
      baseParts = pathParts.slice(0, -1);
    } else if (lastSeg === 'videos' || lastSeg === 'featured' || lastSeg === 'streams') {
      detectedInterface = lastSeg === 'videos' ? 'long' : preferredInterface;
      baseParts = pathParts.slice(0, -1);
    }

    // Allow /@handle, /channel/UC..., /c/name, /user/name
    const first = baseParts[0];
    const isValidChannelPrefix =
      first &&
      (first.startsWith('@') ||
        first === 'channel' ||
        first === 'c' ||
        first === 'user');

    if (!isValidChannelPrefix) {
      return {
        ok: false,
        error: 'Provide a YouTube channel URL (/@handle, /channel/ID, or /c/name), not a single video link.',
      };
    }

    // If user explicitly switched interface in controls vs URL, use preferredInterface
    // unless caller wants URL detection; we use preferredInterface when building tab URL
    const tab = preferredInterface === 'shorts' ? 'shorts' : 'videos';
    const cleanBasePath = baseParts.map((s) => encodeURIComponent(decodeURIComponent(s))).join('/');
    return {
      ok: true,
      platform: 'youtube',
      mediaInterface: detectedInterface,
      normalizedUrl: `https://www.youtube.com/${cleanBasePath}/${tab}`,
      handleOrPath: decodeURIComponent(baseParts.join('/')),
    };
  }

  if (ALLOWED_TIKTOK_HOSTS.has(host)) {
    const pathParts = parsed.pathname.split('/').filter(Boolean);
    const first = pathParts[0];
    if (!first || !first.startsWith('@') || first.length < 3) {
      return {
        ok: false,
        error: 'Provide a TikTok profile URL with a creator handle (for example https://www.tiktok.com/@khaby.lame).',
      };
    }

    const handle = first.slice(1);
    if (!/^[a-zA-Z0-9._-]{2,64}$/.test(handle)) {
      return {
        ok: false,
        error: 'Invalid TikTok creator handle.',
      };
    }

    return {
      ok: true,
      platform: 'tiktok',
      mediaInterface: preferredInterface,
      normalizedUrl: `https://www.tiktok.com/@${handle}`,
      handleOrPath: `@${handle}`,
    };
  }

  return {
    ok: false,
    error: 'Only youtube.com and tiktok.com channel/profile URLs are supported.',
  };
}

/**
 * Ensures rendered video links only point to safe canonical YouTube or TikTok HTTPS URLs.
 */
export function isSafeVideoUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_YOUTUBE_HOSTS.has(host) || ALLOWED_TIKTOK_HOSTS.has(host);
  } catch {
    return false;
  }
}

/**
 * Parses human-readable view strings ("14.2M views", "845K", "1,204,900") into numeric integers.
 */
export function parseViewCount(raw: string | number | undefined | null): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.max(0, Math.round(raw));
  }
  if (!raw || typeof raw !== 'string') return 0;

  const cleaned = raw.trim().toLowerCase().replace(/views?/g, '').replace(/,/g, '').trim();
  const match = cleaned.match(/^([\d.]+)\s*([kmb])?$/i);
  if (!match) {
    const digits = cleaned.replace(/[^\d]/g, '');
    return digits ? Number.parseInt(digits, 10) : 0;
  }

  const num = Number.parseFloat(match[1]);
  if (!Number.isFinite(num)) return 0;

  const suffix = (match[2] || '').toLowerCase();
  if (suffix === 'b') return Math.round(num * 1_000_000_000);
  if (suffix === 'm') return Math.round(num * 1_000_000);
  if (suffix === 'k') return Math.round(num * 1_000);
  return Math.round(num);
}

/**
 * Parses relative YouTube/TikTok time labels ("2 days ago", "3 months ago", "1 year ago")
 * into an approximate epoch timestamp relative to `nowMs`.
 */
export function parseRelativeDateToIso(label: string, nowMs = Date.now()): string {
  const clean = label.trim().toLowerCase();
  const match = clean.match(/(\d+)\s+(second|minute|hour|day|week|month|year)s?\s+ago/);
  if (!match) {
    // Check if already parseable date
    const parsed = Date.parse(label);
    if (!Number.isNaN(parsed)) {
      return new Date(parsed).toISOString().slice(0, 10);
    }
    return new Date(nowMs).toISOString().slice(0, 10);
  }

  const amount = Number.parseInt(match[1], 10);
  const unit = match[2];
  const dayMs = 86_400_000;
  const multipliers: Record<string, number> = {
    second: 1000,
    minute: 60_000,
    hour: 3_600_000,
    day: dayMs,
    week: dayMs * 7,
    month: dayMs * 30,
    year: dayMs * 365,
  };

  const delta = amount * (multipliers[unit] ?? dayMs);
  return new Date(Math.max(0, nowMs - delta)).toISOString().slice(0, 10);
}

/**
 * Clamps count to a valid positive integer [1, 500] or returns null for "All".
 */
export function normalizeCount(count: number | null | undefined): number | null {
  if (count === null || count === undefined) return null;
  if (!Number.isFinite(count)) return 10;
  const rounded = Math.floor(count);
  if (rounded < 1) return 1;
  if (rounded > 500) return 500;
  return rounded;
}

/**
 * Core deterministic extraction pipeline:
 * 1. Filters videos by platform and interface (Long Videos vs Shorts).
 * 2. Deduplicates by canonical URL.
 * 3. Sorts strictly in requested order:
 *    - popular: highest views -> lowest views
 *    - latest: newest publish date -> oldest publish date
 *    - oldest: oldest publish date -> newest publish date
 * 4. Takes exact first N links from top towards last (`slice(0, count)`).
 * 5. Assigns 1-based rank (#1 .. #N).
 */
export function selectAndSortVideos(
  videos: VideoItem[],
  query: ExtractionQuery
): { items: RankedVideoItem[]; totalMatchedBeforeLimit: number } {
  // Filter by platform and media interface
  const filtered = videos.filter((v) => {
    if (v.platform !== query.platform) return false;
    return v.mediaInterface === query.mediaInterface;
  });

  // Deduplicate by canonical URL preserving first occurrence
  const seen = new Set<string>();
  const unique: VideoItem[] = [];
  for (const item of filtered) {
    if (!seen.has(item.url)) {
      seen.add(item.url);
      unique.push(item);
    }
  }

  // Sort strictly based on requested order
  const sorted = [...unique].sort((a, b) => compareVideos(a, b, query.sortOrder));

  const limit = normalizeCount(query.count);
  const sliced = limit === null ? sorted : sorted.slice(0, limit);

  const ranked: RankedVideoItem[] = sliced.map((item, idx) => ({
    ...item,
    rank: idx + 1,
  }));

  return {
    items: ranked,
    totalMatchedBeforeLimit: sorted.length,
  };
}

function compareVideos(a: VideoItem, b: VideoItem, sortOrder: SortOrder): number {
  const timeA = Date.parse(a.publishedAt) || 0;
  const timeB = Date.parse(b.publishedAt) || 0;

  if (sortOrder === 'popular') {
    if (b.views !== a.views) return b.views - a.views;
    if (timeB !== timeA) return timeB - timeA;
    return (a.feedIndex ?? 0) - (b.feedIndex ?? 0);
  }

  if (sortOrder === 'oldest') {
    if (timeA !== timeB) return timeA - timeB;
    if (a.feedIndex !== undefined && b.feedIndex !== undefined && a.feedIndex !== b.feedIndex) {
      return b.feedIndex - a.feedIndex;
    }
    return a.id.localeCompare(b.id);
  }

  // latest (default): newest first towards oldest
  if (timeB !== timeA) return timeB - timeA;
  if (a.feedIndex !== undefined && b.feedIndex !== undefined && a.feedIndex !== b.feedIndex) {
    return a.feedIndex - b.feedIndex;
  }
  return a.id.localeCompare(b.id);
}

/**
 * Formats extracted ranked links into a copy-ready text string in the selected format.
 */
export function formatLinksList(
  items: RankedVideoItem[],
  format: ExportFormat
): string {
  if (items.length === 0) return '';

  switch (format) {
    case 'urls':
      return items.map((item) => item.url).join('\n');

    case 'numbered':
      return items.map((item) => `${item.rank}. ${item.url}`).join('\n');

    case 'markdown':
      return items
        .map((item) => {
          const safeTitle = item.title.replace(/\[/g, '\\[').replace(/\]/g, '\\]');
          return `${item.rank}. [${safeTitle}](${item.url}) — ${formatViews(item.views)} views`;
        })
        .join('\n');

    case 'csv': {
      const header = 'rank,title,url,views,published_date,duration,interface';
      const rows = items.map((item) =>
        [
          String(item.rank),
          csvEscape(item.title),
          csvEscape(item.url),
          String(item.views),
          csvEscape(item.publishedAt),
          csvEscape(item.durationLabel || formatDuration(item.durationSec)),
          csvEscape(item.mediaInterface),
        ].join(',')
      );
      return [header, ...rows].join('\n');
    }

    case 'json':
      return JSON.stringify(
        items.map((item) => ({
          rank: item.rank,
          title: item.title,
          url: item.url,
          views: item.views,
          publishedAt: item.publishedAt,
          duration: item.durationLabel || formatDuration(item.durationSec),
          platform: item.platform,
          interface: item.mediaInterface,
        })),
        null,
        2
      );
  }
}

function csvEscape(value: string): string {
  const safe = value.replace(/\r?\n/g, ' ');
  if (/[",]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function formatViews(views: number): string {
  if (views >= 1_000_000_000) {
    return `${(views / 1_000_000_000).toFixed(views >= 10_000_000_000 ? 0 : 1)}B`;
  }
  if (views >= 1_000_000) {
    return `${(views / 1_000_000).toFixed(views >= 100_000_000 ? 0 : 1)}M`;
  }
  if (views >= 1_000) {
    return `${(views / 1_000).toFixed(views >= 100_000 ? 0 : 1)}K`;
  }
  return String(views);
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function describeSortDirection(sortOrder: SortOrder): string {
  switch (sortOrder) {
    case 'popular':
      return 'Most popular first → least popular';
    case 'latest':
      return 'Newest uploads first → older';
    case 'oldest':
      return 'Oldest uploads first → newer';
  }
}
