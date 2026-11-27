import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { AppListing, Review, SecureDownloadLink } from '../src/types/store.ts';
import { signDownloadToken } from './security.ts';
import type { StoredAdminCredential } from './security.ts';

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

export interface PersistedStore {
  adminCredential: StoredAdminCredential | null;
  apps: AppListing[];
  reviews: Review[];
  links: SecureDownloadLink[];
}

function buildSeedData(): PersistedStore {
  const now = new Date('2026-11-24T09:00:00Z');
  const iso = (daysAgo: number) =>
    new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1000).toISOString();

  const apps: AppListing[] = [
    {
      id: 'app-aether-studio',
      slug: 'aether-studio-daw',
      name: 'Aether Studio DAW',
      developer: 'Kuro Audio Lab',
      category: 'Media',
      tagline: 'Spatial synthesizer and 32-bit multi-track audio workstation',
      description:
        'Engineered for ultra-low-latency USB-C audio interfaces and touchscreen performance pads. Compose spatial stems, sculpt granular wavetables, and export lossless 96kHz masters directly from your Android tablet or handheld.',
      version: '2.4.0',
      buildNumber: 240,
      packageName: 'com.kuro.aetherstudio',
      sizeBytes: 50_541_363,
      sha256: '4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a',
      minAndroidApi: 30,
      iconUrl: '/src/assets/images/hero_aether_studio_1795541749690.jpg',
      heroImageUrl: '/src/assets/images/hero_aether_studio_1795541749690.jpg',
      media: [
        {
          id: 'm-1',
          type: 'image',
          url: '/src/assets/images/hero_aether_studio_1795541749690.jpg',
          caption: 'Modular spatial waveform rack and master bus',
        },
        {
          id: 'm-2',
          type: 'image',
          url: '/src/assets/images/app_orbit_usb_1795541751779.jpg',
          caption: 'Direct USB-C hardware bridge telemetry',
        },
      ],
      packageFileName: 'aether-studio-2.4.0.apk',
      packageUrl: '',
      releaseNotes:
        'Added 16-pad polyrhythmic sequencer, hardware MIDI over WebUSB bridge support, and Vulkan-accelerated spectrum analyzer.',
      featured: true,
      downloadsCount: 18420,
      createdAt: iso(45),
      updatedAt: iso(2),
    },
    {
      id: 'app-kuro-launcher',
      slug: 'kuro-console-launcher',
      name: 'Kuro Console Launcher',
      developer: 'Sora Systems',
      category: 'System',
      tagline: 'PS5-inspired console home interface for Android handhelds',
      description:
        'Transform any Android tablet, TV box, or gaming handheld into a living-room console experience. Features 120Hz card transitions, DualSense controller mapping, automatic cover-art indexing, and instant USB sideload hooks.',
      version: '3.1.2',
      buildNumber: 312,
      packageName: 'com.sora.kurolauncher',
      sizeBytes: 24_903_680,
      sha256: 'e7f6c011776e8db7cd330b54174fd76f7d0216b612387a5ffcfb81e6f0919683',
      minAndroidApi: 29,
      iconUrl: '/src/assets/images/app_kuro_launcher_1795541749971.jpg',
      heroImageUrl: '/src/assets/images/app_kuro_launcher_1795541749971.jpg',
      media: [
        {
          id: 'm-3',
          type: 'image',
          url: '/src/assets/images/app_kuro_launcher_1795541749971.jpg',
          caption: 'Console home deck running on handheld hardware',
        },
      ],
      packageFileName: 'kuro-launcher-3.1.2.apk',
      packageUrl: '',
      releaseNotes:
        'Improved DualSense adaptive trigger profiles, quick resume tile caching, and dynamic cobalt lighting presets.',
      featured: true,
      downloadsCount: 31250,
      createdAt: iso(60),
      updatedAt: iso(4),
    },
    {
      id: 'app-apex-drift',
      slug: 'apex-drift-telemetry',
      name: 'Apex Drift Telemetry',
      developer: 'Vanguard Interactive',
      category: 'Games',
      tagline: 'Night-circuit motorsport sim with live pit-wall telemetry',
      description:
        'Race high-downforce prototypes under wet night floodlights with dynamic tire-temperature physics and 120fps Vulkan shaders. Pair a second tablet over USB-C for an authentic pit-wall telemetry display.',
      version: '1.8.4',
      buildNumber: 184,
      packageName: 'com.vanguard.apexdrift',
      sizeBytes: 148_897_792,
      sha256: '7902699be42c8a8e46fbbb4501726517e86b22c56a189f7625a6da49081b2451',
      minAndroidApi: 31,
      iconUrl: '/src/assets/images/app_apex_drift_1795541751189.jpg',
      heroImageUrl: '/src/assets/images/app_apex_drift_1795541751189.jpg',
      media: [
        {
          id: 'm-4',
          type: 'image',
          url: '/src/assets/images/app_apex_drift_1795541751189.jpg',
          caption: 'Wet asphalt night endurance circuit at 120fps',
        },
      ],
      packageFileName: 'apex-drift-1.8.4.apk',
      packageUrl: '',
      releaseNotes:
        'New endurance night circuit, rain spray shader optimization, and controller force-feedback tuning.',
      featured: true,
      downloadsCount: 42910,
      createdAt: iso(90),
      updatedAt: iso(1),
    },
    {
      id: 'app-lumina-raw',
      slug: 'lumina-pro-raw',
      name: 'Lumina Pro RAW',
      developer: 'Halide Optics',
      category: 'Media',
      tagline: '14-bit computational RAW capture and cinema LUT grading',
      description:
        'Unlock full manual shutter, focus peaking, dual-gain ISO control, and real-time 3D LUT monitoring on supported camera2 sensors. Exports uncompressed DNG sequences and cinema-grade ProRes proxies.',
      version: '4.0.1',
      buildNumber: 401,
      packageName: 'com.halide.luminaraw',
      sizeBytes: 38_797_312,
      sha256: '2c624232cdd221771294dfbb310aca000a0df6ac8b66b696d90ef06fdefb64a3',
      minAndroidApi: 31,
      iconUrl: '/src/assets/images/app_lumina_raw_1795541750829.jpg',
      heroImageUrl: '/src/assets/images/app_lumina_raw_1795541750829.jpg',
      media: [
        {
          id: 'm-5',
          type: 'image',
          url: '/src/assets/images/app_lumina_raw_1795541750829.jpg',
          caption: 'Precision optical calibration and manual aperture rings',
        },
      ],
      packageFileName: 'lumina-pro-raw-4.0.1.apk',
      packageUrl: '',
      releaseNotes:
        'Added false-color exposure overlay, anamorphic desqueeze ratios, and batch DNG export.',
      featured: false,
      downloadsCount: 12680,
      createdAt: iso(34),
      updatedAt: iso(6),
    },
    {
      id: 'app-orbit-usb',
      slug: 'orbit-usb-debugger',
      name: 'Orbit USB Debugger',
      developer: 'Aether Systems',
      category: 'Developer Tools',
      tagline: 'WebUSB device inspector, packet bridge, and APK verifier',
      description:
        'Inspect attached Android builds, verify SHA-256 package signatures, stream live logcat filters, and benchmark USB 3.2 Gen 2 transfer throughput without installing desktop SDK bloat.',
      version: '1.5.0',
      buildNumber: 150,
      packageName: 'com.aether.orbitusb',
      sizeBytes: 14_680_064,
      sha256: '19581e27de7ced00ff1ce50b2047e7a567c76b1cbaebabe5ef03f7c3017bb5b7',
      minAndroidApi: 28,
      iconUrl: '/src/assets/images/app_orbit_usb_1795541751779.jpg',
      heroImageUrl: '/src/assets/images/app_orbit_usb_1795541751779.jpg',
      media: [
        {
          id: 'm-6',
          type: 'image',
          url: '/src/assets/images/app_orbit_usb_1795541751779.jpg',
          caption: 'Real-time voltage, clock, and USB packet oscilloscope',
        },
      ],
      packageFileName: 'orbit-usb-1.5.0.apk',
      packageUrl: '',
      releaseNotes:
        'Added WebUSB ADB key caching, USB-PD voltage rail monitor, and APK v3 signature parser.',
      featured: false,
      downloadsCount: 9840,
      createdAt: iso(25),
      updatedAt: iso(3),
    },
    {
      id: 'app-solaris-notes',
      slug: 'solaris-spatial-notes',
      name: 'Solaris Spatial Notes',
      developer: 'Monolith Workspace',
      category: 'Productivity',
      tagline: 'Infinite vector CAD sketchbook and technical PDF studio',
      description:
        'Built for industrial designers and architects using low-latency styluses. Layer crisp vector blueprints over multi-hundred-page PDF specs with zero ink lag and local-first encrypted backups.',
      version: '2.0.8',
      buildNumber: 208,
      packageName: 'com.monolith.solaris',
      sizeBytes: 31_457_280,
      sha256: '4a44dc15364204a80fe80e9039455cc1608281820fe2b24f1e5233ade6af1dd5',
      minAndroidApi: 30,
      iconUrl: '/src/assets/images/app_solaris_notes_1795541751806.jpg',
      heroImageUrl: '/src/assets/images/app_solaris_notes_1795541751806.jpg',
      media: [
        {
          id: 'm-7',
          type: 'image',
          url: '/src/assets/images/app_solaris_notes_1795541751806.jpg',
          caption: 'Precision dark-mode blueprint canvas with stylus support',
        },
      ],
      packageFileName: 'solaris-notes-2.0.8.apk',
      packageUrl: '',
      releaseNotes:
        'Added snap-to-grid isometric guides, SVG layer export, and split-screen reference pinning.',
      featured: false,
      downloadsCount: 15320,
      createdAt: iso(50),
      updatedAt: iso(5),
    },
  ];

  const reviews: Review[] = [
    {
      id: 'rev-101',
      appId: 'app-aether-studio',
      author: 'Maya Lin',
      deviceModel: 'Pixel 9 Pro',
      rating: 5,
      comment:
        'Flashed via WebUSB in under 10 seconds. The spatial reverb and USB-C audio routing feel rock solid.',
      createdAt: iso(5),
      featured: true,
    },
    {
      id: 'rev-102',
      appId: 'app-aether-studio',
      author: 'Devon Brooks',
      deviceModel: 'Galaxy Tab S10 Ultra',
      rating: 5,
      comment:
        'Cleanest dark-mode DAW UI on Android. Zero visual clutter when mixing live stems.',
      createdAt: iso(2),
    },
    {
      id: 'rev-103',
      appId: 'app-kuro-launcher',
      author: 'Kenji Sato',
      deviceModel: 'Odin 2 Portal',
      rating: 5,
      comment:
        'Feels indistinguishable from a home console dashboard. DualSense navigation works immediately.',
      createdAt: iso(4),
      featured: true,
    },
    {
      id: 'rev-104',
      appId: 'app-apex-drift',
      author: 'Elena Rostova',
      deviceModel: 'ROG Phone 9 Pro',
      rating: 5,
      comment:
        'Night rain reflections and 120Hz frame pacing are unreal. Pit telemetry over USB-C is a nice touch.',
      createdAt: iso(1),
    },
    {
      id: 'rev-105',
      appId: 'app-lumina-raw',
      author: 'Marcus Vance',
      deviceModel: 'Xperia 1 VI',
      rating: 4,
      comment:
        'Manual focus peaking is super responsive. Would love custom zebra threshold presets in the next build.',
      createdAt: iso(3),
    },
    {
      id: 'rev-106',
      appId: 'app-orbit-usb',
      author: 'Priya Nair',
      deviceModel: 'Pixel 8a',
      rating: 5,
      comment:
        'Replaced my desktop ADB workflow for quick APK checksum verification.',
      createdAt: iso(2),
    },
  ];

  const sampleToken1 = 'demo_press_review_aether_240';
  const sampleToken2 = 'demo_qa_team_kuro_312';

  const links: SecureDownloadLink[] = [
    {
      id: 'lnk-1',
      appId: 'app-aether-studio',
      label: 'Press Review Build',
      token: sampleToken1,
      signature: signDownloadToken(sampleToken1, 'app-aether-studio'),
      createdAt: iso(1),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      maxDownloads: 25,
      downloadsUsed: 4,
      revoked: false,
    },
    {
      id: 'lnk-2',
      appId: 'app-kuro-launcher',
      label: 'QA Handheld Distribution',
      token: sampleToken2,
      signature: signDownloadToken(sampleToken2, 'app-kuro-launcher'),
      createdAt: iso(2),
      expiresAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
      maxDownloads: 10,
      downloadsUsed: 2,
      revoked: false,
    },
  ];

  return {
    adminCredential: null,
    apps,
    reviews,
    links,
  };
}

export function ensureStorageInitialized(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    writeStore(buildSeedData());
  }
}

export function readStore(): PersistedStore {
  ensureStorageInitialized();
  const raw = fs.readFileSync(STORE_PATH, 'utf8');
  return JSON.parse(raw) as PersistedStore;
}

export function writeStore(store: PersistedStore): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}
