export type Platform = 'youtube' | 'tiktok';

export type MediaInterface = 'long' | 'shorts';

export type SortOrder = 'latest' | 'popular' | 'oldest';

export type ExportFormat = 'urls' | 'numbered' | 'markdown' | 'csv' | 'json';

export interface VideoItem {
  id: string;
  platform: Platform;
  mediaInterface: MediaInterface;
  title: string;
  url: string;
  views: number;
  viewsLabel?: string;
  publishedAt: string; // ISO date string YYYY-MM-DD or full ISO timestamp
  publishedLabel?: string;
  durationSec: number;
  durationLabel?: string;
  channelHandle: string;
  /** Original index when relative dates are ambiguous in live scraping */
  feedIndex?: number;
}

export interface RankedVideoItem extends VideoItem {
  rank: number;
}

export interface ExtractionQuery {
  platform: Platform;
  mediaInterface: MediaInterface;
  sortOrder: SortOrder;
  /** Positive integer count from first towards last, or null for all available links */
  count: number | null;
}

export interface ExtractionResult {
  items: RankedVideoItem[];
  totalMatchedBeforeLimit: number;
  filteredCount?: number;
  sourceMode: 'live' | 'sample';
  sourceLabel: string;
  resolvedUrl: string;
  note?: string;
}

export interface SampleChannel {
  id: string;
  platform: Platform;
  handle: string;
  name: string;
  subscribersLabel: string;
  channelUrl: string;
  videos: VideoItem[];
}

export interface ExtensionBuilderConfig {
  extensionName: string;
  defaultSortOrder: SortOrder;
  defaultCount: number;
  defaultFormat: ExportFormat;
  autoScrollDelayMs: number;
  maxScrollAttempts: number;
  includeQueryClean: boolean;
}

export interface GeneratedExtensionFile {
  path: string;
  language: 'json' | 'html' | 'css' | 'javascript' | 'text';
  description: string;
  content: string;
}
