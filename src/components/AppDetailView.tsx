import {
  ArrowLeft,
  Check,
  Download,
  Film,
  Lock,
  Play,
  ShieldCheck,
  Star,
  Usb,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  computeRatingSummary,
  formatBytes,
  formatCompactNumber,
  validateReviewInput,
} from '../lib/storeLogic';
import type { AppListing, Review } from '../types/store';
import { ResilientImage } from './ResilientImage';

interface AppDetailViewProps {
  app: AppListing;
  reviews: Review[];
  onBack: () => void;
  onInstallUsb: (app: AppListing) => void;
  onReviewAdded: (reviews: Review[]) => void;
}

export function AppDetailView({
  app,
  reviews,
  onBack,
  onInstallUsb,
  onReviewAdded,
}: AppDetailViewProps) {
  const mediaList =
    app.media.length > 0
      ? app.media
      : [
          {
            id: 'fallback-hero',
            type: 'image' as const,
            url: app.heroImageUrl,
            caption: app.name,
          },
        ];

  const [activeMediaId, setActiveMediaId] = useState(mediaList[0].id);
  const activeMedia = mediaList.find((m) => m.id === activeMediaId) ?? mediaList[0];

  const [downloadReceipt, setDownloadReceipt] = useState<{
    downloadPath: string;
    expiresAt: string;
    sha256: string;
  } | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  // Review form state
  const [author, setAuthor] = useState('');
  const [deviceModel, setDeviceModel] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewSuccess, setReviewSuccess] = useState(false);

  const appReviews = reviews.filter((r) => r.appId === app.id);
  const summary = computeRatingSummary(appReviews);

  async function handleSecureDownload() {
    setDownloading(true);
    setDownloadError(null);
    try {
      const res = await fetch(`/api/apps/${encodeURIComponent(app.id)}/public-download-token`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate secure download link.');
      }
      setDownloadReceipt(data);
      const anchor = document.createElement('a');
      anchor.href = data.downloadPath;
      anchor.download = app.packageFileName || `${app.slug}.apk`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Download failed.');
    } finally {
      setDownloading(false);
    }
  }

  async function handleReviewSubmit(e: FormEvent) {
    e.preventDefault();
    setReviewError(null);
    setReviewSuccess(false);

    const validationErr = validateReviewInput({
      author,
      deviceModel,
      rating,
      comment,
    });
    if (validationErr) {
      setReviewError(validationErr);
      return;
    }

    setSubmittingReview(true);
    try {
      const res = await fetch(`/api/apps/${encodeURIComponent(app.id)}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ author, deviceModel, rating, comment }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to submit review.');
      }
      onReviewAdded(data.reviews);
      setAuthor('');
      setDeviceModel('');
      setRating(5);
      setComment('');
      setReviewSuccess(true);
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Failed to submit review.');
    } finally {
      setSubmittingReview(false);
    }
  }

  return (
    <div className="space-y-10">
      <div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-300 hover:text-white transition-colors ps5-focus-ring rounded-lg py-1"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Storefront
        </button>
      </div>

      {/* App Header & Contiguous Action Module */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#0D121E] p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-5">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden border border-white/10 shrink-0 bg-[#12192B]">
              <ResilientImage
                src={app.iconUrl}
                alt={`${app.name} icon`}
                className="w-full h-full object-cover"
              />
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mb-1.5">
                <span className="text-[#38BDF8] font-medium">{app.category}</span>
                <span aria-hidden="true">·</span>
                <span>{app.developer}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">v{app.version}</span>
              </div>

              <h1 className="font-display text-2xl sm:text-4xl font-bold text-white tracking-tight">
                {app.name}
              </h1>

              <p className="text-sm sm:text-base text-slate-300 mt-1.5 max-w-2xl">
                {app.tagline}
              </p>

              <div className="flex flex-wrap items-center gap-4 mt-3 text-xs font-mono tabular-nums text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                  {summary.count > 0 ? `${summary.average.toFixed(1)} (${summary.count} reviews)` : 'No reviews yet'}
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>{formatBytes(app.sizeBytes)}</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>{formatCompactNumber(app.downloadsCount)} installs</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>Android API {app.minAndroidApi}+</span>
              </div>
            </div>
          </div>

          {/* Contiguous Primary & Secondary Actions */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onInstallUsb(app)}
              className="inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl bg-[#0070D1] hover:bg-[#0A84FF] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ps5-focus-ring"
            >
              <Usb className="w-4 h-4" aria-hidden="true" />
              Install via USB
            </button>
            <button
              type="button"
              onClick={handleSecureDownload}
              disabled={downloading}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.12] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 ps5-focus-ring"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              {downloading ? 'Signing Link...' : 'Secure Download'}
            </button>
          </div>
        </div>

        {downloadError && (
          <div role="alert" className="mt-5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {downloadError}
          </div>
        )}

        {downloadReceipt && (
          <div className="mt-5 rounded-xl border border-[#0A84FF]/35 bg-[#0A84FF]/10 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 text-xs">
              <div className="flex items-center gap-2 font-semibold text-white">
                <Lock className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                Signed Download Token Issued
              </div>
              <p className="font-mono text-slate-300 break-all">
                SHA-256: {downloadReceipt.sha256}
              </p>
            </div>
            <a
              href={downloadReceipt.downloadPath}
              download={app.packageFileName}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0070D1] hover:bg-[#0A84FF] text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Download Again
            </a>
          </div>
        )}
      </section>

      {/* Media Gallery (Pictures & Videos) */}
      <section aria-label="App media gallery" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-white">
            Screenshots & Video Preview
          </h2>
          <span className="text-xs font-mono tabular-nums text-slate-400">
            {mediaList.length} {mediaList.length === 1 ? 'item' : 'items'}
          </span>
        </div>

        <div className="rounded-2xl overflow-hidden border border-white/[0.08] bg-[#06080D]">
          <div className="aspect-video relative">
            {activeMedia.type === 'video' ? (
              <video
                key={activeMedia.url}
                src={activeMedia.url}
                controls
                playsInline
                className="w-full h-full object-contain bg-black"
              />
            ) : (
              <ResilientImage
                src={activeMedia.url}
                alt={activeMedia.caption || `${app.name} preview`}
                className="w-full h-full object-cover"
              />
            )}
          </div>
          {activeMedia.caption && (
            <div className="px-4 py-2.5 bg-[#07090F] border-t border-white/[0.08] text-xs text-slate-300 flex items-center justify-between">
              <span>{activeMedia.caption}</span>
              <span className="font-mono text-slate-400 uppercase">{activeMedia.type}</span>
            </div>
          )}
        </div>

        {mediaList.length > 1 && (
          <div className="flex items-center gap-3 overflow-x-auto pb-1">
            {mediaList.map((item) => {
              const selected = item.id === activeMedia.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveMediaId(item.id)}
                  aria-label={`View ${item.type}: ${item.caption || app.name}`}
                  className={`relative w-40 aspect-video rounded-xl overflow-hidden border shrink-0 transition-all ps5-focus-ring ${
                    selected
                      ? 'border-[#0A84FF] ring-2 ring-[#0A84FF]/40'
                      : 'border-white/10 opacity-75 hover:opacity-100'
                  }`}
                >
                  {item.type === 'video' ? (
                    <div className="w-full h-full bg-[#111726] flex flex-col items-center justify-center gap-1.5 text-slate-200">
                      <Play className="w-6 h-6 text-[#38BDF8]" aria-hidden="true" />
                      <span className="text-[11px] font-medium inline-flex items-center gap-1">
                        <Film className="w-3 h-3" aria-hidden="true" />
                        Video Clip
                      </span>
                    </div>
                  ) : (
                    <ResilientImage
                      src={item.url}
                      alt={item.caption || app.name}
                      className="w-full h-full object-cover"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* About, Release Notes & Integrity Specs */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl border border-white/[0.08] bg-[#0D121E] p-6 sm:p-7 space-y-6">
          <div>
            <h2 className="font-display text-lg font-semibold text-white mb-2.5">
              About This App
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              {app.description}
            </p>
          </div>

          <div className="pt-5 border-t border-white/[0.08]">
            <h3 className="font-display text-base font-semibold text-white mb-2">
              What&apos;s New in v{app.version}
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">{app.releaseNotes}</p>
          </div>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#0D121E] p-6 sm:p-7 space-y-4">
          <div className="flex items-center gap-2 text-white font-display text-lg font-semibold">
            <ShieldCheck className="w-5 h-5 text-[#38BDF8]" aria-hidden="true" />
            Package Verification
          </div>

          <dl className="space-y-3.5 text-xs">
            <div className="flex justify-between gap-4 py-2 border-b border-white/[0.06]">
              <dt className="text-slate-400">Package ID</dt>
              <dd className="font-mono text-slate-200 text-right break-all">{app.packageName}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2 border-b border-white/[0.06]">
              <dt className="text-slate-400">Version / Build</dt>
              <dd className="font-mono tabular-nums text-slate-200">
                {app.version} ({app.buildNumber})
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-2 border-b border-white/[0.06]">
              <dt className="text-slate-400">Package Size</dt>
              <dd className="font-mono tabular-nums text-slate-200">{formatBytes(app.sizeBytes)}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2 border-b border-white/[0.06]">
              <dt className="text-slate-400">Min Android API</dt>
              <dd className="font-mono tabular-nums text-slate-200">API {app.minAndroidApi}+</dd>
            </div>
            <div className="pt-1">
              <dt className="text-slate-400 mb-1">SHA-256 Digest</dt>
              <dd className="font-mono text-[11px] text-slate-300 bg-[#07090F] p-2.5 rounded-lg border border-white/[0.06] break-all">
                {app.sha256}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Ratings & User Reviews */}
      <section aria-label="Ratings and reviews section" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-2xl border border-white/[0.08] bg-[#0D121E] p-6 sm:p-7 space-y-6">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">Ratings & Reviews</h2>
            <div className="flex items-baseline gap-3 mt-3">
              <span className="font-display text-5xl font-bold tabular-nums text-white">
                {summary.count > 0 ? summary.average.toFixed(1) : '—'}
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                {summary.count} {summary.count === 1 ? 'review' : 'reviews'}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            {([5, 4, 3, 2, 1] as const).map((star) => {
              const count = summary.distribution[star];
              const pct = summary.count > 0 ? Math.round((count / summary.count) * 100) : 0;
              return (
                <div key={star} className="flex items-center gap-3 text-xs font-mono tabular-nums">
                  <span className="w-4 text-slate-300">{star}</span>
                  <div className="flex-1 h-2 rounded-full bg-white/[0.07] overflow-hidden">
                    <div
                      className="h-full bg-[#0A84FF] rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-7 text-right text-slate-400">{count}</span>
                </div>
              );
            })}
          </div>

          {/* Write a Review Form */}
          <form onSubmit={handleReviewSubmit} className="pt-5 border-t border-white/[0.08] space-y-4">
            <h3 className="font-display text-base font-semibold text-white">Write a Review</h3>

            <div>
              <span className="block text-xs font-medium text-slate-300 mb-1.5">Your Rating</span>
              <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Star rating">
                {[1, 2, 3, 4, 5].map((num) => (
                  <button
                    key={num}
                    type="button"
                    aria-label={`${num} ${num === 1 ? 'star' : 'stars'}`}
                    aria-pressed={rating === num}
                    onClick={() => setRating(num)}
                    className="p-1.5 rounded-lg hover:bg-white/[0.06] transition-colors ps5-focus-ring"
                  >
                    <Star
                      className={`w-5 h-5 ${
                        num <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-600'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="review-author" className="block text-xs font-medium text-slate-300 mb-1.5">
                Your Name
              </label>
              <input
                id="review-author"
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="e.g. Jordan Patel"
                className="w-full px-3.5 py-2 rounded-xl bg-[#07090F] border border-white/[0.1] text-sm text-white placeholder:text-slate-500 focus:border-[#0A84FF] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="review-device" className="block text-xs font-medium text-slate-300 mb-1.5">
                Device Model
              </label>
              <input
                id="review-device"
                type="text"
                value={deviceModel}
                onChange={(e) => setDeviceModel(e.target.value)}
                placeholder="e.g. Pixel 9 Pro"
                className="w-full px-3.5 py-2 rounded-xl bg-[#07090F] border border-white/[0.1] text-sm text-white placeholder:text-slate-500 focus:border-[#0A84FF] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="review-comment" className="block text-xs font-medium text-slate-300 mb-1.5">
                Review
              </label>
              <textarea
                id="review-comment"
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share performance, USB install experience, or feedback..."
                className="w-full px-3.5 py-2 rounded-xl bg-[#07090F] border border-white/[0.1] text-sm text-white placeholder:text-slate-500 focus:border-[#0A84FF] focus:outline-none resize-none"
              />
            </div>

            {reviewError && (
              <p role="alert" className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
                {reviewError}
              </p>
            )}

            {reviewSuccess && (
              <p className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2 inline-flex items-center gap-1.5 w-full">
                <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Review published to the store.
              </p>
            )}

            <button
              type="submit"
              disabled={submittingReview}
              className="w-full py-2.5 px-4 rounded-xl bg-[#0070D1] hover:bg-[#0A84FF] text-white text-sm font-semibold transition-colors disabled:opacity-60 ps5-focus-ring"
            >
              {submittingReview ? 'Submitting...' : 'Submit Review'}
            </button>
          </form>
        </div>

        {/* Review Feed */}
        <div className="lg:col-span-2 space-y-4">
          {appReviews.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.08] bg-[#0D121E] p-10 text-center">
              <p className="font-display text-base font-semibold text-white mb-1">
                No reviews yet
              </p>
              <p className="text-sm text-slate-400">
                Be the first user to test {app.name} and share your feedback.
              </p>
            </div>
          ) : (
            appReviews.map((rev) => (
              <article
                key={rev.id}
                className="rounded-2xl border border-white/[0.08] bg-[#0D121E] p-5 sm:p-6 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-semibold text-white">{rev.author}</span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="text-xs text-slate-400">{rev.deviceModel}</span>
                    {rev.featured && (
                      <>
                        <span aria-hidden="true" className="text-slate-600">·</span>
                        <span className="text-xs text-[#38BDF8] font-medium">Featured Review</span>
                      </>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-0.5" aria-label={`${rev.rating} out of 5 stars`}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`w-3.5 h-3.5 ${
                            n <= rev.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-700'
                          }`}
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                    <span className="text-xs font-mono tabular-nums text-slate-500">
                      {new Date(rev.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed">{rev.comment}</p>
              </article>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
