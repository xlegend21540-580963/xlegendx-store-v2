export type AppCategory =
  | 'Games'
  | 'Media'
  | 'Productivity'
  | 'Developer Tools'
  | 'System';

export type SortMode = 'featured' | 'rating' | 'downloads' | 'newest';

export interface MediaItem {
  id: string;
  type: 'image' | 'video';
  url: string;
  caption: string;
}

export interface Review {
  id: string;
  appId: string;
  author: string;
  deviceModel: string;
  rating: number;
  comment: string;
  createdAt: string;
  featured?: boolean;
}

export interface SecureDownloadLink {
  id: string;
  appId: string;
  label: string;
  token: string;
  signature: string;
  createdAt: string;
  expiresAt: string;
  maxDownloads: number;
  downloadsUsed: number;
  revoked: boolean;
}

export interface AppListing {
  id: string;
  slug: string;
  name: string;
  developer: string;
  category: AppCategory;
  tagline: string;
  description: string;
  version: string;
  buildNumber: number;
  packageName: string;
  sizeBytes: number;
  sha256: string;
  minAndroidApi: number;
  iconUrl: string;
  heroImageUrl: string;
  media: MediaItem[];
  packageFileName: string;
  packageUrl: string;
  releaseNotes: string;
  featured: boolean;
  downloadsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface RatingSummary {
  average: number;
  count: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
}

export interface AuthStatus {
  configured: boolean;
  usingEnvSecret: boolean;
  authenticated: boolean;
}

export type UsbInstallStage =
  | 'ready'
  | 'connecting'
  | 'authorizing'
  | 'transferring'
  | 'verifying'
  | 'complete'
  | 'error';

export interface UsbDeviceInfo {
  name: string;
  manufacturer: string;
  serial: string;
  androidVersion: string;
  mode: 'hardware' | 'simulated';
}
