import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, Code2, Download, FolderArchive, ListFilter, Menu, X } from 'lucide-react';
import { ExtensionBuilderView } from './components/ExtensionBuilderView';
import { ExtensionPopupPanel } from './components/ExtensionPopupPanel';
import { InstallGuideView } from './components/InstallGuideView';
import { ResultsWorkbench } from './components/ResultsWorkbench';
import { getSampleChannelById, SAMPLE_CHANNELS } from './data/sampleChannels';
import type {
  ExportFormat,
  ExtensionBuilderConfig,
  ExtractionResult,
  MediaInterface,
  Platform,
  SortOrder,
} from './types/extractor';
import {
  DEFAULT_EXTENSION_CONFIG,
  generateExtensionFiles,
} from './utils/extensionGenerator';
import {
  selectAndSortVideos,
  validateAndNormalizeSourceUrl,
} from './utils/extractorLogic';
import { buildZip } from './utils/zipBuilder';

type WorkspaceView = 'extractor' | 'builder' | 'guide';

const NAV_ITEMS: Array<{ id: WorkspaceView; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'extractor', label: 'Live Extractor', icon: ListFilter },
  { id: 'builder', label: 'Extension Builder', icon: Code2 },
  { id: 'guide', label: 'Install Guide', icon: BookOpen },
];

