import type { MediaInterface } from '../types/extractor';

export type RejectionReason =
  | 'invalid-url'
  | 'photo-carousel'
  | 'wrong-creator'
  | 'outside-grid'
  | 'ad-or-sponsored'
  | 'private-or-restricted'
  | 'members-only'
  | 'wrong-interface';

export type QualificationResult =
  | { allowed: true; canonicalUrl: string }
  | { allowed: false; reason: RejectionReason };

export interface TikTokCandidate {
  url: string;
  activeProfileHandle: string;
  authorHandle?: string;
  inProfileGrid?: boolean;
  isAd?: boolean;
  isSponsored?: boolean;
  isPrivate?: boolean;
  isFriendsOnly?: boolean;
  isSubscriberOnly?: boolean;
  isPhotoCarousel?: boolean;
  isPinned?: boolean;
  badgeTexts?: string[];
}

export interface YouTubeCandidate {
  url: string;
  mediaInterface: MediaInterface;
  inChannelGrid?: boolean;
  isAd?: boolean;
  isMembersOnly?: boolean;
  badgeTexts?: string[];
  cleanQuery?: boolean;
}

const AD_BADGE_PATTERN =
  /^(ad|ads|sponsored|promoted|paid partnership|promotional content)$/i;
const AD_SUBSTRING_PATTERN =
  /\b(sponsored|paid partnership|promotional content)\b/i;

const PRIVATE_BADGE_PATTERN =
  /^(private|friends|friends only|only you|subscribers only|sub-only|followers only|locked)$/i;
const PRIVATE_SUBSTRING_PATTERN =
  /\b(private video|friends only|subscribers only|sub-only|only you)\b/i;

const MEMBERS_ONLY_PATTERN = /\b(members only|members first)\b/i;

/**
 * Extracts the normalized @handle from a TikTok profile URL or pathname.
 * Rejects non-profile routes such as /foryou, /following, /explore, /search, /live.
 */
export function extractTikTokProfileHandle(urlOrPath: string): string | null {
  const trimmed = urlOrPath.trim();
  if (!trimmed) return null;

  let pathname = trimmed;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      pathname = parsed.pathname;
    } catch {
      return null;
    }
  }

  const match = pathname.match(/^\/(@[a-zA-Z0-9._-]{2,64})(?:\/|$)/);
  if (!match) return null;
  return match[1].toLowerCase();
}

/**
 * Qualifies a TikTok video candidate strictly against the active profile:
 * - Must belong to the profile's own video grid (when grid flag is provided)
 * - Must be a canonical /video/<id> URL matching activeProfileHandle (rejects reposts, other creators, and /photo/ carousels)
 * - Rejects ads/sponsored/promoted cards and private/friends-only/subscriber-only posts
 * - Always keeps pinned videos in place
 */
