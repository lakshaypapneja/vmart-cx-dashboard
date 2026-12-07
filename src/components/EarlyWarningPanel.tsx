import { Activity, TrendingDown, TrendingUp, AlertTriangle, ArrowUpRight } from 'lucide-react';
import type { EarlyWarning90d } from '../types/dashboard';
import { ratingBadgeClass } from '../types/dashboard';

interface EarlyWarningPanelProps {
  data: EarlyWarning90d;
  onSelectStore: (placeId: string) => void;
}

export function EarlyWarningPanel({ data, onSelectStore }: EarlyWarningPanelProps) {
  const slippingStates = data.state_momentum.filter((s) => s.delta < 0).slice(0, 5);
  const improvingStates = [...data.state_momentum]
    .filter((s) => s.delta > 0)
    .sort((a, b) => b.delta - a.delta)
    .slice(0, 5);

  const wordRatio =
    data.five_star_avg_words > 0
      ? (data.neg_avg_words / data.five_star_avg_words).toFixed(1)
      : '—';

  const topMovers = [...data.theme_shifts]
    .filter((t) => t.share_90d_pct > 0 || t.share_prior_pct > 0)
    .sort((a, b) => Math.abs(b.delta_pp) - Math.abs(a.delta_pp))
    .slice(0, 4);

  return (
    <section id="early-warning" className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-600">
            <Activity className="h-4 w-4" />
            <span>90-Day Early-Warning Radar</span>
          </div>
          <h2 className="mt-0.5 text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
            What Changed in the Last 3 Months ({data.window_start} – {data.window_end})
          </h2>
        </div>
        <p className="text-xs text-slate-500">
          Comparing <strong>{data.reviews_90d.toLocaleString('en-IN')}</strong> recent reviews against lifetime store baselines
        </p>
      </div>

      {/* 3 Management Signal Cards */}
      <div className="grid gap-3 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            The "4.71★ Mirage" Signal
          </div>
          <div className="mt-1.5 text-lg font-extrabold text-slate-900">
            {data.neg_avg_words} vs {data.five_star_avg_words} words ({wordRatio}×)
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            <strong>{data.short_five_pct}%</strong> of written 5★ reviews are 1–3 word blurbs (likely counter-solicited), while 1–2★ complaints average <strong>{data.neg_avg_words} words</strong> of specific operational detail.
          </p>
        </div>

        <div className="rounded-xl border border-rose-200/80 bg-rose-50/50 p-4">
          <div className="text-xs font-bold uppercase tracking-wider text-rose-700">
            Hidden Flagship Risk
          </div>
          <div className="mt-1.5 text-lg font-extrabold text-rose-700">
            {data.slipping_flagships_count} Flagships Slipping
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-700">
            <strong>{data.slipping_total}</strong> stores dropped ≥0.25★ in the last 90 days — including <strong>{data.slipping_flagships_count} high-footfall stores</strong> (≥4,000 lifetime reviews) whose public badge still shows 4.5★–4.9★.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            90-Day Theme Shift (vs Prior)
          </div>
          <div className="mt-2 space-y-1.5">
            {topMovers.map((m) => (
              <div key={m.theme} className="flex items-center justify-between text-xs">
                <span className="truncate font-medium text-slate-700">{m.theme}</span>
                <span
                  className={`shrink-0 rounded px-1.5 py-0.5 font-bold ${
                    m.delta_pp > 0
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  {m.share_90d_pct}% ({m.delta_pp > 0 ? `+${m.delta_pp}` : m.delta_pp} pp)
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* State Momentum Strip */}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 p-3.5">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-rose-700">
            <TrendingDown className="h-3.5 w-3.5" />
            <span>States Slipping (Last 90d vs Lifetime)</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {slippingStates.map((st) => (
              <span
                key={st.state}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-800"
              >
                <span>{st.state}</span>
                <span className="font-bold">{st.delta.toFixed(2)}★</span>
                <span className="text-[10px] font-normal text-rose-600">({st.stores} stores)</span>
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 p-3.5">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-emerald-700">
            <TrendingUp className="h-3.5 w-3.5" />
            <span>States Gaining Momentum (Last 90d vs Lifetime)</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {improvingStates.map((st) => (
              <span
                key={st.state}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800"
              >
                <span>{st.state}</span>
                <span className="font-bold">+{st.delta.toFixed(2)}★</span>
                <span className="text-[10px] font-normal text-emerald-600">({st.stores} stores)</span>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Slipping Stores Watchlist Table */}
      <div>
        <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
          <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />
          <span>Immediate Intervention Watchlist — Sharpest 90-Day Drops</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2 pr-3">Store</th>
                <th className="px-3 py-2 text-right">Lifetime</th>
                <th className="px-3 py-2 text-right">Last 90d</th>
                <th className="px-3 py-2 text-right">90d Drop</th>
                <th className="py-2 pl-3">Recent Negative Evidence</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.watchlist.map((st) => (
                <tr
                  key={st.place_id}
                  onClick={() => onSelectStore(st.place_id)}
                  className="group cursor-pointer transition hover:bg-slate-50"
                >
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-900 group-hover:text-rose-600">
                      <span>{st.name}</span>
                      {st.is_flagship && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                          FLAGSHIP
                        </span>
                      )}
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-0 transition group-hover:opacity-100" />
                    </div>
                    <div className="text-xs text-slate-500">
                      {st.city}, {st.state} · {st.total_reviews.toLocaleString('en-IN')} reviews
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <span className={`rounded-md border px-2 py-0.5 text-xs font-bold ${ratingBadgeClass(st.lifetime_rating)}`}>
                      {st.lifetime_rating.toFixed(1)}★
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right text-xs font-bold text-slate-900">
                    {st.avg_90d.toFixed(2)}★
                    <div className="text-[10px] font-normal text-slate-500">n={st.reviews_90d}</div>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <span className="rounded-md bg-rose-100 px-2 py-0.5 text-xs font-extrabold text-rose-700">
                      {st.delta.toFixed(2)}★
                    </span>
                  </td>
                  <td className="max-w-xs py-2.5 pl-3 text-xs text-slate-600">
                    {st.top_complaint && (
                      <span className="mr-1.5 inline-block rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                        {st.top_complaint}
                      </span>
                    )}
                    {st.sample_quote ? (
                      <span className="italic text-slate-500">“{st.sample_quote}”</span>
                    ) : (
                      <span className="text-slate-400">{st.neg_90d} low-star ratings in last 90d</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
