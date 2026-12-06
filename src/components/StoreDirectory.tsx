import { useMemo, useState } from 'react';
import { Search, Download, ArrowUpDown, ArrowUpRight } from 'lucide-react';
import type { StoreRecord } from '../types/dashboard';
import { ratingBadgeClass } from '../types/dashboard';

interface StoreDirectoryProps {
  stores: StoreRecord[];
  onSelectStore: (placeId: string) => void;
}

type SortKey = 'rating' | 'total_reviews' | 'negative_reviews' | 'name';

export function StoreDirectory({ stores, onSelectStore }: StoreDirectoryProps) {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('rating');
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [visibleLimit, setVisibleLimit] = useState<number>(40);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? stores.filter(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            s.city.toLowerCase().includes(q) ||
            s.state.toLowerCase().includes(q) ||
            s.address.toLowerCase().includes(q)
        )
      : stores;

    return [...list].sort((a, b) => {
      let diff = 0;
      if (sortKey === 'name') {
        diff = a.name.localeCompare(b.name);
      } else if (sortKey === 'rating') {
        diff = (a.rating ?? -1) - (b.rating ?? -1);
      } else if (sortKey === 'total_reviews') {
        diff = a.total_reviews - b.total_reviews;
      } else {
        diff = a.negative_reviews - b.negative_reviews;
      }
      return sortAsc ? diff : -diff;
    });
  }, [stores, query, sortKey, sortAsc]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortKey(key);
      setSortAsc(key === 'name' || key === 'rating');
    }
  };

  const handleExportCsv = () => {
    const header = [
      'Store Name',
      'City',
      'State',
      'Rating',
      'Total Reviews',
      'Pulled Reviews',
      'Negative Reviews',
      'Top Complaint',
      'Google Maps URL',
    ];
    const esc = (v: string | number | null | undefined) => {
      const s = v === null || v === undefined ? '' : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows = filtered.map((s) =>
      [
        s.name,
        s.city,
        s.state,
        s.rating ?? '',
        s.total_reviews,
        s.pulled_reviews,
        s.negative_reviews,
        s.top_complaints[0]?.theme ?? '',
        s.maps_url ?? '',
      ]
        .map(esc)
        .join(',')
    );
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vmart-stores-filtered.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const visible = filtered.slice(0, visibleLimit);

  return (
    <section id="directory" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">All Stores Directory</h2>
          <p className="text-xs text-slate-500">
            {filtered.length} stores matching search &amp; filters. Click any row to open the Store Page.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-64 sm:flex-none">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleLimit(40);
              }}
              placeholder="Search store, city, state..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[680px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-2.5 pr-3">
                <button
                  type="button"
                  onClick={() => toggleSort('name')}
                  className="inline-flex items-center gap-1 hover:text-slate-900"
                >
                  Store <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-3 py-2.5">Location</th>
              <th className="px-3 py-2.5 text-right">
                <button
                  type="button"
                  onClick={() => toggleSort('rating')}
                  className="inline-flex items-center gap-1 hover:text-slate-900"
                >
                  Rating <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-3 py-2.5 text-right">
                <button
                  type="button"
                  onClick={() => toggleSort('total_reviews')}
                  className="inline-flex items-center gap-1 hover:text-slate-900"
                >
                  Reviews <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-3 py-2.5 text-right">
                <button
                  type="button"
                  onClick={() => toggleSort('negative_reviews')}
                  className="inline-flex items-center gap-1 hover:text-slate-900"
                >
                  Neg. Pulled <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="py-2.5 pl-3">Top Complaint</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visible.map((store) => (
              <tr
                key={store.place_id}
                onClick={() => onSelectStore(store.place_id)}
                className="group cursor-pointer transition hover:bg-slate-50"
              >
                <td className="py-3 pr-3 font-semibold text-slate-900 group-hover:text-rose-600">
                  <div className="flex items-center gap-1">
                    <span>{store.name}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-0 transition group-hover:opacity-100" />
                  </div>
                </td>
                <td className="px-3 py-3 text-xs text-slate-600">
                  {store.city}, {store.state}
                </td>
                <td className="px-3 py-3 text-right">
                  <span
                    className={`inline-block rounded-lg border px-2 py-0.5 text-xs font-bold ${ratingBadgeClass(store.rating)}`}
                  >
                    {store.rating !== null ? `${store.rating.toFixed(1)}★` : '—'}
                  </span>
                </td>
                <td className="px-3 py-3 text-right text-xs font-medium text-slate-700">
                  {store.total_reviews.toLocaleString('en-IN')}
                </td>
                <td className="px-3 py-3 text-right text-xs font-medium text-rose-600">
                  {store.negative_reviews}
                </td>
                <td className="py-3 pl-3 text-xs">
                  {store.top_complaints[0] ? (
                    <span className="rounded-md bg-rose-50 px-2 py-0.5 font-medium text-rose-700">
                      {store.top_complaints[0].theme} ({store.top_complaints[0].negative})
                    </span>
                  ) : (
                    <span className="text-slate-400">None flagged</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {filtered.length > visibleLimit && (
        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={() => setVisibleLimit((n) => n + 50)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            Load more ({filtered.length - visibleLimit} remaining)
          </button>
        </div>
      )}
    </section>
  );
}
