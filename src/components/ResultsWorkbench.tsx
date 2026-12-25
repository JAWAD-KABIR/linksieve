import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, ExternalLink, Search } from 'lucide-react';
import type {
  ExportFormat,
  ExtractionResult,
  MediaInterface,
  Platform,
  SortOrder,
} from '../types/extractor';
import {
  describeSortDirection,
  formatDuration,
  formatLinksList,
  formatViews,
  isSafeVideoUrl,
} from '../utils/extractorLogic';

interface ResultsWorkbenchProps {
  result: ExtractionResult | null;
  platform: Platform;
  mediaInterface: MediaInterface;
  sortOrder: SortOrder;
  exportFormat: ExportFormat;
  onExportFormatChange: (format: ExportFormat) => void;
  isLoading: boolean;
  errorMessage: string | null;
  onUseSampleFallback?: () => void;
}

export function ResultsWorkbench({
  result,
  platform,
  mediaInterface,
  sortOrder,
  exportFormat,
  onExportFormatChange,
  isLoading,
  errorMessage,
  onUseSampleFallback,
}: ResultsWorkbenchProps) {
  const [viewMode, setViewMode] = useState<'table' | 'list'>('table');
  const [searchQuery, setSearchQuery] = useState('');
  const [excludedIds, setExcludedIds] = useState<Set<string>>(new Set());
  const [copiedBulk, setCopiedBulk] = useState(false);
  const [copiedRowId, setCopiedRowId] = useState<string | null>(null);

  const items = result?.items ?? [];

  // Reset excluded IDs when source/query results change
  const itemsSignature = items.map((i) => i.id).join(',');
  React.useEffect(() => {
    setExcludedIds(new Set());
  }, [itemsSignature]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.url.toLowerCase().includes(q)
    );
  }, [items, searchQuery]);

  const selectedItems = useMemo(
    () => filteredItems.filter((item) => !excludedIds.has(item.id)),
    [filteredItems, excludedIds]
  );

  const formattedOutput = useMemo(
    () => formatLinksList(selectedItems, exportFormat),
    [selectedItems, exportFormat]
  );

  const toggleItemSelection = (id: string) => {
    setExcludedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleAllVisible = () => {
    const allSelected = selectedItems.length === filteredItems.length && filteredItems.length > 0;
    if (allSelected) {
      setExcludedIds(new Set(filteredItems.map((i) => i.id)));
    } else {
      setExcludedIds(new Set());
    }
  };

  const handleCopyBulk = async () => {
    if (!formattedOutput) return;
    try {
      await navigator.clipboard.writeText(formattedOutput);
    } catch {
      const el = document.createElement('textarea');
      el.value = formattedOutput;
      el.setAttribute('readonly', '');
      el.style.position = 'absolute';
      el.style.left = '-9999px';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setCopiedBulk(true);
    window.setTimeout(() => setCopiedBulk(false), 2000);
  };

  const handleCopySingle = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Fallback ignored if clipboard blocked
    }
    setCopiedRowId(id);
    window.setTimeout(() => {
      setCopiedRowId((curr) => (curr === id ? null : curr));
    }, 1600);
  };

  const handleDownloadList = () => {
    if (!formattedOutput) return;
    const extMap: Record<ExportFormat, { ext: string; mime: string }> = {
      urls: { ext: 'txt', mime: 'text/plain;charset=utf-8' },
      numbered: { ext: 'txt', mime: 'text/plain;charset=utf-8' },
      markdown: { ext: 'md', mime: 'text/markdown;charset=utf-8' },
      csv: { ext: 'csv', mime: 'text/csv;charset=utf-8' },
      json: { ext: 'json', mime: 'application/json;charset=utf-8' },
    };
    const { ext, mime } = extMap[exportFormat];
    const blob = new Blob([formattedOutput], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const handleSlug = (result?.sourceLabel || platform).replace(/[^a-zA-Z0-9_-]/g, '');
    a.download = `${platform}-${handleSlug}-${mediaInterface}-${sortOrder}-${selectedItems.length}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const interfaceLabel =
    platform === 'youtube'
      ? mediaInterface === 'shorts'
        ? 'YouTube Shorts'
        : 'YouTube Long Videos'
      : mediaInterface === 'shorts'
        ? 'TikTok Short Clips'
        : 'TikTok Long-Form';

  return (
    <section
      aria-label="Extracted links output"
      className="bg-white border border-slate-200 rounded-xl flex flex-col min-w-0 overflow-hidden"
    >
      {/* Header summary */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900 tracking-tight truncate">
              Extracted Video Links
            </h2>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyBulk}
                disabled={selectedItems.length === 0 || isLoading}
                className="h-9 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
              >
                {copiedBulk ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>
                  {copiedBulk
                    ? `Copied ${selectedItems.length} ${selectedItems.length === 1 ? 'link' : 'links'}`
                    : `Copy ${selectedItems.length} ${selectedItems.length === 1 ? 'Link' : 'Links'}`}
                </span>
              </button>
              <button
                type="button"
                onClick={handleDownloadList}
                disabled={selectedItems.length === 0 || isLoading}
                aria-label="Download extracted list"
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            <span className="font-mono tabular-nums font-medium text-slate-700">
              {selectedItems.length} of {result?.totalMatchedBeforeLimit ?? 0} links
            </span>
            <span aria-hidden="true">·</span>
            <span>{interfaceLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{describeSortDirection(sortOrder)}</span>
            {result?.sourceLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-slate-700">{result.sourceLabel}</span>
              </>
            )}
            {result?.filteredCount !== undefined && result.filteredCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-slate-600">
                  {result.filteredCount} ad/restricted filtered
                </span>
              </>
            )}
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2 flex-wrap">
            <div
              className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
              role="tablist"
              aria-label="Output view mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'table'}
                onClick={() => setViewMode('table')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'table'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Table View
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'list'}
                onClick={() => setViewMode('list')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'list'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Copy-Ready List
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <label htmlFor="export-format-select" className="text-xs text-slate-500 sr-only">
                List format
              </label>
              <select
                id="export-format-select"
                value={exportFormat}
                onChange={(e) => onExportFormatChange(e.target.value as ExportFormat)}
                className="h-8 px-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
              >
                <option value="urls">Plain URLs (1 per line)</option>
                <option value="numbered">Numbered List</option>
                <option value="markdown">Markdown Links</option>
                <option value="csv">CSV Table</option>
                <option value="json">JSON Array</option>
              </select>
            </div>
          </div>

          <div className="relative w-full sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter titles or links..."
              aria-label="Filter extracted video links"
              className="w-full h-8 pl-8 pr-3 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-slate-900"
            />
          </div>
        </div>
      </div>

      {/* Inline note or error banner */}
      {errorMessage && (
        <div
          role="alert"
          className="px-5 py-3.5 bg-red-50 border-b border-red-200 flex flex-wrap items-center justify-between gap-3"
        >
          <p className="text-xs text-red-800 leading-relaxed max-w-2xl">{errorMessage}</p>
          {onUseSampleFallback && (
            <button
              type="button"
              onClick={onUseSampleFallback}
              className="px-3 py-1.5 text-xs font-semibold text-red-900 bg-white border border-red-300 rounded-md hover:bg-red-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Load Sample Channel
            </button>
          )}
        </div>
      )}

      {result?.note && !errorMessage && (
        <div className="px-5 py-2.5 bg-amber-50 border-b border-amber-200 text-xs text-amber-900">
          {result.note}
        </div>
      )}

      {/* Body */}
      {isLoading ? (
        <div className="p-5 flex flex-col gap-3" aria-busy="true" aria-label="Loading extracted links">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="h-11 rounded-lg bg-slate-100 animate-pulse flex items-center px-3 justify-between"
            >
              <div className="h-3 w-1/2 bg-slate-200 rounded" />
              <div className="h-3 w-20 bg-slate-200 rounded" />
            </div>
          ))}
        </div>
      ) : viewMode === 'list' ? (
        <div className="p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              Ordered from rank #1 down to #{selectedItems.length} ({sortOrder})
            </span>
            <span className="font-mono tabular-nums">
              {formattedOutput ? formattedOutput.split('\n').length : 0} lines
            </span>
          </div>
          <textarea
            aria-label="Copy-ready links list"
            data-testid="copy-ready-textarea"
            readOnly
            value={formattedOutput}
            rows={14}
            onFocus={(e) => e.currentTarget.select()}
            placeholder="No links match the current selection."
            className="w-full p-4 rounded-lg border border-slate-200 bg-slate-50 font-mono text-xs leading-6 text-slate-900 focus:outline-none focus:border-slate-900 focus:bg-white resize-y"
          />
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="px-6 py-16 text-center flex flex-col items-center gap-2">
          <p className="text-sm font-semibold text-slate-900">No links to display</p>
          <p className="text-xs text-slate-500 max-w-md">
            {searchQuery
              ? 'No extracted videos match your filter text. Clear the search box to restore all fetched links.'
              : 'Select a sample channel or enter a public YouTube or TikTok URL, then click Fetch Links.'}
          </p>
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="mt-2 px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Clear Search
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table
            className="w-full min-w-[680px] table-fixed text-left border-collapse"
            data-testid="extracted-links-table"
          >
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-2.5 pl-4 pr-1 w-10">
                  <input
                    type="checkbox"
                    aria-label="Select all visible links"
                    checked={
                      filteredItems.length > 0 && selectedItems.length === filteredItems.length
                    }
                    onChange={toggleAllVisible}
                    className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                  />
                </th>
                <th className="py-2.5 px-2 w-12 text-right font-mono">Rank</th>
                <th className="py-2.5 px-3 w-auto">Title &amp; Canonical Link</th>
                <th className="py-2.5 px-2.5 w-[70px] text-right whitespace-nowrap">Views</th>
                <th className="py-2.5 px-2.5 w-[96px] text-right whitespace-nowrap">Published</th>
                <th className="py-2.5 px-2.5 w-[64px] text-right whitespace-nowrap">Length</th>
                <th className="py-2.5 pl-2 pr-4 w-[76px] text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredItems.map((item) => {
                const isSelected = !excludedIds.has(item.id);
                const safeHref = isSafeVideoUrl(item.url) ? item.url : '#';
                return (
                  <tr
                    key={item.id}
                    className={`transition-colors hover:bg-slate-50/80 ${
                      isSelected ? '' : 'opacity-45'
                    }`}
                  >
                    <td className="py-3 pl-4 pr-1 align-middle">
                      <input
                        type="checkbox"
                        aria-label={`Include rank ${item.rank}: ${item.title}`}
                        checked={isSelected}
                        onChange={() => toggleItemSelection(item.id)}
                        className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                      />
                    </td>
                    <td className="py-3 px-2 align-middle text-right font-mono tabular-nums text-xs font-semibold text-slate-500">
                      #{item.rank}
                    </td>
                    <td className="py-3 px-3 align-middle min-w-0">
                      <div className="font-medium text-slate-900 text-sm truncate" title={item.title}>
                        {item.title}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                        <a
                          href={safeHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono text-xs text-slate-500 hover:text-slate-900 hover:underline truncate"
                        >
                          {item.url}
                        </a>
                        <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                      </div>
                    </td>
                    <td className="py-3 px-2.5 align-middle text-right font-mono tabular-nums text-xs font-semibold text-slate-800 whitespace-nowrap">
                      {formatViews(item.views)}
                    </td>
                    <td className="py-3 px-2.5 align-middle text-right font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                      {item.publishedAt}
                    </td>
                    <td className="py-3 px-2.5 align-middle text-right font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                      {item.durationLabel || formatDuration(item.durationSec)}
                    </td>
                    <td className="py-3 pl-2 pr-4 align-middle text-right">
                      <button
                        type="button"
                        onClick={() => handleCopySingle(item.id, item.url)}
                        aria-label={`Copy link for ${item.title}`}
                        className="h-7 px-2.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 hover:border-slate-300 rounded-md bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {copiedRowId === item.id ? 'Copied' : 'Copy'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
