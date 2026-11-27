import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildUsbInstallCommands,
  computeRatingSummary,
  filterAndSortApps,
  formatBytes,
  isSafeMediaUrl,
  slugifyAppName,
  validateAppInput,
  validateDownloadLinkState,
  validateReviewInput,
} from './storeLogic';
import type { AppListing, Review } from '../types/store';

const sampleApps: AppListing[] = [
  {
    id: 'app-1',
    slug: 'aether-studio',
    name: 'Aether Studio DAW',
    developer: 'Kuro Audio Lab',
    category: 'Media',
    tagline: 'Spatial synthesizer and multi-track studio',
    description: 'Low-latency audio production suite built for mobile workstations.',
    version: '2.4.0',
    buildNumber: 42,
    packageName: 'com.kuro.aetherstudio',
    sizeBytes: 50_541_363,
    sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    minAndroidApi: 30,
    iconUrl: '/src/assets/images/hero_aether_studio_1795541749690.jpg',
    heroImageUrl: '/src/assets/images/hero_aether_studio_1795541749690.jpg',
    media: [],
    packageFileName: 'aether-studio-2.4.0.apk',
    packageUrl: '',
    releaseNotes: 'Added spatial reverb bus.',
    featured: true,
    downloadsCount: 14200,
    createdAt: '2026-10-01T10:00:00Z',
    updatedAt: '2026-11-10T10:00:00Z',
  },
  {
    id: 'app-2',
    slug: 'apex-drift',
    name: 'Apex Drift Telemetry',
    developer: 'Vanguard Interactive',
    category: 'Games',
    tagline: 'Night circuit sim-racing & lap telemetry',
    description: 'Precision motorsport sim and live track telemetry analyzer.',
    version: '1.8.2',
    buildNumber: 19,
    packageName: 'com.vanguard.apexdrift',
    sizeBytes: 125_829_120,
    sha256: '8f434346648f6b96df89dda901c5176b10a6d83961dd3c1ac88b59b2dc327aa4',
    minAndroidApi: 31,
    iconUrl: '/src/assets/images/app_apex_drift_1795541751189.jpg',
    heroImageUrl: '/src/assets/images/app_apex_drift_1795541751189.jpg',
    media: [],
    packageFileName: 'apex-drift-1.8.2.apk',
    packageUrl: '',
    releaseNotes: 'Wet circuit physics tuned.',
    featured: false,
    downloadsCount: 28400,
    createdAt: '2026-09-12T10:00:00Z',
    updatedAt: '2026-11-20T10:00:00Z',
  },
];

const sampleReviews: Review[] = [
  {
    id: 'rev-1',
    appId: 'app-1',
    author: 'Maya Lin',
    deviceModel: 'Pixel 9 Pro',
    rating: 5,
    comment: 'Zero audio dropouts over USB-C.',
    createdAt: '2026-11-12T08:00:00Z',
  },
  {
    id: 'rev-2',
    appId: 'app-1',
    author: 'Devon Brooks',
    deviceModel: 'Galaxy Tab S10',
    rating: 4,
    comment: 'Great UI, exports clean WAV stems.',
    createdAt: '2026-11-14T08:00:00Z',
  },
  {
    id: 'rev-3',
    appId: 'app-2',
    author: 'Kenji Sato',
    deviceModel: 'ROG Phone 9',
    rating: 5,
    comment: 'Smooth 120fps telemetry overlay.',
    createdAt: '2026-11-15T08:00:00Z',
  },
];

test('formatBytes formats byte sizes cleanly', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(1536), '1.5 KB');
  assert.equal(formatBytes(50_541_363), '48.2 MB');
  assert.equal(formatBytes(125_829_120), '120 MB');
});

test('computeRatingSummary calculates average and star distribution', () => {
  const empty = computeRatingSummary([]);
  assert.equal(empty.average, 0);
  assert.equal(empty.count, 0);

  const summary = computeRatingSummary(sampleReviews.filter((r) => r.appId === 'app-1'));
  assert.equal(summary.average, 4.5);
  assert.equal(summary.count, 2);
  assert.equal(summary.distribution[5], 1);
  assert.equal(summary.distribution[4], 1);
  assert.equal(summary.distribution[3], 0);
});

