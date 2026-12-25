import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractTikTokProfileHandle,
  qualifyTikTokItem,
  qualifyYouTubeItem,
} from './profileFilters';

test('extractTikTokProfileHandle accepts profile routes and rejects feeds/search', () => {
  assert.equal(extractTikTokProfileHandle('/@khaby.lame'), '@khaby.lame');
  assert.equal(
    extractTikTokProfileHandle('https://www.tiktok.com/@ZachKing?lang=en'),
    '@zachking'
  );
  assert.equal(extractTikTokProfileHandle('/foryou'), null);
  assert.equal(extractTikTokProfileHandle('/following'), null);
  assert.equal(extractTikTokProfileHandle('/search?q=cats'), null);
  assert.equal(extractTikTokProfileHandle('/'), null);
});

test('qualifyTikTokItem keeps matching profile videos and always keeps pinned videos', () => {
  const normal = qualifyTikTokItem({
    url: 'https://www.tiktok.com/@khaby.lame/video/7011223344556677881?is_from_webapp=1',
    activeProfileHandle: '@khaby.lame',
    authorHandle: 'khaby.lame',
    inProfileGrid: true,
  });
  assert.deepEqual(normal, {
    allowed: true,
    canonicalUrl: 'https://www.tiktok.com/@khaby.lame/video/7011223344556677881',
  });

  // Pinned videos must always be retained
  const pinned = qualifyTikTokItem({
    url: 'https://www.tiktok.com/@khaby.lame/video/7011223344556677882',
    activeProfileHandle: '@khaby.lame',
    inProfileGrid: true,
    isPinned: true,
    badgeTexts: ['Pinned'],
  });
  assert.deepEqual(pinned, {
    allowed: true,
    canonicalUrl: 'https://www.tiktok.com/@khaby.lame/video/7011223344556677882',
  });
});

test('qualifyTikTokItem strictly rejects off-profile creators, reposts, ads, private/friends/sub-only, and photo carousels', () => {
  // Different creator / reposted video
  const otherCreator = qualifyTikTokItem({
    url: 'https://www.tiktok.com/@someone.else/video/7011223344556677883',
    activeProfileHandle: '@khaby.lame',
    inProfileGrid: true,
  });
  assert.deepEqual(otherCreator, { allowed: false, reason: 'wrong-creator' });

  // Outside profile grid (e.g. sidebar / modal recommendation)
  const outsideGrid = qualifyTikTokItem({
    url: 'https://www.tiktok.com/@khaby.lame/video/7011223344556677884',
    activeProfileHandle: '@khaby.lame',
    inProfileGrid: false,
  });
  assert.deepEqual(outsideGrid, { allowed: false, reason: 'outside-grid' });

  // Sponsored / Ad card
  const adCard = qualifyTikTokItem({
    url: 'https://www.tiktok.com/@khaby.lame/video/7011223344556677885',
    activeProfileHandle: '@khaby.lame',
    inProfileGrid: true,
    badgeTexts: ['Sponsored'],
  });
  assert.deepEqual(adCard, { allowed: false, reason: 'ad-or-sponsored' });

  // Private / Friends-only / Subscriber-only posts
  for (const badge of ['Private', 'Friends', 'Friends only', 'Subscribers only', 'Sub-only']) {
    const restricted = qualifyTikTokItem({
      url: 'https://www.tiktok.com/@khaby.lame/video/7011223344556677886',
      activeProfileHandle: '@khaby.lame',
      inProfileGrid: true,
      badgeTexts: [badge],
    });
    assert.deepEqual(
      restricted,
      { allowed: false, reason: 'private-or-restricted' },
      `Expected badge "${badge}" to be rejected`
    );
  }

  // Photo carousel URL (/photo/...) and flag
  const photoUrl = qualifyTikTokItem({
    url: 'https://www.tiktok.com/@khaby.lame/photo/7011223344556677887',
    activeProfileHandle: '@khaby.lame',
    inProfileGrid: true,
  });
  assert.deepEqual(photoUrl, { allowed: false, reason: 'photo-carousel' });

  const photoFlag = qualifyTikTokItem({
    url: 'https://www.tiktok.com/@khaby.lame/video/7011223344556677888',
    activeProfileHandle: '@khaby.lame',
    inProfileGrid: true,
    isPhotoCarousel: true,
  });
  assert.deepEqual(photoFlag, { allowed: false, reason: 'photo-carousel' });
});

test('qualifyYouTubeItem enforces active channel grid, excludes ads and members-only, and separates Long vs Shorts', () => {
  const validLong = qualifyYouTubeItem({
    url: 'https://www.youtube.com/watch?v=094y1Z2wpJg&pp=ygUIdmVyaXRhc2l1bQ%3D%3D',
    mediaInterface: 'long',
    inChannelGrid: true,
    cleanQuery: true,
  });
  assert.deepEqual(validLong, {
    allowed: true,
    canonicalUrl: 'https://www.youtube.com/watch?v=094y1Z2wpJg',
  });

  const validShort = qualifyYouTubeItem({
    url: 'https://www.youtube.com/shorts/aB3kL9mN2pQ',
    mediaInterface: 'shorts',
    inChannelGrid: true,
  });
  assert.deepEqual(validShort, {
    allowed: true,
    canonicalUrl: 'https://www.youtube.com/shorts/aB3kL9mN2pQ',
  });

  // Rejects members-only
  const membersOnly = qualifyYouTubeItem({
    url: 'https://www.youtube.com/watch?v=094y1Z2wpJg',
    mediaInterface: 'long',
    inChannelGrid: true,
    badgeTexts: ['Members only'],
  });
  assert.deepEqual(membersOnly, { allowed: false, reason: 'members-only' });

  // Rejects sponsored / ad slots
  const ad = qualifyYouTubeItem({
    url: 'https://www.youtube.com/watch?v=094y1Z2wpJg',
    mediaInterface: 'long',
    inChannelGrid: true,
    isAd: true,
  });
  assert.deepEqual(ad, { allowed: false, reason: 'ad-or-sponsored' });

  // Rejects sidebar / outside channel grid
  const sidebar = qualifyYouTubeItem({
    url: 'https://www.youtube.com/watch?v=094y1Z2wpJg',
    mediaInterface: 'long',
    inChannelGrid: false,
  });
  assert.deepEqual(sidebar, { allowed: false, reason: 'outside-grid' });
});
