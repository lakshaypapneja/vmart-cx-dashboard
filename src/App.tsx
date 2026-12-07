import { useEffect, useMemo, useState } from 'react';
import type { DashboardData, RatingFilter } from './types/dashboard';
import { KpiHeader } from './components/KpiHeader';
import { FilterBar } from './components/FilterBar';
import { InsightPanel } from './components/InsightPanel';
import { EarlyWarningPanel } from './components/EarlyWarningPanel';
import { TopBottomStores } from './components/TopBottomStores';
import { ThemeChart } from './components/ThemeChart';
import { StoreMap } from './components/StoreMap';
import { StoreDirectory } from './components/StoreDirectory';
import { StorePage } from './components/StorePage';

function matchesRating(rating: number | null, filter: RatingFilter): boolean {
  if (filter === 'all') return true;
  if (rating === null) return false;
  switch (filter) {
    case '4.3+':
      return rating >= 4.3;
    case '4.0-4.29':
      return rating >= 4.0 && rating < 4.3;
    case '<4.0':
      return rating < 4.0;
    case '3.5-3.99':
      return rating >= 3.5 && rating < 4.0;
    case '<3.5':
      return rating < 3.5;
    default:
      return true;
  }
}

function getStoreIdFromHash(): string | null {
  const hash = window.location.hash;
  if (hash.startsWith('#store/')) {
    return decodeURIComponent(hash.slice('#store/'.length));
  }
  return null;
}

export default function App() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedState, setSelectedState] = useState('');
  const [selectedCity, setSelectedCity] = useState('');
  const [selectedRating, setSelectedRating] = useState<RatingFilter>('all');
  const [activeStoreId, setActiveStoreId] = useState<string | null>(() => getStoreIdFromHash());

  useEffect(() => {
    fetch('./data/dashboard.json')
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load dashboard data (${res.status})`);
        return res.json();
      })
      .then((json: DashboardData) => setData(json))
      .catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    const onHashChange = () => setActiveStoreId(getStoreIdFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const openStore = (placeId: string) => {
    window.location.hash = `store/${encodeURIComponent(placeId)}`;
    setActiveStoreId(placeId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closeStore = () => {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    setActiveStoreId(null);
  };

  const filteredStores = useMemo(() => {
    if (!data) return [];
    return data.stores.filter((s) => {
      if (selectedState && s.state !== selectedState) return false;
      if (selectedCity && s.city !== selectedCity) return false;
      if (!matchesRating(s.rating, selectedRating)) return false;
      return true;
    });
  }, [data, selectedState, selectedCity, selectedRating]);

  const activeStore = useMemo(
    () => (activeStoreId && data ? data.stores.find((s) => s.place_id === activeStoreId) || null : null),
    [activeStoreId, data]
  );

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-xs">
          <h1 className="text-lg font-bold text-slate-900">Unable to load dashboard data</h1>
          <p className="mt-2 text-sm text-slate-600">{error}</p>
          <p className="mt-3 text-xs text-slate-500">
            Run <code className="rounded bg-slate-100 px-1.5 py-0.5">npm run refresh-data</code> to generate{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5">public/data/dashboard.json</code>.
          </p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="flex items-center gap-3 text-sm font-medium text-slate-600">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-rose-600 border-t-transparent" />
          Loading V-Mart Store Review Dashboard...
        </div>
      </div>
    );
  }

  const isFiltered = Boolean(selectedState || selectedCity || selectedRating !== 'all');

  return (
    <div className="min-h-screen bg-slate-50">
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {activeStore ? (
          <StorePage
            store={activeStore}
            dataAsOf={data.meta.data_as_of}
            onBack={closeStore}
          />
        ) : (
          <>
            <KpiHeader
              meta={data.meta}
              filteredStores={filteredStores}
              isFiltered={isFiltered}
            />

            <FilterBar
              stores={data.stores}
              selectedState={selectedState}
              selectedCity={selectedCity}
              selectedRating={selectedRating}
              onStateChange={setSelectedState}
              onCityChange={setSelectedCity}
              onRatingChange={setSelectedRating}
              onReset={() => {
                setSelectedState('');
                setSelectedCity('');
                setSelectedRating('all');
              }}
              filteredCount={filteredStores.length}
            />

            <InsightPanel
              problems={data.top_3_fixable_problems}
              onSelectStore={openStore}
            />

            {data.early_warning_90d && (
              <EarlyWarningPanel
                data={data.early_warning_90d}
                onSelectStore={openStore}
              />
            )}

            <TopBottomStores
              stores={filteredStores}
              minRankReviews={data.meta.min_rank_reviews}
              onSelectStore={openStore}
            />

            <ThemeChart
              stores={filteredStores}
              themesList={data.themes_list}
              onSelectStore={openStore}
            />

            <StoreMap stores={filteredStores} onSelectStore={openStore} />

            <StoreDirectory stores={filteredStores} onSelectStore={openStore} />

            <footer className="rounded-2xl border border-slate-200 bg-white p-5 text-xs leading-relaxed text-slate-500 shadow-xs">
              <div className="font-semibold text-slate-700">Methodology &amp; Data Notes</div>
              <p className="mt-1">
                Data as of <strong>{data.meta.data_as_of}</strong>. Store listings and public customer reviews were
                collected from Google Maps via Apify and deduplicated by Google Place ID, excluding closed or unrelated
                non-V-Mart businesses. Theme tagging and per-theme sentiment scoring across 8 operational themes were
                performed via <strong>{data.meta.analysis_method}</strong> on{' '}
                <strong>{data.meta.text_reviews_analyzed.toLocaleString('en-IN')}</strong> written reviews (out of{' '}
                <strong>{data.meta.pulled_reviews.toLocaleString('en-IN')}</strong> recent reviews pulled across{' '}
                <strong>{data.meta.stores_with_pulled_reviews}</strong> stores).
              </p>
            </footer>
          </>
        )}
      </main>
    </div>
  );
}
