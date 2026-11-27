import type { AppCategory } from '../types/store';

export type ActivePage = 'store' | 'detail' | 'dashboard';

interface NavbarProps {
  activePage: ActivePage;
  activeCategory: AppCategory | 'All';
  onNavigateStore: (category?: AppCategory | 'All') => void;
  onOpenUsbBridge: () => void;
  onOpenDashboard: () => void;
}

export function Navbar({
  activePage,
  activeCategory,
  onNavigateStore,
  onOpenUsbBridge,
  onOpenDashboard,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#07090F]/85 backdrop-blur-xl">
      <div className="max-w-[1360px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigateStore('All')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 ps5-focus-ring rounded-md py-1"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="text-[#0A84FF] shrink-0"
          >
            <path
              d="M12 2.5L21 19H3L12 2.5Z"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            <circle cx="12" cy="14" r="2.2" fill="currentColor" />
          </svg>
          <span className="font-display text-lg font-semibold tracking-tight text-white">
            XlegendX Store
          </span>
        </button>

        {/* Zone 2: 4 concise single-line navigation links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7 text-sm font-medium">
          <button
            type="button"
            onClick={() => onNavigateStore('All')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ps5-focus-ring ${
              activePage === 'store' && activeCategory === 'All'
                ? 'border-[#0A84FF] text-white'
                : 'border-transparent text-slate-300 hover:text-white'
            }`}
          >
            Discover
          </button>
          <button
            type="button"
            onClick={() => onNavigateStore('Games')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ps5-focus-ring ${
              activePage === 'store' && activeCategory === 'Games'
                ? 'border-[#0A84FF] text-white'
                : 'border-transparent text-slate-300 hover:text-white'
            }`}
          >
            Games
          </button>
          <button
            type="button"
            onClick={() => onNavigateStore('Developer Tools')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ps5-focus-ring ${
              activePage === 'store' && activeCategory === 'Developer Tools'
                ? 'border-[#0A84FF] text-white'
                : 'border-transparent text-slate-300 hover:text-white'
            }`}
          >
            Tools
          </button>
          <button
            type="button"
            onClick={onOpenUsbBridge}
            className="whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent text-slate-300 hover:text-white transition-colors ps5-focus-ring"
          >
            USB Sideload
          </button>
        </nav>

        {/* Zone 3: 1 Primary CTA */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={activePage === 'dashboard' ? () => onNavigateStore('All') : onOpenDashboard}
            className="px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ps5-focus-ring bg-[#0070D1] hover:bg-[#0A84FF] text-white"
          >
            {activePage === 'dashboard' ? 'View Storefront' : 'Developer Hub'}
          </button>
        </div>
      </div>
    </header>
  );
}