test('filterAndSortApps filters by category and search and sorts accurately', () => {
  const gamesOnly = filterAndSortApps(sampleApps, sampleReviews, {
    category: 'Games',
    searchQuery: '',
    sortMode: 'featured',
  });
  assert.equal(gamesOnly.length, 1);
  assert.equal(gamesOnly[0].id, 'app-2');

  const searchResult = filterAndSortApps(sampleApps, sampleReviews, {
    category: 'All',
    searchQuery: 'kuro',
    sortMode: 'featured',
  });
  assert.equal(searchResult.length, 1);
  assert.equal(searchResult[0].id, 'app-1');

  const byDownloads = filterAndSortApps(sampleApps, sampleReviews, {
    category: 'All',
    searchQuery: '',
    sortMode: 'downloads',
  });
  assert.equal(byDownloads[0].id, 'app-2');

  const byRating = filterAndSortApps(sampleApps, sampleReviews, {
    category: 'All',
    searchQuery: '',
    sortMode: 'rating',
  });
  assert.equal(byRating[0].id, 'app-2');
});

test('validateDownloadLinkState enforces revocation, expiry, and download caps', () => {
  const now = new Date('2026-11-24T10:00:00Z').getTime();

  assert.deepEqual(
    validateDownloadLinkState(
      {
        revoked: false,
        expiresAt: '2026-11-24T12:00:00Z',
        maxDownloads: 5,
        downloadsUsed: 2,
      },
      now
    ),
    { valid: true, remainingDownloads: 3 }
  );

  assert.equal(
    validateDownloadLinkState(
      {
        revoked: true,
        expiresAt: '2026-11-24T12:00:00Z',
        maxDownloads: 5,
        downloadsUsed: 0,
      },
      now
    ).reason,
    'revoked'
  );

  assert.equal(
    validateDownloadLinkState(
      {
        revoked: false,
        expiresAt: '2026-11-24T09:59:00Z',
        maxDownloads: 5,
        downloadsUsed: 0,
      },
      now
    ).reason,
    'expired'
  );

  assert.equal(
    validateDownloadLinkState(
      {
        revoked: false,
        expiresAt: '2026-11-24T12:00:00Z',
        maxDownloads: 3,
        downloadsUsed: 3,
      },
      now
    ).reason,
    'limit_reached'
  );
});

test('validateAppInput and validateReviewInput reject invalid inputs and accept valid ones', () => {
  assert.ok(
    validateAppInput({
      name: 'A',
      developer: 'Dev',
      category: 'Games',
      tagline: 'Short',
      description: 'Too short',
      version: '1.0',
      packageName: 'badpkg',
    }) !== null
  );

  assert.equal(
    validateAppInput({
      name: 'Orbit Debugger',
      developer: 'Aether Systems',
      category: 'Developer Tools',
      tagline: 'Real-time USB-C bridge profiler',
      description: 'Inspect Android devices over WebUSB with live package validation.',
      version: '1.2.0',
      packageName: 'com.aether.orbit',
    }),
    null
  );

  assert.ok(
    validateReviewInput({
      author: 'X',
      deviceModel: '',
      rating: 6,
      comment: 'short',
    }) !== null
  );

  assert.equal(
    validateReviewInput({
      author: 'Alex Rivera',
      deviceModel: 'Pixel 9',
      rating: 5,
      comment: 'Flashed over USB-C in seconds without any issues.',
    }),
    null
  );
});

test('isSafeMediaUrl blocks javascript and data URIs while allowing relative and https paths', () => {
  assert.equal(isSafeMediaUrl('/uploads/demo.png'), true);
  assert.equal(isSafeMediaUrl('https://example.com/clip.mp4'), true);
  assert.equal(isSafeMediaUrl('javascript:alert(1)'), false);
  assert.equal(isSafeMediaUrl('data:text/html,<script>'), false);
  assert.equal(isSafeMediaUrl('//evil.example/x.png'), false);
});

test('slugifyAppName and buildUsbInstallCommands produce expected outputs', () => {
  assert.equal(slugifyAppName('Aether Studio DAW!'), 'aether-studio-daw');
  const cmds = buildUsbInstallCommands(sampleApps[0]);
  assert.equal(cmds.length, 6);
  assert.ok(cmds.some((c) => c.includes('pm install -r -d')));
});
