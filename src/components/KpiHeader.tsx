import { Store, Star, AlertTriangle, MessageSquareText, Calendar } from 'lucide-react';
import type { DashboardMeta, StoreRecord } from '../types/dashboard';

interface KpiHeaderProps {
  meta: DashboardMeta;
  filteredStores: StoreRecord[];
  isFiltered: boolean;
}

export function KpiHeader({ meta, filteredStores, isFiltered }: KpiHeaderProps) {
  const rated = filteredStores.filter((s) => typeof s.rating === 'number');
  const avgRating = rated.length
    ? (rated.reduce((sum, s) => sum + (s.rating || 0), 0) / rated.length).toFixed(2)
    : '—';
  const under4Count = rated.filter((s) => (s.rating ?? 5) < 4.0).length;
  const pctUnder4 = rated.length ? ((under4Count / rated.length) * 100).toFixed(1) : '0.0';
  const pulledCount = filteredStores.reduce((sum, s) => sum + s.pulled_reviews, 0);
  const googleTotal = filteredStores.reduce((sum, s) => sum + s.total_reviews, 0);

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-rose-600 text-sm font-extrabold tracking-tight text-white shadow-sm">
              VM
            </span>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
              V-Mart Store Review Dashboard
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Pan-India Google Maps customer experience benchmark across {meta.states_count} states &amp; {meta.cities_count} cities
          </p>
        </div>

        <div className="inline-flex items-center gap-2 self-start rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 shadow-xs sm:self-auto">
          <Calendar className="h-3.5 w-3.5 text-rose-600" />
          <span>
            Data as of <strong className="font-semibold text-slate-900">{meta.data_as_of}</strong>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{isFiltered ? 'Filtered Stores' : 'Total Stores'}</span>
            <Store className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {filteredStores.length.toLocaleString('en-IN')}
            </span>
            {isFiltered && (
              <span className="text-xs text-slate-500">of {meta.total_stores}</span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {rated.length} rated on Google Maps
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Average Rating</span>
            <Star className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {avgRating}
            </span>
            <span className="text-sm font-semibold text-amber-500">★</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Chain median: {meta.median_rating ?? '—'}★
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Stores Under 4.0★</span>
            <AlertTriangle className="h-4 w-4 text-rose-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-rose-600 sm:text-3xl">
              {pctUnder4}%
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {under4Count} of {rated.length} rated stores
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Reviews Analyzed</span>
            <MessageSquareText className="h-4 w-4 text-indigo-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {pulledCount.toLocaleString('en-IN')}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            From {googleTotal.toLocaleString('en-IN')} total Google reviews
          </p>
        </div>
      </div>
    </section>
  );
}
