import { Filter, RotateCcw } from 'lucide-react';
import type { RatingFilter, StoreRecord } from '../types/dashboard';

interface FilterBarProps {
  stores: StoreRecord[];
  selectedState: string;
  selectedCity: string;
  selectedRating: RatingFilter;
  onStateChange: (state: string) => void;
  onCityChange: (city: string) => void;
  onRatingChange: (rating: RatingFilter) => void;
  onReset: () => void;
  filteredCount: number;
}

export function FilterBar({
  stores,
  selectedState,
  selectedCity,
  selectedRating,
  onStateChange,
  onCityChange,
  onRatingChange,
  onReset,
  filteredCount,
}: FilterBarProps) {
  const states = [...new Set(stores.map((s) => s.state).filter((s) => s && s !== 'Unknown'))].sort();

  const cities = [
    ...new Set(
      stores
        .filter((s) => !selectedState || s.state === selectedState)
        .map((s) => s.city)
        .filter((c) => c && c !== 'Unknown')
    ),
  ].sort();

  const isFiltered = Boolean(selectedState || selectedCity || selectedRating !== 'all');

  return (
    <div className="sticky top-0 z-20 -mx-4 border-y border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-sm sm:mx-0 sm:rounded-2xl sm:border sm:px-4 sm:shadow-xs">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
          <Filter className="h-3.5 w-3.5 text-rose-600" />
          <span>Filters</span>
        </div>

        <select
          aria-label="Filter by state"
          value={selectedState}
          onChange={(e) => {
            onStateChange(e.target.value);
            onCityChange('');
          }}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-800 transition hover:border-slate-300 focus:border-rose-500 focus:bg-white focus:outline-none"
        >
          <option value="">All States ({states.length})</option>
          {states.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by city"
          value={selectedCity}
          onChange={(e) => onCityChange(e.target.value)}
          className="max-w-[200px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-800 transition hover:border-slate-300 focus:border-rose-500 focus:bg-white focus:outline-none"
        >
          <option value="">All Cities ({cities.length})</option>
          {cities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by rating"
          value={selectedRating}
          onChange={(e) => onRatingChange(e.target.value as RatingFilter)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-800 transition hover:border-slate-300 focus:border-rose-500 focus:bg-white focus:outline-none"
        >
          <option value="all">All Ratings</option>
          <option value="4.3+">4.3★ &amp; above (Top)</option>
          <option value="4.0-4.29">4.0★ – 4.29★ (Healthy)</option>
          <option value="<4.0">Under 4.0★ (Priority)</option>
          <option value="3.5-3.99">3.5★ – 3.99★ (Watch)</option>
          <option value="<3.5">Under 3.5★ (Critical)</option>
        </select>

        <div className="ml-auto flex items-center gap-2.5">
          <span className="text-xs font-medium text-slate-500">
            Showing <strong className="text-slate-900">{filteredCount}</strong> stores
          </span>
          {isFiltered && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
