import { ArrowRight, Star, Usb } from 'lucide-react';
import { useState } from 'react';
import { computeRatingSummary, formatBytes, formatCompactNumber } from '../lib/storeLogic';
import type { AppListing, Review } from '../types/store';
import { ResilientImage } from './ResilientImage';

interface HeroShowcaseProps {
  apps: AppListing[];
  reviews: Review[];
  onSelectApp: (app: AppListing) => void;
  onInstallUsb: (app: AppListing) => void;
}

export function HeroShowcase({
  apps,
  reviews,
  onSelectApp,
  onInstallUsb,
}: HeroShowcaseProps) {
  const featuredApps = apps.filter((a) => a.featured).slice(0, 4);
  const showcaseList = featuredApps.length > 0 ? featuredApps : apps.slice(0, 4);
  const [selectedIndex, setSelectedIndex] = useState(0);

  if (showcaseList.length === 0) {
    return null;
  }

  const safeIndex = selectedIndex < showcaseList.length ? selectedIndex : 0;
  const activeApp = showcaseList[safeIndex];
  const appReviews = reviews.filter((r) => r.appId === activeApp.id);
  const summary = computeRatingSummary(appReviews);

  return (
    <section aria-label="Featured showcase" className="mb-10">
      <div className="relative rounded-2xl overflow-hidden border border-white/[0.08] bg-[#0B101C]">
        <div className="relative min-h-[420px] lg:min-h-[470px] flex items-end">
          <ResilientImage
            src={activeApp.heroImageUrl}
            alt={`${activeApp.name} featured artwork`}
            className="absolute inset-0 w-full h-full object-cover"
          />

          {/* Measured contrast scrim */}
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#07090F] via-[#07090F]/82 to-[#07090F]/20"
            aria-hidden="true"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#07090F] via-transparent to-[#07090F]/30"
            aria-hidden="true"
          />

          <div className="relative z-10 w-full p-7 sm:p-10 lg:p-12 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
            <div className="max-w-2xl">
              {/* Unboxed typographic metadata */}
              <div className="flex flex-wrap items-center gap-2.5 text-xs font-medium text-slate-300 mb-3">
                <span className="text-[#38BDF8]">{activeApp.category}</span>
                <span aria-hidden="true">·</span>
                <span>{activeApp.developer}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">v{activeApp.version}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{formatBytes(activeApp.sizeBytes)}</span>
                {summary.count > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums text-white">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                      {summary.average.toFixed(1)} ({summary.count})
                    </span>
                  </>
                )}
              </div>

              <h1
                className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.08] mb-3"
                style={{ textWrap: 'balance' }}
              >
                {activeApp.name}
              </h1>

              <p className="text-base sm:text-lg text-slate-200 leading-relaxed max-w-xl mb-7">
                {activeApp.tagline}
              </p>

              <div className="flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => onInstallUsb(activeApp)}
                  className="inline-flex items-center gap-2.5 px-5 py-3 rounded-xl bg-[#0070D1] hover:bg-[#0A84FF] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ps5-focus-ring"
                >
                  <Usb className="w-4 h-4" aria-hidden="true" />
                  Install via USB
                </button>
                <button
                  type="button"
                  onClick={() => onSelectApp(activeApp)}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.12] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ps5-focus-ring"
                >
                  App Details
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <span className="text-xs font-mono tabular-nums text-slate-400 ml-1">
                  {formatCompactNumber(activeApp.downloadsCount)} installs
                </span>
              </div>
            </div>

            {/* PS5-style bottom tile switcher */}
            {showcaseList.length > 1 && (
              <div className="flex items-center gap-2.5 shrink-0" role="tablist" aria-label="Featured apps">
                {showcaseList.map((item, idx) => {
                  const isActive = idx === safeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-label={`Feature ${item.name}`}
                      onClick={() => setSelectedIndex(idx)}
                      className={`group relative w-24 sm:w-28 aspect-video rounded-xl overflow-hidden border transition-all ps5-focus-ring ${
                        isActive
                          ? 'border-[#0A84FF] ring-2 ring-[#0A84FF]/40 scale-[1.03]'
                          : 'border-white/15 opacity-70 hover:opacity-100'
                      }`}
                    >
                      <ResilientImage
                        src={item.heroImageUrl}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                      <span className="sr-only">{item.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
