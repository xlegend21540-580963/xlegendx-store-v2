import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import {
  isSafeMediaUrl,
  slugifyAppName,
  validateAppInput,
  validateDownloadLinkState,
  validateReviewInput,
} from './src/lib/storeLogic.ts';
import type { AppListing, MediaItem, Review, SecureDownloadLink } from './src/types/store.ts';
import {
  createSessionToken,
  hashPasscode,
  resolveInsideBase,
  signDownloadToken,
  verifyDownloadSignature,
  verifyEnvPasscode,
  verifyPasscodeHash,
  verifySessionToken,
} from './server/security.ts';
import {
  ensureStorageInitialized,
  readStore,
  UPLOADS_DIR,
  writeStore,
} from './server/storage.ts';

const PORT = 3000;

const ALLOWED_IMAGE_MIME = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const ALLOWED_VIDEO_MIME = new Set(['video/mp4', 'video/webm', 'video/quicktime']);
const ALLOWED_PACKAGE_EXT = new Set(['.apk', '.zip', '.aab', '.bin', '.wasm']);

ensureStorageInitialized();

const uploadStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, '');
    const safeExt = ext && ext.length <= 10 ? ext : '.bin';
    cb(null, `${crypto.randomUUID()}${safeExt}`);
  },
});

const upload = multer({
  storage: uploadStorage,
  limits: {
    fileSize: 60 * 1024 * 1024, // 60 MB cap per upload
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const isImage = ALLOWED_IMAGE_MIME.has(file.mimetype);
    const isVideo = ALLOWED_VIDEO_MIME.has(file.mimetype);
    const isPackage = ALLOWED_PACKAGE_EXT.has(ext);
    if (isImage || isVideo || isPackage) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file format. Upload PNG/JPG/WebP images, MP4/WebM videos, or APK/ZIP/AAB packages.'));
    }
  },
});

function extractBearerToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return undefined;
  return header.slice('Bearer '.length).trim();
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Developer authentication required.' });
    return;
  }
  next();
}

