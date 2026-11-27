import { useEffect, useState } from 'react';
import { AppDetailView } from './components/AppDetailView';
import { AppGrid } from './components/AppGrid';
import { DeveloperDashboard } from './components/DeveloperDashboard';
import { HeroShowcase } from './components/HeroShowcase';
import { Navbar, type ActivePage } from './components/Navbar';
import { UsbInstallerModal } from './components/UsbInstallerModal';
import type { AppCategory, AppListing, AuthStatus, Review, SortMode } from './types/store';

export default function App() {
  const [apps, setApps] = useState<AppListing[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activePage, setActivePage] = useState<ActivePage>('store');
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<AppCategory | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('featured');

  const [usbModalOpen, setUsbModalOpen] = useState(false);
  const [usbTargetApp, setUsbTargetApp] = useState<AppListing | null>(null);

  const [authStatus, setAuthStatus] = useState<AuthStatus>({
    configured: false,
    usingEnvSecret: false,
    authenticated: false,
  });
  const [authToken, setAuthToken] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadInitial() {
      setLoading(true);
      setLoadError(null);
      try {
        const [storeRes, authRes] = await Promise.all([
          fetch('/api/store'),
          fetch('/api/auth/status'),
        ]);
        if (!storeRes.ok) {
          throw new Error('Could not load store catalog.');
        }
        const storeData = await storeRes.json();
        const authData = authRes.ok ? await authRes.json() : null;
        if (!cancelled) {
          setApps(storeData.apps || []);
          setReviews(storeData.reviews || []);
          if (authData) {
            setAuthStatus(authData);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Failed to load XlegendX Store.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    void loadInitial();
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedApp = apps.find((a) => a.id === selectedAppId) || null;

  function handleNavigateStore(category: AppCategory | 'All' = 'All') {
    setSelectedCategory(category);
    setActivePage('store');
    setSelectedAppId(null);
  }

  function handleSelectApp(app: AppListing) {
    setSelectedAppId(app.id);
    setActivePage('detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleOpenUsb(app: AppListing | null) {
    setUsbTargetApp(app ?? apps[0] ?? null);
    setUsbModalOpen(true);
  }

  function handleUsbInstallRecorded(appId: string, newCount: number) {
    setApps((prev) =>
      prev.map((a) => (a.id === appId ? { ...a, downloadsCount: newCount } : a))
    );
  }

  function handleAuthenticated(token: string) {
    setAuthToken(token);
    setAuthStatus((prev) => ({ ...prev, configured: true, authenticated: true }));
  }

  function handleLogout() {
    setAuthToken(null);
    setAuthStatus((prev) => ({ ...prev, authenticated: false }));
  }

  return (
    <div className="min-h-screen ps5-backdrop text-slate-100 flex flex-col">
      <Navbar
        activePage={activePage}
        activeCategory={selectedCategory}
        onNavigateStore={handleNavigateStore}
        onOpenUsbBridge={() => handleOpenUsb(selectedApp ?? apps[0] ?? null)}
        onOpenDashboard={() => {
          setActivePage('dashboard');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      <main className="flex-1 w-full max-w-[1360px] mx-auto px-6 py-8 sm:py-10">
        {loading ? (
          <div className="space-y-8" aria-busy="true" aria-label="Loading storefront">
            <div className="h-[420px] rounded-2xl bg-white/[0.04] border border-white/[0.06] animate-pulse" />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-72 rounded-2xl bg-white/[0.04] border border-white/[0.06] animate-pulse"
                />
              ))}
            </div>
          </div>
        ) : loadError ? (
          <div role="alert" className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-8 text-center">
            <h1 className="font-display text-xl font-semibold text-white mb-2">
              Unable to Connect to Storefront
            </h1>
            <p className="text-sm text-rose-200 mb-5">{loadError}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-[#0070D1] hover:bg-[#0A84FF] text-white text-sm font-semibold"
            >
              Retry
            </button>
          </div>
        ) : activePage === 'dashboard' ? (
          <DeveloperDashboard
            apps={apps}
            reviews={reviews}
            authStatus={authStatus}
            authToken={authToken}
            onAuthenticated={handleAuthenticated}
            onLogout={handleLogout}
            onAppsUpdated={setApps}
            onReviewsUpdated={setReviews}
            onViewApp={handleSelectApp}
          />
        ) : activePage === 'detail' && selectedApp ? (
          <AppDetailView
            app={selectedApp}
            reviews={reviews}
            onBack={() => handleNavigateStore(selectedCategory)}
            onInstallUsb={(app) => handleOpenUsb(app)}
            onReviewAdded={setReviews}
          />
        ) : (
          <>
            <HeroShowcase
              apps={apps}
              reviews={reviews}
              onSelectApp={handleSelectApp}
              onInstallUsb={(app) => handleOpenUsb(app)}
            />
            <AppGrid
              apps={apps}
              reviews={reviews}
              selectedCategory={selectedCategory}
              searchQuery={searchQuery}
              sortMode={sortMode}
              onCategoryChange={setSelectedCategory}
              onSearchChange={setSearchQuery}
              onSortChange={setSortMode}
              onSelectApp={handleSelectApp}
              onInstallUsb={(app) => handleOpenUsb(app)}
            />
          </>
        )}
      </main>

      <footer className="border-t border-white/[0.08] mt-16">
        <div className="max-w-[1360px] mx-auto px-6 py-7 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <span>XlegendX Store — Curated App Distribution & WebUSB Bridge</span>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => handleNavigateStore('All')}
              className="hover:text-white transition-colors"
            >
              Storefront
            </button>
            <button
              type="button"
              onClick={() => handleOpenUsb(apps[0] ?? null)}
              className="hover:text-white transition-colors"
            >
              USB Installer
            </button>
            <button
              type="button"
              onClick={() => setActivePage('dashboard')}
              className="hover:text-white transition-colors"
            >
              Developer Hub
            </button>
          </div>
        </div>
      </footer>

      <UsbInstallerModal
        isOpen={usbModalOpen}
        apps={apps}
        initialApp={usbTargetApp}
        onClose={() => setUsbModalOpen(false)}
        onInstallRecorded={handleUsbInstallRecorded}
      />
    </div>
  );
}