export function qualifyTikTokItem(candidate: TikTokCandidate): QualificationResult {
  if (candidate.inProfileGrid === false) {
    return { allowed: false, reason: 'outside-grid' };
  }

  const activeHandle = candidate.activeProfileHandle.trim().toLowerCase().replace(/^@?/, '@');
  if (activeHandle.length < 3) {
    return { allowed: false, reason: 'wrong-creator' };
  }

  if (candidate.isPhotoCarousel) {
    return { allowed: false, reason: 'photo-carousel' };
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate.url, 'https://www.tiktok.com');
  } catch {
    return { allowed: false, reason: 'invalid-url' };
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== 'tiktok.com' && host !== 'www.tiktok.com' && host !== 'm.tiktok.com') {
    return { allowed: false, reason: 'invalid-url' };
  }

  // Reject photo carousel URLs explicitly
  if (/^\/@[a-zA-Z0-9._-]+\/photo\//i.test(parsed.pathname)) {
    return { allowed: false, reason: 'photo-carousel' };
  }

  const videoMatch = parsed.pathname.match(/^\/(@[a-zA-Z0-9._-]+)\/video\/(\d{15,22})(?:\/|$)/);
  if (!videoMatch) {
    return { allowed: false, reason: 'invalid-url' };
  }

  const urlHandle = videoMatch[1].toLowerCase();
  const videoId = videoMatch[2];

  if (urlHandle !== activeHandle) {
    return { allowed: false, reason: 'wrong-creator' };
  }

  if (candidate.authorHandle) {
    const normalizedAuthor = candidate.authorHandle.trim().toLowerCase().replace(/^@?/, '@');
    if (normalizedAuthor !== activeHandle) {
      return { allowed: false, reason: 'wrong-creator' };
    }
  }

  const badges = (candidate.badgeTexts ?? [])
    .map((b) => b.trim())
    .filter(Boolean)
    // Explicitly ignore "Pinned" badges so pinned videos are always retained
    .filter((b) => !/^pinned$/i.test(b));

  if (
    candidate.isAd ||
    candidate.isSponsored ||
    badges.some((b) => AD_BADGE_PATTERN.test(b) || AD_SUBSTRING_PATTERN.test(b))
  ) {
    return { allowed: false, reason: 'ad-or-sponsored' };
  }

  if (
    candidate.isPrivate ||
    candidate.isFriendsOnly ||
    candidate.isSubscriberOnly ||
    badges.some((b) => PRIVATE_BADGE_PATTERN.test(b) || PRIVATE_SUBSTRING_PATTERN.test(b))
  ) {
    return { allowed: false, reason: 'private-or-restricted' };
  }

  // Preserve original casing of handle from URL or normalized lowercase canonical form
  return {
    allowed: true,
    canonicalUrl: `https://www.tiktok.com/${videoMatch[1]}/video/${videoId}`,
  };
}

/**
 * Qualifies a YouTube channel video candidate strictly:
 * - Must reside inside the active channel tab's primary video grid
 * - Excludes sponsored/ad slots and members-only videos
 * - Enforces /shorts/<id> for Shorts interface and /watch?v=<id> for Long Videos
 */
export function qualifyYouTubeItem(candidate: YouTubeCandidate): QualificationResult {
  if (candidate.inChannelGrid === false) {
    return { allowed: false, reason: 'outside-grid' };
  }

  const badges = (candidate.badgeTexts ?? []).map((b) => b.trim()).filter(Boolean);

  if (
    candidate.isAd ||
    badges.some((b) => AD_BADGE_PATTERN.test(b) || AD_SUBSTRING_PATTERN.test(b))
  ) {
    return { allowed: false, reason: 'ad-or-sponsored' };
  }

  if (
    candidate.isMembersOnly ||
    badges.some((b) => MEMBERS_ONLY_PATTERN.test(b))
  ) {
    return { allowed: false, reason: 'members-only' };
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate.url, 'https://www.youtube.com');
  } catch {
    return { allowed: false, reason: 'invalid-url' };
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== 'youtube.com' && host !== 'www.youtube.com' && host !== 'm.youtube.com') {
    return { allowed: false, reason: 'invalid-url' };
  }

  if (candidate.mediaInterface === 'shorts') {
    const match = parsed.pathname.match(/^\/shorts\/([a-zA-Z0-9_-]{11})(?:\/|$)/);
    if (!match) {
      return { allowed: false, reason: 'wrong-interface' };
    }
    return {
      allowed: true,
      canonicalUrl: `https://www.youtube.com/shorts/${match[1]}`,
    };
  }

  if (parsed.pathname !== '/watch') {
    return { allowed: false, reason: 'wrong-interface' };
  }
  const id = parsed.searchParams.get('v');
  if (!id || !/^[a-zA-Z0-9_-]{11}$/.test(id)) {
    return { allowed: false, reason: 'invalid-url' };
  }

  return {
    allowed: true,
    canonicalUrl:
      candidate.cleanQuery === false
        ? parsed.toString()
        : `https://www.youtube.com/watch?v=${id}`,
  };
}