function getEnvAdminPasscode(): string {
  return process.env.ADMIN_PASSCODE?.trim() || '';
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));

  // Serve uploaded images, videos, and media safely with range support
  app.use('/uploads', (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });
  app.use('/uploads', express.static(UPLOADS_DIR, { fallthrough: false }));

  // --- Auth Routes ---
  app.get('/api/auth/status', (req, res) => {
    const store = readStore();
    const envPass = getEnvAdminPasscode();
    const token = extractBearerToken(req);
    const authenticated = Boolean(verifySessionToken(token));
    res.json({
      configured: Boolean(envPass || store.adminCredential),
      usingEnvSecret: Boolean(envPass),
      authenticated,
    });
  });

  app.post('/api/auth/claim', (req, res) => {
    const envPass = getEnvAdminPasscode();
    const store = readStore();
    if (envPass || store.adminCredential) {
      res.status(409).json({ error: 'Developer passcode is already configured. Please sign in.' });
      return;
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 6 || passcode.length > 128) {
      res.status(400).json({ error: 'Passcode must be between 6 and 128 characters.' });
      return;
    }

    store.adminCredential = hashPasscode(passcode);
    writeStore(store);

    const token = createSessionToken();
    res.status(201).json({ token, configured: true, authenticated: true });
  });

  app.post('/api/auth/login', (req, res) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    if (!passcode) {
      res.status(400).json({ error: 'Passcode is required.' });
      return;
    }

    const envPass = getEnvAdminPasscode();
    const store = readStore();

    let valid = false;
    if (envPass) {
      valid = verifyEnvPasscode(passcode, envPass);
    } else if (store.adminCredential) {
      valid = verifyPasscodeHash(passcode, store.adminCredential);
    } else {
      res.status(400).json({ error: 'No passcode configured yet. Set up your developer passcode first.' });
      return;
    }

    if (!valid) {
      res.status(401).json({ error: 'Invalid developer passcode.' });
      return;
    }

    const token = createSessionToken();
    res.json({ token, configured: true, authenticated: true });
  });

  // --- Public Storefront Routes ---
  app.get('/api/store', (_req, res) => {
    const store = readStore();
    res.json({
      apps: store.apps,
      reviews: store.reviews,
    });
  });

  app.post('/api/apps/:id/reviews', (req, res) => {
    const store = readStore();
    const targetApp = store.apps.find((a) => a.id === req.params.id);
    if (!targetApp) {
      res.status(404).json({ error: 'App listing not found.' });
      return;
    }

    const author = typeof req.body?.author === 'string' ? req.body.author.trim() : '';
    const deviceModel = typeof req.body?.deviceModel === 'string' ? req.body.deviceModel.trim() : '';
    const rating = Number(req.body?.rating);
    const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim() : '';

    const validationError = validateReviewInput({ author, deviceModel, rating, comment });
    if (validationError) {
      res.status(400).json({ error: validationError });
      return;
    }

    const review: Review = {
      id: `rev-${crypto.randomUUID().slice(0, 8)}`,
      appId: targetApp.id,
      author: author.slice(0, 60),
      deviceModel: deviceModel.slice(0, 60),
      rating: Math.min(5, Math.max(1, Math.round(rating))),
      comment: comment.slice(0, 800),
      createdAt: new Date().toISOString(),
    };

    store.reviews.unshift(review);
    writeStore(store);

    res.status(201).json({ review, reviews: store.reviews });
  });

  app.post('/api/apps/:id/public-download-token', (req, res) => {
    const store = readStore();
    const targetApp = store.apps.find((a) => a.id === req.params.id);
    if (!targetApp) {
      res.status(404).json({ error: 'App listing not found.' });
      return;
    }

    const token = crypto.randomBytes(20).toString('hex');
    const signature = signDownloadToken(token, targetApp.id);
    const link: SecureDownloadLink = {
      id: `lnk-${crypto.randomUUID().slice(0, 8)}`,
      appId: targetApp.id,
      label: 'Storefront Direct Session',
      token,
      signature,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      maxDownloads: 2,
      downloadsUsed: 0,
      revoked: false,
    };

    store.links.unshift(link);
    writeStore(store);

    res.status(201).json({
      downloadPath: `/api/download/${encodeURIComponent(token)}?sig=${encodeURIComponent(signature)}`,
      expiresAt: link.expiresAt,
      sha256: targetApp.sha256,
    });
  });

  app.post('/api/apps/:id/usb-install-complete', (req, res) => {
    const store = readStore();
    const targetApp = store.apps.find((a) => a.id === req.params.id);
    if (!targetApp) {
      res.status(404).json({ error: 'App listing not found.' });
      return;
    }
    targetApp.downloadsCount += 1;
    writeStore(store);
    res.json({ downloadsCount: targetApp.downloadsCount });
  });

  app.get('/api/download/:token', (req, res) => {
    const store = readStore();
    const token = req.params.token;
    const sig = typeof req.query.sig === 'string' ? req.query.sig : '';

    const link = store.links.find((l) => l.token === token);
    if (!link) {
      res.status(404).json({ error: 'Download link not found.' });
      return;
    }

    if (!verifyDownloadSignature(link.token, link.appId, sig)) {
      res.status(403).json({ error: 'Invalid download signature.' });
      return;
    }

    const check = validateDownloadLinkState(link);
    if (!check.valid) {
      const msg =
        check.reason === 'revoked'
          ? 'This download link has been revoked by the developer.'
          : check.reason === 'expired'
            ? 'This secure download link has expired.'
            : 'This download link has reached its maximum download limit.';
      res.status(410).json({ error: msg, reason: check.reason });
      return;
    }

    const targetApp = store.apps.find((a) => a.id === link.appId);
    if (!targetApp) {
      res.status(404).json({ error: 'Associated app release not found.' });
      return;
    }

    link.downloadsUsed += 1;
    targetApp.downloadsCount += 1;
    writeStore(store);

    const safeFileName = path.basename(targetApp.packageFileName || `${targetApp.slug}.apk`).replace(/[^a-zA-Z0-9._-]/g, '_');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');

    if (targetApp.packageUrl && targetApp.packageUrl.startsWith('/uploads/')) {
      const uploadName = targetApp.packageUrl.slice('/uploads/'.length);
      const resolved = resolveInsideBase(UPLOADS_DIR, uploadName);
      if (resolved && fs.existsSync(resolved)) {
        res.sendFile(resolved);
        return;
      }
    }

    // Verified release bundle manifest payload for seeded apps
    const manifestPayload = JSON.stringify(
      {
        store: 'XlegendX Store',
        appId: targetApp.id,
        name: targetApp.name,
        packageName: targetApp.packageName,
        version: targetApp.version,
        buildNumber: targetApp.buildNumber,
        sha256: targetApp.sha256,
        minAndroidApi: targetApp.minAndroidApi,
        issuedAt: new Date().toISOString(),
        signedTokenId: link.id,
      },
      null,
      2
    );
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.send(Buffer.from(manifestPayload, 'utf8'));
  });

  // --- Protected Developer Dashboard Routes ---
  app.post('/api/uploads', requireAdmin, (req, res) => {
    upload.single('file')(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed.' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'No file attached.' });
        return;
      }

      const resolved = resolveInsideBase(UPLOADS_DIR, req.file.filename);
      if (!resolved) {
        res.status(400).json({ error: 'Invalid upload destination.' });
        return;
      }

      const fileBuffer = fs.readFileSync(resolved);
      const sha256 = crypto.createHash('sha256').update(fileBuffer).digest('hex');

      const kind = ALLOWED_IMAGE_MIME.has(req.file.mimetype)
        ? 'image'
        : ALLOWED_VIDEO_MIME.has(req.file.mimetype)
          ? 'video'
          : 'package';

      res.status(201).json({
        url: `/uploads/${encodeURIComponent(req.file.filename)}`,
        fileName: path.basename(req.file.originalname),
        sizeBytes: req.file.size,
        sha256,
        kind,
      });
    });
  });

  app.post('/api/apps', requireAdmin, (req, res) => {
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const developer = typeof body.developer === 'string' ? body.developer.trim() : '';
    const category = typeof body.category === 'string' ? body.category.trim() : '';
    const tagline = typeof body.tagline === 'string' ? body.tagline.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const version = typeof body.version === 'string' ? body.version.trim() : '';
    const packageName = typeof body.packageName === 'string' ? body.packageName.trim() : '';
    const releaseNotes = typeof body.releaseNotes === 'string' ? body.releaseNotes.trim() : 'Initial release.';

    const errMsg = validateAppInput({
      name,
      developer,
      category,
      tagline,
      description,
      version,
      packageName,
    });
    if (errMsg) {
      res.status(400).json({ error: errMsg });
      return;
    }

    const iconUrl =
      typeof body.iconUrl === 'string' && isSafeMediaUrl(body.iconUrl)
        ? body.iconUrl.trim()
        : '/src/assets/images/app_orbit_usb_1795541751779.jpg';

    const heroImageUrl =
      typeof body.heroImageUrl === 'string' && isSafeMediaUrl(body.heroImageUrl)
        ? body.heroImageUrl.trim()
        : iconUrl;

    const rawMedia = Array.isArray(body.media) ? body.media : [];
    const media: MediaItem[] = rawMedia
      .filter(
        (m: unknown): m is MediaItem =>
          Boolean(m) &&
          typeof m === 'object' &&
          ((m as MediaItem).type === 'image' || (m as MediaItem).type === 'video') &&
          typeof (m as MediaItem).url === 'string' &&
          isSafeMediaUrl((m as MediaItem).url)
      )
      .map((m: MediaItem) => ({
        id: m.id || `m-${crypto.randomUUID().slice(0, 8)}`,
        type: m.type,
        url: m.url.trim(),
        caption: typeof m.caption === 'string' ? m.caption.slice(0, 120) : '',
      }));

    if (media.length === 0) {
      media.push({
        id: `m-${crypto.randomUUID().slice(0, 8)}`,
        type: 'image',
        url: heroImageUrl,
        caption: `${name} showcase`,
      });
    }

    const nowIso = new Date().toISOString();
    const slug = `${slugifyAppName(name)}-${crypto.randomBytes(2).toString('hex')}`;
    const sizeBytes =
      typeof body.sizeBytes === 'number' && body.sizeBytes > 0 ? Math.floor(body.sizeBytes) : 18_450_000;
    const sha256 =
      typeof body.sha256 === 'string' && /^[a-f0-9]{64}$/i.test(body.sha256)
        ? body.sha256.toLowerCase()
        : crypto.createHash('sha256').update(`${packageName}:${version}:${nowIso}`).digest('hex');

    const newApp: AppListing = {
      id: `app-${crypto.randomUUID().slice(0, 8)}`,
      slug,
      name,
      developer,
      category: category as AppListing['category'],
      tagline,
      description,
      version,
      buildNumber: Number(body.buildNumber) > 0 ? Math.floor(Number(body.buildNumber)) : 100,
      packageName,
      sizeBytes,
      sha256,
      minAndroidApi: Number(body.minAndroidApi) >= 24 ? Math.floor(Number(body.minAndroidApi)) : 30,
      iconUrl,
      heroImageUrl,
      media,
      packageFileName:
        typeof body.packageFileName === 'string' && body.packageFileName.trim()
          ? path.basename(body.packageFileName.trim())
          : `${slug}-${version}.apk`,
      packageUrl:
        typeof body.packageUrl === 'string' && isSafeMediaUrl(body.packageUrl) ? body.packageUrl.trim() : '',
      releaseNotes,
      featured: Boolean(body.featured),
      downloadsCount: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const store = readStore();
    store.apps.unshift(newApp);
    writeStore(store);

    res.status(201).json({ app: newApp, apps: store.apps });
  });

  app.put('/api/apps/:id', requireAdmin, (req, res) => {
    const store = readStore();
    const index = store.apps.findIndex((a) => a.id === req.params.id);
    if (index === -1) {
      res.status(404).json({ error: 'App listing not found.' });
      return;
    }

    const existing = store.apps[index];
    const body = req.body ?? {};
    const nextInput = {
      name: typeof body.name === 'string' ? body.name.trim() : existing.name,
      developer: typeof body.developer === 'string' ? body.developer.trim() : existing.developer,
      category: typeof body.category === 'string' ? body.category.trim() : existing.category,
      tagline: typeof body.tagline === 'string' ? body.tagline.trim() : existing.tagline,
      description: typeof body.description === 'string' ? body.description.trim() : existing.description,
      version: typeof body.version === 'string' ? body.version.trim() : existing.version,
      packageName: typeof body.packageName === 'string' ? body.packageName.trim() : existing.packageName,
    };

    const errMsg = validateAppInput(nextInput);
    if (errMsg) {
      res.status(400).json({ error: errMsg });
      return;
    }

    const updatedMedia = Array.isArray(body.media)
      ? body.media
          .filter(
            (m: unknown): m is MediaItem =>
              Boolean(m) &&
              typeof m === 'object' &&
              ((m as MediaItem).type === 'image' || (m as MediaItem).type === 'video') &&
              typeof (m as MediaItem).url === 'string' &&
              isSafeMediaUrl((m as MediaItem).url)
          )
          .map((m: MediaItem) => ({
            id: m.id || `m-${crypto.randomUUID().slice(0, 8)}`,
            type: m.type,
            url: m.url.trim(),
            caption: typeof m.caption === 'string' ? m.caption.slice(0, 120) : '',
          }))
      : existing.media;

    const updated: AppListing = {
      ...existing,
      ...nextInput,
      category: nextInput.category as AppListing['category'],
      iconUrl:
        typeof body.iconUrl === 'string' && isSafeMediaUrl(body.iconUrl)
          ? body.iconUrl.trim()
          : existing.iconUrl,
      heroImageUrl:
        typeof body.heroImageUrl === 'string' && isSafeMediaUrl(body.heroImageUrl)
          ? body.heroImageUrl.trim()
          : existing.heroImageUrl,
      media: updatedMedia.length > 0 ? updatedMedia : existing.media,
      packageFileName:
        typeof body.packageFileName === 'string' && body.packageFileName.trim()
          ? path.basename(body.packageFileName.trim())
          : existing.packageFileName,
      packageUrl:
        typeof body.packageUrl === 'string' && isSafeMediaUrl(body.packageUrl)
          ? body.packageUrl.trim()
          : existing.packageUrl,
      sizeBytes:
        typeof body.sizeBytes === 'number' && body.sizeBytes > 0
          ? Math.floor(body.sizeBytes)
          : existing.sizeBytes,
      sha256:
        typeof body.sha256 === 'string' && /^[a-f0-9]{64}$/i.test(body.sha256)
          ? body.sha256.toLowerCase()
          : existing.sha256,
      releaseNotes:
        typeof body.releaseNotes === 'string' ? body.releaseNotes.trim() : existing.releaseNotes,
      featured: typeof body.featured === 'boolean' ? body.featured : existing.featured,
      updatedAt: new Date().toISOString(),
    };

    store.apps[index] = updated;
    writeStore(store);
    res.json({ app: updated, apps: store.apps });
  });

  app.delete('/api/apps/:id', requireAdmin, (req, res) => {
    const store = readStore();
    const exists = store.apps.some((a) => a.id === req.params.id);
    if (!exists) {
      res.status(404).json({ error: 'App listing not found.' });
      return;
    }

    store.apps = store.apps.filter((a) => a.id !== req.params.id);
    store.reviews = store.reviews.filter((r) => r.appId !== req.params.id);
    store.links = store.links.filter((l) => l.appId !== req.params.id);
    writeStore(store);

    res.json({ apps: store.apps, reviews: store.reviews, links: store.links });
  });

  app.get('/api/links', requireAdmin, (_req, res) => {
    const store = readStore();
    res.json({ links: store.links });
  });

  app.post('/api/links', requireAdmin, (req, res) => {
    const store = readStore();
    const appId = typeof req.body?.appId === 'string' ? req.body.appId : '';
    const targetApp = store.apps.find((a) => a.id === appId);
    if (!targetApp) {
      res.status(404).json({ error: 'Selected app listing not found.' });
      return;
    }

    const label = typeof req.body?.label === 'string' ? req.body.label.trim() : 'Release Link';
    const expiresInMinutes = Math.min(43200, Math.max(5, Number(req.body?.expiresInMinutes) || 1440));
    const maxDownloads = Math.min(10000, Math.max(1, Math.floor(Number(req.body?.maxDownloads) || 10)));

    const token = crypto.randomBytes(20).toString('hex');
    const signature = signDownloadToken(token, targetApp.id);

    const link: SecureDownloadLink = {
      id: `lnk-${crypto.randomUUID().slice(0, 8)}`,
      appId: targetApp.id,
      label: label.slice(0, 80) || 'Release Link',
      token,
      signature,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + expiresInMinutes * 60 * 1000).toISOString(),
      maxDownloads,
      downloadsUsed: 0,
      revoked: false,
    };

    store.links.unshift(link);
    writeStore(store);
    res.status(201).json({ link, links: store.links });
  });

  app.post('/api/links/:id/revoke', requireAdmin, (req, res) => {
    const store = readStore();
    const link = store.links.find((l) => l.id === req.params.id);
    if (!link) {
      res.status(404).json({ error: 'Download link not found.' });
      return;
    }
    link.revoked = true;
    writeStore(store);
    res.json({ link, links: store.links });
  });

  app.delete('/api/reviews/:id', requireAdmin, (req, res) => {
    const store = readStore();
    const before = store.reviews.length;
    store.reviews = store.reviews.filter((r) => r.id !== req.params.id);
    if (store.reviews.length === before) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    writeStore(store);
    res.json({ reviews: store.reviews });
  });

  app.patch('/api/reviews/:id', requireAdmin, (req, res) => {
    const store = readStore();
    const review = store.reviews.find((r) => r.id === req.params.id);
    if (!review) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    if (typeof req.body?.featured === 'boolean') {
      review.featured = req.body.featured;
    }
    writeStore(store);
    res.json({ review, reviews: store.reviews });
  });

  // --- Vite / Static Frontend Serving ---
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`XlegendX Store running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start XlegendX Store server:', err);
  process.exit(1);
});
