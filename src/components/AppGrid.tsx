import { Film, Search, Star, Usb } from 'lucide-react';
import {
  APP_CATEGORIES,
  computeRatingSummary,
  filterAndSortApps,
  formatBytes,
  formatCompactNumber,
} from '../lib/storeLogic';
import type { AppCategory, AppListing, Review, SortMode } from '../types/store';
import { ResilientImage } from './ResilientImage';

interface AppGridProps {
  apps: AppListing[];
  reviews: Review[];
  selectedCategory: AppCategory | 'All';
  searchQuery: string;
  sortMode: SortMode;
  onCategoryChange: (cat: AppCategory | 'All') => void;
  onSearchChange: (q: string) => void;
  onSortChange: (sort: SortMode) => void;
  onSelectApp: (app: AppListing) => void;
  onInstallUsb: (app: AppListing) => void;
}

export function AppGrid({
  apps,
  reviews,
  selectedCategory,
  searchQuery,
  sortMode,
  onCategoryChange,
  onSearchChange,
  onSortChange,
  onSelectApp,
  onInstallUsb,
}: AppGridProps) {
  const visibleApps = filterAndSortApps(apps, reviews, {
    category: selectedCategory,
    searchQuery,
    sortMode,
  });

  const categories: Array<AppCategory | 'All'> = ['All', ...APP_CATEGORIES];

  return (
    <section aria-label="App catalog">
      {/* Filter & Search Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-8">
        <div
          className="flex items-center gap-1.5 p-1 rounded-xl bg-[#0E1320] border border-white/[0.08] overflow-x-auto"
          role="tablist"
          aria-label="Filter apps by category"
        >
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onCategoryChange(cat)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ps5-focus-ring ${
                  active
                    ? 'bg-[#0070D1] text-white'
                    : 'text-slate-300 hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                {cat === 'All' ? 'All Apps' : cat}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-3">
          <div className="relative flex-1 sm:w-64">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="store-search" className="sr-only">
              Search apps
            </label>
            <input
              id="store-search"
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search apps, developers..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0E1320] border border-white/[0.08] text-sm text-white placeholder:text-slate-500 focus:border-[#0A84FF] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="store-sort" className="sr-only">
              Sort apps
            </label>
            <select
              id="store-sort"
              value={sortMode}
              onChange={(e) => onSortChange(e.target.value as SortMode)}
              className="px-3.5 py-2.5 rounded-xl bg-[#0E1320] border border-white/[0.08] text-sm text-slate-200 focus:border-[#0A84FF] focus:outline-none"
            >
              <option value="featured">Featured First</option>
              <option value="rating">Top Rated</option>
              <option value="downloads">Most Installed</option>
              <option value="newest">Recently Updated</option>
            </select>
          </div>
        </div>
      </div>

      {/* Results Header */}
      <div className="flex items-center justify-between mb-5">
        <h2 className="font-display text-xl font-semibold text-white">
          {selectedCategory === 'All' ? 'Browse All Applications' : selectedCategory}
        </h2>
        <span className="text-xs font-mono tabular-nums text-slate-400">
          {visibleApps.length} {visibleApps.length === 1 ? 'listing' : 'listings'}
        </span>
      </div>

      {/* Empty State */}
      {visibleApps.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#0D121E] p-12 text-center">
          <p className="font-display text-lg font-semibold text-white mb-2">
            No matching apps found
          </p>
          <p className="text-sm text-slate-400 mb-6">
            Try clearing your search filter or switching to another category.
          </p>
          <button
            type="button"
            onClick={() => {
              onCategoryChange('All');
              onSearchChange('');
            }}
            className="px-4 py-2.5 rounded-xl bg-[#0070D1] hover:bg-[#0A84FF] text-white text-sm font-semibold transition-colors ps5-focus-ring"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        /* 3-Column Uniform Grid */
        <div
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          data-testid="app-catalog-grid"
        >
          {visibleApps.map((app) => {
            const appReviews = reviews.filter((r) => r.appId === app.id);
            const summary = computeRatingSummary(appReviews);
            const hasVideo = app.media.some((m) => m.type === 'video');

            return (
              <article
                key={app.id}
                className="ps5-card rounded-2xl overflow-hidden flex flex-col justify-between group"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => onSelectApp(app)}
                    aria-label={`Open ${app.name} details`}
                    className="block w-full text-left ps5-focus-ring"
                  >
                    <div className="relative aspect-video overflow-hidden bg-[#090D16]">
                      <ResilientImage
                        src={app.heroImageUrl}
                        alt={app.name}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      <div
                        className="absolute inset-0 bg-gradient-to-t from-[#0D121E] via-transparent to-transparent opacity-70"
                        aria-hidden="true"
                      />
                      {hasVideo && (
                        <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-200 bg-[#07090F]/80 backdrop-blur-md px-2.5 py-1 rounded-md border border-white/10">
                          <Film className="w-3 h-3 text-[#38BDF8]" aria-hidden="true" />
                          Video
                        </span>
                      )}
                    </div>

                    <div className="p-5 pb-3">
                      <div className="flex items-center gap-2 text-xs text-slate-400 mb-1.5">
                        <span className="text-[#38BDF8] font-medium">{app.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{app.developer}</span>
                      </div>

                      <h3 className="font-display text-lg font-semibold text-white group-hover:text-[#38BDF8] transition-colors truncate">
                        {app.name}
                      </h3>

                      <p className="text-sm text-slate-400 line-clamp-2 mt-1.5 leading-relaxed">
                        {app.tagline}
                      </p>
                    </div>
                  </button>
                </div>

                <div className="px-5 py-4 pt-3 border-t border-white/[0.06] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-300">
                    <span className="inline-flex items-center gap-1">
                      <Star
                        className={`w-3.5 h-3.5 ${
                          summary.count > 0 ? 'fill-amber-400 text-amber-400' : 'text-slate-600'
                        }`}
                        aria-hidden="true"
                      />
                      {summary.count > 0 ? summary.average.toFixed(1) : 'New'}
                    </span>
                    <span aria-hidden="true" className="text-slate-600">
                      ·
                    </span>
                    <span>{formatBytes(app.sizeBytes)}</span>
                    <span aria-hidden="true" className="text-slate-600">
                      ·
                    </span>
                    <span>{formatCompactNumber(app.downloadsCount)}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onInstallUsb(app)}
                    aria-label={`Install ${app.name} via USB`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.07] hover:bg-[#0070D1] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ps5-focus-ring"
                  >
                    <Usb className="w-3.5 h-3.5" aria-hidden="true" />
                    USB Install
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
