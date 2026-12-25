import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatLinksList,
  isSafeVideoUrl,
  parseViewCount,
  selectAndSortVideos,
  validateAndNormalizeSourceUrl,
} from './extractorLogic';
import { SAMPLE_CHANNELS } from '../data/sampleChannels';

test('Popular sort orders strictly from most popular to least popular and slices exact top N', () => {
  const veritasium = SAMPLE_CHANNELS.find((c) => c.id === 'yt-veritasium')!;
  const result = selectAndSortVideos(veritasium.videos, {
    platform: 'youtube',
    mediaInterface: 'long',
    sortOrder: 'popular',
    count: 10,
  });

  assert.equal(result.items.length, 10);
  assert.equal(result.totalMatchedBeforeLimit, 16);

  // Verify rank numbering 1..10 and monotonic descending views
  for (let i = 0; i < result.items.length; i++) {
    assert.equal(result.items[i].rank, i + 1);
    assert.ok(result.items[i].url.startsWith('https://www.youtube.com/watch?v='));
    if (i > 0) {
      assert.ok(
        result.items[i - 1].views >= result.items[i].views,
        `Expected rank ${i} (${result.items[i - 1].views}) >= rank ${i + 1} (${result.items[i].views})`
      );
    }
  }

  // Highest viewed Veritasium video in seed data is 109.5M
  assert.equal(result.items[0].views, 109_500_000);
});

test('Oldest sort on YouTube Shorts returns strictly oldest-to-newest /shorts/ URLs sliced to count', () => {
  const veritasium = SAMPLE_CHANNELS.find((c) => c.id === 'yt-veritasium')!;
  const result = selectAndSortVideos(veritasium.videos, {
    platform: 'youtube',
    mediaInterface: 'shorts',
    sortOrder: 'oldest',
    count: 5,
  });

  assert.equal(result.items.length, 5);
  for (let i = 0; i < result.items.length; i++) {
    assert.ok(result.items[i].url.startsWith('https://www.youtube.com/shorts/'));
    if (i > 0) {
      assert.ok(
        Date.parse(result.items[i - 1].publishedAt) <= Date.parse(result.items[i].publishedAt)
      );
    }
  }
});

test('Latest sort on TikTok returns newest uploads first and respects All (null count)', () => {
  const khaby = SAMPLE_CHANNELS.find((c) => c.id === 'tt-khaby')!;
  const result = selectAndSortVideos(khaby.videos, {
    platform: 'tiktok',
    mediaInterface: 'shorts',
    sortOrder: 'latest',
    count: null,
  });

  assert.equal(result.items.length, 12);
  for (let i = 1; i < result.items.length; i++) {
    assert.ok(
      Date.parse(result.items[i - 1].publishedAt) >= Date.parse(result.items[i].publishedAt)
    );
  }
});

test('formatLinksList supports urls, numbered, markdown, csv, and json', () => {
  const veritasium = SAMPLE_CHANNELS.find((c) => c.id === 'yt-veritasium')!;
  const { items } = selectAndSortVideos(veritasium.videos, {
    platform: 'youtube',
    mediaInterface: 'long',
    sortOrder: 'popular',
    count: 3,
  });

  const plainLines = formatLinksList(items, 'urls').split('\n');
  assert.equal(plainLines.length, 3);
  assert.equal(plainLines[0], items[0].url);

  const numberedLines = formatLinksList(items, 'numbered').split('\n');
  assert.ok(numberedLines[0].startsWith('1. https://'));
  assert.ok(numberedLines[2].startsWith('3. https://'));

  const csvLines = formatLinksList(items, 'csv').split('\n');
  assert.equal(csvLines.length, 4); // header + 3 rows
  assert.ok(csvLines[0].startsWith('rank,title,url,views'));

  const parsedJson = JSON.parse(formatLinksList(items, 'json'));
  assert.equal(parsedJson.length, 3);
  assert.equal(parsedJson[0].rank, 1);
});

test('validateAndNormalizeSourceUrl enforces strict YouTube/TikTok SSRF allowlist', () => {
  const okYt = validateAndNormalizeSourceUrl('@veritasium', 'youtube', 'shorts');
  assert.equal(okYt.ok, true);
  if (okYt.ok) {
    assert.equal(okYt.normalizedUrl, 'https://www.youtube.com/@veritasium/shorts');
  }

  const okTt = validateAndNormalizeSourceUrl('https://www.tiktok.com/@khaby.lame', 'tiktok', 'shorts');
  assert.equal(okTt.ok, true);

  // Reject dangerous or non-allowlisted inputs
  const blockedInputs = [
    '',
    'http://localhost:3000/admin',
    'http://127.0.0.1/secret',
    'https://169.254.169.254/latest/meta-data/',
    'https://evil.example.com/@veritasium',
    'javascript:alert(1)',
    'https://user:pass@www.youtube.com/@veritasium',
    'http://www.youtube.com/@veritasium',
  ];

  for (const input of blockedInputs) {
    const res = validateAndNormalizeSourceUrl(input, 'youtube', 'long');
    assert.equal(res.ok, false, `Expected "${input}" to be rejected`);
  }
});

test('parseViewCount and isSafeVideoUrl handle edge cases cleanly', () => {
  assert.equal(parseViewCount('14.2M views'), 14_200_000);
  assert.equal(parseViewCount('845K'), 845_000);
  assert.equal(parseViewCount('1,234,567 views'), 1_234_567);
  assert.equal(isSafeVideoUrl('https://www.youtube.com/watch?v=094y1Z2wpJg'), true);
  assert.equal(isSafeVideoUrl('https://www.tiktok.com/@khaby.lame/video/7011223344556677881'), true);
  assert.equal(isSafeVideoUrl('javascript:alert(1)'), false);
  assert.equal(isSafeVideoUrl('https://phishing.site/watch?v=123'), false);
});
