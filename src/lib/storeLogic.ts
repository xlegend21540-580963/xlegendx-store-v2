import type {
  AppCategory,
  AppListing,
  RatingSummary,
  Review,
  SecureDownloadLink,
  SortMode,
} from '../types/store.ts';

export const APP_CATEGORIES: readonly AppCategory[] = [
  'Games',
  'Media',
  'Productivity',
  'Developer Tools',
  'System',
];

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / Math.pow(1024, exp);
  return `${val >= 100 ? val.toFixed(0) : val.toFixed(1)} ${units[exp]}`;
}

export function formatCompactNumber(num: number): string {
  if (!Number.isFinite(num) || num < 0) return '0';
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return String(Math.floor(num));
}

export function computeRatingSummary(reviews: Review[]): RatingSummary {
  const distribution: Record<1 | 2 | 3 | 4 | 5, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };
  if (reviews.length === 0) {
    return { average: 0, count: 0, distribution };
  }

  let sum = 0;
  for (const r of reviews) {
    const clamped = Math.min(5, Math.max(1, Math.round(r.rating))) as 1 | 2 | 3 | 4 | 5;
    distribution[clamped] += 1;
    sum += clamped;
  }

  return {
    average: Number((sum / reviews.length).toFixed(1)),
    count: reviews.length,
    distribution,
  };
}

export function filterAndSortApps(
  apps: AppListing[],
  reviews: Review[],
  options: {
    category: AppCategory | 'All';
    searchQuery: string;
    sortMode: SortMode;
  }
): AppListing[] {
  const q = options.searchQuery.trim().toLowerCase();
  const filtered = apps.filter((app) => {
    if (options.category !== 'All' && app.category !== options.category) {
      return false;
    }
    if (!q) return true;
    return (
      app.name.toLowerCase().includes(q) ||
      app.developer.toLowerCase().includes(q) ||
      app.tagline.toLowerCase().includes(q) ||
      app.packageName.toLowerCase().includes(q) ||
      app.category.toLowerCase().includes(q)
    );
  });

  const ratingByApp = new Map<string, number>();
  for (const app of filtered) {
    const appReviews = reviews.filter((r) => r.appId === app.id);
    ratingByApp.set(app.id, computeRatingSummary(appReviews).average);
  }

  return [...filtered].sort((a, b) => {
    switch (options.sortMode) {
      case 'rating': {
        const diff = (ratingByApp.get(b.id) ?? 0) - (ratingByApp.get(a.id) ?? 0);
        return diff !== 0 ? diff : b.downloadsCount - a.downloadsCount;
      }
      case 'downloads':
        return b.downloadsCount - a.downloadsCount;
      case 'newest':
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      case 'featured':
      default: {
        if (a.featured !== b.featured) return a.featured ? -1 : 1;
        return b.downloadsCount - a.downloadsCount;
      }
    }
  });
}

export interface LinkValidationResult {
  valid: boolean;
  reason?: 'revoked' | 'expired' | 'limit_reached';
  remainingDownloads: number;
}

export function validateDownloadLinkState(
  link: Pick<SecureDownloadLink, 'revoked' | 'expiresAt' | 'maxDownloads' | 'downloadsUsed'>,
  nowMs = Date.now()
): LinkValidationResult {
  const remaining = Math.max(0, link.maxDownloads - link.downloadsUsed);
  if (link.revoked) {
    return { valid: false, reason: 'revoked', remainingDownloads: 0 };
  }
  const expiresMs = new Date(link.expiresAt).getTime();
  if (!Number.isFinite(expiresMs) || expiresMs <= nowMs) {
    return { valid: false, reason: 'expired', remainingDownloads: remaining };
  }
  if (link.downloadsUsed >= link.maxDownloads) {
    return { valid: false, reason: 'limit_reached', remainingDownloads: 0 };
  }
  return { valid: true, remainingDownloads: remaining };
}

export interface AppValidationInput {
  name: string;
  developer: string;
  category: string;
  tagline: string;
  description: string;
  version: string;
  packageName: string;
}

export function validateAppInput(input: AppValidationInput): string | null {
  if (!input.name.trim() || input.name.trim().length < 2) {
    return 'App name must be at least 2 characters.';
  }
  if (!input.developer.trim() || input.developer.trim().length < 2) {
    return 'Developer name is required.';
  }
  if (!APP_CATEGORIES.includes(input.category as AppCategory)) {
    return 'Please select a valid category.';
  }
  if (!input.tagline.trim() || input.tagline.trim().length < 6) {
    return 'Tagline must be at least 6 characters.';
  }
  if (!input.description.trim() || input.description.trim().length < 15) {
    return 'Description must be at least 15 characters.';
  }
  if (!/^\d+\.\d+\.\d+(-[a-zA-Z0-9.]+)?$/.test(input.version.trim())) {
    return 'Version must use semantic format (e.g. 1.0.0).';
  }
  if (!/^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/i.test(input.packageName.trim())) {
    return 'Package ID must use reverse-domain format (e.g. com.studio.app).';
  }
  return null;
}

export function validateReviewInput(input: {
  author: string;
  deviceModel: string;
  rating: number;
  comment: string;
}): string | null {
  if (!input.author.trim() || input.author.trim().length < 2) {
    return 'Please enter your name (at least 2 characters).';
  }
  if (!input.deviceModel.trim()) {
    return 'Please specify your device model.';
  }
  if (!Number.isFinite(input.rating) || input.rating < 1 || input.rating > 5) {
    return 'Rating must be between 1 and 5 stars.';
  }
  if (!input.comment.trim() || input.comment.trim().length < 8) {
    return 'Review comment must be at least 8 characters.';
  }
  return null;
}

export function slugifyAppName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'app-release';
}

export function isSafeMediaUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function buildUsbInstallCommands(app: Pick<AppListing, 'packageName' | 'packageFileName' | 'version' | 'sha256'>): string[] {
  return [
    `adb wait-for-device`,
    `adb shell getprop ro.build.version.sdk`,
    `verify-sha256 ${app.packageFileName} ${app.sha256.slice(0, 16)}...`,
    `adb push ${app.packageFileName} /data/local/tmp/${app.packageName}-${app.version}.apk`,
    `adb shell pm install -r -d /data/local/tmp/${app.packageName}-${app.version}.apk`,
    `adb shell rm -f /data/local/tmp/${app.packageName}-${app.version}.apk`,
  ];
}
