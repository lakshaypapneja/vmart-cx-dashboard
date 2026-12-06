import { Trophy, TrendingDown, ArrowUpRight } from 'lucide-react';
import type { StoreRecord } from '../types/dashboard';
import { ratingBadgeClass } from '../types/dashboard';

interface TopBottomStoresProps {
  stores: StoreRecord[];
  minRankReviews: number;
  onSelectStore: (placeId: string) => void;
}

export function TopBottomStores({
  stores,
  minRankReviews,
  onSelectStore,
}: TopBottomStoresProps) {
  const rated = stores.filter((s) => typeof s.rating === 'number');
  const eligible = rated.filter((s) => s.total_reviews >= minRankReviews);
  const pool = eligible.length >= 10 ? eligible : rated;

  const top10 = [...pool]
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || b.total_reviews - a.total_reviews)
    .slice(0, 10);

  const bottom10 = [...pool]
    .sort((a, b) => (a.rating ?? 5) - (b.rating ?? 5) || b.total_reviews - a.total_reviews)
    .slice(0, 10);

  const renderList = (items: StoreRecord[], variant: 'top' | 'bottom') => (
    <div className="divide-y divide-slate-100">
      {items.length === 0 ? (
        <div className="py-8 text-center text-sm text-slate-500">
          No stores match the current filters.
        </div>
      ) : (
        items.map((store, idx) => (
          <button
            key={store.place_id}
            type="button"
            onClick={() => onSelectStore(store.place_id)}
            className="group flex w-full items-center justify-between gap-3 py-2.5 text-left transition hover:bg-slate-50/80"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                  variant === 'top'
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-rose-50 text-rose-700'
                }`}
              >
                {idx + 1}
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1 truncate text-sm font-semibold text-slate-900 group-hover:text-rose-600">
                  <span className="truncate">{store.name}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-0 transition group-hover:opacity-100" />
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                  <span>
                    {store.city}, {store.state}
                  </span>
                  <span>·</span>
                  <span>{store.total_reviews.toLocaleString('en-IN')} reviews</span>
                  {store.top_complaints[0] && variant === 'bottom' && (
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                      Top issue: {store.top_complaints[0].theme}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {store.trend_delta !== null && (
                <span
                  className={`hidden rounded-md px-1.5 py-0.5 text-[11px] font-semibold sm:inline-block ${
                    store.trend_delta >= 0
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-rose-50 text-rose-700'
                  }`}
                  title="90-day rating trend vs lifetime average"
                >
                  {store.trend_delta >= 0 ? `+${store.trend_delta.toFixed(2)}` : store.trend_delta.toFixed(2)}
                </span>
              )}
              <span
                className={`rounded-lg border px-2 py-0.5 text-xs font-bold ${ratingBadgeClass(store.rating)}`}
              >
                {store.rating?.toFixed(1)}★
              </span>
            </div>
          </button>
        ))
      )}
    </div>
  );

  return (
    <section className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Trophy className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900">Top 10 Stores</h2>
              <p className="text-xs text-slate-500">
                Highest-rated V-Mart stores {eligible.length >= 10 && minRankReviews > 0 ? `(min ${minRankReviews} reviews)` : ''}
              </p>
            </div>
          </div>
        </div>
        {renderList(top10, 'top')}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <TrendingDown className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900">Bottom 10 Stores</h2>
              <p className="text-xs text-slate-500">
                Lowest-rated priority stores {eligible.length >= 10 && minRankReviews > 0 ? `(min ${minRankReviews} reviews)` : ''}
              </p>
            </div>
          </div>
        </div>
        {renderList(bottom10, 'bottom')}
      </div>
    </section>
  );
}
