import React, { useMemo, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import type { ExportFormat, ExtensionBuilderConfig, SortOrder } from '../types/extractor';
import { generateExtensionFiles } from '../utils/extensionGenerator';

interface ExtensionBuilderViewProps {
  config: ExtensionBuilderConfig;
  onConfigChange: (next: ExtensionBuilderConfig) => void;
  onDownloadZip: () => void;
}

export function ExtensionBuilderView({
  config,
  onConfigChange,
  onDownloadZip,
}: ExtensionBuilderViewProps) {
  const files = useMemo(() => generateExtensionFiles(config), [config]);
  const [activePath, setActivePath] = useState<string>(files[0].path);
  const [copiedFile, setCopiedFile] = useState(false);

  const activeFile = files.find((f) => f.path === activePath) ?? files[0];
  const codeLines = useMemo(() => activeFile.content.split('\n'), [activeFile.content]);

  const handleCopyFile = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
    } catch {
      // Fallback ignored
    }
    setCopiedFile(true);
    window.setTimeout(() => setCopiedFile(false), 1800);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Configuration panel */}
      <section
        aria-label="Chrome extension default configuration"
        className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-5"
      >
        <div className="pb-4 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900 tracking-tight">
            Extension Package Defaults
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Customize defaults baked into the Manifest V3 Chrome extension before downloading.
          </p>
        </div>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="ext-name-input" className="text-xs font-semibold text-slate-700">
              Extension name
            </label>
            <input
              id="ext-name-input"
              type="text"
              maxLength={75}
              value={config.extensionName}
              onChange={(e) => onConfigChange({ ...config, extensionName: e.target.value })}
              className="w-full h-10 px-3 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="ext-sort-select" className="text-xs font-semibold text-slate-700">
              Default sort order
            </label>
            <select
              id="ext-sort-select"
              value={config.defaultSortOrder}
              onChange={(e) =>
                onConfigChange({ ...config, defaultSortOrder: e.target.value as SortOrder })
              }
              className="w-full h-10 px-3 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
            >
              <option value="popular">Popular (most popular → less)</option>
              <option value="latest">Latest (newest → older)</option>
              <option value="oldest">Oldest (oldest → newer)</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="ext-count-input" className="text-xs font-semibold text-slate-700">
                Default count
              </label>
              <input
                id="ext-count-input"
                type="number"
                min={1}
                max={500}
                value={config.defaultCount}
                onChange={(e) => {
                  const val = Number.parseInt(e.target.value, 10);
                  if (Number.isFinite(val)) {
                    onConfigChange({
                      ...config,
                      defaultCount: Math.min(500, Math.max(1, val)),
                    });
                  }
                }}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="ext-format-select" className="text-xs font-semibold text-slate-700">
                Default copy format
              </label>
              <select
                id="ext-format-select"
                value={config.defaultFormat === 'json' ? 'urls' : config.defaultFormat}
                onChange={(e) =>
                  onConfigChange({ ...config, defaultFormat: e.target.value as ExportFormat })
                }
                className="w-full h-10 px-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
              >
                <option value="urls">Plain URLs</option>
                <option value="numbered">Numbered</option>
                <option value="markdown">Markdown</option>
                <option value="csv">CSV</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="ext-delay-input" className="text-xs font-semibold text-slate-700">
                Scroll delay (ms)
              </label>
              <input
                id="ext-delay-input"
                type="number"
                min={300}
                max={3000}
                step={100}
                value={config.autoScrollDelayMs}
                onChange={(e) => {
                  const val = Number.parseInt(e.target.value, 10);
                  if (Number.isFinite(val)) {
                    onConfigChange({
                      ...config,
                      autoScrollDelayMs: Math.min(3000, Math.max(300, val)),
                    });
                  }
                }}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="ext-scrolls-input" className="text-xs font-semibold text-slate-700">
                Max scroll passes
              </label>
              <input
                id="ext-scrolls-input"
                type="number"
                min={3}
                max={100}
                value={config.maxScrollAttempts}
                onChange={(e) => {
                  const val = Number.parseInt(e.target.value, 10);
                  if (Number.isFinite(val)) {
                    onConfigChange({
                      ...config,
                      maxScrollAttempts: Math.min(100, Math.max(3, val)),
                    });
                  }
                }}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={config.includeQueryClean}
              onChange={(e) =>
                onConfigChange({ ...config, includeQueryClean: e.target.checked })
              }
              className="mt-0.5 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
            />
            <span className="text-xs text-slate-600 leading-relaxed">
              Strip tracking query parameters (<code className="font-mono text-slate-800">&amp;pp=</code>,{' '}
              <code className="font-mono text-slate-800">&amp;t=</code>,{' '}
              <code className="font-mono text-slate-800">&amp;si=</code>) to output clean canonical watch and shorts URLs.
            </span>
          </label>
        </div>

        <div className="pt-4 border-t border-slate-100 flex flex-col gap-2">
          <h3 className="text-xs font-semibold text-slate-800">Built-in strict filtering</h3>
          <ul className="text-xs text-slate-600 space-y-1.5 leading-relaxed">
            <li>
              <span className="font-medium text-slate-800">TikTok:</span> Locked to the active
              profile&apos;s Videos grid &amp; <code className="font-mono text-slate-800">@handle</code>.
              Keeps pinned videos; excludes ads, private/friends/sub-only posts, reposts, other
              creators, and photo carousels.
            </li>
            <li>
              <span className="font-medium text-slate-800">YouTube:</span> Locked to the active
              channel&apos;s Videos or Shorts grid. Excludes ads, members-only videos, and sidebar
              recommendations.
            </li>
          </ul>
        </div>

        <button
          type="button"
          onClick={onDownloadZip}
          className="w-full h-11 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Download Extension (.zip)</span>
        </button>
      </section>

      {/* Code Explorer */}
      <section
        aria-label="Generated Chrome extension source files"
        className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col min-w-0"
      >
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 overflow-x-auto" role="tablist" aria-label="Extension files">
            {files.map((file) => (
              <button
                key={file.path}
                type="button"
                role="tab"
                aria-selected={activeFile.path === file.path}
                onClick={() => setActivePath(file.path)}
                className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeFile.path === file.path
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {file.path}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCopyFile}
            className="h-8 px-3 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedFile ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedFile ? 'Copied' : 'Copy File'}</span>
          </button>
        </div>

        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <span>{activeFile.description}</span>
          <span className="font-mono tabular-nums text-slate-500 shrink-0 ml-4">
            {codeLines.length} lines
          </span>
        </div>

        <div className="overflow-auto max-h-[560px] bg-slate-950 text-slate-100 p-4">
          <pre className="text-xs font-mono leading-5 m-0">
            <code>
              {codeLines.map((line, idx) => (
                <div key={idx} className="flex gap-4">
                  <span className="select-none text-slate-600 text-right w-7 shrink-0 tabular-nums">
                    {idx + 1}
                  </span>
                  <span className="whitespace-pre-wrap break-words text-slate-100 min-w-0">
                    {line || ' '}
                  </span>
                </div>
              ))}
            </code>
          </pre>
        </div>
      </section>
    </div>
  );
}
