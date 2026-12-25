import test from 'node:test';
import assert from 'node:assert/strict';
import { buildZip } from './zipBuilder';
import { DEFAULT_EXTENSION_CONFIG, generateExtensionFiles } from './extensionGenerator';

test('generateExtensionFiles outputs valid Chrome Manifest V3 package with custom defaults', () => {
  const files = generateExtensionFiles({
    ...DEFAULT_EXTENSION_CONFIG,
    defaultSortOrder: 'popular',
    defaultCount: 15,
  });

  const paths = files.map((f) => f.path);
  assert.deepEqual(paths, [
    'manifest.json',
    'popup.html',
    'popup.css',
    'popup.js',
    'content.js',
    'README.txt',
  ]);

  const manifestFile = files.find((f) => f.path === 'manifest.json')!;
  const parsedManifest = JSON.parse(manifestFile.content);
  assert.equal(parsedManifest.manifest_version, 3);
  assert.ok(parsedManifest.host_permissions.includes('https://www.youtube.com/*'));
  assert.ok(parsedManifest.host_permissions.includes('https://www.tiktok.com/*'));

  const popupJs = files.find((f) => f.path === 'popup.js')!;
  assert.ok(popupJs.content.includes('count: 15'));
  assert.ok(popupJs.content.includes('sortOrder: "popular"'));

  const contentJs = files.find((f) => f.path === 'content.js')!;
  // Verify generated content.js is valid JavaScript syntax
  assert.doesNotThrow(() => new Function(contentJs.content));
  assert.doesNotThrow(() => new Function(popupJs.content));

  // Verify strict TikTok profile scoping (no broad document-wide /video/ scan)
  assert.ok(contentJs.content.includes('[data-e2e="user-post-item-list"]'));
  assert.ok(contentJs.content.includes('getActiveTikTokProfileHandle'));
  assert.ok(contentJs.content.includes('ensureTikTokVideosTab'));
  assert.ok(contentJs.content.includes('/^pinned$/i'));
  assert.ok(contentJs.content.includes('isExcludedYouTubeCard'));
  assert.ok(!contentJs.content.includes("document.querySelectorAll('a[href*=\"/video/\"]')"));
});

test('buildZip creates a valid PKZIP binary archive with local headers and EOCD signature', () => {
  const files = generateExtensionFiles(DEFAULT_EXTENSION_CONFIG);
  const archive = buildZip(files.map((f) => ({ path: f.path, content: f.content })));

  assert.ok(archive.byteLength > 2000);
  // Check PK\x03\x04 local file header signature at byte 0
  assert.equal(archive[0], 0x50);
  assert.equal(archive[1], 0x4b);
  assert.equal(archive[2], 0x03);
  assert.equal(archive[3], 0x04);

  // Check PK\x05\x06 End of Central Directory signature at final 22 bytes
  const eocdOffset = archive.byteLength - 22;
  assert.equal(archive[eocdOffset], 0x50);
  assert.equal(archive[eocdOffset + 1], 0x4b);
  assert.equal(archive[eocdOffset + 2], 0x05);
  assert.equal(archive[eocdOffset + 3], 0x06);

  // Entry count in EOCD (little-endian uint16 at eocdOffset + 8)
  const view = new DataView(archive.buffer, archive.byteOffset, archive.byteLength);
  assert.equal(view.getUint16(eocdOffset + 8, true), files.length);
  assert.equal(view.getUint16(eocdOffset + 10, true), files.length);
});
