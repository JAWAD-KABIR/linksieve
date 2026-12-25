import React from 'react';
import { Download } from 'lucide-react';

interface InstallGuideViewProps {
  onDownloadZip: () => void;
  onGoToBuilder: () => void;
}

const STEPS = [
  {
    num: '01.',
    title: 'Download and unzip the extension archive',
    body: 'Click Download Extension (.zip) to generate a complete Manifest V3 package containing manifest.json, popup.html, popup.css, popup.js, and content.js. Extract the archive into a permanent folder on your computer.',
  },
  {
    num: '02.',
    title: 'Enable Developer Mode in Chrome, Brave, or Edge',
    body: 'Open chrome://extensions in a new browser tab and switch on the Developer mode toggle in the top-right corner of the page.',
  },
  {
    num: '03.',
    title: 'Load the unpacked folder',
    body: 'Click Load unpacked and choose the extracted folder containing manifest.json. Pin the extension icon to your toolbar for one-click access.',
  },
  {
    num: '04.',
    title: 'Open any YouTube channel or TikTok creator profile',
    body: 'Navigate to a YouTube channel Videos or Shorts tab, or any TikTok creator profile (/@username). Open the extension popup and choose Interface, Sort Order (Latest, Popular, or Oldest), and the exact Links Count.',
  },
  {
    num: '05.',
    title: 'Fetch and copy your ordered list',
    body: 'Click Fetch Links. The content script selects the matching sort filter, auto-scrolls until at least N unique video links are collected, slices strictly from rank #1 downwards to #N, and lets you copy the full list in one click.',
  },
];

export function InstallGuideView({ onDownloadZip, onGoToBuilder }: InstallGuideViewProps) {
  return (
    <div className="max-w-4xl flex flex-col gap-8">
      <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col gap-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 tracking-tight">
              Install Your Chrome Extension
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Five steps to load the unpacked Manifest V3 extension into any Chromium browser.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onGoToBuilder}
              className="h-9 px-3.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Inspect Source Files
            </button>
            <button
              type="button"
              onClick={onDownloadZip}
              className="h-9 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Extension (.zip)</span>
            </button>
          </div>
        </div>

        <ol className="flex flex-col divide-y divide-slate-100">
          {STEPS.map((step) => (
            <li key={step.num} className="py-4 first:pt-0 last:pb-0 flex gap-4">
              <span className="font-mono tabular-nums text-sm font-semibold text-slate-400 w-8 shrink-0 pt-0.5">
                {step.num}
              </span>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">{step.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed mt-1">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900 tracking-tight">
            Platform Extraction Behavior
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            How the extension switches tabs, triggers sort filters, and slices first-towards-last counts.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-6">Platform &amp; Interface</th>
                <th className="py-2.5 px-4">Sort Filters Supported</th>
                <th className="py-2.5 px-4">Canonical Link Format</th>
                <th className="py-2.5 px-6">Top-N Slicing Rule</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              <tr>
                <td className="py-3.5 px-6 font-semibold text-slate-900 whitespace-nowrap">
                  YouTube Long Videos
                </td>
                <td className="py-3.5 px-4">Latest, Popular, Oldest</td>
                <td className="py-3.5 px-4 font-mono text-slate-600">
                  https://www.youtube.com/watch?v=&lt;id&gt;
                </td>
                <td className="py-3.5 px-6">
                  Scoped to active channel /videos grid; excludes ads, members-only &amp; sidebar links, then slices #1 → #N
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-6 font-semibold text-slate-900 whitespace-nowrap">
                  YouTube Shorts
                </td>
                <td className="py-3.5 px-4">Latest, Popular, Oldest</td>
                <td className="py-3.5 px-4 font-mono text-slate-600">
                  https://www.youtube.com/shorts/&lt;id&gt;
                </td>
                <td className="py-3.5 px-6">
                  Scoped to active channel /shorts grid; excludes ads &amp; members-only Shorts, then slices #1 → #N
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-6 font-semibold text-slate-900 whitespace-nowrap">
                  TikTok Profiles
                </td>
                <td className="py-3.5 px-4">Latest, Popular, Oldest</td>
                <td className="py-3.5 px-4 font-mono text-slate-600">
                  https://www.tiktok.com/@user/video/&lt;id&gt;
                </td>
                <td className="py-3.5 px-6">
                  Locked to active @handle Videos grid; keeps pinned videos, excludes ads, private/friends/sub-only, reposts &amp; photo posts, then slices #1 → #N
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
