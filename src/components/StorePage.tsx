import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  MapPin,
  Star,
  TrendingUp,
  TrendingDown,
  MessageSquare,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import type { StoreRecord } from '../types/dashboard';
import { ratingBadgeClass, sentimentBadgeClass } from '../types/dashboard';

interface StorePageProps {
  store: StoreRecord;
  dataAsOf: string;
  onBack: () => void;
}

export function StorePage({ store, dataAsOf, onBack }: StorePageProps) {
  const [starFilter, setStarFilter] = useState<'all' | 'neg' | 'pos'>('all');
  const [themeFilter, setThemeFilter] = useState<string>('all');

  const filteredReviews = useMemo(() => {
    return store.recent_reviews.filter((r) => {
      if (starFilter === 'neg' && r.stars > 2) return false;
      if (starFilter === 'pos' && r.stars < 4) return false;
      if (
        themeFilter !== 'all' &&
        !r.theme_sentiments.some((ts) => ts.theme === themeFilter)
      ) {
        return false;
      }
      return true;
    });
  }, [store.recent_reviews, starFilter, themeFilter]);

  const sortedThemes = useMemo(
    () =>
      [...store.theme_scores].sort(
        (a, b) => b.negative - a.negative || b.mentions - a.mentions
      ),
    [store.theme_scores]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </button>

        <span className="text-xs font-medium text-slate-500">
          Data as of <strong className="text-slate-800">{dataAsOf}</strong>
        </span>
      </div>

      {/* Store Hero */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
              {store.name}
            </h1>
            <div className="mt-1.5 flex items-start gap-1.5 text-sm text-slate-600">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
              <span>{store.address || `${store.city}, ${store.state}`}</span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-700">
                {store.city}
              </span>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-700">
                {store.state}
              </span>
              {store.maps_url && (
                <a
                  href={store.maps_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-rose-600 hover:underline"
                >
                  Open on Google Maps <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className={`rounded-2xl border px-4 py-2.5 text-center ${ratingBadgeClass(store.rating)}`}>
              <div className="text-2xl font-extrabold">
                {store.rating !== null ? `${store.rating.toFixed(1)}★` : '—'}
              </div>
              <div className="text-[11px] font-medium">
                {store.total_reviews.toLocaleString('en-IN')} Google reviews
              </div>
            </div>

            {store.trend_delta !== null && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-center">
                <div
                  className={`flex items-center justify-center gap-1 text-lg font-bold ${
                    store.trend_delta >= 0 ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {store.trend_delta >= 0 ? (
                    <TrendingUp className="h-4 w-4" />
                  ) : (
                    <TrendingDown className="h-4 w-4" />
                  )}
                  {store.trend_delta >= 0 ? `+${store.trend_delta.toFixed(2)}` : store.trend_delta.toFixed(2)}
                </div>
                <div className="text-[11px] font-medium text-slate-500">
                  90-day avg: {store.recent_90d_avg?.toFixed(2)}★
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Rating Trend + Theme Sentiment */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-bold text-slate-900">Rating Trend Over Time</h2>
          <p className="text-xs text-slate-500">
            Monthly average star rating across {store.pulled_reviews} pulled recent reviews
          </p>

          {store.rating_trend.length >= 2 ? (
            <div className="mt-4 h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={store.rating_trend} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <ReferenceLine y={4.0} stroke="#0d9488" strokeDasharray="4 4" />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                    formatter={(val: number, _name, props) => [
                      `${val.toFixed(2)}★ (${props.payload.count} reviews)`,
                      'Avg Rating',
                    ]}
                  />
                  <Line
                    type="monotone"
                    dataKey="avg_rating"
                    stroke="#e11d48"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#e11d48' }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="mt-6 rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">
              Not enough dated reviews across multiple months to plot a trend line yet.
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-bold text-slate-900">Theme Sentiment Breakdown</h2>
          <p className="text-xs text-slate-500">
            Per-theme mentions &amp; net sentiment score (-100 to +100) for this store
          </p>

          <div className="mt-4 space-y-2.5">
            {sortedThemes.map((t) => (
              <div
                key={t.theme}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900">{t.theme}</div>
                  <div className="text-[11px] text-slate-500">
                    {t.mentions === 0
                      ? 'No mentions'
                      : `${t.negative} neg · ${t.neutral} neu · ${t.positive} pos (${t.mentions} total)`}
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${sentimentBadgeClass(t.sentiment_score)}`}
                >
                  {t.sentiment_score === null
                    ? '—'
                    : t.sentiment_score > 0
                      ? `+${t.sentiment_score}`
                      : t.sentiment_score}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Reviews */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-rose-600" />
            <h2 className="text-base font-bold text-slate-900">
              Recent Reviews ({filteredReviews.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
              {(['all', 'neg', 'pos'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setStarFilter(k)}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    starFilter === k
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {k === 'all' ? 'All' : k === 'neg' ? '1–2★ Negative' : '4–5★ Positive'}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter reviews by theme"
              value={themeFilter}
              onChange={(e) => setThemeFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:border-rose-500 focus:bg-white focus:outline-none"
            >
              <option value="all">All Themes</option>
              {store.theme_scores
                .filter((t) => t.mentions > 0)
                .map((t) => (
                  <option key={t.theme} value={t.theme}>
                    {t.theme} ({t.mentions})
                  </option>
                ))}
            </select>
          </div>
        </div>

        <div className="mt-4 divide-y divide-slate-100">
          {filteredReviews.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">
              No reviews match the selected filter.
            </div>
          ) : (
            filteredReviews.map((rev) => (
              <div key={rev.review_id} className="py-3.5 first:pt-1 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-0.5 rounded-md border px-2 py-0.5 text-xs font-bold ${ratingBadgeClass(rev.stars)}`}
                    >
                      {rev.stars}
                      <Star className="h-3 w-3 fill-current" />
                    </span>
                    {rev.published_at && (
                      <span className="text-xs text-slate-500">
                        {new Date(rev.published_at).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    )}
                  </div>

                  {rev.theme_sentiments.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {rev.theme_sentiments.map((ts) => (
                        <span
                          key={`${rev.review_id}-${ts.theme}`}
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            ts.sentiment === 'negative'
                              ? 'bg-rose-50 text-rose-700'
                              : ts.sentiment === 'positive'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {ts.theme}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {rev.text ? (
                  <p className="mt-2 text-sm leading-relaxed text-slate-700">{rev.text}</p>
                ) : (
                  <p className="mt-1.5 text-xs italic text-slate-400">
                    Star-only rating (no written comment)
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