export default function App() {
  const [activeView, setActiveView] = useState<WorkspaceView>('extractor');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Extractor state
  const [sourceMode, setSourceMode] = useState<'sample' | 'live'>('sample');
  const [platform, setPlatform] = useState<Platform>('youtube');
  const [mediaInterface, setMediaInterface] = useState<MediaInterface>('long');
  const [sortOrder, setSortOrder] = useState<SortOrder>('popular');
  const [count, setCount] = useState<number>(10);
  const [fetchAll, setFetchAll] = useState<boolean>(false);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('urls');

  const [selectedSampleId, setSelectedSampleId] = useState<string>(SAMPLE_CHANNELS[0].id);
  const [liveUrlInput, setLiveUrlInput] = useState<string>('');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isDownloadingRepo, setIsDownloadingRepo] = useState<boolean>(false);

  const [result, setResult] = useState<ExtractionResult | null>(() => {
    const channel = SAMPLE_CHANNELS[0];
    const { items, totalMatchedBeforeLimit } = selectAndSortVideos(channel.videos, {
      platform: 'youtube',
      mediaInterface: 'long',
      sortOrder: 'popular',
      count: 10,
    });
    return {
      items,
      totalMatchedBeforeLimit,
      sourceMode: 'sample',
      sourceLabel: channel.handle,
      resolvedUrl: channel.channelUrl,
    };
  });

  // Chrome Extension Builder config
  const [extensionConfig, setExtensionConfig] = useState<ExtensionBuilderConfig>(
    DEFAULT_EXTENSION_CONFIG
  );

  // Run sample extraction immediately whenever sample controls change
  const runSampleExtraction = useCallback(
    (
      sampleId: string,
      nextPlatform: Platform,
      nextInterface: MediaInterface,
      nextSort: SortOrder,
      nextCount: number,
      nextFetchAll: boolean
    ) => {
      const channel = getSampleChannelById(sampleId);
      const { items, totalMatchedBeforeLimit } = selectAndSortVideos(channel.videos, {
        platform: nextPlatform,
        mediaInterface: nextInterface,
        sortOrder: nextSort,
        count: nextFetchAll ? null : nextCount,
      });

      setFetchError(null);
      setUrlError(null);
      setResult({
        items,
        totalMatchedBeforeLimit,
        sourceMode: 'sample',
        sourceLabel: channel.handle,
        resolvedUrl: channel.channelUrl,
      });
    },
    []
  );

  useEffect(() => {
    if (sourceMode === 'sample') {
      runSampleExtraction(
        selectedSampleId,
        platform,
        mediaInterface,
        sortOrder,
        count,
        fetchAll
      );
    }
  }, [
    sourceMode,
    selectedSampleId,
    platform,
    mediaInterface,
    sortOrder,
    count,
    fetchAll,
    runSampleExtraction,
  ]);

  const handlePlatformChange = (nextPlatform: Platform) => {
    setPlatform(nextPlatform);
    setUrlError(null);
    setFetchError(null);
    const matchingChannel = SAMPLE_CHANNELS.find((c) => c.platform === nextPlatform);
    if (matchingChannel) {
      setSelectedSampleId(matchingChannel.id);
    }
    if (nextPlatform === 'tiktok') {
      setMediaInterface('shorts');
    } else {
      setMediaInterface('long');
    }
  };

  const handleFetch = async () => {
    if (sourceMode === 'sample') {
      runSampleExtraction(
        selectedSampleId,
        platform,
        mediaInterface,
        sortOrder,
        count,
        fetchAll
      );
      return;
    }

    const validation = validateAndNormalizeSourceUrl(liveUrlInput, platform, mediaInterface);
    if (!validation.ok) {
      setUrlError(validation.error);
      setFetchError(null);
      return;
    }

    setUrlError(null);
    setFetchError(null);
    setIsLoading(true);

    try {
      const response = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: liveUrlInput.trim(),
          platform: validation.platform,
          mediaInterface,
          sortOrder,
          count: fetchAll ? null : count,
        }),
      });

      const payload = (await response.json()) as {
        ok?: boolean;
        error?: string;
        items?: ExtractionResult['items'];
        totalMatchedBeforeLimit?: number;
        filteredCount?: number;
        sourceLabel?: string;
        resolvedUrl?: string;
        note?: string;
      };

      if (!response.ok || !payload.ok) {
        setFetchError(
          payload.error || 'Could not extract live links from that channel URL.'
        );
        return;
      }

      setResult({
        items: payload.items ?? [],
        totalMatchedBeforeLimit: payload.totalMatchedBeforeLimit ?? 0,
        filteredCount: payload.filteredCount,
        sourceMode: 'live',
        sourceLabel: payload.sourceLabel || validation.handleOrPath,
        resolvedUrl: payload.resolvedUrl || validation.normalizedUrl,
        note: payload.note,
      });
    } catch {
      setFetchError(
        'Network error while fetching channel links. Check your connection or try a sample channel.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownloadExtensionZip = () => {
    const files = generateExtensionFiles(extensionConfig);
    const zipBytes = buildZip(files.map((f) => ({ path: f.path, content: f.content })));
    const blob = new Blob([zipBytes], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'linksieve-chrome-extension.zip';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadProjectZip = async () => {
    if (isDownloadingRepo) return;
    setIsDownloadingRepo(true);
    try {
      const response = await fetch('/api/project.zip');
      if (!response.ok) {
        throw new Error('Failed to generate project archive');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'linksieve-github-ready.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      setFetchError('Could not download linksieve-github-ready.zip. Please try again.');
    } finally {
      setIsDownloadingRepo(false);
    }
  };

  const viewTitle =
    activeView === 'extractor'
      ? 'Live Extractor'
      : activeView === 'builder'
        ? 'Extension Builder'
        : 'Install Guide';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar (240px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        <div className="h-14 px-5 flex items-center border-b border-slate-200">
          <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            LinkSieve
          </span>
        </div>

        <nav className="p-3 flex flex-col gap-1 flex-1" aria-label="Primary workspace navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full h-10 px-3 rounded-lg text-sm font-medium flex items-center gap-2.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 flex flex-col gap-3">
          <button
            type="button"
            onClick={handleDownloadProjectZip}
            disabled={isDownloadingRepo}
            className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            <FolderArchive className="w-3.5 h-3.5 shrink-0" />
            <span>{isDownloadingRepo ? 'Preparing ZIP…' : 'Download Full Repo (.zip)'}</span>
          </button>
          <p className="text-xs text-slate-500 leading-relaxed">
            Manifest V3 extension for YouTube Videos, YouTube Shorts, and TikTok profiles.
          </p>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-64 max-w-[80vw] bg-white h-full border-r border-slate-200 flex flex-col">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200">
              <span className="text-base font-bold tracking-tight text-slate-900">LinkSieve</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="p-3 flex flex-col gap-1" aria-label="Mobile workspace navigation">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveView(item.id);
                      setMobileMenuOpen(false);
                    }}
                    aria-current={isActive ? 'page' : undefined}
                    className={`w-full h-11 px-3 rounded-lg text-sm font-medium flex items-center gap-2.5 transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="mt-auto p-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  void handleDownloadProjectZip();
                }}
                disabled={isDownloadingRepo}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-60"
              >
                <FolderArchive className="w-3.5 h-3.5 shrink-0" />
                <span>{isDownloadingRepo ? 'Preparing ZIP…' : 'Download Full Repo (.zip)'}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar (strict single-row height <= 56px for mobile sticky cap) */}
        <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden w-9 h-9 -ml-1 rounded-lg flex items-center justify-center text-slate-700 hover:bg-slate-100 shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden lg:inline text-slate-500 whitespace-nowrap shrink-0">
                Workspace
              </span>
              <span className="hidden lg:inline text-slate-300" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-slate-900 whitespace-nowrap truncate">{viewTitle}</h1>
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadProjectZip}
              disabled={isDownloadingRepo}
              aria-label="Download Full GitHub Repository ZIP"
              className="h-9 px-2.5 sm:px-3.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
            >
              <FolderArchive className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">{isDownloadingRepo ? '…' : 'Repo'}</span>
              <span className="hidden sm:inline">
                {isDownloadingRepo ? 'Preparing…' : 'Project (.zip)'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleDownloadExtensionZip}
              aria-label="Download Chrome Extension ZIP"
              className="h-9 px-2.5 sm:px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Ext .zip</span>
              <span className="hidden sm:inline">Download Extension (.zip)</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {activeView === 'extractor' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-4 xl:col-span-4">
                <ExtensionPopupPanel
                  sourceMode={sourceMode}
                  onSourceModeChange={(mode) => {
                    setSourceMode(mode);
                    setUrlError(null);
                    setFetchError(null);
                  }}
                  sampleChannels={SAMPLE_CHANNELS}
                  selectedSampleId={selectedSampleId}
                  onSelectSampleId={setSelectedSampleId}
                  liveUrlInput={liveUrlInput}
                  onLiveUrlInputChange={(val) => {
                    setLiveUrlInput(val);
                    if (urlError) setUrlError(null);
                  }}
                  urlError={urlError}
                  platform={platform}
                  onPlatformChange={handlePlatformChange}
                  mediaInterface={mediaInterface}
                  onMediaInterfaceChange={setMediaInterface}
                  sortOrder={sortOrder}
                  onSortOrderChange={setSortOrder}
                  count={count}
                  onCountChange={setCount}
                  fetchAll={fetchAll}
                  onFetchAllChange={setFetchAll}
                  isLoading={isLoading}
                  onFetch={handleFetch}
                />
              </div>

              <div className="lg:col-span-8 xl:col-span-8 min-w-0">
                <ResultsWorkbench
                  result={result}
                  platform={platform}
                  mediaInterface={mediaInterface}
                  sortOrder={sortOrder}
                  exportFormat={exportFormat}
                  onExportFormatChange={setExportFormat}
                  isLoading={isLoading}
                  errorMessage={fetchError}
                  onUseSampleFallback={
                    sourceMode === 'live'
                      ? () => {
                          setSourceMode('sample');
                          setFetchError(null);
                          setUrlError(null);
                        }
                      : undefined
                  }
                />
              </div>
            </div>
          )}

          {activeView === 'builder' && (
            <ExtensionBuilderView
              config={extensionConfig}
              onConfigChange={setExtensionConfig}
              onDownloadZip={handleDownloadExtensionZip}
            />
          )}

          {activeView === 'guide' && (
            <InstallGuideView
              onDownloadZip={handleDownloadExtensionZip}
              onGoToBuilder={() => setActiveView('builder')}
            />
          )}
        </main>
      </div>
    </div>
  );
}
