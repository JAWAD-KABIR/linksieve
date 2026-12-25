import React from 'react';
import { Minus, Plus, RefreshCw } from 'lucide-react';
import type { MediaInterface, Platform, SampleChannel, SortOrder } from '../types/extractor';
import { describeSortDirection } from '../utils/extractorLogic';

interface ExtensionPopupPanelProps {
  sourceMode: 'sample' | 'live';
  onSourceModeChange: (mode: 'sample' | 'live') => void;
  sampleChannels: SampleChannel[];
  selectedSampleId: string;
  onSelectSampleId: (id: string) => void;
  liveUrlInput: string;
  onLiveUrlInputChange: (val: string) => void;
  urlError: string | null;
  platform: Platform;
  onPlatformChange: (p: Platform) => void;
  mediaInterface: MediaInterface;
  onMediaInterfaceChange: (m: MediaInterface) => void;
  sortOrder: SortOrder;
  onSortOrderChange: (s: SortOrder) => void;
  count: number;
  onCountChange: (c: number) => void;
  fetchAll: boolean;
  onFetchAllChange: (v: boolean) => void;
  isLoading: boolean;
  onFetch: () => void;
}

const COUNT_PRESETS = [5, 10, 25, 50];

export function ExtensionPopupPanel({
  sourceMode,
  onSourceModeChange,
  sampleChannels,
  selectedSampleId,
  onSelectSampleId,
  liveUrlInput,
  onLiveUrlInputChange,
  urlError,
  platform,
  onPlatformChange,
  mediaInterface,
  onMediaInterfaceChange,
  sortOrder,
  onSortOrderChange,
  count,
  onCountChange,
  fetchAll,
  onFetchAllChange,
  isLoading,
  onFetch,
}: ExtensionPopupPanelProps) {
  const filteredSamples = sampleChannels.filter((c) => c.platform === platform);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onFetch();
  };

  const stepCount = (delta: number) => {
    if (fetchAll) {
      onFetchAllChange(false);
    }
    const next = Math.min(500, Math.max(1, count + delta));
    onCountChange(next);
  };

  return (
    <aside
      aria-label="Extension extraction controls"
      className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-5 h-fit"
    >
      <div className="pb-4 border-b border-slate-100">
        <h2 className="text-base font-semibold text-slate-900 tracking-tight">
          Extension Controls
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Configure platform, interface, sort order, and exact top-N count.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        {/* Source mode */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold text-slate-700">Source</span>
          <div
            className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg"
            role="group"
            aria-label="Extraction source mode"
          >
            <button
              type="button"
              onClick={() => onSourceModeChange('sample')}
              aria-pressed={sourceMode === 'sample'}
              className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                sourceMode === 'sample'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sample Channels
            </button>
            <button
              type="button"
              onClick={() => onSourceModeChange('live')}
              aria-pressed={sourceMode === 'live'}
              className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                sourceMode === 'live'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Live Channel URL
            </button>
          </div>
        </div>

        {/* Platform */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold text-slate-700">Platform</span>
          <div
            className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg"
            role="group"
            aria-label="Video platform"
          >
            <button
              type="button"
              onClick={() => onPlatformChange('youtube')}
              aria-pressed={platform === 'youtube'}
              className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                platform === 'youtube'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              YouTube
            </button>
            <button
              type="button"
              onClick={() => onPlatformChange('tiktok')}
              aria-pressed={platform === 'tiktok'}
              className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                platform === 'tiktok'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              TikTok
            </button>
          </div>
        </div>

        {/* Channel picker or Live URL input */}
        {sourceMode === 'sample' ? (
          <div className="flex flex-col gap-2">
            <label htmlFor="sample-channel-select" className="text-xs font-semibold text-slate-700">
              {platform === 'youtube' ? 'Sample YouTube channel' : 'Sample TikTok creator'}
            </label>
            <select
              id="sample-channel-select"
              value={selectedSampleId}
              onChange={(e) => onSelectSampleId(e.target.value)}
              className="w-full h-10 px-3 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
            >
              {filteredSamples.map((channel) => (
                <option key={channel.id} value={channel.id}>
                  {channel.name} ({channel.handle})
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <label htmlFor="live-url-input" className="text-xs font-semibold text-slate-700">
              {platform === 'youtube' ? 'YouTube channel URL or @handle' : 'TikTok profile URL or @handle'}
            </label>
            <input
              id="live-url-input"
              type="text"
              value={liveUrlInput}
              onChange={(e) => onLiveUrlInputChange(e.target.value)}
              placeholder={
                platform === 'youtube'
                  ? 'https://www.youtube.com/@veritasium/videos or @mkbhd'
                  : 'https://www.tiktok.com/@khaby.lame or @zachking'
              }
              aria-invalid={Boolean(urlError)}
              aria-describedby={urlError ? 'live-url-error' : 'live-url-hint'}
              className={`w-full h-10 px-3 text-sm text-slate-900 bg-white border rounded-lg font-mono focus:outline-none focus:ring-2 ${
                urlError
                  ? 'border-red-500 focus:border-red-600 focus:ring-red-500/15'
                  : 'border-slate-300 focus:border-slate-900 focus:ring-slate-900/10'
              }`}
            />
            {urlError ? (
              <p id="live-url-error" role="alert" className="text-xs text-red-600">
                {urlError}
              </p>
            ) : (
              <p id="live-url-hint" className="text-xs text-slate-500">
                Public HTTPS youtube.com or tiktok.com channel URLs only.
              </p>
            )}
          </div>
        )}

        {/* Video Interface */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold text-slate-700">Video interface</span>
          <div
            className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg"
            role="group"
            aria-label="Video interface"
          >
            <button
              type="button"
              onClick={() => onMediaInterfaceChange('long')}
              aria-pressed={mediaInterface === 'long'}
              className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                mediaInterface === 'long'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {platform === 'youtube' ? 'Long Videos' : 'Long-Form (60s+)'}
            </button>
            <button
              type="button"
              onClick={() => onMediaInterfaceChange('shorts')}
              aria-pressed={mediaInterface === 'shorts'}
              className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                mediaInterface === 'shorts'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {platform === 'youtube' ? 'Shorts' : 'Short Clips (<60s)'}
            </button>
          </div>
        </div>

        {/* Sort Order */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold text-slate-700">Sort order</span>
          <div
            className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg"
            role="group"
            aria-label="Sort order"
          >
            {(['latest', 'popular', 'oldest'] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => onSortOrderChange(option)}
                aria-pressed={sortOrder === option}
                className={`px-2.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 capitalize focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                  sortOrder === option
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-500">{describeSortDirection(sortOrder)}</p>
        </div>

        {/* Links Count (First towards Last) */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="links-count-input" className="text-xs font-semibold text-slate-700">
              Links count (first towards last)
            </label>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={fetchAll}
                onChange={(e) => onFetchAllChange(e.target.checked)}
                className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
              />
              <span>All</span>
            </label>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center border border-slate-300 rounded-lg overflow-hidden bg-white shrink-0">
              <button
                type="button"
                onClick={() => stepCount(-1)}
                aria-label="Decrease links count"
                disabled={fetchAll || count <= 1}
                className="w-8 h-10 flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40 transition-colors"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <input
                id="links-count-input"
                type="number"
                min={1}
                max={500}
                value={count}
                disabled={fetchAll}
                onChange={(e) => {
                  const val = Number.parseInt(e.target.value, 10);
                  if (Number.isFinite(val)) {
                    onCountChange(Math.min(500, Math.max(1, val)));
                  }
                }}
                className="w-12 h-10 text-center text-sm font-semibold font-mono tabular-nums text-slate-900 border-x border-slate-200 focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
              />
              <button
                type="button"
                onClick={() => stepCount(1)}
                aria-label="Increase links count"
                disabled={fetchAll || count >= 500}
                className="w-8 h-10 flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-1 flex-1">
              {COUNT_PRESETS.map((preset) => {
                const isActive = !fetchAll && count === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      onFetchAllChange(false);
                      onCountChange(preset);
                    }}
                    className={`flex-1 h-10 text-xs font-semibold font-mono tabular-nums rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
          </div>

          <p className="text-xs text-slate-500">
            {fetchAll
              ? `Collects all available links ordered by ${sortOrder}.`
              : `Takes the top ${count} ${count === 1 ? 'link' : 'links'} starting from #1 (${sortOrder}) downwards.`}
          </p>
        </div>

        {/* Submit CTA */}
        <button
          type="submit"
          disabled={isLoading}
          className="w-full h-11 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 active:bg-slate-950 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          <span>{isLoading ? 'Fetching Links...' : 'Fetch Links'}</span>
        </button>
      </form>
    </aside>
  );
}
