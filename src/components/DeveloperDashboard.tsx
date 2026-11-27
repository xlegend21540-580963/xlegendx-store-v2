import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Film,
  ImagePlus,
  KeyRound,
  Link2,
  Lock,
  MessageSquare,
  Package,
  Plus,
  ShieldAlert,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  APP_CATEGORIES,
  computeRatingSummary,
  formatBytes,
  formatCompactNumber,
  validateAppInput,
  validateDownloadLinkState,
} from '../lib/storeLogic';
import type {
  AppCategory,
  AppListing,
  AuthStatus,
  MediaItem,
  Review,
  SecureDownloadLink,
} from '../types/store';
import { ResilientImage } from './ResilientImage';

type DashboardTab = 'listings' | 'publish' | 'links' | 'reviews';

interface DeveloperDashboardProps {
  apps: AppListing[];
  reviews: Review[];
  authStatus: AuthStatus;
  authToken: string | null;
  onAuthenticated: (token: string) => void;
  onLogout: () => void;
  onAppsUpdated: (apps: AppListing[]) => void;
  onReviewsUpdated: (reviews: Review[]) => void;
  onViewApp: (app: AppListing) => void;
}

export function DeveloperDashboard({
  apps,
  reviews,
  authStatus,
  authToken,
  onAuthenticated,
  onLogout,
  onAppsUpdated,
  onReviewsUpdated,
  onViewApp,
}: DeveloperDashboardProps) {
  const [passcodeInput, setPasscodeInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<DashboardTab>('listings');
  const [links, setLinks] = useState<SecureDownloadLink[]>([]);
  const [linksLoading, setLinksLoading] = useState(false);

  // Publish / Edit Form State
  const [editingAppId, setEditingAppId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [developer, setDeveloper] = useState('');
  const [category, setCategory] = useState<AppCategory>('Games');
  const [version, setVersion] = useState('1.0.0');
  const [packageName, setPackageName] = useState('');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [releaseNotes, setReleaseNotes] = useState('Initial public release.');
  const [featured, setFeatured] = useState(true);
  const [iconUrl, setIconUrl] = useState('');
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [packageFileName, setPackageFileName] = useState('');
  const [packageUrl, setPackageUrl] = useState('');
  const [sizeBytes, setSizeBytes] = useState(18_450_000);
  const [sha256, setSha256] = useState('');
  const [uploadingKind, setUploadingKind] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [savingApp, setSavingApp] = useState(false);

  // Secure Link Builder State
  const [linkAppId, setLinkAppId] = useState(apps[0]?.id || '');
  const [linkLabel, setLinkLabel] = useState('Beta Tester Build');
  const [linkExpiryMinutes, setLinkExpiryMinutes] = useState(1440);
  const [linkMaxDownloads, setLinkMaxDownloads] = useState(10);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [creatingLink, setCreatingLink] = useState(false);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);

  // Review Filter State
  const [reviewAppFilter, setReviewAppFilter] = useState<string>('all');

  useEffect(() => {
    if (!linkAppId && apps.length > 0) {
      setLinkAppId(apps[0].id);
    }
  }, [apps, linkAppId]);

  useEffect(() => {
    if (!authToken) return;
    let cancelled = false;
    setLinksLoading(true);
    fetch('/api/links', {
      headers: { Authorization: `Bearer ${authToken}` },
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Failed to load links'))))
      .then((data) => {
        if (!cancelled && Array.isArray(data.links)) {
          setLinks(data.links);
        }
      })
      .catch(() => {
        // Handled cleanly via empty state
      })
      .finally(() => {
        if (!cancelled) setLinksLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authToken]);

  async function handleAuthSubmit(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    if (passcodeInput.trim().length < 4) {
      setAuthError('Enter your developer passcode.');
      return;
    }

    setAuthLoading(true);
    try {
      const endpoint = authStatus.configured ? '/api/auth/login' : '/api/auth/claim';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed.');
      }
      setPasscodeInput('');
      onAuthenticated(data.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthLoading(false);
    }
  }

  function resetPublishForm() {
    setEditingAppId(null);
    setName('');
    setDeveloper('');
    setCategory('Games');
    setVersion('1.0.0');
    setPackageName('');
    setTagline('');
    setDescription('');
    setReleaseNotes('Initial public release.');
    setFeatured(true);
    setIconUrl('');
    setMedia([]);
    setPackageFileName('');
    setPackageUrl('');
    setSizeBytes(18_450_000);
    setSha256('');
    setFormError(null);
    setFormSuccess(null);
  }

  function startEditApp(app: AppListing) {
    setEditingAppId(app.id);
    setName(app.name);
    setDeveloper(app.developer);
    setCategory(app.category);
    setVersion(app.version);
    setPackageName(app.packageName);
    setTagline(app.tagline);
    setDescription(app.description);
    setReleaseNotes(app.releaseNotes);
    setFeatured(app.featured);
    setIconUrl(app.iconUrl);
    setMedia(app.media);
    setPackageFileName(app.packageFileName);
    setPackageUrl(app.packageUrl);
    setSizeBytes(app.sizeBytes);
    setSha256(app.sha256);
    setFormError(null);
    setFormSuccess(null);
    setActiveTab('publish');
  }

  async function uploadSingleFile(file: File, role: 'icon' | 'gallery' | 'video' | 'package') {
    if (!authToken) return;
    setUploadingKind(role);
    setFormError(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/uploads', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Upload failed.');
      }

      if (role === 'icon') {
        setIconUrl(data.url);
      } else if (role === 'gallery') {
        setMedia((prev) => [
          ...prev,
          {
            id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            type: 'image',
            url: data.url,
            caption: data.fileName.replace(/\.[^.]+$/, ''),
          },
        ]);
      } else if (role === 'video') {
        setMedia((prev) => [
          ...prev,
          {
            id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            type: 'video',
            url: data.url,
            caption: data.fileName.replace(/\.[^.]+$/, ''),
          },
        ]);
      } else if (role === 'package') {
        setPackageFileName(data.fileName);
        setPackageUrl(data.url);
        setSizeBytes(data.sizeBytes);
        setSha256(data.sha256);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'File upload failed.');
    } finally {
      setUploadingKind(null);
    }
  }

  async function handleFileInputChange(
    e: ChangeEvent<HTMLInputElement>,
    role: 'icon' | 'gallery' | 'video' | 'package'
  ) {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    for (const f of Array.from(files)) {
      await uploadSingleFile(f, role);
    }
    e.target.value = '';
  }

  async function handleSaveApp(e: FormEvent) {
    e.preventDefault();
    if (!authToken) return;
    setFormError(null);
    setFormSuccess(null);

    const validationErr = validateAppInput({
      name,
      developer,
      category,
      tagline,
      description,
      version,
      packageName,
    });
    if (validationErr) {
      setFormError(validationErr);
      return;
    }

    const firstImage = media.find((m) => m.type === 'image')?.url;
    const resolvedIcon =
      iconUrl || firstImage || '/src/assets/images/app_orbit_usb_1795541751779.jpg';
    const resolvedHero = firstImage || resolvedIcon;

    setSavingApp(true);
    try {
      const endpoint = editingAppId
        ? `/api/apps/${encodeURIComponent(editingAppId)}`
        : '/api/apps';
      const method = editingAppId ? 'PUT' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          name,
          developer,
          category,
          tagline,
          description,
          version,
          packageName,
          releaseNotes,
          featured,
          iconUrl: resolvedIcon,
          heroImageUrl: resolvedHero,
          media,
          packageFileName: packageFileName || undefined,
          packageUrl: packageUrl || undefined,
          sizeBytes,
          sha256: sha256 || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not save app listing.');
      }

      onAppsUpdated(data.apps);
      setFormSuccess(
        editingAppId ? `Updated "${data.app.name}" successfully.` : `Published "${data.app.name}" to the storefront.`
      );
      if (!editingAppId) {
        resetPublishForm();
        setFormSuccess(`Published "${data.app.name}" to the storefront.`);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSavingApp(false);
    }
  }

  async function handleDeleteApp(app: AppListing) {
    if (!authToken) return;
    const res = await fetch(`/api/apps/${encodeURIComponent(app.id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.ok) {
      const data = await res.json();
      onAppsUpdated(data.apps);
      onReviewsUpdated(data.reviews);
      setLinks(data.links);
    }
  }

  async function handleCreateLink(e: FormEvent) {
    e.preventDefault();
    if (!authToken || !linkAppId) return;
    setLinkError(null);
    setCreatingLink(true);
    try {
      const res = await fetch('/api/links', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          appId: linkAppId,
          label: linkLabel,
          expiresInMinutes: linkExpiryMinutes,
          maxDownloads: linkMaxDownloads,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate signed link.');
      }
      setLinks(data.links);
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : 'Failed to create link.');
    } finally {
      setCreatingLink(false);
    }
  }

  async function handleRevokeLink(linkId: string) {
    if (!authToken) return;
    const res = await fetch(`/api/links/${encodeURIComponent(linkId)}/revoke`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.ok) {
      const data = await res.json();
      setLinks(data.links);
    }
  }

  async function handleDeleteReview(reviewId: string) {
    if (!authToken) return;
    const res = await fetch(`/api/reviews/${encodeURIComponent(reviewId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.ok) {
      const data = await res.json();
      onReviewsUpdated(data.reviews);
    }
  }

  async function handleToggleFeatureReview(rev: Review) {
    if (!authToken) return;
    const res = await fetch(`/api/reviews/${encodeURIComponent(rev.id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ featured: !rev.featured }),
    });
    if (res.ok) {
      const data = await res.json();
      onReviewsUpdated(data.reviews);
    }
  }

  function copySignedUrl(link: SecureDownloadLink) {
    const fullUrl = `${window.location.origin}/api/download/${encodeURIComponent(link.token)}?sig=${encodeURIComponent(link.signature)}`;
    navigator.clipboard?.writeText(fullUrl).catch(() => {});
    setCopiedLinkId(link.id);
    window.setTimeout(() => setCopiedLinkId(null), 2000);
  }

  // Gate: Claim Passcode or Sign In
  if (!authToken) {
    return (
      <section className="max-w-md mx-auto my-12 rounded-2xl border border-white/[0.1] bg-[#0D121E] p-7 sm:p-8 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#0070D1]/20 border border-[#0A84FF]/40 flex items-center justify-center text-[#38BDF8]">
            <KeyRound className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-white">
              {authStatus.configured ? 'Developer Hub Sign In' : 'Claim Developer Hub'}
            </h1>
            <p className="text-xs text-slate-400">
              {authStatus.configured
                ? 'Enter your developer passcode to manage listings and download links.'
                : 'Set a passcode (6+ characters) to protect your store dashboard.'}
            </p>
          </div>
        </div>

        <form onSubmit={handleAuthSubmit} className="space-y-4">
          <div>
            <label htmlFor="dev-passcode" className="block text-xs font-medium text-slate-300 mb-1.5">
              {authStatus.configured ? 'Developer Passcode' : 'Create Passcode'}
            </label>
            <input
              id="dev-passcode"
              type="password"
              value={passcodeInput}
              onChange={(e) => setPasscodeInput(e.target.value)}
              placeholder={authStatus.configured ? 'Enter passcode' : 'Minimum 6 characters'}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#07090F] border border-white/[0.1] text-sm text-white placeholder:text-slate-500 focus:border-[#0A84FF] focus:outline-none"
            />
          </div>

          {authError && (
            <p role="alert" className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
              {authError}
            </p>
          )}

          <button
            type="submit"
            disabled={authLoading}
            className="w-full py-2.5 px-4 rounded-xl bg-[#0070D1] hover:bg-[#0A84FF] text-white text-sm font-semibold transition-colors disabled:opacity-60 ps5-focus-ring"
          >
            {authLoading
              ? 'Verifying...'
              : authStatus.configured
                ? 'Unlock Dashboard'
                : 'Set Passcode & Enter'}
          </button>
        </form>
      </section>
    );
  }

  const totalDownloads = apps.reduce((sum, a) => sum + a.downloadsCount, 0);
  const activeLinksCount = links.filter((l) => validateDownloadLinkState(l).valid).length;
  const avgStoreRating = computeRatingSummary(reviews).average;
  const filteredReviews =
    reviewAppFilter === 'all' ? reviews : reviews.filter((r) => r.appId === reviewAppFilter);

  return (
    <div className="space-y-8">
      {/* Dashboard Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/[0.08] pb-6">
        <div>
          <p className="text-xs text-[#38BDF8] font-medium mb-1">Developer Console</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Store Management & Distribution
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              resetPublishForm();
              setActiveTab('publish');
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0070D1] hover:bg-[#0A84FF] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ps5-focus-ring"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            New App Listing
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="px-4 py-2.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.1] text-slate-200 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ps5-focus-ring"
          >
            Lock Hub
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-white/[0.08] bg-[#0D121E] p-5">
          <div className="text-xs text-slate-400">Published Apps</div>
          <div className="font-display text-2xl font-bold tabular-nums text-white mt-1">
            {apps.length}
          </div>
        </div>
        <div className="rounded-xl border border-white/[0.08] bg-[#0D121E] p-5">
          <div className="text-xs text-slate-400">Total Installs & Downloads</div>
          <div className="font-display text-2xl font-bold tabular-nums text-white mt-1">
            {formatCompactNumber(totalDownloads)}
          </div>
        </div>
        <div className="rounded-xl border border-white/[0.08] bg-[#0D121E] p-5">
          <div className="text-xs text-slate-400">Store Rating ({reviews.length} reviews)</div>
          <div className="font-display text-2xl font-bold tabular-nums text-white mt-1">
            {reviews.length > 0 ? avgStoreRating.toFixed(1) : '—'}
          </div>
        </div>
        <div className="rounded-xl border border-white/[0.08] bg-[#0D121E] p-5">
          <div className="text-xs text-slate-400">Active Signed Links</div>
          <div className="font-display text-2xl font-bold tabular-nums text-white mt-1">
            {activeLinksCount}
          </div>
        </div>
      </div>

      {/* Dashboard Navigation Tabs */}
      <div
        className="flex items-center gap-1.5 p-1 rounded-xl bg-[#0E1320] border border-white/[0.08] w-fit overflow-x-auto"
        role="tablist"
        aria-label="Developer dashboard sections"
      >
        {(
          [
            { id: 'listings', label: 'Listings' },
            { id: 'publish', label: editingAppId ? 'Edit Listing' : 'Publish App' },
            { id: 'links', label: 'Secure Links' },
            { id: 'reviews', label: 'User Reviews' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ps5-focus-ring ${
              activeTab === tab.id
                ? 'bg-[#0070D1] text-white'
                : 'text-slate-300 hover:text-white hover:bg-white/[0.05]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: LISTINGS TABLE */}
      {activeTab === 'listings' && (
        <div className="rounded-2xl border border-white/[0.08] bg-[#0D121E] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] text-xs text-slate-400">
                  <th className="py-3.5 px-5 font-medium">Application</th>
                  <th className="py-3.5 px-4 font-medium">Category</th>
                  <th className="py-3.5 px-4 font-medium">Version</th>
                  <th className="py-3.5 px-4 font-medium text-right">Size</th>
                  <th className="py-3.5 px-4 font-medium text-right">Rating</th>
                  <th className="py-3.5 px-4 font-medium text-right">Installs</th>
                  <th className="py-3.5 px-5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-sm">
                {apps.map((app) => {
                  const summary = computeRatingSummary(reviews.filter((r) => r.appId === app.id));
                  return (
                    <tr key={app.id} className="hover:bg-white/[0.02]">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg overflow-hidden border border-white/10 shrink-0">
                            <ResilientImage
                              src={app.iconUrl}
                              alt={app.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div>
                            <div className="font-semibold text-white">{app.name}</div>
                            <div className="text-xs font-mono text-slate-400">{app.packageName}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-300">{app.category}</td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-slate-300">
                        v{app.version}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-slate-300 text-right">
                        {formatBytes(app.sizeBytes)}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-slate-300 text-right">
                        {summary.count > 0 ? summary.average.toFixed(1) : '—'}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-slate-300 text-right">
                        {app.downloadsCount.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => onViewApp(app)}
                            aria-label={`View ${app.name} in store`}
                            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.08] transition-colors ps5-focus-ring"
                          >
                            <ExternalLink className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditApp(app)}
                            aria-label={`Edit ${app.name}`}
                            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.08] transition-colors ps5-focus-ring"
                          >
                            <Edit3 className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteApp(app)}
                            aria-label={`Delete ${app.name}`}
                            className="p-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/15 transition-colors ps5-focus-ring"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: PUBLISH / EDIT APP WITH PICTURES, VIDEOS & APK UPLOAD */}
      {activeTab === 'publish' && (
        <form
          onSubmit={handleSaveApp}
          className="rounded-2xl border border-white/[0.08] bg-[#0D121E] p-6 sm:p-8 space-y-8"
        >
          <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-white">
                {editingAppId ? `Edit Listing: ${name}` : 'Publish New App Listing'}
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Upload screenshots, preview videos, and installer packages just like Google Play Console.
              </p>
            </div>
            {editingAppId && (
              <button
                type="button"
                onClick={resetPublishForm}
                className="text-xs font-medium text-slate-300 hover:text-white underline"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label htmlFor="app-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                App Name
              </label>
              <input
                id="app-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Horizon Synth Pro"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#07090F] border border-white/[0.1] text-sm text-white placeholder:text-slate-500 focus:border-[#0A84FF] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="app-developer" className="block text-xs font-medium text-slate-300 mb-1.5">
                Developer / Studio
              </label>
              <input
                id="app-developer"
                type="text"
                value={developer}
                onChange={(e) => setDeveloper(e.target.value)}
                placeholder="e.g. Aether Labs"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#07090F] border border-white/[0.1] text-sm text-white placeholder:text-slate-500 focus:border-[#0A84FF] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="app-category" className="block text-xs font-medium text-slate-300 mb-1.5">
                Category
              </label>
              <select
                id="app-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as AppCategory)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#07090F] border border-white/[0.1] text-sm text-white focus:border-[#0A84FF] focus:outline-none"
              >
                {APP_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="app-version" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Version
                </label>
                <input
                  id="app-version"
                  type="text"
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                  placeholder="1.0.0"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#07090F] border border-white/[0.1] text-sm font-mono text-white focus:border-[#0A84FF] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="app-package-id" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Package ID
                </label>
                <input
                  id="app-package-id"
                  type="text"
                  value={packageName}
                  onChange={(e) => setPackageName(e.target.value)}
                  placeholder="com.studio.app"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#07090F] border border-white/[0.1] text-sm font-mono text-white focus:border-[#0A84FF] focus:outline-none"
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="app-tagline" className="block text-xs font-medium text-slate-300 mb-1.5">
                Short Tagline
              </label>
              <input
                id="app-tagline"
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="One-line pitch shown in storefront cards and hero banners"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#07090F] border border-white/[0.1] text-sm text-white placeholder:text-slate-500 focus:border-[#0A84FF] focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="app-description" className="block text-xs font-medium text-slate-300 mb-1.5">
                Full Description
              </label>
              <textarea
                id="app-description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe features, hardware support, and USB installation notes..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#07090F] border border-white/[0.1] text-sm text-white placeholder:text-slate-500 focus:border-[#0A84FF] focus:outline-none resize-none"
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="app-release-notes" className="block text-xs font-medium text-slate-300 mb-1.5">
                Release Notes
              </label>
              <input
                id="app-release-notes"
                type="text"
                value={releaseNotes}
                onChange={(e) => setReleaseNotes(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#07090F] border border-white/[0.1] text-sm text-white focus:border-[#0A84FF] focus:outline-none"
              />
            </div>
          </div>

          {/* Media & Package Upload Section */}
          <div className="space-y-5 pt-4 border-t border-white/[0.08]">
            <h3 className="font-display text-base font-semibold text-white">
              Media Assets & App Binary
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Icon Picture Upload */}
              <label className="cursor-pointer rounded-xl border border-dashed border-white/20 hover:border-[#0A84FF] bg-[#07090F] p-4 flex flex-col items-center justify-center text-center gap-2 transition-colors">
                <ImagePlus className="w-5 h-5 text-[#38BDF8]" aria-hidden="true" />
                <span className="text-xs font-semibold text-white">
                  {uploadingKind === 'icon' ? 'Uploading Icon...' : 'Upload App Icon'}
                </span>
                <span className="text-[11px] text-slate-400">PNG, JPG, WebP</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => handleFileInputChange(e, 'icon')}
                  className="sr-only"
                />
              </label>

              {/* Screenshots Upload */}
              <label className="cursor-pointer rounded-xl border border-dashed border-white/20 hover:border-[#0A84FF] bg-[#07090F] p-4 flex flex-col items-center justify-center text-center gap-2 transition-colors">
                <Upload className="w-5 h-5 text-[#38BDF8]" aria-hidden="true" />
                <span className="text-xs font-semibold text-white">
                  {uploadingKind === 'gallery' ? 'Uploading Pictures...' : 'Upload Pictures'}
                </span>
                <span className="text-[11px] text-slate-400">16:9 gallery screenshots</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  multiple
                  onChange={(e) => handleFileInputChange(e, 'gallery')}
                  className="sr-only"
                />
              </label>

              {/* Preview Video Upload */}
              <label className="cursor-pointer rounded-xl border border-dashed border-white/20 hover:border-[#0A84FF] bg-[#07090F] p-4 flex flex-col items-center justify-center text-center gap-2 transition-colors">
                <Film className="w-5 h-5 text-[#38BDF8]" aria-hidden="true" />
                <span className="text-xs font-semibold text-white">
                  {uploadingKind === 'video' ? 'Uploading Video...' : 'Upload Preview Video'}
                </span>
                <span className="text-[11px] text-slate-400">MP4 or WebM trailer</span>
                <input
                  type="file"
                  accept="video/mp4,video/webm"
                  onChange={(e) => handleFileInputChange(e, 'video')}
                  className="sr-only"
                />
              </label>

              {/* App Package Upload */}
              <label className="cursor-pointer rounded-xl border border-dashed border-white/20 hover:border-[#0A84FF] bg-[#07090F] p-4 flex flex-col items-center justify-center text-center gap-2 transition-colors">
                <Package className="w-5 h-5 text-[#38BDF8]" aria-hidden="true" />
                <span className="text-xs font-semibold text-white">
                  {uploadingKind === 'package' ? 'Uploading Build...' : 'Upload App Build'}
                </span>
                <span className="text-[11px] text-slate-400">APK, ZIP, AAB, WASM</span>
                <input
                  type="file"
                  accept=".apk,.zip,.aab,.bin,.wasm"
                  onChange={(e) => handleFileInputChange(e, 'package')}
                  className="sr-only"
                />
              </label>
            </div>

            {/* Uploaded Package Summary */}
            {(packageFileName || iconUrl) && (
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300 bg-[#07090F] border border-white/[0.08] rounded-xl p-3.5">
                {iconUrl && (
                  <div className="flex items-center gap-2">
                    <img
                      src={iconUrl}
                      alt="Uploaded app icon"
                      className="w-8 h-8 rounded-lg object-cover border border-white/10"
                    />
                    <span>Icon ready</span>
                  </div>
                )}
                {packageFileName && (
                  <div className="font-mono">
                    Build: {packageFileName} ({formatBytes(sizeBytes)})
                  </div>
                )}
              </div>
            )}

            {/* Uploaded Media Preview Grid */}
            {media.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {media.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl overflow-hidden border border-white/[0.1] bg-[#07090F]"
                  >
                    <div className="aspect-video bg-black relative">
                      {item.type === 'video' ? (
                        <video src={item.url} controls className="w-full h-full object-contain" />
                      ) : (
                        <ResilientImage
                          src={item.url}
                          alt={item.caption || 'Uploaded media'}
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="p-2.5 flex items-center justify-between gap-2 text-xs">
                      <span className="truncate text-slate-300">
                        {item.type.toUpperCase()} · {item.caption || 'Media item'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setMedia((prev) => prev.filter((m) => m.id !== item.id))}
                        className="text-rose-300 hover:text-rose-200 font-medium shrink-0"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <input
              id="app-featured"
              type="checkbox"
              checked={featured}
              onChange={(e) => setFeatured(e.target.checked)}
              className="w-4 h-4 accent-[#0070D1] rounded"
            />
            <label htmlFor="app-featured" className="text-sm text-slate-300">
              Feature this app in the storefront hero showcase
            </label>
          </div>

          {formError && (
            <p role="alert" className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3.5 py-2.5">
              {formError}
            </p>
          )}
          {formSuccess && (
            <p className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3.5 py-2.5">
              {formSuccess}
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingApp}
              className="px-6 py-3 rounded-xl bg-[#0070D1] hover:bg-[#0A84FF] text-white text-sm font-semibold transition-colors disabled:opacity-60 ps5-focus-ring"
            >
              {savingApp
                ? 'Saving...'
                : editingAppId
                  ? 'Save Changes'
                  : 'Publish to Storefront'}
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: SECURE DOWNLOAD LINKS */}
      {activeTab === 'links' && (
        <div className="space-y-6">
          <form
            onSubmit={handleCreateLink}
            className="rounded-2xl border border-white/[0.08] bg-[#0D121E] p-6 space-y-5"
          >
            <div className="flex items-center gap-2.5">
              <Lock className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold text-white">
                Generate Signed Download Link
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label htmlFor="link-app" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Target App
                </label>
                <select
                  id="link-app"
                  value={linkAppId}
                  onChange={(e) => setLinkAppId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#07090F] border border-white/[0.1] text-sm text-white focus:border-[#0A84FF] focus:outline-none"
                >
                  {apps.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} (v{a.version})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="link-label" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Recipient / Label
                </label>
                <input
                  id="link-label"
                  type="text"
                  value={linkLabel}
                  onChange={(e) => setLinkLabel(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#07090F] border border-white/[0.1] text-sm text-white focus:border-[#0A84FF] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="link-expiry" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Expiration Window
                </label>
                <select
                  id="link-expiry"
                  value={linkExpiryMinutes}
                  onChange={(e) => setLinkExpiryMinutes(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#07090F] border border-white/[0.1] text-sm text-white focus:border-[#0A84FF] focus:outline-none"
                >
                  <option value={15}>15 Minutes</option>
                  <option value={60}>1 Hour</option>
                  <option value={1440}>24 Hours</option>
                  <option value={10080}>7 Days</option>
                </select>
              </div>

              <div>
                <label htmlFor="link-max" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Max Downloads
                </label>
                <input
                  id="link-max"
                  type="number"
                  min={1}
                  max={10000}
                  value={linkMaxDownloads}
                  onChange={(e) => setLinkMaxDownloads(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#07090F] border border-white/[0.1] text-sm font-mono tabular-nums text-white focus:border-[#0A84FF] focus:outline-none"
                />
              </div>
            </div>

            {linkError && (
              <p role="alert" className="text-xs text-rose-300">
                {linkError}
              </p>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={creatingLink || apps.length === 0}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0070D1] hover:bg-[#0A84FF] text-white text-sm font-semibold transition-colors disabled:opacity-60 ps5-focus-ring"
              >
                <Link2 className="w-4 h-4" aria-hidden="true" />
                {creatingLink ? 'Signing Token...' : 'Create Signed Link'}
              </button>
            </div>
          </form>

          {/* Links Table */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#0D121E] overflow-hidden">
            {linksLoading ? (
              <div className="p-8 text-center text-sm text-slate-400">Loading signed links...</div>
            ) : links.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">
                No signed download links generated yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/[0.08] text-xs text-slate-400">
                      <th className="py-3.5 px-5 font-medium">Label & App</th>
                      <th className="py-3.5 px-4 font-medium">Status</th>
                      <th className="py-3.5 px-4 font-medium text-right">Usage</th>
                      <th className="py-3.5 px-4 font-medium">Expires</th>
                      <th className="py-3.5 px-5 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] text-sm">
                    {links.map((lnk) => {
                      const targetApp = apps.find((a) => a.id === lnk.appId);
                      const status = validateDownloadLinkState(lnk);
                      const downloadUrl = `/api/download/${encodeURIComponent(lnk.token)}?sig=${encodeURIComponent(lnk.signature)}`;

                      return (
                        <tr key={lnk.id} className="hover:bg-white/[0.02]">
                          <td className="py-3.5 px-5">
                            <div className="font-semibold text-white">{lnk.label}</div>
                            <div className="text-xs text-slate-400">
                              {targetApp?.name || lnk.appId}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            {status.valid ? (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                Active
                              </span>
                            ) : status.reason === 'revoked' ? (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-300">
                                <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                                Revoked
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300">
                                <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                {status.reason === 'expired' ? 'Expired' : 'Limit Reached'}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 font-mono tabular-nums text-right text-slate-300">
                            {lnk.downloadsUsed} / {lnk.maxDownloads}
                          </td>
                          <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-400">
                            {new Date(lnk.expiresAt).toLocaleString()}
                          </td>
                          <td className="py-3.5 px-5">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => copySignedUrl(lnk)}
                                aria-label={`Copy signed link for ${lnk.label}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-slate-200 transition-colors ps5-focus-ring"
                              >
                                {copiedLinkId === lnk.id ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                )}
                                {copiedLinkId === lnk.id ? 'Copied' : 'Copy'}
                              </button>

                              {status.valid && (
                                <>
                                  <a
                                    href={downloadUrl}
                                    download={targetApp?.packageFileName}
                                    aria-label={`Download via ${lnk.label}`}
                                    className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.08] transition-colors"
                                  >
                                    <Download className="w-4 h-4" aria-hidden="true" />
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() => handleRevokeLink(lnk.id)}
                                    className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-300 hover:bg-rose-500/15 transition-colors ps5-focus-ring"
                                  >
                                    Revoke
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: USER REVIEWS MODERATION */}
      {activeTab === 'reviews' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-white font-display text-lg font-semibold">
              <MessageSquare className="w-5 h-5 text-[#38BDF8]" aria-hidden="true" />
              User Reviews ({filteredReviews.length})
            </div>

            <div>
              <label htmlFor="mod-review-filter" className="sr-only">
                Filter reviews by app
              </label>
              <select
                id="mod-review-filter"
                value={reviewAppFilter}
                onChange={(e) => setReviewAppFilter(e.target.value)}
                className="px-3.5 py-2 rounded-xl bg-[#0E1320] border border-white/[0.08] text-sm text-slate-200 focus:border-[#0A84FF] focus:outline-none"
              >
                <option value="all">All Applications</option>
                {apps.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredReviews.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.08] bg-[#0D121E] p-10 text-center text-sm text-slate-400">
              No reviews match the selected filter.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredReviews.map((rev) => {
                const targetApp = apps.find((a) => a.id === rev.appId);
                return (
                  <div
                    key={rev.id}
                    className="rounded-2xl border border-white/[0.08] bg-[#0D121E] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                        <span className="font-semibold text-white text-sm">{rev.author}</span>
                        <span aria-hidden="true">·</span>
                        <span>{rev.deviceModel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#38BDF8]">{targetApp?.name || rev.appId}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-mono text-amber-300">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                          {rev.rating}.0
                        </span>
                      </div>
                      <p className="text-sm text-slate-300">{rev.comment}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleFeatureReview(rev)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ps5-focus-ring ${
                          rev.featured
                            ? 'border-[#0A84FF]/60 bg-[#0070D1]/20 text-[#38BDF8]'
                            : 'border-white/[0.1] bg-white/[0.04] text-slate-300 hover:text-white'
                        }`}
                      >
                        {rev.featured ? 'Featured' : 'Feature'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteReview(rev.id)}
                        aria-label={`Delete review by ${rev.author}`}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/15 transition-colors ps5-focus-ring"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
